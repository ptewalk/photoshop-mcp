use crate::bridge::{PhotoshopBridge, TransportPreference};
use crate::catalog::{operation_count, query_catalog};
use crate::error::{PhotoshopMcpError, Result};
use crate::imaging::{
    analyze_image_file, convert_png_to_jpeg, convert_png_to_webp, extract_image_palette,
    stitch_contact_sheet,
};
use base64::Engine;
use serde_json::{json, Value};
use std::path::{Path, PathBuf};
use uuid::Uuid;

pub fn list_tools() -> Vec<Value> {
    vec![
        json!({
            "name": "ps_status",
            "description": "Inspect live bridge status, connected CEP panels, installed/running Adobe Photoshop versions, and active target.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "ping": { "type": "boolean", "description": "If true, also query the active Photoshop session for open documents." }
                }
            }
        }),
        json!({
            "name": "ps_set_target",
            "description": "Switch the targeted Adobe Photoshop version year (e.g. 2026 or 2027), explicit executable path, or bridge transport.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "version": { "type": "integer", "description": "Target Photoshop release year (e.g. 2025, 2026, 2027)." },
                    "executable": { "type": "string", "description": "Optional explicit path to Photoshop.exe or macOS binary." },
                    "transport": { "type": "string", "enum": ["auto", "cep", "cli"] }
                }
            }
        }),
        json!({
            "name": "ps_catalog",
            "description": "Search all 163 structured Adobe Photoshop operations supported by ps_do and ps_batch with parameter schemas.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "query": { "type": "string" },
                    "category": { "type": "string", "description": "Optional category filter (doc, layer, smart_object, text, shape, mask, selection, adjustment, style, filter, color, align, guide, channel, history, action, export, audit, design)." }
                }
            }
        }),
        json!({
            "name": "ps_document_info",
            "description": "Return active or named document dimensions, resolution, color mode, bit depth, color profile, and top layers.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "doc": { "description": "Optional document name or 0-based index." }
                }
            }
        }),
        json!({
            "name": "ps_open_document",
            "description": "Validate and open a PSD, PSB, PNG, JPEG, WebP, TIFF, or PDF document in Adobe Photoshop.",
            "inputSchema": {
                "type": "object",
                "required": ["path"],
                "properties": {
                    "path": { "type": "string" }
                }
            }
        }),
        json!({
            "name": "ps_save_document",
            "description": "Save the active Photoshop document in place or Save As to a target .psd path.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "doc": {},
                    "path": { "type": "string" },
                    "layers": { "type": "boolean" },
                    "asCopy": { "type": "boolean" }
                }
            }
        }),
        json!({
            "name": "ps_export",
            "description": "Export composite document or single layer to png, jpg, webp, psd, pdf, tiff, or layer_png.",
            "inputSchema": {
                "type": "object",
                "required": ["format", "outPath"],
                "properties": {
                    "doc": {},
                    "format": { "type": "string", "enum": ["png", "jpg", "jpeg", "webp", "psd", "pdf", "tiff", "layer_png"] },
                    "outPath": { "type": "string" },
                    "layer": { "description": "Required when format is layer_png." },
                    "quality": { "type": "integer" },
                    "transparency": { "type": "boolean" },
                    "lossless": { "type": "boolean" },
                    "layers": { "type": "boolean" },
                    "trim": { "type": "boolean" }
                }
            }
        }),
        json!({
            "name": "ps_layer_tree",
            "description": "Inspect the full recursive LayerSet and ArtLayer hierarchy with bounds, opacity, blend modes, and text.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "doc": {}
                }
            }
        }),
        json!({
            "name": "ps_layer_info",
            "description": "Inspect detailed geometry, kind, blend mode, opacity, and typography of one layer.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "doc": {},
                    "layer": { "description": "Layer name, ID, or omit for active layer." }
                }
            }
        }),
        json!({
            "name": "ps_do",
            "description": "Execute a single structured Photoshop operation (ActionManager + DOM). Use ps_catalog to browse all 163 operations.",
            "inputSchema": {
                "type": "object",
                "required": ["operation"],
                "properties": {
                    "operation": { "type": "string" },
                    "args": { "type": "object" },
                    "timeoutMs": { "type": "integer" }
                }
            }
        }),
        json!({
            "name": "ps_batch",
            "description": "Execute up to hundreds of Photoshop operations in a single round-trip with automatic DialogModes.NO suppression.",
            "inputSchema": {
                "type": "object",
                "required": ["operations"],
                "properties": {
                    "operations": {
                        "type": "array",
                        "items": {
                            "type": "object",
                            "required": ["operation"],
                            "properties": {
                                "operation": { "type": "string" },
                                "args": { "type": "object" }
                            }
                        }
                    },
                    "stopOnError": { "type": "boolean" },
                    "timeoutMs": { "type": "integer" }
                }
            }
        }),
        json!({
            "name": "ps_render_preview",
            "description": "Export composite preview to PNG, JPEG, or WebP for visual QA, with optional inline MCP image content block.",
            "inputSchema": {
                "type": "object",
                "required": ["outPath"],
                "properties": {
                    "doc": {},
                    "outPath": { "type": "string" },
                    "transparency": { "type": "boolean" },
                    "jpegQuality": { "type": "integer" },
                    "returnImage": { "type": "boolean" }
                }
            }
        }),
        json!({
            "name": "ps_render_layers_sheet",
            "description": "Export multiple named layers individually and stitch a visual contact-sheet grid natively in Rust.",
            "inputSchema": {
                "type": "object",
                "required": ["layers", "outPath"],
                "properties": {
                    "doc": {},
                    "layers": { "type": "array", "items": { "type": "string" } },
                    "outPath": { "type": "string" },
                    "columns": { "type": "integer" },
                    "tileWidth": { "type": "integer" },
                    "trim": { "type": "boolean" },
                    "returnImage": { "type": "boolean" }
                }
            }
        }),
        json!({
            "name": "ps_audit_document",
            "description": "Audit active Photoshop document for empty layers, hidden layers, Smart Object inventory, font usage, and color profile.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "doc": {}
                }
            }
        }),
        json!({
            "name": "ps_extract_palette",
            "description": "Extract a frequency-ranked color palette from the active Photoshop document OR directly from a PNG/JPEG/WebP image file in pure Rust.",
            "inputSchema": {
                "type": "object",
                "properties": {
                    "doc": {},
                    "imagePath": { "type": "string" },
                    "maxColors": { "type": "integer" }
                }
            }
        }),
        json!({
            "name": "ps_analyze_image",
            "description": "Pure-Rust image exposure, contrast, 16-bin luminance histogram, clipped shadow/highlight percentage, saturation, and dominant palette analyzer.",
            "inputSchema": {
                "type": "object",
                "required": ["path"],
                "properties": {
                    "path": { "type": "string" },
                    "maxColors": { "type": "integer" }
                }
            }
        }),
        json!({
            "name": "ps_eval_script",
            "description": "Execute raw ExtendScript inside Adobe Photoshop (disabled by default; requires launching with --allow-eval).",
            "inputSchema": {
                "type": "object",
                "required": ["code"],
                "properties": {
                    "code": { "type": "string" },
                    "timeoutMs": { "type": "integer" }
                }
            }
        }),
    ]
}

