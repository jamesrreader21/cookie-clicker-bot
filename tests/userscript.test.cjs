const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script, createContext } = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');

const script = new Script(readFileSync(join(__dirname, '../bot.user.js'), 'utf8'));

function createMockNode(id, tag = 'div') {
    const classes = new Set();
    return {
        id,
        tagName: tag.toUpperCase(),
        innerText: '',
        innerHTML: '',
        style: {},
        children: [],
        className: '',
        classList: {
            add: (...c) => c.forEach(x => classes.add(x)),
            remove: (...c) => c.forEach(x => classes.delete(x)),
            toggle: (c, force) => {
                if (force === undefined) {
                    if (classes.has(c)) classes.delete(c);
                    else classes.add(c);
                } else if (force) classes.add(c);
                else classes.delete(c);
            },
            contains: c => classes.has(c)
        },
        prepend(el) {
            el.parentNode = this;
            this.children.unshift(el);
        },
        remove() {
            if (!this.parentNode) return;
            const idx = this.parentNode.children.indexOf(this);
            if (idx >= 0) this.parentNode.children.splice(idx, 1);
            this.parentNode = null;
        },
        get lastChild() { return this.children[this.children.length - 1]; },
        addEventListener() {},
        getBoundingClientRect: () => ({ left: 0, top: 0 })
    };
}

function startBot(overrides = {}, options = {}) {
    const timers = new Map();
    const nodes = new Map();
    const storage = new Map(Object.entries(options.storage || {}));
    const errors = [];
    let timerId = 0;
    let clicks = 0;
    let time = 10_000;

    const game = {
        ready: true,
        cookies: 100,
        cookiesPs: 10,
        cookiesPsRaw: 10,
        cookiesPsRawHighest: 10,
        computedMouseCps: 1,
        globalCpsMult: 1,
        buyMode: 1,
        prestige: 0,
        cookiesReset: 0,
        cookiesEarned: 0,
        Objects: { Farm: { minigameLoaded: false } },
        ObjectsById: [],
        Upgrades: {},
        UpgradesInStore: [],
        UpgradesById: [],
        shimmers: [],
        buffs: {},
        dragonLevel: 0,
        dragonAura: 0,
        dragonAura2: 0,
        season: '',
        santaLevel: 0,
        wrinklers: [],
        AscendTimer: 0,
        OnAscend: false,
        HowMuchPrestige: () => 0,
        heavenlyChips: 0,
        lumps: 0,
        Has: () => false,
        ClickCookie: () => { clicks++; },
        CalculateGains() {
            this.cookiesPsRaw = 10 + this.ObjectsById.reduce((total, b) => total + b.amount, 0);
        },
        ...overrides
    };

    const addTimer = (fn, delay, repeat) => {
        const id = ++timerId;
        timers.set(id, { fn, delay, repeat });
        return id;
    };

    const contextObj = {
        Game: game,
        btoa,
        Date: class extends Date {
            constructor(...args) { super(...(args.length ? args : [time])); }
            static now() { return time; }
        },
        console: { log() {}, error(...args) { errors.push(args); } },
        localStorage: {
            getItem: k => storage.has(k) ? storage.get(k) : null,
            setItem: (k, v) => storage.set(k, String(v))
        },
        document: {
            getElementById: id => nodes.get(id),
            querySelector: selector => nodes.get(selector),
            createElement: tag => createMockNode('', tag),
            head: { appendChild() {} },
            body: {
                appendChild(el) {
                    nodes.set(el.id, el);
                    for (const [, id] of el.innerHTML.matchAll(/id="([^"]+)"/g)) {
                        nodes.set(id, createMockNode(id));
                    }
                }
            }
        },
        window: { addEventListener() {}, innerWidth: 1280, innerHeight: 720 },
        setInterval: (fn, delay) => addTimer(fn, delay, true),
        clearInterval: id => timers.delete(id),
        setTimeout: (fn, delay) => addTimer(fn, delay, false),
        clearTimeout: id => timers.delete(id)
    };

    if (options.tf) contextObj.tf = options.tf;
    const context = createContext(contextObj);

    const tick = delay => {
        for (const [id, timer] of [...timers]) {
            if (!timers.has(id) || timer.delay !== delay) continue;
            if (!timer.repeat) timers.delete(id);
            timer.fn();
        }
    };

    const inject = () => script.runInContext(context);
    inject();
    tick(1000);

    return {
        game, tick, inject, errors, timers, nodes, storage, context,
        advance(ms) { time += ms; },
        stop: () => nodes.get('bot-stop-btn').onclick(),
        clickNode: id => nodes.get(id).onclick(),
        clicks: () => clicks
    };
}

function building(id, name, options = {}) {
    return {
        id, name, price: 1, amount: 0, level: 0, storedCps: 1, storedTotalCps: 0,
        buy(amount) { this.amount += amount; },
        sell(amount) { this.amount -= amount; },
        levelUp() { this.level++; },
        ...options
    };
}

function upgrade(id, name, options = {}) {
    return {
        id, name, basePrice: 10, unlocked: 1, locked: 0, bought: 0, pool: '',
        getPrice() { return this.basePrice; },
        buy() { this.bought = 1; return true; },
        ...options
    };
}

// --- Core Regression Tests ---

test('store Sell mode does not let the buyer liquidate buildings', () => {
    const bot = startBot({ buyMode: -1, buyBulk: 100 });
    const cursor = building(0, 'Cursor', {
        amount: 150,
        buy(amount) {
            if (bot.game.buyMode === -1) this.sell(bot.game.buyBulk);
            else this.amount += amount;
        }
    });
    bot.game.ObjectsById = [cursor];
    bot.game.CalculateGains();
    bot.tick(1000);
    assert.equal(cursor.amount, 150);
    bot.game.buyMode = 1;
    bot.tick(1000);
    assert.equal(cursor.amount, 200);
});

test('click frenzy only sells during a combo with Godzamok equipped', () => {
    const bot = startBot({ buffs: { click: { name: 'Click frenzy' } }, cookies: 0, hasGod: () => false });
    const farm = building(0, 'Farm', { amount: 60 });
    bot.game.ObjectsById = [farm];
    bot.game.CalculateGains();
    bot.tick(1000);
    assert.equal(farm.amount, 60);
    bot.game.hasGod = name => name === 'ruin' ? 1 : false;
    bot.tick(1000);
    assert.equal(farm.amount, 10);
});

test('Pantheon auto-slotting uses the game drag/drop workflow and consumes one swap', () => {
    const ruin = { id: 2, slot: -1, name: 'Godzamok' };
    const mother = { id: 8, slot: -1, name: 'Mokalsium' };
    const pantheon = {
        gods: { ruin, mother }, slot: [-1, -1, -1], swaps: 2, dragging: false, slotHovered: -1,
        dragGod(god) { this.dragging = god; },
        hoverSlot(index) { this.slotHovered = index; },
        dropGod() {
            this.slot[this.slotHovered] = this.dragging.id;
            this.dragging.slot = this.slotHovered;
            this.dragging = false;
            this.swaps--;
        }
    };
    const bot = startBot();
    bot.game.Objects.Temple = { minigameLoaded: true, minigame: pantheon };
    bot.tick(1000);
    assert.deepEqual(pantheon.slot, [ruin.id, -1, -1]);
    assert.equal(pantheon.swaps, 1);
    bot.tick(1000);
    assert.deepEqual(pantheon.slot, [ruin.id, mother.id, -1]);
    assert.equal(pantheon.swaps, 0);
});

test('buyers can keep buying the same building after seven successful purchases', () => {
    const bot = startBot();
    const cursor = building(0, 'Cursor');
    bot.game.ObjectsById = [cursor];
    for (let tick = 0; tick < 9; tick++) assert.doesNotThrow(() => bot.tick(1000));
    assert.equal(cursor.amount, 450); // Speed loop buys up to 50 affordable items per tick
});

test('a failed building purchase temporarily yields to another candidate', () => {
    const bot = startBot();
    const failing = building(0, 'Cursor', { buy() {} });
    const fallback = building(1, 'Grandma', { price: 5 });
    bot.game.ObjectsById = [failing, fallback];
    bot.tick(1000);
    bot.advance(1000);
    bot.tick(1000);
    assert(fallback.amount >= 1);
    failing.buy = function(amount) { this.amount += amount; };
    bot.advance(6000);
    bot.tick(1000);
    assert(failing.amount >= 1);
});

test('hypothetical buys preserve achievements, record CpS, and the gain caches', () => {
    const bot = startBot({ cookies: 0 });
    const cursor = building(0, 'Cursor');
    const cache = { Cursor: 0 };
    const wins = [];
    let hookCalls = 0;
    Object.assign(bot.game, {
        ObjectsById: [cursor], cookiesPsByType: cache, recalculateGains: 1,
        Win: name => wins.push(name), runModHookOnValue: (_, value) => { hookCalls++; return value; },
        CalculateGains() {
            cursor.storedTotalCps = cursor.amount;
            this.cookiesPsByType.Cursor = cursor.amount;
            this.cookiesPsRaw = 10 + cursor.amount;
            this.cookiesPsRawHighest = Math.max(this.cookiesPsRawHighest, this.cookiesPsRaw);
            if (this.cookiesPsRaw >= 11) this.Win('milestone');
            this.runModHookOnValue('cps', this.cookiesPsRaw);
            this.recalculateGains = 0;
        }
    });
    bot.tick(1000);
    assert.deepEqual(wins, []);
    assert.equal(hookCalls, 0);
    assert.equal(bot.game.cookiesPsRawHighest, 10);
    assert.equal(bot.game.recalculateGains, 1);
    assert.equal(bot.game.cookiesPsByType, cache);
    assert.deepEqual(cache, { Cursor: 0 });
    assert.equal(cursor.amount, 0);
    assert.equal(cursor.storedTotalCps, 0);
});

test('a failed gain calculation restores the candidate and temporary calculation state', () => {
    const bot = startBot({ cookies: 0 });
    const cursor = building(0, 'Cursor');
    const win = () => {};
    Object.assign(bot.game, {
        ObjectsById: [cursor], Win: win,
        CalculateGains() { this.cookiesPsRaw = 42; throw new Error('calculation failed'); }
    });
    assert.doesNotThrow(() => bot.tick(1000));
    assert.equal(cursor.amount, 0);
    assert.equal(bot.game.cookiesPsRaw, 10);
    assert.equal(bot.game.Win, win);
});

test('Grimoire casts and refills using the current spell and lump APIs', () => {
    const fate = { costMin: 10, costPercent: 0.6 };
    const grimoire = {
        magicM: 30, magic: 30, spells: { 'hand of fate': fate }, casts: [],
        getSpellCost: () => 28,
        castSpell(spell) { this.casts.push(spell); this.magic -= this.getSpellCost(spell); return true; }
    };
    const bot = startBot({ buffs: { frenzy: { name: 'Frenzy' }, boost: { type: { name: 'building buff' } } }, lumps: 1 });
    bot.game.Objects['Wizard tower'] = { minigame: grimoire, minigameLoaded: true };
    bot.game.canRefillLump = () => true;
    bot.game.refillLump = (count, callback) => { bot.game.lumps -= count; callback(); };
    bot.tick(1000);
    assert.deepEqual(grimoire.casts, [fate, fate]);
    assert.equal(bot.game.lumps, 0);
});

test('Garden only plants unlocked tiles and respects soil requirements', () => {
    const plant = { id: 0, mature: 90, unlocked: true };
    const garden = {
        soil: 0, nextSoil: 0, soils: { fertilizer: { id: 1, req: 50 } },
        plot: [[[0, 0], [0, 0]]], plants: { whiskerbloom: plant }, plantsById: [plant],
        isTileUnlocked: x => x === 0,
        useTool(_, x, y) { this.plot[y][x] = [1, 0]; }
    };
    const bot = startBot();
    bot.game.Objects.Farm = { amount: 1, minigameLoaded: true, minigame: garden };
    bot.tick(1000);
    assert.deepEqual(garden.plot, [[[1, 0], [0, 0]]]);
    assert.equal(garden.soil, 0);
});

test('STOP cancels a single queued reincarnation', () => {
    let reincarnations = 0;
    const bot = startBot({ OnAscend: true, Reincarnate: () => { reincarnations++; } });
    bot.tick(1000);
    bot.tick(1000);
    assert.equal([...bot.timers.values()].filter(timer => !timer.repeat).length, 1);
    bot.stop();
    bot.tick(5000);
    assert.equal(bot.timers.size, 0);
    assert.equal(reincarnations, 0);
});

test('injecting twice leaves one 10ms click loop + 100ms shimmer loop and STOP disables both', () => {
    const bot = startBot();
    bot.inject();
    bot.tick(1000);
    bot.tick(50);
    assert.equal(bot.clicks(), 0);
    bot.tick(10);
    assert.equal(bot.clicks(), 1);
    const shimmerTimers = [...bot.timers.values()].filter(t => t.repeat && t.delay === 100);
    assert.equal(shimmerTimers.length, 1);
    bot.stop();
    bot.tick(10);
    assert.equal(bot.clicks(), 1);
    assert.equal(bot.timers.size, 0);
});

// --- V6.1.0 Audit Fix Tests (updated for v7.0.0) ---

test('Dragon resolves real aura IDs dynamically and unlocks Slot 1 at dragonLevels.length - 1 without duplicating Slot 0', () => {
    const dragonAuras = [
        { name: 'No aura' },
        { name: 'Breath of Milk' },
        { name: 'Dragon Cursor' },
        { name: 'Elder Battalion' },
        { name: 'Reaper of Fields' },
        { name: 'Earth Shatterer' },
        { name: 'Master of the Armory' },
        { name: 'Fierce Hoarder' },
        { name: 'Dragon God' },
        { name: 'Arcane Aura' },
        { name: 'Dragonflight' },
        { name: 'Ancestral Metamorphosis' },
        { name: 'Unholy Dominion' },
        { name: 'Epoch Manipulator' },
        { name: 'Mind Over Matter' },
        { name: 'Radiant Appetite' },
        { name: "Dragon's Fortune" },
        { name: "Dragon's Curve" },
        { name: 'Reality Bending' },
        { name: 'Dragon Orbs' },
        { name: 'Supreme Intellect' },
        { name: 'Dragon Guts' }
    ];
    const dragonLevels = Array.from({ length: 28 }, (_, i) => ({ name: `Lv${i}` }));
    const bot = startBot({ dragonLevel: 20, dragonAuras, dragonLevels });
    bot.tick(1000);
    assert.equal(bot.game.dragonAura, 15); // Radiant Appetite (unlocked at 15 + 4 = 19)
    assert.equal(bot.game.dragonAura2, 0); // Slot 2 locked until Lv27

    bot.game.dragonLevel = 27;
    bot.tick(1000);
    assert.equal(bot.game.dragonAura, 15); // Radiant Appetite
    assert.equal(bot.game.dragonAura2, 1); // Breath of Milk (not duplicate 15, not 0!)
    assert.notEqual(bot.game.dragonAura, bot.game.dragonAura2);
});

test('SeasonManager uses exact Cookie Clicker biscuit names and checks Season switcher', () => {
    const festive = upgrade(182, 'Festive biscuit', { basePrice: 100 });
    const lovesick = upgrade(183, 'Lovesick biscuit', { basePrice: 100 });
    const bot = startBot({
        cookies: 10000,
        prestige: 20000,
        season: '',
        Has: name => name === 'Season switcher',
        Upgrades: {
            'Festive biscuit': festive,
            'Lovesick biscuit': lovesick,
            'Bunny biscuit': upgrade(184, 'Bunny biscuit'),
            'Ghostly biscuit': upgrade(185, 'Ghostly biscuit'),
            "Fool's biscuit": upgrade(209, "Fool's biscuit")
        }
    });
    // Outside holiday windows with prestige > 10000 -> valentines -> Lovesick biscuit
    // (Unless current date happens to be a seasonal window, in which case either Festive/Lovesick/etc. is bought)
    bot.tick(1000);
    const boughtAny = Object.values(bot.game.Upgrades).some(u => u.bought === 1);
    assert.equal(boughtAny, true);
});

test('StockManager converts dollar prices with cookiesPsRawHighest and avoids simultaneous buy/sell', () => {
    const buys = [];
    const sells = [];
    const good = { id: 0, name: 'CRL', val: 3, stock: 0 };
    const market = {
        brokers: 0, maxBrokers: 0, officeLevel: 0,
        goodsById: [good],
        getGoodMaxStock: () => 100,
        buyGood: (id, amt) => { buys.push({ id, amt }); good.stock += amt; },
        sellGood: (id, amt) => { sells.push({ id, amt }); good.stock -= amt; }
    };
    const bot = startBot({
        cookies: 100_000,
        cookiesPsRaw: 1000,
        cookiesPsRawHighest: 1000
    });
    bot.game.Objects.Bank = { minigameLoaded: true, minigame: market };
    bot.tick(1000);
    // Cost per share = 3 * 1000 * 1.2 = 3600; budget = 25000 -> floor(25000 / 3600) = 6 shares
    assert.equal(buys.length, 1);
    assert.equal(buys[0].amt, 6);
    assert.equal(sells.length, 0);

    // Price stays 3 on next tick -> history shouldn't fill with duplicates, no sell
    bot.tick(1000);
    assert.equal(sells.length, 0);

    // Price spikes to 120 -> sells all stock, does not buy
    good.val = 120;
    bot.tick(1000);
    assert.equal(sells.length, 1);
    assert.equal(good.stock, 0);
});

test('GardenManager detects building buffs and harvests Bakeberry only when bank cap is met', () => {
    let harvested = 0;
    const bakeberry = { id: 8, key: 'bakeberry', name: 'Bakeberry', mature: 50, unlocked: true };
    const garden = {
        soil: 0, nextSoil: 0, soils: {},
        plot: [[[1, 60]]],
        plants: { bakeberry },
        plantsById: [bakeberry],
        harvest() { harvested++; this.plot[0][0] = [0, 0]; },
        useTool() {}
    };
    const bot = startBot({
        cookies: 1000, // Below 60000 * 10 = 600,000 bank cap
        cookiesPs: 10,
        buffs: { b: { name: 'High-five', type: { name: 'building buff' } } }
    });
    bot.game.Objects.Farm = { amount: 10, minigameLoaded: true, minigame: garden };
    bot.tick(1000);
    assert.equal(harvested, 0);

    // Meet Bakeberry 60,000x CpS bank cap -> harvests during building buff
    bot.game.cookies = 600_000;
    bot.tick(1000);
    assert.equal(harvested, 1);
});

test('LumpManager buys Sugar frenzy safely by name and does not crash when Sugar craving is missing', () => {
    const sugarFrenzy = upgrade(451, 'Sugar frenzy', { basePrice: 1 });
    const bot = startBot({
        lumps: 150,
        buffs: {
            f: { name: 'Frenzy' },
            c: { name: 'Click frenzy' },
            b: { name: 'Building', type: { name: 'building buff' } }
        },
        Upgrades: { 'Sugar frenzy': sugarFrenzy }
    });
    assert.doesNotThrow(() => bot.tick(1000));
    assert.equal(sugarFrenzy.bought, 0);

    bot.game.Upgrades['Sugar craving'] = { bought: 1 };
    bot.tick(1000);
    assert.equal(sugarFrenzy.bought, 1);
});

test('Optimizer skips toggles, Elder Covenant, and Chocolate egg, and prioritizes Golden Cookie upgrades', () => {
    const toggleUpg = upgrade(1, 'Golden switch [off]', { pool: 'toggle', basePrice: 1 });
    const covenant = upgrade(2, 'Elder Covenant', { pool: '', basePrice: 1 });
    const chocEgg = upgrade(3, 'Chocolate egg', { pool: '', basePrice: 1 });
    const luckyDay = upgrade(4, 'Lucky day', { pool: '', basePrice: 50 });
    const normalUpg = upgrade(5, 'Reinforced index finger', { pool: '', basePrice: 10 });

    const bot = startBot({
        cookies: 60,
        UpgradesInStore: [toggleUpg, covenant, chocEgg, normalUpg, luckyDay],
        UpgradesById: { 1: toggleUpg, 2: covenant, 3: chocEgg, 4: luckyDay, 5: normalUpg }
    });
    bot.tick(1000);
    assert.equal(toggleUpg.bought, 0);
    assert.equal(covenant.bought, 0);
    assert.equal(chocEgg.bought, 0);
    assert.equal(luckyDay.bought, 1);
    assert.equal(normalUpg.bought, 1);
});

test('Learning separates building and upgrade keys and ignores Frenzy multiplier inflation', () => {
    const bot = startBot({
        cookies: 100,
        globalCpsMult: 7, // 7x Frenzy active!
        CalculateGains() {
            this.cookiesPsRaw = 10 + this.ObjectsById.reduce((t, b) => t + b.amount, 0);
        }
    });
    const cursor = building(0, 'Cursor', {
        price: 10,
        storedCps: 1,
        buy(amount) {
            this.amount += amount;
            bot.game.CalculateGains();
        }
    });
    bot.game.ObjectsById = [cursor];
    bot.tick(1000);

    const savedWeights = JSON.parse(bot.storage.get('CookieBot_ACE_Weights') || '{}');
    assert.ok('building:0' in savedWeights);
    assert.ok(!('0' in savedWeights));
    // Raw expected gain is 1 and raw actual gain is 1 -> weight stays 1.0 (not 0.14x!)
    assert.equal(savedWeights['building:0'], 1);
});

test('RLEngine is opt-in by default, sanitizes NaN/negative values, and returns finite tta when enabled', async () => {
    const fakeTensor = (data) => ({
        data: async () => data,
        argMax: () => ({ data: async () => [1] }), // Building ID 0
        dispose() {}
    });
    const fakeModel = {
        compile() {},
        predict: () => fakeTensor([0, 1]),
        save: async () => {}
    };
    const fakeTf = {
        loadLayersModel: async () => fakeModel,
        tensor2d: arr => {
            assert.equal(arr[0].length, 60);
            assert.ok(arr[0].every(v => Number.isFinite(v)));
            return fakeTensor(arr[0]);
        },
        train: { adam: () => ({}) }
    };

    const bot = startBot({ cookies: -50, cookiesPs: NaN, lumps: NaN }, { tf: fakeTf });
    bot.game.ObjectsById = [building(0, 'Cursor', { price: 150 })];
    // Wait for async RLEngine.init()
    await new Promise(r => setTimeout(r, 20));

    const { RLEngine } = bot.context.botModules;
    assert.equal(RLEngine.enabled, false);
    assert.equal(await RLEngine.predict(), null);

    // Explicitly opt-in via toggle()
    RLEngine.toggle();
    assert.equal(RLEngine.enabled, true);
    const rec = await RLEngine.predict();
    assert.ok(rec);
    assert.equal(rec.name, 'Cursor');
    assert.ok(Number.isFinite(rec.tta));
});

