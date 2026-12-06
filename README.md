# CHROMIX — Chromium-Based Desktop Web Browser

**CHROMIX** is a complete, multi-window, Chromium-powered desktop web browser built with **Electron**, **WebContentsView**, **React**, **TypeScript**, and **SQLite**. Every tab renders live web content in an isolated Chromium renderer process while maintaining strict security boundaries (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`).

---

## Download & Open Application (`.zip`)

### Windows Portable App (No Node.js Required)
1. **Download ZIP**: [**CHROMIX-Windows-Portable.zip**](https://github.com/satyamkori/project---chromix/releases/download/v1.0.0/CHROMIX-Windows-Portable.zip) *(from [Releases v1.0.0](https://github.com/satyamkori/project---chromix/releases/tag/v1.0.0))*
2. Extract `CHROMIX-Windows-Portable.zip` to any folder.
3. Double-click **`CHROMIX.exe`** to open and run the browser immediately.

### Full Source Code (`.zip`)
- **Download Source ZIP**: [**project---chromix-main.zip**](https://github.com/satyamkori/project---chromix/archive/refs/heads/main.zip)

---

## Key Features

### Core Browser
- **Multi-Tab & Multi-Window Management**: Create, switch, close, duplicate, pin, mute, drag-and-reorder tabs, and reopen recently closed tabs (`Ctrl+Shift+T`). Each tab runs in its own isolated `WebContentsView`.
- **Smart Omnibox / Address Bar**: Automatic URL vs. search query detection, live autocomplete suggestions from bookmarks and history, HTTPS security indicators, Site Info & Permissions popover, Zoom indicator, Reader Mode, and Page Translation.
- **Bookmarks Manager (`chromix://bookmarks`)**: Star/edit bookmarks (`Ctrl+D`), create/manage bookmark folders, search bookmarks, toggleable Bookmarks Bar (`Ctrl+Shift+B`), persisted in SQLite.
- **Browsing History (`chromix://history`)**: Automatic history recording (skipped in Incognito), date grouping, instant search, delete individual items, clear all history, and recently closed tabs.
- **Download Manager (`chromix://downloads`)**: Real Chromium `will-download` interception with live progress bars, file size, pause/resume/cancel, retry failed downloads, open file, and show in folder.
- **Customizable New Tab Page (`chromix://newtab`)**: Original CHROMIX branding, live clock & date, central search bar, editable quick shortcuts, frequently & recently visited websites, quick bookmarks, and custom backgrounds (presets + local image upload).
- **Complete Settings (`chromix://settings`)**: Default search engine (Google, DuckDuckGo, Bing, Brave, Yahoo, or custom `%s` template), homepage, startup behavior (New Tab, Restore Session, Custom URLs), Light/Dark/System themes, accent colors, default zoom, font size, download folder, cookie/JS/DNT policies, clear browsing data, and site permissions.

### Privacy, Security & Advanced Features
- **Incognito / Private Windows (`Ctrl+Shift+N`)**: Ephemeral in-memory partitions cleared on window close; never records browsing history or persistent cookies.
- **Site Permissions**: Interactive Allow/Block prompts with persistent per-origin rules (`website_permissions` table) for camera/microphone, geolocation, and notifications.
- **Advanced Tools**: Find in page (`Ctrl+F`), Picture-in-Picture video toggle, Reader Mode extraction, Webpage Translation, Print (`Ctrl+P`), Save Page As (`Ctrl+S`), View Page Source (`Ctrl+U`), Fullscreen (`F11`), Developer Tools (`F12`), and right-click context menus.
- **Extension Manager (`chromix://extensions`)**: Load unpacked Chromium Manifest V2/V3 extensions via Electron's `session.extensions.loadExtension`, enable/disable dynamically, inspect permissions/details, and remove extensions. Includes a real built-in MV3 extension (`extensions/chromix-focus-reader`). *(Note: Unpacked local extensions are supported; full Chrome Web Store CRX installation and Chrome sync are not claimed.)*

---

## Architecture

```
chromix/
├── electron/
│   ├── main.ts               # Electron app lifecycle & startup
│   ├── preload.ts            # Secure contextBridge API surface
│   ├── browserManager.ts     # Multi-window, WebContentsView tabs, shortcuts, menus
│   ├── ipcHandlers.ts        # Sender-validated IPC handlers
│   ├── database.ts           # SQLite persistence (sql.js) & corruption recovery
│   ├── downloadManager.ts    # Chromium download stream lifecycle
│   ├── extensionManager.ts   # Unpacked Chromium extension loader
│   └── types.ts              # Shared TypeScript interfaces
├── src/
│   ├── components/           # TabBar, Toolbar, AddressBar, BookmarksBar, FindBar, Sidebar, DownloadPanel, OverlayManager, BrowserView
│   ├── pages/                # NewTab, History, Downloads, Bookmarks, Settings, Extensions
│   ├── services/             # Typed IPC service wrappers
│   ├── database/             # Schema documentation & search engine registry
│   ├── styles/               # tokens.css, chrome.css, pages.css
│   └── App.tsx               # Main shell & overlay router
├── extensions/
│   └── chromix-focus-reader/ # Built-in unpacked MV3 extension
├── assets/                   # Original CHROMIX SVG & PNG icons
├── screenshots/              # Verified application screenshots
└── package.json
```

### SQLite Database Schema (`chromix.sqlite`)
- `bookmarks`
- `bookmark_folders`
- `browsing_history`
- `downloads`
- `browser_settings`
- `recently_closed_tabs`
- `website_permissions`
- `extensions_registry`

Corrupted database files are automatically backed up (`*.corrupt.<timestamp>`) and recreated cleanly; corrupted setting JSON values safely fall back to defaults.

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl + T` | New tab |
| `Ctrl + W` | Close active tab |
| `Ctrl + Shift + T` | Reopen recently closed tab |
| `Ctrl + N` | New browser window |
| `Ctrl + Shift + N` | New Incognito window |
| `Ctrl + L` | Focus address bar |
| `Ctrl + R` / `F5` | Reload page |
| `Ctrl + D` | Bookmark current page |
| `Ctrl + H` | Open History |
| `Ctrl + J` | Open Downloads |
| `Ctrl + Shift + B` | Toggle Bookmarks Bar |
| `Ctrl + F` | Find text on page |
| `Ctrl + Tab` / `Ctrl + Shift + Tab` | Switch between tabs |
| `Ctrl + +` / `Ctrl + -` / `Ctrl + 0` | Zoom in / out / reset |
| `Ctrl + P` / `Ctrl + S` / `Ctrl + U` | Print / Save page / View source |
| `F11` / `F12` | Toggle Fullscreen / DevTools |

---

## Installation & Running

### Prerequisites
- **Node.js** (v20+ recommended) & **npm**

### 1. Install Dependencies
```bash
cd chromix
npm install
```

### 2. Run in Development Mode
Starts the Vite React dev server and launches Electron:
```bash
npm run dev
```

### 3. Build & Run Production Bundle
```bash
npm run build
npm start
```

### 4. Build Windows Installer (`.exe`)
Generates an NSIS Windows installer and portable executable in `chromix/release/`:
```bash
npm run package:win
```

---

## Verified & Tested Features
All tests were executed directly against the compiled Electron + Chromium runtime (`dist-electron/` + `dist/`):
- Corrupted SQLite database & setting JSON recovery
- Multi-tab isolation (navigating one tab does not alter other tabs)
- Backward/forward navigation, tab close, and reopen closed tab
- Address bar URL vs. search query detection
- Webpage `<input>` typing without shortcut interference
- Bookmarks, folders, browsing history, and website permissions persistence across DB restart
- Real Chromium file download streaming to disk
- Light, Dark, and Incognito themes (with Incognito history exclusion)
- Built-in Manifest V3 unpacked extension execution
- Reader Mode article extraction and page zoom controls
