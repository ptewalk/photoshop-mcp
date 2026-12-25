use crate::bridge::TransportPreference;
use crate::installer::configure::ClientKind;
use clap::{Parser, Subcommand, ValueEnum};
use std::path::PathBuf;

#[derive(Debug, Clone, Copy, ValueEnum)]
pub enum TransportArg {
    Auto,
    Cep,
    Cli,
}

impl From<TransportArg> for TransportPreference {
    fn from(value: TransportArg) -> Self {
        match value {
            TransportArg::Auto => TransportPreference::Auto,
            TransportArg::Cep => TransportPreference::Cep,
            TransportArg::Cli => TransportPreference::Cli,
        }
    }
}

#[derive(Debug, Parser)]
#[command(
    name = "photoshop-mcp",
    version,
    about = "Open-source native Rust MCP server and live bridge for Adobe Photoshop"
)]
pub struct Cli {
    #[command(subcommand)]
    pub command: Option<Commands>,
}

#[derive(Debug, Subcommand)]
pub enum Commands {
    Serve {
        #[arg(long, env = "PHOTOSHOP_MCP_VERSION")]
        photoshop_version: Option<u16>,

        #[arg(long, env = "PHOTOSHOP_MCP_EXE")]
        photoshop_exe: Option<PathBuf>,

        #[arg(long, default_value_t = 48741, env = "PHOTOSHOP_MCP_PORT")]
        port: u16,

        #[arg(long, value_enum, default_value_t = TransportArg::Auto, env = "PHOTOSHOP_MCP_TRANSPORT")]
        transport: TransportArg,

        #[arg(long, default_value_t = false, env = "PHOTOSHOP_MCP_ALLOW_EVAL")]
        allow_eval: bool,

        #[arg(long, default_value_t = 60000)]
        timeout_ms: u64,
    },
    Install,
    Uninstall,
    Configure {
        #[arg(long, value_enum)]
        client: ClientKind,

        #[arg(long)]
        photoshop_version: Option<u16>,

        #[arg(long, default_value_t = 48741)]
        port: u16,

        #[arg(long, default_value_t = false)]
        write: bool,
    },
    Versions,
    Analyze {
        image: PathBuf,

        #[arg(long, default_value_t = 6)]
        max_colors: usize,
    },
    Palette {
        image: PathBuf,

        #[arg(long, default_value_t = 8)]
        max_colors: usize,
    },
    Doctor {
        #[arg(long)]
        photoshop_version: Option<u16>,

        #[arg(long, default_value_t = false)]
        ping: bool,
    },
}