test('UI toggles gate autoClick, autoBuy, minigames, and Pause/Resume works cleanly', () => {
    const bot = startBot({ cookies: 100 });
    const cursor = building(0, 'Cursor', { price: 10 });
    bot.game.ObjectsById = [cursor];

    // Disable autoClick
    bot.clickNode('bot-toggle-click');
    bot.tick(10);
    assert.equal(bot.clicks(), 0);

    // Disable autoBuy
    bot.clickNode('bot-toggle-buy');
    bot.tick(1000);
    assert.equal(cursor.amount, 0);

    // Re-enable autoBuy and autoClick
    bot.clickNode('bot-toggle-buy');
    bot.clickNode('bot-toggle-click');
    bot.tick(10);
    bot.tick(1000);
    assert.equal(bot.clicks(), 1);
    assert(cursor.amount >= 1);

    // Pause and Resume via stop button
    bot.stop();
    assert.equal(bot.timers.size, 0);
    bot.stop(); // Clicking again acts as Resume
    assert(bot.timers.size >= 3);
});


// --- V7.0.0 Speedrun Edition Tests ---

test('10ms click loop clicks big cookie while 100ms shimmer loop pops shimmers and clicks fortune news ticker', () => {
    let popped = 0;
    let fortuneClicks = 0;
    const shimmer = { type: 'golden', pop() { popped++; } };
    const bot = startBot({
        shimmers: [shimmer],
        TickerEffect: { type: 'fortune' },
        tickerL: { click() { fortuneClicks++; } }
    });
    bot.tick(10);
    assert.equal(bot.clicks(), 1);
    assert.equal(popped, 0);
    assert.equal(fortuneClicks, 0);

    bot.tick(100);
    assert.equal(popped, 1);
    assert.equal(fortuneClicks, 1);

    // Non-fortune ticker should not be clicked by shimmer loop
    bot.game.TickerEffect = { type: 'none' };
    bot.tick(10);
    bot.tick(100);
    assert.equal(bot.clicks(), 2);
    assert.equal(fortuneClicks, 1);
});

test('AchievementBooster unlocks Tabloid addiction, Tiny cookie, Here you go, and Just wrong', () => {
    const earned = new Set();
    let tickerClicks = 0;
    let tinyClicks = 0;
    let hereYouGoClicks = 0;
    const grandma = building(1, 'Grandma', { amount: 2 });

    const bot = startBot({
        cookies: 0,
        Objects: { Farm: { minigameLoaded: false }, Grandma: grandma },
        ObjectsById: [building(0, 'Cursor'), grandma],
        HasAchiev: name => earned.has(name),
        tickerL: {
            click() {
                tickerClicks++;
                if (tickerClicks >= 50) earned.add('Tabloid addiction');
            }
        },
        ClickTinyCookie() {
            tinyClicks++;
            earned.add('Tiny cookie');
        },
        Achievements: {
            'Here you go': {
                clickFunction() {
                    hereYouGoClicks++;
                    earned.add('Here you go');
                }
            }
        }
    });

    for (let i = 0; i < 12; i++) bot.tick(1000);
    assert.equal(earned.has('Tabloid addiction'), true);
    assert.equal(tickerClicks, 50);
    assert.equal(tinyClicks, 1);
    assert.equal(hereYouGoClicks, 1);
    assert.equal(grandma.amount, 1); // Sold 1 Grandma for 'Just wrong'
});

test('AscensionManager targets 440 HC on 1st ascension (365 HC after 4h) and defers during active click bursts', () => {
    let ascends = 0;
    let pending = 439;
    const bot = startBot({
        prestige: 0,
        cookiesReset: 0,
        cookiesEarned: 100,
        startDate: 10_000,
        HowMuchPrestige: total => total > 0 ? pending : 0,
        Ascend: () => { ascends++; }
    });

    // 439 HC < 440 target -> does not ascend
    bot.tick(1000);
    assert.equal(ascends, 0);

    // 440 HC during active Click frenzy -> defers ascension
    pending = 440;
    bot.game.buffs = { cf: { name: 'Click frenzy' } };
    bot.tick(1000);
    assert.equal(ascends, 0);

    // Buff ends -> ascends at 440 HC
    bot.game.buffs = {};
    bot.tick(1000);
    assert.equal(ascends, 1);

    // Slow-run 4h safety floor: 365 HC triggers after >4h elapsed
    let slowAscends = 0;
    const slowBot = startBot({
        prestige: 0,
        cookiesReset: 0,
        cookiesEarned: 100,
        startDate: 10_000,
        HowMuchPrestige: total => total > 0 ? 365 : 0,
        Ascend: () => { slowAscends++; }
    });
    slowBot.tick(1000);
    assert.equal(slowAscends, 0);
    slowBot.advance(4 * 3600 * 1000 + 1000);
    slowBot.tick(1000);
    assert.equal(slowAscends, 1);
});

test('AscensionManager pre-ascension cash-out runs CollectWrinklers + UpdateWrinklers, Earth Shatterer, building sell, and Chocolate egg before Ascend(1)', () => {
    const events = [];
    const cursor = building(0, 'Cursor', {
        amount: 100,
        sell(amt) {
            this.amount -= amt;
            events.push(`sell:${this.name}:${amt}:aura=${bot.game.dragonAura}`);
            bot.game.cookies += 500;
        },
        sacrifice(amt) {
            this.amount -= amt;
            events.push(`sacrifice:${this.name}:${amt}`);
        }
    });
    const chocEgg = upgrade(227, 'Chocolate egg', {
        basePrice: 10,
        buy() {
            this.bought = 1;
            events.push('buy:Chocolate egg');
            return true;
        }
    });
    const bot = startBot({
        prestige: 0,
        cookies: 100,
        cookiesReset: 0,
        cookiesEarned: 1000,
        dragonLevel: 15, // Earth Shatterer (id 5) unlocks at 5 + 4 = 9
        dragonAura: 1,
        dragonAura2: 0,
        ObjectsById: [cursor],
        Upgrades: { 'Chocolate egg': chocEgg },
        HowMuchPrestige: total => total > 0 ? 440 : 0,
        CollectWrinklers() { events.push('CollectWrinklers'); },
        UpdateWrinklers() { events.push('UpdateWrinklers'); },
        Ascend(bypass) { this.AscendTimer = 1; events.push(`Ascend:${bypass}`); }
    });

    bot.tick(1000);

    assert.equal(events.indexOf('CollectWrinklers'), 0);
    assert.equal(events.indexOf('UpdateWrinklers'), 1);
    assert.equal(bot.game.dragonAura, 5); // Swapped to Earth Shatterer
    assert.ok(events.some(e => e.startsWith('sell:Cursor:') && e.includes('aura=5')));
    assert.equal(cursor.amount, 0);
    assert.equal(chocEgg.bought, 1);
    assert.ok(events.indexOf('UpdateWrinklers') < events.indexOf('buy:Chocolate egg'));
    assert.ok(events.indexOf('buy:Chocolate egg') < events.indexOf('Ascend:1'));
});

test('AscensionManager on-ascend buys Heavenly Upgrades respecting parents, showIf, canBePurchased, and closes blocking Prompt on Permanent Upgrade Slots', () => {
    let buildTreeCalls = 0;
    let closePromptCalls = 0;

    const makeHeavenly = (id, name, price, extra = {}) => ({
        id,
        name,
        pool: 'prestige',
        basePrice: price,
        bought: 0,
        unlocked: 1,
        canBePurchased: true,
        parents: [],
        getPrice() { return this.basePrice; },
        buy() {
            if (bot.game.heavenlyChips < this.basePrice) return false;
            bot.game.heavenlyChips -= this.basePrice;
            this.bought = 1;
            if (extra.opensPrompt) bot.game.promptOn = 1;
            return true;
        },
        ...extra
    });

    const legacy = makeHeavenly(1, 'Legacy', 1);
    const heavenlyCookies = makeHeavenly(2, 'Heavenly cookies', 3, { parents: [legacy] });
    const permSlot1 = makeHeavenly(3, 'Permanent upgrade slot I', 100, { parents: [legacy], opensPrompt: true });
    const blockedParent = makeHeavenly(4, 'Blocked child', 5, { parents: [{ bought: 0 }] });
    const luckyDigit = makeHeavenly(5, 'Lucky digit', 10, {
        parents: [legacy],
        showIf: () => String(bot.game.prestige).includes('7')
    });
    const cannotPurchase = makeHeavenly(6, 'Locked prestige', 2, { parents: [legacy], canBePurchased: false });

    const upgrades = {
        'Legacy': legacy,
        'Heavenly cookies': heavenlyCookies,
        'Permanent upgrade slot I': permSlot1,
        'Blocked child': blockedParent,
        'Lucky digit': luckyDigit,
        'Locked prestige': cannotPurchase
    };

    const bot = startBot({
        OnAscend: true,
        ReincarnateTimer: 0,
        prestige: 440, // Does NOT contain digit '7'
        heavenlyChips: 120,
        promptOn: 0,
        Upgrades: upgrades,
        UpgradesById: Object.values(upgrades),
        Has: name => !!upgrades[name]?.bought,
        BuildAscendTree() { buildTreeCalls++; },
        ClosePrompt() { this.promptOn = 0; closePromptCalls++; },
        Reincarnate() {}
    });

    bot.tick(1000);
    assert.ok(buildTreeCalls >= 1);
    assert.equal(legacy.bought, 1);
    assert.equal(heavenlyCookies.bought, 1);
    assert.equal(permSlot1.bought, 1);
    assert.equal(bot.game.promptOn, 0);
    assert.ok(closePromptCalls >= 1);
    assert.equal(blockedParent.bought, 0);
    assert.equal(luckyDigit.bought, 0); // showIf false
    assert.equal(cannotPurchase.bought, 0); // canBePurchased false
});

test('AscensionManager assigns Game.permanentUpgrades[0..4] programmatically with no duplicates and never Chocolate egg', () => {
    const kittenHigh = upgrade(10, 'Kitten executives', { basePrice: 1e15, bought: 1, kitten: 1, pool: '' });
    const kittenLow = upgrade(11, 'Kitten helpers', { basePrice: 1e6, bought: 1, kitten: 1, pool: '' });
    const fingers = upgrade(12, 'Octillion fingers', { basePrice: 1e14, bought: 1, pool: '' });
    const omelette = upgrade(13, 'Omelette', { basePrice: 1e5, bought: 1, pool: '' });
    const buildingTier = upgrade(14, 'Prisms tier XV', { basePrice: 1e16, bought: 1, buildingTie: 'Prism', tier: 15, pool: '' });
    const biscuit = upgrade(15, 'Fortune #103', { basePrice: 1e13, bought: 1, pool: 'cookie' });
    const chocEgg = upgrade(16, 'Chocolate egg', { basePrice: 1e30, bought: 1, pool: '' });
    const noPermUpg = upgrade(17, 'No perm upgrade', { basePrice: 1e31, bought: 1, noPerm: 1, pool: '' });

    const allPermSlots = [
        'Permanent upgrade slot I',
        'Permanent upgrade slot II',
        'Permanent upgrade slot III',
        'Permanent upgrade slot IV',
        'Permanent upgrade slot V'
    ];
    const upgrades = {
        'Kitten executives': kittenHigh,
        'Kitten helpers': kittenLow,
        'Octillion fingers': fingers,
        'Omelette': omelette,
        'Prisms tier XV': buildingTier,
        'Fortune #103': biscuit,
        'Chocolate egg': chocEgg,
        'No perm upgrade': noPermUpg
    };

    const bot = startBot({
        OnAscend: true,
        ReincarnateTimer: 0,
        permanentUpgrades: [-1, -1, -1, -1, -1],
        Upgrades: upgrades,
        UpgradesById: Object.values(upgrades),
        Has: name => allPermSlots.includes(name),
        BuildAscendTree() {},
        Reincarnate() {}
    });

    bot.tick(1000);
    const assigned = bot.game.permanentUpgrades;
    assert.equal(assigned[0], kittenHigh.id);
    assert.equal(assigned[1], fingers.id);
    assert.equal(assigned[2], omelette.id);
    assert.equal(assigned[3], buildingTier.id);
    assert.equal(assigned[4], biscuit.id);
    // No duplicates, never Chocolate egg, never noPerm
    assert.equal(new Set(assigned).size, 5);
    assert.ok(!assigned.includes(chocEgg.id));
    assert.ok(!assigned.includes(noPermUpg.id));
});

test('Intelligence performs dynamic no-lump FtHoF Wizard Tower sell-down dual-cast and rebuys towers after combo', () => {
    const fate = { costMin: 10, costPercent: 0.6 };
    const wizard = building(7, 'Wizard tower', {
        amount: 321,
        level: 1,
        price: 100,
        getPrice() { return 100; },
        getSumPrice(n) { return n * 100; },
        buy(n) {
            bot.game.cookies -= n * 100;
            this.amount += n;
        },
        sell(n) { this.amount -= n; }
    });
    const grimoire = {
        magicM: 82,
        magic: 82,
        spells: { 'hand of fate': fate },
        casts: [],
        computeMagicM() {
            const t = Math.max(wizard.amount, 1);
            const l = Math.max(wizard.level, 1);
            this.magicM = Math.floor(4 + Math.pow(t, 0.6) + Math.log((t + (l - 1) * 10) / 15 + 1) * 15);
            this.magic = Math.min(this.magicM, this.magic);
        },
        getSpellCost(spell) {
            return Math.floor((spell.costMin || 0) + this.magicM * (spell.costPercent || 0));
        },
        castSpell(spell) {
            const cost = this.getSpellCost(spell);
            if (this.magic < cost) return false;
            this.magic -= cost;
            this.casts.push({ towers: wizard.amount, magicM: this.magicM, cost });
            return true;
        }
    };

    const bot = startBot({
        cookies: 100_000,
        lumps: 0,
        buffs: { f: { name: 'Frenzy' } },
        Objects: { Farm: { minigameLoaded: false }, 'Wizard tower': Object.assign(wizard, { minigameLoaded: true, minigame: grimoire }) },
        ObjectsById: [
            building(0, 'Cursor'), building(1, 'Grandma'), building(2, 'Farm'), building(3, 'Mine'),
            building(4, 'Factory'), building(5, 'Bank'), building(6, 'Temple'), wizard
        ]
    });
    // Disable autoBuy so only Intelligence buys Wizard Towers back
    bot.clickNode('bot-toggle-buy');

    bot.tick(1000);
    assert.equal(grimoire.casts.length, 2);
    assert.equal(grimoire.casts[0].towers, 321);
    assert.ok(wizard.amount >= 21 && wizard.amount < 321);
    assert.equal(bot.game.lumps, 0);

    // Advance past 5s window with no click buff -> rebuys all sold Wizard Towers
    bot.game.buffs = {};
    bot.advance(6000);
    bot.tick(1000);
    assert.equal(wizard.amount, 321);
});

test('Intelligence refuses uncastable dual-cast targets (computeMagicM clamp guard) and blocks FtHoF when GCs are on screen', () => {
    const fate = { costMin: 10, costPercent: 0.6 };
    const wizard = building(7, 'Wizard tower', {
        amount: 150,
        level: 1,
        sell(n) { this.amount -= n; }
    });
    const grimoire = {
        magicM: 60,
        magic: 60,
        spells: { 'hand of fate': fate },
        casts: [],
        computeMagicM() {
            const t = Math.max(wizard.amount, 1);
            this.magicM = Math.floor(4 + Math.pow(t, 0.6) + Math.log(t / 15 + 1) * 15);
            this.magic = Math.min(this.magicM, this.magic);
        },
        getSpellCost() { return Math.floor(10 + 0.6 * this.magicM); },
        castSpell(spell) {
            const c = this.getSpellCost(spell);
            if (this.magic < c) return false;
            this.magic -= c;
            this.casts.push(spell);
            return true;
        }
    };

    const bot = startBot({
        cookies: 0,
        lumps: 0,
        buffs: { f: { name: 'Frenzy' } },
        shimmers: [{ type: 'golden', pop() {} }], // GC on screen -> +15% backfire risk
        Objects: { Farm: { minigameLoaded: false }, 'Wizard tower': Object.assign(wizard, { minigameLoaded: true, minigame: grimoire }) },
        ObjectsById: [
            building(0, 'Cursor'), building(1, 'Grandma'), building(2, 'Farm'), building(3, 'Mine'),
            building(4, 'Factory'), building(5, 'Bank'), building(6, 'Temple'), wizard
        ]
    });

    // Backfire guard: refuses to cast while GC is on screen
    bot.tick(1000);
    assert.equal(grimoire.casts.length, 0);
    assert.equal(wizard.amount, 150);

    // Clear GC -> casts once, and MUST NOT sell 150 towers down to 1 (m2=5 < c2=13)
    bot.game.shimmers = [];
    bot.tick(1000);
    assert.equal(grimoire.casts.length, 1);
    assert.equal(wizard.amount, 150);
});

test('Intelligence lump refill protects 100-lump Sugar Baking cap and suppresses askLumps prompts', () => {
    const fate = { costMin: 10, costPercent: 0.6 };
    let askLumpsDuringRefill = null;
    const grimoire = {
        magicM: 30,
        magic: 30,
        spells: { 'hand of fate': fate },
        casts: [],
        getSpellCost: () => 28,
        castSpell(spell) {
            if (this.magic < 28) return false;
            this.magic -= 28;
            this.casts.push(spell);
            return true;
        }
    };
    const bot = startBot({
        lumps: 100,
        prefs: { askLumps: 1 },
        Has: name => name === 'Sugar baking',
        buffs: { f: { name: 'Frenzy' }, b: { type: { name: 'building buff' } } },
        canRefillLump: () => true,
        refillLump(count, cb) {
            askLumpsDuringRefill = bot.game.prefs.askLumps;
            bot.game.lumps -= count;
            cb();
        }
    });
    bot.game.Objects['Wizard tower'] = { id: 7, amount: 1, level: 1, minigameLoaded: true, minigame: grimoire };

    // At exactly 100 lumps with Sugar baking -> must NOT spend lump
    bot.tick(1000);
    assert.equal(grimoire.casts.length, 1);
    assert.equal(bot.game.lumps, 100);

    // At 101 lumps -> refills safely with askLumps suppressed and restored
    bot.game.lumps = 101;
    grimoire.magic = 30;
    bot.tick(1000);
    assert.equal(grimoire.casts.length, 3);
    assert.equal(bot.game.lumps, 100);
    assert.equal(askLumpsDuringRefill, 0);
    assert.equal(bot.game.prefs.askLumps, 1);
});

test('GodzamokManager executes single-pass sell protecting Wizard Tower, active BS target, Elder Battalion Grandma, and rebuys after Devastation ends', () => {
    const cursor = building(0, 'Cursor', { amount: 100, storedTotalCps: 50, price: 1, getPrice: () => 1, getSumPrice: n => n });
    const grandma = building(1, 'Grandma', { amount: 100, storedTotalCps: 0, price: 1, getPrice: () => 1, getSumPrice: n => n });
    const farm = building(2, 'Farm', { amount: 100, storedTotalCps: 0, price: 1, getPrice: () => 1, getSumPrice: n => n });
    const mine = building(3, 'Mine', { amount: 100, storedTotalCps: 0, price: 1, getPrice: () => 1, getSumPrice: n => n });
    const wizard = building(7, 'Wizard tower', { amount: 100, storedTotalCps: 0, price: 1, getPrice: () => 1, getSumPrice: n => n });

    const objects = [cursor, grandma, farm, mine, building(4, 'Factory'), building(5, 'Bank'), building(6, 'Temple'), wizard];
    const bot = startBot({
        cookies: 10_000,
        cookiesPs: 100,
        globalCpsMult: 1,
        dragonAura: 3, // Elder Battalion protects Grandma
        hasGod: name => name === 'ruin' ? 1 : false,
        buffs: {
            cf: { name: 'Click frenzy' },
            bs: { name: 'Frenzy of Mines', desc: 'Your Mines are boosted', type: { name: 'building buff' }, arg1: 3 }
        },
        ObjectsById: objects
    });
    bot.clickNode('bot-toggle-buy'); // Isolate Godzamok rebuy from Optimizer

    // Tick 1: Single-pass sell
    bot.tick(1000);
    assert.equal(cursor.amount, 100);  // High CpS contribution (50%) protected
    assert.equal(grandma.amount, 100); // Elder Battalion protected
    assert.equal(mine.amount, 100);    // Active Building Special target (arg1=3) protected
    assert.equal(wizard.amount, 100);  // Wizard tower always protected
    assert.equal(farm.amount, 10);     // Sold 90 Farms!

    // Tick 2 while still in Click frenzy: single-pass guard does not re-sell even if Farms increase
    farm.amount = 30;
    bot.tick(1000);
    assert.equal(farm.amount, 30);

    // Click frenzy ends, Devastation still active -> must NOT rebuy yet
    farm.amount = 10;
    bot.game.buffs = { dev: { name: 'Devastation' } };
    bot.tick(1000);
    assert.equal(farm.amount, 10);

    // Devastation ends -> automatically rebuys all 90 sold Farms
    bot.game.buffs = {};
    bot.tick(1000);
    assert.equal(farm.amount, 100);
});

test('ComboManager toggles Golden Switch ON during combo and OFF once short-term combo buffs expire (never stalled by multi-hour Loans or Sugar Frenzy)', () => {
    const gsOff = upgrade(331, 'Golden switch [off]', {
        basePrice: 36_000,
        unlocked: 1,
        bought: 0,
        buy() {
            this.bought = 1;
            gsOn.unlocked = 1;
            gsOn.bought = 0;
            return true;
        }
    });
    const gsOn = upgrade(332, 'Golden switch [on]', {
        basePrice: 36_000,
        unlocked: 0,
        bought: 0,
        buy() {
            this.bought = 0;
            this.unlocked = 0;
            gsOff.bought = 0;
            gsOff.unlocked = 1;
            return true;
        }
    });

    const bot = startBot({
        cookies: 100_000,
        cookiesPs: 10, // 1h CpS = 36,000
        buffs: { f: { name: 'Frenzy' }, cf: { name: 'Click frenzy' } },
        Upgrades: { 'Golden switch [off]': gsOff, 'Golden switch [on]': gsOn },
        Has: name => name === 'Golden switch [off]' && gsOff.bought === 1
    });

    // Production combo active -> switches Golden Switch ON
    bot.tick(1000);
    assert.equal(gsOff.bought, 1);

    // Click frenzy expires, Frenzy (short CpS buff) STILL active -> keeps Golden Switch ON
    bot.game.buffs = { f: { name: 'Frenzy' } };
    bot.tick(1000);
    assert.equal(gsOff.bought, 1);

    // Multi-hour Loan 3 (+20% for 48h) alone -> MUST turn Golden Switch OFF so natural GCs & combos resume!
    bot.game.buffs = { l: { name: 'Loan 3', multCpS: 1.2 } };
    bot.tick(1000);
    assert.equal(gsOff.bought, 0);

    // Re-activate during another combo, then verify Loan 1 and Sugar frenzy also allow Golden Switch OFF
    bot.game.buffs = { f: { name: 'Frenzy' }, cf: { name: 'Click frenzy' } };
    bot.tick(1000);
    assert.equal(gsOff.bought, 1);

    bot.game.buffs = { l1: { name: 'Loan 1', multCpS: 1.5 }, sf: { name: 'Sugar frenzy', multCpS: 3 } };
    bot.tick(1000);
    assert.equal(gsOff.bought, 0);
});

