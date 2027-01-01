# Sanctum Ledger (Tauri v2 Desktop App)

Lightweight native desktop wrapper (~30-60 MB RAM, no Chromium) for **Sanctum Ledger**, featuring native Rust file-backed JSON storage (`sanctum_ledger.json` in your OS app data directory) alongside automatic browser `localStorage` fallback.

## 1. Prerequisites

### Both Windows & Linux
- Install **Rust** via [rustup.rs](https://rustup.rs)
- Install the **Tauri v2 CLI**:
  ```bash
  cargo install tauri-cli --version "^2"
  ```

### Windows
- **Visual Studio Build Tools** (Desktop development with C++) — WebView2 is already built into Windows 10/11.

### Linux Mint / Ubuntu
Install the system WebKitGTK & build libraries once:
```bash
sudo apt update
sudo apt install -y libwebkit2gtk-4.1-dev build-essential curl wget file libxdo-dev libssl-dev libayatana-appindicator3-dev librsvg2-dev
```

## 2. Run in Dev Mode
From the project root (`sanctum-ledger-tauri/`):
```bash
cargo tauri dev
```

## 3. Build Tiny Native Binary
```bash
cargo tauri build
```

Your compiled binaries/installers will appear in:
- **Windows:** `src-tauri/target/release/sanctum-ledger.exe` (and NSIS/MSI installer in `target/release/bundle/`)
- **Linux:** `src-tauri/target/release/sanctum-ledger` (plus `.deb` and `.AppImage` in `target/release/bundle/`)

## Where Your Data Is Saved
- **Windows:** `%APPDATA%\com.eclipseorder.sanctumledger\sanctum_ledger.json`
- **Linux:** `~/.local/share/com.eclipseorder.sanctumledger/sanctum_ledger.json`
