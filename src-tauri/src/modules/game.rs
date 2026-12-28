use std::ffi::{CString, OsString};
use std::mem::zeroed;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use winapi::um::handleapi::CloseHandle;
use winapi::um::processthreadsapi::{CreateProcessA, ResumeThread, PROCESS_INFORMATION, STARTUPINFOA};
use winapi::um::winbase::CREATE_SUSPENDED;

use crate::utilities;

const CREATE_NO_WINDOW: u32 = 0x08000000;
const DEFAULT_EXECUTABLE: &str =
    "FortniteGame\\Binaries\\Win64\\FortniteClient-Win64-Shipping.exe";

fn write_zeva_config(root_dir: &Path, game_path: &Path) -> Result<(), String> {
    let zeva_dir = root_dir.join("Zeva");
    std::fs::create_dir_all(&zeva_dir)
        .map_err(|e| format!("Failed to create Zeva directory: {}", e))?;

    let executable = match game_path.strip_prefix(root_dir) {
        Ok(relative) => {
            let value = relative.to_string_lossy().replace('/', "\\");
            if value.is_empty() {
                DEFAULT_EXECUTABLE.to_string()
            } else {
                value
            }
        }
        Err(_) => DEFAULT_EXECUTABLE.to_string(),
    };

    let now_ms = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0);
    let client_id = format!("zeva-launcher-{}-{now_ms}", std::process::id());

    let config_path = zeva_dir.join("Config.json");
    let legacy_config_path = zeva_dir.join("config.json");
    let existing_config_path = if config_path.exists() {
        Some(config_path.clone())
    } else if legacy_config_path.exists() {
        Some(legacy_config_path)
    } else {
        None
    };

    let splash = existing_config_path
        .and_then(|path| std::fs::read_to_string(path).ok())
        .and_then(|existing| serde_json::from_str::<serde_json::Value>(&existing).ok())
        .and_then(|json| json.get("Splash").and_then(|value| value.as_str()).map(str::to_string))
        .unwrap_or_else(|| {
            if zeva_dir.join("SplashScreen.png").exists() {
                "SplashScreen.png".to_string()
            } else if zeva_dir.join("SplashZeva.png").exists() {
                "SplashZeva.png".to_string()
            } else {
                "Splash.png".to_string()
            }
        });

    let config = serde_json::json!({
        "ClientID": client_id,
        "Executable": executable,
        "Splash": splash
    });

    let serialized = serde_json::to_string_pretty(&config)
        .map_err(|e| format!("Failed to serialize Zeva config: {}", e))?;

    std::fs::write(zeva_dir.join("Config.json"), &serialized)
        .map_err(|e| format!("Failed to write Zeva Config.json: {}", e))?;
    let _ = std::fs::write(zeva_dir.join("config.json"), &serialized);

    Ok(())
}

fn spawn_suspended_process(
    executable: &Path,
    args: &[OsString],
    working_dir: &Path,
) -> Result<PROCESS_INFORMATION, String> {
    let exe_str = executable
        .to_str()
        .ok_or_else(|| format!("Invalid executable path: {}", executable.display()))?;
    let cwd_str = working_dir
        .to_str()
        .ok_or_else(|| format!("Invalid working directory: {}", working_dir.display()))?;

    let args_str: String = args
        .iter()
        .map(|arg| arg.to_string_lossy())
        .collect::<Vec<_>>()
        .join(" ");

    let cmd_line = if args_str.is_empty() {
        format!("\"{}\"", exe_str)
    } else {
        format!("\"{}\" {}", exe_str, args_str)
    };

    let mut cmd_buf: Vec<u8> = cmd_line.into_bytes();
    cmd_buf.push(0);

    let cwd_cstring = CString::new(cwd_str).map_err(|e| format!("CString error: {}", e))?;

    let mut startup_info: STARTUPINFOA = unsafe { zeroed() };
    startup_info.cb = std::mem::size_of::<STARTUPINFOA>() as u32;
    let mut process_info: PROCESS_INFORMATION = unsafe { zeroed() };

    let success = unsafe {
        CreateProcessA(
            std::ptr::null(),
            cmd_buf.as_mut_ptr() as *mut i8,
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            0,
            CREATE_NO_WINDOW | CREATE_SUSPENDED,
            std::ptr::null_mut(),
            cwd_cstring.as_ptr(),
            &mut startup_info,
            &mut process_info,
        )
    };

    if success == 0 {
        return Err(format!(
            "Failed to start {}: {}",
            executable.display(),
            std::io::Error::last_os_error()
        ));
    }

    Ok(process_info)
}

