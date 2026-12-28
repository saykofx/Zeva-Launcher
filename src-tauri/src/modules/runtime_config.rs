use base64::Engine;
use ed25519_dalek::{Signature, VerifyingKey};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RuntimeConfig {
    pub api_base_url: String,
    pub ws_url: String,
    pub download_base_url: String,
    #[serde(default)]
    pub game_version: Option<String>,
    #[serde(default)]
    pub caldera_port: Option<u16>,
    pub issued_at_unix_ms: u64,
    pub expires_at_unix_ms: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(untagged)]
enum SignedConfigEnvelope {
    V1 { payload: RuntimeConfig, signature_b64: String },
    V2 { payload_json: String, signature_b64: String },
}

const DEFAULT_API_BASE_URL: &str = "http://127.0.0.1:3551/h/d/v1";
const DEFAULT_WS_URL: &str = "ws://127.0.0.1:9999";
const DEFAULT_DOWNLOAD_BASE_URL: &str = "http://127.0.0.1:3551";

const CONFIG_URL: &str = "http://127.0.0.1:3551/h/d/v1/launcher/runtime-config";
const CACHE_FILE_NAME: &str = "runtime-config.json";

const CONFIG_SIGNING_PUBKEY_B64: Option<&str> = option_env!("NEXT_RUNTIME_CONFIG_PUBKEY_B64");

fn verify_envelope(envelope: &SignedConfigEnvelope) -> Result<RuntimeConfig, String> {
    let pubkey_b64 = match CONFIG_SIGNING_PUBKEY_B64 {
        Some(v) if !v.trim().is_empty() => v.trim(),
        _ => return Err("Runtime config signing key not configured".to_string()),
    };

    let (payload_bytes, payload) = match envelope {
        SignedConfigEnvelope::V1 {
            payload,
            signature_b64: _,
        } => (
            serde_json::to_vec(payload).map_err(|e| format!("Serialize error: {e}"))?,
            payload.clone(),
        ),
        SignedConfigEnvelope::V2 {
            payload_json,
            signature_b64: _,
        } => {
            let payload: RuntimeConfig = serde_json::from_str(payload_json)
                .map_err(|e| format!("Runtime config payload decode failed: {e}"))?;
            (payload_json.as_bytes().to_vec(), payload)
        }
    };

    let signature_b64 = match envelope {
        SignedConfigEnvelope::V1 { signature_b64, .. } => signature_b64,
        SignedConfigEnvelope::V2 { signature_b64, .. } => signature_b64,
    };

    let signature_bytes = base64::engine::general_purpose::STANDARD
        .decode(signature_b64)
        .map_err(|e| format!("Invalid signature encoding: {e}"))?;

    let signature = Signature::from_slice(&signature_bytes)
        .map_err(|_| "Invalid signature length".to_string())?;

    let pubkey_bytes = base64::engine::general_purpose::STANDARD
        .decode(pubkey_b64)
        .map_err(|e| format!("Invalid pubkey encoding: {e}"))?;

    let verifying_key = VerifyingKey::from_bytes(
        pubkey_bytes
            .as_slice()
            .try_into()
            .map_err(|_| "Invalid pubkey length".to_string())?,
    )
    .map_err(|e| format!("Invalid pubkey: {e}"))?;

    verifying_key
        .verify_strict(&payload_bytes, &signature)
        .map_err(|_| "Invalid runtime config signature".to_string())?;

    validate_config(&payload)?;
    Ok(payload)
}

fn validate_config(config: &RuntimeConfig) -> Result<(), String> {
    if config.api_base_url.trim().is_empty()
        || config.ws_url.trim().is_empty()
        || config.download_base_url.trim().is_empty()
    {
        return Err("Runtime config contains empty fields".to_string());
    }

    if config.expires_at_unix_ms <= config.issued_at_unix_ms {
        return Err("Runtime config expiry is invalid".to_string());
    }

    if !is_allowed_http_url(&config.api_base_url) {
        return Err("Runtime config api_base_url is invalid".to_string());
    }
    if !is_allowed_ws_url(&config.ws_url) {
        return Err("Runtime config ws_url is invalid".to_string());
    }
    if !is_allowed_http_url(&config.download_base_url) {
        return Err("Runtime config download_base_url is invalid".to_string());
    }

    Ok(())
}

