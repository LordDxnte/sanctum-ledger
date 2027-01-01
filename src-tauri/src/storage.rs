//! Keeps the ledger on disk, so that neither a crash nor a damaged file can lose it.

use std::fs::{self, File};
use std::io::{ErrorKind, Write};
use std::path::Path;

use serde::Serialize;

const LEDGER: &str = "sanctum_ledger.json";
const BACKUP: &str = "sanctum_ledger.backup.json";
const TEMP: &str = "sanctum_ledger.tmp";
const DAMAGED: &str = "sanctum_ledger.damaged.json";

#[derive(Debug, Default, PartialEq, Serialize)]
pub struct Loaded {
    pub data: Option<String>,
    /// Set when the ledger was damaged or missing, to be shown to the user.
    pub notice: Option<String>,
}

pub fn load(dir: &Path) -> Result<Loaded, String> {
    let ledger = read(&dir.join(LEDGER))?;
    if let Some(data) = ledger.as_deref().and_then(valid) {
        return Ok(Loaded { data: Some(data), notice: None });
    }

    let damaged = ledger.is_some();
    if damaged {
        // Move it aside instead of letting the next save overwrite it.
        fs::rename(dir.join(LEDGER), dir.join(DAMAGED))
            .map_err(|e| format!("Could not set the damaged ledger aside: {e}"))?;
    }
    let data = read(&dir.join(BACKUP))?.as_deref().and_then(valid);
    let notice = match (damaged, data.is_some()) {
        (_, true) => Some("Your ledger file could not be read, so the last backup was restored."),
        (true, false) => Some("Your ledger file is damaged. It was kept as sanctum_ledger.damaged.json."),
        (false, false) => None,
    };
    Ok(Loaded { data, notice: notice.map(String::from) })
}

/// Writes to a temporary file first, then swaps it in. The previous version becomes the backup.
pub fn save(dir: &Path, data: &str) -> Result<(), String> {
    if valid(data.as_bytes()).is_none() {
        return Err("Refused to save: the data is not a ledger".into());
    }
    let (ledger, temp) = (dir.join(LEDGER), dir.join(TEMP));
    write_synced(&temp, data).map_err(|e| format!("Write error: {e}"))?;
    if read(&ledger)?.as_deref().and_then(valid).is_some() {
        fs::copy(&ledger, dir.join(BACKUP)).map_err(|e| format!("Backup error: {e}"))?;
    }
    fs::rename(&temp, &ledger).map_err(|e| format!("Write error: {e}"))
}

fn write_synced(path: &Path, data: &str) -> std::io::Result<()> {
    let mut file = File::create(path)?;
    file.write_all(data.as_bytes())?;
    file.sync_all()
}

fn read(path: &Path) -> Result<Option<Vec<u8>>, String> {
    match fs::read(path) {
        Ok(bytes) => Ok(Some(bytes)),
        Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
        Err(e) => Err(format!("Read error: {e}")),
    }
}

/// Returns the text if it is a JSON object.
fn valid(bytes: &[u8]) -> Option<String> {
    let value: serde_json::Value = serde_json::from_slice(bytes).ok()?;
    value.is_object().then(|| String::from_utf8(bytes.to_vec()).ok())?
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    struct TempDir(PathBuf);

    impl TempDir {
        fn new(name: &str) -> Self {
            let dir = std::env::temp_dir().join(format!("sanctum-{}-{name}", std::process::id()));
            fs::create_dir_all(&dir).unwrap();
            Self(dir)
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    const OLD: &str = r#"{"v":1}"#;
    const NEW: &str = r#"{"v":2}"#;

    #[test]
    fn empty_folder_has_no_ledger() {
        let dir = TempDir::new("empty");
        assert_eq!(load(&dir.0).unwrap(), Loaded::default());
    }

    #[test]
    fn saves_and_loads_the_latest_version() {
        let dir = TempDir::new("roundtrip");
        save(&dir.0, OLD).unwrap();
        save(&dir.0, NEW).unwrap();
        assert_eq!(load(&dir.0).unwrap(), Loaded { data: Some(NEW.into()), notice: None });
        assert!(!dir.0.join(TEMP).exists());
    }

    #[test]
    fn restores_the_backup_and_keeps_the_damaged_file() {
        let dir = TempDir::new("damaged");
        save(&dir.0, OLD).unwrap();
        save(&dir.0, NEW).unwrap();
        fs::write(dir.0.join(LEDGER), "{\"v\":").unwrap();

        let loaded = load(&dir.0).unwrap();
        assert_eq!(loaded.data.as_deref(), Some(OLD));
        assert!(loaded.notice.is_some());
        assert_eq!(fs::read_to_string(dir.0.join(DAMAGED)).unwrap(), "{\"v\":");
    }

    #[test]
    fn damaged_ledger_without_backup_is_reported() {
        let dir = TempDir::new("no-backup");
        fs::write(dir.0.join(LEDGER), "").unwrap();
        let loaded = load(&dir.0).unwrap();
        assert_eq!(loaded.data, None);
        assert!(loaded.notice.is_some());
    }

    #[test]
    fn refuses_to_save_anything_but_an_object() {
        let dir = TempDir::new("refuse");
        save(&dir.0, OLD).unwrap();
        for bad in ["", "null", "[1]", "{"] {
            assert!(save(&dir.0, bad).is_err());
        }
        assert_eq!(load(&dir.0).unwrap().data.as_deref(), Some(OLD));
    }
}
