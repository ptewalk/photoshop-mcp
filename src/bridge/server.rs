use crate::bridge::payload::combined_engine_jsx;
use crate::error::{PhotoshopMcpError, Result};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet, VecDeque};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{oneshot, Mutex, Notify};
use uuid::Uuid;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CepSession {
    pub session_id: String,
    pub app_version: String,
    pub year: u16,
    pub document_name: String,
    #[serde(skip)]
    pub last_seen: Option<Instant>,
}

struct QueuedJob {
    id: String,
    kind: String,
    target_year: Option<u16>,
    payload: String,
}

struct HubState {
    sessions: HashMap<String, CepSession>,
    bootstrapped: HashSet<String>,
    queue: VecDeque<QueuedJob>,
    waiters: HashMap<String, oneshot::Sender<CepJobResult>>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CepJobResult {
    pub id: String,
    #[serde(rename = "sessionId")]
    pub session_id: Option<String>,
    pub raw: String,
    #[serde(rename = "durationMs")]
    pub duration_ms: Option<u64>,
}

#[derive(Clone)]
pub struct BridgeHub {
    state: Arc<Mutex<HubState>>,
    notify: Arc<Notify>,
    port: Arc<Mutex<Option<u16>>>,
}

impl BridgeHub {
    pub fn new() -> Self {
        Self {
            state: Arc::new(Mutex::new(HubState {
                sessions: HashMap::new(),
                bootstrapped: HashSet::new(),
                queue: VecDeque::new(),
                waiters: HashMap::new(),
            })),
            notify: Arc::new(Notify::new()),
            port: Arc::new(Mutex::new(None)),
        }
    }

    pub async fn bound_port(&self) -> Option<u16> {
        *self.port.lock().await
    }

    pub async fn active_sessions(&self) -> Vec<CepSession> {
        let now = Instant::now();
        let mut st = self.state.lock().await;
        st.sessions.retain(|_, s| {
            s.last_seen
                .is_some_and(|t| now.duration_since(t) < Duration::from_secs(35))
        });
        st.sessions.values().cloned().collect()
    }

    pub async fn has_session_for(&self, target_year: Option<u16>) -> bool {
        let sessions = self.active_sessions().await;
        if sessions.is_empty() {
            return false;
        }
        target_year.is_none_or(|y| sessions.iter().any(|s| s.year == y))
    }

    pub async fn invalidate_bootstrap(&self, session_id: &str) {
        let mut st = self.state.lock().await;
        st.bootstrapped.remove(session_id);
    }

    pub async fn dispatch(
        &self,
        kind: &str,
        payload: &Value,
        target_year: Option<u16>,
        timeout: Duration,
    ) -> Result<CepJobResult> {
        let id = Uuid::new_v4().to_string();
        let payload_str = serde_json::to_string(payload)?;
        let (tx, rx) = oneshot::channel();
        {
            let mut st = self.state.lock().await;
            st.waiters.insert(id.clone(), tx);
            st.queue.push_back(QueuedJob {
                id: id.clone(),
                kind: kind.to_string(),
                target_year,
                payload: payload_str,
            });
        }
        self.notify.notify_waiters();

        match tokio::time::timeout(timeout, rx).await {
            Ok(Ok(res)) => Ok(res),
            Ok(Err(_)) => Err(PhotoshopMcpError::Execution(
                "Bridge channel dropped".to_string(),
            )),
            Err(_) => {
                let mut st = self.state.lock().await;
                st.waiters.remove(&id);
                st.queue.retain(|j| j.id != id);
                Err(PhotoshopMcpError::BridgeTimeout(timeout.as_millis() as u64))
            }
        }
    }

