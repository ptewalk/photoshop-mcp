use crate::bridge::PhotoshopBridge;
use crate::mcp::tools::{call_tool, list_tools};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};

const SERVER_NAME: &str = "photoshop-mcp";
const SERVER_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Deserialize)]
struct JsonRpcRequest {
    #[allow(dead_code)]
    jsonrpc: Option<String>,
    id: Option<Value>,
    method: String,
    params: Option<Value>,
}

#[derive(Debug, Serialize)]
struct JsonRpcResponse {
    jsonrpc: &'static str,
    id: Value,
    #[serde(skip_serializing_if = "Option::is_none")]
    result: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<JsonRpcError>,
}

#[derive(Debug, Serialize)]
struct JsonRpcError {
    code: i32,
    message: String,
}

pub async fn run_stdio_server(bridge: PhotoshopBridge) -> std::io::Result<()> {
    let stdin = tokio::io::stdin();
    let mut stdout = tokio::io::stdout();
    let mut lines = BufReader::new(stdin).lines();

    while let Some(line) = lines.next_line().await? {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }
        let req: JsonRpcRequest = match serde_json::from_str(trimmed) {
            Ok(r) => r,
            Err(e) => {
                let err_resp = JsonRpcResponse {
                    jsonrpc: "2.0",
                    id: Value::Null,
                    result: None,
                    error: Some(JsonRpcError {
                        code: -32700,
                        message: format!("Parse error: {e}"),
                    }),
                };
                write_line(&mut stdout, &err_resp).await?;
                continue;
            }
        };

        let Some(id) = req.id else {
            continue;
        };

        let response =
            handle_rpc_method(id, &req.method, req.params.unwrap_or(Value::Null), &bridge).await;
        write_line(&mut stdout, &response).await?;
    }
    Ok(())
}

async fn write_line<W: AsyncWriteExt + Unpin>(
    writer: &mut W,
    resp: &JsonRpcResponse,
) -> std::io::Result<()> {
    let mut encoded = serde_json::to_vec(resp).unwrap_or_default();
    encoded.push(b'\n');
    writer.write_all(&encoded).await?;
    writer.flush().await
}

async fn handle_rpc_method(
    id: Value,
    method: &str,
    params: Value,
    bridge: &PhotoshopBridge,
) -> JsonRpcResponse {
    match method {
        "initialize" => {
            let client_ver = params
                .get("protocolVersion")
                .and_then(Value::as_str)
                .unwrap_or("2024-11-05");
            let protocol = match client_ver {
                "2025-03-26" | "2024-11-05" => client_ver,
                _ => "2024-11-05",
            };
            JsonRpcResponse {
                jsonrpc: "2.0",
                id,
                result: Some(json!({
                    "protocolVersion": protocol,
                    "capabilities": {
                        "tools": { "listChanged": false }
                    },
                    "serverInfo": {
                        "name": SERVER_NAME,
                        "version": SERVER_VERSION
                    }
                })),
                error: None,
            }
        }
        "ping" => JsonRpcResponse {
            jsonrpc: "2.0",
            id,
            result: Some(json!({})),
            error: None,
        },
        "tools/list" => JsonRpcResponse {
            jsonrpc: "2.0",
            id,
            result: Some(json!({ "tools": list_tools() })),
            error: None,
        },
        "resources/list" => JsonRpcResponse {
            jsonrpc: "2.0",
            id,
            result: Some(json!({ "resources": [] })),
            error: None,
        },
        "prompts/list" => JsonRpcResponse {
            jsonrpc: "2.0",
            id,
            result: Some(json!({ "prompts": [] })),
            error: None,
        },
        "tools/call" => {
            let name = params
                .get("name")
                .and_then(Value::as_str)
                .unwrap_or_default();
            let args = params
                .get("arguments")
                .cloned()
                .unwrap_or_else(|| json!({}));
            match call_tool(name, args, bridge).await {
                Ok(tool_result) => JsonRpcResponse {
                    jsonrpc: "2.0",
                    id,
                    result: Some(tool_result),
                    error: None,
                },
                Err(err) => JsonRpcResponse {
                    jsonrpc: "2.0",
                    id,
                    result: Some(json!({
                        "content": [{ "type": "text", "text": err.to_string() }],
                        "isError": true
                    })),
                    error: None,
                },
            }
        }
        _ => JsonRpcResponse {
            jsonrpc: "2.0",
            id,
            result: None,
            error: Some(JsonRpcError {
                code: -32601,
                message: format!("Method not found: {method}"),
            }),
        },
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::bridge::{BridgeTarget, TransportPreference};
    use std::time::Duration;

    #[tokio::test]
    async fn handles_initialize_and_tools_list() {
        let bridge = PhotoshopBridge::new(
            BridgeTarget {
                version_year: None,
                explicit_exe: None,
                transport: TransportPreference::Auto,
                allow_eval: false,
            },
            Duration::from_secs(10),
        );
        let init = handle_rpc_method(
            json!(1),
            "initialize",
            json!({"protocolVersion": "2025-03-26"}),
            &bridge,
        )
        .await;
        assert!(init.error.is_none());
        assert_eq!(init.result.unwrap()["protocolVersion"], "2025-03-26");

        let tools = handle_rpc_method(json!(2), "tools/list", json!({}), &bridge).await;
        assert!(tools.error.is_none());
        let arr = tools.result.unwrap()["tools"].as_array().unwrap().len();
        assert_eq!(arr, 17);
    }
}
