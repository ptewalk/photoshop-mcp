use image::{Rgb, RgbImage};
use serde_json::{json, Value};
use std::process::Stdio;
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::net::TcpStream;
use tokio::process::Command;

async fn rpc(
    stdin: &mut tokio::process::ChildStdin,
    lines: &mut tokio::io::Lines<BufReader<tokio::process::ChildStdout>>,
    msg: Value,
) -> Value {
    let mut bytes = serde_json::to_vec(&msg).unwrap();
    bytes.push(b'\n');
    stdin.write_all(&bytes).await.unwrap();
    stdin.flush().await.unwrap();
    let line = tokio::time::timeout(Duration::from_secs(20), lines.next_line())
        .await
        .expect("timed out waiting for MCP response")
        .unwrap()
        .expect("MCP stdout closed");
    serde_json::from_str(&line).unwrap()
}

async fn http_request(port: u16, method: &str, path: &str, body: Option<&str>) -> (u16, String) {
    let mut stream = TcpStream::connect(("127.0.0.1", port)).await.unwrap();
    let body_bytes = body.unwrap_or("").as_bytes();
    let req = format!(
        "{method} {path} HTTP/1.1\r\nHost: 127.0.0.1:{port}\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        body_bytes.len()
    );
    stream.write_all(req.as_bytes()).await.unwrap();
    if !body_bytes.is_empty() {
        stream.write_all(body_bytes).await.unwrap();
    }
    let mut resp = Vec::new();
    stream.read_to_end(&mut resp).await.unwrap();
    let text = String::from_utf8_lossy(&resp).to_string();
    let (head, rest) = text.split_once("\r\n\r\n").unwrap_or((&text, ""));
    let status = head
        .lines()
        .next()
        .and_then(|l| l.split_whitespace().nth(1))
        .and_then(|s| s.parse::<u16>().ok())
        .unwrap_or(0);
    (status, rest.to_string())
}

