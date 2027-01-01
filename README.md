# Sanctum Ledger

A lightweight desktop finance and savings tracker, with a gothic look inspired by [Eclipse of the Order](https://eclipse-of-the-order.vercel.app/). Built with Tauri v2 and Rust. It uses the system WebView instead of bundling Chromium, so the Windows installer is only a few megabytes.

![Sanctum Ledger overview on sample data](docs/screenshot.webp)

- **A living eclipse:** the moon covers the sun as you spend your monthly budget, reaching a total eclipse when you go over. Animations pause while another window is in front, and **Settings** can turn them off.
- **Five 3D worlds:** each Oath theme has its own scene, written in plain WebGL: a burning sun over fire, a blood sea, a ringed star bending space, mountains under an aurora, and wind-blown grass that parts around the pointer.
- **Month by month:** step through past months, compare each with the one before, and see inflow and outflow for the last six.
- **Entries you can fix:** pick any date, edit an entry later, and undo a delete, import or reset.
- **Budgets and goals:** monthly limits per category with a warning when one is broken, and savings goals you can add to or take from.
- **Safe local data:** Rust writes your ledger to a temporary file, then swaps it in and keeps the previous version as a backup. A damaged file is set aside and the backup restored. In a plain browser, the app uses `localStorage`.
- **Works offline:** styles, fonts, icons and charts are all bundled.
- **Game or plain words:** switch in Settings between the gothic wording ("Oath Goals") and everyday words ("Savings Goals") in a simpler font.
- **Also:** PKR or USD display, JSON and CSV export, JSON import, and five Oath themes.

**[Download for Windows](https://github.com/LordDxnte/sanctum-ledger/releases/latest)** (64-bit, 1.4 MB). The installer isn't code-signed, so Windows may show an "unknown publisher" warning.

To try it without installing anything, open `dist/index.html` in a browser and press **Load Sample**.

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

## Tests
The storage code has unit tests:
```bash
cd src-tauri
cargo test
```

## Changing Styles
The Tailwind CSS is prebuilt. After changing classes in `dist/index.html`, rebuild it with Node.js installed:
```bash
npm install
npm run css
```

## Where Your Data Is Saved
- **Windows:** `%APPDATA%\com.eclipseorder.sanctumledger\sanctum_ledger.json`
- **Linux:** `~/.local/share/com.eclipseorder.sanctumledger/sanctum_ledger.json`
