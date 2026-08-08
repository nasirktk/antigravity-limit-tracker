# Change Log

All notable changes to the "antigravity-limit-tracker" extension will be documented in this file.

Check [Keep a Changelog](http://keepachangelog.com/) for recommendations on how to structure this file.

## [0.0.2] - 2026-08-07

### Added
- Live status bar indicator showing per-pool quota health (🟢 / 🟡 / 🔴 / ⛔)
- Rich Markdown hover tooltip with progress bars, model breakdown, and reset countdowns
- Click-to-open options menu with quick toggles (display density, clock format, reset time in bar, smart polling)
- Per-pool quota tracking (Gemini, Claude/GPT) with independent reset timers
- Multi-account support with active/previous account history
- AI Quotas activity bar sidebar panel with expandable per-model details
- Reset notifications when an exhausted pool's quota becomes available again
- Smart polling that pauses when VS Code is not focused
- 1-second countdown ticker for live reset timers
- Commands: Add Account, Mark Quota Hit, Show Status, Clear All Accounts, Simulate Quota Hit (Test), Remove Account

### Changed
- Extension renamed from `antigravity-ai-quota` to `antigravity-limit-tracker`
- Added marketplace icon (PNG) and activity bar icon (SVG)

## [0.0.1] - 2026-08-06

### Added
- Initial release

