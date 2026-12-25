use thiserror::Error;

#[derive(Debug, Error)]
pub enum PhotoshopMcpError {
    #[error("IO error: {0}")]
    Io(#[from] std::io::Error),
    #[error("JSON error: {0}")]
    Json(#[from] serde_json::Error),
    #[error("Adobe Photoshop installation not found: {0}")]
    NoPhotoshopFound(String),
    #[error("Bridge timeout after {0} ms")]
    BridgeTimeout(u64),
    #[error("Photoshop execution failed: {0}")]
    Execution(String),
    #[error("Invalid parameters: {0}")]
    InvalidParams(String),
    #[error("Raw eval_script is disabled; launch with --allow-eval to enable")]
    EvalDisabled,
    #[error("Image processing error: {0}")]
    Image(String),
    #[error("System configuration error: {0}")]
    Config(String),
}

pub type Result<T> = std::result::Result<T, PhotoshopMcpError>;