fn text_result(value: Value, is_error: bool) -> Value {
    let text = serde_json::to_string_pretty(&value).unwrap_or_else(|_| value.to_string());
    json!({
        "content": [{ "type": "text", "text": text }],
        "isError": is_error
    })
}

fn is_host_error(val: &Value) -> bool {
    !val.get("ok").and_then(Value::as_bool).unwrap_or(false)
}

pub async fn call_tool(name: &str, args: Value, bridge: &PhotoshopBridge) -> Result<Value> {
    match name {
        "ps_status" => {
            let status = bridge.status().await;
            let mut out = json!({
                "ok": true,
                "serverVersion": env!("CARGO_PKG_VERSION"),
                "operationCount": operation_count(),
                "bridge": status
            });
            if args.get("ping").and_then(Value::as_bool).unwrap_or(false) {
                match bridge
                    .execute(
                        "doc.list",
                        json!({"mode": "single", "operation": "doc.list", "args": {}}),
                        Some(25_000),
                    )
                    .await
                {
                    Ok(live) => out["liveSession"] = live,
                    Err(e) => out["liveSession"] = json!({"ok": false, "error": e.to_string()}),
                }
            }
            Ok(text_result(out, false))
        }
        "ps_set_target" => {
            let year = args
                .get("version")
                .and_then(Value::as_u64)
                .map(|v| v as u16);
            let exe = args
                .get("executable")
                .and_then(Value::as_str)
                .map(PathBuf::from);
            let transport = match args.get("transport").and_then(Value::as_str) {
                Some("auto") => Some(TransportPreference::Auto),
                Some("cep") => Some(TransportPreference::Cep),
                Some("cli") => Some(TransportPreference::Cli),
                Some(other) => {
                    return Err(PhotoshopMcpError::InvalidParams(format!(
                        "Unknown transport: {other}"
                    )))
                }
                None => None,
            };
            bridge.set_target(year, exe, transport).await;
            let status = bridge.status().await;
            Ok(text_result(json!({"ok": true, "bridge": status}), false))
        }
        "ps_catalog" => {
            let query = args.get("query").and_then(Value::as_str);
            let category = args.get("category").and_then(Value::as_str);
            let ops = query_catalog(query, category);
            Ok(text_result(
                json!({
                    "ok": true,
                    "totalOperations": operation_count(),
                    "matched": ops.len(),
                    "operations": ops
                }),
                false,
            ))
        }
        "ps_document_info" => {
            let res = bridge
                .execute(
                    "doc.info",
                    json!({"mode": "single", "operation": "doc.info", "args": args}),
                    None,
                )
                .await?;
            Ok(text_result(res.clone(), is_host_error(&res)))
        }
        "ps_open_document" => {
            let path = args
                .get("path")
                .and_then(Value::as_str)
                .ok_or_else(|| PhotoshopMcpError::InvalidParams("path is required".to_string()))?;
            if !Path::new(path).is_file() {
                return Err(PhotoshopMcpError::InvalidParams(format!(
                    "File does not exist: {path}"
                )));
            }
            let res = bridge
                .execute(
                    "doc.open",
                    json!({"mode": "single", "operation": "doc.open", "args": {"path": path}}),
                    None,
                )
                .await?;
            Ok(text_result(res.clone(), is_host_error(&res)))
        }
        "ps_save_document" => {
            let res = bridge
                .execute(
                    "doc.save",
                    json!({"mode": "single", "operation": "doc.save", "args": args}),
                    None,
                )
                .await?;
            Ok(text_result(res.clone(), is_host_error(&res)))
        }
        "ps_export" => handle_export(args, bridge).await,
        "ps_layer_tree" => {
            let res = bridge
                .execute(
                    "layer.tree",
                    json!({"mode": "single", "operation": "layer.tree", "args": args}),
                    None,
                )
                .await?;
            Ok(text_result(res.clone(), is_host_error(&res)))
        }
        "ps_layer_info" => {
            let res = bridge
                .execute(
                    "layer.info",
                    json!({"mode": "single", "operation": "layer.info", "args": args}),
                    None,
                )
                .await?;
            Ok(text_result(res.clone(), is_host_error(&res)))
        }
        "ps_do" => {
            let op = args
                .get("operation")
                .and_then(Value::as_str)
                .ok_or_else(|| {
                    PhotoshopMcpError::InvalidParams("operation is required".to_string())
                })?;
            let op_args = args.get("args").cloned().unwrap_or_else(|| json!({}));
            let timeout = args.get("timeoutMs").and_then(Value::as_u64);
            let res = bridge
                .execute(
                    op,
                    json!({"mode": "single", "operation": op, "args": op_args}),
                    timeout,
                )
                .await?;
            Ok(text_result(res.clone(), is_host_error(&res)))
        }
        "ps_batch" => {
            let ops = args
                .get("operations")
                .and_then(Value::as_array)
                .ok_or_else(|| {
                    PhotoshopMcpError::InvalidParams("operations array is required".to_string())
                })?;
            let stop_on_error = args
                .get("stopOnError")
                .and_then(Value::as_bool)
                .unwrap_or(true);
            let timeout = args.get("timeoutMs").and_then(Value::as_u64);
            let res = bridge
                .execute(
                    "batch",
                    json!({
                        "mode": "batch",
                        "operations": ops,
                        "stopOnError": stop_on_error
                    }),
                    timeout,
                )
                .await?;
            Ok(text_result(res.clone(), is_host_error(&res)))
        }
        "ps_render_preview" => handle_render_preview(args, bridge).await,
        "ps_render_layers_sheet" => handle_render_layers_sheet(args, bridge).await,
        "ps_audit_document" => {
            let res = bridge
                .execute(
                    "audit.document",
                    json!({"mode": "single", "operation": "audit.document", "args": args}),
                    None,
                )
                .await?;
            Ok(text_result(res.clone(), is_host_error(&res)))
        }
        "ps_extract_palette" => handle_extract_palette(args, bridge).await,
        "ps_analyze_image" => handle_analyze_image(args).await,
        "ps_eval_script" => {
            if !bridge.allow_eval().await {
                return Err(PhotoshopMcpError::EvalDisabled);
            }
            let code = args
                .get("code")
                .and_then(Value::as_str)
                .ok_or_else(|| PhotoshopMcpError::InvalidParams("code is required".to_string()))?;
            let timeout = args.get("timeoutMs").and_then(Value::as_u64);
            let res = bridge
                .execute("eval", json!({"mode": "eval", "code": code}), timeout)
                .await?;
            Ok(text_result(res.clone(), is_host_error(&res)))
        }
        other => Err(PhotoshopMcpError::InvalidParams(format!(
            "Unknown tool: {other}"
        ))),
    }
}

