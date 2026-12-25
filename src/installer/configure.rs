use crate::error::{PhotoshopMcpError, Result};
use clap::ValueEnum;
use serde_json::{json, Value};
use std::path::PathBuf;

#[derive(Debug, Clone, Copy, ValueEnum)]
pub enum ClientKind {
    Claude,
    Codex,
    Cursor,
    Antigravity,
}

fn build_server_args(photoshop_version: Option<u16>, port: u16) -> Vec<String> {
    let mut args = vec!["serve".to_string(), "--port".to_string(), port.to_string()];
    if let Some(y) = photoshop_version {
        args.push("--photoshop-version".to_string());
        args.push(y.to_string());
    }
    args
}

fn client_config_path(client: ClientKind) -> Result<PathBuf> {
    match client {
        ClientKind::Claude => {
            #[cfg(target_os = "windows")]
            {
                dirs::config_dir()
                    .map(|d| d.join("Claude").join("claude_desktop_config.json"))
                    .ok_or_else(|| {
                        PhotoshopMcpError::Config("Could not resolve Claude config dir".to_string())
                    })
            }
            #[cfg(target_os = "macos")]
            {
                dirs::home_dir()
                    .map(|d| {
                        d.join("Library")
                            .join("Application Support")
                            .join("Claude")
                            .join("claude_desktop_config.json")
                    })
                    .ok_or_else(|| {
                        PhotoshopMcpError::Config("Could not resolve Claude config dir".to_string())
                    })
            }
            #[cfg(not(any(target_os = "windows", target_os = "macos")))]
            {
                dirs::config_dir()
                    .map(|d| d.join("Claude").join("claude_desktop_config.json"))
                    .ok_or_else(|| {
                        PhotoshopMcpError::Config("Could not resolve Claude config dir".to_string())
                    })
            }
        }
        ClientKind::Cursor => dirs::home_dir()
            .map(|d| d.join(".cursor").join("mcp.json"))
            .ok_or_else(|| {
                PhotoshopMcpError::Config("Could not resolve home directory".to_string())
            }),
        ClientKind::Codex => {
            if let Ok(codex_home) = std::env::var("CODEX_HOME") {
                return Ok(PathBuf::from(codex_home).join("config.toml"));
            }
            dirs::home_dir()
                .map(|d| d.join(".codex").join("config.toml"))
                .ok_or_else(|| {
                    PhotoshopMcpError::Config("Could not resolve home directory".to_string())
                })
        }
        ClientKind::Antigravity => dirs::home_dir()
            .map(|d| {
                d.join(".gemini")
                    .join("antigravity")
                    .join("mcp_config.json")
            })
            .ok_or_else(|| {
                PhotoshopMcpError::Config("Could not resolve home directory".to_string())
            }),
    }
}

pub fn render_client_snippet(
    client: ClientKind,
    photoshop_version: Option<u16>,
    port: u16,
) -> Result<(PathBuf, String)> {
    let exe = std::env::current_exe()?.to_string_lossy().to_string();
    let args = build_server_args(photoshop_version, port);
    let path = client_config_path(client)?;

    let snippet = match client {
        ClientKind::Codex => {
            let escaped_exe = exe.replace('\\', "\\\\");
            let args_toml: Vec<String> = args.iter().map(|a| format!("\"{a}\"")).collect();
            format!(
                "[mcp_servers.photoshop_mcp]\ncommand = \"{escaped_exe}\"\nargs = [{}]\n",
                args_toml.join(", ")
            )
        }
        ClientKind::Claude | ClientKind::Cursor | ClientKind::Antigravity => {
            let obj = json!({
                "mcpServers": {
                    "photoshop-mcp": {
                        "command": exe,
                        "args": args
                    }
                }
            });
            serde_json::to_string_pretty(&obj)?
        }
    };
    Ok((path, snippet))
}

pub fn write_client_config(
    client: ClientKind,
    photoshop_version: Option<u16>,
    port: u16,
) -> Result<PathBuf> {
    let exe = std::env::current_exe()?.to_string_lossy().to_string();
    let args = build_server_args(photoshop_version, port);
    let path = client_config_path(client)?;
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }

    match client {
        ClientKind::Codex => {
            let mut content = if path.is_file() {
                std::fs::read_to_string(&path)?
            } else {
                String::new()
            };
            if content.contains("[mcp_servers.photoshop_mcp]") {
                return Err(PhotoshopMcpError::Config(format!(
                    "[mcp_servers.photoshop_mcp] already exists in {}",
                    path.display()
                )));
            }
            let (_, block) = render_client_snippet(client, photoshop_version, port)?;
            if !content.is_empty() && !content.ends_with('\n') {
                content.push('\n');
            }
            content.push('\n');
            content.push_str(&block);
            std::fs::write(&path, content)?;
        }
        ClientKind::Claude | ClientKind::Cursor | ClientKind::Antigravity => {
            let mut root: Value = if path.is_file() {
                let raw = std::fs::read_to_string(&path)?;
                serde_json::from_str(&raw).unwrap_or_else(|_| json!({}))
            } else {
                json!({})
            };
            if !root.is_object() {
                root = json!({});
            }
            let servers = root
                .as_object_mut()
                .ok_or_else(|| PhotoshopMcpError::Config("Root JSON is not an object".to_string()))?
                .entry("mcpServers")
                .or_insert_with(|| json!({}));
            if let Some(map) = servers.as_object_mut() {
                map.insert(
                    "photoshop-mcp".to_string(),
                    json!({
                        "command": exe,
                        "args": args
                    }),
                );
            }
            std::fs::write(&path, serde_json::to_string_pretty(&root)?)?;
        }
    }
    Ok(path)
}
