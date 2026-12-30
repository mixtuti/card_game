@echo off
cd /d "%~dp0"
where py >nul 2>nul
if not errorlevel 1 (
  py -3 tools\lan_server.py
) else (
  python tools\lan_server.py
)
pause
