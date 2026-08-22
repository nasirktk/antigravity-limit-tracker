import * as vscode from 'vscode';
import { findAntigravityProcess, fetchUserStatus, ProcessInfo } from './process-finder';

// ── Types ─────────────────────────────────────────────────────────────────────

interface ModelQuota {
    modelName: string;
    remainingPct: number;
    exhausted: boolean;
    resetAt?: number;
}

interface QuotaPool {
    id: string;
    label: string;          // e.g. "Gemini" or "Claude/GPT"
    remainingPct: number;   // lowest across models in pool
    exhausted: boolean;
    resetAt?: number;
    models: ModelQuota[];
}

interface Settings {
    display: 'compact' | 'full';
    showResetInBar: boolean;
    smartPolling: boolean;
    clock: '12h' | '24h';
}

const DEFAULT_SETTINGS: Settings = {
    display: 'compact',
    showResetInBar: false,
    smartPolling: true,
    clock: '12h',
};

function getSettings(ctx: vscode.ExtensionContext): Settings {
    const config = vscode.workspace.getConfiguration('aiQuota');
    const stateSettings = ctx.globalState.get<Partial<Settings>>('ai_settings') || {};
    return {
        display: config.get<'compact' | 'full'>('display') ?? stateSettings.display ?? DEFAULT_SETTINGS.display,
        showResetInBar: config.get<boolean>('showResetInBar') ?? stateSettings.showResetInBar ?? DEFAULT_SETTINGS.showResetInBar,
        smartPolling: config.get<boolean>('smartPolling') ?? stateSettings.smartPolling ?? DEFAULT_SETTINGS.smartPolling,
        clock: config.get<'12h' | '24h'>('clock') ?? stateSettings.clock ?? DEFAULT_SETTINGS.clock,
    };
}

async function saveSetting<K extends keyof Settings>(ctx: vscode.ExtensionContext, key: K, value: Settings[K]) {
    const s = getSettings(ctx);
    s[key] = value;
    await ctx.globalState.update('ai_settings', s);
    const config = vscode.workspace.getConfiguration('aiQuota');
    try {
        await config.update(key, value, vscode.ConfigurationTarget.Global);
    } catch {
        // Fallback silently if configuration update is not supported in environment
    }
}

interface Account {
    id: string;
    email: string;
    isActive: boolean;
    pools: QuotaPool[];
    lastSeen?: number;
}

// ── Globals ───────────────────────────────────────────────────────────────────

let statusBarItem: vscode.StatusBarItem;
let treeView: vscode.TreeView<FlatTreeItem> | undefined;
let processInfo: ProcessInfo | null = null;
let pollingTimer: ReturnType<typeof setInterval> | undefined;
let countdownTimer: ReturnType<typeof setInterval> | undefined;
let notifiedResets = new Set<string>();
let resetAccounts = new Set<string>();
let lastPollTime: number | undefined;
let lastActiveEmail: string | undefined;

// ── Activate ──────────────────────────────────────────────────────────────────

export async function activate(ctx: vscode.ExtensionContext) {
    // Clear any stale state from old extension versions
    const version = ctx.globalState.get<string>('_version');
    if (version !== '5') {
        await ctx.globalState.update('ai_accounts', undefined);
        await ctx.globalState.update('_version', '5');
    }

    statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusBarItem.command = 'antigravity-ai-quota.showQuotaStatus';
    statusBarItem.text = '$(sync~spin) AI';
    statusBarItem.show();
    ctx.subscriptions.push(statusBarItem);

    const tree = new AccountTreeProvider(ctx);
    treeView = vscode.window.createTreeView('ai-quota-accounts', {
        treeDataProvider: tree,
        showCollapseAll: true,
    });
    ctx.subscriptions.push(treeView);

    registerCommands(ctx, tree);

    // 1s countdown ticker: update status bar and detect 0s resets immediately
    countdownTimer = setInterval(() => {
        checkResets(ctx, tree);
        renderStatusBar(ctx);
    }, 1000);
    ctx.subscriptions.push({ dispose: () => clearInterval(countdownTimer) });

    // Smart polling: pause on blur, resume on focus
    ctx.subscriptions.push(vscode.window.onDidChangeWindowState(s => {
        if (!getSettings(ctx).smartPolling) { return; }
        if (s.focused) {
            poll(ctx, tree);
            startPolling(ctx, tree);
        } else {
            stopPolling();
        }
    }));

    // Detect changes when editor focus changes (debounced check for account switches)
    let switchDebounce: ReturnType<typeof setTimeout> | undefined;
    ctx.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(() => {
        if (switchDebounce) { clearTimeout(switchDebounce); }
        switchDebounce = setTimeout(() => {
            poll(ctx, tree);
        }, 2000);
    }));

    // Boot
    await detectProcess();
    await poll(ctx, tree);
    startPolling(ctx, tree);
}