async fn handle_export(args: Value, bridge: &PhotoshopBridge) -> Result<Value> {
    let fmt = args
        .get("format")
        .and_then(Value::as_str)
        .ok_or_else(|| PhotoshopMcpError::InvalidParams("format is required".to_string()))?
        .to_ascii_lowercase();
    let op = match fmt.as_str() {
        "png" => "export.png",
        "jpg" | "jpeg" => "export.jpg",
        "webp" => "export.webp",
        "psd" => "export.psd",
        "pdf" => "export.pdf",
        "tiff" => "export.tiff",
        "layer_png" => "export.layer_png",
        _ => {
            return Err(PhotoshopMcpError::InvalidParams(format!(
                "Unsupported export format: {fmt}"
            )))
        }
    };
    let res = bridge
        .execute(
            op,
            json!({"mode": "single", "operation": op, "args": args}),
            Some(120_000),
        )
        .await?;
    Ok(text_result(res.clone(), is_host_error(&res)))
}

async fn handle_render_preview(args: Value, bridge: &PhotoshopBridge) -> Result<Value> {
    let out_str = args
        .get("outPath")
        .and_then(Value::as_str)
        .ok_or_else(|| PhotoshopMcpError::InvalidParams("outPath is required".to_string()))?;
    let transparency = args
        .get("transparency")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let return_image = args
        .get("returnImage")
        .and_then(Value::as_bool)
        .unwrap_or(false);
    let quality = args
        .get("jpegQuality")
        .and_then(Value::as_u64)
        .unwrap_or(92)
        .clamp(1, 100) as u8;

    let out_path = PathBuf::from(out_str);
    let ext = out_path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("png")
        .to_ascii_lowercase();
    let wants_jpeg = ext == "jpg" || ext == "jpeg";
    let wants_webp = ext == "webp";
    let png_target = if wants_jpeg || wants_webp {
        std::env::temp_dir().join(format!("psmcp_preview_{}.png", Uuid::new_v4()))
    } else {
        out_path.clone()
    };

    let mut op_args = json!({
        "outPath": png_target.to_string_lossy(),
        "transparency": transparency
    });
    if let Some(d) = args.get("doc") {
        op_args["doc"] = d.clone();
    }

    let res = bridge
        .execute(
            "export.png",
            json!({"mode": "single", "operation": "export.png", "args": op_args}),
            Some(120_000),
        )
        .await?;
    if is_host_error(&res) {
        return Ok(text_result(res, true));
    }

    if wants_jpeg {
        convert_png_to_jpeg(&png_target, &out_path, quality)?;
        let _ = std::fs::remove_file(&png_target);
    } else if wants_webp {
        convert_png_to_webp(&png_target, &out_path)?;
        let _ = std::fs::remove_file(&png_target);
    }

    let fmt_label = if wants_jpeg {
        "jpeg"
    } else if wants_webp {
        "webp"
    } else {
        "png"
    };
    let summary = json!({
        "ok": true,
        "path": out_path.to_string_lossy(),
        "format": fmt_label,
        "transport": res.get("transport"),
        "roundtripMs": res.get("roundtripMs")
    });

    if return_image {
        let bytes = std::fs::read(&out_path)?;
        let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
        let mime = if wants_jpeg {
            "image/jpeg"
        } else if wants_webp {
            "image/webp"
        } else {
            "image/png"
        };
        return Ok(json!({
            "content": [
                { "type": "text", "text": serde_json::to_string_pretty(&summary).unwrap_or_default() },
                { "type": "image", "data": b64, "mimeType": mime }
            ],
            "isError": false
        }));
    }

    Ok(text_result(summary, false))
}