fn is_allowed_http_url(value: &str) -> bool {
    let lower = value.trim().to_ascii_lowercase();
    lower.starts_with("https://") || lower.starts_with("http://")
}

fn is_allowed_ws_url(value: &str) -> bool {
    let lower = value.trim().to_ascii_lowercase();
    lower.starts_with("wss://") || lower.starts_with("ws://")
}

fn default_config(now_unix_ms: u64) -> RuntimeConfig {
    RuntimeConfig {
        api_base_url: DEFAULT_API_BASE_URL.to_string(),
        ws_url: DEFAULT_WS_URL.to_string(),
        download_base_url: DEFAULT_DOWNLOAD_BASE_URL.to_string(),
        game_version: Some("16.50".to_string()),
        caldera_port: None,
        issued_at_unix_ms: now_unix_ms,
        expires_at_unix_ms: now_unix_ms.saturating_add(6 * 60 * 60 * 1000),
    }
}

fn now_unix_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn cache_path(app: &AppHandle) -> Result<std::path::PathBuf, String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Path error: {e}"))?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("Create dir error: {e}"))?;
    Ok(dir.join(CACHE_FILE_NAME))
}

fn load_cached(app: &AppHandle, now_ms: u64) -> Result<Option<RuntimeConfig>, String> {
    let path = cache_path(app)?;
    let bytes = match std::fs::read(&path) {
        Ok(v) => v,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(format!("Read cache error: {e}")),
    };

    if String::from_utf8_lossy(&bytes).contains("26.22.30.65") {
        let _ = std::fs::remove_file(&path);
        return Ok(None);
    }

    let config: RuntimeConfig =
        serde_json::from_slice(&bytes).map_err(|e| format!("Cache parse error: {e}"))?;

    if config.expires_at_unix_ms <= now_ms {
        return Ok(None);
    }

    Ok(Some(config))
}

fn store_cached(app: &AppHandle, config: &RuntimeConfig) -> Result<(), String> {
    let path = cache_path(app)?;
    let bytes = serde_json::to_vec(config).map_err(|e| format!("Cache encode error: {e}"))?;
    std::fs::write(path, bytes).map_err(|e| format!("Write cache error: {e}"))
}

async fn fetch_remote() -> Result<RuntimeConfig, String> {
    let client = reqwest::Client::new();
    let response = client
        .get(CONFIG_URL)
        .send()
        .await
        .map_err(|e| format!("Runtime config request failed: {e}"))?;

    if !response.status().is_success() {
        return Err(format!(
            "Runtime config request failed: HTTP {}",
            response.status()
        ));
    }

    let body = response
        .text()
        .await
        .map_err(|e| format!("Runtime config read failed: {e}"))?;

    if let Ok(config) = serde_json::from_str::<RuntimeConfig>(&body) {
        validate_config(&config)?;
        return Ok(config);
    }

    let envelope: SignedConfigEnvelope = serde_json::from_str(&body)
        .map_err(|e| format!("Runtime config decode failed: {e}"))?;

    verify_envelope(&envelope)
}

#[tauri::command]
pub async fn get_runtime_config(app: AppHandle) -> Result<RuntimeConfig, String> {
    let now_ms = now_unix_ms();

    if let Some(cached) = load_cached(&app, now_ms)? {
        return Ok(cached);
    }

    match fetch_remote().await {
        Ok(config) => {
            let _ = store_cached(&app, &config);
            Ok(config)
        }
        Err(_) => Ok(default_config(now_ms)),
    }
}