test('ComboManager gates Bank Loans strictly by officeLevel and activates Sugar Frenzy safely during mega-combos', () => {
    const loansTaken = [];
    let sugarFrenzyBypassArg = 'not-called';
    let askLumpsDuringSF = null;
    const sugarFrenzy = upgrade(451, 'Sugar frenzy', {
        basePrice: 1,
        buy(bypass) {
            sugarFrenzyBypassArg = bypass;
            askLumpsDuringSF = bot.game.prefs.askLumps;
            this.bought = 1;
            return true;
        }
    });
    const market = {
        officeLevel: 1,
        goodsById: [],
        takeLoan(num) {
            loansTaken.push(num);
            bot.game.buffs[`loan${num}`] = { name: `Loan ${num}`, multCpS: 1.5 };
        }
    };

    const bot = startBot({
        lumps: 105,
        prefs: { askLumps: 1 },
        buffs: {
            f: { name: 'Frenzy' },
            b: { name: 'High-five', type: { name: 'building buff' } },
            cf: { name: 'Click frenzy' }
        },
        Upgrades: {
            'Sugar craving': { bought: 1 },
            'Sugar frenzy': sugarFrenzy
        }
    });
    bot.game.Objects.Bank = { minigameLoaded: true, minigame: market };

    // officeLevel 1 -> NO loans allowed, Sugar Frenzy fires without bypass=1 and with askLumps=0
    bot.tick(1000);
    assert.deepEqual(loansTaken, []);
    assert.equal(sugarFrenzy.bought, 1);
    assert.equal(sugarFrenzyBypassArg, undefined);
    assert.equal(askLumpsDuringSF, 0);
    assert.equal(bot.game.prefs.askLumps, 1);

    // officeLevel 2 -> Loan 1 only
    market.officeLevel = 2;
    bot.tick(1000);
    assert.deepEqual(loansTaken, [1]);

    // officeLevel 4 -> adds Loan 2 (does not re-take Loan 1)
    market.officeLevel = 4;
    bot.tick(1000);
    assert.deepEqual(loansTaken, [1, 2]);

    // officeLevel 5 -> adds Loan 3
    market.officeLevel = 5;
    bot.tick(1000);
    assert.deepEqual(loansTaken, [1, 2, 3]);
});

test('GrandmaManager buys One mind with buy(1), unlocks Sacrificial rolling pins via Covenant+Revoke, and maintains Elder Pledge', () => {
    const calls = [];
    const oneMind = upgrade(69, 'One mind', {
        basePrice: 100,
        buy(bypass) {
            calls.push({ name: this.name, bypass });
            if (bypass !== 1) return false;
            this.bought = 1;
            return true;
        }
    });
    const covenant = upgrade(84, 'Elder Covenant', {
        basePrice: 100,
        buy(bypass) {
            calls.push({ name: this.name, bypass });
            if (bypass !== 1) return false;
            this.bought = 1;
            revoke.unlocked = 1;
            revoke.bought = 0;
            return true;
        }
    });
    const revoke = upgrade(85, 'Revoke Elder Covenant', {
        basePrice: 100,
        unlocked: 0,
        buy(bypass) {
            calls.push({ name: this.name, bypass });
            if (bypass !== 1) return false;
            this.bought = 1;
            covenant.bought = 0;
            return true;
        }
    });
    const pledge = upgrade(74, 'Elder Pledge', {
        basePrice: 100,
        unlocked: 1,
        buy() {
            calls.push({ name: this.name });
            this.bought = 1;
            bot.game.pledgeT = 1800;
            return true;
        }
    });

    const owned = new Set();
    const bot = startBot({
        cookies: 10_000,
        pledgeT: 0,
        halloweenDrops: ['Skull cookies'], // Missing at first
        Has: name => owned.has(name),
        Upgrades: {
            'One mind': oneMind,
            'Elder Covenant': covenant,
            'Revoke Elder Covenant': revoke,
            'Elder Pledge': pledge
        }
    });

    // 1. Buys One mind with bypass=1
    bot.tick(1000);
    assert.equal(oneMind.bought, 1);
    assert.deepEqual(calls[0], { name: 'One mind', bypass: 1 });

    // 2. Elder Pact owned, but Halloween drop still missing -> does NOT covenant/pledge yet
    owned.add('Elder Pact');
    bot.tick(1000);
    assert.equal(covenant.bought, 0);
    assert.equal(pledge.bought, 0);

    // 3. Halloween drop complete -> buys Elder Covenant + immediately revokes it
    owned.add('Skull cookies');
    bot.tick(1000);
    assert.equal(calls.some(c => c.name === 'Elder Covenant' && c.bypass === 1), true);
    assert.equal(calls.some(c => c.name === 'Revoke Elder Covenant' && c.bypass === 1), true);
    assert.equal(covenant.bought, 0);

    // 4. Next tick -> buys Elder Pledge continuously when pledgeT <= 0
    bot.tick(1000);
    assert.equal(pledge.bought, 1);
    assert.equal(bot.game.pledgeT, 1800);
});

test('SeasonManager follows drop-driven rotation: christmas -> valentines -> easter -> halloween -> fools with Startrade', () => {
    const owned = new Set(['Season switcher', 'A festive hat']);
    const switched = [];
    const makeBiscuit = (id, name, season) => upgrade(id, name, {
        basePrice: 10,
        buy() {
            bot.game.season = season;
            switched.push(season);
            return true;
        }
    });
    const chocEgg = upgrade(227, 'Chocolate egg', { unlocked: 0, bought: 0 });

    const bot = startBot({
        cookies: 10_000,
        season: '',
        santaLevel: 10,
        santaDrops: ['Santa drop 1'],
        reindeerDrops: ['Reindeer drop 1'],
        heartDrops: ['Heart drop 1'],
        easterEggs: ['Omelette', 'Chocolate egg'],
        halloweenDrops: ['Spooky drop 1'],
        Has: name => owned.has(name),
        UpgradeSanta() { this.santaLevel = 14; },
        Upgrades: {
            'Festive biscuit': makeBiscuit(182, 'Festive biscuit', 'christmas'),
            'Lovesick biscuit': makeBiscuit(183, 'Lovesick biscuit', 'valentines'),
            'Bunny biscuit': makeBiscuit(184, 'Bunny biscuit', 'easter'),
            'Ghostly biscuit': makeBiscuit(185, 'Ghostly biscuit', 'halloween'),
            "Fool's biscuit": makeBiscuit(209, "Fool's biscuit", 'fools'),
            'Chocolate egg': chocEgg
        }
    });

    // 1. Missing Christmas drops -> christmas
    bot.tick(1000);
    assert.equal(bot.game.season, 'christmas');

    // 2. Christmas done -> valentines
    owned.add('Santa drop 1');
    owned.add('Reindeer drop 1');
    bot.tick(1000);
    assert.equal(bot.game.season, 'valentines');

    // 3. Valentines done -> easter
    owned.add('Heart drop 1');
    bot.tick(1000);
    assert.equal(bot.game.season, 'easter');

    // 4. Easter done (Chocolate egg unlocked counts as done even when unbought!) -> halloween
    owned.add('Omelette');
    chocEgg.unlocked = 1;
    bot.tick(1000);
    assert.equal(bot.game.season, 'halloween');

    // 5. Halloween done + Startrade -> fools (Business Day)
    owned.add('Spooky drop 1');
    owned.add('Startrade');
    bot.tick(1000);
    assert.equal(bot.game.season, 'fools');
    assert.deepEqual(switched, ['christmas', 'valentines', 'easter', 'halloween', 'fools']);
});

test('SeasonManager counts active wrinklers (phase > 0) across all 14 slots and never pops shiny wrinklers', () => {
    // 14 slots: slots 0..7 empty (phase=0), slots 8..13 active; slot 8 is shiny (type=1)
    const wrinklers = Array.from({ length: 14 }, (_, i) => ({
        id: i,
        phase: 0,
        close: 0,
        type: 0,
        hp: 3
    }));

    const bot = startBot({
        season: 'halloween',
        halloweenDrops: ['Skull cookies'],
        wrinklers
    });

    // 0 active wrinklers out of 14 slots -> must NOT pop anything
    bot.tick(1000);
    assert.ok(wrinklers.every(w => w.hp === 3));

    // Activate 6 wrinklers in slots 8..13, with slot 8 shiny (type === 1)
    for (let i = 8; i <= 13; i++) {
        wrinklers[i].phase = 2;
        wrinklers[i].close = 1;
    }
    wrinklers[8].type = 1; // Shiny!

    bot.tick(1000);
    assert.equal(wrinklers[8].hp, 3); // Shiny NEVER popped!
    const poppedNormal = wrinklers.slice(9).filter(w => w.hp === 0).length;
    assert.equal(poppedNormal, 3); // Popped 3 normal wrinklers from slots > 2
});

test('GardenManager never harvests mature passive plants, enforces Queenbeet/Duketater bank caps + decay guard, and switches Fertilizer vs Clay', () => {
    const harvests = [];
    const soilClicks = [];
    const whiskerbloom = { id: 14, key: 'whiskerbloom', name: 'Whiskerbloom', mature: 60, unlocked: true };
    const goldenClover = { id: 5, key: 'goldenClover', name: 'Golden clover', mature: 50, unlocked: true };
    const queenbeet = { id: 20, key: 'queenbeet', name: 'Queenbeet', mature: 80, unlocked: true };
    const duketater = { id: 22, key: 'duketater', name: 'Duketater', mature: 95, unlocked: true };

    const plantsById = [];
    plantsById[14] = whiskerbloom;
    plantsById[5] = goldenClover;
    plantsById[20] = queenbeet;
    plantsById[22] = duketater;

    const garden = {
        soil: 0,
        nextSoil: 0,
        freeze: 0,
        soils: {
            fertilizer: { id: 1, req: 50 },
            clay: { id: 2, req: 100 }
        },
        // tile[0] = plantId + 1
        plot: [[
            [15, 70], // mature Whiskerbloom
            [6, 60],  // mature Golden Clover
            [21, 85], // mature Queenbeet (below cap initially)
            [23, 98]  // Duketater about to decay (age >= 98)
        ]],
        plants: { whiskerbloom, goldenClover, queenbeet, duketater },
        plantsById,
        harvest(x, y) { harvests.push({ x, y }); this.plot[y][x] = [0, 0]; },
        useTool() {}
    };

    const bot = startBot({
        cookies: 100_000, // Below 90,000 * 10 = 900,000 Queenbeet cap
        cookiesPs: 10,
        buffs: { f: { name: 'Frenzy' } }
    });
    bot.game.Objects.Farm = { amount: 150, minigameLoaded: true, minigame: garden };
    bot.nodes.set('gardenSoil-1', { click() { soilClicks.push('fertilizer'); garden.soil = 1; } });
    bot.nodes.set('gardenSoil-2', { click() { soilClicks.push('clay'); garden.soil = 2; } });

    // Tick 1: Passive Whiskerbloom & Golden Clover untouched; Queenbeet held (< bank cap); Duketater harvested (age >= 98); switches to Clay (2 mature passive, 0 growing)
    bot.tick(1000);
    assert.deepEqual(harvests, [{ x: 3, y: 0 }]);
    assert.deepEqual(garden.plot[0][0], [15, 70]);
    assert.deepEqual(garden.plot[0][1], [6, 60]);
    assert.deepEqual(garden.plot[0][2], [21, 85]);
    assert.deepEqual(soilClicks, ['clay']);

    // Tick 2: Meet Queenbeet 90,000x CpS bank cap -> harvests Queenbeet; add a growing plant -> switches to Fertilizer
    bot.game.cookies = 900_000;
    garden.plot[0][3] = [15, 10]; // growing Whiskerbloom
    bot.tick(1000);
    assert.equal(harvests.length, 2);
    assert.deepEqual(harvests[1], { x: 2, y: 0 });
    assert.deepEqual(soilClicks, ['clay', 'fertilizer']);
});

test('StockManager uses getMaxBrokers, #bankBrokersBuy, getRestingVal, good.active, good.mode, and office Cursor surplus', () => {
    const buys = [];
    const sells = [];
    let brokerClicks = 0;
    let officeClicks = 0;

    const inactiveGood = { id: 0, name: 'CRL', val: 2, stock: 0, active: false, mode: 1, d: 1 };
    const fallingGood = { id: 1, name: 'CHC', val: 10, stock: 0, active: true, mode: 4, d: -2 }; // Fast fall (> $5) -> do not buy
    const risingGood = { id: 2, name: 'BTR', val: 12, stock: 0, active: true, mode: 1, d: 1 };  // Cheap + slow rise -> buy
    const fastRiseRide = { id: 3, name: 'SUG', val: 48, stock: 5, active: true, mode: 3, d: 2, prev: 30 }; // Fast rise (< cap*0.7=70) -> buy & ride!

    const market = {
        brokers: 0, // Note: maxBrokers is intentionally undefined (real API is getMaxBrokers())
        officeLevel: 0,
        offices: [{ cost: [100, 2] }, { cost: [200, 4] }],
        goodsById: [inactiveGood, fallingGood, risingGood, fastRiseRide],
        getMaxBrokers: () => 5,
        getBrokerPrice: () => 1000,
        getRestingVal: id => 10 + 10 * id,
        getGoodMaxStock: () => 50,
        buyGood(id, amt) { buys.push({ id, amt }); this.goodsById[id].stock += amt; },
        sellGood(id, amt) { sells.push({ id, amt }); this.goodsById[id].stock -= amt; }
    };

    const cursor = building(0, 'Cursor', { amount: 140, level: 2 }); // 140 < 100 + 50 surplus!
    const bot = startBot({
        cookies: 200_000,
        cookiesPsRaw: 10,
        cookiesPsRawHighest: 10,
        Objects: { Farm: { minigameLoaded: false }, Cursor: cursor, Bank: { level: 1, minigameLoaded: true, minigame: market } }
    });
    bot.nodes.set('bankBrokersBuy', { click() { brokerClicks++; market.brokers++; } });
    bot.nodes.set('bankOfficeUpgrade', { click() { officeClicks++; market.officeLevel++; } });

    bot.tick(1000);
    assert.equal(brokerClicks, 1);
    assert.equal(market.brokers, 1);
    assert.equal(officeClicks, 0); // Cursor surplus (+50) not met yet
    assert.deepEqual(buys.map(b => b.id), [2, 3]); // Slow rise & Fast Rise (< 70) bought; inactive & falling skipped
    assert.equal(sells.length, 0); // fastRiseRide rides mode === 3 without dumping early

    // Meet Cursor surplus (150 >= 100 + 50); Fast Rise still climbing at $85 (< cap*1.05=105) -> STILL rides!
    cursor.amount = 150;
    fastRiseRide.val = 85;
    bot.tick(1000);
    assert.equal(officeClicks, 1);
    assert.equal(sells.length, 0);

    // Once Fast Rise peaks past soft ceiling cap * 1.05 (105) with d <= 0 -> sells entire position!
    fastRiseRide.val = 108;
    fastRiseRide.d = -0.5;
    bot.tick(1000);
    assert.equal(sells.length, 1);
    assert.equal(sells[0].id, 3);
    assert.equal(fastRiseRide.stock, 0);
});

test('DragonManager enforces real aura IDs, level >= auraId + 4 unlock, Lv27 fallback slot 2, ToggleSpecialMenu(0), and safe upgrades', () => {
    let menuToggles = [];
    let upgrades = 0;
    const objects = Array.from({ length: 20 }, (_, i) => building(i, `B${i}`, {
        amount: 100,
        sacrifice(n) { this.amount -= n; }
    }));

    // No Game.dragonLevels provided -> tests fallback 27
    const bot = startBot({
        dragonLevel: 5,
        dragonAura: 0,
        dragonAura2: 0,
        Has: name => name === 'A crumbly egg',
        ObjectsById: objects,
        dragonLevels: undefined,
        UpgradeDragon() { this.dragonLevel++; upgrades++; },
        ToggleSpecialMenu(state) { menuToggles.push(state); }
    });

    const { DragonManager } = bot.context.botModules;
    const auras = DragonManager.resolveAuras();
    assert.equal(auras.DragonsFortune, 16);
    assert.equal(auras.SupremeIntellect, 20);
    assert.equal(auras.DragonGuts, 21);

    // At Lv18 (< 15 + 4 = 19), Radiant Appetite (15) is locked -> equips Dragonflight (10)
    bot.game.dragonLevel = 18;
    bot.tick(1000);
    assert.equal(bot.game.dragonAura, 10);
    assert.equal(bot.game.dragonAura2, 0);

    // At Lv26 (< fallback max 27), Radiant Appetite (15) unlocks on Slot 0, Slot 1 still locked!
    bot.game.dragonLevel = 26;
    bot.tick(1000);
    assert.equal(bot.game.dragonAura, 15);
    assert.equal(bot.game.dragonAura2, 0);

    // At Lv27 (fallback max 27), Slot 1 unlocks -> Breath of Milk (1)
    bot.game.dragonLevel = 27;
    bot.tick(1000);
    assert.equal(bot.game.dragonAura, 15);
    assert.equal(bot.game.dragonAura2, 1);

    // Safe upgrade guard + ToggleSpecialMenu(0): Lv5 requires building[0].amount >= 115
    bot.game.dragonLevels = Array.from({ length: 28 }, () => ({ cost: () => true }));
    bot.game.dragonLevel = 5;
    objects[0].amount = 100; // Not enough surplus
    bot.tick(1000);
    assert.equal(upgrades, 0);

    objects[0].amount = 115; // Surplus met -> upgrades and closes menu
    bot.tick(1000);
    assert.equal(upgrades, 1);
    assert.deepEqual(menuToggles, [0]);
});

test('LumpManager follows exact priority: minigames -> Farm Lv9 -> hold 100 lumps -> Cursor Lv12 -> Farm Lv10 -> buildings Lv10', () => {
    const cursor = building(0, 'Cursor', { level: 0, levelUp() { bot.game.lumps -= (this.level + 1); this.level++; } });
    const grandma = building(1, 'Grandma', { level: 0, levelUp() { bot.game.lumps -= (this.level + 1); this.level++; } });
    const farm = building(2, 'Farm', { level: 0, levelUp() { bot.game.lumps -= (this.level + 1); this.level++; } });
    const bank = building(5, 'Bank', { level: 0, levelUp() { bot.game.lumps -= (this.level + 1); this.level++; } });
    const temple = building(6, 'Temple', { level: 0, levelUp() { bot.game.lumps -= (this.level + 1); this.level++; } });
    const wizard = building(7, 'Wizard tower', { level: 0, levelUp() { bot.game.lumps -= (this.level + 1); this.level++; } });

    const objects = [cursor, grandma, farm, building(3, 'Mine', { level: 10 }), building(4, 'Factory', { level: 10 }), bank, temple, wizard];
    const bot = startBot({
        lumps: 4,
        Objects: { Cursor: cursor, Grandma: grandma, Farm: farm, Bank: bank, Temple: temple, 'Wizard tower': wizard },
        ObjectsById: objects
    });

    // 1. Unlock 4 minigames in exact order: Wizard tower -> Temple -> Farm -> Bank
    bot.tick(1000); assert.equal(wizard.level, 1); assert.equal(temple.level, 0);
    bot.tick(1000); assert.equal(temple.level, 1); assert.equal(farm.level, 0);
    bot.tick(1000); assert.equal(farm.level, 1); assert.equal(bank.level, 0);
    bot.tick(1000); assert.equal(bank.level, 1); assert.equal(bot.game.lumps, 0);

    // 2. Farm Lv2 -> Lv9 (44 lumps total: 2+3+4+5+6+7+8+9 = 44)
    bot.game.lumps = 44;
    for (let i = 0; i < 8; i++) bot.tick(1000);
    assert.equal(farm.level, 9);
    assert.equal(bot.game.lumps, 0);

    // 3. Hold 100 lumps for Sugar Baking — must NOT spend at 100 lumps
    bot.game.lumps = 100;
    bot.tick(1000);
    assert.equal(cursor.level, 0);
    assert.equal(farm.level, 9);
    assert.equal(bot.game.lumps, 100);

    // 4. Above 100 lumps: Cursor Lv12 first (1+2+...+12 = 78 lumps -> needs 178 total)
    bot.game.lumps = 178;
    for (let i = 0; i < 12; i++) bot.tick(1000);
    assert.equal(cursor.level, 12);
    assert.equal(farm.level, 9);
    assert.equal(bot.game.lumps, 100);

    // 5. Next: Farm Lv10 (10 lumps above 100)
    bot.game.lumps = 110;
    bot.tick(1000);
    assert.equal(farm.level, 10);
    assert.equal(bot.game.lumps, 100);

    // 6. Next: lowest remaining building to Lv10 (Grandma Lv0 -> Lv1 costs 1 lump above 100)
    bot.game.lumps = 101;
    bot.tick(1000);
    assert.equal(grandma.level, 1);
    assert.equal(bot.game.lumps, 100);
});