async fn handle_render_layers_sheet(args: Value, bridge: &PhotoshopBridge) -> Result<Value> {
    let out_str = args
        .get("outPath")
        .and_then(Value::as_str)
        .ok_or_else(|| PhotoshopMcpError::InvalidParams("outPath is required".to_string()))?;
    let layer_names: Vec<String> = args
        .get("layers")
        .and_then(Value::as_array)
        .ok_or_else(|| PhotoshopMcpError::InvalidParams("layers array is required".to_string()))?
        .iter()
        .filter_map(Value::as_str)
        .map(String::from)
        .collect();
    if layer_names.is_empty() {
        return Err(PhotoshopMcpError::InvalidParams(
            "layers array cannot be empty".to_string(),
        ));
    }

    let cols = args.get("columns").and_then(Value::as_u64).unwrap_or(3) as u32;
    let tile_w = args.get("tileWidth").and_then(Value::as_u64).unwrap_or(480) as u32;
    let trim = args.get("trim").and_then(Value::as_bool).unwrap_or(false);
    let return_image = args
        .get("returnImage")
        .and_then(Value::as_bool)
        .unwrap_or(false);

    let tmp_dir = std::env::temp_dir().join(format!("psmcp_sheet_{}", Uuid::new_v4()));
    std::fs::create_dir_all(&tmp_dir)?;
    let mut ops = Vec::with_capacity(layer_names.len());
    let mut png_paths = Vec::with_capacity(layer_names.len());
    for (i, lname) in layer_names.iter().enumerate() {
        let p = tmp_dir.join(format!("layer_{i:03}.png"));
        ops.push(json!({
            "operation": "export.layer_png",
            "args": {
                "doc": args.get("doc"),
                "layer": lname,
                "outPath": p.to_string_lossy(),
                "trim": trim
            }
        }));
        png_paths.push(p);
    }

    let res = bridge
        .execute(
            "batch",
            json!({
                "mode": "batch",
                "operations": ops,
                "stopOnError": true
            }),
            Some(180_000),
        )
        .await?;

    if is_host_error(&res) {
        let _ = std::fs::remove_dir_all(&tmp_dir);
        return Ok(text_result(res, true));
    }

    let out_path = Path::new(out_str);
    let (w, h) = stitch_contact_sheet(&png_paths, out_path, cols, tile_w, 92)?;
    let _ = std::fs::remove_dir_all(&tmp_dir);

    let summary = json!({
        "ok": true,
        "path": out_str,
        "layerCount": png_paths.len(),
        "width": w,
        "height": h,
        "transport": res.get("transport"),
        "roundtripMs": res.get("roundtripMs")
    });

    if return_image {
        let bytes = std::fs::read(out_path)?;
        let b64 = base64::engine::general_purpose::STANDARD.encode(bytes);
        let mime = if out_str.to_ascii_lowercase().ends_with(".png") {
            "image/png"
        } else {
            "image/jpeg"
        };
        return Ok(json!({
            "content": [
                { "type": "text", "text": serde_json::to_string_pretty(&summary).unwrap_or_default() },
                { "type": "image", "data": b64, "mimeType": mime }
            ],
            "isError": false
        }));
    }

    Ok(text_result(summary, false))
}

