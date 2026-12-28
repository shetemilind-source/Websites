# Personal Tracker

A small, offline-first to-do / personal tracker that works on **desktop and mobile** from one set of files. No installation, no account, no backend.

## Run it

**On your PC:**
1. Double-click `start-server.ps1` (or run `powershell -ExecutionPolicy Bypass -File start-server.ps1` in this folder).
2. Open `http://localhost:8123` in your browser (the script prints the exact port it picked).

**On your phone (same Wi-Fi):**
1. Keep the server running on your PC.
2. Open the printed `http://<LAN-IP>:8123` address in your phone's browser.
3. Use the browser menu → **Add to Home Screen** (iPhone/Safari) or **Install app** (Android/Chrome).

> Note: Browsers only enable offline caching and the install prompt on `localhost` or **HTTPS**. For real phone use, deploy the folder to a free HTTPS host (GitHub Pages, Netlify Drop, or Cloudflare Pages) — then offline mode and "Install app" work fully.

## What it does
- Add tasks with category, due date, priority, and notes
- Filter by Open / All / Done, search, and filter by category
- Highlights overdue and due-today items; shows open / due / done counts
- Edit, complete, or delete tasks
- Export and import a JSON backup (recommended before clearing browser data)
- Data is stored in the browser's `localStorage` on each device — no sync between devices

## Files
| File | Purpose |
|---|---|
| `index.html` | App structure |
| `style.css` | Mobile-first responsive styling |
| `app.js` | Logic and local storage |
| `manifest.json` | PWA install metadata |
| `sw.js` | Offline service worker |
| `icon-192.png`, `icon-512.png` | App icons |
| `start-server.ps1` | Tiny local web server (PowerShell, no install needed) |

## Deploy for HTTPS (optional, ~2 minutes)
- **Netlify Drop**: drag this folder onto https://app.netlify.com/drop
- **GitHub Pages**: push this folder to a repository and enable Pages from `main`
- **Cloudflare Pages**: upload the folder as a direct upload

Once hosted, open the HTTPS URL on your phone and choose **Add to Home Screen** / **Install app**.

## Backup / data safety
Because data lives in the browser, clearing site data or using a different browser/device starts fresh. Use **Export backup** periodically and **Import backup** to restore (import merges by task ID, so it won't duplicate existing tasks).
