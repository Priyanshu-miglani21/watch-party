<div align="center">
  <img src="watch-party/extension/logo.png" alt="Watch Party logo" width="96" />
  <h1>Watch Party</h1>
  <p>A lightweight Chrome extension & WebSocket server to watch videos in sync and chat with friends on any third-party site.</p>
</div>

<div align="center">
  <img width="342" height="556" alt="image" src="https://github.com/user-attachments/assets/9339d642-7ee3-4c9c-ba2c-6deb30aed511" />
  <img width="1917" height="860" alt="image" src="https://github.com/user-attachments/assets/f91c6a4a-a90c-40d1-b2cd-3c55fad0f0d3" />
</div>
---

## Features

- **Real-time video sync** — Syncs play, pause, seek, and playback speed across everyone in the room with periodic drift correction every 5 seconds.
- **On-page chat & pop-up bubbles** — Floating chat panel styled in a compact retro lime-green theme, plus temporary pop-up message bubbles with configurable duration (`Bubble seconds`).
- **Initial-letter avatars** — Deterministic pastel avatar badges derived from each sender's name, displayed alongside cream message pills in both the chat log and pop-up bubbles.
- **Activity event flags** — Timestamped dark-pill flags in chat and bubbles whenever someone joins, leaves, plays, pauses, seeks, or changes playback speed.
- **One-click room codes** — Clicking **Create room** generates an 8-character room code and copies it straight to your clipboard.
- **Show/hide chat toggle** — Bottom-right message button in the popup hides or restores the on-screen chat button and remembers your preference.
- **Fullscreen & iframe support** — Detects large `<video>` elements across frames and moves the chat dock into fullscreen containers automatically.

---

## Live Server

The extension defaults to the hosted WebSocket server:

- **WebSocket URL:** `wss://watch-party-83t3.onrender.com`
- **Health check:** https://watch-party-83t3.onrender.com/health

> Hosted on Render's free tier — if no one has used it for ~15 minutes, the first connection can take 30–60 seconds while the server wakes up.

---

## Install the Extension

1. Download or clone this repository:
   ```bash
   git clone https://github.com/Priyanshu-miglani21/watch-party.git
   ```
2. Open Chrome (or any Chromium browser, v116+) and go to `chrome://extensions`.
3. Enable **Developer mode** (top right).
4. Click **Load unpacked** and select the **`watch-party/extension`** folder.

---

## How to Use

1. Open any webpage with a video.
2. Click the **Watch Party** extension icon:
   - Enter **Your name**.
   - Leave **Server** as `wss://watch-party-83t3.onrender.com` (or enter your own server URL).
   - Set **Bubble seconds** (how long floating message bubbles stay on screen).
3. **Host:** Click **Create room** — the room code is automatically copied to your clipboard. Share it with your friends.
4. **Friends:** Paste the code into **Room code from a friend** and click **Join room**.
5. Wait for the status pill dot to turn lime (`connected`).
6. Use the floating message button on the video page to open chat, or toggle it off from the bottom-right button in the popup.

> Tip: If a browser blocks autoplay when syncing, click play once on the page to allow playback.

---

## Run the Server Locally

Requires Node.js (v18+ recommended).

```bash
cd watch-party/server
npm install
node server.js
```

- Runs on `ws://localhost:8080` by default (override with the `PORT` environment variable).
- Health check is available at `http://localhost:8080/health` and returns `{"ok":true,"rooms":<count>}`.
- On Windows PowerShell, if `npm start` is blocked by execution policy, run `node server.js` or `npm.cmd start`.

To use your local server, change the **Server** input in the extension popup to `ws://localhost:8080`.

---

## Project Structure

```text
watch-party/
├── .gitignore
├── README.md
└── watch-party/
    ├── extension/          # Chrome Manifest V3 extension
    │   ├── manifest.json
    │   ├── background.js   # Service worker & WebSocket connection
    │   ├── content.js      # Video sync engine & Shadow DOM chat UI
    │   ├── popup.html      # Extension popup markup & theme
    │   ├── popup.js        # Popup controls, clipboard copy & preferences
    │   ├── logo.png
    │   └── icons/          # Square-padded 16/32/48/128px icons
    └── server/             # Node.js + ws WebSocket server
        ├── package.json
        ├── package-lock.json
        └── server.js       # HTTP health check, rooms, sync, chat & flags
```

---

## Notes & Roadmap

- Rooms are stored in memory on a single server instance and expire 60 seconds after the last member leaves (last 100 messages/events kept per room).
- Planned improvements:
  - Per-IP and per-socket rate limiting
  - Maximum room size and sync throttle protections
  - Chrome Web Store release
