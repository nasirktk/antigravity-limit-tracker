# Change Log

All notable changes to the "antigravity-limit-tracker" extension will be documented in this file.

Check [Keep a Changelog](https://keepachangelog.com/) for recommendations on how to structure this file.

## [0.0.3] - 2026-08-22

### Added
- Multi-day countdown format (`1d 4h`, `2d`) for quota reset times exceeding 24 hours.
- Instant 0s quota reset notifications as soon as countdown timers expire.
- Activity bar and sidebar notification badge displaying the number of reset accounts.
- Green status indicators (`pass-filled` / `testing.iconPassed`) highlighting reset and ready accounts in the sidebar.
- Instant auto-refresh and notification upon active account switching.
- Dedicated refresh button `$(refresh)` and clear notifications action `$(check-all)` in the sidebar title bar.
- VS Code Settings integration (`aiQuota.display`, `aiQuota.clock`, `aiQuota.showResetInBar`, `aiQuota.smartPolling`).

### Fixed
- Fixed metadata and markdown documentation formatting for VS Code Marketplace compliance.

## [0.0.2] - 2026-08-07

### Added
- Live status bar indicator showing per-pool quota health (✅ / 🟡 / 🔴 / ⛔)
- Rich Markdown hover tooltip with progress bars, model breakdown, and reset countdowns
- Click-to-open options menu with quick toggles (display density, clock format, reset time in bar, smart polling)
- Per-pool quota tracking (Gemini, Claude/GPT) with independent reset timers
- Sidebar panel with expandable per-model details
- Reset notifications when an exhausted pool's quota becomes available again
- Smart polling that pauses when VS Code is not focused
- 1-second countdown ticker for live reset timers

### Changed
- Updated name to `Quota Limit Tracker for Antigravity` (`ai-quota-limit-tracker`)
- Added marketplace icon (PNG) and activity bar icon (SVG)

## [0.0.1] - 2026-08-06

### Added
- Initial release
