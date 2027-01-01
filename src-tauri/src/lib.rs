use std::fs;
use std::path::PathBuf;
use tauri::Manager;

fn ledger_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Failed to resolve app data dir: {e}"))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {e}"))?;
    Ok(dir.join("sanctum_ledger.json"))
}

#[tauri::command]
fn load_ledger(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let path = ledger_path(&app)?;
    if !path.exists() {
        return Ok(None);
    }
    let content = fs::read_to_string(path).map_err(|e| format!("Read error: {e}"))?;
    Ok(Some(content))
}

#[tauri::command]
fn save_ledger(app: tauri::AppHandle, data: String) -> Result<(), String> {
    let path = ledger_path(&app)?;
    fs::write(path, data).map_err(|e| format!("Write error: {e}"))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![load_ledger, save_ledger])
        .run(tauri::generate_context!())
        .expect("error while running Sanctum Ledger");
}