test('Optimizer uses single-snapshot baseline and enforces Lucky bank reserve without blocking high-priority upgrades', () => {
    let calcCalls = 0;
    const buildings = [
        building(0, 'Cursor', { amount: 20, price: 300, storedCps: 1 }),
        building(1, 'Grandma', { amount: 10, price: 300, storedCps: 2 }),
        building(2, 'Farm', { amount: 10, price: 300, storedCps: 3 })
    ];
    const kitten = upgrade(50, 'Kitten helpers', { basePrice: 500, kitten: 1, pool: '' });

    const bot = startBot({
        cookies: 420_200, // Above 42,000 * 10 = 420,000 Get lucky reserve, but < 420,000 + 300
        cookiesPs: 10,
        cookiesPsRaw: 10,
        prestige: 500, // Mid-game (>= 100) -> Lucky reserve active
        Has: name => name === 'Get lucky',
        ObjectsById: buildings,
        UpgradesInStore: [kitten],
        UpgradesById: { 50: kitten },
        CalculateGains() {
            calcCalls++;
            const base = 10 + buildings.reduce((t, b) => t + b.amount * b.storedCps, 0);
            this.cookiesPsRaw = kitten.bought ? base * 1.2 : base;
        }
    });

    const { Optimizer } = bot.context.botModules;

    // 1. Single-snapshot pass: 1 baseline + 3 buildings + 1 upgrade = 5 CalculateGains calls (not 2 * 4 = 8!)
    calcCalls = 0;
    const rec = Optimizer.recommendNextPurchase();
    assert.equal(calcCalls, 5);
    assert.equal(rec.name, 'Kitten helpers');
    assert.equal(rec.reserveRequired, 0); // High-priority Kitten bypasses Lucky reserve!

    // 2. Non-priority building respects Lucky reserve: buying 300-cookie building would drop below 420,000 -> held!
    bot.game.UpgradesInStore = [];
    const beforeAmounts = buildings.map(b => b.amount);
    bot.tick(1000);
    assert.deepEqual(buildings.map(b => b.amount), beforeAmounts);

    // 3. Once bank has enough surplus above reserve (420,300 >= 420,000 + 300) -> buys building!
    bot.game.cookies = 420_300;
    bot.tick(1000);
    assert.ok(buildings.some((b, i) => b.amount > beforeAmounts[i]));
});

test('440 HC 1st ascension buys all Tier 1 upgrades including Heralds and converges Step 1 before Step 2 sweeps remaining prestige upgrades', () => {
    const upgrades = {};
    const makeP = (id, name, price, parentNames = []) => {
        const u = {
            id,
            name,
            pool: 'prestige',
            basePrice: price,
            bought: 0,
            unlocked: 1,
            canBePurchased: true,
            parents: parentNames,
            getPrice() { return this.basePrice; },
            buy() {
                if (bot.game.heavenlyChips < this.basePrice) return false;
                bot.game.heavenlyChips -= this.basePrice;
                this.bought = 1;
                return true;
            }
        };
        upgrades[name] = u;
        return u;
    };

    // Exact 440 HC Tier 1 chain (1+3+9+77+25+25+25+25+50+100+100 = 440)
    const legacy = makeP(1, 'Legacy', 1);
    const heavenlyCookies = makeP(2, 'Heavenly cookies', 3, ['Legacy']);
    const dragon = makeP(3, 'How to bake your dragon', 9, ['Heavenly cookies']);
    const heavenlyLuck = makeP(4, 'Heavenly luck', 77, ['Heavenly cookies']);
    const tea = makeP(5, 'Tin of british tea biscuits', 25, ['Heavenly cookies']);
    const macarons = makeP(6, 'Box of macarons', 25, ['Heavenly cookies']);
    const brand = makeP(7, 'Box of brand biscuits', 25, ['Heavenly cookies']);
    const butter = makeP(8, 'Tin of butter cookies', 25, ['Heavenly cookies']);
    const starterKit = makeP(9, 'Starter kit', 50, ['Heavenly cookies']);
    const permSlot1 = makeP(10, 'Permanent upgrade slot I', 100, ['Legacy']);
    const heralds = makeP(11, 'Heralds', 100, ['Heavenly luck']);
    // Tier 2 & cheap cosmetic Step 2 prestige upgrades that must NOT steal HC from Heralds
    const twinGates = makeP(12, 'Twin Gates of Transcendence', 1, ['Legacy']);
    const cheapCosmetic = makeP(13, 'Cosmetic prestige', 1, ['Legacy']);

    const bot = startBot({
        OnAscend: true,
        ReincarnateTimer: 0,
        heavenlyChips: 440,
        Upgrades: upgrades,
        UpgradesById: Object.values(upgrades),
        Has: name => !!upgrades[name]?.bought,
        BuildAscendTree() {},
        Reincarnate() {}
    });

    bot.tick(1000);

    const tier1 = [legacy, heavenlyCookies, dragon, heavenlyLuck, tea, macarons, brand, butter, starterKit, permSlot1, heralds];
    for (const u of tier1) {
        assert.equal(u.bought, 1, `Expected Tier 1 upgrade ${u.name} to be bought on 440 HC ascension`);
    }
    assert.equal(bot.game.heavenlyChips, 0);
    assert.equal(twinGates.bought, 0);
    assert.equal(cheapCosmetic.bought, 0);
});

test('entering ascension mode resets stale pre-ascension state so no rebuys leak into the new run', () => {
    const farm = building(2, 'Farm', { amount: 0, price: 1, getPrice: () => 1, getSumPrice: n => n });
    const wizard = building(7, 'Wizard tower', { amount: 0, price: 1, getPrice: () => 1, getSumPrice: n => n });
    const bot = startBot({
        cookies: 10_000,
        OnAscend: false,
        Objects: { Farm: farm, 'Wizard tower': wizard },
        ObjectsById: [
            building(0, 'Cursor'), building(1, 'Grandma'), farm, building(3, 'Mine'),
            building(4, 'Factory'), building(5, 'Bank'), building(6, 'Temple'), wizard
        ],
        Reincarnate() {}
    });
    bot.clickNode('bot-toggle-buy'); // Isolate rebuy loops from Optimizer

    const { GodzamokManager, Intelligence, ComboManager, GrandmaManager } = bot.context.botModules;
    GodzamokManager.soldBuildings = [{ id: 2, name: 'Farm', amount: 50 }];
    GodzamokManager.isActive = true;
    Intelligence.soldWizardTowers = 300;
    Intelligence.lastDualCastTime = 1000;
    ComboManager.managedGoldenSwitch = true;
    GrandmaManager.didCovenantOnce = true;

    // Enter ascension mode -> all stale pre-ascension state resets immediately
    bot.game.OnAscend = true;
    bot.tick(1000);
    assert.deepEqual([...GodzamokManager.soldBuildings], []);
    assert.equal(GodzamokManager.isActive, false);
    assert.equal(Intelligence.soldWizardTowers, 0);
    assert.equal(Intelligence.lastDualCastTime, 0);
    assert.equal(ComboManager.managedGoldenSwitch, false);
    assert.equal(GrandmaManager.didCovenantOnce, false);

    // Reincarnate into new run -> no leaked rebuys occur
    bot.game.OnAscend = false;
    bot.advance(10_000);
    bot.tick(1000);
    assert.equal(farm.amount, 0);
    assert.equal(wizard.amount, 0);
});

test('GodzamokManager skips sacrificeTargetNames buildings when CpS contribution is >= 5%', () => {
    const farm = building(2, 'Farm', { amount: 60, storedTotalCps: 40 });    // 40% CpS -> protected
    const mine = building(3, 'Mine', { amount: 60, storedTotalCps: 5 });     // 5% CpS (boundary) -> protected
    const factory = building(4, 'Factory', { amount: 60, storedTotalCps: 4 }); // 4% CpS (< 5%) -> sacrificed

    const bot = startBot({
        cookies: 0,
        cookiesPs: 100,
        globalCpsMult: 1,
        hasGod: name => name === 'ruin' ? 1 : false,
        buffs: { cf: { name: 'Click frenzy' } },
        ObjectsById: [building(0, 'Cursor'), building(1, 'Grandma'), farm, mine, factory]
    });

    bot.tick(1000);
    assert.equal(farm.amount, 60);
    assert.equal(mine.amount, 60);
    assert.equal(factory.amount, 10);
});


// --- V8.0.0 Domination Edition Tests ---

test('createSeededRandom produces deterministic ARC4 floats without mutating global Math.random', () => {
    const bot = startBot();
    const { createSeededRandom } = bot.context.botModules;
    const origVmMathRandom = new Script('Math.random').runInContext(bot.context);
    const origGlobalMathRandom = Math.random;

    const r1 = createSeededRandom('abcde/42');
    const r2 = createSeededRandom('abcde/42');
    const r3 = createSeededRandom('abcde/43');

    const seq1 = Array.from({ length: 10 }, () => r1());
    const seq2 = Array.from({ length: 10 }, () => r2());
    const seq3 = Array.from({ length: 10 }, () => r3());

    assert.deepEqual(seq1, seq2);
    assert.notDeepEqual(seq1, seq3);
    assert.ok(seq1.every(v => typeof v === 'number' && v >= 0 && v < 1));
    assert.equal(new Script('Math.random').runInContext(bot.context), origVmMathRandom);
    assert.equal(Math.random, origGlobalMathRandom);
});

test('FtHoFPlanner enforces v2.058 SEASON_SHIFT_SET (incl. fools/halloween), backfire blood frenzy prediction, and failChance modifiers', () => {
    const bot = startBot({
        seed: 'abcde',
        BuildingsOwned: 100,
        Objects: {
            Farm: { minigameLoaded: false },
            'Wizard tower': { minigameLoaded: true, minigame: { spellsCastTotal: 0, magic: 80, magicM: 80, spells: {} } }
        }
    });
    const { FtHoFPlanner } = bot.context.botModules;

    // Exact v2.058 season-shift parity: valentines, easter, halloween, fools shift (+1 RNG); '' and christmas do not
    assert.equal(FtHoFPlanner.hasSeasonShift(''), false);
    assert.equal(FtHoFPlanner.hasSeasonShift('christmas'), false);
    assert.equal(FtHoFPlanner.hasSeasonShift('valentines'), true);
    assert.equal(FtHoFPlanner.hasSeasonShift('easter'), true);
    assert.equal(FtHoFPlanner.hasSeasonShift('halloween'), true);
    assert.equal(FtHoFPlanner.hasSeasonShift('fools'), true);

    // Same seed/offset with christmas vs '' matches; fools vs halloween matches; both differ from '' for at least one offset
    let foundSeasonDiff = false;
    let foundBloodFrenzy = false;
    let foundDragonflightDiff = false;
    let foundLowBuildingDiff = false;

    for (let off = 0; off < 150; off++) {
        const defP = FtHoFPlanner.predictSpell(off, { seed: 'v8test', spellsCastTotal: 0, season: '', gcOnScreen: 0, buildingsOwned: 50 });
        const xmasP = FtHoFPlanner.predictSpell(off, { seed: 'v8test', spellsCastTotal: 0, season: 'christmas', gcOnScreen: 0, buildingsOwned: 50 });
        const foolsP = FtHoFPlanner.predictSpell(off, { seed: 'v8test', spellsCastTotal: 0, season: 'fools', gcOnScreen: 0, buildingsOwned: 50 });
        const halloP = FtHoFPlanner.predictSpell(off, { seed: 'v8test', spellsCastTotal: 0, season: 'halloween', gcOnScreen: 0, buildingsOwned: 50 });

        assert.equal(defP.outcome, xmasP.outcome);
        assert.equal(foolsP.outcome, halloP.outcome);
        if (defP.outcome !== foolsP.outcome) foundSeasonDiff = true;

        // Backfire blood frenzy (Elder Frenzy) with gcOnScreen raising failChance
        for (let gc = 0; gc <= 3; gc++) {
            const bf = FtHoFPlanner.predictSpell(off, { seed: 'v8test', spellsCastTotal: 0, seasonShift: false, gcOnScreen: gc, buildingsOwned: 50 });
            if (bf.backfire && bf.outcome === 'blood frenzy') {
                foundBloodFrenzy = true;
                assert.equal(bf.isHighValue, true);
                assert.equal(bf.priority, 4);
            }
        }

        // hasDragonflight removes 'click frenzy' from win choices
        if (!defP.backfire && defP.outcome === 'click frenzy') {
            const withDf = FtHoFPlanner.predictSpell(off, { seed: 'v8test', spellsCastTotal: 0, season: '', gcOnScreen: 0, buildingsOwned: 50, hasDragonflight: true });
            assert.notEqual(withDf.outcome, 'click frenzy');
            foundDragonflightDiff = true;
        }

        // buildingsOwned < 10 short-circuits building special RNG call
        if (!defP.backfire && defP.outcome === 'building special') {
            const lowB = FtHoFPlanner.predictSpell(off, { seed: 'v8test', spellsCastTotal: 0, season: '', gcOnScreen: 0, buildingsOwned: 5 });
            assert.notEqual(lowB.outcome, 'building special');
            foundLowBuildingDiff = true;
        }
    }

    assert.equal(foundSeasonDiff, true);
    assert.equal(foundBloodFrenzy, true);
    assert.equal(foundDragonflightDiff, true);
    assert.equal(foundLowBuildingDiff, true);

    // Exact failChance formula: 0.15 * adept(0.1) * (1 + 0.1 * SI) + 0.15 * gc
    const fc = FtHoFPlanner.predictSpell(0, { seed: 'v8test', spellsCastTotal: 0, magicAdept: true, supremeIntellect: 1, gcOnScreen: 2 });
    assert.ok(Math.abs(fc.failChance - (0.15 * 0.1 * 1.1 + 0.30)) < 1e-12);
});

test('FtHoFPlanner aligns queue with Hagglers Charm until high-value offset 0 and Season-Shifts while pausing SeasonManager', () => {
    const bot = startBot({
        seed: 'align8',
        cookies: 1e12,
        cookiesPsRaw: 1000,
        BuildingsOwned: 100,
        season: '',
        seasonUses: 0,
        Has: name => name === 'Season switcher' || name === 'Startrade',
        Upgrades: {
            "Fool's biscuit": upgrade(209, "Fool's biscuit", {
                basePrice: 1000,
                buy() { bot.game.season = 'fools'; this.bought = 1; return true; }
            }),
            'Festive biscuit': upgrade(182, 'Festive biscuit', {
                basePrice: 1000,
                buy() { bot.game.season = 'christmas'; this.bought = 1; return true; }
            })
        }
    });
    const { FtHoFPlanner } = bot.context.botModules;

    // Find an offset where seasonShift=false is NOT high-value AND seasonShift=true is NOT high-value (for queue burn)
    // and an offset where seasonShift=false is NOT high-value BUT seasonShift=true IS high-value (for season-shift)
    let junkBothOffset = -1;
    let shiftOnlyOffset = -1;
    for (let off = 0; off < 200; off++) {
        const p0 = FtHoFPlanner.predictSpell(off, { seed: 'align8', spellsCastTotal: 0, seasonShift: false, gcOnScreen: 0, buildingsOwned: 100 });
        const p1 = FtHoFPlanner.predictSpell(off, { seed: 'align8', spellsCastTotal: 0, seasonShift: true, gcOnScreen: 0, buildingsOwned: 100 });
        if (junkBothOffset === -1 && !p0.isHighValue && !p1.isHighValue) junkBothOffset = off;
        if (shiftOnlyOffset === -1 && !p0.isHighValue && p1.isHighValue) shiftOnlyOffset = off;
        if (junkBothOffset !== -1 && shiftOnlyOffset !== -1) break;
    }
    assert.notEqual(junkBothOffset, -1);
    assert.notEqual(shiftOnlyOffset, -1);

    const haggler = { costMin: 10, costPercent: 0.1 };
    const grimoire = {
        magicM: 80,
        magic: 80,
        spellsCastTotal: junkBothOffset,
        spells: { "haggler's charm": haggler },
        castLog: [],
        getSpellCost: () => 18,
        castSpell(spell) {
            this.castLog.push(spell);
            this.magic -= 18;
            this.spellsCastTotal++;
            return true;
        }
    };
    bot.game.Objects['Wizard tower'] = { id: 7, amount: 300, level: 1, minigameLoaded: true, minigame: grimoire };

    // Offset has junk on both parities -> burns Haggler's Charm near full magic
    bot.tick(1000);
    assert.equal(grimoire.castLog.length, 1);
    assert.equal(grimoire.castLog[0], haggler);

    // Move to offset where opposite shift (fools) is high-value -> holds magic instead of burning!
    grimoire.spellsCastTotal = shiftOnlyOffset;
    grimoire.magic = 80;
    bot.game.season = '';
    bot.game.Upgrades["Fool's biscuit"].bought = 0;
    bot.game.Upgrades['Festive biscuit'].bought = 0;
    // Pause SeasonManager by testing direct maybeShiftSeasonForCast + override pause
    assert.equal(FtHoFPlanner.isOffset0HighValue(0), true);
    const shifted = FtHoFPlanner.maybeShiftSeasonForCast(0);
    assert.equal(shifted, true);
    assert.equal(bot.game.season, 'fools');
    assert.equal(FtHoFPlanner.isSeasonOverrideActive(), true);

    // While season override is active, SeasonManager must NOT override back to christmas!
    bot.game.santaDrops = ['Missing drop'];
    bot.game.Upgrades['Festive biscuit'].bought = 0;
    bot.tick(1000);
    assert.equal(bot.game.season, 'fools');
    assert.equal(grimoire.castLog.length, 1); // Held full magic (did NOT burn Haggler's Charm!)
});

test('Intelligence.findQuadCastPlan computes exact Lv1/Lv2/Lv5/Lv10 targets and handles T >= 800 without refill clamp trap', () => {
    const bot = startBot();
    const { Intelligence } = bot.context.botModules;

    const lv1 = Intelligence.findQuadCastPlan(307, 1);
    assert.ok(lv1);
    assert.equal(lv1.t2, 22);
    assert.equal(lv1.t3, 307);
    assert.equal(lv1.t4, 22);

    const lv2 = Intelligence.findQuadCastPlan(303, 2);
    assert.ok(lv2);
    assert.equal(lv2.t2, 15);
    assert.equal(lv2.t3, 303);
    assert.equal(lv2.t4, 15);

    const lv5 = Intelligence.findQuadCastPlan(309, 5);
    assert.ok(lv5);
    assert.equal(lv5.t2, 1);
    assert.equal(lv5.t3, 309);
    assert.equal(lv5.t4, 1);

    const lv10 = Intelligence.findQuadCastPlan(460, 10);
    assert.ok(lv10);
    assert.equal(lv10.t2, 2);
    assert.equal(lv10.t3, 460);
    assert.equal(lv10.t4, 2);

    // T >= 800: must pick smallest t3 < 800 BEFORE lump refill so min(rem2 + 100, m3) stays dual-castable!
    const highT = Intelligence.findQuadCastPlan(900, 1);
    assert.ok(highT);
    assert.ok(highT.t3 < 800, `Expected t3 < 800 for T=900, got ${highT.t3}`);
    assert.ok(highT.magicAfterRefill >= highT.c3);
    const rem3 = highT.magicAfterRefill - highT.c3;
    const m4 = Intelligence.calcMagicM(highT.t4, 1);
    const c4 = Intelligence.calcFtHoFCost(m4);
    assert.ok(m4 >= c4 && rem3 >= c4);
});

