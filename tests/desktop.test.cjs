const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const { tmpdir } = require('node:os');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const entryPoint = path.join(__dirname, '../electron-main.js');
const desktopCode = fs.readFileSync(entryPoint, 'utf8');
const botCode = fs.readFileSync(path.join(__dirname, '../bot.user.js'), 'utf8');
const dependency = createRequire(entryPoint);
const filename = 'SpacePuppetBakery.txt';

function saveCode(label) {
    const timestamp = 1_700_000_000_000;
    const fields = `2.058||${timestamp};${timestamp};${timestamp};${label};abcde;|0101|10;10;0|1,1,1,0,,0,1;|00|00|`;
    return encodeURIComponent(Buffer.from(fields).toString('base64') + '!END!');
}

const savedRun = saveCode('saved run');
const currentRun = saveCode('current run');

async function desktop(t, options = {}) {
    const root = fs.mkdtempSync(path.join(tmpdir(), 'cookie-bot-test-'));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const profile = path.join(root, 'profile');
    fs.mkdirSync(profile);
    const backup = path.join(profile, filename);
    if (options.legacy !== undefined) fs.writeFileSync(path.join(root, filename), options.legacy);
    if (options.backup !== undefined) fs.writeFileSync(backup, options.backup);
    fs.writeFileSync(path.join(root, 'bot.user.js'), botCode);

    const importer = [];
    const saveCalls = [];
    const launches = [];
    const logs = [];
    let devToolsCalls = 0;
    const Game = {
        ready: true, version: 2.058, SaveTo: 'CookieClickerGame', useLocalStorage: true,
        WriteSave(type) { saveCalls.push(type); if (type === 1) return currentRun; },
        ImportSaveCode(save) { importer.push(save); return save !== options.rejectedSave; }
    };
    const app = new EventEmitter();
    const gameURL = 'https://orteil.dashnet.org/cookieclicker/';
    const timerHandles = new Map();
    let timerId = 0;
    let exits = 0;
    let window;
    let windowOptions = null;
    app.getPath = name => name === 'userData' ? profile : root;
    app.whenReady = () => Promise.resolve();
    app.exit = () => { exits++; };
    const renderer = vm.createContext({
        Game, location: new URL(gameURL),
        localStorage: { getItem: () => options.browserSave ?? null },
        document: { cookie: '' }, setInterval, clearInterval
    });
    class BrowserWindow extends EventEmitter {
        constructor(opts) {
            super();
            window = this;
            windowOptions = opts;
            this.webContents = new EventEmitter();
            Object.assign(this.webContents, {
                getURL: () => gameURL, getUserAgent: () => 'Electron/28.3.3 ', setUserAgent() {},
                setWindowOpenHandler() {}, openDevTools() { devToolsCalls++; }, isDestroyed: () => false,
                executeJavaScript: async source => {
                    if ((options.hangOnExport && source.includes('Game.WriteSave();') && !source.includes('restoreWhenReady')) ||
                        (options.hangOnRestore && source.includes('restoreWhenReady'))) return new Promise(() => {});
                    if (source === botCode) { launches.push('bot'); return; }
                    return vm.runInContext(source, renderer);
                }
            });
        }
        loadURL() {}
        setMenu() {}
    }

    vm.runInNewContext(desktopCode, {
        require: name => name === 'electron' ? { app, BrowserWindow } : dependency(name),
        __dirname: root,
        process: { platform: 'win32', pid: process.pid, argv: options.argv || ['electron', '.'] },
        URL, Buffer,
        console: { log: (...args) => logs.push(args), warn() {}, error() {} },
        setTimeout(fn) { const id = ++timerId; timerHandles.set(id, fn); return id; },
        clearTimeout(id) { timerHandles.delete(id); }
    });
    const flush = () => new Promise(resolve => setImmediate(resolve));
    await flush();
    return {
        backup, importer, launches, saveCalls, logs, flush,
        load() { window.webContents.emit('did-finish-load'); },
        rendererLog(message) { window.webContents.emit('console-message', { message }); },
        close() { window.emit('close', { preventDefault() {} }); },
        expireTimers() { for (const [id, callback] of timerHandles) { timerHandles.delete(id); callback(); } },
        exits: () => exits,
        devToolsCalls: () => devToolsCalls,
        windowOptions: () => windowOptions
    };
}

