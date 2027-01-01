mod storage;

use std::fs;
use std::path::PathBuf;

use tauri::Manager;

fn ledger_dir(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {e}"))?;
    Ok(dir)
}

#[tauri::command]
fn load_ledger(app: tauri::AppHandle) -> Result<storage::Loaded, String> {
    storage::load(&ledger_dir(&app)?)
}

#[tauri::command]
fn save_ledger(app: tauri::AppHandle, data: String) -> Result<(), String> {
    storage::save(&ledger_dir(&app)?, &data)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![load_ledger, save_ledger])
        .run(tauri::generate_context!())
        .expect("error while running Sanctum Ledger");
}
