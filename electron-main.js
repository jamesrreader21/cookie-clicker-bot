const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

function createWindow() {
    const win = new BrowserWindow({
        width: 1280,
        height: 720,
        title: "Cookie Clicker AI Bot",
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true // Secure default
        }
    });

    // Dynamic User-Agent adjustment (Stealth Mode)
    // We take the default UA (which mirrors the exact Chrome version of this Electron build)
    // and simply remove the "Electron/..." identifier.
    const defaultUA = win.webContents.getUserAgent();
    const cleanUA = defaultUA.replace(/Electron\/[0-9\.]+\s/, '').replace(/CookieBotAI\/[0-9\.]+\s/, '');

    win.webContents.setUserAgent(cleanUA);
    console.log("Stealth User-Agent set:", cleanUA);

    // Load the game
    win.loadURL('https://orteil.dashnet.org/cookieclicker/');

    // Remove the default menu for a cleaner "App" feel
    win.setMenu(null);

    // When the page finishes loading, inject the bot code
    win.webContents.on('did-finish-load', () => {
        console.log('Page loaded, injecting bot...');

        // Import save data if available
        const savePath = path.join(__dirname, 'SpacePuppetBakery.txt');
        if (fs.existsSync(savePath)) {
            const saveString = fs.readFileSync(savePath, 'utf8').trim();
            win.webContents.executeJavaScript(`
                if (typeof Game !== 'undefined' && Game.ready) {
                    Game.ImportSaveCode('${saveString}');
                } else {
                    const checkGame = setInterval(() => {
                        if (typeof Game !== 'undefined' && Game.ready) {
                            clearInterval(checkGame);
                            Game.ImportSaveCode('${saveString}');
                        }
                    }, 500);
                }
            `)
                .then(() => console.log('Save import script injected.'))
                .catch(err => console.error('Failed to inject import script:', err));
        }

        // Read the bot script from bot.user.js (Unified Greasy Fork Build)
        const botPath = path.join(__dirname, 'bot.user.js');

        if (fs.existsSync(botPath)) {
            const botCode = fs.readFileSync(botPath, 'utf8');

            // Execute the bot code in the renderer process
            win.webContents.executeJavaScript(botCode)
                .then(() => {
                    console.log('Bot injected successfully.');
                    // Enable DevTools to monitor console logs
                    win.webContents.openDevTools({ mode: 'detach' });
                })
                .catch(err => console.error('Failed to inject bot:', err));
        } else {
            console.error('Could not find bot.user.js at:', botPath);
        }
    });

    // Proxy console logs from renderer to main process
    win.webContents.on('console-message', (event, level, message, line, sourceId) => {
        console.log(`[Renderer] ${message}`);
    });

    // Auto-save on exit
    win.on('close', (e) => {
        e.preventDefault();
        console.log('Closing detected, exporting save...');
        // Game.exportSave() doesn't return the string directly, Game.WriteSave(1) does (or Game.exportSaveCode)
        win.webContents.executeJavaScript('Game.WriteSave(); Game.ExportSaveCode();')
            .then((saveString) => {
                if (saveString) {
                    const savePath = path.join(__dirname, 'SpacePuppetBakery.txt');
                    fs.writeFileSync(savePath, saveString);
                    console.log('Save exported to SpacePuppetBakery.txt');
                }
                app.exit();
            })
            .catch(err => {
                console.error('Failed to export save on exit:', err);
                app.exit();
            });
    });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});
