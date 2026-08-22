import { execFile } from 'child_process';
import { promisify } from 'util';
import * as http from 'http';

const execFileAsync = promisify(execFile);

export interface ProcessInfo {
    port: number;
    csrfToken: string;
}

export async function findAntigravityProcess(): Promise<ProcessInfo | null> {
    try {
        const { stdout } = await execFileAsync(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-Command', 'Get-CimInstance Win32_Process -Filter "name=\'language_server_windows_x64.exe\'" | Select-Object ProcessId,CommandLine | ConvertTo-Json']
        );
        if (!stdout.trim()) { return null; }

        let data = JSON.parse(stdout.trim());
        if (!Array.isArray(data)) { data = [data]; }

        // Filter to Antigravity processes
        data = data.filter((d: any) => {
            const cmd = (d.CommandLine || '').toLowerCase();
            return /--app_data_dir\s+antigravity\b/i.test(d.CommandLine || '')
                || cmd.includes('\\antigravity\\')
                || cmd.includes('/antigravity/');
        });
        if (data.length === 0) { return null; }

        const cmdLine: string = data[0].CommandLine || '';
        const pid: number = data[0].ProcessId;
        if (!pid) { return null; }

        const tokenMatch = cmdLine.match(/--csrf_token[=\s]+([a-f0-9\-]+)/i);
        if (!tokenMatch?.[1]) { return null; }
        const csrfToken = tokenMatch[1];

        // Get listening ports for this PID
        const { stdout: portOut } = await execFileAsync(
            'powershell.exe',
            ['-NoProfile', '-NonInteractive', '-Command', `Get-NetTCPConnection -OwningProcess ${pid} -State Listen | Select-Object -ExpandProperty LocalPort | ConvertTo-Json`]
        );
        let ports: number[] = [];
        try {
            const parsed = JSON.parse(portOut.trim());
            ports = (Array.isArray(parsed) ? parsed : [parsed]).filter((p: any) => typeof p === 'number');
        } catch { return null; }

        for (const port of ports.sort((a, b) => a - b)) {
            if (await testPort(port, csrfToken)) {
                return { port, csrfToken };
            }
        }
        return null;
    } catch {
        return null;
    }
}

function testPort(port: number, csrfToken: string): Promise<boolean> {
    return new Promise(resolve => {
        const body = JSON.stringify({ wrapper_data: {} });
        const req = http.request({
            hostname: '127.0.0.1', port,
            path: '/exa.language_server_pb.LanguageServerService/GetUnleashData',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(body),
                'X-Codeium-Csrf-Token': csrfToken,
                'Connect-Protocol-Version': '1',
            },
            timeout: 3000,
        }, res => {
            let raw = '';
            res.on('data', (c: Buffer) => raw += c);
            res.on('end', () => {
                try { JSON.parse(raw); resolve(res.statusCode === 200); } catch { resolve(false); }
            });
        });
        req.on('error', () => resolve(false));
        req.on('timeout', () => { req.destroy(); resolve(false); });
        req.write(body);
        req.end();
    });
}

export function fetchUserStatus(port: number, csrfToken: string): Promise<any> {
    return new Promise((resolve, reject) => {
        const body = JSON.stringify({ metadata: { ideName: 'antigravity', extensionName: 'antigravity', locale: 'en' } });
        const req = http.request({
            hostname: '127.0.0.1', port,
            path: '/exa.language_server_pb.LanguageServerService/GetUserStatus',
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Content-Length': Buffer.byteLength(body),
                'X-Codeium-Csrf-Token': csrfToken,
                'Connect-Protocol-Version': '1',
            },
            timeout: 5000,
        }, res => {
            let raw = '';
            res.on('data', (c: Buffer) => raw += c);
            res.on('end', () => {
                if (res.statusCode && res.statusCode >= 400) { reject(new Error(`HTTP ${res.statusCode}`)); return; }
                try { resolve(JSON.parse(raw)); } catch { reject(new Error('Invalid JSON')); }
            });
        });
        req.on('error', reject);
        req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')); });
        req.write(body);
        req.end();
    });
}