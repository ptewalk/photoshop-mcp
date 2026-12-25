mod bridge;
mod catalog;
mod cli;
mod error;
mod imaging;
mod installer;
mod mcp;

use crate::bridge::discovery::{discover_installations, resolve_target_installation};
use crate::bridge::{BridgeTarget, PhotoshopBridge, TransportPreference};
use crate::cli::{Cli, Commands};
use crate::error::Result;
use crate::imaging::{analyze_image_file, extract_image_palette};
use crate::installer::configure::{render_client_snippet, write_client_config};
use crate::installer::{check_cep_debug_mode, install_bridge, is_cep_installed, uninstall_bridge};
use crate::mcp::protocol::run_stdio_server;
use clap::Parser;
use serde_json::json;
use std::time::Duration;

#[tokio::main]
async fn main() {
    let cli = Cli::parse();
    let res = match cli.command {
        None => run_serve(None, None, 48741, TransportPreference::Auto, false, 60_000).await,
        Some(Commands::Serve {
            photoshop_version,
            photoshop_exe,
            port,
            transport,
            allow_eval,
            timeout_ms,
        }) => {
            run_serve(
                photoshop_version,
                photoshop_exe,
                port,
                transport.into(),
                allow_eval,
                timeout_ms,
            )
            .await
        }
        Some(Commands::Install) => run_install(),
        Some(Commands::Uninstall) => run_uninstall(),
        Some(Commands::Configure {
            client,
            photoshop_version,
            port,
            write,
        }) => run_configure(client, photoshop_version, port, write),
        Some(Commands::Versions) => run_versions().await,
        Some(Commands::Analyze { image, max_colors }) => run_analyze(image, max_colors),
        Some(Commands::Palette { image, max_colors }) => run_palette(image, max_colors),
        Some(Commands::Doctor {
            photoshop_version,
            ping,
        }) => run_doctor(photoshop_version, ping).await,
    };

    if let Err(err) = res {
        eprintln!("photoshop-mcp error: {err}");
        std::process::exit(1);
    }
}

async fn run_serve(
    photoshop_version: Option<u16>,
    photoshop_exe: Option<std::path::PathBuf>,
    port: u16,
    transport: TransportPreference,
    allow_eval: bool,
    timeout_ms: u64,
) -> Result<()> {
    let bridge = PhotoshopBridge::new(
        BridgeTarget {
            version_year: photoshop_version,
            explicit_exe: photoshop_exe,
            transport,
            allow_eval,
        },
        Duration::from_millis(timeout_ms),
    );
    let _ = bridge.start(port).await;
    run_stdio_server(bridge).await?;
    Ok(())
}

fn run_install() -> Result<()> {
    let report = install_bridge()?;
    println!("{}", serde_json::to_string_pretty(&report)?);
    eprintln!(
        "Installed Photoshop MCP Bridge CEP panel.\nRestart Adobe Photoshop and open Window -> Extensions -> Photoshop MCP Bridge for sub-15ms live execution."
    );
    Ok(())
}

fn run_uninstall() -> Result<()> {
    let removed = uninstall_bridge()?;
    println!(
        "{}",
        serde_json::to_string_pretty(&json!({
            "ok": true,
            "removed": removed.map(|p| p.to_string_lossy().to_string())
        }))?
    );
    Ok(())
}

fn run_configure(
    client: installer::configure::ClientKind,
    photoshop_version: Option<u16>,
    port: u16,
    write: bool,
) -> Result<()> {
    if write {
        let path = write_client_config(client, photoshop_version, port)?;
        println!(
            "{}",
            serde_json::to_string_pretty(&json!({
                "ok": true,
                "writtenTo": path.to_string_lossy()
            }))?
        );
    } else {
        let (path, snippet) = render_client_snippet(client, photoshop_version, port)?;
        eprintln!("# Target config file: {}", path.display());
        println!("{snippet}");
    }
    Ok(())
}

async fn run_versions() -> Result<()> {
    let installs = discover_installations().await;
    println!(
        "{}",
        serde_json::to_string_pretty(&json!({
            "count": installs.len(),
            "installations": installs
        }))?
    );
    Ok(())
}

fn run_analyze(image: std::path::PathBuf, max_colors: usize) -> Result<()> {
    let report = analyze_image_file(&image, max_colors)?;
    println!(
        "{}",
        serde_json::to_string_pretty(&json!({
            "ok": true,
            "path": image.to_string_lossy(),
            "analysis": report
        }))?
    );
    Ok(())
}

fn run_palette(image: std::path::PathBuf, max_colors: usize) -> Result<()> {
    let colors = extract_image_palette(&image, max_colors)?;
    println!(
        "{}",
        serde_json::to_string_pretty(&json!({
            "ok": true,
            "path": image.to_string_lossy(),
            "count": colors.len(),
            "colors": colors
        }))?
    );
    Ok(())
}

async fn run_doctor(photoshop_version: Option<u16>, ping: bool) -> Result<()> {
    let installs = discover_installations().await;
    let resolved = resolve_target_installation(photoshop_version, None).await;
    let cep_installed = is_cep_installed();
    let cep_debug = check_cep_debug_mode();

    let mut report = json!({
        "serverVersion": env!("CARGO_PKG_VERSION"),
        "operationCount": catalog::operation_count(),
        "cepPanelInstalled": cep_installed,
        "cepPlayerDebugMode": cep_debug,
        "installations": installs,
        "resolvedTarget": resolved
    });

    if ping {
        let bridge = PhotoshopBridge::new(
            BridgeTarget {
                version_year: photoshop_version,
                explicit_exe: None,
                transport: TransportPreference::Cli,
                allow_eval: false,
            },
            Duration::from_secs(30),
        );
        match bridge
            .execute(
                "doc.list",
                json!({"mode": "single", "operation": "doc.list", "args": {}}),
                Some(30_000),
            )
            .await
        {
            Ok(res) => report["livePing"] = res,
            Err(e) => report["livePing"] = json!({"ok": false, "error": e.to_string()}),
        }
    }

    println!("{}", serde_json::to_string_pretty(&report)?);
    Ok(())
}