export function deactivate() {
    stopPolling();
    if (countdownTimer) {
        clearInterval(countdownTimer);
    }
}

// ── Process ───────────────────────────────────────────────────────────────────

async function detectProcess() {
    processInfo = await findAntigravityProcess();
}

// ── Polling ───────────────────────────────────────────────────────────────────

function startPolling(ctx: vscode.ExtensionContext, tree: AccountTreeProvider) {
    stopPolling();
    pollingTimer = setInterval(() => poll(ctx, tree), 30_000);
}

function stopPolling() {
    if (pollingTimer) {
        clearInterval(pollingTimer);
        pollingTimer = undefined;
    }
}

async function poll(ctx: vscode.ExtensionContext, tree: AccountTreeProvider, forceActive?: boolean) {
    if (!processInfo) { await detectProcess(); }
    if (!processInfo) { renderStatusBar(ctx); return; }

    try {
        const data = await fetchUserStatus(processInfo.port, processInfo.csrfToken);
        lastPollTime = Date.now();
        await mergeApiData(ctx, data, forceActive);
        checkResets(ctx, tree);
        tree.refresh();
        updateBadge();
        renderStatusBar(ctx);
    } catch {
        processInfo = null;
        renderStatusBar(ctx);
    }
}

// ── API merge ─────────────────────────────────────────────────────────────────

async function mergeApiData(ctx: vscode.ExtensionContext, data: any, forceActive?: boolean) {
    const userStatus = data?.userStatus;
    if (!userStatus) { return; }

    const email = userStatus.email as string | undefined;
    if (!email) { return; }

    // Detect account switch
    if (lastActiveEmail && lastActiveEmail !== email) {
        vscode.window.showInformationMessage(`AI Quota: Switched active account to ${email}`);
    }
    lastActiveEmail = email;

    let accounts: Account[] = ctx.globalState.get('ai_accounts') || [];

    let account = accounts.find(a => a.email === email);
    if (!account) {
        account = { id: `acct_${Date.now()}`, email, isActive: true, pools: [], lastSeen: Date.now() };
        accounts.push(account);
    } else {
        account.lastSeen = Date.now();
    }

    accounts.forEach(a => { a.isActive = (a.email === email); });

    const rawModels: any[] = userStatus?.cascadeModelConfigData?.clientModelConfigs || [];

    // Build flat model list from API
    const apiModels: ModelQuota[] = rawModels
        .filter((r: any) => r.label)
        .map((r: any) => {
            const qi = r.quotaInfo;
            if (qi) {
                const fraction: number = qi.remainingFraction ?? 0;
                const resetAt = qi.resetTime ? new Date(qi.resetTime).getTime() : undefined;
                return {
                    modelName: r.label as string,
                    remainingPct: Math.round(fraction * 100),
                    exhausted: fraction === 0,
                    resetAt,
                };
            }
            return { modelName: r.label as string, remainingPct: 100, exhausted: false };
        });

    // Group into pools by (remainingPct + resetAt)
    account.pools = buildPools(apiModels);

    // If active account's quotas are all restored, clear exhausted state in resets
    if (account.pools.every(p => !p.exhausted)) {
        for (const p of account.pools) {
            notifiedResets.delete(`${account.id}:${p.id}`);
        }
    }

    await ctx.globalState.update('ai_accounts', accounts);
}