test('Intelligence executes Quad-Cast, holds & skips junk FtHoF shimmers, and pops BS -> CF -> Blood Frenzy synchronously with GS/Loans/SF/Godzamok/Pantheon/Dragon', () => {
    const timeline = [];
    let shimmerIdSeq = 1;
    const scriptedOutcomes = ['blood frenzy', 'clot', 'click frenzy', 'building special'];

    const wizard = building(7, 'Wizard tower', {
        amount: 307,
        level: 1,
        price: 10,
        getPrice: () => 10,
        getSumPrice: n => n * 10,
        buy(n) { bot.game.cookies -= n * 10; this.amount += n; },
        sell(n) { this.amount -= n; }
    });
    const farm = building(2, 'Farm', { amount: 100, storedTotalCps: 0, sell(n) { this.amount -= n; timeline.push(`godzamok:sell:${n}`); } });
    const prism = building(13, 'Prism', { amount: 50, storedTotalCps: 500, sacrifice(n) { this.amount -= n; } });

    const fate = { costMin: 10, costPercent: 0.6 };
    const grimoire = {
        magicM: 81,
        magic: 81,
        spellsCastTotal: 0,
        spells: { 'hand of fate': fate },
        computeMagicM() {
            const t = Math.max(wizard.amount, 1);
            const l = Math.max(wizard.level, 1);
            this.magicM = Math.floor(4 + Math.pow(t, 0.6) + Math.log((t + (l - 1) * 10) / 15 + 1) * 15);
            this.magic = Math.min(this.magicM, this.magic);
        },
        getSpellCost(spell) {
            return Math.floor((spell.costMin || 0) + this.magicM * (spell.costPercent || 0));
        },
        castSpell(spell) {
            const cost = this.getSpellCost(spell);
            if (this.magic < cost) return false;
            this.magic -= cost;
            this.spellsCastTotal++;
            const outcome = scriptedOutcomes.shift() || 'clot';
            const id = shimmerIdSeq++;
            const shimmer = {
                id,
                type: 'golden',
                force: outcome,
                forceObj: outcome === 'clot' || outcome === 'blood frenzy' ? { wrath: true } : { noWrath: true },
                pop() {
                    timeline.push(`pop:${outcome}`);
                    const idx = bot.game.shimmers.indexOf(this);
                    if (idx >= 0) bot.game.shimmers.splice(idx, 1);
                    if (outcome === 'building special') bot.game.buffs.bs2 = { name: 'BS2', type: { name: 'building buff' }, arg2: 13 };
                    if (outcome === 'click frenzy') bot.game.buffs.cf = { name: 'Click frenzy' };
                    if (outcome === 'blood frenzy') bot.game.buffs.ef = { name: 'Elder frenzy' };
                }
            };
            bot.game.shimmers.push(shimmer);
            timeline.push(`cast:${outcome}`);
            return true;
        }
    };

    const gsOff = upgrade(331, 'Golden switch [off]', {
        basePrice: 1000,
        unlocked: 1,
        bought: 0,
        buy() { this.bought = 1; timeline.push('goldenSwitch:ON'); return true; }
    });
    const sugarFrenzy = upgrade(451, 'Sugar frenzy', {
        basePrice: 1,
        unlocked: 1,
        bought: 0,
        buy() { this.bought = 1; bot.game.lumps--; timeline.push('sugarFrenzy:ON'); return true; }
    });
    const market = {
        officeLevel: 5,
        goodsById: [],
        takeLoan(num) {
            timeline.push(`loan:${num}`);
            bot.game.buffs[`loan${num}`] = { name: `Loan ${num}`, multCpS: 1.5 };
        }
    };

    const ruin = { id: 2, slot: 0, name: 'Godzamok' };
    const mother = { id: 8, slot: 1, name: 'Mokalsium' };
    const labor = { id: 6, slot: 2, name: 'Muridal' };
    const pantheon = {
        gods: { ruin, mother, labor },
        godsById: { 2: ruin, 8: mother, 6: labor },
        slot: [2, 8, 6],
        swaps: 2,
        dragging: false,
        slotHovered: -1,
        dragGod(g) { this.dragging = g; },
        hoverSlot(s) { this.slotHovered = s; },
        dropGod() {
            const targetSlot = this.slotHovered;
            const prevInTarget = this.slot[targetSlot];
            const prevSlot = this.dragging.slot;
            this.slot[targetSlot] = this.dragging.id;
            this.dragging.slot = targetSlot;
            if (prevSlot >= 0) {
                this.slot[prevSlot] = prevInTarget;
                if (prevInTarget >= 0) this.godsById[prevInTarget].slot = prevSlot;
            }
            this.dragging = false;
            this.swaps--;
            timeline.push(`pantheon:slot0=${this.slot[0]}`);
        }
    };

    const bot = startBot({
        cookies: 1e9,
        cookiesPs: 1000,
        cookiesPsRaw: 1000,
        lumps: 105,
        dragonLevel: 27,
        dragonAura: 15, // Radiant Appetite
        dragonAura2: 4, // Reaper of Fields -> should swap to Dragon's Fortune (16) because clot junk GC stays on screen!
        buffs: {
            f: { name: 'Frenzy' },
            bs: { name: 'High-five', type: { name: 'building buff' }, arg2: 0 }
        },
        hasGod: name => (name === 'ruin' && pantheon.slot[0] === 2) ? 1 : false,
        Has: name => name === 'Sugar baking',
        canRefillLump: () => true,
        refillLump(count, cb) { bot.game.lumps -= count; cb(); },
        Upgrades: {
            'Golden switch [off]': gsOff,
            'Sugar craving': { bought: 1 },
            'Sugar frenzy': sugarFrenzy
        },
        Objects: {
            Farm: Object.assign(farm, { minigameLoaded: false }),
            Bank: { minigameLoaded: true, minigame: market },
            Temple: { minigameLoaded: true, minigame: pantheon },
            'Wizard tower': Object.assign(wizard, { minigameLoaded: true, minigame: grimoire })
        },
        ObjectsById: [
            building(0, 'Cursor', { amount: 100, storedTotalCps: 200 }),
            building(1, 'Grandma', { amount: 100, storedTotalCps: 200 }),
            farm,
            building(3, 'Mine'), building(4, 'Factory'), building(5, 'Bank'), building(6, 'Temple'),
            wizard,
            building(8, 'Shipment'), building(9, 'Alchemy lab'), building(10, 'Portal'),
            building(11, 'Time machine'), building(12, 'Antimatter condenser'), prism
        ],
        CalculateGains() {
            const gcs = this.shimmers.filter(s => s.type === 'golden').length;
            let mult = 1;
            const auras = [this.dragonAura, this.dragonAura2];
            if (auras.includes(15)) mult *= 2;
            if (auras.includes(1)) mult *= 1.5;
            if (auras.includes(3)) mult *= 1.3;
            if (auras.includes(16)) mult *= Math.pow(2.23, gcs);
            this.cookiesPs = 1000 * mult;
            this.cookiesPsRaw = 1000;
        }
    });
    bot.clickNode('bot-toggle-buy');

    bot.tick(1000);

    // 1. All 4 casts executed!
    assert.equal(timeline.filter(e => e.startsWith('cast:')).length, 4);

    // 2. Junk 'clot' shimmer was NOT popped and remains on screen feeding Dragon's Fortune!
    assert.equal(timeline.includes('pop:clot'), false);
    assert.equal(bot.game.shimmers.length, 1);
    assert.equal(bot.game.shimmers[0].force, 'clot');

    // 3. 100ms shimmer loop SKIPS the junk FtHoF shimmer, but DOES pop natural GCs and storm drops (noCount: true)!
    let naturalPopped = 0;
    let stormPopped = 0;
    bot.game.shimmers.push(
        { id: 99, type: 'golden', spawnLead: 1, pop() { naturalPopped++; } },
        { id: 100, type: 'golden', noCount: true, pop() { stormPopped++; } }
    );
    bot.tick(100);
    assert.equal(naturalPopped, 1);
    assert.equal(stormPopped, 1);
    assert.equal(timeline.includes('pop:clot'), false);

    // 4. Exact synchronous execution order:
    // casts -> GS ON -> Loans -> Sugar Frenzy -> pop:building special -> pop:click frenzy -> pop:blood frenzy LAST -> Godzamok sell -> Pantheon swap!
    const idxGs = timeline.indexOf('goldenSwitch:ON');
    const idxLoan1 = timeline.indexOf('loan:1');
    const idxSF = timeline.indexOf('sugarFrenzy:ON');
    const idxBS = timeline.indexOf('pop:building special');
    const idxCF = timeline.indexOf('pop:click frenzy');
    const idxEF = timeline.indexOf('pop:blood frenzy');
    const idxGodz = timeline.indexOf('godzamok:sell:90');
    const idxPanth = timeline.indexOf('pantheon:slot0=8');

    assert.ok(idxGs > -1 && idxLoan1 > idxGs && idxSF > idxLoan1);
    assert.ok(idxBS > idxSF && idxCF > idxBS && idxEF > idxCF);
    assert.ok(idxGodz > idxEF && idxPanth > idxGodz);

    // 5. Dragon swapped to include Dragon's Fortune (16) + Radiant Appetite (15) using the unpopped clot GC!
    const equippedAuras = new Set([bot.game.dragonAura, bot.game.dragonAura2]);
    assert.ok(equippedAuras.has(16));
    assert.ok(equippedAuras.has(15));
});

test('GodzamokManager protects b.arg2 (not b.arg1) and PantheonManager enforces swaps >= 2 vs Mega-Combo swaps >= 1 and restores Godzamok', () => {
    const farm = building(2, 'Farm', { amount: 60, storedTotalCps: 0 });
    const mine = building(3, 'Mine', { amount: 60, storedTotalCps: 0 });
    const factory = building(4, 'Factory', { amount: 60, storedTotalCps: 0 });

    const ruin = { id: 2, slot: 0, name: 'Godzamok' };
    const mother = { id: 8, slot: 1, name: 'Mokalsium' };
    const labor = { id: 6, slot: 2, name: 'Muridal' };
    const makePantheon = (swaps) => ({
        gods: { ruin, mother, labor },
        godsById: { 2: ruin, 8: mother, 6: labor },
        slot: [2, 8, 6],
        swaps,
        dragging: false,
        slotHovered: -1,
        dragGod(g) { this.dragging = g; },
        hoverSlot(s) { this.slotHovered = s; },
        dropGod() {
            const targetSlot = this.slotHovered;
            const prevInTarget = this.slot[targetSlot];
            const prevSlot = this.dragging.slot;
            this.slot[targetSlot] = this.dragging.id;
            this.dragging.slot = targetSlot;
            if (prevSlot >= 0) {
                this.slot[prevSlot] = prevInTarget;
                if (prevInTarget >= 0) this.godsById[prevInTarget].slot = prevSlot;
            }
            this.dragging = false;
            this.swaps--;
        }
    });

    // Test 1: b.arg2 protection (opaque buff name with arg1=2 pow, arg2=3 Mine -> Mine protected, Farm sacrificed!)
    // Also swaps === 1 on basic F+CF must NOT burn last swap!
    const p1 = makePantheon(1);
    const bot1 = startBot({
        cookies: 0,
        cookiesPs: 1000,
        globalCpsMult: 1,
        hasGod: name => (name === 'ruin' && p1.slot[0] === 2) ? 1 : false,
        buffs: {
            f: { name: 'Frenzy' },
            cf: { name: 'Click frenzy' },
            // Opaque buff name/desc without building name; arg1 = 2 (Farm ID as pow!), arg2 = 3 (real Mine ID!)
            bs: { name: 'Congregation', desc: '+500% CpS', type: { name: 'building buff' }, arg1: 2, arg2: 3 }
        },
        Objects: { Farm: { minigameLoaded: false }, Temple: { minigameLoaded: true, minigame: p1 } },
        ObjectsById: [building(0, 'Cursor'), building(1, 'Grandma'), farm, mine, factory]
    });
    // Wait: buffs has F + BS + CF which IS a mega combo; remove BS first to test swaps===1 on basic F+CF
    bot1.game.buffs = { f: { name: 'Frenzy' }, cf: { name: 'Click frenzy' } };
    bot1.tick(1000);
    assert.equal(p1.slot[0], 2); // Did NOT burn last swap (swaps === 1) on basic F+CF!
    assert.equal(p1.swaps, 1);

    // Reset and test b.arg2 protection + Mega-Combo allowing swaps === 1!
    farm.amount = 60;
    mine.amount = 60;
    factory.amount = 60;
    bot1.context.botModules.GodzamokManager.isActive = false;
    bot1.game.buffs = {
        f: { name: 'Frenzy' },
        cf: { name: 'Click frenzy' },
        bs: { name: 'Congregation', desc: '+500% CpS', type: { name: 'building buff' }, arg1: 2, arg2: 3 }
    };
    bot1.tick(1000);
    assert.equal(mine.amount, 60);    // Protected via b.arg2 === 3!
    assert.equal(farm.amount, 10);    // NOT falsely protected by b.arg1 === 2!
    assert.equal(factory.amount, 10); // Sacrificed!
    assert.equal(p1.slot[0], 8);      // Mega-Combo allowed swapping Mokalsium -> Diamond at swaps === 1!
    assert.equal(p1.swaps, 0);

    // While Devastation is active, Mokalsium stays in Diamond even when swaps recharge
    p1.swaps = 1;
    bot1.game.buffs = { dev: { name: 'Devastation' } };
    bot1.tick(1000);
    assert.equal(p1.slot[0], 8);

    // Once Devastation, CF, and DF all expire -> restores Godzamok (ruin) to Diamond!
    bot1.game.buffs = {};
    bot1.tick(1000);
    assert.equal(p1.slot[0], 2);
    assert.equal(p1.swaps, 0);
});

test('DragonManager simulates Game.cookiesPs (Dragon\'s Fortune & Elder Battalion vs Breath of Milk), enforces +2% hysteresis, combo-hunts Reaper of Fields, and pets Krumblor', () => {
    let specialMenuCalls = [];
    let petClicks = 0;
    const unlockedDrops = new Set();

    const highest = building(19, 'You', { amount: 20, sacrifice(n) { this.amount -= n; } });
    const bot = startBot({
        seed: 'drag8',
        dragonLevel: 27,
        dragonAura: 15, // Radiant Appetite (2.0x)
        dragonAura2: 1, // Breath of Milk (1.80x)
        BuildingsOwned: 100,
        shimmers: [],
        Has: name => name === 'Pet the dragon' || unlockedDrops.has(name),
        HasUnlocked: name => unlockedDrops.has(name),
        ToggleSpecialMenu(state) { specialMenuCalls.push(state); },
        ClickSpecialPic() {
            petClicks++;
            if (petClicks === 3) unlockedDrops.add('Dragon scale');
        },
        ObjectsById: [building(0, 'Cursor', { amount: 100 }), highest],
        CalculateGains() {
            // Simulate: cookiesPsRaw does NOT include Dragon's Fortune (just like real CC main.js L5338!)
            const auras = [this.dragonAura, this.dragonAura2];
            let rawMult = 1;
            if (auras.includes(15)) rawMult *= 2.0;
            if (auras.includes(1)) rawMult *= 1.80; // Breath of Milk
            if (auras.includes(3)) rawMult *= bot.ebMult; // Elder Battalion (tunable)
            if (auras.includes(4)) rawMult *= 1.0;  // Reaper of Fields
            this.cookiesPsRaw = 1000 * rawMult;
            const gcs = this.shimmers.filter(s => s.type === 'golden').length;
            let cpsMult = rawMult;
            if (auras.includes(16)) cpsMult *= Math.pow(2.23, gcs);
            this.cookiesPs = 1000 * cpsMult;
        }
    });
    bot.ebMult = 1.82; // Only +1.11% over Breath of Milk (1.80) -> within +2% hysteresis!

    const { Optimizer, DragonManager, FtHoFPlanner } = bot.context.botModules;

    // 1. simulateDragonAuras reads Game.cookiesPs (sees Dragon's Fortune with 1 GC on screen) without mutating Game!
    bot.game.shimmers = [{ type: 'golden' }];
    const dfSim = Optimizer.simulateDragonAuras(15, 16);
    const milkSim = Optimizer.simulateDragonAuras(15, 1);
    assert.ok(dfSim > milkSim * 1.2);
    assert.equal(bot.game.dragonAura, 15);
    assert.equal(bot.game.dragonAura2, 1);

    // 2. +2% hysteresis: +1.11% Elder Battalion does NOT trigger steady swap!
    bot.game.shimmers = [];
    bot.tick(1000);
    assert.equal(bot.game.dragonAura2, 1);

    // 3. > +2% gain (Elder Battalion = 1.90x vs 1.80x = +5.5%) -> swaps to Radiant Appetite + Elder Battalion!
    bot.ebMult = 1.90;
    bot.tick(1000);
    assert.deepEqual(new Set([bot.game.dragonAura, bot.game.dragonAura2]), new Set([15, 3]));

    // 4. Combo-hunting mode: when FtHoF queue is ready at offset 0 -> equips #1 CpS aura (Radiant Appetite) + Reaper of Fields (4)!
    let hvOffset = 0;
    for (let off = 0; off < 100; off++) {
        if (FtHoFPlanner.predictSpell(off, { seed: 'drag8', spellsCastTotal: 0, seasonShift: false, gcOnScreen: 0, buildingsOwned: 100 }).isHighValue) {
            hvOffset = off;
            break;
        }
    }
    bot.game.Objects['Wizard tower'] = {
        id: 7, amount: 300, level: 1, minigameLoaded: true,
        minigame: { magic: 80, magicM: 80, spellsCastTotal: hvOffset, spells: {} }
    };
    bot.tick(1000);
    assert.deepEqual(new Set([bot.game.dragonAura, bot.game.dragonAura2]), new Set([15, 4]));

    // 5. petDragon() unlocked Dragon scale on pet #3, closed special menu with ToggleSpecialMenu(0), and respects 120/quarter cap!
    assert.ok(unlockedDrops.has('Dragon scale'));
    assert.equal(specialMenuCalls[specialMenuCalls.length - 1], 0);

    // Verify Lv < 8 gate
    const beforePets = petClicks;
    bot.game.dragonLevel = 7;
    assert.equal(DragonManager.petDragon(), 0);
    assert.equal(petClicks, beforePets);

    // Verify 120-attempt cap per quarter-hour and reset on next 15-min quarter-hour
    bot.game.dragonLevel = 27;
    DragonManager._petAttemptsThisQuarter = 120;
    assert.equal(DragonManager.petDragon(), 0);
    bot.advance(15 * 60 * 1000);
    assert.ok(DragonManager.petDragon() > 0);

    // Once all 4 drops unlocked -> stops petting completely
    for (const d of DragonManager.DRAGON_DROPS) unlockedDrops.add(d);
    assert.equal(DragonManager.petDragon(), 0);
});

test('GardenManager covers 34-seed breeder, Meddleweed age >= 83, immature shortcuts (Shriekbulb/Chocoroot), JQB rings + Elderwort, Everdaisy, Lv1-9 grids, Combo Grid, one-time Sacrifice, and Auto-Freeze with cheapcap guard', () => {
    const soilClicks = [];
    const harvests = [];
    const plantsDone = [];
    let convertCalls = 0;
    let freezeClicks = 0;
    const achievs = new Set();

    const makeAll34Plants = (unlockedKeys = []) => {
        const unlockedSet = new Set(unlockedKeys);
        const PLANT_KEYS = [
            'bakerWheat', 'thumbcorn', 'cronerice', 'gildmillet', 'clover', 'goldenClover',
            'shimmerlily', 'elderwort', 'bakeberry', 'chocoroot', 'whiteChocoroot',
            'whiteMildew', 'brownMold', 'meddleweed', 'whiskerbloom', 'chimerose',
            'nursetulip', 'drowsyfern', 'wardlichen', 'keenmoss', 'queenbeet',
            'queenbeetLump', 'duketater', 'crumbspore', 'doughshroom', 'glovemorel',
            'cheapcap', 'foolBolete', 'wrinklegill', 'greenRot', 'shriekbulb',
            'tidygrass', 'everdaisy', 'ichorpuff'
        ];
        const plants = {};
        const plantsById = [];
        PLANT_KEYS.forEach((key, id) => {
            const p = { id, key, name: key, mature: key === 'queenbeetLump' ? 85 : 50, unlocked: unlockedSet.has(key) };
            plants[key] = p;
            plantsById[id] = p;
        });
        return { plants, plantsById, PLANT_KEYS };
    };

    const empty6x6 = () => Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => [0, 0]));
    const { plants, plantsById, PLANT_KEYS } = makeAll34Plants(['bakerWheat']);

    const garden = {
        soil: 0,
        nextSoil: 0,
        freeze: 0,
        plantsN: 34,
        plantsUnlockedN: 1,
        soils: {
            dirt: { id: 0, req: 0 },
            fertilizer: { id: 1, req: 50 },
            clay: { id: 2, req: 100 },
            woodchips: { id: 4, req: 300 }
        },
        plot: empty6x6(),
        plants,
        plantsById,
        isTileUnlocked: () => true,
        getCost: () => 10,
        harvest(x, y) { harvests.push({ x, y }); this.plot[y][x] = [0, 0]; },
        useTool(seedId, x, y) { plantsDone.push({ seedId, x, y }); this.plot[y][x] = [seedId + 1, 0]; },
        convert() {
            convertCalls++;
            achievs.add('Seedless to nay');
            for (const p of Object.values(this.plants)) p.unlocked = p.key === 'bakerWheat';
            this.plantsUnlockedN = 1;
        }
    };

    const bot = startBot({
        cookies: 1e9,
        HasAchiev: name => achievs.has(name),
        Objects: { Farm: { id: 2, amount: 350, level: 9, minigameLoaded: true, minigame: garden } }
    });
    bot.nodes.set('gardenSoil-0', { click() { soilClicks.push('dirt'); garden.soil = 0; } });
    bot.nodes.set('gardenSoil-1', { click() { soilClicks.push('fertilizer'); garden.soil = 1; } });
    bot.nodes.set('gardenSoil-2', { click() { soilClicks.push('clay'); garden.soil = 2; } });
    bot.nodes.set('gardenSoil-4', { click() { soilClicks.push('woodchips'); garden.soil = 4; } });
    bot.nodes.set('gardenTool-2', { click() { freezeClicks++; garden.freeze = garden.freeze ? 0 : 1; } });

    const { GardenManager } = bot.context.botModules;
    assert.equal(GardenManager.PLANT_KEYS.length, 34);

    // 1. Meddleweed: held at age 60 (< 83), harvested at age >= 83!
    garden.plot[0][0] = [14, 60]; // meddleweed (id 13 -> tile[0]=14)
    bot.tick(1000);
    assert.equal(harvests.length, 0);
    assert.equal(garden.soil, 1); // fertilizer for meddleweed
    garden.plot[0][0] = [14, 83];
    bot.tick(1000);
    assert.deepEqual(harvests, [{ x: 0, y: 0 }]);

    // 2. Immature shortcut: Shriekbulb (duketater age 0 -> switches straight to woodchips on tick 1!)
    for (const k of PLANT_KEYS) plants[k].unlocked = k !== 'shriekbulb';
    garden.plot = empty6x6();
    garden.soil = 1;
    bot.tick(1000);
    assert.equal(garden.soil, 4); // Immediate woodchips on tick 1!
    assert.ok(garden.plot.flat().some(t => t[0] === 23)); // duketater (id 22 -> 23) planted

    // 3. Immature shortcut: Chocoroot (mature bakerWheat + immature brownMold age 0 -> woodchips!)
    for (const k of PLANT_KEYS) plants[k].unlocked = k !== 'chocoroot';
    garden.plot = empty6x6();
    garden.soil = 1;
    const chocoPlan = GardenManager.buildPlanGrid(GardenManager._chooseNextRecipe(garden, 9, false), 9, [0, 0, 6, 6]);
    for (const [coord, key] of chocoPlan.entries()) {
        const [x, y] = coord.split(',').map(Number);
        garden.plot[y][x] = [plants[key].id + 1, key === 'bakerWheat' ? 60 : 0];
    }
    bot.tick(1000);
    assert.equal(garden.soil, 4); // Woodchips even though brownMold is age 0!

    // 4. Everdaisy & JQB ring layouts across Farm levels (Lv1..9)
    const everPlan = GardenManager.buildPlanGrid({ key: 'everdaisy', type: 'everdaisy' }, 9, [0, 0, 6, 6]);
    assert.equal(everPlan.get('0,0'), 'elderwort');
    assert.equal(everPlan.get('0,2'), 'tidygrass');
    assert.equal(everPlan.get('0,4'), 'elderwort');

    const jqbLv3 = GardenManager.buildPlanGrid({ key: 'queenbeetLump', type: 'jqb' }, 3, [2, 2, 5, 5]);
    assert.equal(jqbLv3.size, 8); // 1 ring
    const jqbLv8 = GardenManager.buildPlanGrid({ key: 'queenbeetLump', type: 'jqb' }, 8, [0, 1, 6, 6]);
    assert.equal(jqbLv8.size, 16); // 2 rings
    const jqbLv9 = GardenManager.buildPlanGrid({ key: 'queenbeetLump', type: 'jqb' }, 9, [0, 0, 6, 6]);
    assert.equal(jqbLv9.size, 32); // 4 rings around (1,1),(4,1),(1,4),(4,4)

    for (let lvl = 1; lvl <= 9; lvl++) {
        assert.ok(GardenManager.BREED_LAYOUTS[lvl].p1.length > 0);
        assert.ok(GardenManager.BREED_LAYOUTS[lvl].p2.length > 0);
        assert.ok(GardenManager.COMBO_LAYOUTS[lvl].length > 0);
    }

    // 5. Growing JQB: NEVER harvested before age >= 85; switches to fertilizer & surrounds with 8 Elderworts!
    for (const k of PLANT_KEYS) plants[k].unlocked = true;
    garden.plantsUnlockedN = 33; // Hold sacrifice for a moment
    garden.plot = empty6x6();
    garden.plot[1][1] = [22, 40]; // JQB (id 21 -> 22) age 40 < 85
    garden.soil = 4;
    harvests.length = 0;
    bot.tick(1000);
    assert.equal(harvests.length, 0);
    assert.equal(garden.soil, 1); // Fertilizer
    let surroundingElderworts = 0;
    for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            if (garden.plot[1 + dy][1 + dx][0] === 8) surroundingElderworts++; // elderwort id 7 -> 8
        }
    }
    assert.equal(surroundingElderworts, 8);

    // Mature JQB (age >= 85) -> harvested immediately!
    garden.plot[1][1] = [22, 85];
    bot.tick(1000);
    assert.ok(harvests.some(h => h.x === 1 && h.y === 1));

    // 6. One-time Sacrifice at 34/34 unlocked for Seedless to nay!
    garden.plot = empty6x6();
    garden.plantsUnlockedN = 34;
    bot.tick(1000);
    assert.equal(convertCalls, 1);
    assert.equal(achievs.has('Seedless to nay'), true);

    // Never sacrifices a second time even if 34/34 unlocked again!
    for (const k of PLANT_KEYS) plants[k].unlocked = true;
    garden.plantsUnlockedN = 34;
    bot.tick(1000);
    assert.equal(convertCalls, 1);

    // 7. Combo Grid (goldenClover + nursetulip on Clay once mature!)
    assert.equal(GardenManager.currentMode, 'Combo Grid');
    assert.equal(garden.plot[0][0][0], 6);  // goldenClover id 5 -> 6
    assert.equal(garden.plot[0][1][0], 17); // nursetulip id 16 -> 17
    assert.equal(garden.soil, 1);           // Fertilizer while growing
    for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) garden.plot[y][x][1] = 60;
    bot.tick(1000);
    assert.equal(garden.soil, 2);           // Clay once all mature!

    // 8. Auto-Freeze during Click Frenzy (and unfreeze after), but NEVER freeze if cheapcap is on plot!
    garden.plot[0][0] = [27, 20]; // cheapcap (id 26 -> 27)
    bot.game.buffs = { cf: { name: 'Click frenzy' } };
    bot.tick(1000);
    assert.equal(garden.freeze, 0); // Cheapcap guard blocked freeze!

    garden.plot[0][0] = [6, 60]; // Remove cheapcap
    bot.tick(1000);
    assert.equal(garden.freeze, 1); // Auto-froze!
    assert.equal(GardenManager.managedFreeze, true);

    bot.game.buffs = {};
    bot.tick(1000);
    assert.equal(garden.freeze, 0); // Unfroze after click burst ended!
    assert.equal(GardenManager.managedFreeze, false);
});

