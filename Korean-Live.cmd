@echo off
cd /d "%~dp0"
set "KOREAN_LIVE_OPEN=1"
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; if (-not $env:OPENAI_API_KEY -and -not (Test-Path -LiteralPath '.env.local')) { $secret=Read-Host 'OpenAI API key (hidden, session only; press Enter to skip)' -AsSecureString; if ($secret.Length -gt 0) { $env:OPENAI_API_KEY=[Net.NetworkCredential]::new('', $secret).Password }; $secret.Dispose() }; node tools\openai-live.cjs"
if errorlevel 1 pause
