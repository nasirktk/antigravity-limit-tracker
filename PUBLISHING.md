# Publishing Guide — Antigravity Limit Tracker

This guide walks you through publishing the extension to **GitHub** and the **VS Code Marketplace**.

---

## ✅ Stage 1 — Project Pre-Requisites (DONE)

These have already been completed:

- [x] **LICENSE** file created (MIT, © Nasir Iqbal) — required by the Marketplace
- [x] **package.json** updated with `repository`, `bugs`, `homepage`, and `license` fields
- [x] **.gitignore** updated — excludes `node_modules`, `dist`, `*.vsix`, `state.vscdb`
- [x] **README.md** rewritten with comprehensive documentation
- [x] **CHANGELOG.md** updated with release notes
- [x] **Icon** added (`resources/icon.png` for the Marketplace, `resources/icon.svg` for the sidebar)
- [x] VSIX builds cleanly with no warnings

---

## 🐙 Stage 2 — Publish to GitHub

Your GitHub username: **`nasirktk`** · Suggested repo name: **`antigravity-limit-tracker`**

### Step 2.1 — Create the repository on GitHub

1. Go to [https://github.com/new](https://github.com/new)
2. Repository name: `antigravity-limit-tracker`
3. Description: _Track your Antigravity AI model quota limits with a privacy-first, local-only status bar extension._
4. Keep it **Private** initially, or **Public** if you want it visible.
5. **Do NOT** initialize with README/.gitignore/LICENSE (we already have them).
6. Click **Create repository**.

### Step 2.2 — Commit and push

From a terminal in `d:\my-ai-quota`:

```powershell
# 1. Verify what will be committed (node_modules, dist, *.vsix, state.vscdb should be excluded)
git status

# 2. Stage all source files
git add .

# 3. Verify staged files
git status

# 4. First commit
git commit -m "Initial release: Antigravity Limit Tracker 0.0.2"

# 5. Point to your repo (replace URL if you named it differently)
git remote add origin https://github.com/nasirktk/antigravity-limit-tracker.git

# 6. Push to GitHub (main or master — use whatever your default branch is)
git branch -M main
git push -u origin main
```

### Step 2.3 — Create a GitHub Release (optional but recommended)

1. In the GitHub repo, go to **Releases** → **Draft a new release**.
2. Tag: `v0.0.2`
3. Title: `v0.0.2`
4. Attach the file `antigravity-limit-tracker-0.0.2.vsix`
5. Add release notes (the CHANGELOG content works nicely).

> 💡 This makes the `.vsix` downloadable so users can manually install it.

---

## 🚀 Stage 3 — Publish to the VS Code Marketplace

### Step 3.1 — Prerequisites

Make sure you have:
- A **Microsoft / Azure DevOps account** (free) — use your Microsoft account.
- Your publisher name: **`nasir`** (from `package.json`). **Before you can publish, this publisher must be created & verified on the Marketplace.**

### Step 3.2 — Create a Personal Access Token (PAT)

1. Go to [https://aka.ms/SignInAzureDevOps](https://aka.ms/SignInAzureDevOps) and sign in.
2. Select your organization (or create one).
3. Go to the organization **Security** settings → **Personal Access Tokens** → **New Token**.
4. Set:
   - **Name:** `vscode-marketplace`
   - **Organization:** your organization (or "All accessible organizations")
   - **Expiration:** 30–90 days (or a custom period)
   - **Scopes:** Select **Marketplace** → **Acquire** and **Manage** (full access). In some UIs, choose **Custom defined** and check **Marketplace: Manage**.
5. Click **Create** and **copy the token** immediately (it's shown only once).

### Step 3.3 — Install the publisher tool & login

From a terminal in `d:\my-ai-quota`:

```powershell
# Install vsce globally (one time)
npm install -g @vscode/vsce

# Login as your publisher (pasted token when prompted)
vsce login nasir

# Verify you're logged in
vsce ls-publishers
```

### Step 3.4 — Publish

```powershell
# Bump version if needed (currently 0.0.2)
# npm version patch   # optional

# Publish to the Marketplace (this runs the build first via vscode:prepublish)
npm run package
vsce publish --no-dependencies
```

If it publishes successfully, you'll see a URL to your extension on the marketplace.

### Step 3.5 — Verify

- Visit `https://marketplace.visualstudio.com/manage/publishers/nasir`
- Your extension should appear there.
- Visit the marketplace listing page and confirm the icon, README, and screenshots look correct.

---

## ⚠️ Important Notes

- **Publisher verification:** Your publisher `nasir` must be registered. If `vsce login nasir` fails because the publisher doesn't exist, create it at the manage page, or choose a unique publisher name and update `package.json` accordingly.
- **First publish can take a few minutes** to appear in the live Marketplace search.
- **Antigravity IDE tab:** When published to the official VS Code Marketplace, the extension is instantly searchable in the **Extensions panel** in normal VS Code. If Antigravity IDE uses **Open VSX** instead of the Microsoft Marketplace, you'd also want to publish to Open VSX (see below).

---

## 🔓 Optional — Publish to Open VSX

Open VSX is the open-source registry (used by Gitpod, Eclipse Theia, and some forks). The README example you shared used Open VSX.

1. Create an account at [https://open-vsx.org](https://open-vsx.org)
2. Get an access token from your account settings
3. If you want automated publishing, set `OVSX_TOKEN` env var.
4. Publish:

```powershell
npx ovsx publish -p <YOUR_OVSX_TOKEN>
```

---

## 📚 Useful Commands Reference

| Task | Command |
|------|---------|
| Build & type-check | `npm run package` |
| Create VSIX (no publish) | `npx vsce package --no-dependencies --allow-missing-repository` |
| Login to Marketplace | `vsce login nasir` |
| Publish to Marketplace | `vsce publish --no-dependencies` |
| Publish to Open VSX | `npx ovsx publish -p <token>` |
| List publishers | `vsce ls-publishers` |
| See Marketplace management | open https://marketplace.visualstudio.com/manage |

