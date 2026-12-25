use serde_json::Value;
use std::path::Path;

pub const ENGINE_CORE_JSX: &str = include_str!("../../jsx/engine.jsx");
pub const ENGINE_EXT_JSX: &str = include_str!("../../jsx/engine_ext.jsx");
pub const CEP_MANIFEST_XML: &str = include_str!("../../cep/CSXS/manifest.xml");
pub const CEP_INDEX_HTML: &str = include_str!("../../cep/index.html");
pub const CEP_STYLE_CSS: &str = include_str!("../../cep/style.css");
pub const CEP_APP_JS: &str = include_str!("../../cep/app.js");
pub const CEP_HOST_JSX: &str = include_str!("../../cep/host/bridge.jsx");

pub fn combined_engine_jsx() -> String {
    let core = ENGINE_CORE_JSX.replace("\r\n", "\n");
    let ext = ENGINE_EXT_JSX.replace("\r\n", "\n");
    format!("{core}\n{ext}")
}

pub fn build_cli_runner_script(payload: &Value, result_path: &Path) -> String {
    let payload_str = serde_json::to_string(payload).unwrap_or_else(|_| "{}".to_string());
    let encoded_payload =
        serde_json::to_string(&payload_str).unwrap_or_else(|_| "\"{}\"".to_string());
    let path_norm = result_path.to_string_lossy().replace('\\', "/");
    let encoded_path = serde_json::to_string(&path_norm).unwrap_or_else(|_| "\"\"".to_string());
    let engine = combined_engine_jsx();
    format!(
        "(function(){{\nvar __finalPath = {path};\nvar __out = \"\";\ntry {{\n{engine}\n__out = $.global.__PSMCP__.handle({payload});\n}} catch (__fatal) {{\nvar __msg = String(__fatal && __fatal.message ? __fatal.message : __fatal).replace(/\\\\/g, \"\\\\\\\\\").replace(/\"/g, \"\\\\\\\"\");\nvar __ln = (__fatal && __fatal.line) ? __fatal.line : 0;\n__out = '{{\"ok\":false,\"error\":\"' + __msg + '\",\"line\":' + __ln + '}}';\n}}\nvar __tmpFile = new File(__finalPath + \".tmp\");\n__tmpFile.encoding = \"UTF-8\";\nif (__tmpFile.open(\"w\")) {{\n  __tmpFile.write(__out);\n  __tmpFile.close();\n  var __dest = new File(__finalPath);\n  if (__dest.exists) {{ __dest.remove(); }}\n  __tmpFile.rename(__dest.name);\n}}\n}})();\n",
        engine = engine,
        payload = encoded_payload,
        path = encoded_path
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn cli_runner_embeds_dual_engine_and_payload() {
        let script = build_cli_runner_script(
            &json!({"mode":"single","operation":"shape.from_svg_d"}),
            Path::new("C:/tmp/out.json"),
        );
        assert!(script.contains("__PSMCP__"));
        assert!(script.contains("shape.from_svg_d"));
        assert!(script.contains("design.create_neon_glow_text"));
        assert!(script.contains("C:/tmp/out.json"));
    }
}
