@echo off
cd /d "%~dp0"
if exist "release-builds\CookieBotAI-win32-x64\CookieBotAI.exe" (
    echo Launching CookieBotAI Desktop App...
    start "" "release-builds\CookieBotAI-win32-x64\CookieBotAI.exe"
    exit /b 0
)
if exist "node_modules\.bin\electron.cmd" (
    echo Launching Cookie Clicker Omniscient Bot via Electron...
    npm start
    exit /b 0
)
echo Opening Cookie Clicker in your default browser...
start https://orteil.dashnet.org/cookieclicker/
echo.
echo To use the bot in your browser, install Tampermonkey and import bot.user.js (see README.md).
pause