test('AscensionManager enforces Lucky 7s timing, safety caps (1.25x / 180s / 1e14), stock liquidation, wrinklers, Chocolate Egg, and free Debt evasion Loan 1', () => {
    const events = [];
    let pending = 3828; // currentPrestige=500 -> projected=4328 (0 sevens!)

    const luckyDigit = upgrade(501, 'Lucky digit', { bought: 0 });
    const chocEgg = upgrade(227, 'Chocolate egg', {
        basePrice: 10,
        buy() { this.bought = 1; events.push('chocEgg'); return true; }
    });
    const good = { id: 0, name: 'CRL', stock: 20, val: 10 };
    const market = {
        officeLevel: 2,
        goodsById: [good],
        sellGood(id, amt) { good.stock -= amt; events.push(`sellStock:${id}:${amt}`); },
        takeLoan(num) { events.push(`loan:${num}`); }
    };

    const bot = startBot({
        prestige: 500,
        cookies: 1000,
        cookiesReset: 0,
        cookiesEarned: 1000,
        dragonLevel: 15,
        dragonAura: 1,
        Has: name => name === 'Heavenly luck',
        HasAchiev: () => false,
        HowMuchPrestige: total => total > 0 ? pending : 0,
        CollectWrinklers() { events.push('collectWrinklers'); },
        UpdateWrinklers() { events.push('updateWrinklers'); },
        Ascend(bypass) { this.AscendTimer = 1; events.push(`ascend:${bypass}`); },
        Upgrades: { 'Lucky digit': luckyDigit, 'Chocolate egg': chocEgg },
        Objects: { Farm: { minigameLoaded: false }, Bank: { minigameLoaded: true, minigame: market } },
        ObjectsById: [building(0, 'Cursor', { amount: 10, sell(n) { this.amount -= n; events.push(`sellB:${n}`); } })]
    });
    bot.clickNode('bot-toggle-buy'); // Keep Cursor count fixed at 10 during Lucky 7s wait ticks
    const { AscensionManager } = bot.context.botModules;

    // 1. Projected 4328 has no '7' -> waits for Lucky digit!
    bot.tick(1000);
    assert.equal(events.length, 0);
    assert.equal(AscensionManager.pauseClickForLucky7s, false);

    // 2. Within 5 prestige of a matching '7' (500 + 3835 = 4335, +2 -> 4337) -> pauses clicking!
    pending = 3835;
    bot.tick(1000);
    assert.equal(events.length, 0);
    assert.equal(AscensionManager.pauseClickForLucky7s, true);

    // 3. Matches '7' (500 + 3837 = 4337) -> runs full cash-out sequence: stocks -> wrinklers -> chocEgg -> Loan 1 Debt evasion -> Ascend(1)!
    pending = 3837;
    bot.tick(1000);
    assert.deepEqual(events, [
        'sellStock:0:20',
        'collectWrinklers',
        'updateWrinklers',
        'sellB:10',
        'chocEgg',
        'loan:1',
        'ascend:1'
    ]);

    // 4. Safety caps: 1.25x target cap, 180s timeout cap, and >= 1e14 skip
    const bot2 = startBot({
        prestige: 500,
        Has: name => name === 'Heavenly luck',
        Upgrades: { 'Lucky digit': upgrade(501, 'Lucky digit', { bought: 0 }) }
    });
    const AM2 = bot2.context.botModules.AscensionManager;
    assert.equal(AM2.shouldWaitForLucky7s(500, 3828, 3827), true);
    // > 1.25x target -> stops waiting
    assert.equal(AM2.shouldWaitForLucky7s(500, Math.ceil(3827 * 1.25) + 10, 3827), false);
    // > 180s elapsed -> stops waiting
    assert.equal(AM2.shouldWaitForLucky7s(500, 3828, 3827), true);
    bot2.advance(181_000);
    assert.equal(AM2.shouldWaitForLucky7s(500, 3828, 3827), false);
    // >= 1e14 prestige -> returns 0 required sevens immediately
    assert.equal(AM2.getRequiredLuckySevens(1e14, 5e14), 0);
    // 7777-prefix band helper
    const band = AM2.findNearest7777Band(12_345_678);
    assert.ok(band >= 12_345_678 && String(band).includes('7777'));
});

test('WrinklerManager computes exact return multiplier, pops only minimum highest-sucked non-shiny wrinklers for same-tick purchase, and never pops shiny', () => {
    let updateWrinklersCalls = 0;
    const wrinklers = [
        { id: 0, phase: 2, close: 1, type: 1, sucked: 5000, hp: 3 }, // Shiny! Must NEVER be popped!
        { id: 1, phase: 2, close: 1, type: 0, sucked: 200, hp: 3 },
        { id: 2, phase: 2, close: 1, type: 0, sucked: 600, hp: 3 },  // Highest normal -> popped first
        { id: 3, phase: 2, close: 1, type: 0, sucked: 400, hp: 3 }   // Second highest -> not needed!
    ];
    const targetUpgrade = upgrade(99, 'Big Upgrade', { basePrice: 1000 });

    const bot = startBot({
        cookies: 200,
        wrinklers,
        Has: name => name === 'Sacrilegious corruption' || name === 'Wrinklerspawn',
        auraMult: name => name === 'Dragon Guts' ? 1 : 0,
        hasGod: name => name === 'scorn' ? 1 : 0, // Skruuia Diamond = 1.15x
        UpgradesInStore: [targetUpgrade],
        UpgradesById: { 99: targetUpgrade },
        UpdateWrinklers() {
            updateWrinklersCalls++;
            for (const w of this.wrinklers) {
                if (w.hp === 0 && w.sucked > 0) {
                    this.cookies += w.sucked * bot.context.botModules.WrinklerManager.getReturnMultiplier(w);
                    w.sucked = 0;
                    w.phase = 0;
                }
            }
        }
    });

    const { WrinklerManager } = bot.context.botModules;
    const expectedMult = 1.1 * 1.05 * 1.2 * 1.05 * 1.15;
    assert.ok(Math.abs(WrinklerManager.getReturnMultiplier(wrinklers[2]) - expectedMult) < 1e-12);
    assert.ok(Math.abs(WrinklerManager.getReturnMultiplier(wrinklers[0]) - expectedMult * 3) < 1e-12);

    // 200 bank + 600 * ~1.67 = ~1202 >= 1000 -> pops ONLY wrinkler #2 (1 wrinkler), calls UpdateWrinklers, and buys Big Upgrade same tick!
    bot.tick(1000);
    assert.equal(wrinklers[0].hp, 3); // Shiny untouched!
    assert.equal(wrinklers[1].hp, 3); // Kept compounding!
    assert.equal(wrinklers[2].hp, 0); // Popped highest non-shiny!
    assert.equal(wrinklers[3].hp, 3); // Kept compounding!
    assert.equal(updateWrinklersCalls, 1);
    assert.equal(targetUpgrade.bought, 1);
});

test('AchievementBooster unlocks Olden days, What\'s in a name, No time like the present, and holds/releases natural GC for Fading luck', () => {
    const earned = new Set();
    const menuHistory = [];
    const giftCodes = [];
    let bakeryPrompts = 0;

    const bot = startBot({
        cookies: 2e9,
        fps: 30,
        onMenu: 'stats',
        promptOn: 0,
        ascensionMode: 0,
        Has: name => name === 'Wrapping paper',
        HasAchiev: name => earned.has(name),
        ShowMenu(menu) { menuHistory.push(menu); this.onMenu = menu; },
        bakeryNamePrompt() { bakeryPrompts++; this.promptOn = 1; },
        ClosePrompt() { this.promptOn = 0; },
        redeemGiftCode(code) { giftCodes.push(code); earned.add('No time like the present'); }
    });
    bot.nodes.set('#oldenDays > div', { click() { earned.add('Olden days'); } });
    bot.nodes.set('promptOption0', { click() { earned.add("What's in a name"); bot.game.promptOn = 0; } });

    bot.tick(1000);

    assert.equal(earned.has('Olden days'), true);
    assert.deepEqual(menuHistory, ['log', 'stats']); // Opened log and restored previous menu!
    assert.equal(bakeryPrompts, 1);
    assert.equal(earned.has("What's in a name"), true);
    assert.equal(earned.has('No time like the present'), true);
    assert.equal(giftCodes.length, 1);
    assert.ok(Buffer.from(giftCodes[0], 'base64').toString('utf8').startsWith('MAIL|'));

    // Fading luck: holds single natural GC while life >= fps (30), releases to pop when life < 30!
    let gcPopped = 0;
    const natGc = { id: 7, type: 'golden', life: 90, pop() { gcPopped++; } };
    bot.game.shimmers = [natGc];
    bot.tick(100);
    assert.equal(gcPopped, 0); // Held while life >= 30!

    natGc.life = 20; // < 30 frames (< 1 second left!)
    bot.tick(100);
    assert.equal(gcPopped, 1); // Popped right before disappearing!
});

test('Optimizer enforces smart Lucky Reserve bypass/shrink, HUD progress uses price + reserve, bulk-buys 10x/100x safely, and discounts exact milestones', () => {
    const cursor = building(0, 'Cursor', {
        amount: 24, // 1 away from milestone 25!
        price: 100,
        storedCps: 1,
        storedTotalCps: 10,
        getPrice: () => 100,
        getSumPrice: n => n * 100
    });
    const prism = building(13, 'Prism', {
        amount: 10,
        price: 100,
        storedCps: 5,
        storedTotalCps: 50, // 50% of baseline 100 CpS!
        getPrice: () => 100,
        getSumPrice: n => n * 100
    });
    const obey = upgrade(60, 'Obey', { basePrice: 2_000_000, buildingTie1: prism, tier: 10, pool: '' });
    const unlocker = upgrade(61, 'Bingo center/Research facility', { basePrice: 2_000_000, pool: '' });
    const bigGenericUpg = upgrade(63, 'Massive boost', { basePrice: 2_000_000, pool: '' }); // +20% CpS -> bypasses Lucky Reserve!
    const mediumUpg = upgrade(62, 'Medium boost', { basePrice: 2_000_000, pool: '' }); // +8% CpS -> shrinks to single-Lucky (6000*100 = 600k)!

    const bot = startBot({
        cookies: 4_200_100, // Above Get lucky 42,000 * 100 = 4,200,000 reserve
        cookiesPs: 100,
        cookiesPsRaw: 100,
        computedMouseCps: 0,
        prestige: 500,
        Has: name => name === 'Get lucky',
        Objects: { Farm: { minigameLoaded: false }, Cursor: cursor, Prism: prism },
        ObjectsById: [],
        UpgradesInStore: [obey],
        UpgradesById: { 60: obey, 61: unlocker, 62: mediumUpg, 63: bigGenericUpg },
        CalculateGains() {
            let raw = 100;
            if (mediumUpg.bought) raw += 8;     // +8% (< 15%, >= 5%)
            if (bigGenericUpg.bought) raw += 20; // +20% (>= 15%)
            if (obey.bought) raw += 10;          // +10% (< 15%, tests buildingTie1 >= 10% share rule!)
            this.cookiesPsRaw = raw;
        }
    });
    const { Optimizer, Overlay } = bot.context.botModules;

    // 1. 2x building upgrade ('Obey') on >= 10% CpS building bypasses Lucky Reserve (reserveRequired === 0)
    const rObey = Optimizer.recommendNextPurchase();
    assert.equal(rObey.name, 'Obey');
    assert.equal(rObey.reserveRequired, 0);

    // 2. Generic upgrade adding >= 15% effective CpS bypasses Lucky Reserve (reserveRequired === 0)
    bot.game.UpgradesInStore = [bigGenericUpg];
    const rBig = Optimizer.recommendNextPurchase();
    assert.equal(rBig.name, 'Massive boost');
    assert.equal(rBig.reserveRequired, 0);

    // 3. Progression unlocker ('Bingo center/Research facility') bypasses Lucky Reserve
    bot.game.UpgradesInStore = [unlocker];
    const rUnlock = Optimizer.recommendNextPurchase();
    assert.equal(rUnlock.name, 'Bingo center/Research facility');
    assert.equal(rUnlock.reserveRequired, 0);

    // 4. >= 5% CpS upgrade shrinks reserve from 4.2M (42,000x) to 600k (6,000x single-Lucky)!
    bot.game.UpgradesInStore = [mediumUpg];
    const rMed = Optimizer.recommendNextPurchase();
    assert.equal(rMed.name, 'Medium boost');
    assert.equal(rMed.reserveRequired, 600_000);

    // 4. HUD progress bar uses target.price + reserveRequired (NOT cookies / target.price)!
    bot.game.cookies = 1_300_000; // 1.3M / (2M + 0.6M) = 50.0%
    Overlay.update(rMed);
    assert.equal(bot.nodes.get('bot-progress-fill').style.width, '50.0%');
    assert.ok(bot.nodes.get('stat-target-meta').innerText.includes('res)'));

    // 5. Milestone lookahead: Cursor at 24 (1 away from 25) gets lower score than identical building at 30
    const bAt24 = building(0, 'Farm', { amount: 24, price: 1000, storedCps: 1 });
    const bAt30 = building(1, 'Mine', { amount: 30, price: 1000, storedCps: 1 });
    bot.game.ObjectsById = [bAt24, bAt30];
    bot.game.UpgradesInStore = [];
    bot.game.CalculateGains = function() {
        this.cookiesPsRaw = 100 + bAt24.amount + bAt30.amount;
    };
    const rMile = Optimizer.recommendNextPurchase();
    assert.equal(rMile.name, 'Farm');

    // 6. Bulk-buy acceleration buys 100x when affordable, and refuses bulk when it would starve a queued high-priority upgrade!
    const bulkB = building(0, 'Cursor', {
        amount: 0,
        price: 10,
        storedCps: 1,
        getPrice: () => 10,
        getSumPrice: n => n * 10,
        buy(n) { bot.game.cookies -= n * 10; this.amount += n; }
    });
    const buyCalls = [];
    const origBuy = bulkB.buy.bind(bulkB);
    bulkB.buy = n => { buyCalls.push(n); origBuy(n); };

    bot.game.ObjectsById = [bulkB];
    bot.game.UpgradesInStore = [];
    bot.game.prestige = 0; // No reserve
    bot.game.cookies = 1500; // Affords 100x (1000) + 10x (100) chunks
    bot.tick(1000);
    assert.equal(buyCalls[0], 100);
    assert.equal(buyCalls[1], 10);
    assert.equal(bulkB.amount, 150);

    // Starvation guard: if bank=1100 and a high-priority Fortune upgrade costs 1000, must NOT bulk-buy 100x (cost 1000 -> leaves 100 < 1000)!
    const fortuneUpg = upgrade(77, 'Fortune #001', { basePrice: 1000, tier: 'fortune', unlocked: 1, bought: 0 });
    bot.game.UpgradesInStore = [fortuneUpg];
    bot.game.UpgradesById = { 77: fortuneUpg };
    bot.game.cookies = 1100;
    buyCalls.length = 0;
    bot.context.botModules.bot._executePurchaseStep({ type: 'building', id: 0, name: 'Cursor', price: 10, expectedRaw: 1, reserveRequired: 0 }, 10_000);
    assert.equal(buyCalls[0], 10); // Refused 100x (which would starve 1000 Fortune), bought 10x (leaving 1000)!
});

test('StockManager v8 enforces good.last same-tick lock, Fast Fall dump, Fast Rise ceiling ride, floor bounce, and Slow Rise d > 0', () => {
    const buys = [];
    const sells = [];
    const sameTickSold = { id: 0, name: 'CRL', val: 3, stock: 0, active: true, mode: 0, d: 0, last: 2 };  // Sold this tick -> no buy
    const sameTickBought = { id: 1, name: 'CHC', val: 200, stock: 5, active: true, mode: 4, d: -5, prev: 20, last: 1 }; // Bought this tick -> no sell
    const fastFallDump = { id: 2, name: 'BTR', val: 35, stock: 5, active: true, mode: 4, d: -3, prev: 30, last: 0 }; // Fast fall > prev*1.05 -> dump!
    const floorBounce = { id: 3, name: 'SUG', val: 4.5, stock: 0, active: true, mode: 2, d: -0.5, last: 0 }; // <= $5 & not Fast Fall -> buy!
    const slowRiseNegD = { id: 4, name: 'NUT', val: 30, stock: 0, active: true, mode: 1, d: -0.2, last: 0 }; // Slow rise but d <= 0 -> skip!

    const market = {
        brokers: 10,
        officeLevel: 5,
        goodsById: [sameTickSold, sameTickBought, fastFallDump, floorBounce, slowRiseNegD],
        getMaxBrokers: () => 10,
        getRestingVal: id => 10 + 10 * id,
        getGoodMaxStock: () => 50,
        buyGood(id, amt) { buys.push({ id, amt }); this.goodsById[id].stock += amt; },
        sellGood(id, amt) { sells.push({ id, amt }); this.goodsById[id].stock -= amt; }
    };

    const bot = startBot({
        cookies: 1e7,
        cookiesPsRaw: 10,
        cookiesPsRawHighest: 10,
        Objects: { Farm: { minigameLoaded: false }, Bank: { level: 1, minigameLoaded: true, minigame: market } }
    });

    bot.tick(1000);
    assert.deepEqual(sells.map(s => s.id), [2]); // Only fastFallDump sold; sameTickBought blocked by last===1
    assert.deepEqual(buys.map(b => b.id), [3]);  // Only floorBounce bought; sameTickSold blocked by last===2, slowRiseNegD blocked by d<=0
});

test('Zero-jitter 10ms/5ms click poller gates by Game.lastClick >= 20ms, tracks live Clicks/s HUD metric, and Perf Mode toggles & restores game prefs', () => {
    const addedClasses = new Set();
    const bot = startBot({
        lastClick: 10_000,
        cookieClicks: 0,
        prefs: {
            particles: 1, numbers: 1, fancy: 1, filters: 1,
            wobbly: 1, cursors: 1, animate: 1, focus: 1, timeout: 1
        },
        addClass(c) { addedClasses.add(c); },
        removeClass(c) { addedClasses.delete(c); },
        ClickCookie() {
            this.lastClick = bot.context.Date.now();
            this.cookieClicks++;
        }
    });

    const { bot: botCtrl, Settings } = bot.context.botModules;

    // 1. Starts at 10ms normal polling; switches to 5ms during Click frenzy burst, and back to 10ms after!
    assert.equal(botCtrl.clickIntervalMs, 10);
    bot.game.buffs = { cf: { name: 'Click frenzy' } };
    bot.tick(1000);
    assert.equal(botCtrl.clickIntervalMs, 5);

    // 2. Simulate 1 full second of 5ms ticks: Game.lastClick >= 20ms gate yields EXACTLY 50 registered clicks/s (zero wasted calls!)
    for (let step = 1; step <= 200; step++) {
        bot.advance(5);
        bot.tick(5);
    }
    assert.equal(bot.game.cookieClicks, 50);

    // Trigger HUD update and verify live Clicks/s metric reads 50/s!
    bot.game.buffs = {};
    bot.tick(1000);
    assert.equal(botCtrl.clickIntervalMs, 10);
    assert.equal(bot.nodes.get('stat-clicks-sec').innerText, '50/s');

    // 3. Perf Mode button disables all 9 perf prefs, adds noFancy/noFilters, saves setting, and restores on toggle OFF!
    bot.clickNode('bot-perf-btn');
    assert.equal(Settings.perfMode, true);
    for (const k of ['particles', 'numbers', 'fancy', 'filters', 'wobbly', 'cursors', 'animate', 'focus', 'timeout']) {
        assert.equal(bot.game.prefs[k], 0);
    }
    assert.equal(addedClasses.has('noFancy'), true);
    assert.equal(addedClasses.has('noFilters'), true);
    assert.equal(bot.nodes.get('bot-perf-btn').innerText, 'Perf: ON');

    bot.clickNode('bot-perf-btn');
    assert.equal(Settings.perfMode, false);
    for (const k of ['particles', 'numbers', 'fancy', 'filters', 'wobbly', 'cursors', 'animate', 'focus', 'timeout']) {
        assert.equal(bot.game.prefs[k], 1);
    }
    assert.equal(addedClasses.has('noFancy'), false);
    assert.equal(addedClasses.has('noFilters'), false);
    assert.equal(bot.nodes.get('bot-perf-btn').innerText, 'Perf: OFF');
});

