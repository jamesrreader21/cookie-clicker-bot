const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const GAME_URL = 'https://orteil.dashnet.org/cookieclicker/';
const SAVE_NAME = 'SpacePuppetBakery.txt';

function isGamePage(url) {
    if (!url) return false;
    const game = new URL(GAME_URL);
    const page = new URL(url);
    return page.origin === game.origin &&
        (page.pathname === game.pathname || page.pathname === `${game.pathname}index.html`);
}

function parseSave(code) {
    if (typeof code !== 'string') return null;
    code = code.trim();
    let unescaped;
    try {
        unescaped = decodeURIComponent(code);
    } catch {
        return null;
    }

    // The official file export is a base64-encoded UTF-8 save followed by !END!.
    const match = /^([A-Za-z0-9+/]+={0,2})!END!$/.exec(unescaped);
    if (!match) return null;
    const bytes = Buffer.from(match[1], 'base64');
    if (bytes.toString('base64').replace(/=+$/, '') !== match[1].replace(/=+$/, '')) return null;
    const fields = bytes.toString('utf8').split('|');
    const version = Number(fields[0]);
    const dates = fields[2]?.split(';').slice(0, 3).map(Number);
    if (fields.length < 9 || !Number.isFinite(version) || version < 1 ||
        dates?.length !== 3 || !dates.every(value => Number.isSafeInteger(value) && value > 0) ||
        !/^[01]+$/.test(fields[3]) || !fields[4] || !fields[5]) return null;
    return { code, version };
}

function readBackup(paths) {
    for (const filename of paths) {
        try {
            const save = parseSave(fs.readFileSync(filename, 'utf8'));
            if (save) return save;
            console.warn('Ignoring invalid Cookie Clicker save file:', filename);
        } catch (err) {
            if (err.code !== 'ENOENT') console.error('Could not read Cookie Clicker save:', err);
        }
    }
    return null;
}

function writeBackup(filename, code) {
    const save = parseSave(code);
    if (!save) throw new Error('The game did not return a valid save.');
    const temporary = `${filename}.${process.pid}.tmp`;
    try {
        fs.writeFileSync(temporary, save.code, 'utf8');
        fs.renameSync(temporary, filename);
    } finally {
        fs.rmSync(temporary, { force: true });
    }
}

async function restoreWhenReady(backup) {
    for (let attempt = 0; attempt < 100; attempt++) {
        if (typeof Game !== 'undefined' && Game.ready) break;
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    if (typeof Game === 'undefined' || !Game.ready || backup.version > Game.version) return false;
    const browserSave = localStorage.getItem(Game.SaveTo);
    const cookieSave = document.cookie.split(';').some(cookie => cookie.trimStart().startsWith(`${Game.SaveTo}=`));
    if (browserSave || cookieSave) return true;

    const previous = Game.WriteSave(1);
    try {
        if (Game.ImportSaveCode(backup.code)) {
            Game.WriteSave();
            return true;
        }
    } catch (err) {
        console.warn('Could not import the Cookie Clicker backup:', err);
    }
    // The game resets before importing, including on rejected input.
    Game.ImportSaveCode(previous);
    console.warn('The Cookie Clicker backup could not be restored.');
    return false;
}

async function withTimeout(promise, delay) {
    let timer;
    try {
        return await Promise.race([
            promise,
            new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error('The game did not respond in time.')), delay);
            })
        ]);
    } finally {
        clearTimeout(timer);
    }
}

function runInGame(win, source) {
    if (win.webContents.isDestroyed() || !isGamePage(win.webContents.getURL())) return Promise.resolve();
    return win.webContents.executeJavaScript(source);
}

function createWindow() {
    const win = new BrowserWindow({
        width: 1280,
        height: 720,
        title: 'Cookie Clicker - Omniscient Bot v9.0',
        webPreferences: { nodeIntegration: false, contextIsolation: true, backgroundThrottling: false }
    });
    const savePath = path.join(app.getPath('userData'), SAVE_NAME);
    const legacyPath = path.join(__dirname, SAVE_NAME);
    const botPath = path.join(__dirname, 'bot.user.js');
    let closing = false;
    let canWriteBackup = false;

    const cleanUA = win.webContents.getUserAgent().replace(/Electron\/[\d.]+\s*|CookieBotAI\/[\d.]+\s*/g, '');
    win.webContents.setUserAgent(cleanUA);
    win.setMenu(null);

    win.webContents.on('did-finish-load', async () => {
        if (!isGamePage(win.webContents.getURL()) || closing) return;
        const backup = readBackup([savePath, legacyPath]);
        canWriteBackup = !backup;
        if (backup) {
            try {
                canWriteBackup = await withTimeout(runInGame(win, `(${restoreWhenReady})(${JSON.stringify(backup)})`), 11_000) === true;
            } catch (err) {
                console.error('Could not restore Cookie Clicker progress:', err);
            }
        }
        if (closing) return;
        try {
            await runInGame(win, fs.readFileSync(botPath, 'utf8'));
            if (process.argv.includes('--devtools') && !win.webContents.isDestroyed() && isGamePage(win.webContents.getURL())) {
                win.webContents.openDevTools({ mode: 'detach' });
            }
        } catch (err) {
            console.error('Could not start the Cookie Clicker bot:', err);
        }
    });

    win.webContents.on('console-message', details => {
        console.log(`[Renderer] ${details.message}`);
    });

    win.on('close', async event => {
        event.preventDefault();
        if (closing) return;
        closing = true;

        try {
            if (!canWriteBackup) return;
            const code = await withTimeout(runInGame(win, `
                if (typeof Game !== 'undefined' && Game.ready) {
                    Game.WriteSave();
                    Game.WriteSave(1);
                }
            `), 3000);
            if (code) {
                writeBackup(savePath, code);
                console.log('Cookie Clicker backup saved to', savePath);
            }
        } catch (err) {
            console.error('Could not save Cookie Clicker progress:', err);
        } finally {
            app.exit();
        }
    });

    win.loadURL(GAME_URL)?.catch(err => console.error('Could not load Cookie Clicker:', err));
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});