function buildPools(models: ModelQuota[]): QuotaPool[] {
    if (models.length === 0) { return []; }

    // Group models that share the same remainingPct + resetAt into one pool
    const buckets = new Map<string, ModelQuota[]>();
    for (const m of models) {
        const key = `${m.remainingPct}|${m.resetAt ?? 'none'}`;
        const list = buckets.get(key) || [];
        list.push(m);
        buckets.set(key, list);
    }

    const pools: QuotaPool[] = [];
    const totalBuckets = buckets.size;

    for (const members of buckets.values()) {
        const { id, label } = derivePoolLabel(members, totalBuckets);
        const rep = members.reduce((a, b) => a.remainingPct < b.remainingPct ? a : b);
        pools.push({
            id, label,
            remainingPct: rep.remainingPct,
            exhausted: rep.exhausted,
            resetAt: rep.resetAt,
            models: members,
        });
    }

    // Sort: Gemini first, then Claude/GPT, then other
    return pools.sort((a, b) => {
        const order = ['gemini', 'claude_gpt', 'other'];
        return order.indexOf(a.id) - order.indexOf(b.id);
    });
}

function derivePoolLabel(models: ModelQuota[], totalPools: number): { id: string; label: string } {
    if (totalPools === 1) { return { id: 'all', label: 'All Models' }; }

    const names = models.map(m => m.modelName.toLowerCase()).join(' ');
    const hasGemini = names.includes('gemini');
    const hasClaude = names.includes('claude');
    const hasGpt = names.includes('gpt');

    if (hasGemini && !hasClaude && !hasGpt) { return { id: 'gemini', label: 'Gemini' }; }
    if ((hasClaude || hasGpt) && !hasGemini) { return { id: 'claude_gpt', label: 'Claude/GPT' }; }
    if (hasGemini && (hasClaude || hasGpt)) { return { id: 'mixed', label: 'All Models' }; }
    return { id: 'other', label: 'Other' };
}

// ── Reset checker & Badge ─────────────────────────────────────────────────────

function updateBadge() {
    if (!treeView) { return; }
    const count = resetAccounts.size;
    if (count > 0) {
        treeView.badge = {
            value: count,
            tooltip: `${count} account${count > 1 ? 's' : ''} quota reset`,
        };
    } else {
        treeView.badge = undefined;
    }
}

function checkResets(ctx: vscode.ExtensionContext, tree: AccountTreeProvider) {
    const accounts: Account[] = ctx.globalState.get('ai_accounts') || [];
    const now = Date.now();
    let newlyResetCount = 0;

    for (const acc of accounts) {
        for (const pool of acc.pools) {
            const key = `${acc.id}:${pool.id}`;
            if (pool.exhausted && pool.resetAt && now >= pool.resetAt && !notifiedResets.has(key)) {
                notifiedResets.add(key);
                resetAccounts.add(acc.email);
                newlyResetCount++;
                vscode.window.showInformationMessage(`🎉 ${acc.email} — ${pool.label} quota has reset!`);
            } else if (!pool.exhausted) {
                notifiedResets.delete(key);
            }
        }
    }

    if (newlyResetCount > 0) {
        updateBadge();
        tree.refresh();
        // Trigger a background poll to fetch the newly available quota numbers
        poll(ctx, tree);
    }
}

// ── Status bar ────────────────────────────────────────────────────────────────

