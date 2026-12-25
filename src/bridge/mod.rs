pub mod cli_runner;
pub mod discovery;
pub mod payload;
pub mod server;

use crate::bridge::cli_runner::run_via_host_fallback;
use crate::bridge::discovery::{
    discover_installations, resolve_target_installation, PhotoshopInstallation,
};
use crate::bridge::server::{BridgeHub, CepSession};
use crate::error::{PhotoshopMcpError, Result};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::path::PathBuf;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::sync::RwLock;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TransportPreference {
    Auto,
    Cep,
    Cli,
}

#[derive(Debug, Clone)]
pub struct BridgeTarget {
    pub version_year: Option<u16>,
    pub explicit_exe: Option<PathBuf>,
    pub transport: TransportPreference,
    pub allow_eval: bool,
}

#[derive(Clone)]
pub struct PhotoshopBridge {
    hub: BridgeHub,
    target: Arc<RwLock<BridgeTarget>>,
    default_timeout: Duration,
}

#[derive(Debug, Clone, Serialize)]
pub struct BridgeStatus {
    pub bridge_port: Option<u16>,
    pub transport_preference: TransportPreference,
    pub target_year: Option<u16>,
    pub explicit_exe: Option<String>,
    pub allow_eval: bool,
    pub cep_sessions: Vec<CepSession>,
    pub installations: Vec<PhotoshopInstallation>,
    pub resolved_target: Option<PhotoshopInstallation>,
}

impl PhotoshopBridge {
    pub fn new(target: BridgeTarget, default_timeout: Duration) -> Self {
        Self {
            hub: BridgeHub::new(),
            target: Arc::new(RwLock::new(target)),
            default_timeout,
        }
    }

    pub async fn start(&self, port: u16) -> Result<u16> {
        self.hub.start_http_server(port).await
    }

    pub async fn set_target(
        &self,
        version_year: Option<u16>,
        explicit_exe: Option<PathBuf>,
        transport: Option<TransportPreference>,
    ) {
        let mut t = self.target.write().await;
        if version_year.is_some() {
            t.version_year = version_year;
        }
        if explicit_exe.is_some() {
            t.explicit_exe = explicit_exe;
        }
        if let Some(tr) = transport {
            t.transport = tr;
        }
    }

    pub async fn allow_eval(&self) -> bool {
        self.target.read().await.allow_eval
    }

    pub async fn status(&self) -> BridgeStatus {
        let t = self.target.read().await.clone();
        let installs = discover_installations().await;
        let resolved = resolve_target_installation(t.version_year, t.explicit_exe.as_deref()).await;
        let sessions = self.hub.active_sessions().await;
        let port = self.hub.bound_port().await;
        BridgeStatus {
            bridge_port: port,
            transport_preference: t.transport,
            target_year: t.version_year,
            explicit_exe: t.explicit_exe.map(|p| p.to_string_lossy().to_string()),
            allow_eval: t.allow_eval,
            cep_sessions: sessions,
            installations: installs,
            resolved_target: resolved,
        }
    }

    pub async fn execute(
        &self,
        kind: &str,
        payload: Value,
        timeout_ms: Option<u64>,
    ) -> Result<Value> {
        let t = self.target.read().await.clone();
        let timeout = timeout_ms
            .map(Duration::from_millis)
            .unwrap_or(self.default_timeout);
        let started = Instant::now();

        let (raw, used_transport, cep_ms) = match t.transport {
            TransportPreference::Cep => {
                if !self.hub.has_session_for(t.version_year).await {
                    return Err(PhotoshopMcpError::Execution(
                        "No live CEP panel connected. Open Window -> Extensions -> Photoshop MCP Bridge in Photoshop or switch transport to auto.".to_string(),
                    ));
                }
                let res = self
                    .dispatch_cep_with_retry(kind, &payload, t.version_year, timeout)
                    .await?;
                (res.raw, "cep", res.duration_ms)
            }
            TransportPreference::Cli => {
                let install =
                    resolve_target_installation(t.version_year, t.explicit_exe.as_deref())
                        .await
                        .ok_or_else(|| {
                            PhotoshopMcpError::NoPhotoshopFound(
                                "No Adobe Photoshop executable found".to_string(),
                            )
                        })?;
                let (raw, mode) = run_via_host_fallback(&install, &payload, timeout).await?;
                (raw, mode, None)
            }
            TransportPreference::Auto => {
                if self.hub.has_session_for(t.version_year).await {
                    let res = self
                        .dispatch_cep_with_retry(kind, &payload, t.version_year, timeout)
                        .await?;
                    (res.raw, "cep", res.duration_ms)
                } else {
                    let install =
                        resolve_target_installation(t.version_year, t.explicit_exe.as_deref())
                            .await
                            .ok_or_else(|| {
                                PhotoshopMcpError::NoPhotoshopFound(
                                    "No Adobe Photoshop executable found".to_string(),
                                )
                            })?;
                    let (raw, mode) = run_via_host_fallback(&install, &payload, timeout).await?;
                    (raw, mode, None)
                }
            }
        };

        let mut parsed: Value = serde_json::from_str(&raw).unwrap_or_else(|_| {
            json!({
                "ok": false,
                "error": format!("Malformed response from Photoshop: {raw}")
            })
        });
        if let Some(obj) = parsed.as_object_mut() {
            obj.insert(
                "transport".to_string(),
                Value::String(used_transport.to_string()),
            );
            obj.insert(
                "roundtripMs".to_string(),
                Value::Number(serde_json::Number::from(
                    started.elapsed().as_millis() as u64
                )),
            );
            if let Some(ms) = cep_ms {
                obj.insert(
                    "cepEvalMs".to_string(),
                    Value::Number(serde_json::Number::from(ms)),
                );
            }
        }
        Ok(parsed)
    }

    async fn dispatch_cep_with_retry(
        &self,
        kind: &str,
        payload: &Value,
        target_year: Option<u16>,
        timeout: Duration,
    ) -> Result<crate::bridge::server::CepJobResult> {
        let first = self
            .hub
            .dispatch(kind, payload, target_year, timeout)
            .await?;
        if !first.raw.contains("ENGINE_NOT_LOADED") {
            return Ok(first);
        }
        if let Some(sid) = first.session_id.as_deref() {
            self.hub.invalidate_bootstrap(sid).await;
        }
        self.hub.dispatch(kind, payload, target_year, timeout).await
    }
}