    pub async fn start_http_server(&self, preferred_port: u16) -> Result<u16> {
        let mut listener = None;
        let mut bound = preferred_port;
        for candidate in preferred_port..preferred_port.saturating_add(10) {
            if let Ok(l) = TcpListener::bind(("127.0.0.1", candidate)).await {
                bound = candidate;
                listener = Some(l);
                break;
            }
        }
        let listener = listener.ok_or_else(|| {
            PhotoshopMcpError::Config(format!(
                "Failed to bind loopback bridge near port {preferred_port}"
            ))
        })?;
        *self.port.lock().await = Some(bound);

        let hub = self.clone();
        tokio::spawn(async move {
            loop {
                if let Ok((stream, _)) = listener.accept().await {
                    let h = hub.clone();
                    tokio::spawn(async move {
                        let _ = handle_connection(stream, h).await;
                    });
                }
            }
        });
        Ok(bound)
    }

    async fn take_job_for(&self, session_id: &str, year: u16) -> Option<Value> {
        let mut st = self.state.lock().await;
        let idx = st
            .queue
            .iter()
            .position(|j| j.target_year.is_none_or(|ty| ty == year || year == 0))?;
        let job = st.queue.remove(idx)?;
        let needs_bootstrap = !st.bootstrapped.contains(session_id);
        if needs_bootstrap {
            st.bootstrapped.insert(session_id.to_string());
        }
        Some(json!({
            "id": job.id,
            "kind": job.kind,
            "payload": job.payload,
            "bootstrap": if needs_bootstrap { Value::String(combined_engine_jsx()) } else { Value::Null }
        }))
    }
}

fn parse_query(path: &str) -> HashMap<String, String> {
    let mut map = HashMap::new();
    let Some((_, q)) = path.split_once('?') else {
        return map;
    };
    for pair in q.split('&') {
        if let Some((k, v)) = pair.split_once('=') {
            map.insert(percent_decode(k), percent_decode(v));
        }
    }
    map
}

fn decode_percent_byte(bytes: &[u8], i: usize) -> Option<u8> {
    if bytes.get(i).copied() != Some(b'%') || i + 2 >= bytes.len() {
        return None;
    }
    let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).ok()?;
    u8::from_str_radix(hex, 16).ok()
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if let Some(val) = decode_percent_byte(bytes, i) {
            out.push(val);
            i += 3;
            continue;
        }
        if bytes[i] == b'+' {
            out.push(b' ');
            i += 1;
            continue;
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).to_string()
}

async fn read_http_request(stream: &mut TcpStream) -> Option<(String, String, Vec<u8>)> {
    let mut buf = Vec::with_capacity(4096);
    let mut tmp = [0u8; 4096];
    let header_end;
    loop {
        let n = stream.read(&mut tmp).await.ok()?;
        if n == 0 {
            return None;
        }
        buf.extend_from_slice(&tmp[..n]);
        if let Some(pos) = buf.windows(4).position(|w| w == b"\r\n\r\n") {
            header_end = pos + 4;
            break;
        }
        if buf.len() > 65536 {
            return None;
        }
    }
    let header_text = String::from_utf8_lossy(&buf[..header_end]).to_string();
    let mut lines = header_text.lines();
    let first = lines.next()?;
    let mut parts = first.split_whitespace();
    let method = parts.next()?.to_string();
    let path = parts.next()?.to_string();

    let mut content_len: usize = 0;
    for line in lines {
        if let Some((_, v)) = line
            .split_once(':')
            .filter(|(k, _)| k.trim().eq_ignore_ascii_case("content-length"))
        {
            content_len = v.trim().parse().unwrap_or(0);
        }
    }
    let mut body = buf[header_end..].to_vec();
    while body.len() < content_len {
        let n = stream.read(&mut tmp).await.ok()?;
        if n == 0 {
            break;
        }
        body.extend_from_slice(&tmp[..n]);
    }
    body.truncate(content_len);
    Some((method, path, body))
}