function renderStatusBar(ctx: vscode.ExtensionContext) {
    const accounts: Account[] = ctx.globalState.get('ai_accounts') || [];
    const active = accounts.find(a => a.isActive);
    const s = getSettings(ctx);

    if (!active || active.pools.length === 0) {
        statusBarItem.text = processInfo ? '$(sync~spin) AI' : '$(debug-disconnect) AI';
        statusBarItem.backgroundColor = processInfo ? undefined : new vscode.ThemeColor('statusBarItem.errorBackground');
        statusBarItem.tooltip = processInfo ? 'Quota Limit Tracker — loading…' : 'Quota Limit Tracker — not detected';
        return;
    }

    // Status bar: compact = pool dot+% only, full = pool name too
    const segments = active.pools.map(pool => {
        if (pool.exhausted) {
            const cd = (s.showResetInBar && pool.resetAt) ? ` ${formatCountdown(pool.resetAt)}` : '';
            return s.display === 'compact' ? `⛔${cd}` : `⛔ ${pool.label}${cd}`;
        }
        const dot = pool.remainingPct > 50 ? '✅' : pool.remainingPct > 20 ? '🟡' : '🔴';
        return s.display === 'compact' ? `${dot} ${pool.remainingPct}%` : `${dot} ${pool.label} ${pool.remainingPct}%`;
    });
    statusBarItem.text = segments.join('  ');

    const anyExhausted = active.pools.some(p => p.exhausted);
    const allExhausted = active.pools.every(p => p.exhausted);
    statusBarItem.backgroundColor = allExhausted
        ? new vscode.ThemeColor('statusBarItem.errorBackground')
        : anyExhausted
            ? new vscode.ThemeColor('statusBarItem.warningBackground')
            : undefined;

    // ── Markdown tooltip ──
    const md = new vscode.MarkdownString('', true);
    md.isTrusted = true;

    // Extension name header
    md.appendMarkdown('### Quota Limit Tracker\n\n');
    md.appendMarkdown(`**${active.email}**\n\n`);
    md.appendMarkdown('---\n\n');

    // Separate pools into Gemini and Claude/GPT groups
    const geminiPools = active.pools.filter(p => p.id === 'gemini' || p.id === 'all');
    const claudePools = active.pools.filter(p => p.id === 'claude_gpt');
    const otherPools = active.pools.filter(p => p.id !== 'gemini' && p.id !== 'all' && p.id !== 'claude_gpt');

    const renderPoolMd = (pool: QuotaPool) => {
        if (pool.exhausted) {
            const cd = pool.resetAt ? formatCountdown(pool.resetAt) : '?';
            const at = pool.resetAt ? new Date(pool.resetAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
            md.appendMarkdown(`⛔ **${pool.label}** — Limit hit, resets in **${cd}**${at ? ` _(at ${at})_` : ''}\n\n`);
        } else {
            const dot = pool.remainingPct > 50 ? '✅' : pool.remainingPct > 20 ? '🟡' : '🔴';
            const bar = visualBar(pool.remainingPct);
            md.appendMarkdown(`${dot} **${pool.label}** ${bar} ${pool.remainingPct}%\n\n`);
        }
        // Individual models under pool
        for (const m of pool.models) {
            if (m.exhausted) {
                const cd = m.resetAt ? formatCountdown(m.resetAt) : '?';
                md.appendMarkdown(`&nbsp;&nbsp;&nbsp;⛔ ${m.modelName} — resets in **${cd}**\n\n`);
            } else {
                const d = m.remainingPct > 50 ? '✅' : m.remainingPct > 20 ? '🟡' : '🔴';
                md.appendMarkdown(`&nbsp;&nbsp;&nbsp;${d} ${m.modelName} — ${m.remainingPct}%\n\n`);
            }
        }
    };

    if (geminiPools.length > 0) {
        md.appendMarkdown('**Gemini Models**\n\n');
        geminiPools.forEach(renderPoolMd);
    }

    if (claudePools.length > 0) {
        if (geminiPools.length > 0) { md.appendMarkdown('\n'); }
        md.appendMarkdown('**Claude / GPT Models**\n\n');
        claudePools.forEach(renderPoolMd);
    }

    if (otherPools.length > 0) {
        if (geminiPools.length > 0 || claudePools.length > 0) { md.appendMarkdown('\n'); }
        otherPools.forEach(renderPoolMd);
    }

    md.appendMarkdown('\n---\n_Click for details & settings_');
    statusBarItem.tooltip = md;
}

function visualBar(pct: number): string {
    const f = Math.round(pct / 10);
    return '█'.repeat(f) + '░'.repeat(10 - f);
}

// ── Click popup ───────────────────────────────────────────────────────────────

function poolDot(pool: QuotaPool): string {
    return pool.exhausted ? '⛔' : pool.remainingPct > 50 ? '✅' : pool.remainingPct > 20 ? '🟡' : '🔴';
}

function formatTime(ts: number, clock: '12h' | '24h'): string {
    return new Date(ts).toLocaleTimeString([], clock === '24h'
        ? { hour: '2-digit', minute: '2-digit', hour12: false }
        : { hour: 'numeric', minute: '2-digit', hour12: true });
}

function showQuotaPopup(ctx: vscode.ExtensionContext, tree: AccountTreeProvider) {
    const accounts: Account[] = ctx.globalState.get('ai_accounts') || [];
    const active = accounts.find(a => a.isActive);
    const inactive = accounts.filter(a => !a.isActive && a.pools.length > 0);
    const s = getSettings(ctx);

    type Item = vscode.QuickPickItem & { _action?: string };
    const items: Item[] = [];

    // ── Active account — one line per pool, compact ──
    if (active) {
        items.push({ label: active.email, description: '● Active', kind: vscode.QuickPickItemKind.Separator });

        if (active.pools.length === 0) {
            items.push({ label: 'Loading quota data…' });
        } else {
            for (const pool of active.pools) {
                const dot = poolDot(pool);
                if (pool.exhausted) {
                    const cd = pool.resetAt ? formatCountdown(pool.resetAt) : '?';
                    const at = pool.resetAt ? formatTime(pool.resetAt, s.clock) : '';
                    items.push({ label: `${dot} ${pool.label}`, description: `resets in ${cd}${at ? `  (${at})` : ''}` });
                } else {
                    items.push({ label: `${dot} ${pool.label}`, description: `${pool.remainingPct}%` });
                }
            }
        }
    } else {
        items.push({ label: 'No active account detected' });
    }

    // ── Previous accounts ──
    if (inactive.length > 0) {
        items.push({ label: 'Previous Accounts', kind: vscode.QuickPickItemKind.Separator });
        for (const acc of inactive) {
            const poolSummary = acc.pools.map(p => {
                const dot = poolDot(p);
                return p.exhausted
                    ? `${dot} ${p.label} resets ${p.resetAt ? formatCountdown(p.resetAt) : '?'}`
                    : `${dot} ${p.label} ${p.remainingPct}%`;
            }).join('   ');
            items.push({ label: acc.email, description: poolSummary });
        }
    }

    // ── Actions ──
    const lastPoll = lastPollTime ? formatTime(lastPollTime, s.clock) : 'never';
    items.push({ label: '', kind: vscode.QuickPickItemKind.Separator });
    items.push({ label: `$(sync) Refresh Quota`, description: `last: ${lastPoll}`, _action: 'refresh' });
    items.push({ label: `$(check-all) Clear Reset Notifications`, description: `${resetAccounts.size} active`, _action: 'clearBadge' });
    items.push({ label: `$(layout-sidebar-left) Open AI Monitor Panel`, _action: 'panel' });
    items.push({ label: `$(symbol-enum) Display`, description: s.display === 'compact' ? 'Compact  ●' : 'Full  ●', _action: 'toggle:display' });
    items.push({ label: `$(clock) Clock`, description: s.clock === '12h' ? '12h  ●' : '24h  ●', _action: 'toggle:clock' });
    items.push({ label: `$(history) Reset Time in Status Bar`, description: s.showResetInBar ? 'On  ●' : 'Off  ●', _action: 'toggle:resetBar' });
    items.push({ label: `$(pulse) Smart Polling`, description: s.smartPolling ? 'On  ●' : 'Disabled  ●', _action: 'toggle:polling' });

    vscode.window.showQuickPick(items, {
        title: 'Quota Limit Tracker',
        placeHolder: 'Status & settings',
        matchOnDescription: true,
    }).then(async picked => {
        if (!picked) { return; }
        const p = picked as Item;
        switch (p._action) {
            case 'refresh': vscode.commands.executeCommand('antigravity-ai-quota.refresh'); break;
            case 'clearBadge': vscode.commands.executeCommand('antigravity-ai-quota.clearResetBadge'); break;
            case 'panel': vscode.commands.executeCommand('ai-quota-accounts.focus'); break;
            case 'toggle:display': await saveSetting(ctx, 'display', s.display === 'compact' ? 'full' : 'compact'); renderStatusBar(ctx); showQuotaPopup(ctx, tree); break;
            case 'toggle:clock': await saveSetting(ctx, 'clock', s.clock === '12h' ? '24h' : '12h'); showQuotaPopup(ctx, tree); break;
            case 'toggle:resetBar': await saveSetting(ctx, 'showResetInBar', !s.showResetInBar); renderStatusBar(ctx); showQuotaPopup(ctx, tree); break;
            case 'toggle:polling': await saveSetting(ctx, 'smartPolling', !s.smartPolling); showQuotaPopup(ctx, tree); break;
        }
    });
}

// ── Commands ──────────────────────────────────────────────────────────────────

function registerCommands(ctx: vscode.ExtensionContext, tree: AccountTreeProvider) {

    ctx.subscriptions.push(vscode.commands.registerCommand('antigravity-ai-quota.showQuotaStatus', () => {
        showQuotaPopup(ctx, tree);
    }));

    ctx.subscriptions.push(vscode.commands.registerCommand('antigravity-ai-quota.refresh', async () => {
        statusBarItem.text = '$(sync~spin) AI';
        processInfo = null;
        await poll(ctx, tree, true);
        vscode.window.showInformationMessage('AI Quota refreshed');
    }));

    ctx.subscriptions.push(vscode.commands.registerCommand('antigravity-ai-quota.clearResetBadge', () => {
        resetAccounts.clear();
        updateBadge();
        tree.refresh();
    }));

    ctx.subscriptions.push(vscode.commands.registerCommand('antigravity-ai-quota.deleteAccount', async (item?: FlatTreeItem) => {
        const accounts: Account[] = ctx.globalState.get('ai_accounts') || [];
        let targetId: string | undefined;
        if (item?.node.kind === 'prevAccount') { targetId = item.node.account.id; }
        if (!targetId) { return; }
        const target = accounts.find(a => a.id === targetId);
        if (!target) { return; }
        const confirm = await vscode.window.showWarningMessage(
            `Remove ${target.email} from history?`, { modal: true }, 'Remove'
        );
        if (confirm === 'Remove') {
            await ctx.globalState.update('ai_accounts', accounts.filter(a => a.id !== targetId));
            resetAccounts.delete(target.email);
            updateBadge();
            tree.refresh();
        }
    }));
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatCountdown(resetAt: number): string {
    const secs = Math.max(0, Math.ceil((resetAt - Date.now()) / 1000));
    const d = Math.floor(secs / 86400);
    const h = Math.floor((secs % 86400) / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;

    if (d > 0) {
        return h > 0 ? `${d}d ${h}h` : `${d}d`;
    }
    if (h > 0) {
        return `${h}h ${m}m`;
    }
    if (m > 0) {
        return `${m}m ${s}s`;
    }
    return `${s}s`;
}

function timeAgo(ts: number): string {
    const mins = Math.floor((Date.now() - ts) / 60_000);
    if (mins < 2) { return 'just now'; }
    if (mins < 60) { return `${mins}m ago`; }
    const h = Math.floor(mins / 60);
    if (h < 24) { return `${h}h ago`; }
    return `${Math.floor(h / 24)}d ago`;
}

// ── Tree View ─────────────────────────────────────────────────────────────────

type TreeNode =
    | { kind: 'section'; label: string }
    | { kind: 'accountHeader'; account: Account }
    | { kind: 'info'; label: string; detail?: string }
    | { kind: 'pool'; pool: QuotaPool; account: Account }
    | { kind: 'model'; model: ModelQuota }
    | { kind: 'prevAccount'; account: Account }
    | { kind: 'prevPool'; pool: QuotaPool; account: Account };

class FlatTreeItem extends vscode.TreeItem {
    constructor(public readonly node: TreeNode) {
        const collapsible = (node.kind === 'pool' && node.pool.models.length > 1)
            ? vscode.TreeItemCollapsibleState.Collapsed
            : node.kind === 'prevAccount'
                ? vscode.TreeItemCollapsibleState.Collapsed
                : vscode.TreeItemCollapsibleState.None;

        super('', collapsible);

        switch (node.kind) {
            case 'section':
                this.label = node.label;
                this.iconPath = new vscode.ThemeIcon('dash');
                this.contextValue = 'section';
                break;

            case 'accountHeader': {
                const acc = node.account;
                this.label = acc.email;
                const isReset = resetAccounts.has(acc.email);
                const hasExhausted = acc.pools.some(p => p.exhausted);

                if (isReset) {
                    this.iconPath = new vscode.ThemeIcon('pass-filled', new vscode.ThemeColor('testing.iconPassed'));
                    this.description = '● Quota Reset & Ready!';
                } else if (!hasExhausted && acc.pools.length > 0) {
                    this.iconPath = new vscode.ThemeIcon('pass-filled', new vscode.ThemeColor('testing.iconPassed'));
                    this.description = acc.lastSeen ? `● Ready (${timeAgo(acc.lastSeen)})` : '● Ready';
                } else {
                    this.iconPath = new vscode.ThemeIcon('error', new vscode.ThemeColor('testing.iconFailed'));
                    this.description = '● Quota Limit Hit';
                }
                this.contextValue = 'accountHeader';
                break;
            }

            case 'info':
                this.label = node.label;
                this.description = node.detail;
                this.iconPath = new vscode.ThemeIcon('info');
                this.contextValue = 'info';
                break;

            case 'pool': {
                const p = node.pool;
                this.label = p.label;
                if (p.exhausted) {
                    this.iconPath = new vscode.ThemeIcon('error', new vscode.ThemeColor('testing.iconFailed'));
                    this.description = p.resetAt ? `⛔ resets in ${formatCountdown(p.resetAt)}` : '⛔ Limit hit';
                } else {
                    const icon = p.remainingPct > 50 ? 'check' : p.remainingPct > 20 ? 'warning' : 'error';
                    const color = p.remainingPct > 50 ? 'testing.iconPassed' : p.remainingPct > 20 ? 'testing.iconQueued' : 'testing.iconFailed';
                    this.iconPath = new vscode.ThemeIcon(icon, new vscode.ThemeColor(color));
                    this.description = `${visualBar(p.remainingPct)}  ${p.remainingPct}%`;
                }
                this.contextValue = 'pool';
                break;
            }

            case 'model': {
                const m = node.model;
                this.label = m.modelName;
                if (m.exhausted) {
                    this.iconPath = new vscode.ThemeIcon('circle-filled', new vscode.ThemeColor('testing.iconFailed'));
                    this.description = m.resetAt ? formatCountdown(m.resetAt) : 'Limit hit';
                } else {
                    const color = m.remainingPct > 50 ? 'testing.iconPassed' : m.remainingPct > 20 ? 'testing.iconQueued' : 'testing.iconFailed';
                    this.iconPath = new vscode.ThemeIcon('circle-outline', new vscode.ThemeColor(color));
                    this.description = `${m.remainingPct}%`;
                }
                this.contextValue = 'model';
                break;
            }

            case 'prevAccount': {
                const a = node.account;
                this.label = a.email;
                const isReset = resetAccounts.has(a.email);
                const exhaustedPools = a.pools.filter(p => p.exhausted);
                const soonest = exhaustedPools.filter(p => p.resetAt).sort((x, y) => (x.resetAt ?? 0) - (y.resetAt ?? 0))[0];
                const allOk = exhaustedPools.length === 0;

                if (isReset) {
                    this.iconPath = new vscode.ThemeIcon('pass-filled', new vscode.ThemeColor('testing.iconPassed'));
                    this.description = 'Quota Reset & Ready';
                } else if (allOk) {
                    this.iconPath = new vscode.ThemeIcon('account', new vscode.ThemeColor('testing.iconPassed'));
                    this.description = 'All quotas OK';
                } else {
                    this.iconPath = new vscode.ThemeIcon('account', new vscode.ThemeColor('testing.iconFailed'));
                    this.description = soonest?.resetAt
                        ? `resets in ${formatCountdown(soonest.resetAt)}`
                        : '⚠ Exhausted';
                }
                this.contextValue = 'prevAccount';
                break;
            }

            case 'prevPool': {
                const p = node.pool;
                this.label = p.label;
                if (p.exhausted) {
                    this.iconPath = new vscode.ThemeIcon('error', new vscode.ThemeColor('testing.iconFailed'));
                    const cd = p.resetAt ? formatCountdown(p.resetAt) : '?';
                    const at = p.resetAt ? new Date(p.resetAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
                    this.description = `resets in ${cd}${at ? `  (at ${at})` : ''}`;
                } else {
                    const icon = p.remainingPct > 50 ? 'check' : p.remainingPct > 20 ? 'warning' : 'error';
                    const color = p.remainingPct > 50 ? 'testing.iconPassed' : p.remainingPct > 20 ? 'testing.iconQueued' : 'testing.iconFailed';
                    this.iconPath = new vscode.ThemeIcon(icon, new vscode.ThemeColor(color));
                    this.description = `${visualBar(p.remainingPct)}  ${p.remainingPct}%`;
                }
                this.contextValue = 'prevPool';
                break;
            }
        }
    }
}

class AccountTreeProvider implements vscode.TreeDataProvider<FlatTreeItem> {
    private _onChange = new vscode.EventEmitter<FlatTreeItem | undefined | void>();
    readonly onDidChangeTreeData = this._onChange.event;
    constructor(private ctx: vscode.ExtensionContext) { }
    refresh() { this._onChange.fire(); }
    getTreeItem(e: FlatTreeItem) { return e; }

    getChildren(element?: FlatTreeItem): Thenable<FlatTreeItem[]> {
        const accounts: Account[] = this.ctx.globalState.get('ai_accounts') || [];
        const active = accounts.find(a => a.isActive);
        const inactive = accounts.filter(a => !a.isActive && a.pools.length > 0);

        // Root level
        if (!element) {
            if (!active) {
                const item = new FlatTreeItem({ kind: 'info', label: 'Waiting for Antigravity…' });
                item.iconPath = new vscode.ThemeIcon('sync~spin');
                return Promise.resolve([item]);
            }

            const nodes: FlatTreeItem[] = [];

            // ── Active account section ──
            nodes.push(new FlatTreeItem({ kind: 'section', label: 'Active Account' }));
            nodes.push(new FlatTreeItem({ kind: 'accountHeader', account: active }));

            if (active.pools.length === 0) {
                nodes.push(new FlatTreeItem({ kind: 'info', label: 'Loading quota data…' }));
            } else {
                for (const pool of active.pools) {
                    nodes.push(new FlatTreeItem({ kind: 'pool', pool, account: active }));
                }
            }

            // ── Previous accounts section ──
            if (inactive.length > 0) {
                nodes.push(new FlatTreeItem({ kind: 'section', label: 'Previous Accounts' }));
                for (const acc of inactive) {
                    nodes.push(new FlatTreeItem({ kind: 'prevAccount', account: acc }));
                }
            }

            return Promise.resolve(nodes);
        }

        // Pool children → individual models
        if (element.node.kind === 'pool' && element.node.pool.models.length > 1) {
            return Promise.resolve(
                element.node.pool.models.map(m => new FlatTreeItem({ kind: 'model', model: m }))
            );
        }

        // Previous account children → all pools
        if (element.node.kind === 'prevAccount') {
            const acc = element.node.account;
            return Promise.resolve(
                acc.pools.map(p => new FlatTreeItem({ kind: 'prevPool', pool: p, account: acc }))
            );
        }

        return Promise.resolve([]);
    }
}