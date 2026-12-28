use std::fs;
use std::path::PathBuf;

use tauri::{AppHandle, Manager, Window};

#[tauri::command]
pub fn set_always_on_top(window: Window, always_on_top: bool) {
    let _ = window.set_always_on_top(always_on_top);
}

#[tauri::command]
pub fn install_custom_background(app: AppHandle, source_path: String) -> Result<String, String> {
    let source = PathBuf::from(&source_path);
    if !source.is_file() {
        return Err(format!("File does not exist: {source_path}"));
    }

    let extension = source
        .extension()
        .and_then(|ext| ext.to_str())
        .map(str::to_lowercase)
        .filter(|ext| {
            matches!(
                ext.as_str(),
                "png" | "jpg" | "jpeg" | "webp" | "gif" | "bmp" | "avif"
            )
        })
        .unwrap_or_else(|| "png".to_string());

    let backgrounds_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?
        .join("backgrounds");

    fs::create_dir_all(&backgrounds_dir)
        .map_err(|e| format!("Failed to create backgrounds dir: {e}"))?;

    let destination = backgrounds_dir.join(format!("background.{extension}"));

    if let Ok(entries) = fs::read_dir(&backgrounds_dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() && path != destination {
                let _ = fs::remove_file(path);
            }
        }
    }

    fs::copy(&source, &destination).map_err(|e| format!("Failed to copy background: {e}"))?;

    destination
        .to_str()
        .map(str::to_string)
        .ok_or_else(|| "Invalid destination path".to_string())
}