async fn write_http_response(
    stream: &mut TcpStream,
    status: &str,
    content_type: &str,
    body: &[u8],
) -> std::io::Result<()> {
    let header = format!(
        "HTTP/1.1 {status}\r\nContent-Type: {content_type}\r\nContent-Length: {}\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nConnection: close\r\n\r\n",
        body.len()
    );
    stream.write_all(header.as_bytes()).await?;
    if !body.is_empty() {
        stream.write_all(body).await?;
    }
    stream.flush().await
}

async fn handle_connection(mut stream: TcpStream, hub: BridgeHub) -> std::io::Result<()> {
    let Some((method, full_path, body)) = read_http_request(&mut stream).await else {
        return Ok(());
    };
    let route = full_path.split('?').next().unwrap_or(&full_path);

    if method == "OPTIONS" {
        return write_http_response(&mut stream, "204 No Content", "text/plain", b"").await;
    }

    if method == "GET" && route == "/health" {
        let sessions = hub.active_sessions().await;
        let payload = serde_json::to_vec(&json!({
            "ok": true,
            "version": env!("CARGO_PKG_VERSION"),
            "sessions": sessions
        }))
        .unwrap_or_default();
        return write_http_response(&mut stream, "200 OK", "application/json", &payload).await;
    }

    if method == "GET" && route == "/poll" {
        let q = parse_query(&full_path);
        let session_id = q
            .get("session")
            .cloned()
            .unwrap_or_else(|| "ps-default".to_string());
        let year = q
            .get("year")
            .and_then(|s| s.parse::<u16>().ok())
            .unwrap_or(0);
        let version = q.get("version").cloned().unwrap_or_default();
        let document = q.get("document").cloned().unwrap_or_default();

        {
            let mut st = hub.state.lock().await;
            st.sessions.insert(
                session_id.clone(),
                CepSession {
                    session_id: session_id.clone(),
                    app_version: version,
                    year,
                    document_name: document,
                    last_seen: Some(Instant::now()),
                },
            );
        }

        if let Some(job) = hub.take_job_for(&session_id, year).await {
            let bytes = serde_json::to_vec(&job).unwrap_or_default();
            return write_http_response(&mut stream, "200 OK", "application/json", &bytes).await;
        }

        let deadline = Instant::now() + Duration::from_secs(20);
        loop {
            let remaining = deadline.saturating_duration_since(Instant::now());
            if remaining.is_zero() {
                return write_http_response(&mut stream, "204 No Content", "text/plain", b"").await;
            }
            let notified = hub.notify.notified();
            tokio::pin!(notified);
            notified.as_mut().enable();
            if let Some(job) = hub.take_job_for(&session_id, year).await {
                let bytes = serde_json::to_vec(&job).unwrap_or_default();
                return write_http_response(&mut stream, "200 OK", "application/json", &bytes)
                    .await;
            }
            if tokio::time::timeout(remaining, notified).await.is_err() {
                return write_http_response(&mut stream, "204 No Content", "text/plain", b"").await;
            }
            if let Some(job) = hub.take_job_for(&session_id, year).await {
                let bytes = serde_json::to_vec(&job).unwrap_or_default();
                return write_http_response(&mut stream, "200 OK", "application/json", &bytes)
                    .await;
            }
        }
    }

    if method == "POST" && route == "/result" {
        let Ok(res) = serde_json::from_slice::<CepJobResult>(&body) else {
            return write_http_response(
                &mut stream,
                "400 Bad Request",
                "application/json",
                b"{\"ok\":false,\"error\":\"invalid result payload\"}",
            )
            .await;
        };
        let mut st = hub.state.lock().await;
        if let Some(tx) = st.waiters.remove(&res.id) {
            let _ = tx.send(res);
        }
        return write_http_response(&mut stream, "200 OK", "application/json", b"{\"ok\":true}")
            .await;
    }

    write_http_response(
        &mut stream,
        "404 Not Found",
        "application/json",
        b"{\"ok\":false,\"error\":\"not found\"}",
    )
    .await
}