#[tokio::test(flavor = "multi_thread", worker_threads = 2)]
async fn mcp_stdio_and_cep_bridge_roundtrip() {
    let bin = env!("CARGO_BIN_EXE_photoshop-mcp");
    let port: u16 = 48794;

    let mut child = Command::new(bin)
        .args(["serve", "--port", &port.to_string(), "--transport", "cep"])
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .expect("failed to spawn photoshop-mcp");

    let mut stdin = child.stdin.take().unwrap();
    let stdout = child.stdout.take().unwrap();
    let mut lines = BufReader::new(stdout).lines();

    let init = rpc(
        &mut stdin,
        &mut lines,
        json!({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-03-26"}}),
    )
    .await;
    assert_eq!(init["result"]["serverInfo"]["name"], "photoshop-mcp");

    let list = rpc(
        &mut stdin,
        &mut lines,
        json!({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}),
    )
    .await;
    let tools = list["result"]["tools"].as_array().unwrap();
    assert_eq!(tools.len(), 17);

    let cat = rpc(
        &mut stdin,
        &mut lines,
        json!({"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "ps_catalog", "arguments": {}}}),
    )
    .await;
    let cat_body: Value =
        serde_json::from_str(cat["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
    assert!(cat_body["totalOperations"].as_u64().unwrap() >= 160);

    let eval_denied = rpc(
        &mut stdin,
        &mut lines,
        json!({"jsonrpc": "2.0", "id": 4, "method": "tools/call", "params": {"name": "ps_eval_script", "arguments": {"code": "1+1"}}}),
    )
    .await;
    assert_eq!(eval_denied["result"]["isError"], true);

    let img_path = std::env::temp_dir().join("photoshop_mcp_analyze_test.png");
    let mut img = RgbImage::from_pixel(120, 60, Rgb([49, 168, 255]));
    for y in 0..60 {
        for x in 60..120 {
            img.put_pixel(x, y, Rgb([14, 18, 28]));
        }
    }
    img.save(&img_path).unwrap();
    let an = rpc(
        &mut stdin,
        &mut lines,
        json!({
            "jsonrpc": "2.0",
            "id": 5,
            "method": "tools/call",
            "params": {
                "name": "ps_analyze_image",
                "arguments": {"path": img_path.to_string_lossy(), "maxColors": 4}
            }
        }),
    )
    .await;
    let _ = std::fs::remove_file(&img_path);
    let an_body: Value =
        serde_json::from_str(an["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
    assert_eq!(an_body["ok"], true);
    assert_eq!(an_body["analysis"]["width"], 120);
    assert_eq!(
        an_body["analysis"]["luma_histogram_16"]
            .as_array()
            .unwrap()
            .len(),
        16
    );

    let cep_task = tokio::spawn(async move {
        let mut saw_bootstrap = false;
        let mut saw_cached = false;
        for step in 0..2 {
            let (status, body) = http_request(
                port,
                "GET",
                "/poll?session=test-ps&year=2027&version=28.1.0&document=Poster.psd",
                None,
            )
            .await;
            assert_eq!(status, 200);
            let job: Value = serde_json::from_str(&body).unwrap();
            if step == 0 {
                let bs = job["bootstrap"].as_str().unwrap_or("");
                assert!(bs.contains("__PSMCP__"));
                assert!(bs.contains("shape.from_svg_d"));
                saw_bootstrap = true;
            } else {
                assert!(job["bootstrap"].is_null());
                saw_cached = true;
            }
            let reply = json!({
                "id": job["id"],
                "sessionId": "test-ps",
                "raw": "{\"ok\":true,\"result\":{\"name\":\"HeroCard\",\"id\":7}}",
                "durationMs": 5
            })
            .to_string();
            let (post_status, _) = http_request(port, "POST", "/result", Some(&reply)).await;
            assert_eq!(post_status, 200);
        }
        (saw_bootstrap, saw_cached)
    });

    let mut registered = false;
    for _ in 0..80 {
        let (hs, hb) = http_request(port, "GET", "/health", None).await;
        let ready = hs == 200
            && serde_json::from_str::<Value>(&hb)
                .ok()
                .and_then(|v| v["sessions"].as_array().map(|a| !a.is_empty()))
                .unwrap_or(false);
        if ready {
            registered = true;
            break;
        }
        tokio::time::sleep(Duration::from_millis(50)).await;
    }
    assert!(registered, "CEP session failed to register in time");

    let status_res = rpc(
        &mut stdin,
        &mut lines,
        json!({"jsonrpc": "2.0", "id": 6, "method": "tools/call", "params": {"name": "ps_status", "arguments": {}}}),
    )
    .await;
    let status_body: Value =
        serde_json::from_str(status_res["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
    assert_eq!(
        status_body["bridge"]["cep_sessions"]
            .as_array()
            .unwrap()
            .len(),
        1
    );

    let call1 = rpc(
        &mut stdin,
        &mut lines,
        json!({
            "jsonrpc": "2.0",
            "id": 7,
            "method": "tools/call",
            "params": {
                "name": "ps_do",
                "arguments": {"operation": "shape.rounded_rect", "args": {"x": 40, "y": 40, "width": 300, "height": 180, "radius": 20}}
            }
        }),
    )
    .await;
    let body1: Value =
        serde_json::from_str(call1["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
    assert_eq!(body1["ok"], true);
    assert_eq!(body1["transport"], "cep");

    let call2 = rpc(
        &mut stdin,
        &mut lines,
        json!({
            "jsonrpc": "2.0",
            "id": 8,
            "method": "tools/call",
            "params": {"name": "ps_document_info", "arguments": {}}
        }),
    )
    .await;
    let body2: Value =
        serde_json::from_str(call2["result"]["content"][0]["text"].as_str().unwrap()).unwrap();
    assert_eq!(body2["ok"], true);
    assert_eq!(body2["transport"], "cep");

    let (saw_bs, saw_cached) = cep_task.await.unwrap();
    assert!(saw_bs);
    assert!(saw_cached);

    let _ = child.kill().await;
}