test('GodzamokManager executes Wave 2+ multi-wave rebuy/re-sell during long Click Frenzy while Pantheon holds Godzamok until final wave', () => {
    let sells = 0;
    const farm = building(2, 'Farm', {
        amount: 60,
        storedTotalCps: 0,
        price: 10,
        getSumPrice: n => n * 10,
        buy(n) { bot.game.cookies -= n * 10; this.amount += n; },
        sell(n) { sells += n; this.amount -= n; }
    });
    const ruin = { id: 2, slot: 0, name: 'Godzamok' };
    const mother = { id: 8, slot: 1, name: 'Mokalsium' };
    const labor = { id: 6, slot: 2, name: 'Muridal' };
    const pantheon = {
        gods: { ruin, mother, labor },
        godsById: { 2: ruin, 8: mother, 6: labor },
        slot: [2, 8, 6],
        swaps: 2,
        dragging: false,
        slotHovered: -1,
        dragGod(g) { this.dragging = g; },
        hoverSlot(s) { this.slotHovered = s; },
        dropGod() {
            const targetSlot = this.slotHovered;
            const prevInTarget = this.slot[targetSlot];
            const prevSlot = this.dragging.slot;
            this.slot[targetSlot] = this.dragging.id;
            this.dragging.slot = targetSlot;
            if (prevSlot >= 0) {
                this.slot[prevSlot] = prevInTarget;
                if (prevInTarget >= 0) this.godsById[prevInTarget].slot = prevSlot;
            }
            this.dragging = false;
            this.swaps--;
        }
    };

    const bot = startBot({
        fps: 30,
        cookies: 1e9,
        cookiesPs: 1000,
        globalCpsMult: 1,
        hasGod: name => (name === 'ruin' && pantheon.slot[0] === 2) ? 1 : false,
        buffs: {
            f: { name: 'Frenzy', time: 1000 },
            cf: { name: 'Click frenzy', time: 25 * 30 } // 25s remaining >= 11s -> hold Godzamok for Wave 2!
        },
        Objects: { Farm: { minigameLoaded: false }, Temple: { minigameLoaded: true, minigame: pantheon } },
        ObjectsById: [building(0, 'Cursor'), building(1, 'Grandma'), farm]
    });

    const { GodzamokManager } = bot.context.botModules;

    // Wave 1 fires; because 25s CF remains without EF, Pantheon keeps Godzamok in Diamond!
    bot.tick(1000);
    assert.equal(GodzamokManager.waveCount, 1);
    assert.equal(farm.amount, 10);
    assert.equal(pantheon.slot[0], 2);

    // Devastation expires with 12s CF remaining and cheap rebuy (500 <= 5% of 1e9) -> Wave 2 rebuy + immediate re-sell!
    bot.game.buffs = {
        f: { name: 'Frenzy', time: 600 },
        cf: { name: 'Click frenzy', time: 12 * 30 }
    };
    bot.tick(1000);
    assert.equal(GodzamokManager.waveCount, 2);
    assert.equal(sells, 100); // Sold 50 twice!
    assert.equal(farm.amount, 10);

    // Once CF drops to final wave (9s < 11s) -> Pantheon swaps Mokalsium into Diamond!
    bot.game.buffs.cf.time = 9 * 30;
    bot.game.buffs.dev = { name: 'Devastation', time: 250 };
    bot.tick(1000);
    assert.equal(pantheon.slot[0], 8);
});

test('LumpManager auto-harvests ripe lumps, holds Caramelized lumps for cooldown reset, and unlocks Hexa-Cast #5 & #6', () => {
    let lumpClicks = 0;
    const hour = 3600 * 1000;
    const bot = startBot({
        lumpRipeAge: 23 * hour,
        lumpOverripeAge: 24 * hour,
        lumpCurrentType: 0, // Normal
        lumps: 0,
        prefs: { askLumps: 1 },
        canRefillLump: () => true,
        clickLump() {
            lumpClicks++;
            this.lumps++;
            this.lumpT = bot.context.Date.now();
        }
    });
    bot.advance(100_000_000);
    bot.game.lumpT = bot.context.Date.now() - (23.2 * hour);

    // Normal ripe lump harvested immediately with askLumps=0 safety restore
    bot.tick(1000);
    assert.equal(lumpClicks, 1);
    assert.equal(bot.game.prefs.askLumps, 1);
    assert.ok(bot.nodes.get('mod-lump').innerText.includes('h'));

    // Caramelized ripe lump with >2m before overripe AND refill ready -> held!
    bot.game.lumpCurrentType = 4;
    bot.game.lumpT = bot.context.Date.now() - (23.2 * hour);
    bot.tick(1000);
    assert.equal(lumpClicks, 1);
    assert.equal(bot.nodes.get('mod-lump').innerText, 'Ripe! (Caram)');

    // Test Hexa-Cast Caramelized synergy (#5 and #6 FtHoF!)
    const { Intelligence, GameBridge } = bot.context.botModules;
    const wizard = building(7, 'Wizard tower', {
        amount: 22,
        level: 1,
        price: 10,
        getPrice: () => 10,
        getSumPrice: n => n * 10,
        buy(n) { this.amount += n; },
        sell(n) { this.amount -= n; }
    });
    let casts = 0;
    const grimoire = {
        magic: 0,
        magicM: 22,
        spells: { 'hand of fate': { costMin: 10, costPercent: 0.6 } },
        computeMagicM() {
            const t = Math.max(wizard.amount, 1);
            this.magicM = Math.floor(4 + Math.pow(t, 0.6) + Math.log(t / 15 + 1) * 15);
            this.magic = Math.min(this.magicM, this.magic);
        },
        getSpellCost(s) { return Math.floor(s.costMin + this.magicM * s.costPercent); },
        castSpell() {
            const c = this.getSpellCost(this.spells['hand of fate']);
            if (this.magic < c) return false;
            this.magic -= c;
            casts++;
            return true;
        }
    };
    bot.game.lumps = 101;
    bot.game.Has = name => name === 'Sugar baking';
    bot.game.cookies = 1e9;
    bot.game.Objects['Wizard tower'] = Object.assign(wizard, { minigameLoaded: true, minigame: grimoire });
    bot.game.ObjectsById = [];
    bot.game.ObjectsById[7] = wizard;
    bot.game.refillLump = (n, cb) => { bot.game.lumps -= n; cb(); };
    const quadPlan = Intelligence.findQuadCastPlan(307, 1);
    const okHexa = Intelligence._tryHexaCastCaramelized(grimoire, quadPlan, wizard);
    assert.equal(okHexa, true);
    assert.equal(lumpClicks, 2); // Harvested Caramelized lump!
    assert.equal(casts, 2); // Cast #5 at t3=307 + #6 at t4=22!
    assert.equal(GameBridge.getLumps(), 101); // 101 + 1 harvested - 1 refill = 101 preserved!
});

test('Grimoire speedrun spells: Diminish Ineptitude rescue & blood frenzy flip, Stretch Time, Gambler Fever Dream, Spontaneous Edifice, Conjure Baked Goods', () => {
    const castSpells = [];
    const wizard = building(7, 'Wizard tower', { amount: 100, level: 1 });
    const topBldg = building(19, 'You', { amount: 100, locked: 0, price: 100, getPrice: () => 100 });
    const grimoire = {
        magic: 100,
        magicM: 100,
        spellsCastTotal: 0,
        spells: {
            'hand of fate': { costMin: 10, costPercent: 0.6 },
            'diminish ineptitude': { costMin: 5, costPercent: 0.2 },
            'stretch time': { costMin: 8, costPercent: 0.2 },
            "gambler's fever dream": { costMin: 3, costPercent: 0.05 },
            'spontaneous edifice': { costMin: 20, costPercent: 0.75 },
            'conjure baked goods': { costMin: 2, costPercent: 0.4 },
            "haggler's charm": { costMin: 10, costPercent: 0.1 }
        },
        getSpellCost(s) { return Math.floor(s.costMin + this.magicM * s.costPercent); },
        castSpell(s) {
            for (const [k, v] of Object.entries(this.spells)) {
                if (v === s) castSpells.push(k);
            }
            this.spellsCastTotal++;
            this.magic -= this.getSpellCost(s);
            return true;
        }
    };

    const bot = startBot({
        seed: 'grimoire_v9',
        cookies: 1e12,
        cookiesPs: 100,
        BuildingsOwned: 100,
        Objects: { Farm: { minigameLoaded: false }, 'Wizard tower': Object.assign(wizard, { minigameLoaded: true, minigame: grimoire }) },
        ObjectsById: [wizard, topBldg]
    });

    const { FtHoFPlanner, Intelligence } = bot.context.botModules;

    // 1. Diminish Ineptitude rescue: force offset 1 to fail -> rescued by forceAdept -> casts diminish ineptitude!
    let rescueOffset = -1;
    for (let s = 0; s < 500; s++) {
        grimoire.spellsCastTotal = s;
        const c0 = FtHoFPlanner.predictSpell(0, { gcOnScreen: 0 });
        const norm1 = FtHoFPlanner.predictSpell(1, { gcOnScreen: 0 });
        const adept1 = FtHoFPlanner.predictSpell(1, { forceAdept: true, gcOnScreen: 0 });
        const diOk = FtHoFPlanner.predictSpellSuccess(0, 0.15, 0);
        if (!c0.isHighValue && diOk && !norm1.isHighValue && (adept1.outcome === 'click frenzy' || adept1.outcome === 'building special')) {
            rescueOffset = s;
            break;
        }
    }
    assert.ok(rescueOffset >= 0);
    grimoire.spellsCastTotal = rescueOffset;
    assert.equal(Intelligence._tryDiminishIneptitudeBeforeFtHoF(grimoire, 0), true);
    assert.equal(castSpells[0], 'diminish ineptitude');

    // 2. Stretch Time casts once per Mega-Combo when offset 0 isn't high-value and 15% roll succeeds
    castSpells.length = 0;
    let safeS = 0;
    while (true) {
        grimoire.spellsCastTotal = safeS;
        if (FtHoFPlanner.predictSpellSuccess(0, 0.15) && !FtHoFPlanner.isOffset0HighValue(0)) break;
        safeS++;
    }
    grimoire.magic = 100;
    assert.equal(Intelligence._tryStretchTimeOnMegaCombo(grimoire, { isMegaCombo: true }), true);
    assert.equal(castSpells[0], 'stretch time');
    // Second call on same combo returns false (cast only once per combo)
    assert.equal(Intelligence._tryStretchTimeOnMegaCombo(grimoire, { isMegaCombo: true }), false);

    // 3. Spontaneous Edifice casts when top building < 400 and no combo in 0..2
    castSpells.length = 0;
    while (FtHoFPlanner.findNearestHighValueOffset(2) >= 0 || !FtHoFPlanner.predictSpellSuccess(0, 0.15)) {
        grimoire.spellsCastTotal++;
    }
    grimoire.magic = 100;
    assert.equal(Intelligence._trySpontaneousEdifice(grimoire), true);
    assert.equal(castSpells[0], 'spontaneous edifice');
    topBldg.amount = 400;
    grimoire.magic = 100;
    assert.equal(Intelligence._trySpontaneousEdifice(grimoire), false); // Disabled at >= 400!

    // 4. Conjure Baked Goods fires during F+BS when FtHoF has no combo and bank >= 12000 * cps
    castSpells.length = 0;
    grimoire.magic = 50; // Enough for CBG (cost 42)
    bot.game.buffs = { f: { name: 'Frenzy' }, bs: { name: 'High-five', type: { name: 'building buff' }, arg2: 0 } };
    bot.tick(1000);
    assert.ok(castSpells.includes('conjure baked goods'));

    // 5. Gambler's Fever Dream fires when nearest HV >= 2 and deterministic v2.058 GFD prediction (0.50 floor) is safe
    castSpells.length = 0;
    bot.game.buffs = {};
    topBldg.amount = 400; // Skip Spontaneous Edifice
    grimoire.magic = 100;
    for (let guard = 0; guard < 500 && (!FtHoFPlanner.predictGFD(0, { grimoire }).isSafeBurn || (FtHoFPlanner.findNearestHighValueOffset(25) >= 0 && FtHoFPlanner.findNearestHighValueOffset(25) < 2)); guard++) {
        grimoire.spellsCastTotal++;
    }
    bot.tick(1000);
    assert.ok(castSpells.includes("gambler's fever dream"));
});

test('DragonManager spawns free natural GCs via Dragon Orbs when idle and bot protects Click Frenzy against Dragonflight', () => {
    const highest = building(1, 'You', {
        amount: 30,
        price: 100,
        getPrice: () => 100,
        buy(n) { bot.game.cookies -= n * 100; this.amount += n; },
        sell(n) {
            this.amount -= n;
            // Simulating Dragon Orbs spawning a GC on sell when DragonOrbs aura (19) is equipped!
            if (bot.game.dragonAura === 19 || bot.game.dragonAura2 === 19) {
                bot.game.shimmers.push({ id: 777, type: 'golden', spawnLead: 1, popped: false, pop() { this.popped = true; } });
            }
        }
    });

    const bot = startBot({
        seed: 'orbs9',
        fps: 30,
        cookies: 1e9,
        cookiesPs: 100,
        BuildingsOwned: 130,
        dragonLevel: 27,
        dragonAura: 15,
        dragonAura2: 1,
        auraMult: name => (name === 'Dragonflight' && (bot.game.dragonAura === 10 || bot.game.dragonAura2 === 10)) ? 1 : 0,
        shimmers: [],
        Objects: { Farm: { minigameLoaded: false } },
        ObjectsById: [building(0, 'Cursor', { amount: 100 }), highest]
    });

    const { FtHoFPlanner } = bot.context.botModules;
    let hvOff = 0;
    while (!FtHoFPlanner.predictSpell(hvOff, { seed: 'orbs9', spellsCastTotal: 0, seasonShift: false, gcOnScreen: 0, buildingsOwned: 130 }).isHighValue) {
        hvOff++;
    }
    bot.game.Objects['Wizard tower'] = {
        id: 7, amount: 300, level: 1, minigameLoaded: true,
        minigame: { magic: 80, magicM: 80, spellsCastTotal: hvOff, spells: {} }
    };

    // Idle (0 buffs, 0 GCs, queue ready, top >= 25, price <= 1% bank) -> pulses Dragon Orbs & spawns GC!
    bot.tick(1000);
    assert.equal(bot.game.shimmers.length, 1);
    assert.equal(highest.amount, 30);

    // Dragonflight protection: active Click frenzy (> 5s left) + Dragonflight aura -> holds natural GC, still pops Reindeer!
    bot.game.dragonAura2 = 10; // Dragonflight
    bot.game.buffs = { 'Click frenzy': { name: 'Click frenzy', time: 20 * 30 } };
    let natPop = 0;
    let deerPop = 0;
    bot.game.shimmers = [
        { id: 801, type: 'golden', spawnLead: 1, pop() { natPop++; } },
        { id: 802, type: 'reindeer', spawnLead: 1, pop() { deerPop++; } }
    ];
    bot.tick(100);
    assert.equal(natPop, 0);
    assert.equal(deerPop, 1);
});

test('GardenManager blocks expensive CpS-scaled planting during 7x Frenzy and supports Garden Mode cycling', () => {
    let plantCalls = 0;
    const garden = {
        plants: {
            bakerWheat: { id: 0, key: 'bakerWheat', cost: 1, costM: 5, unlocked: 1, mature: 8, noContam: false },
            whiskerbloom: { id: 24, key: 'whiskerbloom', cost: 20, costM: 1e6, unlocked: 1, mature: 60, noContam: false },
            goldenClover: { id: 5, key: 'goldenClover', cost: 40, costM: 1e6, unlocked: 1, mature: 55, noContam: false },
            nursetulip: { id: 25, key: 'nursetulip', cost: 40, costM: 1e6, unlocked: 1, mature: 45, noContam: false }
        },
        plantsById: [],
        plot: Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => [0, 0])),
        plotLimits: [[0, 0, 6, 6]],
        seedSelected: -1,
        freeze: 0,
        soil: 0,
        nextSoil: 0,
        getTile(x, y) { return this.plot[y][x]; },
        useTool(id, x, y) { this.plot[y][x] = [id + 1, 0]; plantCalls++; }
    };
    garden.plantsById[0] = garden.plants.bakerWheat;
    garden.plantsById[5] = garden.plants.goldenClover;
    garden.plantsById[24] = garden.plants.whiskerbloom;
    garden.plantsById[25] = garden.plants.nursetulip;

    const bot = startBot({
        cookies: 1e9,
        cookiesPs: 700,
        cookiesPsRaw: 100,
        buffs: { f: { name: 'Frenzy', multCpS: 7 } },
        Objects: { Farm: { id: 2, amount: 10, level: 9, minigameLoaded: true, minigame: garden } }
    });

    const { GardenManager, Settings } = bot.context.botModules;
    assert.equal(GardenManager.isExpensiveToPlant(garden.plants.whiskerbloom), true); // cost 20 >= 15 & cps > raw * 1.1
    assert.equal(GardenManager.isExpensiveToPlant(garden.plants.bakerWheat), false);

    // Cycle Garden Mode to Whiskerbloom via UI button: blocked during 7x Frenzy!
    bot.clickNode('bot-garden-btn'); // breed
    bot.clickNode('bot-garden-btn'); // combo
    bot.clickNode('bot-garden-btn'); // whiskerbloom
    assert.equal(Settings.gardenMode, 'whiskerbloom');
    assert.equal(bot.nodes.get('bot-garden-btn').innerText, 'Gdn: Whisk');

    bot.tick(1000);
    assert.equal(plantCalls, 0); // Blocked by buff-safe guard!

    // Once Frenzy ends (even if 48h Loan 3 +20% CpS is still active) -> plants Whiskerbloom immediately!
    bot.game.buffs = { l3: { name: 'Loan 3', multCpS: 1.2 } };
    bot.game.cookiesPs = 120;
    assert.equal(GardenManager.isExpensiveToPlant(garden.plants.whiskerbloom), false);
    bot.tick(1000);
    assert.ok(plantCalls > 0);
});

test('AscensionManager equips Skruuia before wrinkler cash-out, jumps to 10x scaling at 0 remaining HU, and supports Endless Cycle', () => {
    const calls = [];
    const scorn = { id: 4, slot: -1, name: 'Skruuia' };
    const pantheon = {
        gods: { scorn },
        godsById: { 4: scorn },
        slot: [-1, -1, -1],
        swaps: 1,
        dragging: false,
        slotHovered: -1,
        dragGod(g) { this.dragging = g; },
        hoverSlot(s) { this.slotHovered = s; },
        dropGod() {
            const targetSlot = this.slotHovered;
            this.slot[targetSlot] = this.dragging.id;
            this.dragging.slot = targetSlot;
            this.dragging = false;
            this.swaps--;
            calls.push(`skruuia:slot${targetSlot}`);
        }
    };

    const huAllBought = upgrade(10, 'Legacy', { pool: 'prestige', bought: 1 });
    const bot = startBot({
        prestige: 1e9,
        wrinklers: [{ id: 0, phase: 2, sucked: 5000, type: 0 }],
        CollectWrinklers() { calls.push('collectWrinklers'); },
        UpdateWrinklers() { calls.push('updateWrinklers'); },
        Ascend(force) { calls.push(`ascend:${force}`); },
        Upgrades: { Legacy: huAllBought },
        UpgradesById: [huAllBought],
        Objects: { Farm: { minigameLoaded: false }, Temple: { minigameLoaded: true, minigame: pantheon } }
    });

    const { AscensionManager, Settings } = bot.context.botModules;

    // 1. 0 remaining HU -> 10x deep endgame target!
    assert.equal(AscensionManager.getRemainingHeavenlyCount(), 0);
    assert.equal(AscensionManager.getTargetHC(), 1e10);

    // 2. Skruuia swapped to Diamond BEFORE CollectWrinklers!
    AscensionManager.performPreAscensionCashOut();
    const idxSkruuia = calls.indexOf('skruuia:slot0');
    const idxCollect = calls.indexOf('collectWrinklers');
    assert.ok(idxSkruuia >= 0 && idxCollect > idxSkruuia);

    // 3. Endless Cycle button sets target to 1 HC and triggers instant ascend!
    bot.clickNode('bot-endless-btn');
    assert.equal(Settings.endlessCycle, true);
    assert.equal(bot.nodes.get('bot-endless-btn').innerText, 'Endless: ON');
    assert.equal(AscensionManager.getTargetHC(), 1);
});

test('Overlay v9.0 displays live multiplier badge, FtHoF Queue Strip, Best Combo, and Orbs toggle', () => {
    const bot = startBot({
        cookiesPs: 5e6,
        cookiesPsRaw: 1000,
        buffs: {
            f: { name: 'Frenzy', multCpS: 7 },
            cf: { name: 'Click frenzy', multClick: 777 }
        }
    });
    const { Settings } = bot.context.botModules;

    bot.tick(1000);
    assert.ok(bot.nodes.get('bot-phase-badge').innerText.includes('×'));
    assert.ok(bot.nodes.get('mod-best-combo').innerText.includes('×'));
    assert.equal(bot.nodes.get('bot-orbs-btn').innerText, 'Orbs: ON');
    bot.clickNode('bot-orbs-btn');
    assert.equal(Settings.dragonOrbs, false);
    assert.equal(bot.nodes.get('bot-orbs-btn').innerText, 'Orbs: OFF');
});

test('GardenManager auto-unfreezes stale frozen gardens across reloads and only freezes click bursts when Nursetulip is planted', () => {
    const PLANT_KEYS = [
        'bakerWheat', 'thumbcorn', 'cronerice', 'gildmillet', 'clover', 'goldenClover',
        'shimmerlily', 'elderwort', 'bakeberry', 'chocoroot', 'whiteChocoroot',
        'whiteMildew', 'brownMold', 'meddleweed', 'whiskerbloom', 'chimerose',
        'nursetulip', 'drowsyfern', 'wardlichen', 'keenmoss', 'queenbeet',
        'queenbeetLump', 'duketater', 'crumbspore', 'doughshroom', 'glovemorel',
        'cheapcap', 'foolBolete', 'wrinklegill', 'greenRot', 'shriekbulb',
        'tidygrass', 'everdaisy', 'ichorpuff'
    ];
    const plants = {};
    const plantsById = [];
    PLANT_KEYS.forEach((key, id) => {
        const p = { id, key, name: key, mature: 50, unlocked: key === 'bakerWheat' || key === 'nursetulip' };
        plants[key] = p;
        plantsById[id] = p;
    });
    const plot = Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => [0, 0]));
    plot[0][0] = [1, 10]; // Baker's wheat only (no Nursetulip!)

    const garden = {
        soil: 0,
        nextSoil: 0,
        freeze: 1, // Stale frozen plot left from prior reload (managedFreeze === false!)
        plantsN: 34,
        plantsUnlockedN: 2,
        soils: { dirt: { id: 0, req: 0 }, fertilizer: { id: 1, req: 50 } },
        plot,
        plants,
        plantsById,
        isTileUnlocked: () => true,
        getCost: () => 10,
        harvest(x, y) { this.plot[y][x] = [0, 0]; },
        useTool(seedId, x, y) { this.plot[y][x] = [seedId + 1, 0]; }
    };

    const bot = startBot({
        cookies: 1e9,
        Objects: { Farm: { id: 2, amount: 350, level: 10, minigameLoaded: true, minigame: garden } }
    });
    bot.nodes.set('gardenTool-2', { click() { garden.freeze = garden.freeze ? 0 : 1; } });

    // 1. Stale frozen garden is automatically unfrozen outside click bursts!
    bot.tick(1000);
    assert.equal(garden.freeze, 0);

    // 2. Click Frenzy WITHOUT Nursetulip must NOT freeze (preserves Baker's Wheat / Whiskerbloom!)
    bot.game.buffs = { cf: { name: 'Click frenzy' } };
    bot.tick(1000);
    assert.equal(garden.freeze, 0);

    // 3. Click Frenzy WITH Nursetulip DOES auto-freeze, then unfreezes when burst ends!
    garden.plot[0][1] = [17, 50]; // nursetulip (id 16 -> 17)
    bot.tick(1000);
    assert.equal(garden.freeze, 1);

    bot.game.buffs = {};
    bot.tick(1000);
    assert.equal(garden.freeze, 0);
});

