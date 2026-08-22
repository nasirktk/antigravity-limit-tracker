# Quota Limit Tracker for Antigravity

A lightweight status bar and sidebar extension that monitors your AI model quota at a glance — no external network calls, no OAuth flows, no background daemons.

---

## Features

- **Live Status Bar Updates** — Per-pool quota health (✅ / 🟡 / 🔴 / ⛔) always visible at a glance.
- **Accurate Countdown Timers** — Real-time countdowns with second precision; displays in days and hours (`1d 4h`) for timers over 24 hours.
- **Instant Reset Notifications** — Desktop notifications right when an exhausted quota resets to 0s.
- **Sidebar Activity Bar Panel** — Detailed model breakdown, progress bars, and historical quota monitoring with reset badges.
- **Multi-Account Support** — Automatically tracks accounts and immediately refreshes when switching between accounts.
- **Local Architecture** — Operates entirely on your workstation without remote server dependencies.

---

## Why Quota Limit Tracker?

Antigravity already tracks your quota, but viewing it requires opening the settings panel. This extension places your quota status directly in your **status bar** and **sidebar** so you always know your remaining capacity per model pool in one glance.

---

## Privacy & Security

Everything runs locally on your workstation. The extension connects directly to the local language server process for status metrics.

- ✅ **No external internet requests** — all metrics remain internal to the device
- ✅ **No third-party authentication** — no credentials sent to any cloud server
- ✅ **No telemetry or analytics tracking** — private by design
- ✅ **No filesystem access required**

---

## Quota Indicators

Each model pool receives a health indicator in the status bar and sidebar:

| Icon | Status | Remaining Quota |
|:----:|:------:|:----------------|
| ✅ | Healthy | > 50% |
| 🟡 | Low | 20% – 50% |
| 🔴 | Critical | < 20% |
| ⛔ | Exhausted | 0% (shows live countdown to reset) |

---

## Model Pools

Antigravity groups AI models into independent quota pools, each resetting on its own schedule:

| Label | Models |
|:------|:-------|
| **Gemini** | Gemini Flash, Pro, and related models |
| **Claude / GPT** | Claude Sonnet, Opus, GPT-4o, and related models |

---

## How It Works

1. **Service Discovery** — Identifies the active local language server service.
2. **Local Protocol Request** — Queries quota metrics directly from the service endpoint.
3. **Display & Notifications** — Calculates pool capacity, updates status bar and sidebar view, and alerts you when limits reset.

---

## Commands

| Command | Title | Description |
|:--------|:------|:------------|
| `antigravity-ai-quota.showQuotaStatus` | `AI Quota: Show Status` | Open status menu and quick settings |
| `antigravity-ai-quota.refresh` | `AI Quota: Refresh Quota` | Manually poll and update quota status |
| `antigravity-ai-quota.clearResetBadge` | `AI Quota: Clear Reset Notifications` | Clear reset notification badge in sidebar |
| `antigravity-ai-quota.deleteAccount` | `Remove Account` | Remove an inactive account from sidebar history |

---

## Configuration

Customizable via VS Code Settings or via the Status Bar QuickPick menu:

| Setting | Default | Description |
|:--------|:-------:|:------------|
| `aiQuota.display` | `compact` | Status bar density: `compact` (% only) or `full` (label + %) |
| `aiQuota.clock` | `12h` | Clock format for reset timestamps (`12h` or `24h`) |
| `aiQuota.showResetInBar` | `false` | Show countdown timer directly next to exhausted pools in status bar |
| `aiQuota.smartPolling` | `true` | Pause polling when VS Code loses window focus to conserve CPU |

---

## License

[MIT](LICENSE) © Nasir Iqbal