async fn handle_extract_palette(args: Value, bridge: &PhotoshopBridge) -> Result<Value> {
    if let Some(img_path) = args.get("imagePath").and_then(Value::as_str) {
        let path_owned = img_path.to_string();
        let max_c = args.get("maxColors").and_then(Value::as_u64).unwrap_or(8) as usize;
        let colors = tokio::task::spawn_blocking(move || {
            extract_image_palette(Path::new(&path_owned), max_c)
        })
        .await
        .map_err(|e| PhotoshopMcpError::Image(format!("Palette task panicked: {e}")))??;
        return Ok(text_result(
            json!({
                "ok": true,
                "source": "image",
                "path": img_path,
                "count": colors.len(),
                "colors": colors
            }),
            false,
        ));
    }

    let res = bridge
        .execute(
            "audit.palette",
            json!({"mode": "single", "operation": "audit.palette", "args": args}),
            None,
        )
        .await?;
    Ok(text_result(res.clone(), is_host_error(&res)))
}

async fn handle_analyze_image(args: Value) -> Result<Value> {
    let path_str = args
        .get("path")
        .and_then(Value::as_str)
        .ok_or_else(|| PhotoshopMcpError::InvalidParams("path is required".to_string()))?;
    let max_c = args.get("maxColors").and_then(Value::as_u64).unwrap_or(6) as usize;
    let owned = path_str.to_string();
    let report = tokio::task::spawn_blocking(move || analyze_image_file(Path::new(&owned), max_c))
        .await
        .map_err(|e| PhotoshopMcpError::Image(format!("Analyze task panicked: {e}")))??;
    Ok(text_result(
        json!({
            "ok": true,
            "path": path_str,
            "analysis": report
        }),
        false,
    ))
}