fn resume_process(process_info: &PROCESS_INFORMATION) {
    unsafe {
        ResumeThread(process_info.hThread);
        CloseHandle(process_info.hProcess);
        CloseHandle(process_info.hThread);
    }
}

fn close_process_handles(process_info: &PROCESS_INFORMATION) {
    unsafe {
        CloseHandle(process_info.hProcess);
        CloseHandle(process_info.hThread);
    }
}

fn build_major_version(version: &str) -> u32 {
    version
        .split('.')
        .next()
        .and_then(|part| part.parse::<u32>().ok())
        .unwrap_or(0)
}

fn build_needs_caldera(version: &str) -> bool {
    build_major_version(version) >= 19
}

fn build_needs_fltoken(version: &str) -> bool {
    build_major_version(version) >= 27
}

fn normalize_game_version(version: &str) -> String {
    let trimmed = version.trim();
    if trimmed.is_empty() {
        return "16.50".to_string();
    }

    let mut parts = trimmed.split('.');
    let major = parts.next().unwrap_or("0");
    let minor_raw = parts.next().unwrap_or("0");
    let minor = format!("{minor_raw}0");
    let minor = minor.chars().take(2).collect::<String>();
    format!("{major}.{minor}")
}

fn caldera_version_for_launch(version: &str) -> String {
    normalize_game_version(version)
}

fn backend_host_for_http(backend: &str) -> String {
    backend
        .trim()
        .trim_end_matches('/')
        .trim_start_matches("http://")
        .trim_start_matches("https://")
        .to_string()
}

fn normalize_backend_url(backend: &str) -> String {
    let trimmed = backend.trim().trim_end_matches('/');
    if trimmed.starts_with("http://") || trimmed.starts_with("https://") {
        trimmed.to_string()
    } else {
        format!("http://{}", trimmed)
    }
}

fn fetch_caldera_jwt(backend: &str, version: &str, account_id: &str) -> Option<String> {
    let caldera_version = caldera_version_for_launch(version);
    let backend_host = backend_host_for_http(backend);
    let url = format!(
        "http://{}/h/d/v1/launcher/caldera?version={}&accountId={}",
        backend_host, caldera_version, account_id
    );
    let response = reqwest::blocking::get(url).ok()?;
    let json: serde_json::Value = response.json().ok()?;
    json.get("jwt")?.as_str().map(str::to_string)
}