test('desktop exports a fresh file backup and keeps the browser save', async t => {
    const app = await desktop(t, { backup: savedRun, browserSave: savedRun });
    app.load();
    await app.flush();
    app.close();
    await app.flush();
    assert.equal(fs.readFileSync(app.backup, 'utf8').trim(), currentRun);
    assert(app.saveCalls.includes(undefined));
    assert(app.saveCalls.includes(1));
    assert.equal(app.exits(), 1);
});

test('desktop leaves an existing browser save alone on launch', async t => {
    const app = await desktop(t, { browserSave: currentRun, backup: savedRun, legacy: savedRun });
    app.load();
    await app.flush();
    assert.deepEqual(app.importer, []);
    assert.deepEqual(app.launches, ['bot']);
});

test('desktop restores a valid legacy file when the profile is empty', async t => {
    const app = await desktop(t, { backup: 'bad backup', legacy: savedRun });
    app.load();
    await app.flush();
    assert.deepEqual(app.importer, [savedRun]);
    assert.deepEqual(app.launches, ['bot']);
});

test('desktop never passes an invalid save file to the destructive import API', async t => {
    const app = await desktop(t, { legacy: 'not a save' });
    app.load();
    await app.flush();
    assert.deepEqual(app.importer, []);
    assert.deepEqual(app.launches, ['bot']);
});

test('a rejected restore rolls back and preserves the file on close', async t => {
    const app = await desktop(t, { backup: savedRun, rejectedSave: savedRun });
    app.load();
    await app.flush();
    assert.deepEqual(app.importer, [savedRun, currentRun]);
    app.close();
    await app.flush();
    assert.equal(fs.readFileSync(app.backup, 'utf8'), savedRun);
    assert.equal(app.exits(), 1);
});

test('closing during startup cannot overwrite the backup being restored', async t => {
    const app = await desktop(t, { backup: savedRun, hangOnRestore: true });
    app.load();
    app.close();
    await app.flush();
    assert.equal(fs.readFileSync(app.backup, 'utf8'), savedRun);
    assert.equal(app.exits(), 1);
});

test('desktop exits after a hung export and preserves its previous backup', async t => {
    const app = await desktop(t, { backup: savedRun, browserSave: savedRun, hangOnExport: true });
    app.load();
    await app.flush();
    app.close();
    app.close();
    app.expireTimers();
    await app.flush();
    assert.equal(fs.readFileSync(app.backup, 'utf8'), savedRun);
    assert.equal(app.exits(), 1);
});

test('desktop forwards renderer log events from current Electron', async t => {
    const app = await desktop(t);
    app.rendererLog('bot ready');
    assert.deepEqual(app.logs, [['[Renderer] bot ready']]);
});

test('desktop only opens DevTools when --devtools flag is passed', async t => {
    const clean = await desktop(t);
    clean.load();
    await clean.flush();
    assert.equal(clean.devToolsCalls(), 0);

    const debug = await desktop(t, { argv: ['electron', '.', '--devtools'] });
    debug.load();
    await debug.flush();
    assert.equal(debug.devToolsCalls(), 1);
});

test('the desktop manifest targets Electron >= 45', () => {
    const manifest = require('../package.json');
    const ver = manifest.devDependencies.electron.replace(/^[^\d]*/, '');
    assert(Number.parseInt(ver, 10) >= 45);
});


test('desktop package.json version matches userscript @version 9.2.1 and UI badge v9.2', () => {
    const manifest = require('../package.json');
    const match = botCode.match(/\/\/\s*@version\s+([^\s]+)/);
    assert.ok(match, 'bot.user.js should declare @version');
    assert.equal(manifest.version, match[1]);
    assert.equal(manifest.version, '9.2.1');
    const majorMinor = manifest.version.split('.').slice(0, 2).join('.');
    assert.ok(botCode.includes(`<span class="bot-badge">v${majorMinor}</span>`), `UI badge should match v${majorMinor}`);
});

test('desktop BrowserWindow disables backgroundThrottling to prevent 1Hz background throttling', async t => {
    const app = await desktop(t);
    const opts = app.windowOptions();
    assert.ok(opts && opts.webPreferences, 'BrowserWindow should be constructed with webPreferences');
    assert.equal(opts.webPreferences.backgroundThrottling, false);
    assert.equal(opts.webPreferences.nodeIntegration, false);
    assert.equal(opts.webPreferences.contextIsolation, true);
});
