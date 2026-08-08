# Antigravity Limit Tracker

**100% local and private.** A tiny status bar extension that monitors your Antigravity AI model quota at a glance — no external network calls, no OAuth flows, no background processes.

![License](https://img.shields.io/badge/license-MIT-green.svg)
![Version](https://img.shields.io/badge/version-0.0.2-blue.svg)
![VS Code](https://img.shields.io/badge/VS%20Code-%5E1.100.0-orange.svg)

---

## Antigravity Limit Tracker in action

> <img width="450" height="418" alt="image" src="https://github.com/user-attachments/assets/bbd9742a-b812-4b2e-aae9-d6cbb3cea3c8" />


Hover for a rich Markdown tooltip with per-pool progress bars, model breakdown, and reset timers. Click for a quick-access options menu.

---

## Why Antigravity Limit Tracker?

Antigravity already shows your quota in the settings panel, but it requires several clicks to access. This extension puts it in your **status bar** so you always see it at a glance — per pool, per model, in one glance.

Track your Google account AI model quota limits, live usage, and reset times with:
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

Each model pool gets a **color-coded health indicator** directly in the status bar:

| Icon | Status | Remaining |
|------|--------|-----------|
| ✅ | Healthy | > 50% |
| 🟡 | Low | 20% – 50% |
| 🔴 | Critical | < 20% |
| ⛔ | Exhausted | 0% (countdown to reset) |

---

## Per-Pool Quota Tracking

Antigravity groups AI models into independent quota pools, each resetting on its own schedule. Each pool is tracked independently:

| Label | Pool | Typical Models |
|-------|------|----------------|
| Gemini | Gemini models | Gemini 3.1 Pro, Gemini 3.1 Flash, ... |
| Claude / GPT | Claude & GPT models | Claude Sonnet, Claude Opus, GPT OSS, ... |

> Exhausting one pool does **not** affect your other pools' remaining quota.

---

## Hover Tooltip

Hover over the status bar item for a detailed, formatted breakdown:

- Per-pool remaining percentage with **visual progress bars**
- **Time until reset** for each pool
- **Individual model quotas** when models within a pool differ
- Clean Markdown formatting, no popup windows

---

## Sidebar Panel

The **AI Quotas** activity bar panel shows:
- **Active account** with each pool's live status and progress
- **Individual models** under each pool (expandable)
- **Previous accounts** history with their last-seen quota state
- Quick context-menu access to switch/remove accounts

---

## How It Works

1. **Process detection** — scans for the Antigravity `language_server`
2. **Token extraction** — reads the CSRF token from the process arguments
3. **Port discovery** — finds the correct local API port
4. **Local API call** — `POST https://127.0.0.1:{port}/.../GetUserStatus`, strictly local
5. **Display** — groups models by pool, updates the status bar every 30 seconds

---

## Install

### From the VS Code Marketplace
In the Extensions panel (`Ctrl+Shift+X`), search for **Antigravity Limit Tracker** and click **Install**. You'll get automatic updates with every new release.

### Manual Install (VSIX)
1. Download the latest `.vsix` file from the [Releases](https://github.com/nasirktk/antigravity-limit-tracker/releases) page.
2. In VS Code, open the Extensions panel (`Ctrl+Shift+X`).
3. Click the **⋯** menu → **Install from VSIX...** and select the downloaded file.
4. Reload VS Code when prompted.

> **Note:** Manual install does not provide automatic updates.

---

## Configuration

This extension has a quick-access options menu (click the status bar item) plus the following settings:

| Setting | Default | Description |
|---------|---------|-------------|
| `display` | `compact` | Status bar density: `compact` (pool dot + %) or `full` (pool name + %) |
| `clock` | `12h` | Clock format for reset times: `12h` or `24h` |
| `showResetInBar` | `off` | Show time until quota reset next to each pool in the status bar |
| `smartPolling` | `on` | Pause polling when VS Code is not focused and resume on return |

---

## Usage

1. **Add your account** — run `AI Quota: Add Account` from the Command Palette (`Ctrl+Shift+P`) and enter your Google account email.
2. **View quota** — the status bar shows live per-pool health. Hover for details, or click for the options menu.
3. **Mark a quota hit** — if you hit a limit, run `AI Quota: Mark Quota Hit` to start a reset countdown immediately.
4. **Get notified** — you'll get a notification when a pool's quota resets and you can switch back.

### Commands

| Command | Description |
|---------|-------------|
| `AI Quota: Show Status` | Open the status & options popup |
| `AI Quota: Add Account` | Add a Google account email |
| `AI Quota: Mark Quota Hit` | Mark a pool as hitting its limit |
| `AI Quota: Switch Active Account` | Switch between tracked accounts |
| `AI Quota: Clear All Accounts` | Remove all tracked accounts |
| `AI Quota: Simulate Quota Hit (Test)` | Test the reset flow (dev/testing) |

---

## Requirements

- **Antigravity IDE (or VS Code) must be running** — the extension reads quota data from Antigravity's local process.
- Your Antigravity account must be signed in.

---

## Contributing

This is an open-source project and contributions are welcome. If you find a bug, have a feature request, or want to submit a PR, head to the [GitHub repo](https://github.com/nasirktk/antigravity-limit-tracker).

If Antigravity Limit Tracker saves you time, consider giving it a ⭐ to help others find it.

---

## License

[MIT](LICENSE) © Nasir Iqbal
