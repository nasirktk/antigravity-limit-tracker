# Quota Limit Tracker for Antigravity

**100% local and private.** A lightweight status bar extension that monitors your Antigravity AI model quota at a glance — no external network calls, no OAuth flows, no background processes.

---

<<<<<<< HEAD
## Features
=======
## Antigravity Limit Tracker in action

> <img width="450" height="418" alt="image" src="https://github.com/user-attachments/assets/bbd9742a-b812-4b2e-aae9-d6cbb3cea3c8" />

>>>>>>> 8584da5697e8daf3c07bf46ecfdf303394d56529

Hover for a rich Markdown tooltip with per-pool progress bars, model breakdown, and reset timers. Click for a quick-access options menu.

---

## Why Quota Limit Tracker?

Antigravity already shows your quota in the settings panel, but it requires several clicks to access. This extension puts it in your **status bar** so you always see it at a glance — per pool, per model, in one glance.

Track your AI model quota limits, live usage, and reset times with:
- Live status bar updates
- Countdown timers for resets
- Reset notifications
- Multi-account support with instant switching

---

## Privacy First

Everything runs **100% on your machine**. The extension reads quota data from the Antigravity process already running locally. **No requests ever leave localhost.**

- ✅ No internet requests — every call stays on `127.0.0.1`
- ✅ No Google authentication, no OAuth, no tokens stored, no login required
- ✅ No data sent to any server — your usage patterns stay private
- ✅ No special permissions, no filesystem access, no telemetry

---

## Lightweight

A minimal extension — source compiled to a few plain JavaScript files.

- **Zero runtime dependencies** beyond the VS Code API
- **Activates in milliseconds**
- **Smart polling** — refreshes every 30 seconds while VS Code is focused, pauses entirely when you switch away
- No bundled webviews, no CSS frameworks, no localization files

---

## Clear at a Glance

Each model pool gets a health indicator directly in the status bar:

| Icon | Status | Remaining |
|------|--------|-----------|
<<<<<<< HEAD
| ✅️ | Healthy | > 50% |
| 🔥 | Low | 20% – 50% |
=======
| ✅ | Healthy | > 50% |
| 🟡 | Low | 20% – 50% |
>>>>>>> 8584da5697e8daf3c07bf46ecfdf303394d56529
| 🔴 | Critical | < 20% |
| ⛔ | Exhausted | 0% (countdown to reset) |

---

## Per-Pool Quota Tracking

Antigravity groups AI models into independent quota pools, each resetting on its own schedule. Each pool is tracked independently:

| Label | Pool |
|-------|------|
| Gemini | Gemini models |
| Claude / GPT | Claude & GPT models |

---

## How It Works

1. **Process detection** — scans for the running Antigravity process
2. **Token extraction** — reads the CSRF token from local process arguments
3. **Port discovery** — finds the correct local API port
4. **Local API call** — queries `http://127.0.0.1:{port}` locally
5. **Display** — groups models by pool, updates the status bar every 30 seconds

---

## Commands

| Command | Title | Description |
|---------|-------|-------------|
| `antigravity-ai-quota.showQuotaStatus` | `AI Quota: Show Status` | Open the status & options popup |
| `antigravity-ai-quota.deleteAccount` | `Remove Account` | Remove an account from sidebar history |

---

## Configuration

This extension provides settings accessible via the status bar menu:

| Setting | Default | Description |
|---------|---------|-------------|
| `display` | `compact` | Status bar density: `compact` or `full` |
| `clock` | `12h` | Clock format for reset times: `12h` or `24h` |
| `showResetInBar` | `off` | Show countdown next to exhausted pools in status bar |
| `smartPolling` | `on` | Pause polling when VS Code loses window focus |

---

## License

[MIT](LICENSE) © Nasir Iqbal

