$dbPath = "$env:APPDATA\antigravity\User\globalStorage\state.vscdb"
$lines = & sqlite3 $dbPath "SELECT value FROM ItemTable WHERE key='antigravityUnifiedStateSync.userStatus';"
$b64outer = [string]::Join('', $lines).Trim()
$outerBytes = [System.Convert]::FromBase64String($b64outer)
[System.IO.File]::WriteAllBytes("$env:TEMP\quota_outer.bin", $outerBytes)

# The outer protobuf has field 1 = sentinel key string, field 2 = nested message
# Field 2 starts after the sentinel key. Let's find the inner base64 blob
$ascii = [System.Text.Encoding]::ASCII.GetString($outerBytes)
# Find the inner base64 - it's after the sentinel key and some binary
# Look for a long base64-like string
$matches = [regex]::Matches($ascii, '[A-Za-z0-9+/]{100,}={0,2}')
foreach ($m in $matches) {
    Write-Host "Found b64 at $($m.Index), len $($m.Length)"
    try {
        $innerBytes = [System.Convert]::FromBase64String($m.Value)
        [System.IO.File]::WriteAllBytes("$env:TEMP\quota_inner.bin", $innerBytes)
        Write-Host "Inner bytes: $($innerBytes.Length)"
        # Extract strings from inner
        $innerAscii = [System.Text.Encoding]::ASCII.GetString($innerBytes)
        ($innerAscii -split '[^!-~]+') | Where-Object { $_.Length -gt 4 } | ForEach-Object { Write-Host "  >> $_" }
    } catch { Write-Host "  (not valid b64)" }
}