fn write_redirect_session(backend: &str, token: &str, account_id: &str) -> Result<(), String> {
    let backend_host = backend_host_for_http(backend);
    let access_token = if token.starts_with("eg1~") {
        token.to_string()
    } else {
        format!("eg1~{}", token)
    };

    let ws_url = format!("ws://{}/v1/api/anticheat/?mode=api", backend_host);
    let (mut socket, _) = tungstenite::connect(&ws_url)
        .map_err(|e| format!("anticheat authorize ws connect failed: {}", e))?;

    let request = serde_json::json!({
        "type": "authorize",
        "accessToken": access_token,
        "hwids": []
    });
    socket
        .send(tungstenite::Message::Text(request.to_string().into()))
        .map_err(|e| format!("anticheat authorize ws send failed: {}", e))?;

    let reply = loop {
        let msg = socket
            .read()
            .map_err(|e| format!("anticheat authorize ws read failed: {}", e))?;
        match msg {
            tungstenite::Message::Text(text) => break text.to_string(),
            tungstenite::Message::Binary(bin) => {
                break String::from_utf8(bin.to_vec())
                    .map_err(|e| format!("anticheat authorize invalid utf8: {}", e))?;
            }
            tungstenite::Message::Ping(p) => {
                let _ = socket.send(tungstenite::Message::Pong(p));
            }
            tungstenite::Message::Pong(_) | tungstenite::Message::Frame(_) => {}
            tungstenite::Message::Close(_) => {
                return Err("anticheat authorize ws closed before reply".to_string());
            }
        }
    };
    let _ = socket.close(None);

    let json: serde_json::Value = serde_json::from_str(&reply)
        .map_err(|e| format!("anticheat authorize invalid json: {}", e))?;

    let status = json
        .get("status")
        .and_then(|v| v.as_u64())
        .unwrap_or(500);
    let accepted = json
        .get("accepted")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);

    if !(200..300).contains(&status) || !accepted {
        let err_code = json
            .get("error")
            .and_then(|v| v.as_str())
            .unwrap_or("authorize_failed");
        let reason = json
            .get("reason")
            .and_then(|v| v.as_str())
            .unwrap_or(err_code);
        let human = reason.replace('_', " ");
        if err_code == "vpn_detected" || reason == "vpn_detected" {
            return Err(
                "Aegis Anticheat blocked a VPN / proxy / Tor connection.\nDisable it, then try again."
                    .to_string(),
            );
        }
        if err_code.contains("ban") || reason.contains("ban") || reason.contains("injection") {
            return Err(format!("You have been banned for {}.", human));
        }
        return Err(format!(
            "anticheat authorize failed with status {} ({})",
            status, err_code
        ));
    }

    let redirect_token = json
        .get("redirectToken")
        .and_then(|value| value.as_str())
        .ok_or_else(|| "anticheat authorize missing redirectToken".to_string())?;

    let resolved_account_id = json
        .get("accountId")
        .and_then(|value| value.as_str())
        .filter(|value| !value.is_empty())
        .unwrap_or(account_id);

    let expires_at_ms = json
        .get("expiresInMs")
        .and_then(|value| value.as_u64())
        .map(|ttl| {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|duration| duration.as_millis() as u64 + ttl)
                .unwrap_or(0)
        })
        .unwrap_or_else(|| {
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|duration| duration.as_millis() as u64 + 1_800_000)
                .unwrap_or(0)
        });

    let temp_dir = std::env::temp_dir().join("Zeva");
    std::fs::create_dir_all(&temp_dir)
        .map_err(|e| format!("failed to create temp Zeva directory: {}", e))?;

    let session_path = temp_dir.join("redirect.session.json");
    let session_json = serde_json::json!({
        "redirectToken": redirect_token,
        "accountId": resolved_account_id,
        "expiresAtMs": expires_at_ms
    });

    std::fs::write(
        &session_path,
        serde_json::to_string_pretty(&session_json)
            .map_err(|e| format!("failed to serialize redirect session: {}", e))?,
    )
    .map_err(|e| format!("failed to write redirect session: {}", e))?;

    log::info!(
        "[game] redirect session written for account {} ({})",
        resolved_account_id,
        session_path.display()
    );

    Ok(())
}

fn build_launch_args(
    version: &str,
    backend: &str,
    exchange_code: &str,
    token: Option<&str>,
) -> Vec<String> {
    let mut args = vec![
        "-epicapp=Fortnite".to_string(),
        "-epicenv=Prod".to_string(),
        "-epiclocale=en-us".to_string(),
        "-epicportal".to_string(),
        "-nobe".to_string(),
        "-fromfl=eac".to_string(),
        "-skippatchcheck".to_string(),
        "-nocodeguards".to_string(),
        "-nouac".to_string(),
        "-AUTH_LOGIN=unused".to_string(),
        format!("-AUTH_PASSWORD={}", exchange_code),
        format!("-backend={}", backend),
        format!("-t={}", token.unwrap_or("")),
        "-AUTH_TYPE=exchangecode".to_string(),
        "-useallavailablecores".to_string(),
    ];

    if build_needs_fltoken(version) {
        args.push("-fltoken=3db3ba5dcbd2e16703f3978d".to_string());
        args.push("-steamimportavailable".to_string());
    }

    args
}

