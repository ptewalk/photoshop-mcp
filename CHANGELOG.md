# Changelog

All notable changes to `photoshop-mcp` are documented in this file.

## [0.1.0] - 2026-12-25

### Added
- Native single-binary Rust MCP server (`photoshop-mcp`) with zero runtime dependencies.
- 17 MCP tools (`ps_status`, `ps_set_target`, `ps_catalog`, `ps_document_info`, `ps_open_document`, `ps_save_document`, `ps_export`, `ps_layer_tree`, `ps_layer_info`, `ps_do`, `ps_batch`, `ps_render_preview`, `ps_render_layers_sheet`, `ps_audit_document`, `ps_extract_palette`, `ps_analyze_image`, `ps_eval_script`).
- 163 structured Photoshop operations across 19 categories via dual ES3 + ActionManager engine (`jsx/engine.jsx` + `jsx/engine_ext.jsx`).
- Non-destructive ActionManager support for Adjustment Layers, Smart Objects, Vector Shape Layers, SVG `<path d="...">` imports, Layer Masks, Select Subject, and stack-preserving Layer Styles (`Lefx`).
- Pure-Rust image exposure, contrast, 16-bin luminance histogram, clipping percentage, saturation, and dominant palette analyzer (`ps_analyze_image` & `photoshop-mcp analyze`).
- Hybrid 2-tier Photoshop bridge: embedded live CEP panel (`com.photoshopmcp.bridge` on loopback port `48741`) plus zero-setup Windows COM (`Photoshop.Application.<com_ver>.DoJavaScriptFile`) and macOS `osascript` fallback.
- Auto-discovery of Adobe Photoshop installations (including Photoshop 2027 / v28.1 / COM `210`), one-command `install` / `uninstall` / `configure` / `doctor` CLI, and Windows CI/Release automation.