test('AchievementBooster unlocks No time like the present via real v2.058 promptGiftRedeem/#giftCode, In her likeness via YouCustomizer, and holds 4 GCs for Four-leaf cookie', () => {
    const earned = new Set();
    let promptGiftCalls = 0;
    const giftInput = { value: '', events: [], dispatchEvent(e) { this.events.push(e.type); } };

    const genes = Array.from({ length: 7 }, (_, i) => ({ id: `g${i}`, n: i }));
    const currentGenes = [0, 0, 0, 0, 0, 0, 0];
    const youCustomizer = {
        genes,
        currentGenes,
        offsetGene(id, off) {
            const idx = Number(id.slice(1));
            currentGenes[idx] = (currentGenes[idx] + off + 15) % 15;
            if (currentGenes[0] === 9 && currentGenes[1] === 1 && currentGenes[3] === 2 &&
                currentGenes[5] === 2 && currentGenes[6] === 0) {
                earned.add('In her likeness');
            }
        }
    };

    const bot = startBot({
        cookies: 2e9,
        fps: 30,
        promptOn: 0,
        ascensionMode: 0,
        Has: name => name === 'Wrapping paper',
        HasAchiev: name => earned.has(name),
        Objects: { You: { id: 19, name: 'You', amount: 10 } },
        YouCustomizer: youCustomizer,
        promptGiftRedeem() { promptGiftCalls++; this.promptOn = 1; },
        ClosePrompt() { this.promptOn = 0; }
    });
    bot.nodes.set('giftCode', giftInput);
    bot.nodes.set('promptOption0', {
        click() {
            const decoded = Buffer.from(giftInput.value, 'base64').toString('utf8');
            if (decoded.startsWith('MAIL|')) {
                earned.add('No time like the present');
                bot.game.promptOn = 0;
            }
        }
    });

    bot.tick(1000);
    assert.equal(promptGiftCalls, 1);
    assert.equal(earned.has('No time like the present'), true);
    assert.equal(earned.has('In her likeness'), true);
    assert.deepEqual(currentGenes, [0, 0, 0, 0, 0, 0, 0]); // Restored original clone genes!

    // Four-leaf cookie: briefly holds popping when 4 golden cookies are simultaneously on screen
    let popped = 0;
    const mkGc = id => ({ id, type: 'golden', life: 300, pop() { popped++; } });
    bot.game.shimmers = [mkGc(1), mkGc(2), mkGc(3), mkGc(4)];
    bot.tick(100);
    assert.equal(popped, 0); // Held briefly so Game.Win('Four-leaf cookie') can fire!
});

test('StockManager 500-stock completion sweep and AscensionManager Stock profit hold protect Liquid/Gaseous assets', () => {
    const earned = new Set();
    const buys = [];
    let ascendCalls = 0;

    const goodsById = Array.from({ length: 4 }, (_, id) => ({
        id,
        name: `Good${id}`,
        val: 40,
        stock: 0,
        active: true,
        mode: 0,
        last: 0
    }));
    const market = {
        officeLevel: 5,
        brokers: 100,
        profit: 5_700_000,
        goodsById,
        getGoodMaxStock: () => 1000,
        getRestingVal: () => 50,
        buyGood(id, qty) {
            const g = goodsById[id];
            g.stock += qty;
            g.last = 1;
            buys.push({ id, qty });
            if (goodsById.every(x => x.stock >= 100)) earned.add('Rookie numbers');
            if (goodsById.every(x => x.stock >= 500)) earned.add('No nobility in poverty');
        },
        sellGood() {}
    };

    const bot = startBot({
        cookies: 1e15,
        cookiesPsRawHighest: 1000,
        prestige: 1000,
        cookiesReset: 1e21,
        cookiesEarned: 1e30,
        HowMuchPrestige: c => Math.floor(Math.pow(c / 1e12, 1 / 3)),
        HasAchiev: name => earned.has(name),
        Ascend() { ascendCalls++; },
        Objects: { Bank: { id: 5, name: 'Bank', amount: 500, level: 3, minigameLoaded: true, minigame: market } }
    });

    const { AscensionManager, Settings } = bot.context.botModules;

    // 1. At $5.7M profit (holding for Liquid assets), 500-stock sweep is DEFERRED so M.profit doesn't dip, and Auto-Ascend is HELD!
    bot.tick(1000);
    assert.equal(ascendCalls, 0);
    assert.equal(buys.length, 0);
    assert.ok(AscensionManager.getStockAscensionHold());
    assert.ok(bot.nodes.get('stat-ascend-meta').innerText.includes('Hold Liquid'));

    // 2. Once Liquid assets is earned ($10.5M, Gaseous OFF), sweep unlocks both 100/500-stock achievements and Auto-Ascend proceeds!
    market.profit = 10_500_000;
    earned.add('Liquid assets');
    assert.equal(AscensionManager.getStockAscensionHold(), null);
    bot.tick(1000);
    assert.equal(earned.has('Rookie numbers'), true);
    assert.equal(earned.has('No nobility in poverty'), true);
    assert.equal(buys.length, 4);
    assert.equal(ascendCalls, 1);

    // 4. Turning on Gaseous toggle holds up to $31.536M when Gaseous assets is locked!
    bot.clickNode('bot-gaseous-btn');
    assert.equal(Settings.gaseousGoal, true);
    assert.ok(AscensionManager.getStockAscensionHold()?.label === 'Gaseous');
});

test('LumpManager Hand-picked & Dragon Curve harvest swap, GrandmaManager Sweetmeats pledge window, and Repeat Garden Sacrifice', () => {
    const earned = new Set();
    let lumpClicks = 0;
    let pledgeBuys = 0;
    let convertCalls = 0;
    const now = Date.now();

    const buildings = Array.from({ length: 12 }, (_, id) => building(id, `B${id}`, {
        amount: 500,
        level: id === 0 ? 12 : 3,
        getPrice: () => 1e6
    }));
    const huBought = upgrade(1, 'Legacy', { pool: 'prestige', bought: 1 });
    const elderPact = upgrade(2, 'Elder Pact', { bought: 1 });
    const elderPledge = upgrade(3, 'Elder Pledge', {
        unlocked: 1,
        bought: 0,
        basePrice: 100,
        buy() { pledgeBuys++; return 1; }
    });
    const sacPins = upgrade(4, 'Sacrificial rolling pins', { bought: 1 });

    const garden = {
        soil: 0,
        nextSoil: 0,
        freeze: 0,
        plantsN: 34,
        plantsUnlockedN: 34,
        soils: { dirt: { id: 0, req: 0 } },
        plot: Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => [0, 0])),
        plants: {},
        plantsById: [],
        isTileUnlocked: () => true,
        convert() { convertCalls++; this.plantsUnlockedN = 1; }
    };
    buildings[2].minigameLoaded = true;
    buildings[2].minigame = garden;
    earned.add('Seedless to nay'); // Already sacrificed once!

    const bot = startBot({
        cookies: 1e15,
        lumps: 100,
        lumpT: 1,
        lumpMatureAge: 72_000_000,
        lumpRipeAge: 82_800_000,
        lumpOverripeAge: 86_400_000,
        lumpCurrentType: 0, // Normal lump
        pledgeT: 0,
        dragonLevel: 27,
        dragonAura: 15,
        dragonAura2: 1,
        dragonLevels: Array.from({ length: 28 }, (_, i) => ({ name: `Lv${i}` })),
        dragonAuras: {
            1: { name: 'Breath of Milk' },
            15: { name: 'Radiant Appetite' },
            18: { name: 'Reality Bending' },
            20: { name: "Dragon's Curve" }
        },
        SetDragonAura(aura, slot) {
            if (slot === 0) this.dragonAura = aura;
            else this.dragonAura2 = aura;
        },
        clickLump() { lumpClicks++; earned.add('Hand-picked'); },
        Has: name => name === 'Elder Pact' || name === 'Sacrificial rolling pins',
        HasAchiev: name => earned.has(name),
        Upgrades: { Legacy: huBought, 'Elder Pact': elderPact, 'Elder Pledge': elderPledge, 'Sacrificial rolling pins': sacPins },
        UpgradesById: [huBought, elderPact, elderPledge, sacPins],
        Objects: { Farm: buildings[2] },
        ObjectsById: buildings
    });

    bot.advance(100_000_000);
    const simNow = bot.context.Date.now();
    bot.game.lumpT = simNow - 75_000_000; // Mature (75M >= 72M), NOT ripe (< 82.8M)

    // 1. Hand-picked clicks mature normal lump + swaps Dragon's Curve before clicking!
    bot.tick(1000);
    assert.equal(lumpClicks, 1);
    assert.equal(earned.has('Hand-picked'), true);
    assert.equal(bot.game.dragonAura, 20); // Dragon's Curve equipped for harvest roll!

    // 2. Repeat Garden Sacrifice triggers at 34/34 even AFTER Seedless to nay when all HU owned & buildings < Lv10!
    assert.equal(convertCalls, 1);

    // 3. Sweetmeats window: skips Elder Pledge when lump is within 65m of ripening, renews when > 65m away!
    pledgeBuys = 0;
    bot.game.lumpT = bot.context.Date.now() - 80_000_000; // 2.8M ms (~46m) to ripe -> inside 65m Sweetmeats window!
    bot.tick(1000);
    assert.equal(pledgeBuys, 0);

    bot.game.lumpT = bot.context.Date.now() - 10_000_000; // Far from ripe -> resumes pure Golden Cookie Elder Pledge!
    bot.tick(1000);
    assert.equal(pledgeBuys, 1);

    // 4. Completion UI readout & toggle work cleanly
    assert.equal(bot.nodes.get('bot-complete-btn').innerText, 'Complete: ON');
    bot.clickNode('bot-complete-btn');
    assert.equal(bot.nodes.get('bot-complete-btn').innerText, 'Complete: OFF');
});

test('Endgame combo protection: blocks FtHoF/Loans during severe Loan interest debuffs, gates solo Frenzy in deep endgame, protects expensive buildings from Godzamok & Dragon aura bleeding', () => {
    const loansTaken = [];
    const castSpells = [];
    const wizard = building(7, 'Wizard tower', {
        amount: 500, level: 3, price: 1e61, getPrice: () => 1e61,
        minigameLoaded: true,
        minigame: {
            magic: 100, magicM: 100, spellsCastTotal: 0,
            spells: {
                'hand of fate': { name: 'Force the Hand of Fate', costMin: 10, costPercent: 0.6 },
                "haggler's charm": { name: "Haggler's Charm", costMin: 10, costPercent: 0.1 }
            },
            castSpell(spell) { castSpells.push(spell.name); return true; }
        }
    });
    const farm = building(2, 'Farm', { amount: 900, storedTotalCps: 0, price: 1e60, getPrice: () => 1e60 });
    const prism = building(13, 'Prism', { amount: 750, storedTotalCps: 0, price: 1e63, getPrice: () => 1e63 });
    const you = building(19, 'You', { amount: 600, storedTotalCps: 1e55, price: 5e62, getPrice: () => 5e62, sacrifice(n) { this.amount -= n; } });

    const objectsById = [];
    objectsById[2] = farm;
    objectsById[7] = wizard;
    objectsById[13] = prism;
    objectsById[19] = you;

    const bot = startBot({
        seed: 'eyhtp',
        season: 'fools',
        prestige: 2e17,
        cookies: 1e61,
        cookiesEarned: 4.5e66,
        cookiesPs: 1e56,
        cookiesPsRaw: 1e56,
        cookiesPsRawHighest: 1e56,
        globalCpsMult: 1,
        dragonLevel: 27,
        dragonAura: 15, // Radiant Appetite
        dragonAura2: 3, // Elder Battalion
        BuildingsOwned: 2750,
        hasGod: name => name === 'ruin' ? 1 : false,
        Objects: {
            'Wizard tower': wizard,
            Bank: { id: 5, amount: 900, minigameLoaded: true, minigame: { officeLevel: 5, takeLoan: n => loansTaken.push(n) } }
        },
        ObjectsById: objectsById
    });

    // Align wizard.minigame.spellsCastTotal to a Click Frenzy slot for seed 'eyhtp' + fools (460 is Click Frenzy!)
    wizard.minigame.spellsCastTotal = 460;
    const { Intelligence, ComboManager, GodzamokManager, DragonManager } = bot.context.botModules;

    // 1. Severe Loan 1 interest (-75%) blocks FtHoF even on stacked Frenzy + Building Special AND blocks taking new Loans!
    bot.game.buffs = {
        f: { name: 'Frenzy', multCpS: 7 },
        bs: { name: 'High-five', type: { name: 'building buff' }, arg2: 0, multCpS: 80 },
        l1i: { name: 'Loan 1 (interest)', multCpS: 0.25 }
    };
    assert.equal(ComboManager.getComboState().hasSevereCpsDebuff, true);
    assert.equal(Intelligence._shouldCastIntoNaturalBuffs(wizard.minigame, true, false, true), false);

    bot.game.buffs.cf = { name: 'Click frenzy', multClick: 777 };
    ComboManager.tick();
    assert.deepEqual(loansTaken, []); // Never takes Loan 2 while Loan 1 interest is active!

    // 2. Deep-endgame stacked-buff gating: solo Frenzy (no BS/DH) holds Click Frenzy instead of wasting it!
    bot.game.buffs = { f: { name: 'Frenzy', multCpS: 7 } };
    assert.equal(ComboManager.getComboState().hasSevereCpsDebuff, false);
    assert.equal(Intelligence._shouldCastIntoNaturalBuffs(wizard.minigame, true, false, false), false);

    // Once Natural Frenzy + Building Special stack (with no severe debuff) -> fires immediately!
    bot.game.buffs = {
        f: { name: 'Frenzy', multCpS: 7 },
        bs: { name: 'High-five', type: { name: 'building buff' }, arg2: 0, multCpS: 80 }
    };
    assert.equal(Intelligence._shouldCastIntoNaturalBuffs(wizard.minigame, true, false, true), true);

    // 3. Godzamok cost guard: on Mega-Combo with 1e61 bank, sells core Farm (rebuy ~6.67e60) but PROTECTS expensive non-core Prism (rebuy ~6.67e63 >> 50% bank)!
    bot.game.buffs = {
        f: { name: 'Frenzy', multCpS: 7 },
        bs: { name: 'High-five', type: { name: 'building buff' }, arg2: 0, multCpS: 80 },
        cf: { name: 'Click frenzy', multClick: 777 }
    };
    GodzamokManager.isActive = false;
    GodzamokManager.executeSell(bot.game.buffs);
    assert.equal(farm.amount, 10);   // Core target sold for Godzamok boost
    assert.equal(prism.amount, 750); // Expensive high-tier Prism protected!

    // 4. Dragon low-bank sacrifice protection: when You costs 5e62 (> 20% of 1e61 bank), Combo-Hunting swap does NOT sacrifice You!
    bot.game.buffs = {};
    DragonManager.tick();
    assert.equal(you.amount, 600);
    assert.deepEqual(new Set([bot.game.dragonAura, bot.game.dragonAura2]), new Set([15, 3]));
});

test('v9.2.0 REA-verified upgrades: GFD 0.50 floor predictor, Fortune GC hold, Cyclius/Rigidel Pantheon, Cursed Finger free garden, and Cursor Lv20 Luminous gloves', () => {
    let tickerClicks = 0;
    let pledgeBought = 0;
    const grimoire = {
        magic: 100,
        magicM: 100,
        spellsCastTotal: 10,
        spells: {
            "gambler's fever dream": { costMin: 3, costPercent: 0.05 },
            "haggler's charm": { costMin: 10, costPercent: 0.1 },
            'conjure baked goods': { costMin: 2, costPercent: 0.4 },
            'hand of fate': { costMin: 10, costPercent: 0.6 },
            'spontaneous edifice': { costMin: 20, costPercent: 0.75 },
            'stretch time': { costMin: 8, costPercent: 0.2 },
            'diminish ineptitude': { costMin: 5, costPercent: 0.2 },
            'resurrect abomination': { costMin: 20, costPercent: 0.1 }
        },
        getSpellCost(sp) { return Math.floor((sp.costMin || 0) + this.magicM * (sp.costPercent || 0)); },
        castSpell() { return true; }
    };

    const slotted = [];
    const pantheon = {
        swaps: 3,
        slot: [2, 8, 9],
        gods: {
            ruin: { id: 2, name: 'Godzamok' },
            mother: { id: 8, name: 'Mokalsium' },
            labor: { id: 9, name: 'Muridal' },
            ages: { id: 4, name: 'Cyclius' },
            order: { id: 10, name: 'Rigidel' }
        },
        dragGod(god) { this._dragged = god; },
        hoverSlot(idx) { this._hover = idx; },
        dropGod() {
            if (this._dragged && typeof this._hover === 'number') {
                this.slot[this._hover] = this._dragged.id;
                slotted.push({ god: this._dragged.name, slot: this._hover });
                this.swaps--;
            }
        }
    };

    const cursor = building(0, 'Cursor', { amount: 500, level: 12, levelUp() { this.level++; bot.game.lumps -= this.level; } });
    const farm = building(2, 'Farm', { amount: 500, level: 10, levelUp() { this.level++; } });
    const temple = building(6, 'Temple', { amount: 500, level: 10, minigameLoaded: true, minigame: pantheon });
    const wizard = building(7, 'Wizard tower', { amount: 500, level: 10, minigameLoaded: true, minigame: grimoire });

    const bot = startBot({
        seed: 'rea92',
        cookies: 1e30,
        cookiesPs: 0, // Cursed finger active!
        cookiesPsRaw: 1e20,
        BuildingsOwned: 2000, // Multiple of 10 for Rigidel!
        lumps: 150,
        lumpT: Date.now() - (22.5 * 3600 * 1000),
        lumpMatureAge: 20 * 3600 * 1000,
        lumpRipeAge: 23 * 3600 * 1000, // 30m until ripe!
        lumpOverripeAge: 24 * 3600 * 1000,
        lumpCurrentType: 0,
        elderWrath: 3,
        dragonLevel: 27,
        dragonLevels: new Array(28).fill({}),
        dragonAura: 15,
        dragonAura2: 3,
        Has: name => name === 'Aura gloves' || name === 'Luminous gloves' || name === 'Elder Pledge',
        HasAchiev: name => name === 'Sweetmeats',
        tickerL: { click: () => { tickerClicks++; } },
        TickerEffect: { type: 'fortune', sub: 'fortuneGC' },
        TickerAge: 250,
        Upgrades: {
            'Elder Pledge': { name: 'Elder Pledge', unlocked: 1, bought: 0, basePrice: 1e6, getPrice: () => 1e6, buy() { pledgeBought++; bot.game.elderWrath = 0; return true; } }
        },
        Objects: { Cursor: cursor, Farm: farm, Temple: temple, 'Wizard tower': wizard },
        ObjectsById: [cursor, farm, temple, wizard]
    });

    const { FtHoFPlanner, GameBridge, PantheonManager, GardenManager, LumpManager } = bot.context.botModules;

    // 1. GFD deterministic predictor respects 0.50 floor and blocks dangerous backfire rolls
    let sawSafe = false;
    let sawBlocked = false;
    for (let off = 0; off < 60; off++) {
        const pred = FtHoFPlanner.predictGFD(off, { grimoire });
        assert.equal(pred.innerFailChance, 0.5);
        assert.ok(pred.spellKey && pred.spellKey !== "gambler's fever dream");
        if (pred.isSafeBurn) sawSafe = true;
        else sawBlocked = true;
    }
    assert.ok(sawSafe && sawBlocked, 'predictGFD should distinguish safe GFD burns from dangerous backfires under 0.50 floor');

    // 2. Fortune GC ticker holds when idle and fires immediately during Frenzy or near expiry
    bot.game.buffs = {};
    assert.equal(GameBridge.clickTicker(), false);
    assert.equal(tickerClicks, 0);
    bot.game.buffs = { f: { name: 'Frenzy', multCpS: 7 } };
    assert.equal(GameBridge.clickTicker(), true);
    assert.equal(tickerClicks, 1);

    // Expiring soon (TickerAge <= 60) also fires while idle so it is never wasted
    bot.game.buffs = {};
    bot.game.TickerAge = 45;
    assert.equal(GameBridge.clickTicker(), true);
    assert.equal(tickerClicks, 2);

    // 3. Cursed Finger free garden planting window
    bot.game.buffs = { cfing: { name: 'Cursed finger' } };
    bot.game.cookiesPs = 0;
    assert.equal(GardenManager.isExpensiveToPlant({ cost: 125 }), false);

    // 4. Pantheon: Rigidel slots in Jade when BuildingsOwned % 10 === 0 & lump <= 90m from ripe, and Cyclius sine math matches live code
    bot.game.buffs = {};
    const nowT = bot.context.Date.now();
    bot.game.lumpT = 1000;
    bot.game.lumpMatureAge = Math.max(100, nowT - 10_000);
    bot.game.lumpRipeAge = (nowT - 1000) + 30 * 60 * 1000; // 30m until ripe!
    bot.game.lumpOverripeAge = bot.game.lumpRipeAge + 3600 * 1000;
    const peakJadeMs = 6 * 3600 * 1000; // 6h UTC -> sin(pi/2) = +1.0 -> +15% CpS in Jade!
    assert.ok(Math.abs(PantheonManager.getCycliusBonus(2, peakJadeMs) - 0.15) < 1e-9);
    PantheonManager.tick();
    assert.equal(pantheon.slot[2], 10); // Rigidel ('order') slotted in Jade!

    // 5. LumpManager: Cursor Lv12 -> Lv13+ with Aura gloves + Luminous gloves, and Elder Pledge before lump harvest once Sweetmeats is won
    bot.game.lumpRipeAge = Math.max(100, (nowT - 1000) - 60_000); // Ripe now!
    LumpManager._maybeEquipDragonsCurveForHarvest();
    assert.equal(pledgeBought, 1);
    assert.equal(bot.game.elderWrath, 0);

    LumpManager.tick();
    assert.equal(cursor.level, 13);
});