/// Launch the Zeva anticheat bootstrapper (`<root>/Zeva/Zeva.exe`).
/// Splash aesthetic is Easy Anti-Cheat styled inside Zeva.exe — launch path unchanged.
#[tauri::command]
pub fn launch_game(
    _window: tauri::Window,
    file_path: String,
    exchange_code: String,
    version: String,
    _is_local: bool,
    token: Option<String>,
    account_id: Option<String>,
) -> Result<bool, String> {
    let _ = utilities::kill_all_procs();

    let game_path = PathBuf::from(&file_path);

    let win64_dir: PathBuf = game_path
        .parent()
        .ok_or("Failed to get Win64 directory")?
        .to_path_buf();
    let root_dir: PathBuf = win64_dir
        .parent()
        .and_then(|p| p.parent())
        .and_then(|p| p.parent())
        .ok_or("Failed to compute build root directory")?
        .to_path_buf();

    let zeva_exe = root_dir.join("Zeva").join("Zeva.exe");
    let fn_launcher = win64_dir.join("FortniteLauncher.exe");
    let eac = win64_dir.join("FortniteClient-Win64-Shipping_BE.exe");

    if !zeva_exe.exists() {
        return Err(format!(
            "Zeva.exe introuvable: {}\n\nCopie le dossier Zeva/ a la racine du build.",
            zeva_exe.display()
        ));
    }

    write_zeva_config(&root_dir, &game_path)?;

    let backend = normalize_backend_url("127.0.0.1:3551");

    if let (Some(token), Some(account_id)) = (token.as_deref(), account_id.as_deref()) {
        if !token.is_empty() && !account_id.is_empty() {
            match write_redirect_session(&backend, token, account_id) {
                Ok(()) => {}
                Err(error) => {
                    log::warn!("[game] redirect session setup failed: {}", error);
                }
            }
        }
    }

    let mut owned_args = build_launch_args(&version, &backend, &exchange_code, token.as_deref());

    if build_needs_caldera(&version) {
        let caldera_version = caldera_version_for_launch(&version);
        log::info!("[game] caldera version: {}", caldera_version);
        if let Some(account_id) = account_id.as_deref().filter(|id| !id.is_empty()) {
            match fetch_caldera_jwt(&backend, &caldera_version, account_id) {
                Some(caldera_token) => {
                    owned_args.push(format!("-caldera={}", caldera_token));
                }
                None => {
                    log::warn!(
                        "[game] caldera fetch failed for account {} — launching without -caldera",
                        account_id
                    );
                }
            }
        } else {
            log::warn!("[game] missing account_id — launching without -caldera");
        }
    } else {
        log::info!("[game] legacy launch (no caldera) version: {}", version);
    }

    let combined_args_os: Vec<OsString> = owned_args
        .iter()
        .map(|arg| OsString::from(arg.as_str()))
        .collect();

    let combined_args_str: String = combined_args_os
        .iter()
        .map(|s| s.to_string_lossy())
        .collect::<Vec<_>>()
        .join(" ");

    let zeva_str = zeva_exe.to_str().ok_or("Invalid Zeva.exe path")?;
    let zeva_cwd = zeva_exe
        .parent()
        .ok_or("Invalid Zeva.exe parent")?
        .to_str()
        .ok_or("Invalid Zeva cwd")?;

    log::info!("[game] launching Zeva.exe: {}", zeva_str);
    log::info!("[game] Zeva cwd: {}", zeva_cwd);

    let eac_proc = spawn_suspended_process(&eac, &combined_args_os, &win64_dir)?;
    let launcher_proc = spawn_suspended_process(&fn_launcher, &combined_args_os, &win64_dir)?;

    let cmd_line = format!("\"{}\" {}", zeva_str, combined_args_str);
    let mut cmd_buf: Vec<u8> = cmd_line.into_bytes();
    cmd_buf.push(0);

    let cwd_cstring = CString::new(zeva_cwd).map_err(|e| format!("CString error: {}", e))?;

    let mut si: STARTUPINFOA = unsafe { zeroed() };
    si.cb = std::mem::size_of::<STARTUPINFOA>() as u32;
    let mut pi: PROCESS_INFORMATION = unsafe { zeroed() };

    let success = unsafe {
        CreateProcessA(
            std::ptr::null(),
            cmd_buf.as_mut_ptr() as *mut i8,
            std::ptr::null_mut(),
            std::ptr::null_mut(),
            0,
            CREATE_NO_WINDOW | CREATE_SUSPENDED,
            std::ptr::null_mut(),
            cwd_cstring.as_ptr(),
            &mut si,
            &mut pi,
        )
    };

    if success == 0 {
        close_process_handles(&eac_proc);
        close_process_handles(&launcher_proc);
        return Err(format!(
            "Failed to start Zeva.exe: {}",
            std::io::Error::last_os_error()
        ));
    }

    close_process_handles(&eac_proc);
    close_process_handles(&launcher_proc);
    resume_process(&pi);

    Ok(true)
}

#[tauri::command]
pub fn close_game() -> Result<(), String> {
    let _ = utilities::kill_all_procs();
    Ok(())
}
