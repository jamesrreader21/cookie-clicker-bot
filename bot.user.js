// ==UserScript==
// @name         Cookie Clicker - Omniscient Bot
// @namespace    https://github.com/SmartCookie/Optimizer
// @version      9.2.1
// @description  Grandmaster Completionist Cookie Clicker bot: deterministic v2.058 FtHoF + GFD (exact 0.50 floor) forecaster, Hexa-Cast Caramelized synergy, multi-wave Godzamok, Pantheon Cyclius UTC + Rigidel lump boost, Fortune GC combo hold, Cursed Finger free garden planting, Cursor Lv20 Luminous gloves, Dragon Orbs, and zero-jitter 50 cps clicking.
// @author       James Reader
// @match        https://orteil.dashnet.org/cookieclicker/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=dashnet.org
// @grant        none
// @license      MIT
// ==/UserScript==

(function () {
    'use strict';

    const instanceKey = Symbol.for('cookie-clicker-bot.userscript');
    if (globalThis[instanceKey]) return;
    globalThis[instanceKey] = true;

    const STORAGE_KEYS = {
        settings: 'CookieBot_Settings_v9',
        legacySettingsV8: 'CookieBot_Settings_v8',
        legacySettingsV7: 'CookieBot_Settings_v7',
        legacySettingsV6: 'CookieBot_Settings_v6',
        aceWeights: 'CookieBot_ACE_Weights',
        rlModel: 'localstorage://cookie-bot-model'
    };

    const SafeStorage = {
        get: (key, fallback = null) => {
            try {
                if (typeof localStorage === 'undefined' || !localStorage.getItem) return fallback;
                const val = localStorage.getItem(key);
                return val === null ? fallback : val;
            } catch {
                return fallback;
            }
        },
        set: (key, value) => {
            try {
                if (typeof localStorage === 'undefined' || !localStorage.setItem) return false;
                localStorage.setItem(key, value);
                return true;
            } catch {
                return false;
            }
        }
    };

    const PERF_PREF_KEYS = ['particles', 'numbers', 'fancy', 'filters', 'wobbly', 'cursors', 'animate', 'focus', 'timeout'];

    const Settings = {
        autoClick: true,
        autoBuy: true,
        minigames: true,
        autoAscend: true,
        luckyReserve: true,
        dragonOrbs: true,
        gardenMode: 'auto',
        endlessCycle: false,
        completionMode: true,
        gaseousGoal: false,
        lumpSacrifice: true,
        perfMode: false,
        minimized: false,
        activeTab: 'logs',
        position: null,
        _savedPrefs: null,

        init: () => {
            const raw = SafeStorage.get(STORAGE_KEYS.settings)
                || SafeStorage.get(STORAGE_KEYS.legacySettingsV8)
                || SafeStorage.get(STORAGE_KEYS.legacySettingsV7)
                || SafeStorage.get(STORAGE_KEYS.legacySettingsV6);
            if (!raw) return;
            try {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    if (typeof parsed.autoClick === 'boolean') Settings.autoClick = parsed.autoClick;
                    if (typeof parsed.autoBuy === 'boolean') Settings.autoBuy = parsed.autoBuy;
                    if (typeof parsed.minigames === 'boolean') Settings.minigames = parsed.minigames;
                    if (typeof parsed.autoAscend === 'boolean') Settings.autoAscend = parsed.autoAscend;
                    if (typeof parsed.luckyReserve === 'boolean') Settings.luckyReserve = parsed.luckyReserve;
                    if (typeof parsed.dragonOrbs === 'boolean') Settings.dragonOrbs = parsed.dragonOrbs;
                    if (['auto', 'breed', 'combo', 'whiskerbloom', 'lumps'].includes(parsed.gardenMode)) Settings.gardenMode = parsed.gardenMode;
                    if (typeof parsed.endlessCycle === 'boolean') Settings.endlessCycle = parsed.endlessCycle;
                    if (typeof parsed.completionMode === 'boolean') Settings.completionMode = parsed.completionMode;
                    if (typeof parsed.gaseousGoal === 'boolean') Settings.gaseousGoal = parsed.gaseousGoal;
                    if (typeof parsed.lumpSacrifice === 'boolean') Settings.lumpSacrifice = parsed.lumpSacrifice;
                    if (typeof parsed.perfMode === 'boolean') Settings.perfMode = parsed.perfMode;
                    if (typeof parsed.minimized === 'boolean') Settings.minimized = parsed.minimized;
                    if (parsed.activeTab === 'logs' || parsed.activeTab === 'modules') Settings.activeTab = parsed.activeTab;
                    if (parsed.position && typeof parsed.position.left === 'number' && typeof parsed.position.top === 'number') {
                        Settings.position = { left: parsed.position.left, top: parsed.position.top };
                    }
                }
            } catch { /* ignore corrupt settings */ }
        },

        applyPerfMode: (enable) => {
            if (typeof Game === 'undefined' || !Game?.prefs) return false;
            if (enable) {
                if (!Settings._savedPrefs) {
                    Settings._savedPrefs = {};
                    for (const key of PERF_PREF_KEYS) {
                        if (Object.prototype.hasOwnProperty.call(Game.prefs, key)) {
                            Settings._savedPrefs[key] = Game.prefs[key];
                        }
                    }
                }
                for (const key of PERF_PREF_KEYS) Game.prefs[key] = 0;
                Game.addClass?.('noFancy');
                Game.addClass?.('noFilters');
            } else {
                const restore = Settings._savedPrefs;
                for (const key of PERF_PREF_KEYS) {
                    Game.prefs[key] = restore && Object.prototype.hasOwnProperty.call(restore, key) ? restore[key] : 1;
                }
                if (Game.prefs.fancy) Game.removeClass?.('noFancy');
                else Game.addClass?.('noFancy');
                if (Game.prefs.filters) Game.removeClass?.('noFilters');
                else Game.addClass?.('noFilters');
                Settings._savedPrefs = null;
            }
            return true;
        },

        save: () => {
            SafeStorage.set(STORAGE_KEYS.settings, JSON.stringify({
                autoClick: Settings.autoClick,
                autoBuy: Settings.autoBuy,
                minigames: Settings.minigames,
                autoAscend: Settings.autoAscend,
                luckyReserve: Settings.luckyReserve,
                dragonOrbs: Settings.dragonOrbs,
                gardenMode: Settings.gardenMode,
                endlessCycle: Settings.endlessCycle,
                completionMode: Settings.completionMode,
                gaseousGoal: Settings.gaseousGoal,
                lumpSacrifice: Settings.lumpSacrifice,
                perfMode: Settings.perfMode,
                minimized: Settings.minimized,
                activeTab: Settings.activeTab,
                position: Settings.position
            }));
        }
    };

    const Format = {
        cookies: (num) => {
            if (!Number.isFinite(num) || num < 0) return '0';
            if (num < 1000) return Math.floor(num).toLocaleString();
            const suffixes = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc', 'Ud', 'Dd', 'Td', 'Qad', 'Qid', 'Sxd', 'Spd', 'Ocd', 'Nod', 'Vg'];
            const tier = Math.floor(Math.log10(num) / 3);
            if (tier >= suffixes.length) return num.toExponential(2);
            const scaled = num / Math.pow(10, tier * 3);
            return `${scaled.toFixed(scaled >= 100 ? 1 : 2)}${suffixes[tier]}`;
        },
        eta: (seconds) => {
            if (!Number.isFinite(seconds) || seconds <= 0) return 'Now';
            if (seconds < 60) return `${Math.ceil(seconds)}s`;
            if (seconds < 3600) {
                const m = Math.floor(seconds / 60);
                const s = Math.ceil(seconds % 60);
                return `${m}m ${s}s`;
            }
            const h = Math.floor(seconds / 3600);
            const m = Math.floor((seconds % 3600) / 60);
            return `${h}h ${m}m`;
        }
    };

    // --- 0. Pure-JS Deterministic Seeded PRNG (David Bau ARC4 RC4-drop[256]) ---
    // Exact bit-for-bit match to Cookie Clicker v2.058 Math.seedrandom with ZERO side effects on Math.random!
    function createSeededRandom(seed) {
        const s = String(seed);
        const key = [];
        let smear = 0;
        for (let idx = 0; idx < s.length; idx++) {
            const pos = idx & 255;
            smear ^= (key[pos] || 0) * 19;
            key[pos] = (smear + s.charCodeAt(idx)) & 255;
        }
        if (key.length === 0) key.push(0);
        const S = new Uint8Array(256);
        for (let k = 0; k < 256; k++) S[k] = k;
        let j = 0;
        for (let k = 0; k < 256; k++) {
            const t = S[k];
            j = (j + key[k % key.length] + t) & 255;
            S[k] = S[j];
            S[j] = t;
        }
        let i = 0;
        j = 0;
        const g = (n) => {
            let r = 0;
            for (; n > 0; n--) {
                i = (i + 1) & 255;
                const t = S[i];
                j = (j + t) & 255;
                S[i] = S[j];
                S[j] = t;
                r = r * 256 + S[(S[i] + S[j]) & 255];
            }
            return r;
        };
        g(256); // RC4-drop[256]
        return () => {
            let n = g(6), d = 281474976710656, x = 0; // 256^6
            while (n < 4503599627370496) { n = (n + x) * 256; d *= 256; x = g(1); } // 2^52
            while (n >= 9007199254740992) { n /= 2; d /= 2; x >>>= 1; }             // 2^53
            return (n + x) / d;
        };
    }

    // --- 1. GameBridge ---
    const GameBridge = {
        isReady: () => typeof Game !== 'undefined' && !!Game.ready,
        getCps: () => Number.isFinite(Game.cookiesPs) ? Game.cookiesPs : 0,
        getCpsRaw: () => Number.isFinite(Game.cookiesPsRaw) ? Game.cookiesPsRaw : 0,
        getCpsRawHighest: () => Number.isFinite(Game.cookiesPsRawHighest) ? Game.cookiesPsRawHighest : GameBridge.getCpsRaw(),
        getMouseCps: () => Number.isFinite(Game.computedMouseCps) ? Game.computedMouseCps : 0,
        getCookies: () => Number.isFinite(Game.cookies) ? Game.cookies : 0,
        getObjects: () => Array.isArray(Game.ObjectsById) ? Game.ObjectsById : [],
        getUpgrades: () => Array.isArray(Game.UpgradesInStore) ? Game.UpgradesInStore : [],

        withNoLumpPrompt: (fn) => {
            const hasPrefs = !!(Game && Game.prefs && typeof Game.prefs === 'object');
            const hadKey = hasPrefs && Object.prototype.hasOwnProperty.call(Game.prefs, 'askLumps');
            const prev = hadKey ? Game.prefs.askLumps : undefined;
            if (hasPrefs) Game.prefs.askLumps = 0;
            try {
                return fn();
            } finally {
                if (hasPrefs) {
                    if (hadKey) Game.prefs.askLumps = prev;
                    else delete Game.prefs.askLumps;
                }
            }
        },

        closePrompt: () => {
            if (Game.promptOn && typeof Game.ClosePrompt === 'function') {
                Game.ClosePrompt();
            }
        },

        buyBuilding: (id, amount = 1) => {
            const building = Game.ObjectsById?.[id];
            if (!building || Game.buyMode === -1 || amount <= 0) return false;
            const before = building.amount || 0;
            building.buy(amount);
            return (building.amount || 0) > before;
        },

        sellBuilding: (id, amount) => {
            if (amount <= 0) return false;
            const obj = Game.ObjectsById?.[id];
            if (!obj || typeof obj.sell !== 'function') return false;
            const before = obj.amount || 0;
            obj.sell(amount);
            return (obj.amount || 0) < before;
        },

        buyUpgrade: (idOrName, bypass = false) => {
            const upg = typeof idOrName === 'number'
                ? Game.UpgradesById?.[idOrName]
                : (Game.Upgrades?.[idOrName] ?? Game.UpgradesById?.[idOrName]);
            if (!upg || upg.bought) return false;

            // Sugar frenzy spends a lump — never pass bypass=1 (skips spendLump); suppress askLumps modal instead
            if (upg.name === 'Sugar frenzy') {
                const res = GameBridge.withNoLumpPrompt(() => upg.buy?.());
                return !!res || !!upg.bought;
            }

            // One mind & confirmation upgrades require bypass=1 to avoid modal prompt loop
            const useBypass = bypass || upg.name === 'One mind' || upg.name === 'Elder Covenant' || upg.name === 'Revoke Elder Covenant';
            const res = useBypass ? upg.buy?.(1) : upg.buy?.();
            return !!res || !!upg.bought;
        },

        clickBigCookie: () => {
            if (Game.ClickCookie) {
                Game.ClickCookie();
                bot._recordClick();
            }
        },
        getShimmers: () => Array.isArray(Game.shimmers) ? Game.shimmers : [],
        getGoldenCookieCount: () => {
            const typeN = Game.shimmerTypes?.golden?.n;
            if (Number.isFinite(typeN)) return Math.max(0, typeN);
            return GameBridge.getShimmers().filter(s => s?.type === 'golden').length;
        },
        clickShimmer: (shimmer) => { if (shimmer && shimmer.pop) shimmer.pop(); },
        getAscensionMode: () => !!(Game.AscendTimer > 0 || Game.OnAscend),
        getPrestige: () => Number.isFinite(Game.prestige) ? Game.prestige : 0,
        getHeavenlyChips: () => Number.isFinite(Game.heavenlyChips) ? Game.heavenlyChips : 0,
        getPendingPrestige: () => {
            if (typeof Game.HowMuchPrestige !== 'function') return 0;
            const cookiesReset = Game.cookiesReset || 0;
            const cookiesEarned = Game.cookiesEarned || 0;
            return Math.max(0, Math.floor(Game.HowMuchPrestige(cookiesReset + cookiesEarned) - Game.HowMuchPrestige(cookiesReset)));
        },
        ascend: () => { if (!Game.OnAscend && (Game.AscendTimer || 0) === 0 && Game.Ascend) Game.Ascend(1); },
        reincarnate: () => { if (Game.OnAscend && !Game.ReincarnateTimer && Game.Reincarnate) Game.Reincarnate(1); },

        getGrimoire: () => {
            const wizard = Game.Objects?.['Wizard tower'];
            return wizard?.minigameLoaded ? wizard.minigame : null;
        },
        castSpell: (grimoireOrName, maybeSpellName) => {
            const grimoire = typeof grimoireOrName === 'string' ? GameBridge.getGrimoire() : grimoireOrName;
            const spellName = typeof grimoireOrName === 'string' ? grimoireOrName : maybeSpellName;
            if (!grimoire || !grimoire.spells || !spellName) return false;
            const spell = grimoire.spells[spellName.toLowerCase()];
            if (!spell) return false;
            const cost = typeof grimoire.getSpellCost === 'function'
                ? grimoire.getSpellCost(spell)
                : Math.floor((spell.costMin || 0) + (grimoire.magicM || 0) * (spell.costPercent || 0));
            if ((grimoire.magic || 0) < cost) return false;
            return !!grimoire.castSpell(spell);
        },

        getBuffs: () => Game.buffs || {},
        hasBuff: (name) => {
            if (typeof Game.hasBuff === 'function') return !!Game.hasBuff(name);
            const buffs = GameBridge.getBuffs();
            return Object.values(buffs).some(b => b && b.name === name);
        },

        getHighestOwnedBuilding: () => {
            const objects = GameBridge.getObjects();
            for (let i = objects.length - 1; i >= 0; i--) {
                if (objects[i] && (objects[i].amount || 0) > 0) return objects[i];
            }
            return null;
        },

        getDragonLevel: () => Game.dragonLevel || 0,
        getDragonMaxLevel: () => (Array.isArray(Game.dragonLevels) && Game.dragonLevels.length > 0)
            ? Game.dragonLevels.length - 1
            : 27,
        getDragonAuraId: (name, fallbackId) => {
            const auras = Game.dragonAuras;
            if (auras) {
                const list = Array.isArray(auras)
                    ? auras.map((a, idx) => ({ id: a?.id ?? idx, name: a?.name }))
                    : Object.entries(auras).map(([k, a]) => ({ id: a?.id ?? Number(k), name: a?.name }));
                const target = name.toLowerCase();
                const found = list.find(a => typeof a.name === 'string' && a.name.toLowerCase() === target);
                if (found && Number.isFinite(Number(found.id))) return Number(found.id);
            }
            return fallbackId;
        },
        canUpgradeDragon: () => {
            if (!Game.Has?.('A crumbly egg')) return false;
            const maxLevel = GameBridge.getDragonMaxLevel();
            const level = GameBridge.getDragonLevel();
            if (level >= maxLevel) return false;
            const levelDef = Game.dragonLevels?.[level];
            if (!levelDef) return false;
            return typeof levelDef.cost === 'function' ? !!levelDef.cost() : true;
        },
        upgradeDragon: () => {
            if (GameBridge.canUpgradeDragon() && typeof Game.UpgradeDragon === 'function') {
                Game.UpgradeDragon();
                if (typeof Game.ToggleSpecialMenu === 'function') Game.ToggleSpecialMenu(0);
                return true;
            }
            return false;
        },
        setDragonAura: (slot, auraId) => {
            if (slot === 0 && Game.dragonAura === auraId) return false;
            if (slot === 1 && Game.dragonAura2 === auraId) return false;
            if (slot === 0 && Game.dragonAura2 === auraId) return false;
            if (slot === 1 && Game.dragonAura === auraId) return false;

            // Legitimate aura switch sacrifices 1 of highest owned building (matches main.js L15252)
            const highest = GameBridge.getHighestOwnedBuilding();
            if (highest && typeof highest.sacrifice === 'function' && (highest.amount || 0) >= 2) {
                highest.sacrifice(1);
            }

            if (slot === 0) Game.dragonAura = auraId;
            else if (slot === 1) Game.dragonAura2 = auraId;
            Game.recalculateGains = 1;
            return true;
        },

        getSeason: () => Game.season || '',
        setSeason: (upgradeName) => {
            const upg = Game.Upgrades?.[upgradeName];
            if (!upg || upg.bought) return false;
            if (typeof upg.canBuy === 'function' && !upg.canBuy()) return false;
            return !!upg.buy?.() || !!upg.bought;
        },
        getSantaLevel: () => Game.santaLevel || 0,
        upgradeSanta: () => {
            if (Game.Has?.('A festive hat') && (Game.santaLevel || 0) < 14 && typeof Game.UpgradeSanta === 'function') {
                Game.UpgradeSanta();
                if (typeof Game.ToggleSpecialMenu === 'function') Game.ToggleSpecialMenu(0);
                return true;
            }
            return false;
        },

        getWrinklers: () => Array.isArray(Game.wrinklers) ? Game.wrinklers : [],
        isShinyWrinkler: (w) => !!(w && (w.type === 1 || w.shiny)),
        getActiveWrinklers: () => GameBridge.getWrinklers().filter(w => w && ((w.phase || 0) > 0 || (w.close || 0) >= 1)),
        popWrinkler: (id) => {
            const wrinkler = Game.wrinklers?.[id];
            if (!wrinkler || !((wrinkler.phase || 0) > 0 || (wrinkler.close || 0) >= 1)) return false;
            if (GameBridge.isShinyWrinkler(wrinkler)) return false;
            if (typeof wrinkler.click === 'function') wrinkler.click();
            else wrinkler.hp = 0;
            return true;
        },
        collectWrinklers: () => {
            if (typeof Game.CollectWrinklers === 'function') Game.CollectWrinklers();
            // Must run UpdateWrinklers synchronously BEFORE Ascend(1) sets AscendTimer=1, otherwise sucked cookies are lost!
            if (typeof Game.UpdateWrinklers === 'function') Game.UpdateWrinklers();
        },

        getGarden: () => {
            const farm = Game.Objects?.['Farm'];
            return farm?.minigameLoaded ? farm.minigame : null;
        },
        harvestPlant: (y, x) => { const garden = GameBridge.getGarden(); if (garden?.harvest) garden.harvest(x, y); },
        plantSeed: (seedId, y, x) => { const garden = GameBridge.getGarden(); if (garden?.useTool) garden.useTool(seedId, x, y); },
        setGardenFreeze: (garden, wantFreeze) => {
            if (!garden) return false;
            const isFrozen = !!garden.freeze;
            if (isFrozen === !!wantFreeze) return false;
            const btn = typeof document !== 'undefined' ? document.getElementById?.('gardenTool-2') : null;
            if (btn?.click) {
                btn.click();
                if (!!garden.freeze === !!wantFreeze) return true;
            }
            garden.freeze = wantFreeze ? 1 : 0;
            if (typeof garden.computeEffs === 'function') garden.computeEffs();
            if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
            return true;
        },

        getLumps: () => Number.isFinite(Game.lumps) ? Game.lumps : 0,
        getLumpState: () => {
            if (typeof Game.lumpT !== 'number' || Game.lumpT <= 0) return null;
            const LUMP_TYPE_NAMES = ['Normal', 'Bifurcated', 'Golden', 'Meaty', 'Caramelized'];
            const matureAge = Number.isFinite(Game.lumpMatureAge) && Game.lumpMatureAge > 0 ? Game.lumpMatureAge : 72_000_000;
            const ripeAge = Number.isFinite(Game.lumpRipeAge) && Game.lumpRipeAge > 0 ? Game.lumpRipeAge : 82_800_000;
            const overripeAge = Number.isFinite(Game.lumpOverripeAge) && Game.lumpOverripeAge > 0 ? Game.lumpOverripeAge : 86_400_000;
            const age = Math.max(0, Date.now() - Game.lumpT);
            const type = Number.isFinite(Game.lumpCurrentType) ? Game.lumpCurrentType : 0;
            return {
                age,
                matureAge,
                ripeAge,
                overripeAge,
                isMature: age >= matureAge,
                isRipe: age >= ripeAge,
                msToRipe: Math.max(0, ripeAge - age),
                msToOverripe: Math.max(0, overripeAge - age),
                type,
                typeName: LUMP_TYPE_NAMES[type] || 'Normal'
            };
        },
        harvestRipeLump: () => {
            const state = GameBridge.getLumpState();
            if (!state || !state.isRipe || typeof Game.clickLump !== 'function') return false;
            GameBridge.withNoLumpPrompt(() => Game.clickLump());
            return true;
        },
        harvestMatureLump: () => {
            const state = GameBridge.getLumpState();
            if (!state || !state.isMature || state.isRipe || typeof Game.clickLump !== 'function') return false;
            GameBridge.withNoLumpPrompt(() => Game.clickLump());
            return true;
        },
        levelUp: (id) => {
            const obj = Game.ObjectsById?.[id];
            if (!obj || typeof obj.levelUp !== 'function') return false;
            const before = obj.level || 0;
            GameBridge.withNoLumpPrompt(() => obj.levelUp());
            return (obj.level || 0) > before;
        },

        getStocks: () => {
            const bank = Game.Objects?.['Bank'];
            return bank?.minigameLoaded ? bank.minigame : null;
        },
        getMaxBrokers: (market) => {
            if (!market) return 0;
            if (typeof market.getMaxBrokers === 'function') return market.getMaxBrokers();
            if (typeof market.maxBrokers === 'number') return market.maxBrokers;
            const grandma = Game.Objects?.['Grandma'];
            if (grandma) return Math.ceil(((grandma.highest || grandma.amount || 0) / 10) + (grandma.level || 0));
            return 0;
        },
        buyBroker: (market) => {
            if (!market) return false;
            const before = market.brokers || 0;
            if (typeof document !== 'undefined') {
                const btn = document.getElementById?.('bankBrokersBuy');
                if (btn?.click) {
                    btn.click();
                    if ((market.brokers || 0) > before) return true;
                }
            }
            if (typeof market.buyBroker === 'function') {
                market.buyBroker();
                return (market.brokers || 0) > before || true;
            }
            return false;
        },
        getStockRestingVal: (market, good) => {
            if (market && typeof market.getRestingVal === 'function') return market.getRestingVal(good.id);
            const bankLvl = Game.Objects?.['Bank']?.level || 1;
            return 10 + 10 * (good?.id || 0) + Math.max(0, bankLvl - 1);
        },

        getPantheon: () => {
            const temple = Game.Objects?.['Temple'];
            return temple?.minigameLoaded ? temple.minigame : null;
        },

        upgradeOffice: () => {
            const market = GameBridge.getStocks();
            if (!market) return false;
            const maxOffice = Array.isArray(market.offices) ? market.offices.length - 1 : 5;
            const level = market.officeLevel || 0;
            if (level >= maxOffice) return false;
            const next = market.offices?.[level];
            if (next && Array.isArray(next.cost) && next.cost.length >= 2) {
                const cursor = Game.Objects?.['Cursor'];
                // Require +50 Cursor surplus so office upgrade never hurts CpS/synergy
                if (!cursor || (cursor.amount || 0) < next.cost[0] + 50 || (cursor.level || 0) < next.cost[1]) return false;
            }
            if (typeof document !== 'undefined') {
                const btn = document.getElementById?.('bankOfficeUpgrade');
                if (btn?.click) { btn.click(); return true; }
            }
            if (typeof market.buyOffice === 'function') {
                market.buyOffice();
                return true;
            }
            return false;
        },

        getUpgradePrice: (upgradeName) => {
            const upg = Game.Upgrades?.[upgradeName];
            if (!upg) return 0;
            return typeof upg.getPrice === 'function' ? upg.getPrice() : (upg.basePrice || 0);
        },
        _fortuneGcSeenAt: 0,
        clickTicker: () => {
            if (Game.TickerEffect?.type !== 'fortune' || !Game.tickerL?.click) {
                GameBridge._fortuneGcSeenAt = 0;
                return false;
            }
            // Verified live v2.058 (main.js L7946-7950): 'fortuneGC' spawns a guaranteed non-wrath Golden Cookie.
            // Hold fortuneGC briefly during idle waiting for a Frenzy/BS combo, clicking before the 10s ticker rotates!
            if (Game.TickerEffect.sub === 'fortuneGC') {
                const now = Date.now();
                if (!GameBridge._fortuneGcSeenAt) GameBridge._fortuneGcSeenAt = now;
                const heldMs = now - GameBridge._fortuneGcSeenAt;
                const buffs = Object.values(Game.buffs || {});
                const hasComboSeed = buffs.some(b => {
                    const n = (b?.name || '').toLowerCase();
                    return n === 'frenzy' || n === 'dragon harvest' || n === 'elder frenzy' || b?.type?.name === 'building buff';
                });
                const expiringSoon = heldMs >= 7000 || (typeof Game.TickerAge === 'number' && Game.TickerAge <= 60);
                if (!hasComboSeed && !expiringSoon) {
                    return false;
                }
            }
            GameBridge._fortuneGcSeenAt = 0;
            Game.tickerL.click();
            return true;
        },
        isGoldenSwitchOn: () => !!Game.Has?.('Golden switch [off]') || !!Game.Upgrades?.['Golden switch [off]']?.bought,
        setGoldenSwitch: (state) => {
            const targetName = state ? 'Golden switch [off]' : 'Golden switch [on]';
            const upg = Game.Upgrades?.[targetName];
            if (!upg || !upg.unlocked || upg.bought || typeof upg.buy !== 'function') return false;
            const price = GameBridge.getUpgradePrice(targetName);
            if (price > 0 && GameBridge.getCookies() < price) return false;
            const res = upg.buy(1);
            return !!res || !!upg.bought;
        },
        setShimmeringVeil: (state) => {
            const targetName = state ? 'Shimmering veil [off]' : 'Shimmering veil [on]';
            const upg = Game.Upgrades?.[targetName];
            if (!upg || !upg.unlocked || upg.bought || typeof upg.buy !== 'function') return false;
            const res = upg.buy(1);
            return !!res || !!upg.bought;
        },
        refillMagic: (grimoire, onRefill) => {
            if (!grimoire || GameBridge.getLumps() < 1 || !Game.canRefillLump?.() || Game.promptOn || (grimoire.magic || 0) >= (grimoire.magicM || 0)) {
                return false;
            }
            GameBridge.withNoLumpPrompt(() => {
                Game.refillLump(1, () => {
                    grimoire.magic = Math.min((grimoire.magic || 0) + 100, grimoire.magicM || 100);
                    if (typeof onRefill === 'function' && bot.running && !GameBridge.getAscensionMode() && GameBridge.getGrimoire() === grimoire) {
                        onRefill();
                    }
                });
            });
            return true;
        }
    };

    // --- 2. Brain Modules ---

    const DataCollector = {
        COMMON_BUFFS: ['Frenzy', 'Click frenzy', 'Dragonflight', 'Elder frenzy', 'Clot', 'Cursed finger', 'Elder Pledge', 'building buff'],
        SEASONS: ['christmas', 'valentines', 'easter', 'halloween', ''],

        collect: (actionType, actionId) => {
            const state = DataCollector.captureState();
            const action = { type: actionType, id: actionId };
            OnlineTrainer.addExperience(state, action);
        },

        stateToFeatures: (state) => {
            const safeNum = (v) => (Number.isFinite(v) ? v : 0);
            const safeLog10 = (v) => (Number.isFinite(v) && v > 0 ? Math.log10(v + 1) : 0);
            const f = [];
            f.push(safeLog10(state.cookies), safeLog10(state.cps), safeNum(state.lumps));

            const buildings = Array.isArray(state.buildings) ? state.buildings : [];
            for (let i = 0; i < 20; i++) {
                const b = buildings.find(x => x.id === i);
                f.push(b ? safeNum(b.amount) : 0, b ? safeNum(b.level) : 0);
            }

            const buffs = Array.isArray(state.buffs) ? state.buffs : [];
            DataCollector.COMMON_BUFFS.forEach(n => f.push(buffs.includes(n) ? 1 : 0));

            const upgradeCount = Array.isArray(state.availableUpgrades)
                ? state.availableUpgrades.length
                : safeNum(state.availableUpgrades);
            f.push(
                upgradeCount,
                safeNum(state.dragon?.level),
                safeNum(state.dragon?.aura1),
                safeNum(state.dragon?.aura2)
            );

            DataCollector.SEASONS.forEach(s => f.push(state.season === s ? 1 : 0));
            return f;
        },

        captureState: () => {
            const buildings = [];
            for (const obj of GameBridge.getObjects()) {
                if (obj) buildings.push({ id: Number(obj.id), amount: obj.amount || 0, level: obj.level || 0 });
            }

            const availableUpgrades = [];
            GameBridge.getUpgrades().forEach(u => { if (u) availableUpgrades.push(u.id); });

            return {
                cookies: GameBridge.getCookies(),
                cps: GameBridge.getCps(),
                lumps: GameBridge.getLumps(),
                buildings,
                buffs: Object.values(GameBridge.getBuffs()).map(b => b?.type?.name === 'building buff' ? 'building buff' : b?.name).filter(Boolean),
                availableUpgrades,
                dragon: { level: GameBridge.getDragonLevel(), aura1: Game.dragonAura || 0, aura2: Game.dragonAura2 || 0 },
                season: GameBridge.getSeason()
            };
        }
    };

    const RLEngine = {
        model: null,
        tf: null,
        enabled: false, // Strictly opt-in so exact speedrun optimizer is never degraded
        status: 'loading',

        createFreshModel: (tfLib) => {
            const model = tfLib.sequential();
            model.add(tfLib.layers.dense({ inputShape: [60], units: 128, activation: 'relu', kernelInitializer: 'heNormal' }));
            model.add(tfLib.layers.dropout({ rate: 0.2 }));
            model.add(tfLib.layers.dense({ units: 128, activation: 'relu', kernelInitializer: 'heNormal' }));
            model.add(tfLib.layers.dropout({ rate: 0.2 }));
            model.add(tfLib.layers.dense({ units: 121, activation: 'softmax' }));
            model.compile({ optimizer: tfLib.train.adam(0.001), loss: 'categoricalCrossentropy', metrics: ['accuracy'] });
            return model;
        },

        init: async () => {
            try {
                if (typeof tf === 'undefined') {
                    if (typeof document === 'undefined' || !document.head?.appendChild) {
                        RLEngine.status = 'offline';
                        return false;
                    }
                    RLEngine.status = 'loading';
                    await RLEngine.loadScript('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.11.0');
                    await new Promise(r => setTimeout(r, 300));
                }
                if (typeof tf === 'undefined') {
                    RLEngine.status = 'offline';
                    return false;
                }
                RLEngine.tf = tf;

                try {
                    RLEngine.model = await RLEngine.tf.loadLayersModel(STORAGE_KEYS.rlModel);
                    RLEngine.model.compile({ optimizer: RLEngine.tf.train.adam(0.001), loss: 'categoricalCrossentropy', metrics: ['accuracy'] });
                    RLEngine.enabled = false;
                    RLEngine.status = 'ready';
                    Overlay.log('AI model loaded (standby — click AI to enable).', 'ai');
                    Overlay.updateStatusUI();
                } catch {
                    const model = RLEngine.createFreshModel(RLEngine.tf);
                    RLEngine.model = model;
                    try { await model.save(STORAGE_KEYS.rlModel); } catch { /* ignore save error */ }
                    Bootstrap.enable();
                }
                bot._exposeModules();
                return true;
            } catch {
                RLEngine.status = 'offline';
                Overlay.updateStatusUI();
                return false;
            }
        },

        loadScript: (src) => {
            return new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = src;
                script.onload = resolve;
                script.onerror = reject;
                document.head.appendChild(script);
            });
        },

        resetModel: async () => {
            if (!RLEngine.tf) {
                Overlay.log('TensorFlow.js not loaded yet.', 'warn');
                return;
            }
            RLEngine.enabled = false;
            OnlineTrainer.buffer = [];
            if (RLEngine.model?.dispose) RLEngine.model.dispose();
            RLEngine.model = RLEngine.createFreshModel(RLEngine.tf);
            try { await RLEngine.model.save(STORAGE_KEYS.rlModel); } catch { /* ignore */ }
            Bootstrap.enable();
            Overlay.log('AI model reset. Re-collecting 2,000 samples.', 'ai');
            Overlay.updateStatusUI();
        },

        toggle: () => {
            if (!RLEngine.model) {
                Overlay.log('AI model is not loaded yet; using Exact Optimizer.', 'warn');
                return;
            }
            RLEngine.enabled = !RLEngine.enabled;
            RLEngine.status = RLEngine.enabled ? 'active' : 'ready';
            Overlay.updateStatusUI();
            Overlay.log(RLEngine.enabled ? 'AI Mode Enabled (Opt-In)' : 'Exact Speedrun Optimizer Active', 'ai');
        },

        stateToFeatures: (state) => DataCollector.stateToFeatures(state),

        predict: async (isDeferred = () => false) => {
            if (!RLEngine.model || !RLEngine.enabled || !RLEngine.tf) return null;

            let inputTensor = null;
            let predictions = null;
            try {
                const state = DataCollector.captureState();
                const features = DataCollector.stateToFeatures(state);
                inputTensor = RLEngine.tf.tensor2d([features]);
                predictions = RLEngine.model.predict(inputTensor);
                const actionIndex = (await predictions.argMax(-1).data())[0];

                const bank = GameBridge.getCookies();
                const cps = GameBridge.getCps() || 1;

                if (actionIndex === 0) {
                    return null;
                } else if (actionIndex >= 1 && actionIndex <= 20) {
                    const buildingId = actionIndex - 1;
                    const obj = Game.ObjectsById?.[buildingId];
                    if (obj && !obj.locked && !isDeferred('building', buildingId)) {
                        const price = typeof obj.getPrice === 'function' ? obj.getPrice() : obj.price;
                        if (Number.isFinite(price) && price >= 0) {
                            const tta = Math.max(0, (price - bank) / cps);
                            return { type: 'building', id: buildingId, name: obj.name, price, tta };
                        }
                    }
                } else {
                    const optimizerTarget = Optimizer.recommendNextPurchase(isDeferred);
                    if (optimizerTarget) return optimizerTarget;
                }
            } catch (e) {
                console.error('RL Prediction Error:', e);
            } finally {
                inputTensor?.dispose?.();
                predictions?.dispose?.();
            }

            return null;
        }
    };

    const Bootstrap = {
        active: false,
        targetRecords: 2000,
        progress: 0,

        enable: () => {
            Bootstrap.active = true;
            Bootstrap.progress = 0;
            RLEngine.status = 'bootstrapping';
            Overlay.updateStatusUI();
        },

        recordProgress: () => {
            Bootstrap.progress++;
            Overlay.updateStatusUI();
            if (Bootstrap.progress >= Bootstrap.targetRecords) {
                Bootstrap.complete();
            }
        },

        complete: async () => {
            Bootstrap.active = false;
            await OnlineTrainer.trainBootstrap();
            RLEngine.enabled = false;
            RLEngine.status = 'ready';
            Overlay.log('AI training finished (click AI to enable).', 'ai');
            Overlay.updateStatusUI();
        }
    };

    const OnlineTrainer = {
        buffer: [],
        isTraining: false,
        maxBuffer: 2000,
        threshold: 500,
        lastCps: 0,
        lastWaitSampleTime: 0,

        addExperience: (state, action) => {
            if (!RLEngine.model) return;
            const now = Date.now();
            if (action.type === 'wait') {
                if (now - OnlineTrainer.lastWaitSampleTime < 10000) return;
                const waitCount = OnlineTrainer.buffer.reduce((acc, e) => acc + (e.action.type === 'wait' ? 1 : 0), 0);
                if (OnlineTrainer.buffer.length > 10 && waitCount / OnlineTrainer.buffer.length >= 0.2) return;
                OnlineTrainer.lastWaitSampleTime = now;
            }

            const currentCps = GameBridge.getCps();
            const reward = action.type !== 'wait' ? Math.max(0, currentCps - OnlineTrainer.lastCps) : 0;
            OnlineTrainer.lastCps = currentCps;
            OnlineTrainer.buffer.push({ state, action, reward, timestamp: now });
            if (OnlineTrainer.buffer.length > OnlineTrainer.maxBuffer) OnlineTrainer.buffer.shift();

            if (Bootstrap.active) {
                Bootstrap.recordProgress();
            }

            if (OnlineTrainer.buffer.length >= OnlineTrainer.threshold && !OnlineTrainer.isTraining && RLEngine.model && !Bootstrap.active) {
                OnlineTrainer.train();
            }
        },

        train: async () => {
            if (OnlineTrainer.isTraining || !RLEngine.model || !RLEngine.tf) return;
            OnlineTrainer.isTraining = true;
            const tfLib = RLEngine.tf;
            let xs = null, labelTensor = null, ys = null;
            try {
                const batch = OnlineTrainer.buffer.slice(-500);
                const inputs = batch.map(exp => DataCollector.stateToFeatures(exp.state));
                const outputs = batch.map(exp => OnlineTrainer._actionToClass(exp.action));
                xs = tfLib.tensor2d(inputs);
                labelTensor = tfLib.tensor1d(outputs, 'int32');
                ys = tfLib.oneHot(labelTensor, 121);
                await RLEngine.model.fit(xs, ys, { batchSize: 32, epochs: 3, verbose: 0 });
                try { await RLEngine.model.save(STORAGE_KEYS.rlModel); } catch { /* ignore */ }
                OnlineTrainer.buffer = [];
            } catch (err) {
                console.error('Training error:', err);
            } finally {
                xs?.dispose?.();
                labelTensor?.dispose?.();
                ys?.dispose?.();
                OnlineTrainer.isTraining = false;
            }
        },

        trainBootstrap: async () => {
            if (!RLEngine.model || !RLEngine.tf || OnlineTrainer.buffer.length < 100) return;
            OnlineTrainer.isTraining = true;
            const tfLib = RLEngine.tf;
            let xs = null, labelTensor = null, ys = null;
            try {
                const allData = OnlineTrainer.buffer.slice(-Bootstrap.targetRecords);
                const inputs = allData.map(exp => DataCollector.stateToFeatures(exp.state));
                const outputs = allData.map(exp => OnlineTrainer._actionToClass(exp.action));
                xs = tfLib.tensor2d(inputs);
                labelTensor = tfLib.tensor1d(outputs, 'int32');
                ys = tfLib.oneHot(labelTensor, 121);
                await RLEngine.model.fit(xs, ys, { batchSize: 32, epochs: 15, verbose: 0 });
                try { await RLEngine.model.save(STORAGE_KEYS.rlModel); } catch { /* ignore */ }
                OnlineTrainer.buffer = [];
            } catch (err) {
                console.error('Bootstrap training error:', err);
            } finally {
                xs?.dispose?.();
                labelTensor?.dispose?.();
                ys?.dispose?.();
                OnlineTrainer.isTraining = false;
            }
        },

        _actionToClass: (action) => {
            if (action.type === 'wait') return 0;
            if (action.type === 'building') {
                const id = Number(action.id);
                return id >= 0 && id < 20 ? id + 1 : 0;
            }
            if (action.type === 'upgrade') return 21 + (Number(action.id) % 100);
            return 0;
        }
    };

    const Learning = {
        weights: {},
        learningRate: 0.15,
        keyFor: (type, id) => `${type}:${id}`,
        init: () => {
            const data = SafeStorage.get(STORAGE_KEYS.aceWeights);
            if (data) {
                try {
                    const parsed = JSON.parse(data);
                    if (parsed && typeof parsed === 'object') Learning.weights = parsed;
                } catch { /* ignore */ }
            }
        },
        save: () => SafeStorage.set(STORAGE_KEYS.aceWeights, JSON.stringify(Learning.weights)),
        getCorrection: () => 1.0,
        reportOutcome: (type, id, expectedRaw, actualRaw) => {
            if (!Number.isFinite(expectedRaw) || !Number.isFinite(actualRaw) || expectedRaw <= 0) return;
            const factor = actualRaw / expectedRaw;
            if (!Number.isFinite(factor) || factor <= 0 || factor > 50) return;
            const key = Learning.keyFor(type, id);
            const currentWeight = Number.isFinite(Learning.weights[key]) ? Learning.weights[key] : 1.0;
            const rawWeight = currentWeight + Learning.learningRate * (factor - currentWeight);
            Learning.weights[key] = Math.min(4.0, Math.max(0.25, rawWeight));
            Learning.save();
        }
    };

    // --- 3. Free Milk Achievement Booster ---
    const AchievementBooster = {
        tickerClicks: 0,
        didTiny: false,
        didHereYouGo: false,
        didJustWrong: false,
        didOldenDays: false,
        didWhatsInAName: false,
        didGift: false,
        didInHerLikeness: false,
        _fourLeafHoldUntil: 0,

        reset: () => {
            AchievementBooster.tickerClicks = 0;
            AchievementBooster.didTiny = false;
            AchievementBooster.didHereYouGo = false;
            AchievementBooster.didJustWrong = false;
            AchievementBooster.didOldenDays = false;
            AchievementBooster.didWhatsInAName = false;
            AchievementBooster.didGift = false;
            AchievementBooster.didInHerLikeness = false;
            AchievementBooster._fourLeafHoldUntil = 0;
        },

        makeSelfGiftCode: (cookiesAmount = 1) => {
            const raw = `MAIL|${Date.now()}|${cookiesAmount}|0 0|`;
            if (typeof btoa === 'function') return btoa(raw);
            if (typeof Buffer !== 'undefined') return Buffer.from(raw, 'utf8').toString('base64');
            return raw;
        },

        shouldHoldForFadingLuck: (shimmer, allShimmers = []) => {
            if (!shimmer || shimmer.type !== 'golden' || shimmer.noCount || shimmer.wrath) return false;
            if (typeof Game.HasAchiev !== 'function' || Game.HasAchiev('Fading luck')) return false;
            if (!Number.isFinite(shimmer.life) || shimmer.life <= 0) return false;
            if (shimmer.force === 'cookie storm' || shimmer.force === 'cookie storm drop' || shimmer.force === 'chain cookie') return false;
            if (Intelligence.isHeldOrJunkFtHoFShimmer(shimmer)) return false;

            const combo = ComboManager.getComboState();
            if (combo.hasClickBuff || combo.hasProductionCombo || combo.hasElderFrenzy) return false;

            const naturalGoldens = allShimmers.filter(s => s && s.type === 'golden' && !s.noCount && !Intelligence.isHeldOrJunkFtHoFShimmer(s));
            if (naturalGoldens.length !== 1) return false;

            const fps = Number.isFinite(Game.fps) && Game.fps > 0 ? Game.fps : 30;
            // Hold until < 1 second remains (life < Game.fps), pop immediately once life < fps (with > 3 frame safety floor)
            if (shimmer.life >= fps) return true;
            return false;
        },

        shouldHoldForFourLeafCookie: (shimmer, allShimmers = []) => {
            if (!Settings.completionMode) return false;
            if (!shimmer || shimmer.type !== 'golden') return false;
            if (typeof Game.HasAchiev !== 'function' || Game.HasAchiev('Four-leaf cookie')) return false;
            const fps = Number.isFinite(Game.fps) && Game.fps > 0 ? Game.fps : 30;
            if (Number.isFinite(shimmer.life) && shimmer.life < 2 * fps) return false;
            const goldenCount = allShimmers.filter(s => s && s.type === 'golden').length;
            if (goldenCount < 4) return false;
            const now = Date.now();
            if (!AchievementBooster._fourLeafHoldUntil) {
                AchievementBooster._fourLeafHoldUntil = now + 250;
            }
            if (now < AchievementBooster._fourLeafHoldUntil) return true;
            AchievementBooster._fourLeafHoldUntil = 0;
            return false;
        },

        getCompletionSummary: () => {
            const list = Array.isArray(Game.AchievementsById) && Game.AchievementsById.length > 0
                ? Game.AchievementsById
                : Object.values(Game.Achievements || {});
            let normalOwned = 0, normalTotal = 0, shadowOwned = 0, shadowTotal = 0;
            for (const a of list) {
                if (!a || a.pool === 'dungeon') continue;
                if (a.pool === 'shadow') {
                    shadowTotal++;
                    if (a.won) shadowOwned++;
                } else {
                    normalTotal++;
                    if (a.won) normalOwned++;
                }
            }
            const hold = AscensionManager.getStockAscensionHold();
            let focus = 'Combos';
            if (hold) focus = `${hold.label} $${Format.cookies(hold.profit)}/$${Format.cookies(hold.targetProfit)}`;
            else if (GardenManager.shouldRepeatSacrifice()) focus = 'Lump Garden';
            else if (LumpManager.needsLevel10Buildings()) focus = 'Lv10 Lumps';
            return { normalOwned, normalTotal, shadowOwned, shadowTotal, focus };
        },

        tick: () => {
            if (typeof Game.HasAchiev !== 'function') return;

            // 1. Tabloid addiction (click news ticker 50x)
            if (!Game.HasAchiev('Tabloid addiction') && Game.tickerL?.click && AchievementBooster.tickerClicks < 55) {
                for (let i = 0; i < 5 && AchievementBooster.tickerClicks < 55; i++) {
                    Game.tickerL.click();
                    AchievementBooster.tickerClicks++;
                }
                if (Game.HasAchiev('Tabloid addiction')) {
                    Overlay.log('Milk Booster: Unlocked Tabloid addiction!', 'combo');
                }
            }

            // 2. Tiny cookie
            if (!AchievementBooster.didTiny && !Game.HasAchiev('Tiny cookie') && typeof Game.ClickTinyCookie === 'function') {
                Game.ClickTinyCookie();
                AchievementBooster.didTiny = true;
                Overlay.log('Milk Booster: Clicked Tiny cookie!', 'combo');
            }

            // 3. Here you go
            if (!AchievementBooster.didHereYouGo && !Game.HasAchiev('Here you go')) {
                const achiev = Game.Achievements?.['Here you go'];
                if (achiev && typeof achiev.clickFunction === 'function') {
                    achiev.clickFunction();
                    AchievementBooster.didHereYouGo = true;
                    Overlay.log('Milk Booster: Unlocked Here you go!', 'combo');
                }
            }

            // 4. Just wrong (sell 1 Grandma once Grandma.amount >= 2)
            if (!AchievementBooster.didJustWrong && !Game.HasAchiev('Just wrong') && Game.buyMode !== -1) {
                const grandma = Game.Objects?.['Grandma'];
                if (grandma && (grandma.amount || 0) >= 2) {
                    if (GameBridge.sellBuilding(grandma.id, 1)) {
                        AchievementBooster.didJustWrong = true;
                        Overlay.log('Milk Booster: Sold 1 Grandma for Just wrong!', 'combo');
                    }
                }
            }

            // 5. Olden days (open Info/log menu, click #oldenDays > div, restore menu)
            if (!AchievementBooster.didOldenDays && !Game.HasAchiev('Olden days') && typeof Game.ShowMenu === 'function' && typeof document !== 'undefined') {
                const prevMenu = Game.onMenu || '';
                AchievementBooster.didOldenDays = true;
                try {
                    if (prevMenu !== 'log') Game.ShowMenu('log');
                    const el = document.querySelector?.('#oldenDays > div') || document.getElementById?.('oldenDays');
                    if (el?.click) {
                        el.click();
                        Overlay.log('Milk Booster: Unlocked Olden days!', 'combo');
                    }
                } finally {
                    if (Game.onMenu !== prevMenu) Game.ShowMenu(prevMenu);
                }
            }

            // 6. What's in a name (confirm existing bakery name without changing it)
            if (!AchievementBooster.didWhatsInAName && !Game.HasAchiev("What's in a name") && !Game.promptOn && typeof Game.bakeryNamePrompt === 'function' && typeof document !== 'undefined') {
                AchievementBooster.didWhatsInAName = true;
                try {
                    Game.bakeryNamePrompt();
                    const confirmBtn = document.getElementById?.('promptOption0');
                    if (confirmBtn?.click) {
                        confirmBtn.click();
                        Overlay.log("Milk Booster: Unlocked What's in a name!", 'combo');
                    } else {
                        GameBridge.closePrompt();
                    }
                } catch {
                    GameBridge.closePrompt();
                }
            }

            // 7. No time like the present (1-cookie self-gift when Wrapping paper owned — supports real v2.058 promptGiftRedeem + #giftCode)
            if (!AchievementBooster.didGift && !Game.HasAchiev('No time like the present') &&
                Game.Has?.('Wrapping paper') && GameBridge.getCookies() >= 1e9 &&
                !GameBridge.hasBuff('Gifted out') && (Game.ascensionMode || 0) === 0 && !Game.promptOn) {
                const code = AchievementBooster.makeSelfGiftCode(1);
                let redeemed = false;
                try {
                    if (typeof Game.promptGiftRedeem === 'function' && typeof document !== 'undefined') {
                        Game.promptGiftRedeem();
                        const input = document.getElementById?.('giftCode');
                        const confirmBtn = document.getElementById?.('promptOption0');
                        if (input && confirmBtn?.click) {
                            input.value = code;
                            if (typeof input.dispatchEvent === 'function' && typeof Event === 'function') {
                                input.dispatchEvent(new Event('change', { bubbles: true }));
                                input.dispatchEvent(new Event('keyup', { bubbles: true }));
                            }
                            confirmBtn.click();
                            redeemed = true;
                        }
                        if (Game.promptOn) GameBridge.closePrompt();
                    } else if (typeof Game.redeemGiftCode === 'function') {
                        Game.redeemGiftCode(code);
                        redeemed = true;
                    } else if (typeof Game.RedeemGift === 'function') {
                        Game.RedeemGift(code);
                        redeemed = true;
                    } else if (typeof Game.OpenGiftPrompt === 'function' && typeof document !== 'undefined') {
                        Game.OpenGiftPrompt(1);
                        const input = document.getElementById?.('giftCodeInput') || document.getElementById?.('giftCode');
                        const confirmBtn = document.getElementById?.('promptOption0');
                        if (input && confirmBtn?.click) {
                            input.value = code;
                            confirmBtn.click();
                            redeemed = true;
                        }
                        GameBridge.closePrompt();
                    }
                } catch {
                    GameBridge.closePrompt();
                }
                if (redeemed) {
                    AchievementBooster.didGift = true;
                    Overlay.log('Milk Booster: Redeemed 1-cookie self-gift for No time like the present!', 'combo');
                }
            }

            // 8. In her likeness (Shadow: briefly style You clones as grandma via real YouCustomizer.offsetGene, then restore)
            if (Settings.completionMode && !AchievementBooster.didInHerLikeness &&
                !Game.HasAchiev('In her likeness') && (Game.Objects?.['You']?.amount || 0) >= 1 &&
                Game.YouCustomizer && Array.isArray(Game.YouCustomizer.currentGenes) &&
                typeof Game.YouCustomizer.offsetGene === 'function' &&
                Array.isArray(Game.YouCustomizer.genes)) {
                AchievementBooster.didInHerLikeness = true;
                const savedGenes = Game.YouCustomizer.currentGenes.slice();
                const targets = [[0, 9], [1, 1], [3, 2], [5, 2], [6, 0]];
                try {
                    const setGeneTo = (idx, desired) => {
                        const gene = Game.YouCustomizer.genes[idx];
                        if (!gene || !gene.id) return;
                        for (let tries = 0; tries < 40 && Game.YouCustomizer.currentGenes[idx] !== desired; tries++) {
                            Game.YouCustomizer.offsetGene(gene.id, 1);
                        }
                    };
                    for (const [idx, val] of targets) setGeneTo(idx, val);
                    if (Game.HasAchiev('In her likeness')) {
                        Overlay.log('Completion: Unlocked In her likeness!', 'combo');
                    }
                } finally {
                    for (let idx = 0; idx < savedGenes.length; idx++) {
                        const gene = Game.YouCustomizer.genes[idx];
                        if (!gene || !gene.id) continue;
                        for (let tries = 0; tries < 40 && Game.YouCustomizer.currentGenes[idx] !== savedGenes[idx]; tries++) {
                            Game.YouCustomizer.offsetGene(gene.id, 1);
                        }
                    }
                }
            }
        }
    };

    // --- 4. Deterministic v2.058 FtHoF Spell Forecaster & Queue Aligner ---

    const FtHoFPlanner = {
        // Verified live v2.058 (01/13/2026 - housekeeping): valentines, easter, halloween, AND fools consume +1 RNG call!
        SEASON_SHIFT_SET: new Set(['valentines', 'easter', 'halloween', 'fools']),
        HIGH_VALUE_SPELLS: new Set(['click frenzy', 'blood frenzy', 'building special', 'free sugar lump']),
        JUNK_SPELLS: new Set(['clot', 'ruin cookies', 'cursed finger', 'blab', 'frenzy', 'multiply cookies', 'cookie storm', 'cookie storm drop']),
        SPELL_PRIORITY: {
            'click frenzy': 4,
            'blood frenzy': 4,
            'building special': 3,
            'free sugar lump': 2
        },
        SHORT_LABELS: {
            'click frenzy': 'CF',
            'blood frenzy': 'EF',
            'building special': 'BS',
            'free sugar lump': 'Lump',
            'frenzy': 'Frenzy',
            'multiply cookies': 'Lucky',
            'cookie storm': 'Storm',
            'cookie storm drop': 'Drop',
            'clot': 'Clot',
            'ruin cookies': 'Ruin',
            'cursed finger': 'Cursed',
            'blab': 'Blab'
        },

        seasonOverrideUntil: 0,

        isAvailable: () => {
            const grimoire = GameBridge.getGrimoire();
            return !!(grimoire && typeof Game.seed === 'string' && Game.seed.length > 0);
        },

        hasSeasonShift: (season = GameBridge.getSeason()) => FtHoFPlanner.SEASON_SHIFT_SET.has(season),

        getSpellPriority: (outcome) => FtHoFPlanner.SPELL_PRIORITY[outcome] || 0,

        shortName: (outcome) => FtHoFPlanner.SHORT_LABELS[outcome] || outcome || '—',

        predictSpell: (offset = 0, opts = {}) => {
            const grimoire = opts.grimoire || GameBridge.getGrimoire();
            const gameSeed = opts.seed !== undefined ? opts.seed : (Game.seed || '');
            const spellsCastTotal = opts.spellsCastTotal !== undefined
                ? opts.spellsCastTotal
                : (grimoire?.spellsCastTotal || 0);
            const seedStr = `${gameSeed}/${spellsCastTotal + offset}`;
            const rng = createSeededRandom(seedStr);

            // Exact failChance formula (minigameGrimoire.js L289-297 + L44-47)
            let failChance = 0.15;
            const hasMagicAdept = opts.forceAdept !== undefined ? !!opts.forceAdept : (opts.magicAdept !== undefined ? !!opts.magicAdept : GameBridge.hasBuff('Magic adept'));
            const hasMagicInept = opts.forceInept !== undefined ? !!opts.forceInept : (opts.magicInept !== undefined ? !!opts.magicInept : GameBridge.hasBuff('Magic inept'));
            if (hasMagicAdept) failChance *= 0.1;
            if (hasMagicInept) failChance *= 5;

            const supremeIntellect = opts.supremeIntellect !== undefined
                ? (Number(opts.supremeIntellect) || 0)
                : (typeof Game.auraMult === 'function' ? (Game.auraMult('Supreme Intellect') || 0) : 0);
            failChance *= 1 + 0.1 * supremeIntellect; // Applied BEFORE failFunc!

            const gcOnScreen = opts.gcOnScreen !== undefined
                ? Math.max(0, Number(opts.gcOnScreen) || 0)
                : GameBridge.getGoldenCookieCount();
            failChance += 0.15 * gcOnScreen;

            // 1. Fail roll
            const failRoll = rng();
            const backfire = !(failRoll < (1 - failChance));

            // 2. Shimmer initFunc RNG calls: seasonShift (+1) + position x/y (+2)
            const seasonShift = opts.seasonShift !== undefined
                ? !!opts.seasonShift
                : (opts.season !== undefined ? FtHoFPlanner.SEASON_SHIFT_SET.has(opts.season) : FtHoFPlanner.hasSeasonShift());
            if (seasonShift) rng(); // picX for valentines, easter, halloween, fools
            rng(); // me.x
            rng(); // me.y

            // 3. Outcome roll inside win() or fail()
            let outcome = '';
            if (!backfire) {
                const hasDragonflight = opts.hasDragonflight !== undefined
                    ? !!opts.hasDragonflight
                    : GameBridge.hasBuff('Dragonflight');
                const buildingsOwned = opts.buildingsOwned !== undefined
                    ? opts.buildingsOwned
                    : (Number.isFinite(Game.BuildingsOwned)
                        ? Game.BuildingsOwned
                        : GameBridge.getObjects().reduce((a, b) => a + (b?.amount || 0), 0));

                let choices = ['frenzy', 'multiply cookies'];
                if (!hasDragonflight) choices.push('click frenzy');
                if (rng() < 0.1) choices.push('cookie storm', 'cookie storm', 'blab');
                if (buildingsOwned >= 10 && rng() < 0.25) choices.push('building special'); // short-circuits RNG if < 10
                if (rng() < 0.15) choices = ['cookie storm drop']; // overwrites choices!
                if (rng() < 0.0001) choices.push('free sugar lump'); // appended after overwrite
                outcome = choices[Math.floor(rng() * choices.length)];
            } else {
                let choices = ['clot', 'ruin cookies'];
                if (rng() < 0.1) choices.push('cursed finger', 'blood frenzy'); // blood frenzy = Elder Frenzy
                if (rng() < 0.003) choices.push('free sugar lump');
                if (rng() < 0.1) choices = ['blab']; // overwrites choices!
                outcome = choices[Math.floor(rng() * choices.length)];
            }

            return {
                offset,
                seed: seedStr,
                outcome,
                backfire,
                failChance,
                seasonShift,
                gcOnScreen,
                priority: FtHoFPlanner.getSpellPriority(outcome),
                isHighValue: FtHoFPlanner.HIGH_VALUE_SPELLS.has(outcome)
            };
        },

        forecast: (horizon = 25, opts = {}) => {
            const results = [];
            const currentShift = opts.seasonShift !== undefined
                ? !!opts.seasonShift
                : FtHoFPlanner.hasSeasonShift(opts.season !== undefined ? opts.season : GameBridge.getSeason());

            for (let offset = 0; offset <= horizon; offset++) {
                const byShift = { false: [], true: [] };
                const highValueMatches = [];

                for (const shift of [false, true]) {
                    for (let gcOnScreen = 0; gcOnScreen <= 3; gcOnScreen++) {
                        const pred = FtHoFPlanner.predictSpell(offset, {
                            ...opts,
                            seasonShift: shift,
                            gcOnScreen
                        });
                        byShift[shift].push(pred);
                        if (pred.isHighValue) {
                            highValueMatches.push(pred);
                        }
                    }
                }

                const current = byShift[currentShift][0];
                const opposite = byShift[!currentShift][0];
                const bestAtGc0 = opposite.priority > current.priority ? opposite : current;

                results.push({
                    offset,
                    byShift,
                    current,
                    opposite,
                    bestAtGc0,
                    hasHighValue: highValueMatches.length > 0,
                    hasHighValueAtGc0: current.isHighValue || opposite.isHighValue,
                    highValueMatches
                });
            }
            return results;
        },

        canSeasonShiftForTarget: (desiredShift) => {
            if (!Game.Has?.('Season switcher')) return null;
            if (FtHoFPlanner.hasSeasonShift() === !!desiredShift) return null;
            if ((Game.seasonUses || 0) >= 15) return null;

            const candidates = desiredShift
                ? ["Fool's biscuit", 'Bunny biscuit', 'Lovesick biscuit', 'Ghostly biscuit']
                : ['Festive biscuit'];

            for (const biscuitName of candidates) {
                const upg = Game.Upgrades?.[biscuitName];
                if (!upg || !upg.unlocked || upg.bought) continue;
                const price = GameBridge.getUpgradePrice(biscuitName)
                    || ((Game.seasonTriggerBasePrice || 1e9) + (Game.unbuffedCps || GameBridge.getCpsRaw() || 0) * 60 * Math.pow(1.5, Game.seasonUses || 0));
                if (price <= GameBridge.getCookies() * 0.05 && GameBridge.getCookies() >= price) {
                    return { biscuitName, price, desiredShift: !!desiredShift };
                }
            }
            return null;
        },

        maybeShiftSeasonForCast: (gcOnScreen = 0) => {
            if (!FtHoFPlanner.isAvailable()) return false;
            const curShift = FtHoFPlanner.hasSeasonShift();
            const curPred = FtHoFPlanner.predictSpell(0, { seasonShift: curShift, gcOnScreen });
            const oppPred = FtHoFPlanner.predictSpell(0, { seasonShift: !curShift, gcOnScreen });

            if (!oppPred.isHighValue) return false;
            if (curPred.isHighValue && curPred.priority >= oppPred.priority) return false;

            const shiftPlan = FtHoFPlanner.canSeasonShiftForTarget(!curShift);
            if (!shiftPlan) return false;

            if (GameBridge.setSeason(shiftPlan.biscuitName)) {
                FtHoFPlanner.seasonOverrideUntil = Date.now() + 15000;
                Overlay.log(`FtHoF: Season-shifted (${shiftPlan.biscuitName}) for ${FtHoFPlanner.shortName(oppPred.outcome)}!`, 'combo');
                return true;
            }
            return false;
        },

        isOffset0HighValue: (gcOnScreen = 0) => {
            if (!FtHoFPlanner.isAvailable()) return false;
            const curShift = FtHoFPlanner.hasSeasonShift();
            const curPred = FtHoFPlanner.predictSpell(0, { seasonShift: curShift, gcOnScreen });
            if (curPred.isHighValue) return true;
            const oppPred = FtHoFPlanner.predictSpell(0, { seasonShift: !curShift, gcOnScreen });
            if (oppPred.isHighValue && FtHoFPlanner.canSeasonShiftForTarget(!curShift)) return true;
            return false;
        },

        isQueueReady: () => {
            const grimoire = GameBridge.getGrimoire();
            if (!grimoire || !FtHoFPlanner.isAvailable()) return false;
            const magicM = grimoire.magicM || 0;
            if (magicM <= 0 || (grimoire.magic || 0) < Intelligence.calcFtHoFCost(magicM)) return false;
            return FtHoFPlanner.isOffset0HighValue(0);
        },

        isSeasonOverrideActive: () => Date.now() < FtHoFPlanner.seasonOverrideUntil,

        predictSpellSuccess: (offset = 0, spellFailBase = 0.15, extraFail = 0, opts = {}) => {
            const grimoire = opts.grimoire || GameBridge.getGrimoire();
            const gameSeed = opts.seed !== undefined ? opts.seed : (Game.seed || '');
            const spellsCastTotal = opts.spellsCastTotal !== undefined
                ? opts.spellsCastTotal
                : (grimoire?.spellsCastTotal || 0);
            const rng = createSeededRandom(`${gameSeed}/${spellsCastTotal + offset}`);

            let failChance = spellFailBase;
            const hasMagicAdept = opts.forceAdept !== undefined ? !!opts.forceAdept : GameBridge.hasBuff('Magic adept');
            const hasMagicInept = opts.forceInept !== undefined ? !!opts.forceInept : GameBridge.hasBuff('Magic inept');
            if (hasMagicAdept) failChance *= 0.1;
            if (hasMagicInept) failChance *= 5;
            const supremeIntellect = opts.supremeIntellect !== undefined
                ? (Number(opts.supremeIntellect) || 0)
                : (typeof Game.auraMult === 'function' ? (Game.auraMult('Supreme Intellect') || 0) : 0);
            failChance *= 1 + 0.1 * supremeIntellect;
            failChance += extraFail;
            if (typeof opts.failChanceMax === 'number') {
                failChance = Math.max(failChance, opts.failChanceMax);
            }
            return rng() < (1 - failChance);
        },

        // Verified live v2.058 (minigameGrimoire.js L189-214 & L311-324):
        // GFD picks deterministically from eligible spells using seed/(spellsCastTotal+offset),
        // advances spellsCastTotal by +1 immediately, then casts the inner spell 1s later with
        // {cost: halfCost, failChanceMax: 0.5, passthrough: true} seeded on seed/(spellsCastTotal+offset+1)!
        predictGFD: (offset = 0, opts = {}) => {
            const grimoire = opts.grimoire || GameBridge.getGrimoire();
            const gameSeed = opts.seed !== undefined ? opts.seed : (Game.seed || '');
            const spellsCastTotal = opts.spellsCastTotal !== undefined
                ? opts.spellsCastTotal
                : (grimoire?.spellsCastTotal || 0);
            const spellsObj = grimoire?.spells || {};
            const gfdSpell = spellsObj["gambler's fever dream"];
            if (!gfdSpell) {
                return { spellKey: null, innerBackfire: true, innerFailChance: 0.5, isSafeBurn: false };
            }

            const getCost = (sp) => {
                if (typeof grimoire.getSpellCost === 'function') return grimoire.getSpellCost(sp);
                const mM = grimoire.magicM || 0;
                return Math.floor((sp.costMin || 0) + mM * (sp.costPercent || 0));
            };
            const currentMagic = opts.magic !== undefined ? opts.magic : (grimoire.magic || 0);
            const selfCost = getCost(gfdSpell);
            const eligibleKeys = [];
            for (const key in spellsObj) {
                if (key === "gambler's fever dream") continue;
                const sp = spellsObj[key];
                if (!sp) continue;
                if ((currentMagic - selfCost) >= getCost(sp) * 0.5) {
                    eligibleKeys.push(key);
                }
            }
            if (eligibleKeys.length === 0) {
                return { spellKey: null, innerBackfire: true, innerFailChance: 0.5, isSafeBurn: false };
            }

            // 1. GFD itself has no fail property -> always runs win() -> choose(eligibleKeys)
            const pickRng = createSeededRandom(`${gameSeed}/${spellsCastTotal + offset}`);
            const chosenKey = eligibleKeys[Math.floor(pickRng() * eligibleKeys.length)];

            // 2. Inner spell runs after GFD increments spellsCastTotal (+1), with failChanceMax: 0.50 floor
            const extraFail = chosenKey === 'hand of fate' ? 0.15 * GameBridge.getGoldenCookieCount() : 0;
            const innerSucceeds = FtHoFPlanner.predictSpellSuccess(offset + 1, 0.15, extraFail, {
                ...opts,
                grimoire,
                seed: gameSeed,
                spellsCastTotal,
                failChanceMax: 0.5
            });
            const innerBackfire = !innerSucceeds;

            // Block dangerous GFD rolls: backfiring CBG (15m Clot), backfiring Spontaneous Edifice (deletes building),
            // backfiring Stretch Time (shortens buffs), Resurrect Abomination (spawns wrinkler), or accidental FtHoF backfire.
            const dangerousBackfire = innerBackfire && (
                chosenKey === 'conjure baked goods' ||
                chosenKey === 'spontaneous edifice' ||
                chosenKey === 'stretch time' ||
                chosenKey === 'hand of fate'
            );
            const isSafeBurn = chosenKey !== 'resurrect abomination' && !dangerousBackfire;

            return {
                spellKey: chosenKey,
                innerBackfire,
                innerFailChance: 0.5,
                isSafeBurn
            };
        },

        findNearestHighValueOffset: (horizon = 25) => {
            if (!FtHoFPlanner.isAvailable()) return -1;
            const list = FtHoFPlanner.forecast(horizon);
            const curShift = FtHoFPlanner.hasSeasonShift();
            for (const entry of list) {
                const cur = entry.byShift[curShift][0];
                if (cur.isHighValue) return entry.offset;
                const opp = entry.byShift[!curShift][0];
                if (opp.isHighValue && FtHoFPlanner.canSeasonShiftForTarget(!curShift)) return entry.offset;
            }
            return -1;
        },

        getQueueStrip: (count = 4) => {
            if (!GameBridge.getGrimoire()) return 'Locked';
            if (!FtHoFPlanner.isAvailable()) return 'No seed';
            const list = FtHoFPlanner.forecast(Math.max(0, count - 1));
            const curShift = FtHoFPlanner.hasSeasonShift();
            const parts = [];
            for (let i = 0; i < count && i < list.length; i++) {
                const entry = list[i];
                const cur = entry.byShift[curShift][0];
                const opp = entry.byShift[!curShift][0];
                if (!cur.isHighValue && opp.isHighValue && Game.Has?.('Season switcher')) {
                    parts.push(`${FtHoFPlanner.shortName(opp.outcome)}*`);
                } else {
                    parts.push(FtHoFPlanner.shortName(cur.outcome));
                }
            }
            return parts.join(' · ');
        },

        getNextHighValueSummary: (horizon = 15) => {
            if (!GameBridge.getGrimoire()) return 'Locked';
            if (!FtHoFPlanner.isAvailable()) return 'No seed';
            const list = FtHoFPlanner.forecast(horizon);
            const curShift = FtHoFPlanner.hasSeasonShift();
            for (const entry of list) {
                const cur = entry.byShift[curShift][0];
                if (cur.isHighValue) {
                    const tag = FtHoFPlanner.shortName(cur.outcome);
                    return entry.offset === 0 ? `NOW: ${tag}` : `+${entry.offset}: ${tag}`;
                }
                const opp = entry.byShift[!curShift][0];
                if (opp.isHighValue && Game.Has?.('Season switcher')) {
                    const tag = FtHoFPlanner.shortName(opp.outcome);
                    return entry.offset === 0 ? `NOW: ${tag} ↻` : `+${entry.offset}: ${tag} ↻`;
                }
                // Check held-GC backfire Elder Frenzy / Lump at gcOnScreen 1..3
                const heldMatch = entry.highValueMatches.find(m => m.seasonShift === curShift && m.gcOnScreen > 0);
                if (heldMatch) {
                    const tag = FtHoFPlanner.shortName(heldMatch.outcome);
                    return entry.offset === 0 ? `NOW: ${tag} (+${heldMatch.gcOnScreen}GC)` : `+${entry.offset}: ${tag}`;
                }
            }
            return `None (${horizon})`;
        }
    };

    // --- 5. Mega-Combo Engine (Intelligence, GodzamokManager, ComboManager) ---

    const Intelligence = {
        soldWizardTowers: 0,
        lastDualCastTime: 0,
        didStretchTimeThisCombo: false,
        heldShimmers: new Map(),      // shimmer object -> { outcome, isHighValue, createdAt }
        heldShimmerIds: new Set(),
        junkFtHoFShimmers: new Set(), // shimmer objects left unpopped to avoid debuffs & feed Dragon's Fortune
        junkFtHoFIds: new Set(),

        resetState: () => {
            Intelligence.soldWizardTowers = 0;
            Intelligence.lastDualCastTime = 0;
            Intelligence.didStretchTimeThisCombo = false;
            Intelligence.heldShimmers.clear();
            Intelligence.heldShimmerIds.clear();
            Intelligence.junkFtHoFShimmers.clear();
            Intelligence.junkFtHoFIds.clear();
            FtHoFPlanner.seasonOverrideUntil = 0;
        },

        getSpellCost: (grimoire, spellName) => {
            if (!grimoire?.spells || !spellName) return Infinity;
            const spell = grimoire.spells[spellName.toLowerCase()];
            if (!spell) return Infinity;
            return typeof grimoire.getSpellCost === 'function'
                ? grimoire.getSpellCost(spell)
                : Math.floor((spell.costMin || 0) + (grimoire.magicM || 0) * (spell.costPercent || 0));
        },

        pruneShimmerTracking: () => {
            const live = new Set(GameBridge.getShimmers());
            const liveIds = new Set();
            for (const s of live) {
                if (s && s.id !== undefined) liveIds.add(s.id);
            }
            for (const s of [...Intelligence.heldShimmers.keys()]) {
                if (!live.has(s)) Intelligence.heldShimmers.delete(s);
            }
            for (const id of [...Intelligence.heldShimmerIds]) {
                if (!liveIds.has(id)) Intelligence.heldShimmerIds.delete(id);
            }
            for (const s of [...Intelligence.junkFtHoFShimmers]) {
                if (!live.has(s)) Intelligence.junkFtHoFShimmers.delete(s);
            }
            for (const id of [...Intelligence.junkFtHoFIds]) {
                if (!liveIds.has(id)) Intelligence.junkFtHoFIds.delete(id);
            }
        },

        isHeldOrJunkFtHoFShimmer: (s) => {
            if (!s || s.type !== 'golden') return false;
            if (s.noCount) return false; // Always click cookie storm drops
            if (Intelligence.heldShimmers.has(s)) return true;
            if (s.id !== undefined && Intelligence.heldShimmerIds.has(s.id)) return true;
            if (Intelligence.junkFtHoFShimmers.has(s)) return true;
            if (s.id !== undefined && Intelligence.junkFtHoFIds.has(s.id)) return true;

            // Fallback detection for unpopped FtHoF junk/wrath shimmers (e.g. across reloads or pre-existing)
            if (s.forceObj && typeof s.forceObj === 'object' && !s.spawnLead) {
                const force = typeof s.force === 'string' ? s.force : '';
                if (FtHoFPlanner.JUNK_SPELLS.has(force)) return true;
                if (s.forceObj.wrath && force && !FtHoFPlanner.HIGH_VALUE_SPELLS.has(force)) return true;
            }
            return false;
        },

        _holdShimmer: (s, predictedOutcome = '') => {
            if (!s) return;
            const outcome = (typeof s.force === 'string' && s.force.length > 0) ? s.force : predictedOutcome;
            const isHighValue = outcome ? FtHoFPlanner.HIGH_VALUE_SPELLS.has(outcome) : !(s.forceObj && s.forceObj.wrath);
            Intelligence.heldShimmers.set(s, {
                shimmer: s,
                id: s.id,
                outcome,
                isHighValue,
                createdAt: Date.now()
            });
            if (s.id !== undefined) Intelligence.heldShimmerIds.add(s.id);
        },

        _markJunkShimmer: (s) => {
            if (!s) return;
            Intelligence.heldShimmers.delete(s);
            if (s.id !== undefined) Intelligence.heldShimmerIds.delete(s.id);
            Intelligence.junkFtHoFShimmers.add(s);
            if (s.id !== undefined) Intelligence.junkFtHoFIds.add(s.id);
        },

        calcMagicM: (towers, level = 1) => {
            const t = Math.max(towers || 0, 1);
            const l = Math.max(level || 0, 1);
            return Math.floor(4 + Math.pow(t, 0.6) + Math.log((t + (l - 1) * 10) / 15 + 1) * 15);
        },

        calcFtHoFCost: (magicM) => {
            const siMult = typeof Game.auraMult === 'function' ? (1 - 0.1 * Game.auraMult('Supreme Intellect')) : 1;
            return Math.floor((10 + 0.6 * (magicM || 0)) * siMult);
        },

        findDualCastTarget: (currentTowers, level, remainingMagicAfterFirst) => {
            if (!Number.isFinite(currentTowers) || currentTowers <= 1) return null;
            for (let target = currentTowers - 1; target >= 1; target--) {
                const m2 = Intelligence.calcMagicM(target, level);
                const c2 = Intelligence.calcFtHoFCost(m2);
                if (m2 >= c2 && remainingMagicAfterFirst >= c2) {
                    return target;
                }
            }
            return null;
        },

        // Verified exact optimal Quad-Cast plan: finds (t2, t3, t4) rebuying ONLY up to smallest t3 <= t1
        // BEFORE lump refill so we never hit the T >= 800 refill clamp trap!
        findQuadCastPlan: (t1, level = 1, magic1 = null) => {
            if (!Number.isFinite(t1) || t1 <= 1) return null;
            const lvl = Math.max(level || 0, 1);
            const m1 = Intelligence.calcMagicM(t1, lvl);
            const curMagic = magic1 === null ? m1 : magic1;
            const c1 = Intelligence.calcFtHoFCost(m1);
            if (curMagic < c1) return null;

            const rem1 = curMagic - c1;
            const t2 = Intelligence.findDualCastTarget(t1, lvl, rem1);
            if (t2 === null) return null;

            const m2 = Intelligence.calcMagicM(t2, lvl);
            const c2 = Intelligence.calcFtHoFCost(m2);
            const rem2 = Math.min(rem1, m2) - c2;
            if (rem2 < 0) return null;

            for (let t3 = t2 + 1; t3 <= t1; t3++) {
                const m3 = Intelligence.calcMagicM(t3, lvl);
                const magicAfterRefill = Math.min(rem2 + 100, m3);
                const c3 = Intelligence.calcFtHoFCost(m3);
                if (magicAfterRefill < c3) continue;
                const rem3 = magicAfterRefill - c3;
                const t4 = Intelligence.findDualCastTarget(t3, lvl, rem3);
                if (t4 !== null) {
                    return { t1, t2, t3, t4, m1, c1, m2, c2, m3, c3, rem2, magicAfterRefill };
                }
            }
            return null;
        },

        canDualCastNow: () => {
            const grimoire = GameBridge.getGrimoire();
            const wizard = Game.Objects?.['Wizard tower'];
            if (!grimoire || !wizard || (wizard.amount || 0) <= 1) return false;
            const m1 = grimoire.magicM || Intelligence.calcMagicM(wizard.amount, wizard.level || 1);
            const c1 = Intelligence.calcFtHoFCost(m1);
            if ((grimoire.magic || 0) < c1) return false;
            return Intelligence.findDualCastTarget(wizard.amount, wizard.level || 1, (grimoire.magic || 0) - c1) !== null;
        },

        canQuadCastNow: () => {
            const grimoire = GameBridge.getGrimoire();
            const wizard = Game.Objects?.['Wizard tower'];
            if (!grimoire || !wizard || (wizard.amount || 0) <= 1) return false;
            const canSpendLump = GameBridge.getLumps() >= 101 || (GameBridge.getLumps() >= 1 && !Game.Has?.('Sugar baking'));
            if (!canSpendLump || !Game.canRefillLump?.()) return false;
            return Intelligence.findQuadCastPlan(wizard.amount, wizard.level || 1, grimoire.magic || 0) !== null;
        },

        _buyWizardTowersExact: (wizard, count) => {
            if (!wizard || count <= 0 || Game.buyMode === -1) return 0;
            let bought = 0;
            let remaining = count;
            while (remaining > 0) {
                let chunk = 1;
                if (typeof wizard.getSumPrice === 'function') {
                    if (remaining >= 100 && GameBridge.getCookies() >= wizard.getSumPrice(100)) chunk = 100;
                    else if (remaining >= 10 && GameBridge.getCookies() >= wizard.getSumPrice(10)) chunk = 10;
                }
                const price = chunk > 1
                    ? wizard.getSumPrice(chunk)
                    : (typeof wizard.getPrice === 'function' ? wizard.getPrice() : (wizard.price || Infinity));
                if (GameBridge.getCookies() < price) break;
                const before = wizard.amount || 0;
                if (!GameBridge.buyBuilding(wizard.id, chunk)) break;
                const gained = Math.max(1, (wizard.amount || 0) - before);
                remaining = Math.max(0, remaining - gained);
                bought += gained;
            }
            return bought;
        },

        _rebuyWizardTowers: () => {
            if (Intelligence.soldWizardTowers <= 0 || Game.buyMode === -1) return;
            const wizard = Game.Objects?.['Wizard tower'];
            if (!wizard) { Intelligence.soldWizardTowers = 0; return; }
            const bought = Intelligence._buyWizardTowersExact(wizard, Intelligence.soldWizardTowers);
            Intelligence.soldWizardTowers = Math.max(0, Intelligence.soldWizardTowers - bought);
            if (bought > 0) {
                if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
                Overlay.log(`Grimoire: Rebought ${bought} Wizard Towers`, 'info');
            }
        },

        _castFtHoFAndHold: (grimoire) => {
            const gcBefore = GameBridge.getGoldenCookieCount();
            if (FtHoFPlanner.isAvailable()) {
                FtHoFPlanner.maybeShiftSeasonForCast(gcBefore);
            }
            const predicted = FtHoFPlanner.isAvailable()
                ? FtHoFPlanner.predictSpell(0, { gcOnScreen: gcBefore })
                : null;
            const shimmersBefore = new Set(GameBridge.getShimmers());
            if (!GameBridge.castSpell(grimoire, 'hand of fate')) return null;

            const spawned = [];
            for (const s of GameBridge.getShimmers()) {
                if (s && s.type === 'golden' && !shimmersBefore.has(s)) {
                    Intelligence._holdShimmer(s, predicted?.outcome || '');
                    spawned.push(s);
                }
            }
            return { predicted, spawned };
        },

        _popHeldShimmersAndComboActivate: () => {
            Intelligence.pruneShimmerTracking();
            if (Intelligence.heldShimmers.size === 0) return;

            const entries = [...Intelligence.heldShimmers.values()];
            const bsAndLump = [];
            const clickFrenzies = [];
            const elderFrenzies = [];
            const unknownGood = [];
            const junk = [];

            for (const entry of entries) {
                const s = entry.shimmer;
                const outcome = (typeof s.force === 'string' && s.force.length > 0) ? s.force : (entry.outcome || '');
                if (outcome === 'building special' || outcome === 'free sugar lump') {
                    bsAndLump.push(entry);
                } else if (outcome === 'click frenzy') {
                    clickFrenzies.push(entry);
                } else if (outcome === 'blood frenzy') {
                    elderFrenzies.push(entry);
                } else if (!outcome && !(s.forceObj && s.forceObj.wrath)) {
                    unknownGood.push(entry);
                } else {
                    junk.push(entry);
                }
            }

            // Mark junk/wrath FtHoF shimmers unpopped (avoids debuffs AND feeds Dragon's Fortune!)
            for (const entry of junk) {
                Intelligence._markJunkShimmer(entry.shimmer);
            }

            const preState = ComboManager.getComboState();
            const willHaveClick = preState.hasClickBuff || clickFrenzies.length > 0;
            const willHaveProduction = (preState.hasFrenzy || preState.hasDragonHarvest || preState.hasElderFrenzy || elderFrenzies.length > 0) && willHaveClick;
            const willBeMega = (preState.hasFrenzy || preState.hasDragonHarvest || preState.hasElderFrenzy || elderFrenzies.length > 0)
                && (preState.hasBuildingSpecial || preState.hasElderFrenzy || bsAndLump.some(e => (e.shimmer?.force || e.outcome) === 'building special') || elderFrenzies.length > 0)
                && willHaveClick;

            // Step 2: Golden Switch ON FIRST (before BS/EF/Loans/Sugar Frenzy explode 1h CpS cost!)
            if (willHaveProduction && !GameBridge.isGoldenSwitchOn()) {
                const gsPrice = GameBridge.getUpgradePrice('Golden switch [off]') || (GameBridge.getCps() * 3600);
                if (Game.Upgrades?.['Golden switch [off]']?.unlocked && GameBridge.getCookies() >= gsPrice) {
                    if (GameBridge.setGoldenSwitch(true)) {
                        ComboManager.managedGoldenSwitch = true;
                        Overlay.log('Combo: Golden Switch ON (pre-pop)!', 'combo');
                    }
                }
            }

            // Step 3: Bank Loans AFTER Golden Switch (Loan 1 on combo; Loans 2 & 3 on Mega-Combo)
            // Never stack new Loans while a severe CpS debuff (Loan 1/2 interest or Clot) is active!
            const market = GameBridge.getStocks();
            if (market && typeof market.takeLoan === 'function' && !preState.hasSevereCpsDebuff) {
                const office = market.officeLevel || 0;
                const tryLoan = (num, minOffice) => {
                    if (office < minOffice) return;
                    if (GameBridge.hasBuff(`Loan ${num}`) || GameBridge.hasBuff(`Loan ${num} (interest)`)) return;
                    market.takeLoan(num);
                    Overlay.log(`Combo: Activated Bank Loan ${num}!`, 'combo');
                };
                if (willHaveProduction) tryLoan(1, 2);
                if (willBeMega) {
                    tryLoan(2, 4);
                    tryLoan(3, 5);
                }
            }

            // Step 4: Sugar Frenzy on Mega-Combo (preserving 100-lump cap: >= 101 lumps)
            if (willBeMega && GameBridge.getLumps() >= 101 && Game.Upgrades?.['Sugar craving']?.bought && !Game.Upgrades?.['Sugar frenzy']?.bought) {
                if (GameBridge.buyUpgrade('Sugar frenzy')) {
                    Overlay.log('Combo: Activated Sugar Frenzy (3x CpS)!', 'combo');
                }
            }

            // Step 5: Pop held FtHoF shimmers in STRICT synchronous order:
            // building special & free sugar lump -> click frenzy -> blood frenzy (Elder Frenzy) LAST!
            const popOrdered = [...bsAndLump, ...unknownGood, ...clickFrenzies, ...elderFrenzies];
            for (const entry of popOrdered) {
                Intelligence.heldShimmers.delete(entry.shimmer);
                if (entry.shimmer.id !== undefined) Intelligence.heldShimmerIds.delete(entry.shimmer.id);
                GameBridge.clickShimmer(entry.shimmer);
            }

            if (popOrdered.length > 0 && typeof Game.CalculateGains === 'function') {
                Game.CalculateGains();
            }

            // Step 6: Godzamok mass-sell synchronously -> Game.CalculateGains()
            const postState = ComboManager.getComboState();
            if ((postState.hasClickFrenzy || postState.hasDragonflight) && Game.buyMode !== -1 && Game.hasGod?.('ruin') && !GodzamokManager.isActive) {
                GodzamokManager.executeSell();
                if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
            }

            // Step 7: Mid-Combo Pantheon Swap (Mokalsium -> Diamond) -> Game.CalculateGains()
            PantheonManager.maybeSwapMokalsiumForCombo();

            // Step 8: Mid-Combo Dragon Aura Swap -> Game.CalculateGains()
            DragonManager.swapForActiveCombo();
        },

        _shouldCastIntoNaturalBuffs: (grimoire, hasFrenzy, hasDragonHarvest, hasBuildingSpecial) => {
            if (!hasFrenzy && !hasDragonHarvest) return false;
            const combo = ComboManager.getComboState();
            // Never waste FtHoF / Wizard Towers / Godzamok during severe CpS debuffs (Loan 1/2 interest -75%/-90% or Clot -50%)!
            if (combo.hasSevereCpsDebuff) return false;
            if (!FtHoFPlanner.isAvailable()) return hasFrenzy; // Classic fallback when Game.seed absent (unit tests)

            const wizard = Game.Objects?.['Wizard tower'];
            const canDual = Intelligence.canDualCastNow();
            const canQuad = Intelligence.canQuadCastNow();
            const windowSize = canQuad ? 3 : (canDual ? 1 : 0);
            const forecast = FtHoFPlanner.forecast(windowSize);

            // Deep-endgame stacked-buff gating: once this run has already baked > 1e8 seconds (~3+ years) of raw CpS,
            // a solo Frenzy + Click Frenzy barely moves the ascension bar and drains buildings on rebuy.
            // Wait ~10-25 min for stacked natural buffs (Frenzy + BS, Frenzy + DH, or DH + BS) unless offset 0 is Elder Frenzy or Free Sugar Lump!
            const rawCps = Game.cookiesPsRawHighest || GameBridge.getCpsRaw() || 0;
            const isDeepEndgameRun = GameBridge.getPrestige() >= 1e9 && rawCps > 0 && (Game.cookiesEarned || 0) > rawCps * 1e8;
            const hasStackedNatural = (hasFrenzy && (hasBuildingSpecial || hasDragonHarvest)) || (hasDragonHarvest && hasBuildingSpecial);
            if (isDeepEndgameRun && !hasStackedNatural) {
                const curShift = FtHoFPlanner.hasSeasonShift();
                const off0Cur = forecast[0]?.byShift?.[curShift]?.[0]?.outcome;
                const off0Opp = forecast[0]?.byShift?.[!curShift]?.[0]?.outcome;
                const isSpecialImmediate = off0Cur === 'blood frenzy' || off0Cur === 'free sugar lump' ||
                    ((off0Opp === 'blood frenzy' || off0Opp === 'free sugar lump') && !!FtHoFPlanner.canSeasonShiftForTarget(!curShift));
                if (!isSpecialImmediate) return false;
            }

            // Check if any cast in our immediate castable window yields a high-value spell
            const curShift = FtHoFPlanner.hasSeasonShift();
            for (let i = 0; i <= windowSize && i < forecast.length; i++) {
                const entry = forecast[i];
                const gcCheckMax = Math.min(i, 3);
                for (let gc = 0; gc <= gcCheckMax; gc++) {
                    if (entry.byShift[curShift][gc]?.isHighValue) return true;
                    if (entry.byShift[!curShift][gc]?.isHighValue && FtHoFPlanner.canSeasonShiftForTarget(!curShift)) return true;
                }
            }
            // If a Building Special or Dragon Harvest is already stacked with Frenzy, check if offset 0..1 has anything useful
            return !!(hasFrenzy && hasBuildingSpecial && wizard && (grimoire.magic || 0) >= (grimoire.magicM || 1) - 1 && forecast[0]?.hasHighValue);
        },

        _tryDiminishIneptitudeBeforeFtHoF: (grimoire, gcOnScreen = 0) => {
            if (!FtHoFPlanner.isAvailable() || !grimoire?.spells?.['diminish ineptitude']) return false;
            if (GameBridge.hasBuff('Magic adept') || GameBridge.hasBuff('Magic inept')) return false;

            const diCost = Intelligence.getSpellCost(grimoire, 'diminish ineptitude');
            const fthofCost = Intelligence.getSpellCost(grimoire, 'hand of fate');
            if ((grimoire.magic || 0) < diCost + fthofCost) return false;

            const cur0 = FtHoFPlanner.predictSpell(0, { gcOnScreen });
            const diSuccess = FtHoFPlanner.predictSpellSuccess(0, 0.15);

            // Case A: Rescue a backfiring Click Frenzy / Building Special at offset 1 using Magic adept!
            if (!cur0.isHighValue && diSuccess) {
                const rescued1 = FtHoFPlanner.predictSpell(1, { forceAdept: true, gcOnScreen });
                const normal1 = FtHoFPlanner.predictSpell(1, { gcOnScreen });
                if ((rescued1.outcome === 'click frenzy' || rescued1.outcome === 'building special') && !normal1.isHighValue) {
                    if (GameBridge.castSpell(grimoire, 'diminish ineptitude')) {
                        Overlay.log(`Grimoire: Cast Diminish Ineptitude to rescue ${FtHoFPlanner.shortName(rescued1.outcome)}!`, 'combo');
                        return true;
                    }
                }
            }

            // Case B: Deliberately flip offset 1 into 666x Elder Frenzy via guaranteed Magic inept backfire!
            if (!cur0.isHighValue && !diSuccess) {
                const flipped1 = FtHoFPlanner.predictSpell(1, { forceInept: true, gcOnScreen });
                const normal1 = FtHoFPlanner.predictSpell(1, { gcOnScreen });
                if (flipped1.outcome === 'blood frenzy' && normal1.outcome !== 'blood frenzy') {
                    if (GameBridge.castSpell(grimoire, 'diminish ineptitude')) {
                        Overlay.log('Grimoire: Armed Magic inept to force Elder Frenzy!', 'combo');
                        return true;
                    }
                }
            }
            return false;
        },

        _tryHexaCastCaramelized: (grimoire, quadPlan, wizard) => {
            const lumpState = GameBridge.getLumpState();
            if (!lumpState || !lumpState.isRipe || lumpState.type !== 4) return false;
            const sugarFrenzyReserve = (Game.Upgrades?.['Sugar craving']?.bought && !Game.Upgrades?.['Sugar frenzy']?.bought) ? 1 : 0;
            const minLumps = Game.Has?.('Sugar baking') ? (101 + sugarFrenzyReserve) : 1;
            if (GameBridge.getLumps() < minLumps) return false;
            if (!GameBridge.harvestRipeLump()) return false;

            Overlay.log('Grimoire: Harvested Caramelized Lump for Hexa-Cast!', 'combo');
            const needToT3 = Math.max(0, quadPlan.t3 - (wizard.amount || 0));
            const rebuyCost = needToT3 > 0 && typeof wizard.getSumPrice === 'function' ? wizard.getSumPrice(needToT3) : 0;
            if (needToT3 > 0 && GameBridge.getCookies() < rebuyCost) return false;

            const rebought = Intelligence._buyWizardTowersExact(wizard, needToT3);
            Intelligence.soldWizardTowers = Math.max(0, Intelligence.soldWizardTowers - rebought);
            if (typeof grimoire.computeMagicM === 'function') grimoire.computeMagicM();
            if ((wizard.amount || 0) < quadPlan.t3) return false;

            return GameBridge.refillMagic(grimoire, () => {
                const cast5 = Intelligence._castFtHoFAndHold(grimoire);
                if (cast5) {
                    Overlay.log('Grimoire: Hexa-Cast #5!', 'combo');
                    const sellFor6 = (wizard.amount || 0) - quadPlan.t4;
                    if (sellFor6 > 0 && GameBridge.sellBuilding(wizard.id, sellFor6)) {
                        Intelligence.soldWizardTowers += sellFor6;
                        Intelligence.lastDualCastTime = Date.now();
                        if (typeof grimoire.computeMagicM === 'function') grimoire.computeMagicM();
                        const cast6 = Intelligence._castFtHoFAndHold(grimoire);
                        if (cast6) Overlay.log(`Grimoire: Hexa-Cast #6 (sold ${sellFor6} -> ${quadPlan.t4})!`, 'combo');
                    }
                }
            });
        },

        _tryStretchTimeOnMegaCombo: (grimoire, combo) => {
            if (!combo.isMegaCombo) {
                Intelligence.didStretchTimeThisCombo = false;
                return false;
            }
            if (Intelligence.didStretchTimeThisCombo || !grimoire?.spells?.['stretch time']) return false;
            const cost = Intelligence.getSpellCost(grimoire, 'stretch time');
            if ((grimoire.magic || 0) < cost) return false;
            if (FtHoFPlanner.isAvailable()) {
                if (FtHoFPlanner.isOffset0HighValue(GameBridge.getGoldenCookieCount())) return false;
                if (!FtHoFPlanner.predictSpellSuccess(0, 0.15)) return false;
            }
            if (GameBridge.castSpell(grimoire, 'stretch time')) {
                Intelligence.didStretchTimeThisCombo = true;
                Overlay.log('Grimoire: Cast Stretch Time (+10% combo duration)!', 'combo');
                return true;
            }
            return false;
        },

        _trySpontaneousEdifice: (grimoire) => {
            if (!grimoire?.spells?.['spontaneous edifice']) return false;
            const cost = Intelligence.getSpellCost(grimoire, 'spontaneous edifice');
            if ((grimoire.magic || 0) < cost) return false;

            const objects = GameBridge.getObjects();
            let topBuilding = null;
            for (const obj of objects) {
                if (obj && !obj.locked) topBuilding = obj;
            }
            if (!topBuilding || (topBuilding.amount || 0) >= 400) return false;
            const price = typeof topBuilding.getPrice === 'function' ? topBuilding.getPrice() : (topBuilding.price || Infinity);
            if (!Number.isFinite(price) || GameBridge.getCookies() * 2 < price) return false;

            if (FtHoFPlanner.isAvailable()) {
                const nearestHv = FtHoFPlanner.findNearestHighValueOffset(2);
                if (nearestHv >= 0) return false;
                if (!FtHoFPlanner.predictSpellSuccess(0, 0.15)) return false;
            }

            if (GameBridge.castSpell(grimoire, 'spontaneous edifice')) {
                Overlay.log('Grimoire: Cast Spontaneous Edifice (free building)!', 'combo');
                return true;
            }
            return false;
        },

        tick: () => {
            const grimoire = GameBridge.getGrimoire();
            if (!grimoire) return;
            Intelligence.pruneShimmerTracking();

            const magicM = grimoire.magicM || 0;
            const currentMagic = grimoire.magic || 0;
            const combo = ComboManager.getComboState();
            const hasFrenzy = combo.hasFrenzy;
            const hasDragonHarvest = combo.hasDragonHarvest;
            const hasBuildingSpecial = combo.hasBuildingSpecial;
            const hasClickFrenzy = combo.hasClickFrenzy;
            const hasDragonflight = combo.hasDragonflight;

            // Rebuy sold Wizard Towers once combo window is over
            if (Intelligence.soldWizardTowers > 0 && !hasClickFrenzy && !hasDragonflight && (Date.now() - Intelligence.lastDualCastTime > 5000)) {
                Intelligence._rebuyWizardTowers();
            }

            // Stretch Time (+10% buff duration) on live Mega-Combos when guaranteed safe
            Intelligence._tryStretchTimeOnMegaCombo(grimoire, combo);

            // Always pop natural GCs before casting FtHoF to avoid +15% backfire risk
            const naturalGoldensOnScreen = GameBridge.getShimmers()
                .filter(s => s?.type === 'golden' && !s.noCount && !Intelligence.isHeldOrJunkFtHoFShimmer(s)).length;

            // Rescue or Elder-Frenzy flip with Diminish Ineptitude right before FtHoF when appropriate
            if ((hasFrenzy || hasDragonHarvest) && !hasClickFrenzy && !hasDragonflight && naturalGoldensOnScreen === 0) {
                Intelligence._tryDiminishIneptitudeBeforeFtHoF(grimoire, GameBridge.getGoldenCookieCount());
            }

            const wantsCast = !hasClickFrenzy && !hasDragonflight && naturalGoldensOnScreen === 0 &&
                Intelligence._shouldCastIntoNaturalBuffs(grimoire, hasFrenzy, hasDragonHarvest, hasBuildingSpecial);

            if (wantsCast) {
                const wizard = Game.Objects?.['Wizard tower'];
                const t1 = wizard?.amount || 0;
                const lvl = wizard?.level || 1;
                const sugarFrenzyReserve = (Game.Upgrades?.['Sugar craving']?.bought && !Game.Upgrades?.['Sugar frenzy']?.bought) ? 1 : 0;
                const minLumpsForRefill = Game.Has?.('Sugar baking') ? (101 + sugarFrenzyReserve) : 1;
                const canSpendLump = GameBridge.getLumps() >= minLumpsForRefill && !!Game.canRefillLump?.();
                const quadPlan = (wizard && t1 > 1 && Game.buyMode !== -1 && canSpendLump)
                    ? Intelligence.findQuadCastPlan(t1, lvl, grimoire.magic || 0)
                    : null;

                // Decide if Quad-Cast is warranted (Frenzy + BS/DH, or forecasted multi-spell quad window)
                let wantQuadCast = false;
                if (quadPlan) {
                    if (hasBuildingSpecial || hasDragonHarvest) {
                        wantQuadCast = true;
                    } else if (FtHoFPlanner.isAvailable()) {
                        const f4 = FtHoFPlanner.forecast(3);
                        const hvCount = f4.filter(e => e.hasHighValue).length;
                        if (hvCount >= 2) wantQuadCast = true;
                    }
                }

                // Cast 1
                const cast1 = Intelligence._castFtHoFAndHold(grimoire);
                if (cast1) {
                    Overlay.log(`Grimoire: Cast FtHoF${cast1.predicted ? ` (${FtHoFPlanner.shortName(cast1.predicted.outcome)})` : ''}!`, 'combo');

                    // Cast 2 (Dynamic No-Lump Dual-Cast via Wizard Tower sell-down)
                    let didNoLumpDualCast = false;
                    let allowCast2 = true;
                    if (FtHoFPlanner.isAvailable() && !wantQuadCast) {
                        const gcNow = GameBridge.getGoldenCookieCount();
                        const curShift = FtHoFPlanner.hasSeasonShift();
                        const predNowCur = FtHoFPlanner.predictSpell(0, { seasonShift: curShift, gcOnScreen: gcNow });
                        const predNowOpp = FtHoFPlanner.predictSpell(0, { seasonShift: !curShift, gcOnScreen: gcNow });
                        const cast2IsHighValue = predNowCur.isHighValue || (predNowOpp.isHighValue && !!FtHoFPlanner.canSeasonShiftForTarget(!curShift));
                        if (!cast2IsHighValue) {
                            const predAt0Cur = FtHoFPlanner.predictSpell(0, { seasonShift: curShift, gcOnScreen: 0 });
                            const predAt0Opp = FtHoFPlanner.predictSpell(0, { seasonShift: !curShift, gcOnScreen: 0 });
                            const wouldRuinCleanSlot = gcNow > 0 && (predAt0Cur.isHighValue || (predAt0Opp.isHighValue && !!FtHoFPlanner.canSeasonShiftForTarget(!curShift)));
                            const hasDragonsFortune = DragonManager.isAuraUnlocked(GameBridge.getDragonLevel(), DragonManager.resolveAuras().DragonsFortune);
                            if (wouldRuinCleanSlot || !hasDragonsFortune) {
                                allowCast2 = false;
                            }
                        }
                    }
                    if (allowCast2 && wizard && (wizard.amount || 0) > 1 && Game.buyMode !== -1) {
                        const targetTowers = quadPlan
                            ? quadPlan.t2
                            : Intelligence.findDualCastTarget(wizard.amount, lvl, grimoire.magic || 0);
                        if (targetTowers !== null) {
                            const sellAmt = wizard.amount - targetTowers;
                            if (sellAmt > 0 && GameBridge.sellBuilding(wizard.id, sellAmt)) {
                                Intelligence.soldWizardTowers += sellAmt;
                                Intelligence.lastDualCastTime = Date.now();
                                if (typeof grimoire.computeMagicM === 'function') grimoire.computeMagicM();
                                const cast2 = Intelligence._castFtHoFAndHold(grimoire);
                                if (cast2) {
                                    didNoLumpDualCast = true;
                                    Overlay.log(`Grimoire: Dual-Cast FtHoF (sold ${sellAmt} -> ${targetTowers})!`, 'combo');
                                }
                            }
                        }
                    }

                    // Cast 3 & Cast 4 (True Quad-Cast: rebuy ONLY to smallest t3 BEFORE lump refill!)
                    let didQuadCast = false;
                    if (didNoLumpDualCast && wantQuadCast && quadPlan && wizard) {
                        const needToT3 = Math.max(0, quadPlan.t3 - (wizard.amount || 0));
                        const rebuyCost = needToT3 > 0 && typeof wizard.getSumPrice === 'function'
                            ? wizard.getSumPrice(needToT3)
                            : 0;
                        if (needToT3 === 0 || GameBridge.getCookies() >= rebuyCost) {
                            const rebought = Intelligence._buyWizardTowersExact(wizard, needToT3);
                            Intelligence.soldWizardTowers = Math.max(0, Intelligence.soldWizardTowers - rebought);
                            if (typeof grimoire.computeMagicM === 'function') grimoire.computeMagicM();

                            if ((wizard.amount || 0) >= quadPlan.t3) {
                                GameBridge.refillMagic(grimoire, () => {
                                    const cast3 = Intelligence._castFtHoFAndHold(grimoire);
                                    if (cast3) {
                                        didQuadCast = true;
                                        Overlay.log(`Grimoire: Quad-Cast #3 at ${wizard.amount} towers!`, 'combo');
                                        const sellFor4 = (wizard.amount || 0) - quadPlan.t4;
                                        if (sellFor4 > 0 && GameBridge.sellBuilding(wizard.id, sellFor4)) {
                                            Intelligence.soldWizardTowers += sellFor4;
                                            Intelligence.lastDualCastTime = Date.now();
                                            if (typeof grimoire.computeMagicM === 'function') grimoire.computeMagicM();
                                            const cast4 = Intelligence._castFtHoFAndHold(grimoire);
                                            if (cast4) {
                                                Overlay.log(`Grimoire: Quad-Cast #4 (sold ${sellFor4} -> ${quadPlan.t4})!`, 'combo');
                                            }
                                        }
                                    }
                                });
                            }
                        }

                        // Caramelized Lump Hexa-Cast Synergy (#5 & #6!)
                        if (didQuadCast && (hasBuildingSpecial || hasDragonHarvest)) {
                            Intelligence._tryHexaCastCaramelized(grimoire, quadPlan, wizard);
                        }
                    } else if (hasBuildingSpecial && (GameBridge.getLumps() >= 101 || (GameBridge.getLumps() >= 1 && !Game.Has?.('Sugar baking')))) {
                        // Simple lump-refill fallback (e.g. low tower count where Quad-Cast plan isn't available)
                        GameBridge.refillMagic(grimoire, () => {
                            const activeBuffs = Object.values(GameBridge.getBuffs());
                            if (!activeBuffs.some(b => b?.name === 'Frenzy') ||
                                !activeBuffs.some(b => b?.type?.name === 'building buff') ||
                                activeBuffs.some(b => b?.name === 'Click frenzy' || b?.name === 'Dragonflight')) return;
                            const castExtra = Intelligence._castFtHoFAndHold(grimoire);
                            if (castExtra) {
                                Overlay.log(didNoLumpDualCast ? 'Grimoire: Lump Refill -> 3rd FtHoF!' : 'Grimoire: Dual-Cast Force the Hand of Fate!', 'combo');
                            }
                        });
                    }

                    // Synchronously activate GS -> Loans -> Sugar Frenzy -> Pop held shimmers -> Godzamok -> Pantheon -> Dragon!
                    Intelligence._popHeldShimmersAndComboActivate();
                }
            } else if (hasFrenzy && hasBuildingSpecial && !hasClickFrenzy && !hasDragonflight && !wantsCast &&
                FtHoFPlanner.isAvailable() && grimoire.spells?.['conjure baked goods'] &&
                GameBridge.getCookies() >= GameBridge.getCps() * 12000 && FtHoFPlanner.predictSpellSuccess(0, 0.15)) {
                // Early/Mid burst: Conjure Baked Goods (+30m buffed CpS) when FtHoF queue has no combo spell
                if (GameBridge.castSpell(grimoire, 'conjure baked goods')) {
                    Overlay.log('Grimoire: Cast Conjure Baked Goods (+30m buffed CpS)!', 'combo');
                }
            } else if (!hasFrenzy && !hasDragonHarvest && !hasClickFrenzy && !hasDragonflight && magicM > 0 && currentMagic >= magicM - 1) {
                // First check Spontaneous Edifice if top building < 400 and no combo spell in 0..2
                if (!Intelligence._trySpontaneousEdifice(grimoire)) {
                    // Queue Alignment: burn with deterministic Gambler's Fever Dream (verified live v2.058 0.50 floor + passthrough +1)
                    // or safe Haggler's Charm until offset 0 is high-value!
                    if (!FtHoFPlanner.isAvailable() || !FtHoFPlanner.isOffset0HighValue(0)) {
                        const nearestHv = FtHoFPlanner.isAvailable() ? FtHoFPlanner.findNearestHighValueOffset(25) : -1;
                        const gfdPred = (nearestHv < 0 || nearestHv >= 2) && grimoire.spells?.["gambler's fever dream"]
                            ? (FtHoFPlanner.isAvailable() ? FtHoFPlanner.predictGFD(0, { grimoire }) : { isSafeBurn: true, spellKey: 'unknown' })
                            : { isSafeBurn: false, spellKey: null };
                        const canGfd = !!gfdPred.isSafeBurn;
                        const burnSpell = canGfd ? "gambler's fever dream" : "haggler's charm";
                        if (GameBridge.castSpell(grimoire, burnSpell)) {
                            if (FtHoFPlanner.isAvailable()) {
                                const nextInfo = FtHoFPlanner.getNextHighValueSummary(15);
                                Overlay.log(`Grimoire: Aligned queue (${canGfd ? `GFD->${gfdPred.spellKey || '?'}` : 'Haggler'}) · Next: ${nextInfo}`, 'info');
                            }
                        }
                    }
                }
            }
        }
    };

    const GodzamokManager = {
        isActive: false,
        waveCount: 0,
        lastSellTime: 0,
        soldBuildings: [],
        sacrificeTargetNames: ['Farm', 'Mine', 'Factory', 'Bank', 'Temple', 'Shipment', 'Alchemy lab'],

        getRebuyCost: () => {
            let total = 0;
            for (const entry of GodzamokManager.soldBuildings) {
                const obj = Game.ObjectsById?.[entry.id];
                if (!obj || entry.amount <= 0) continue;
                if (typeof obj.getSumPrice === 'function') total += obj.getSumPrice(entry.amount);
                else total += (typeof obj.getPrice === 'function' ? obj.getPrice() : (obj.price || 0)) * entry.amount;
            }
            return total;
        },

        // Verified live v2.058 fix: 'building buff' stores building ID in b.arg2 (NOT b.arg1, which is pow!)
        _getBoostedBuildingIds: (buffs) => {
            const boosted = new Set();
            const objects = GameBridge.getObjects();
            for (const i in buffs) {
                const b = buffs[i];
                if (!b || b.type?.name !== 'building buff') continue;
                if (Number.isInteger(b.arg2) && b.arg2 >= 0) boosted.add(b.arg2);
                const text = `${b.name || ''} ${b.desc || ''}`.toLowerCase();
                for (const obj of objects) {
                    if (!obj?.name) continue;
                    if (text.includes(obj.name.toLowerCase()) || (obj.plural && text.includes(obj.plural.toLowerCase()))) {
                        boosted.add(obj.id);
                    }
                }
            }
            return boosted;
        },

        tick: () => {
            const buffs = GameBridge.getBuffs();
            const fps = Number.isFinite(Game.fps) && Game.fps > 0 ? Game.fps : 30;
            let hasClickFrenzy = false, hasDragonflight = false, hasDevastation = false;
            let clickTimeFrames = 0;
            for (const i in buffs) {
                const b = buffs[i];
                if (!b) continue;
                if (b.name === 'Click frenzy') {
                    hasClickFrenzy = true;
                    if (Number.isFinite(b.time)) clickTimeFrames = Math.max(clickTimeFrames, b.time);
                }
                if (b.name === 'Dragonflight') {
                    hasDragonflight = true;
                    if (Number.isFinite(b.time)) clickTimeFrames = Math.max(clickTimeFrames, b.time);
                }
                if (b.name === 'Devastation') hasDevastation = true;
            }

            const shouldSell = (hasClickFrenzy || hasDragonflight) && Game.buyMode !== -1 && !!Game.hasGod?.('ruin');
            const remainingClickSec = clickTimeFrames / fps;

            if (shouldSell && !GodzamokManager.isActive) {
                GodzamokManager.executeSell(buffs);
                if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
                PantheonManager.maybeSwapMokalsiumForCombo();
            } else if (shouldSell && GodzamokManager.isActive && !hasDevastation && remainingClickSec >= 6 &&
                GodzamokManager.soldBuildings.length > 0 && GodzamokManager.getRebuyCost() <= GameBridge.getCookies() * 0.05) {
                // Multi-Wave Godzamok Re-Sell Loop (e.g. Waves 2 & 3 inside a 26s Click Frenzy!)
                GodzamokManager.executeRebuy();
                GodzamokManager.executeSell(buffs);
                if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
                PantheonManager.maybeSwapMokalsiumForCombo();
            } else if (!hasClickFrenzy && !hasDragonflight && !hasDevastation) {
                if (GodzamokManager.soldBuildings.length > 0 && Game.buyMode !== -1) {
                    GodzamokManager.executeRebuy();
                }
                if (GodzamokManager.isActive) {
                    GodzamokManager.isActive = false;
                }
                GodzamokManager.waveCount = 0;
            }
        },

        executeSell: (buffs = GameBridge.getBuffs()) => {
            const objects = GameBridge.getObjects();
            const cps = GameBridge.getCps();
            const cookies = GameBridge.getCookies();
            const combo = ComboManager.getComboState();
            const globalMult = Game.globalCpsMult || 1;
            const boostedIds = GodzamokManager._getBoostedBuildingIds(buffs);
            const elderBattalionId = GameBridge.getDragonAuraId('Elder Battalion', 3);
            const hasElderBattalion = Game.dragonAura === elderBattalionId || Game.dragonAura2 === elderBattalionId;

            const estimateRebuyCost = (obj, toSell) => {
                const nextPrice = typeof obj.getPrice === 'function' ? obj.getPrice() : (obj.price || 0);
                if (!Number.isFinite(nextPrice) || nextPrice <= 0) return 0;
                // Geometric sum from (amount - toSell) back up to amount: exact for Cookie Clicker's 1.15x price curve
                const geom = nextPrice * (1 - Math.pow(1.15, -toSell)) / 0.15;
                return Math.min(geom, nextPrice * toSell);
            };

            let totalSold = 0;
            const soldList = [];
            for (const obj of objects) {
                if (!obj) continue;
                if (obj.name === 'Wizard tower') continue;
                if (boostedIds.has(obj.id)) continue;
                if (obj.name === 'Grandma' && hasElderBattalion) continue;

                const contribution = ((obj.storedTotalCps || 0) * globalMult) / (cps || 1);
                if (obj.name === 'Cursor' && contribution >= 0.01) continue;

                const isCoreTarget = GodzamokManager.sacrificeTargetNames.includes(obj.name);
                if ((isCoreTarget && contribution < 0.05) || contribution < 0.01) {
                    const toSell = (obj.amount || 0) - 10;
                    if (toSell > 0) {
                        const estRebuy = estimateRebuyCost(obj, toSell);
                        // Cost guard: never bankrupt buildings on weak / debuffed combos, and never sell high-tier non-core buildings when rebuy exceeds 50% bank
                        if (cookies > 0 && estRebuy > 0) {
                            if (combo.hasSevereCpsDebuff && estRebuy > cookies * 0.05) continue;
                            if (!combo.isMegaCombo && estRebuy > cookies * 0.25) continue;
                            if (!isCoreTarget && estRebuy > cookies * 0.5) continue;
                        }
                        if (GameBridge.sellBuilding(obj.id, toSell)) {
                            soldList.push({ id: obj.id, name: obj.name, amount: toSell });
                            totalSold += toSell;
                        }
                    }
                }
            }

            if (totalSold > 0) {
                GodzamokManager.soldBuildings = soldList;
                GodzamokManager.isActive = true;
                GodzamokManager.waveCount++;
                GodzamokManager.lastSellTime = Date.now();
                const waveTag = GodzamokManager.waveCount > 1 ? `Wave #${GodzamokManager.waveCount}: ` : '';
                Overlay.log(`Godzamok: ${waveTag}Sold ${totalSold} buildings (+${totalSold}% click power)!`, 'combo');
            } else {
                GodzamokManager.isActive = true;
            }
        },

        executeRebuy: () => {
            if (Game.buyMode === -1 || GodzamokManager.soldBuildings.length === 0) return;
            let totalRebought = 0;
            const remaining = [];

            for (const entry of GodzamokManager.soldBuildings) {
                const obj = Game.ObjectsById?.[entry.id];
                if (!obj || entry.amount <= 0) continue;
                let left = entry.amount;
                while (left > 0) {
                    let chunk = 1;
                    if (typeof obj.getSumPrice === 'function') {
                        if (left >= 100 && GameBridge.getCookies() >= obj.getSumPrice(100)) chunk = 100;
                        else if (left >= 10 && GameBridge.getCookies() >= obj.getSumPrice(10)) chunk = 10;
                    }
                    const price = chunk > 1
                        ? obj.getSumPrice(chunk)
                        : (typeof obj.getPrice === 'function' ? obj.getPrice() : (obj.price || Infinity));
                    if (GameBridge.getCookies() < price) break;
                    const before = obj.amount || 0;
                    if (!GameBridge.buyBuilding(obj.id, chunk)) break;
                    const gained = Math.max(1, (obj.amount || 0) - before);
                    left = Math.max(0, left - gained);
                    totalRebought += gained;
                }
                if (left > 0) remaining.push({ ...entry, amount: left });
            }

            GodzamokManager.soldBuildings = remaining;
            if (totalRebought > 0) {
                if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
                Overlay.log(`Godzamok: Rebought ${totalRebought} sacrificed buildings`, 'info');
            }
        }
    };

    const ComboManager = {
        managedGoldenSwitch: false,
        bestMultiplier: 1,

        getCurrentMultiplier: () => {
            const buffs = GameBridge.getBuffs();
            let cpsMult = 1;
            let clickMult = 1;
            for (const i in buffs) {
                const b = buffs[i];
                if (!b) continue;
                if (Number.isFinite(b.multCpS) && b.multCpS > 0) cpsMult *= b.multCpS;
                else if (b.name === 'Frenzy') cpsMult *= 7;
                else if (b.name === 'Dragon Harvest') cpsMult *= 15;
                else if (b.name === 'Elder frenzy') cpsMult *= 666;
                else if (b.name === 'Sugar frenzy') cpsMult *= 3;
                if (Number.isFinite(b.multClick) && b.multClick > 0) clickMult *= b.multClick;
                else if (b.name === 'Click frenzy') clickMult *= 777;
                else if (b.name === 'Dragonflight') clickMult *= 1111;
            }
            const effectiveCpsMult = Math.max(Game.globalCpsMult || 1, cpsMult);
            const total = Math.max(1, effectiveCpsMult * clickMult);
            if (total > ComboManager.bestMultiplier) ComboManager.bestMultiplier = total;
            return total;
        },

        getComboState: () => {
            const buffs = GameBridge.getBuffs();
            const fps = Number.isFinite(Game.fps) && Game.fps > 0 ? Game.fps : 30;
            let hasFrenzy = false;
            let hasDragonHarvest = false;
            let hasElderFrenzy = false;
            let hasBuildingSpecial = false;
            let hasClickFrenzy = false;
            let hasDragonflight = false;
            let hasDevastation = false;
            let hasShortCpsBuff = false;
            let hasAnyCpsBuff = false;
            let hasSevereCpsDebuff = false;
            let maxClickTimeSec = 0;

            for (const i in buffs) {
                const b = buffs[i];
                if (!b) continue;
                const name = typeof b.name === 'string' ? b.name : '';
                const isLoan = name.startsWith('Loan ');
                const isSugarFrenzy = name === 'Sugar frenzy';
                if (name === 'Frenzy') { hasFrenzy = true; hasShortCpsBuff = true; hasAnyCpsBuff = true; }
                if (name === 'Dragon Harvest') { hasDragonHarvest = true; hasShortCpsBuff = true; hasAnyCpsBuff = true; }
                if (name === 'Elder frenzy') { hasElderFrenzy = true; hasShortCpsBuff = true; hasAnyCpsBuff = true; }
                if (name === 'Click frenzy') {
                    hasClickFrenzy = true;
                    if (Number.isFinite(b.time)) maxClickTimeSec = Math.max(maxClickTimeSec, b.time / fps);
                }
                if (name === 'Dragonflight') {
                    hasDragonflight = true;
                    if (Number.isFinite(b.time)) maxClickTimeSec = Math.max(maxClickTimeSec, b.time / fps);
                }
                if (name === 'Devastation') hasDevastation = true;
                if (b.type?.name === 'building buff') { hasBuildingSpecial = true; hasShortCpsBuff = true; hasAnyCpsBuff = true; }
                if (isSugarFrenzy || (isLoan && !name.includes('interest'))) {
                    hasAnyCpsBuff = true;
                }
                if (name === 'Clot' || name === 'Loan 1 (interest)' || name === 'Loan 2 (interest)' ||
                    (Number.isFinite(b.multCpS) && b.multCpS > 0 && b.multCpS <= 0.5)) {
                    hasSevereCpsDebuff = true;
                }
                if (Number.isFinite(b.multCpS) && b.multCpS > 1) {
                    hasAnyCpsBuff = true;
                    if (!isLoan && !isSugarFrenzy) hasShortCpsBuff = true;
                }
            }

            const hasClickBuff = hasClickFrenzy || hasDragonflight;
            const hasProductionCombo = (hasFrenzy || hasDragonHarvest || hasElderFrenzy) && hasClickBuff;
            const isMegaCombo = (hasFrenzy || hasDragonHarvest || hasElderFrenzy) && (hasBuildingSpecial || hasElderFrenzy || (hasFrenzy && hasDragonHarvest)) && hasClickBuff;

            return {
                hasFrenzy, hasDragonHarvest, hasElderFrenzy, hasBuildingSpecial,
                hasClickFrenzy, hasDragonflight, hasDevastation, hasClickBuff,
                hasShortCpsBuff, hasAnyCpsBuff, hasSevereCpsDebuff, hasProductionCombo, isMegaCombo, maxClickTimeSec
            };
        },

        tick: () => {
            const state = ComboManager.getComboState();
            const cookies = GameBridge.getCookies();
            const cps = GameBridge.getCps();

            // 1. Golden Switch: ON during active combos if affordable (1h CpS); OFF once short-term combo buffs expire
            //    (Never hold Golden Switch ON for multi-hour/multi-day Loans or 1h Sugar Frenzy, or natural GCs stall for up to 48h!)
            if (state.hasProductionCombo && !GameBridge.isGoldenSwitchOn()) {
                if (Game.Upgrades?.['Golden switch [off]']?.unlocked && cookies >= cps * 3600) {
                    if (GameBridge.setGoldenSwitch(true)) {
                        ComboManager.managedGoldenSwitch = true;
                        Overlay.log('Combo: Golden Switch ON!', 'combo');
                    }
                }
            } else if (GameBridge.isGoldenSwitchOn() && !state.hasShortCpsBuff && !state.hasClickBuff) {
                const gsOffPrice = GameBridge.getUpgradePrice('Golden switch [on]') || (cps * 3600);
                if (cookies >= gsOffPrice) {
                    if (GameBridge.setGoldenSwitch(false)) {
                        ComboManager.managedGoldenSwitch = false;
                        Overlay.log('Combo: Golden Switch OFF (combo buffs expired)', 'info');
                    }
                }
            }

            // 2. Bank Loans during Mega-Combos (Frenzy + Building Special + Click Frenzy/Dragonflight)
            // Never stack new Loans while Loan 1/2 interest (-75%/-90%) or Clot (-50%) is active!
            if (state.isMegaCombo && !state.hasSevereCpsDebuff) {
                const market = GameBridge.getStocks();
                if (market && typeof market.takeLoan === 'function') {
                    const office = market.officeLevel || 0;
                    const tryLoan = (num, minOffice) => {
                        if (office < minOffice) return;
                        if (GameBridge.hasBuff(`Loan ${num}`) || GameBridge.hasBuff(`Loan ${num} (interest)`)) return;
                        market.takeLoan(num);
                        Overlay.log(`Combo: Activated Bank Loan ${num}!`, 'combo');
                    };
                    tryLoan(1, 2);
                    tryLoan(2, 4);
                    tryLoan(3, 5);
                }

                // 3. Sugar Frenzy during Mega-Combos when lumps >= 101 and Sugar craving is owned
                if (GameBridge.getLumps() >= 101 && Game.Upgrades?.['Sugar craving']?.bought && !Game.Upgrades?.['Sugar frenzy']?.bought) {
                    if (GameBridge.buyUpgrade('Sugar frenzy')) {
                        Overlay.log('Combo: Activated Sugar Frenzy (3x CpS)!', 'combo');
                    }
                }
            }
        }
    };

    // --- 6. Minigame Managers (Dragon, Garden, Stocks, Pantheon, Lumps, Seasons, Grandmapocalypse, Wrinklers) ---

    const DragonManager = {
        DRAGON_DROPS: ['Dragon scale', 'Dragon claw', 'Dragon fang', 'Dragon teddy bear'],
        _petQuarter: -1,
        _petAttemptsThisQuarter: 0,

        _auraNames: {
            1: 'Breath of Milk',
            3: 'Elder Battalion',
            4: 'Reaper of Fields',
            5: 'Earth Shatterer',
            10: 'Dragonflight',
            15: 'Radiant Appetite',
            16: "Dragon's Fortune",
            17: "Dragon's Curve",
            18: 'Reality Bending',
            19: 'Dragon Orbs',
            20: 'Supreme Intellect',
            21: 'Dragon Guts'
        },

        resolveAuras: () => ({
            BreathOfMilk: GameBridge.getDragonAuraId('Breath of Milk', 1),
            ElderBattalion: GameBridge.getDragonAuraId('Elder Battalion', 3),
            ReaperOfFields: GameBridge.getDragonAuraId('Reaper of Fields', 4),
            EarthShatterer: GameBridge.getDragonAuraId('Earth Shatterer', 5),
            Dragonflight: GameBridge.getDragonAuraId('Dragonflight', 10),
            RadiantAppetite: GameBridge.getDragonAuraId('Radiant Appetite', 15),
            DragonsFortune: GameBridge.getDragonAuraId("Dragon's Fortune", 16),
            DragonsCurve: GameBridge.getDragonAuraId("Dragon's Curve", 17),
            RealityBending: GameBridge.getDragonAuraId('Reality Bending', 18),
            DragonOrbs: GameBridge.getDragonAuraId('Dragon Orbs', 19),
            SupremeIntellect: GameBridge.getDragonAuraId('Supreme Intellect', 20),
            DragonGuts: GameBridge.getDragonAuraId('Dragon Guts', 21)
        }),

        isAuraUnlocked: (level, auraId) => level >= auraId + 4,

        getActiveAuraNames: () => {
            const level = GameBridge.getDragonLevel();
            if (level < 5) return `Lv.${level}`;
            const maxLevel = GameBridge.getDragonMaxLevel();
            const a1 = Game.dragonAuras?.[Game.dragonAura]?.name || DragonManager._auraNames[Game.dragonAura] || 'None';
            if (level < maxLevel) return `Lv.${level} · ${a1}`;
            const a2 = Game.dragonAuras?.[Game.dragonAura2]?.name || DragonManager._auraNames[Game.dragonAura2] || 'None';
            return `${a1} + ${a2}`;
        },

        _equipPair: (slot0, slot1, hasSlot1) => {
            let changed = false;
            if (hasSlot1) {
                const cur0 = Game.dragonAura || 0;
                const cur1 = Game.dragonAura2 || 0;
                if ((cur0 === slot0 && cur1 === slot1) || (cur0 === slot1 && cur1 === slot0)) return false;

                // Slots 0 & 1 are symmetric: align overlapping aura to its current slot to cost 1 sacrifice instead of 2
                if (cur0 === slot1 || cur1 === slot0) {
                    [slot0, slot1] = [slot1, slot0];
                }

                // Avoid duplicate collision during 2-slot swap
                if (Game.dragonAura2 === slot0) {
                    const temp = (slot1 !== slot0 && slot1 !== Game.dragonAura) ? slot1 : 0;
                    if (GameBridge.setDragonAura(1, temp)) changed = true;
                }
                if (Game.dragonAura !== slot0) {
                    if (GameBridge.setDragonAura(0, slot0)) changed = true;
                }
                if (Game.dragonAura2 !== slot1) {
                    if (GameBridge.setDragonAura(1, slot1)) changed = true;
                }
            } else {
                if (Game.dragonAura !== slot0) {
                    if (GameBridge.setDragonAura(0, slot0)) changed = true;
                }
            }
            if (changed && typeof Game.CalculateGains === 'function') Game.CalculateGains();
            return changed;
        },

        _findBestSimulatedPair: (level, AURAS, includeDragonsFortune = false) => {
            const pool = [AURAS.RadiantAppetite, AURAS.BreathOfMilk, AURAS.ElderBattalion]
                .filter(id => DragonManager.isAuraUnlocked(level, id));
            if (includeDragonsFortune && DragonManager.isAuraUnlocked(level, AURAS.DragonsFortune)) {
                pool.push(AURAS.DragonsFortune);
            }
            if (pool.length === 0) return null;

            const currentCps = Optimizer.simulateDragonAuras(Game.dragonAura || 0, Game.dragonAura2 || 0);
            let bestPair = null;
            let bestCps = -1;

            if (pool.length === 1) {
                const cps = Optimizer.simulateDragonAuras(pool[0], 0);
                return { a0: pool[0], a1: 0, bestCps: cps, currentCps, differentiated: cps > currentCps };
            }

            let minPairCps = Infinity;
            for (let i = 0; i < pool.length; i++) {
                for (let j = i + 1; j < pool.length; j++) {
                    const cps = Optimizer.simulateDragonAuras(pool[i], pool[j]);
                    if (cps < minPairCps) minPairCps = cps;
                    if (cps > bestCps) {
                        bestCps = cps;
                        bestPair = [pool[i], pool[j]];
                    }
                }
            }

            return {
                a0: bestPair[0],
                a1: bestPair[1],
                bestCps,
                currentCps,
                differentiated: bestCps > minPairCps * 1.0001
            };
        },

        _findBestSingleAura: (level, AURAS) => {
            const pool = [AURAS.RadiantAppetite, AURAS.BreathOfMilk, AURAS.ElderBattalion]
                .filter(id => DragonManager.isAuraUnlocked(level, id));
            if (pool.length === 0) return AURAS.BreathOfMilk;
            let bestId = pool[0];
            let bestCps = -1;
            for (const id of pool) {
                const cps = Optimizer.simulateDragonAuras(id, 0);
                if (cps > bestCps) {
                    bestCps = cps;
                    bestId = id;
                }
            }
            return bestId;
        },

        swapForActiveCombo: () => {
            const level = GameBridge.getDragonLevel();
            const maxLevel = GameBridge.getDragonMaxLevel();
            if (level < maxLevel) return false;
            const highest = GameBridge.getHighestOwnedBuilding();
            if (!highest || (highest.amount || 0) < 10) return false;

            const AURAS = DragonManager.resolveAuras();
            const hasGcOnScreen = GameBridge.getGoldenCookieCount() >= 1;
            const sim = DragonManager._findBestSimulatedPair(level, AURAS, hasGcOnScreen);
            if (!sim || !sim.differentiated) return false;

            const holdingReaper = Game.dragonAura === AURAS.ReaperOfFields || Game.dragonAura2 === AURAS.ReaperOfFields;
            const threshold = holdingReaper ? 1.02 : 1.25;
            if (sim.bestCps > sim.currentCps * threshold) {
                if (DragonManager._equipPair(sim.a0, sim.a1, true)) {
                    Overlay.log(`Dragon: Mid-combo aura swap -> ${DragonManager.getActiveAuraNames()}!`, 'combo');
                    return true;
                }
            }
            return false;
        },

        petDragon: () => {
            if (!Game.Has?.('Pet the dragon') || GameBridge.getDragonLevel() < 8) return 0;
            if (typeof Game.ClickSpecialPic !== 'function') return 0;

            const missing = DragonManager.DRAGON_DROPS.filter(d => !Game.Has?.(d) && !Game.HasUnlocked?.(d) && !Game.Upgrades?.[d]?.unlocked);
            if (missing.length === 0) return 0;

            const quarter = Math.floor(new Date().getMinutes() / 15);
            if (quarter !== DragonManager._petQuarter) {
                DragonManager._petQuarter = quarter;
                DragonManager._petAttemptsThisQuarter = 0;
            }
            if (DragonManager._petAttemptsThisQuarter >= 120) return 0;

            const prevTab = Game.specialTab;
            let petsDone = 0;
            try {
                Game.specialTab = 'dragon';
                if (typeof Game.ToggleSpecialMenu === 'function') Game.ToggleSpecialMenu(1);
                for (let i = 0; i < 8 && DragonManager._petAttemptsThisQuarter < 120; i++) {
                    Game.ClickSpecialPic();
                    DragonManager._petAttemptsThisQuarter++;
                    petsDone++;
                    const nowMissing = DragonManager.DRAGON_DROPS.filter(d => !Game.Has?.(d) && !Game.HasUnlocked?.(d) && !Game.Upgrades?.[d]?.unlocked);
                    if (nowMissing.length < missing.length) {
                        DragonManager._petAttemptsThisQuarter = 120; // One unique drop per 15-min quarter-hour window
                        Overlay.log('Dragon: Petted Krumblor and unlocked a dragon drop!', 'combo');
                        break;
                    }
                }
            } finally {
                if (typeof Game.ToggleSpecialMenu === 'function') Game.ToggleSpecialMenu(0);
                if (prevTab !== undefined) Game.specialTab = prevTab;
            }
            return petsDone;
        },

        _isSafeToUpgrade: () => {
            const combo = ComboManager.getComboState();
            if (combo.hasFrenzy || combo.hasDragonHarvest || combo.hasClickBuff || combo.hasBuildingSpecial) return false;
            const level = GameBridge.getDragonLevel();
            const maxLevel = GameBridge.getDragonMaxLevel();
            const objects = GameBridge.getObjects();
            if (level < 5 || objects.length === 0) return true;

            // Levels 5..(5 + objects.length - 1) sacrifice 100 of building (level - 5)
            const bIdx = level - 5;
            if (bIdx < objects.length) {
                const targetObj = objects[bIdx];
                if (targetObj && (targetObj.amount || 0) < 115) return false;
                return true;
            }
            // Penultimate sacrifice level: 50 of every building
            if (level === maxLevel - 2) {
                return objects.every(o => !o || (o.amount || 0) >= 60);
            }
            // Final sacrifice level: 200 of every building
            return objects.every(o => !o || (o.amount || 0) >= 210);
        },

        tick: () => {
            if (GameBridge.canUpgradeDragon() && DragonManager._isSafeToUpgrade()) {
                if (GameBridge.upgradeDragon()) {
                    Overlay.log(`Dragon: Trained Krumblor to Lv.${GameBridge.getDragonLevel()}`, 'info');
                }
            }

            DragonManager.petDragon();

            const level = GameBridge.getDragonLevel();
            if (level < 5) return;

            const maxLevel = GameBridge.getDragonMaxLevel();
            const AURAS = DragonManager.resolveAuras();
            const combo = ComboManager.getComboState();
            const highest = GameBridge.getHighestOwnedBuilding();
            const highestAmt = highest?.amount || 0;

            // Active combo -> immediately swap to best simulated CpS pair (incl. Dragon's Fortune if GCs on screen)
            if (level >= maxLevel && (combo.hasProductionCombo || combo.isMegaCombo || combo.hasClickBuff || combo.hasElderFrenzy)) {
                DragonManager.swapForActiveCombo();
                return;
            }

            // Secondary Aura unlocked (Endgame Lv.max)
            if (level >= maxLevel) {
                // Dragon Orbs Free Natural GC Spawning (when idle: 0 buffs, 0 GCs, queue ready, top building >= 25, < 1% bank cost)
                const activeBuffCount = Object.keys(GameBridge.getBuffs()).length;
                if (Settings.dragonOrbs && Game.buyMode !== -1 && activeBuffCount === 0 &&
                    GameBridge.getGoldenCookieCount() === 0 && FtHoFPlanner.isQueueReady() &&
                    highest && highestAmt >= 25 && DragonManager.isAuraUnlocked(level, AURAS.DragonOrbs)) {
                    const price1 = typeof highest.getPrice === 'function' ? highest.getPrice() : (highest.price || Infinity);
                    if (Number.isFinite(price1) && price1 <= GameBridge.getCookies() * 0.01) {
                        const topSingle = DragonManager._findBestSingleAura(level, AURAS);
                        DragonManager._equipPair(topSingle, AURAS.DragonOrbs, true);
                        for (let attempt = 0; attempt < 3; attempt++) {
                            if (GameBridge.getGoldenCookieCount() > 0 || (highest.amount || 0) < 25) break;
                            if (GameBridge.sellBuilding(highest.id, 1)) {
                                GameBridge.buyBuilding(highest.id, 1);
                            }
                        }
                        if (GameBridge.getGoldenCookieCount() > 0) {
                            Overlay.log('Dragon Orbs: Spawned free Golden Cookie!', 'combo');
                        } else {
                            return;
                        }
                    }
                }

                // Guard non-empty optional aura swaps so low-bank periods never bleed top building (e.g. You 619 -> 595)
                const sacPrice = highest && (typeof highest.getPrice === 'function' ? highest.getPrice() : highest.price);
                const bank = GameBridge.getCookies();
                const eitherEmpty = !Game.dragonAura || !Game.dragonAura2;
                const canAffordSwap = eitherEmpty || !(bank > 0 && Number.isFinite(sacPrice) && sacPrice > bank * 0.2);

                // Combo-Hunting Mode: endgame + highest >= 15 + FtHoF queue ready at offset 0 -> #1 CpS aura + Reaper of Fields
                if (highestAmt >= 15 && FtHoFPlanner.isQueueReady() && DragonManager.isAuraUnlocked(level, AURAS.ReaperOfFields)) {
                    if (canAffordSwap) {
                        const topSingle = DragonManager._findBestSingleAura(level, AURAS);
                        DragonManager._equipPair(topSingle, AURAS.ReaperOfFields, true);
                    }
                    return;
                }

                // Steady mode: never thrash Dragon's Fortune on passing natural GCs (Dragon's Fortune is swapped in swapForActiveCombo!)
                const sim = DragonManager._findBestSimulatedPair(level, AURAS, false);

                if (sim && sim.differentiated) {
                    // Use exact simulated CpS with +2% hysteresis (and highest >= 10) for steady swaps
                    if (eitherEmpty || (canAffordSwap && highestAmt >= 10 && sim.bestCps > sim.currentCps * 1.02)) {
                        DragonManager._equipPair(sim.a0, sim.a1, true);
                    }
                    return;
                }

                // Fallback when CalculateGains doesn't differentiate auras (early/mock environments)
                let slot0 = DragonManager.isAuraUnlocked(level, AURAS.RadiantAppetite)
                    ? AURAS.RadiantAppetite
                    : AURAS.BreathOfMilk;
                const objects = GameBridge.getObjects();
                const totalNonGrandma = objects.reduce((acc, o) => acc + (o && o.name !== 'Grandma' ? (o.amount || 0) : 0), 0);
                const grandmas = Game.Objects?.['Grandma']?.amount || 0;
                let slot1 = AURAS.BreathOfMilk;
                if (totalNonGrandma >= 8000 && grandmas >= 500 && DragonManager.isAuraUnlocked(level, AURAS.ElderBattalion)) {
                    slot1 = AURAS.ElderBattalion;
                }
                if (slot1 === slot0) {
                    slot1 = AURAS.BreathOfMilk !== slot0
                        ? AURAS.BreathOfMilk
                        : (DragonManager.isAuraUnlocked(level, AURAS.Dragonflight) ? AURAS.Dragonflight : AURAS.EarthShatterer);
                }
                DragonManager._equipPair(slot0, slot1, true);
                return;
            }

            // Single-slot Dragon (Lv.5 .. maxLevel - 1)
            let slot0 = AURAS.BreathOfMilk;
            if (DragonManager.isAuraUnlocked(level, AURAS.RadiantAppetite)) {
                slot0 = AURAS.RadiantAppetite;
            } else if (DragonManager.isAuraUnlocked(level, AURAS.Dragonflight)) {
                slot0 = AURAS.Dragonflight;
            }
            DragonManager._equipPair(slot0, 0, false);
        }
    };

    const GardenManager = {
        managedFreeze: false,
        currentMode: 'Idle',

        // Complete 34-Seed Registry (exact Cookie Clicker v2.058 M.plantsById[0..33])
        PLANT_KEYS: [
            'bakerWheat', 'thumbcorn', 'cronerice', 'gildmillet', 'clover', 'goldenClover',
            'shimmerlily', 'elderwort', 'bakeberry', 'chocoroot', 'whiteChocoroot',
            'whiteMildew', 'brownMold', 'meddleweed', 'whiskerbloom', 'chimerose',
            'nursetulip', 'drowsyfern', 'wardlichen', 'keenmoss', 'queenbeet',
            'queenbeetLump', 'duketater', 'crumbspore', 'doughshroom', 'glovemorel',
            'cheapcap', 'foolBolete', 'wrinklegill', 'greenRot', 'shriekbulb',
            'tidygrass', 'everdaisy', 'ichorpuff'
        ],

        PROFIT_PLANTS: {
            bakeberry: { id: 8, name: 'Bakeberry', bankCapMult: 60000 },
            queenbeet: { id: 20, name: 'Queenbeet', bankCapMult: 90000 },
            duketater: { id: 22, name: 'Duketater', bankCapMult: 90000 }
        },

        // Verified exact mutation recipes in optimal unlock priority order (combo seeds first, then full 34-seed completion)
        RECIPES: [
            { key: 'meddleweed', type: 'weed' },
            { key: 'brownMold', type: 'meddleweed_drop', altSpread: 'whiteMildew' },
            { key: 'crumbspore', type: 'meddleweed_drop' },
            { key: 'whiteMildew', type: '1p_spread', parentA: 'brownMold' },
            { key: 'thumbcorn', type: '1p', parentA: 'bakerWheat' },
            { key: 'cronerice', type: '2p', parentA: 'thumbcorn', parentB: 'bakerWheat' },
            { key: 'gildmillet', type: '2p', parentA: 'cronerice', parentB: 'thumbcorn' },
            { key: 'clover', type: '2p', parentA: 'gildmillet', parentB: 'bakerWheat' },
            { key: 'goldenClover', type: '2p', parentA: 'gildmillet', parentB: 'bakerWheat' }, // 26 spots > 4x clover
            { key: 'shimmerlily', type: '2p', parentA: 'clover', parentB: 'gildmillet' },
            { key: 'chocoroot', type: '2p', parentA: 'bakerWheat', parentB: 'brownMold', immatureB: true },
            { key: 'whiteChocoroot', type: '2p', parentA: 'chocoroot', parentB: 'whiteMildew', immatureB: true },
            { key: 'whiskerbloom', type: '2p', parentA: 'whiteChocoroot', parentB: 'shimmerlily' },
            { key: 'nursetulip', type: '1p', parentA: 'whiskerbloom' },
            { key: 'elderwort', type: '2p', parentA: 'shimmerlily', parentB: 'cronerice' },
            { key: 'bakeberry', type: '1p', parentA: 'bakerWheat' },
            { key: 'chimerose', type: '2p', parentA: 'whiskerbloom', parentB: 'shimmerlily' },
            { key: 'greenRot', type: '2p', parentA: 'whiteMildew', parentB: 'clover' },
            { key: 'keenmoss', type: '2p', parentA: 'greenRot', parentB: 'brownMold' },
            { key: 'drowsyfern', type: '2p', parentA: 'chocoroot', parentB: 'keenmoss' },
            { key: 'wardlichen', type: '2p', parentA: 'cronerice', parentB: 'keenmoss', altParentB: 'whiteMildew' },
            { key: 'queenbeet', type: '2p', parentA: 'bakeberry', parentB: 'chocoroot' },
            { key: 'duketater', type: '1p', parentA: 'queenbeet' },
            { key: 'doughshroom', type: '1p', parentA: 'crumbspore' },
            { key: 'glovemorel', type: '2p', parentA: 'crumbspore', parentB: 'thumbcorn' },
            { key: 'cheapcap', type: '2p', parentA: 'crumbspore', parentB: 'shimmerlily' },
            { key: 'foolBolete', type: '2p', parentA: 'doughshroom', parentB: 'greenRot' },
            { key: 'wrinklegill', type: '2p', parentA: 'crumbspore', parentB: 'brownMold' },
            { key: 'shriekbulb', type: 'shriekbulb' }, // Immature duketater>=3 / doughshroom>=4 shortcut!
            { key: 'tidygrass', type: '2p', parentA: 'whiteChocoroot', parentB: 'bakerWheat' },
            { key: 'everdaisy', type: 'everdaisy', minLevel: 3 },
            { key: 'ichorpuff', type: '2p', parentA: 'elderwort', parentB: 'crumbspore' },
            { key: 'queenbeetLump', type: 'jqb', minLevel: 3 }
        ],

        // Exact Cookie Clicker plotLimits[level - 1] = [minX, minY, maxXExcl, maxYExcl]
        PLOT_LIMITS: [
            [2, 2, 4, 4], // Lv.1 (2x2)
            [2, 2, 5, 4], // Lv.2 (3x2)
            [2, 2, 5, 5], // Lv.3 (3x3)
            [1, 2, 5, 5], // Lv.4 (4x3)
            [1, 1, 5, 5], // Lv.5 (4x4)
            [1, 1, 6, 5], // Lv.6 (5x4)
            [1, 1, 6, 6], // Lv.7 (5x5)
            [0, 1, 6, 6], // Lv.8 (6x5)
            [0, 0, 6, 6]  // Lv.9 (6x6)
        ],

        // Mathematically optimal breeding layouts per Farm level (1..9)
        BREED_LAYOUTS: {
            1: { p1: ['AA', '..'], p2: ['B.', '.A'] },
            2: { p1: ['.A.', '.A.'], p2: ['.A.', '.B.'] },
            3: { p1: ['.A.', '.A.', '.A.'], p2: ['...', 'BAB', '...'] },
            4: { p1: ['....', 'AAAA', '....'], p2: ['....', 'ABBA', '....'] },
            5: { p1: ['..A.', '..A.', 'AA..', '...A'], p2: ['..A.', '..B.', 'AB..', '...A'] },
            6: { p1: ['A.A.A', '.....', '.A.AA', '.A...'], p2: ['A.B.A', '.....', '.B.AB', 'A....'] },
            7: { p1: ['AA..A', '...A.', '.....', 'AA.AA', '.....'], p2: ['A..B.', '.B.A.', '.....', 'BA.BA', '.....'] },
            8: { p1: ['.A..A.', '.A..A.', '......', '.A..A.', '.A..A.'], p2: ['.B..A.', '.A..B.', '......', '.B..A.', '.A..B.'] },
            9: { p1: ['......', 'AAA.AA', '......', '......', 'AAA.AA', '......'], p2: ['.B..B.', '.A..A.', '....B.', '.B....', '.A..A.', '.B..B.'] }
        },

        // Verified optimal Endgame Combo Garden layouts (G = goldenClover, N = nursetulip on Clay)
        COMBO_LAYOUTS: {
            1: ['GG', 'GG'],
            2: ['GNG', 'GGG'],
            3: ['GGG', 'NNN', 'GGG'],
            4: ['GGGG', 'NNNN', 'GGGG'],
            5: ['NNNN', 'GGGG', 'NNNN', 'GGGG'],
            6: ['GNGNG', 'GNGNG', 'GNGNG', 'GNGNG'],
            7: ['GNGNG', 'GNGNG', 'GNGNG', 'GNGNG', 'GNGNG'],
            8: ['GGGGGG', 'NNNNNN', 'GGGGGG', 'NNNNNN', 'GGGGGG'],
            9: ['GNGNGN', 'GNGNGN', 'GNGNGN', 'GNGNGN', 'GNGNGN', 'GNGNGN']
        },

        COMBO_PREREQ_KEYS: new Set([
            'meddleweed', 'brownMold', 'whiteMildew',
            'thumbcorn', 'cronerice', 'gildmillet', 'clover', 'goldenClover',
            'shimmerlily', 'chocoroot', 'whiteChocoroot', 'whiskerbloom', 'nursetulip'
        ]),

        _getProfitPlantConfig: (plantData) => {
            if (!plantData) return null;
            for (const key in GardenManager.PROFIT_PLANTS) {
                const cfg = GardenManager.PROFIT_PLANTS[key];
                if (plantData.key === key || plantData.id === cfg.id || plantData.name === cfg.name) {
                    return cfg;
                }
            }
            return null;
        },

        _getGardenLevel: (garden) => {
            const farmLvl = Game.Objects?.['Farm']?.level || 0;
            if (farmLvl >= 1) return Math.min(9, farmLvl);
            // Infer from unlocked tile count when Farm.level isn't set
            let unlocked = 0;
            for (let y = 0; y < garden.plot.length; y++) {
                for (let x = 0; x < garden.plot[y].length; x++) {
                    if (typeof garden.isTileUnlocked !== 'function' || garden.isTileUnlocked(x, y)) unlocked++;
                }
            }
            if (unlocked >= 36) return 9;
            if (unlocked >= 30) return 8;
            if (unlocked >= 25) return 7;
            if (unlocked >= 20) return 6;
            if (unlocked >= 16) return 5;
            if (unlocked >= 12) return 4;
            if (unlocked >= 9) return 3;
            if (unlocked >= 6) return 2;
            return 1;
        },

        _getPlotBounds: (garden, level) => {
            const rows = garden.plot.length;
            const cols = garden.plot[0]?.length || 0;
            if (rows === 6 && cols === 6) {
                return GardenManager.PLOT_LIMITS[Math.max(0, Math.min(8, level - 1))];
            }
            return [0, 0, cols, rows];
        },

        _setSoil: (garden, desiredKey) => {
            if (!garden || garden.freeze || (garden.nextSoil || 0) > Date.now()) return false;
            const farms = Game.Objects?.['Farm']?.amount || 0;
            let soil = garden.soils?.[desiredKey];
            if (!soil || farms < (soil.req || 0)) {
                // Fallback woodchips -> dirt if < 300 farms
                if (desiredKey === 'woodchips') soil = garden.soils?.dirt;
                if (!soil || farms < (soil.req || 0)) return false;
            }
            if (garden.soil === soil.id) return false;
            const btn = typeof document !== 'undefined' ? document.getElementById?.(`gardenSoil-${soil.id}`) : null;
            if (btn?.click) {
                btn.click();
                return true;
            }
            return false;
        },

        _isPlantUnlocked: (garden, key) => !!garden.plants?.[key]?.unlocked,

        // Buff-safe planting: seeds costing >= 15m CpS cost 7x-700x more during Frenzies/Building Specials;
        // Cursed finger drops Game.cookiesPs to 0 (verified minigameGarden.js L1100: M.getCost = costM floor, practically FREE!).
        // Allow planting during modest long-lived Loans (+20% to +100%) so breeding never stalls for 48h!
        isExpensiveToPlant: (plantData) => {
            if (!plantData) return false;
            if (GameBridge.hasBuff('Cursed finger')) return false;
            const costMin = Number.isFinite(plantData.cost) ? plantData.cost : 0;
            if (costMin < 15) return false;
            const cps = GameBridge.getCps();
            if (cps <= 0) return false;
            const raw = GameBridge.getCpsRaw();
            return raw > 0 && cps > raw * 2.5;
        },

        _chooseNextRecipe: (garden, level, comboOnly = false) => {
            const plants = garden.plants || {};
            for (const recipe of GardenManager.RECIPES) {
                if (comboOnly && !GardenManager.COMBO_PREREQ_KEYS.has(recipe.key)) continue;
                const target = plants[recipe.key];
                if (!target || target.unlocked) continue;
                if (recipe.minLevel && level < recipe.minLevel) continue;

                if (recipe.type === 'weed') return { ...recipe };
                if (recipe.type === 'meddleweed_drop') {
                    if (recipe.altSpread && GardenManager._isPlantUnlocked(garden, recipe.altSpread)) {
                        return { key: recipe.key, type: '1p_spread', parentA: recipe.altSpread };
                    }
                    return { ...recipe };
                }
                if (recipe.type === '1p' || recipe.type === '1p_spread') {
                    if (GardenManager._isPlantUnlocked(garden, recipe.parentA)) return { ...recipe };
                } else if (recipe.type === '2p') {
                    const hasA = GardenManager._isPlantUnlocked(garden, recipe.parentA);
                    const hasB = GardenManager._isPlantUnlocked(garden, recipe.parentB);
                    const hasAltB = recipe.altParentB && GardenManager._isPlantUnlocked(garden, recipe.altParentB);
                    if (hasA && (hasB || hasAltB)) {
                        return { ...recipe, parentB: hasB ? recipe.parentB : recipe.altParentB };
                    }
                } else if (recipe.type === 'shriekbulb') {
                    if (GardenManager._isPlantUnlocked(garden, 'duketater')) {
                        return { key: 'shriekbulb', type: 'shriekbulb_immature', parentA: 'duketater', immatureA: true };
                    }
                    if (GardenManager._isPlantUnlocked(garden, 'doughshroom')) {
                        return { key: 'shriekbulb', type: 'shriekbulb_immature', parentA: 'doughshroom', immatureA: true };
                    }
                    if (GardenManager._isPlantUnlocked(garden, 'wrinklegill') && GardenManager._isPlantUnlocked(garden, 'elderwort')) {
                        return { key: 'shriekbulb', type: '2p', parentA: 'elderwort', parentB: 'wrinklegill' };
                    }
                    if (GardenManager._isPlantUnlocked(garden, 'elderwort')) {
                        return { key: 'shriekbulb', type: '1p', parentA: 'elderwort' };
                    }
                } else if (recipe.type === 'everdaisy') {
                    if (GardenManager._isPlantUnlocked(garden, 'tidygrass') && GardenManager._isPlantUnlocked(garden, 'elderwort')) {
                        return { ...recipe };
                    }
                } else if (recipe.type === 'jqb') {
                    if (GardenManager._isPlantUnlocked(garden, 'queenbeet')) return { ...recipe };
                }
            }
            return null;
        },

        buildPlanGrid: (recipe, level, bounds) => {
            const [minX, minY, maxX, maxY] = bounds;
            const w = maxX - minX;
            const h = maxY - minY;
            const plan = new Map(); // "x,y" -> plantKey
            const set = (gx, gy, key) => {
                if (gx >= minX && gx < maxX && gy >= minY && gy < maxY) {
                    plan.set(`${gx},${gy}`, key);
                }
            };

            if (recipe.type === 'weed' || recipe.type === 'meddleweed_drop') {
                return plan; // Empty garden on Fertilizer spawns Meddleweed!
            }

            if (recipe.type === 'jqb') {
                let centers = [[minX + 1, minY + 1]];
                if (level === 8 && w >= 6 && h >= 5) centers = [[minX + 1, minY + 1], [minX + 4, minY + 1]];
                else if (level >= 9 && w >= 6 && h >= 6) centers = [[1, 1], [4, 1], [1, 4], [4, 4]];
                for (const [cx, cy] of centers) {
                    for (let dy = -1; dy <= 1; dy++) {
                        for (let dx = -1; dx <= 1; dx++) {
                            if (dx === 0 && dy === 0) continue;
                            set(cx + dx, cy + dy, 'queenbeet');
                        }
                    }
                }
                return plan;
            }

            if (recipe.type === 'everdaisy') {
                for (let x = minX; x < maxX; x++) {
                    set(x, minY, 'elderwort');
                    if (h >= 3) set(x, minY + 2, 'tidygrass');
                    if (h >= 5) set(x, minY + 4, 'elderwort');
                }
                return plan;
            }

            if (recipe.type === 'shriekbulb_immature') {
                // Dense rows with open mutation rows so empty tiles have >= 3 duketater (or >= 4 doughshroom) neighbors immediately!
                for (let ly = 0; ly < h; ly++) {
                    const isPlantRow = (recipe.parentA === 'duketater') ? (ly % 2 === 0) : (ly % 3 !== 1);
                    if (!isPlantRow) continue;
                    for (let lx = 0; lx < w; lx++) {
                        set(minX + lx, minY + ly, recipe.parentA);
                    }
                }
                return plan;
            }

            const layoutSet = GardenManager.BREED_LAYOUTS[Math.max(1, Math.min(9, level))];
            const grid = (recipe.type === '2p') ? layoutSet.p2 : layoutSet.p1;
            for (let ly = 0; ly < grid.length && ly < h; ly++) {
                const row = grid[ly];
                for (let lx = 0; lx < row.length && lx < w; lx++) {
                    const ch = row[lx];
                    if (ch === 'A') set(minX + lx, minY + ly, recipe.parentA);
                    else if (ch === 'B' && recipe.parentB) set(minX + lx, minY + ly, recipe.parentB);
                }
            }
            return plan;
        },

        buildComboGrid: (level, bounds) => {
            const [minX, minY, maxX, maxY] = bounds;
            const w = maxX - minX;
            const h = maxY - minY;
            const grid = GardenManager.COMBO_LAYOUTS[Math.max(1, Math.min(9, level))];
            const plan = new Map();
            for (let ly = 0; ly < grid.length && ly < h; ly++) {
                const row = grid[ly];
                for (let lx = 0; lx < row.length && lx < w; lx++) {
                    const ch = row[lx];
                    if (ch === 'G') plan.set(`${minX + lx},${minY + ly}`, 'goldenClover');
                    else if (ch === 'N') plan.set(`${minX + lx},${minY + ly}`, 'nursetulip');
                }
            }
            return plan;
        },

        shouldRepeatSacrifice: () => {
            if (Settings.gardenMode === 'lumps') return true;
            if (!Settings.completionMode || !Settings.lumpSacrifice || Settings.gardenMode !== 'auto') return false;
            return AscensionManager.hasAllHeavenlyUpgrades() && LumpManager.needsLevel10Buildings();
        },

        tick: () => {
            const garden = GameBridge.getGarden();
            if (!garden || !Array.isArray(garden.plot) || garden.plot.length === 0) return;

            const combo = ComboManager.getComboState();
            const isClickBurst = combo.hasClickFrenzy || combo.hasDragonflight || combo.hasElderFrenzy;

            // Scan plot first for cheapcap, nursetulip, locked mutations, and growing JQB
            let hasCheapcap = false;
            let hasNursetulip = false;
            const jqbPositions = [];
            for (let y = 0; y < garden.plot.length; y++) {
                for (let x = 0; x < garden.plot[y].length; x++) {
                    const tile = garden.plot[y][x];
                    if (!tile || tile[0] <= 0) continue;
                    const plantData = garden.plantsById?.[tile[0] - 1];
                    if (!plantData) continue;
                    if (plantData.key === 'cheapcap' || plantData.id === 26) hasCheapcap = true;
                    if (plantData.key === 'nursetulip' || plantData.id === 16) hasNursetulip = true;
                    if (plantData.key === 'queenbeetLump' || plantData.id === 21) {
                        jqbPositions.push({ x, y, age: tile[1] || 0, mature: plantData.mature || 85, plantData });
                    }
                }
            }

            // 1. Instant Auto-Freeze during Click Combos ONLY when Nursetulip is planted (erases -CpS penalty without disabling Baker's Wheat/Whiskerbloom!), and ALWAYS unfreeze stale frozen plots outside click bursts!
            if (isClickBurst && hasNursetulip && !hasCheapcap) {
                if (!garden.freeze) {
                    if (GameBridge.setGardenFreeze(garden, true)) {
                        GardenManager.managedFreeze = true;
                        GardenManager.currentMode = 'Frozen';
                        Overlay.log('Garden: Auto-froze plot during click burst!', 'combo');
                    }
                } else {
                    GardenManager.currentMode = 'Frozen';
                }
                return;
            } else if (garden.freeze) {
                const wasManaged = GardenManager.managedFreeze;
                GameBridge.setGardenFreeze(garden, false);
                GardenManager.managedFreeze = false;
                Overlay.log(wasManaged ? 'Garden: Unfroze plot after click burst' : 'Garden: Unfroze stale frozen plot!', 'info');
            }

            // 2. Auto-Sacrifice at 34/34 seeds: ONCE for 'Seedless to nay', and repeatedly (+10 lumps/cycle) when Repeat Lump Sacrifice is active!
            const plantsTotal = garden.plantsN || 0;
            const plantsUnlocked = garden.plantsUnlockedN || 0;
            const repeatSacrifice = GardenManager.shouldRepeatSacrifice();
            if (plantsTotal >= 34 && plantsUnlocked >= plantsTotal &&
                (!Game.HasAchiev?.('Seedless to nay') || repeatSacrifice) &&
                !combo.hasShortCpsBuff && !combo.hasClickBuff &&
                typeof garden.convert === 'function') {
                garden.convert();
                GardenManager.currentMode = 'Sacrificed';
                Overlay.log(
                    repeatSacrifice && Game.HasAchiev?.('Seedless to nay')
                        ? 'Garden: Repeat-sacrificed 34/34 seeds for +10 Sugar Lumps!'
                        : 'Garden: Sacrificed 34/34 seeds for +10 lumps & Seedless to nay!',
                    'combo'
                );
                return;
            }

            // 3. Always harvest mature locked seeds & handle Meddleweed age >= 83 + JQB maturation boost
            const plants = garden.plants || {};
            const hasLockedSeed = Object.values(plants).some(p => p && !p.unlocked);
            const hasComboSeeds = !!(plants.goldenClover?.unlocked && plants.nursetulip?.unlocked);
            const hasSacrificed = !!Game.HasAchiev?.('Seedless to nay');
            const level = GardenManager._getGardenLevel(garden);
            const bounds = GardenManager._getPlotBounds(garden, level);

            // JQB Maturation Priority: if a growing Juicy Queenbeet is on the plot, NEVER harvest early; surround with 8 Elderworts on Fertilizer!
            if (jqbPositions.length > 0) {
                let stillGrowingJqb = false;
                for (const jqb of jqbPositions) {
                    if (jqb.age >= jqb.mature) {
                        GameBridge.harvestPlant(jqb.y, jqb.x);
                        Overlay.log('Garden: Harvested mature Juicy Queenbeet (+1 Lump)!', 'combo');
                    } else {
                        stillGrowingJqb = true;
                    }
                }
                if (stillGrowingJqb) {
                    GardenManager.currentMode = 'JQB Boost';
                    GardenManager._setSoil(garden, 'fertilizer');
                    const elderwort = plants.elderwort;
                    if (elderwort?.unlocked) {
                        for (const jqb of jqbPositions) {
                            if (jqb.age >= jqb.mature) continue;
                            for (let dy = -1; dy <= 1; dy++) {
                                for (let dx = -1; dx <= 1; dx++) {
                                    if (dx === 0 && dy === 0) continue;
                                    const nx = jqb.x + dx;
                                    const ny = jqb.y + dy;
                                    if (ny < 0 || ny >= garden.plot.length || nx < 0 || nx >= garden.plot[ny].length) continue;
                                    if (typeof garden.isTileUnlocked === 'function' && !garden.isTileUnlocked(nx, ny)) continue;
                                    const tile = garden.plot[ny][nx];
                                    if (tile[0] === 0) {
                                        if (!GardenManager.isExpensiveToPlant(elderwort) &&
                                            (typeof garden.getCost !== 'function' || GameBridge.getCookies() >= garden.getCost(elderwort))) {
                                            GameBridge.plantSeed(elderwort.id, ny, nx);
                                        }
                                    } else {
                                        const pd = garden.plantsById?.[tile[0] - 1];
                                        if (pd && pd.key !== 'elderwort' && pd.key !== 'queenbeetLump' && pd.unlocked) {
                                            GameBridge.harvestPlant(ny, nx);
                                        }
                                    }
                                }
                            }
                        }
                    }
                    return;
                }
            }

            // 4. Determine active Garden Mode (respects Settings.gardenMode: 'auto' | 'breed' | 'combo' | 'whiskerbloom' | 'lumps')
            if (Settings.gardenMode === 'whiskerbloom') {
                GardenManager._tickPassive(garden);
                return;
            }
            if (Settings.gardenMode === 'combo' && hasComboSeeds) {
                GardenManager._tickComboGarden(garden, level, bounds);
                return;
            }
            const forceBreed = Settings.gardenMode === 'breed' || repeatSacrifice;
            const nextRecipe = (hasLockedSeed && (forceBreed || !(hasSacrificed && hasComboSeeds)))
                ? GardenManager._chooseNextRecipe(garden, level, !forceBreed && hasSacrificed)
                : null;

            if (nextRecipe) {
                GardenManager._tickBreeder(garden, nextRecipe, level, bounds);
                return;
            }

            if (hasComboSeeds && (!hasLockedSeed || hasSacrificed)) {
                GardenManager._tickComboGarden(garden, level, bounds);
                return;
            }

            GardenManager._tickPassive(garden);
        },

        _tickBreeder: (garden, recipe, level, bounds) => {
            const plants = garden.plants || {};
            const targetPlant = plants[recipe.key];
            GardenManager.currentMode = `Breed: ${targetPlant?.name || recipe.key}`;
            const plan = GardenManager.buildPlanGrid(recipe, level, bounds);
            const [minX, minY, maxX, maxY] = bounds;

            let immatureParents = 0;
            let plantedParents = 0;

            for (let y = minY; y < maxY; y++) {
                for (let x = minX; x < maxX; x++) {
                    if (typeof garden.isTileUnlocked === 'function' && !garden.isTileUnlocked(x, y)) continue;
                    const tile = garden.plot[y]?.[x];
                    if (!tile) continue;
                    const plannedKey = plan.get(`${x},${y}`) || null;

                    if (tile[0] > 0) {
                        const pd = garden.plantsById?.[tile[0] - 1];
                        if (!pd) continue;
                        const age = tile[1] || 0;
                        const matureAge = pd.mature || 100;

                        // Meddleweed special harvest at age >= 83 (onKill spawns brownMold/crumbspore; onDie does NOT!)
                        if (pd.key === 'meddleweed') {
                            const needDrops = !plants.meddleweed?.unlocked || !plants.brownMold?.unlocked || !plants.crumbspore?.unlocked;
                            if (needDrops) {
                                if (age >= 83) {
                                    GameBridge.harvestPlant(y, x);
                                    Overlay.log('Garden: Harvested Meddleweed at age >= 83 for spores/mold!', 'combo');
                                }
                                continue;
                            } else {
                                GameBridge.harvestPlant(y, x);
                                continue;
                            }
                        }

                        // NEVER harvest immature locked mutations; harvest mature locked mutations immediately!
                        if (!pd.unlocked) {
                            if (age >= matureAge) {
                                GameBridge.harvestPlant(y, x);
                                Overlay.log(`Garden: Unlocked ${pd.name || pd.key} seed!`, 'combo');
                            }
                            continue;
                        }

                        // Keep planned breeding parents intact
                        if (plannedKey && pd.key === plannedKey) {
                            plantedParents++;
                            const needsMaturity = !(
                                (recipe.immatureA && pd.key === recipe.parentA) ||
                                (recipe.immatureB && pd.key === recipe.parentB)
                            );
                            if (needsMaturity && age < matureAge) immatureParents++;
                            continue;
                        }

                        // Harvest unwanted unlocked weeds / duplicates on non-parent or mismatched tiles
                        GameBridge.harvestPlant(y, x);
                    }
                }
            }

            // Plant missing parent seeds on empty planned tiles
            for (const [coord, plantKey] of plan.entries()) {
                const [x, y] = coord.split(',').map(Number);
                if (typeof garden.isTileUnlocked === 'function' && !garden.isTileUnlocked(x, y)) continue;
                const tile = garden.plot[y]?.[x];
                if (!tile || tile[0] !== 0) continue;
                const seed = plants[plantKey];
                if (!seed?.unlocked) continue;
                if (GardenManager.isExpensiveToPlant(seed)) continue;
                if (typeof garden.getCost === 'function' && GameBridge.getCookies() < garden.getCost(seed)) continue;
                GameBridge.plantSeed(seed.id, y, x);
                plantedParents++;
                const needsMaturity = !(
                    (recipe.immatureA && plantKey === recipe.parentA) ||
                    (recipe.immatureB && plantKey === recipe.parentB)
                );
                if (needsMaturity) immatureParents++;
            }

            // Soil Selection:
            // - Fertilizer for Meddleweed spawning or while parents requiring maturity are growing
            // - Wood Chips (fallback Dirt) once breeding parents are mature (or on tick 1 for immature Shriekbulb!)
            const wantWoodchips = recipe.type !== 'weed' && recipe.type !== 'meddleweed_drop' &&
                plantedParents > 0 && immatureParents === 0;
            GardenManager._setSoil(garden, wantWoodchips ? 'woodchips' : 'fertilizer');
        },

        _tickComboGarden: (garden, level, bounds) => {
            GardenManager.currentMode = 'Combo Grid';
            const plants = garden.plants || {};
            const plan = GardenManager.buildComboGrid(level, bounds);
            const [minX, minY, maxX, maxY] = bounds;

            let growingCount = 0;
            let matureCount = 0;

            for (let y = minY; y < maxY; y++) {
                for (let x = minX; x < maxX; x++) {
                    if (typeof garden.isTileUnlocked === 'function' && !garden.isTileUnlocked(x, y)) continue;
                    const tile = garden.plot[y]?.[x];
                    if (!tile) continue;
                    const plannedKey = plan.get(`${x},${y}`) || 'goldenClover';

                    if (tile[0] > 0) {
                        const pd = garden.plantsById?.[tile[0] - 1];
                        if (!pd) continue;
                        const age = tile[1] || 0;
                        const matureAge = pd.mature || 100;

                        if (!pd.unlocked) {
                            if (age >= matureAge) {
                                GameBridge.harvestPlant(y, x);
                                Overlay.log(`Garden: Unlocked ${pd.name || pd.key} seed!`, 'combo');
                            }
                            continue;
                        }

                        if (pd.key === plannedKey) {
                            if (age >= matureAge) matureCount++;
                            else growingCount++;
                        } else {
                            GameBridge.harvestPlant(y, x);
                        }
                    }
                }
            }

            for (const [coord, plantKey] of plan.entries()) {
                const [x, y] = coord.split(',').map(Number);
                if (typeof garden.isTileUnlocked === 'function' && !garden.isTileUnlocked(x, y)) continue;
                const tile = garden.plot[y]?.[x];
                if (!tile || tile[0] !== 0) continue;
                const seed = plants[plantKey];
                if (!seed?.unlocked) continue;
                if (GardenManager.isExpensiveToPlant(seed)) continue;
                if (typeof garden.getCost === 'function' && GameBridge.getCookies() < garden.getCost(seed)) continue;
                GameBridge.plantSeed(seed.id, y, x);
                growingCount++;
            }

            const desiredSoil = (matureCount > 0 && growingCount === 0) ? 'clay' : 'fertilizer';
            GardenManager._setSoil(garden, desiredSoil);
        },

        _tickPassive: (garden) => {
            GardenManager.currentMode = 'Passive';
            const buffs = GameBridge.getBuffs();
            let hasProductionBuff = false;
            let isCpsDepressed = false;
            for (const i in buffs) {
                const b = buffs[i];
                if (!b) continue;
                if (b.name === 'Frenzy' || b.name === 'Elder frenzy' || b.type?.name === 'building buff') {
                    hasProductionBuff = true;
                }
                if (b.name === 'Clot' || b.name === 'Cursed finger') {
                    isCpsDepressed = true;
                }
            }

            const cookies = GameBridge.getCookies();
            const cps = GameBridge.getCps();
            const emptyTiles = [];
            let growingCount = 0;
            let maturePassiveCount = 0;

            for (let y = 0; y < garden.plot.length; y++) {
                for (let x = 0; x < garden.plot[y].length; x++) {
                    if (typeof garden.isTileUnlocked === 'function' && !garden.isTileUnlocked(x, y)) continue;
                    const tile = garden.plot[y][x];
                    if (!tile) continue;

                    if (tile[0] > 0) {
                        const plantData = garden.plantsById?.[tile[0] - 1];
                        if (!plantData) continue;
                        const age = tile[1] || 0;
                        const matureAge = plantData.mature || 100;
                        const profitCfg = GardenManager._getProfitPlantConfig(plantData);

                        if (profitCfg) {
                            if (age >= matureAge) {
                                const bankCapMet = cps > 0 && cookies >= cps * profitCfg.bankCapMult;
                                if ((hasProductionBuff && bankCapMet) || age >= 98) {
                                    GameBridge.harvestPlant(y, x);
                                    Overlay.log(`Garden: Harvested ${plantData.name}!`, 'combo');
                                }
                            } else {
                                growingCount++;
                            }
                        } else {
                            if (age >= matureAge) maturePassiveCount++;
                            else growingCount++;
                        }
                    } else {
                        emptyTiles.push({ x, y });
                    }
                }
            }

            const desiredSoil = (maturePassiveCount > 0 && growingCount === 0) ? 'clay' : 'fertilizer';
            GardenManager._setSoil(garden, desiredSoil);

            if (emptyTiles.length > 0) {
                const plants = garden.plants || {};
                let seed = null;
                if (isCpsDepressed) {
                    if (plants.queenbeet?.unlocked) seed = plants.queenbeet;
                    else if (plants.bakeberry?.unlocked) seed = plants.bakeberry;
                }
                if (!seed) {
                    if (plants.whiskerbloom?.unlocked) seed = plants.whiskerbloom;
                    else if (plants.goldenClover?.unlocked) seed = plants.goldenClover;
                    else if (plants.clover?.unlocked) seed = plants.clover;
                    else if (plants.thumbcorn?.unlocked) seed = plants.thumbcorn;
                    else if (plants.bakerWheat?.unlocked) seed = plants.bakerWheat;
                }

                if (seed) {
                    if (GardenManager.isExpensiveToPlant(seed)) return;
                    for (const t of emptyTiles) {
                        if (typeof garden.getCost === 'function' && GameBridge.getCookies() < garden.getCost(seed)) break;
                        GameBridge.plantSeed(seed.id, t.y, t.x);
                    }
                }
            }
        }
    };

    const StockManager = {
        history: {},

        liquidateAll: () => {
            const market = GameBridge.getStocks();
            if (!market || !Array.isArray(market.goodsById) || typeof market.sellGood !== 'function') return 0;
            let soldShares = 0;
            for (const good of market.goodsById) {
                if (good && (good.stock || 0) > 0) {
                    const qty = good.stock;
                    market.sellGood(good.id, qty);
                    soldShares += qty;
                }
            }
            if (soldShares > 0) {
                Overlay.log(`Stocks: Liquidated ${soldShares} shares pre-ascension!`, 'buy');
            }
            return soldShares;
        },

        tick: () => {
            const market = GameBridge.getStocks();
            if (!market || !Array.isArray(market.goodsById)) return;

            const dollarCookies = Math.max(1, GameBridge.getCpsRawHighest() || GameBridge.getCpsRaw() || 1);
            const bankLvl = Game.Objects?.['Bank']?.level || 1;
            const cap = 100 + Math.max(0, bankLvl - 1) * 3;

            // Hire brokers using real getMaxBrokers() and #bankBrokersBuy
            const maxBrokers = GameBridge.getMaxBrokers(market);
            if ((market.brokers || 0) < maxBrokers) {
                const brokerCost = typeof market.getBrokerPrice === 'function'
                    ? market.getBrokerPrice()
                    : dollarCookies * 1200;
                if (GameBridge.getCookies() >= brokerCost * 10) {
                    if (GameBridge.buyBroker(market)) {
                        Overlay.log(`Stocks: Hired broker (${market.brokers || 0}/${maxBrokers})`, 'info');
                    }
                }
            }

            // Upgrade offices when Cursor count has safe surplus (+50)
            if ((market.officeLevel || 0) < 5) {
                GameBridge.upgradeOffice();
            }

            const overhead = 1 + 0.2 * Math.pow(0.95, market.brokers || 0);

            // Completion Sweep: buy 500 (or 100) of every active stock simultaneously for 'No nobility in poverty' & 'Rookie numbers' when <= 5% bank!
            // Never dip M.profit while close to Liquid/Gaseous assets (wait until Liquid assets is unlocked or profit < $2M)!
            if (Settings.completionMode && !AscensionManager.getStockAscensionHold() &&
                typeof Game.HasAchiev === 'function' &&
                (!Game.HasAchiev('No nobility in poverty') || !Game.HasAchiev('Rookie numbers'))) {
                const activeGoods = market.goodsById.filter(g => g && g.active !== false);
                if (activeGoods.length > 0) {
                    const need500 = !Game.HasAchiev('No nobility in poverty') &&
                        activeGoods.every(g => (market.getGoodMaxStock?.(g) ?? 0) >= 500);
                    const need100 = !need500 && !Game.HasAchiev('Rookie numbers') &&
                        activeGoods.every(g => (market.getGoodMaxStock?.(g) ?? 0) >= 100);
                    const targetQty = need500 ? 500 : (need100 ? 100 : 0);

                    if (targetQty > 0) {
                        let totalCost = 0;
                        let blocked = false;
                        const toBuy = [];
                        for (const g of activeGoods) {
                            const deficit = targetQty - (g.stock || 0);
                            if (deficit <= 0) continue;
                            if (g.last === 2) { blocked = true; break; }
                            totalCost += deficit * g.val * dollarCookies * overhead;
                            toBuy.push({ good: g, qty: deficit });
                        }
                        if (!blocked && toBuy.length > 0 && totalCost <= GameBridge.getCookies() * 0.05) {
                            let boughtGoods = 0;
                            for (const item of toBuy) {
                                market.buyGood?.(item.good.id, item.qty);
                                boughtGoods++;
                            }
                            if (boughtGoods > 0) {
                                Overlay.log(`Stocks: Bought ${targetQty} of all goods for Stock Market achievement!`, 'combo');
                                return;
                            }
                        }
                    }
                }
            }

            market.goodsById.forEach(good => {
                if (!good || good.active === false) return;
                const price = good.val;
                const id = good.id;
                const maxStock = market.getGoodMaxStock?.(good) ?? 0;

                if (!StockManager.history[id]) StockManager.history[id] = [];
                const hist = StockManager.history[id];
                const lastRecorded = hist[hist.length - 1];
                if (hist.length === 0 || lastRecorded !== price) {
                    hist.push(price);
                    if (hist.length > 20) hist.shift();
                }

                const hasMode = typeof good.mode === 'number';
                const hasD = typeof good.d === 'number';
                const mode = hasMode ? good.mode : 0;
                const d = hasD ? good.d : (hist.length >= 2 ? (hist[hist.length - 1] - hist[hist.length - 2]) : 0);
                const prev = good.prev || 0;
                const rest = GameBridge.getStockRestingVal(market, good);

                // Verified live v2.058 selling rules:
                // - Cannot sell on same tick as buy (good.last === 1)
                // - Dump immediately on Fast Fall (mode === 4 && price > prev * 1.05)
                // - Ride Fast Rise (mode === 3) up to/past soft ceiling cap * 1.05 && d <= 0!
                if ((good.stock || 0) > 0 && good.last !== 1) {
                    const dumpFastFall = hasMode && mode === 4 && price > prev * 1.05;
                    const sellNormalHigh = (!hasMode || mode !== 3) && price > Math.max(rest * 1.1, prev * 1.25);
                    const sellCapPeak = price > cap * 1.05 && d <= 0;

                    if (dumpFastFall || sellNormalHigh || sellCapPeak) {
                        market.sellGood?.(id, good.stock);
                        Overlay.log(`Stocks: Sold ${good.name} at $${price.toFixed(2)}`, 'buy');
                        return;
                    }
                }

                // Verified live v2.058 buying rules (cannot buy on same tick as sell: good.last === 2):
                if ((good.stock || 0) < maxStock && good.last !== 2) {
                    const isFloorBounce = price <= 5 && (!hasMode || mode !== 4);
                    const isFastRiseBuy = hasMode && mode === 3 && price < Math.max(rest * 0.85, cap * 0.7);
                    const isSlowRiseBuy = hasMode && mode === 1 && price < rest * 0.7 && (hasD ? good.d > 0 : true);
                    const isCheapBuy = price < Math.min(rest * 0.45, 25) && (!hasMode || (mode !== 2 && mode !== 4));

                    if (isFloorBounce || isFastRiseBuy || isSlowRiseBuy || isCheapBuy) {
                        const costPerShare = price * dollarCookies * overhead;
                        const maxAffordable = Math.floor((GameBridge.getCookies() * 0.25) / Math.max(1, costPerShare));
                        const amountToBuy = Math.min(maxStock - (good.stock || 0), maxAffordable);
                        if (amountToBuy > 0) {
                            market.buyGood?.(id, amountToBuy);
                            Overlay.log(`Stocks: Bought ${amountToBuy} ${good.name} at $${price.toFixed(2)}`, 'buy');
                        }
                    }
                }
            });
        }
    };

    const PantheonManager = {
        swappedToMokalsiumForCombo: false,

        _slotGod: (pantheon, god, slotIdx) => {
            if (!pantheon || !god || pantheon.dragging) return false;
            const previousHover = pantheon.slotHovered;
            pantheon.dragGod(god);
            pantheon.hoverSlot(slotIdx);
            pantheon.dropGod();
            pantheon.hoverSlot(previousHover);
            if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
            return true;
        },

        // Mid-Combo Pantheon Swap: move Mokalsium (mother) into Diamond (slot 0) right after Godzamok sells!
        maybeSwapMokalsiumForCombo: () => {
            const pantheon = GameBridge.getPantheon();
            if (!pantheon?.gods?.mother || !pantheon?.gods?.ruin || pantheon.dragging) return false;
            const combo = ComboManager.getComboState();
            if (!combo.hasClickBuff && !combo.hasDevastation) return false;
            if (!GodzamokManager.isActive && !combo.hasDevastation) return false;

            const mother = pantheon.gods.mother;
            if (pantheon.slot?.[0] === mother.id) {
                PantheonManager.swappedToMokalsiumForCombo = true;
                return false;
            }

            const swaps = pantheon.swaps || 0;
            // Multi-wave coordination: if a long 26s Click Frenzy (>= 11s left) has no Elder Frenzy and can afford Wave 2,
            // keep Godzamok in Diamond for Wave 2 before swapping to Mokalsium on the final wave!
            if (!combo.hasElderFrenzy && combo.maxClickTimeSec >= 11 &&
                GodzamokManager.soldBuildings.length > 0 &&
                GodzamokManager.getRebuyCost() <= GameBridge.getCookies() * 0.05) {
                return false;
            }

            // Policy: swaps >= 2 on F+CF/DF, or swaps >= 1 on true Mega-Combo (never burn last swap on basic combo!)
            const allowSwap = (swaps >= 2 && (combo.hasProductionCombo || combo.hasClickBuff)) ||
                (swaps >= 1 && combo.isMegaCombo);
            if (!allowSwap) return false;

            if (PantheonManager._slotGod(pantheon, mother, 0)) {
                PantheonManager.swappedToMokalsiumForCombo = true;
                Overlay.log('Pantheon: Mid-combo swap Mokalsium -> Diamond!', 'combo');
                return true;
            }
            return false;
        },

        tick: () => {
            const pantheon = GameBridge.getPantheon();
            if (!pantheon?.gods || (pantheon.swaps || 0) <= 0 || pantheon.dragging) return;

            const combo = ComboManager.getComboState();
            const mother = pantheon.gods.mother;
            const ruin = pantheon.gods.ruin;
            const labor = pantheon.gods.labor;
            const ages = pantheon.gods.ages;
            const order = pantheon.gods.order;

            // Clear stale mid-combo flag if Mokalsium is no longer in Diamond
            if (PantheonManager.swappedToMokalsiumForCombo && (!mother || pantheon.slot?.[0] !== mother.id)) {
                PantheonManager.swappedToMokalsiumForCombo = false;
            }

            // Keep Mokalsium in Diamond during Elder Frenzy or final wave; restore Godzamok if Elder Frenzy ended and >= 10s CF left!
            if (PantheonManager.swappedToMokalsiumForCombo && mother && pantheon.slot?.[0] === mother.id) {
                const needWave2Restore = !combo.hasElderFrenzy && combo.maxClickTimeSec >= 10 &&
                    GodzamokManager.soldBuildings.length > 0 &&
                    GodzamokManager.getRebuyCost() <= GameBridge.getCookies() * 0.05;
                if ((combo.hasDevastation || combo.hasClickFrenzy || combo.hasDragonflight) && !needWave2Restore) {
                    return;
                }
                // Restore Godzamok (ruin) to Diamond once swaps >= 1!
                if (ruin && (pantheon.swaps || 0) >= 1) {
                    if (PantheonManager._slotGod(pantheon, ruin, 0)) {
                        PantheonManager.swappedToMokalsiumForCombo = false;
                        Overlay.log(needWave2Restore ? 'Pantheon: Restored Godzamok -> Diamond for Wave 2!' : 'Pantheon: Restored Godzamok -> Diamond after combo', 'info');
                    }
                }
                return;
            }

            // If Godzamok already sold during active click burst, swap Mokalsium -> Diamond
            if ((combo.hasClickBuff || combo.hasDevastation) && GodzamokManager.isActive) {
                if (PantheonManager.maybeSwapMokalsiumForCombo()) return;
            }

            // Verified live v2.058 (minigamePantheon.js L39-52 & L107-119):
            // Slot 3 (Jade) idle optimizer:
            // - Rigidel ('order'): ripens Sugar Lumps 20m sooner in Jade whenever BuildingsOwned % 10 === 0 & lump near ripe
            // - Cyclius ('ages'): up to +15% free CpS in Jade (24h UTC sine wave) when positive, swapping back before negative!
            let jadeSpirit = labor;
            const swaps = pantheon.swaps || 0;
            const isIdle = !combo.hasClickBuff && !combo.hasDevastation && !combo.isMegaCombo;
            const lumpState = GameBridge.getLumpState();
            const bldgsOwned = Number.isFinite(Game.BuildingsOwned) ? Game.BuildingsOwned : 0;

            if (isIdle && order && bldgsOwned > 0 && bldgsOwned % 10 === 0 &&
                lumpState && !lumpState.isRipe && lumpState.msToRipe > 0 && lumpState.msToRipe <= 90 * 60 * 1000 &&
                (pantheon.slot?.[2] === order.id || swaps >= 2)) {
                jadeSpirit = order;
            } else if (isIdle && ages) {
                const cycliusJadeBonus = PantheonManager.getCycliusBonus(2);
                const currentlyCyclius = pantheon.slot?.[2] === ages.id;
                if (currentlyCyclius && cycliusJadeBonus > 0.015) {
                    jadeSpirit = ages; // Keep Cyclius until right before it turns negative
                } else if (!currentlyCyclius && cycliusJadeBonus >= 0.05 && swaps >= 2) {
                    jadeSpirit = ages; // Slot Cyclius for +5% to +15% free CpS
                }
            }

            const wanted = [ruin, mother, jadeSpirit];
            const slot = wanted.findIndex((god, index) => god && pantheon.slot?.[index] !== god.id);
            if (slot === -1) return;

            if (PantheonManager._slotGod(pantheon, wanted[slot], slot)) {
                Overlay.log(`Pantheon: Slotted ${wanted[slot].name || 'Spirit'} (slot ${slot + 1})`, 'info');
            }
        },

        // Verified live v2.058 (minigamePantheon.js L46-48): Diamond=3h, Ruby=12h, Jade=24h UTC sine wave (+/-15% CpS)
        getCycliusBonus: (slotIndex = 2, nowMs = Date.now()) => {
            const hours = slotIndex === 0 ? 3 : (slotIndex === 1 ? 12 : 24);
            return 0.15 * Math.sin((nowMs / 1000 / (60 * 60 * hours)) * Math.PI * 2);
        },

        getSummary: () => {
            const pantheon = GameBridge.getPantheon();
            if (!pantheon?.slot || !pantheon?.godsById) return 'Locked';
            const names = pantheon.slot
                .map(id => (id >= 0 ? pantheon.godsById[id]?.name : null))
                .filter(Boolean)
                .map(n => n.slice(0, 5));
            return names.length > 0 ? names.join(' / ') : 'Empty';
        }
    };

    const LumpManager = {
        needsLevel10Buildings: () => {
            const objects = GameBridge.getObjects();
            if (objects.length < 10) return false;
            return objects.some(b => b && typeof b.level === 'number' && b.level < 10);
        },

        _maybeEquipDragonsCurveForHarvest: () => {
            if (!Settings.completionMode) return false;
            const combo = ComboManager.getComboState();
            if (combo.hasProductionCombo || combo.isMegaCombo || combo.hasClickBuff || combo.hasElderFrenzy) return false;
            const needsSpecialLump = typeof Game.HasAchiev === 'function' && (
                !Game.HasAchiev('Sugar sugar') ||
                !Game.HasAchiev('All-natural cane sugar') ||
                !Game.HasAchiev('Sweetmeats') ||
                !Game.HasAchiev("Year's worth of cavities")
            );
            if (!needsSpecialLump && !LumpManager.needsLevel10Buildings()) return false;

            // Verified live v2.058 (main.js L4764): elderWrath > 0 adds Meaty lumps (0.1 * elderWrath) which dilute
            // Caramelized/Golden/Bifurcated odds. Once Sweetmeats is already won, pledge cheaply before harvest!
            if (typeof Game.HasAchiev === 'function' && Game.HasAchiev('Sweetmeats') && (Game.elderWrath || 0) > 0) {
                const pledgePrice = GameBridge.getUpgradePrice('Elder Pledge');
                if (pledgePrice > 0 && pledgePrice <= GameBridge.getCookies() * 0.01) {
                    GameBridge.buyUpgrade('Elder Pledge');
                }
            }

            const level = GameBridge.getDragonLevel();
            const maxLevel = GameBridge.getDragonMaxLevel();
            const AURAS = DragonManager.resolveAuras();
            if (!DragonManager.isAuraUnlocked(level, AURAS.DragonsCurve)) return false;
            if (Game.dragonAura === AURAS.DragonsCurve || Game.dragonAura2 === AURAS.DragonsCurve) return false;

            const highest = GameBridge.getHighestOwnedBuilding();
            if (!highest || (highest.amount || 0) < 10) return false;
            const price1 = typeof highest.getPrice === 'function' ? highest.getPrice() : (highest.price || Infinity);
            if (!Number.isFinite(price1) || price1 > GameBridge.getCookies() * 0.01) return false;

            if (level >= maxLevel && DragonManager.isAuraUnlocked(level, AURAS.RealityBending)) {
                return DragonManager._equipPair(AURAS.DragonsCurve, AURAS.RealityBending, true);
            }
            return GameBridge.setDragonAura(0, AURAS.DragonsCurve);
        },

        tick: () => {
            // 0. Ripe & Caramelized Sugar Lump Auto-Harvesting (+ Hand-picked & Dragon's Curve harvest swap)
            const lumpState = GameBridge.getLumpState();
            if (lumpState && !lumpState.isRipe && lumpState.isMature &&
                Settings.completionMode && lumpState.type === 0 &&
                typeof Game.HasAchiev === 'function' && !Game.HasAchiev('Hand-picked')) {
                LumpManager._maybeEquipDragonsCurveForHarvest();
                if (GameBridge.harvestMatureLump()) {
                    Overlay.log('Lumps: Attempted mature harvest for Hand-picked achievement!', 'combo');
                    return;
                }
            }
            if (lumpState && lumpState.isRipe) {
                if (lumpState.type === 4) {
                    // Caramelized Lump resets 15m lumpRefill cooldown: hold until <2m from overripe if refill is already ready!
                    const refillReady = typeof Game.canRefillLump === 'function' ? !!Game.canRefillLump() : true;
                    if (!refillReady || lumpState.msToOverripe <= 120_000) {
                        LumpManager._maybeEquipDragonsCurveForHarvest();
                        if (GameBridge.harvestRipeLump()) {
                            Overlay.log('Lumps: Harvested ripe Caramelized lump (refill reset)!', 'combo');
                        }
                    }
                } else {
                    LumpManager._maybeEquipDragonsCurveForHarvest();
                    if (GameBridge.harvestRipeLump()) {
                        Overlay.log(`Lumps: Harvested ripe ${lumpState.typeName} lump!`, 'info');
                    }
                }
            }

            const lumps = GameBridge.getLumps();
            if (lumps <= 0) return;

            // 1. Unlock all 4 minigames: Wizard Tower Lv1 -> Temple Lv1 -> Farm Lv1 -> Bank Lv1
            const criticals = ['Wizard tower', 'Temple', 'Farm', 'Bank'];
            for (const name of criticals) {
                const obj = Game.Objects?.[name];
                if (obj && (obj.level || 0) === 0 && lumps >= 1) {
                    if (GameBridge.levelUp(obj.id)) {
                        Overlay.log(`Lumps: Unlocked ${name} Minigame`, 'info');
                        return;
                    }
                }
            }

            // 2. Farm Lv2 -> Lv9 (full 6x6 Garden grid)
            const farm = Game.Objects?.['Farm'];
            if (farm && (farm.level || 0) >= 1 && (farm.level || 0) < 9) {
                const cost = (farm.level || 0) + 1;
                if (lumps >= cost) {
                    if (GameBridge.levelUp(farm.id)) {
                        Overlay.log(`Lumps: Leveled Farm to Lv.${farm.level} (6x6 Garden)`, 'info');
                        return;
                    }
                }
                return;
            }

            // 3. Sugar Frenzy during Mega-Combo when lumps >= 101
            if (lumps >= 101 && Game.Upgrades?.['Sugar craving']?.bought && !Game.Upgrades?.['Sugar frenzy']?.bought) {
                const combo = ComboManager.getComboState();
                if (combo.isMegaCombo) {
                    if (GameBridge.buyUpgrade('Sugar frenzy')) {
                        Overlay.log('Lumps: Activated Sugar Frenzy!', 'combo');
                        return;
                    }
                }
            }

            // 4. Save to 100 lumps for Sugar Baking (+100% CpS cap) — spend ONLY lumps strictly above 100
            const spendable = lumps - 100;
            if (spendable <= 0) return;

            // 5. Cursor Lv12 (unlocks Loan 3: Palace of Greed)
            const cursor = Game.Objects?.['Cursor'];
            if (cursor && (cursor.level || 0) < 12) {
                const cost = (cursor.level || 0) + 1;
                if (spendable >= cost && GameBridge.levelUp(cursor.id)) {
                    Overlay.log(`Lumps: Leveled Cursor to Lv.${cursor.level} (Loan 3)`, 'info');
                    return;
                }
                return;
            }

            // 6. Farm Lv10 (achievement + Sugar crystal cookies)
            if (farm && (farm.level || 0) < 10) {
                const cost = (farm.level || 0) + 1;
                if (spendable >= cost && GameBridge.levelUp(farm.id)) {
                    Overlay.log(`Lumps: Leveled Farm to Lv.${farm.level}`, 'info');
                    return;
                }
                return;
            }

            // 7. Remaining buildings to Lv10 (lowest level first)
            const allBuildings = Object.values(Game.Objects || {}).filter(b => b && typeof b.level === 'number');
            if (allBuildings.length === 0) return;
            const lowestBuilding = allBuildings.reduce((min, obj) => (obj.level < min.level ? obj : min), allBuildings[0]);
            if (lowestBuilding && lowestBuilding.level < 10) {
                const cost = lowestBuilding.level + 1;
                if (spendable >= cost && GameBridge.levelUp(lowestBuilding.id)) {
                    Overlay.log(`Lumps: Leveled ${lowestBuilding.name} to Lv.${lowestBuilding.level}`, 'info');
                }
                return;
            }

            // 8. Verified live v2.058 (main.js L4952): Luminous gloves scales Aura gloves (+5% click/lv) up to Cursor Lv.20!
            if (cursor && (cursor.level || 0) < 20 && Game.Has?.('Aura gloves') && Game.Has?.('Luminous gloves')) {
                const cost = (cursor.level || 0) + 1;
                if (spendable >= cost && GameBridge.levelUp(cursor.id)) {
                    Overlay.log(`Lumps: Leveled Cursor to Lv.${cursor.level} (Luminous gloves +5% click!)`, 'combo');
                }
            }
        }
    };

    const SeasonManager = {
        SWITCHERS: {
            christmas: 'Festive biscuit',
            valentines: 'Lovesick biscuit',
            easter: 'Bunny biscuit',
            halloween: 'Ghostly biscuit',
            fools: "Fool's biscuit",
            business: "Fool's biscuit"
        },

        _hasDropArrays: () => (
            Array.isArray(Game.santaDrops) ||
            Array.isArray(Game.reindeerDrops) ||
            Array.isArray(Game.heartDrops) ||
            Array.isArray(Game.easterEggs) ||
            Array.isArray(Game.halloweenDrops)
        ),

        _countDrops: (list, treatChocEggAsUnlocked = false) => {
            if (!Array.isArray(list) || list.length === 0) return { owned: 0, total: 0, missing: false };
            let owned = 0;
            for (const name of list) {
                const done = (treatChocEggAsUnlocked && name === 'Chocolate egg')
                    ? (!!Game.Upgrades?.[name]?.unlocked || !!Game.Has?.(name))
                    : !!Game.Has?.(name);
                if (done) owned++;
            }
            return { owned, total: list.length, missing: owned < list.length };
        },

        getDropStatus: () => {
            const santa = SeasonManager._countDrops(Game.santaDrops);
            const reindeer = SeasonManager._countDrops(Game.reindeerDrops);
            const hearts = SeasonManager._countDrops(Game.heartDrops);
            const eggs = SeasonManager._countDrops(Game.easterEggs, true);
            const halloween = SeasonManager._countDrops(Game.halloweenDrops);

            const christmasMissing = (Game.Has?.('A festive hat') && GameBridge.getSantaLevel() < 14) || santa.missing || reindeer.missing;
            return {
                christmasMissing,
                valentinesMissing: hearts.missing,
                easterMissing: eggs.missing,
                halloweenMissing: halloween.missing,
                totalOwned: santa.owned + reindeer.owned + hearts.owned + eggs.owned + halloween.owned,
                totalDrops: santa.total + reindeer.total + hearts.total + eggs.total + halloween.total
            };
        },

        needsWrinklers: () => {
            if (!SeasonManager._hasDropArrays()) return false;
            const status = SeasonManager.getDropStatus();
            return status.halloweenMissing || status.easterMissing;
        },

        tick: () => {
            if (GameBridge.getSantaLevel() < 14) {
                GameBridge.upgradeSanta();
            }

            const currentSeason = GameBridge.getSeason();
            const hasDropArrays = SeasonManager._hasDropArrays();
            const status = SeasonManager.getDropStatus();

            // Pause auto-switch temporarily when FtHoFPlanner is executing a season-toggle parity shift!
            if (!FtHoFPlanner.isSeasonOverrideActive()) {
                let target = currentSeason;
                if (hasDropArrays) {
                    if (status.christmasMissing) target = 'christmas';
                    else if (status.valentinesMissing) target = 'valentines';
                    else if (status.easterMissing) target = 'easter';
                    else if (status.halloweenMissing) target = 'halloween';
                    else target = Game.Has?.('Startrade') ? 'fools' : 'christmas';
                } else {
                    if (Game.Has?.('Startrade')) target = 'fools';
                    else target = GameBridge.getPrestige() > 10000 ? 'valentines' : 'christmas';
                }

                if (currentSeason !== target && Game.Has?.('Season switcher')) {
                    const upgName = SeasonManager.SWITCHERS[target];
                    const upgrade = upgName ? Game.Upgrades?.[upgName] : null;
                    if (upgrade && upgrade.unlocked && !upgrade.bought) {
                        const price = GameBridge.getUpgradePrice(upgName);
                        if (GameBridge.getCookies() > price * 20) {
                            if (GameBridge.setSeason(upgName)) {
                                Overlay.log(`Seasons: Switched to ${target}`, 'info');
                            }
                        }
                    }
                }
            }

            // Reindeer in Christmas
            if (currentSeason === 'christmas') {
                GameBridge.getShimmers().forEach(s => { if (s?.type === 'reindeer') GameBridge.clickShimmer(s); });
            }

            // Pop non-shiny wrinklers across all 14 slots during Halloween or Easter drop farming
            const farmWrinklers = (currentSeason === 'halloween' && (!hasDropArrays || status.halloweenMissing)) ||
                (currentSeason === 'easter' && status.easterMissing);
            if (farmWrinklers) {
                const wrinklers = GameBridge.getWrinklers();
                const active = GameBridge.getActiveWrinklers();
                if (active.length >= 6) {
                    let popped = 0;
                    for (let i = 0; i < wrinklers.length && popped < 3; i++) {
                        const w = wrinklers[i];
                        if (w && ((w.phase || 0) > 0 || (w.close || 0) >= 1) && !GameBridge.isShinyWrinkler(w)) {
                            if (GameBridge.popWrinkler(i)) popped++;
                        }
                    }
                }
            }
        }
    };

    const GrandmaManager = {
        didCovenantOnce: false,

        tick: () => {
            // Buy One mind via bypass when unlocked & affordable (never blocked by confirmation modal)
            const oneMind = Game.Upgrades?.['One mind'];
            if (oneMind && oneMind.unlocked && !oneMind.bought) {
                const price = GameBridge.getUpgradePrice('One mind');
                if (price > 0 && GameBridge.getCookies() >= price) {
                    if (GameBridge.buyUpgrade('One mind', true)) {
                        Overlay.log('Grandmapocalypse: Bought One mind', 'upgrade');
                        return;
                    }
                }
            }

            // Once Elder Pact is owned and wrinkler drops (Easter/Halloween) are done, maintain Elder Pledge
            if (!Game.Has?.('Elder Pact') || SeasonManager.needsWrinklers()) return;

            // Buy Elder Covenant once + immediately revoke to unlock Sacrificial rolling pins
            if (!GrandmaManager.didCovenantOnce && !Game.Has?.('Sacrificial rolling pins')) {
                const cov = Game.Upgrades?.['Elder Covenant'];
                if (cov && cov.unlocked && !cov.bought) {
                    const price = GameBridge.getUpgradePrice('Elder Covenant');
                    if (GameBridge.getCookies() >= price * 5) {
                        if (GameBridge.buyUpgrade('Elder Covenant', true)) {
                            GrandmaManager.didCovenantOnce = true;
                            GameBridge.buyUpgrade('Revoke Elder Covenant', true);
                            Overlay.log('Grandmapocalypse: Unlocked Sacrificial rolling pins', 'info');
                            return;
                        }
                    }
                }
            }

            // Never stay under permanent -5% CpS Elder Covenant
            if (Game.Has?.('Elder Covenant') || Game.Upgrades?.['Revoke Elder Covenant']?.unlocked) {
                const revoke = Game.Upgrades?.['Revoke Elder Covenant'];
                if (revoke && revoke.unlocked && !revoke.bought) {
                    GameBridge.buyUpgrade('Revoke Elder Covenant', true);
                }
            }

            // Sweetmeats Completion Window: skip renewing Elder Pledge ONLY during the final 65m before a lump ripens so elderWrath=3 rolls a Meaty lump!
            if (Settings.completionMode && typeof Game.HasAchiev === 'function' && !Game.HasAchiev('Sweetmeats')) {
                const lumpState = GameBridge.getLumpState();
                if (lumpState && lumpState.type !== 3 && lumpState.msToRipe <= 65 * 60 * 1000) {
                    return;
                }
            }

            // Maintain Elder Pledge continuously for 100% pure Golden Cookies
            const pledge = Game.Upgrades?.['Elder Pledge'];
            if (pledge && pledge.unlocked && !pledge.bought && (Game.pledgeT || 0) <= 0) {
                const price = GameBridge.getUpgradePrice('Elder Pledge');
                if (GameBridge.getCookies() >= price * 2) {
                    if (GameBridge.buyUpgrade('Elder Pledge')) {
                        Overlay.log('Grandmapocalypse: Renewed Elder Pledge', 'info');
                    }
                }
            }
        }
    };

    // Smart Wrinkler Cash-Out (exact live v2.058 return multiplier, pops ONLY minimum non-shiny wrinklers needed)
    const WrinklerManager = {
        getReturnMultiplier: (w) => {
            let mult = 1.1;
            if (Game.Has?.('Sacrilegious corruption')) mult *= 1.05;
            mult *= 1 + (Game.auraMult?.('Dragon Guts') || 0) * 0.2;
            if (GameBridge.isShinyWrinkler(w)) mult *= 3;
            if (Game.Has?.('Wrinklerspawn')) mult *= 1.05;
            const scorn = Game.hasGod?.('scorn') || 0;
            if (scorn === 1) mult *= 1.15;
            else if (scorn === 2) mult *= 1.10;
            else if (scorn === 3) mult *= 1.05;
            return mult;
        },

        estimateReturn: (w) => {
            if (!w || !Number.isFinite(w.sucked) || w.sucked <= 0) return 0;
            return w.sucked * WrinklerManager.getReturnMultiplier(w);
        },

        tick: (target = null) => {
            if (!target || !Number.isFinite(target.price) || target.price <= 0) return false;
            const combo = ComboManager.getComboState();
            if (combo.hasProductionCombo || combo.hasClickBuff || combo.hasElderFrenzy) return false;

            const needed = target.price + (target.reserveRequired || 0);
            const bank = GameBridge.getCookies();
            if (bank >= needed) return false;

            const wrinklers = GameBridge.getWrinklers();
            const candidates = [];
            let totalReturn = 0;

            for (let i = 0; i < wrinklers.length; i++) {
                const w = wrinklers[i];
                if (!w || !((w.phase || 0) > 0 || (w.close || 0) >= 1)) continue;
                if (GameBridge.isShinyWrinkler(w)) continue; // NEVER auto-pop shiny wrinklers!
                const ret = WrinklerManager.estimateReturn(w);
                if (ret > 0) {
                    candidates.push({ index: i, ret });
                    totalReturn += ret;
                }
            }

            if (candidates.length === 0 || bank + totalReturn < needed) return false;

            // Sort descending by return so we pop the fewest wrinklers possible!
            candidates.sort((a, b) => b.ret - a.ret);
            let accumulated = 0;
            let poppedCount = 0;

            for (const c of candidates) {
                if (bank + accumulated >= needed) break;
                if (GameBridge.popWrinkler(c.index)) {
                    accumulated += c.ret;
                    poppedCount++;
                }
            }

            if (poppedCount > 0) {
                if (typeof Game.UpdateWrinklers === 'function') Game.UpdateWrinklers();
                Overlay.log(`Wrinkler: Cashed out ${poppedCount} wrinkler(s) for ${target.name}!`, 'buy');
                return true;
            }
            return false;
        }
    };

    // --- 7. Full Ascension, Lucky 7s Timing & Heavenly Upgrade Automation ---

    const HEAVENLY_PRIORITY_LIST = [
        // Tier 1 (1st Ascension: exact 440 HC = 1+3+9+77+25+25+25+25+50+100+100)
        'Legacy', 'Heavenly cookies', 'How to bake your dragon',
        'Heavenly luck', 'Tin of british tea biscuits', 'Box of macarons', 'Box of brand biscuits',
        'Tin of butter cookies', 'Starter kit', 'Permanent upgrade slot I', 'Heralds',
        // Tier 2 (2nd–3rd Ascension: 3.8k–37k HC)
        'Twin Gates of Transcendence', 'Persistent memory', 'Lasting fortune', 'Lucky digit',
        'Golden switch', 'Season switcher',
        'Angels', 'Belphegor', 'Archangels', 'Mammon', 'Virtues', 'Abaddon',
        'Dominions', 'Satan', 'Kitten angels', 'Starter kitchen', 'Decisive fate',
        'Classic dairy selection', 'Permanent upgrade slot II',
        // Tier 3 (4th+ Ascension: 200k–10M HC)
        'Lucky number', 'Unholy bait', 'Halo gloves', 'Residual luck', 'Divine discount', 'Divine sales',
        'Startrade', 'Starsnow', 'Starspawn', 'Starterror', 'Starlove',
        'Cherubim', 'Asmodeus', 'Seraphim', 'Beelzebub', 'Synergies Vol. I',
        'Divine bakeries', 'Sacrilegious corruption', 'Elder spice', 'Five-finger discount',
        'God', 'Lucifer', 'Inspired checklist', 'Genius accounting', 'Synergies Vol. II',
        'Permanent upgrade slot III', 'Label printer', 'Wrinkly cookies',
        'Distilled essence of redoubled luck', 'Chimera',
        // Tier 4 (Lump & Endgame)
        'Lucky payout', 'Stevia Caelestis', 'Sugar baking', 'Diabetica Daemonicus', 'Permanent upgrade slot IV',
        'Sugar craving', 'Aura gloves', 'Sugar aging process', 'Shimmering veil',
        'Sugar crystal cookies', 'Sucralosia Inutilis', 'Keepsakes', 'Kitten wages', 'Cat ladies',
        'Permanent upgrade slot V', 'Luminous gloves', 'Fortune cookies', 'Pet the dragon',
        'Box of maybe cookies', 'Box of not cookies', 'Box of pastries',
        'Milkhelp&reg; lactose intolerance relief tablets'
    ];

    const PERM_SLOT_NAMES = [
        'Permanent upgrade slot I',
        'Permanent upgrade slot II',
        'Permanent upgrade slot III',
        'Permanent upgrade slot IV',
        'Permanent upgrade slot V'
    ];

    const LUCKY_7S_SPECS = [
        { name: 'Lucky digit', cost: 777, parents: ['Heavenly luck'], sevens: 1 },
        { name: 'Lucky number', cost: 77777, parents: ['Lucky digit', 'Lasting fortune'], sevens: 2 },
        { name: 'Lucky payout', cost: 77777777, parents: ['Lucky number', 'Decisive fate'], sevens: 4 }
    ];

    const AscensionManager = {
        reincarnationTimer: null,
        _processedAscend: false,
        _luckyWaitStart: 0,
        pauseClickForLucky7s: false,

        cancelReincarnation: () => {
            if (AscensionManager.reincarnationTimer !== null) {
                clearTimeout(AscensionManager.reincarnationTimer);
                AscensionManager.reincarnationTimer = null;
            }
        },

        countSevens: (num) => {
            if (!Number.isFinite(num) || num < 0) return 0;
            return String(Math.floor(num)).split('7').length - 1;
        },

        findNearest7777Band: (projected) => {
            const base = Math.floor(projected);
            const digits = String(base);
            if (digits.length < 8) return null;
            // Construct upper band with '7777' in the upper-middle digits + trailing '0000' so cash-out delta never misses!
            const tailLen = Math.min(4, digits.length - 4);
            const step = Math.pow(10, tailLen);
            const prefixLen = Math.max(0, digits.length - 4 - tailLen);
            const prefixNum = prefixLen > 0 ? Number(digits.slice(0, prefixLen)) : 0;
            const makeBand = (p) => Number(`${p > 0 ? p : ''}7777${'0'.repeat(tailLen)}`);
            let candidate = makeBand(prefixNum);
            if (candidate < base) candidate = makeBand(prefixNum + 1);
            return Number.isFinite(candidate) && candidate >= base ? candidate : null;
        },

        getRequiredLuckySevens: (currentPrestige, pendingHC) => {
            if (currentPrestige >= 1e14) return 0; // Never stall at extreme float-precision prestige
            for (const spec of LUCKY_7S_SPECS) {
                const upg = Game.Upgrades?.[spec.name];
                if (!upg || upg.bought || Game.Has?.(spec.name)) continue;
                const parentsReady = spec.parents.every(p => !!Game.Has?.(p) || !!Game.Upgrades?.[p]?.bought);
                if (!parentsReady) continue;
                if (pendingHC >= spec.cost * 1.1) {
                    return spec.sevens;
                }
            }
            return 0;
        },

        shouldWaitForLucky7s: (currentPrestige, pendingHC, effectiveTarget) => {
            AscensionManager.pauseClickForLucky7s = false;
            const needSevens = AscensionManager.getRequiredLuckySevens(currentPrestige, pendingHC);
            if (needSevens <= 0) {
                AscensionManager._luckyWaitStart = 0;
                return false;
            }

            const projected = currentPrestige + pendingHC;
            if (AscensionManager.countSevens(projected) >= needSevens) {
                AscensionManager._luckyWaitStart = 0;
                return false;
            }

            // Hard safety caps: never wait past 1.25x target or 180 seconds
            const now = Date.now();
            if (!AscensionManager._luckyWaitStart) AscensionManager._luckyWaitStart = now;
            const elapsed = now - AscensionManager._luckyWaitStart;
            const maxPending = effectiveTarget * 1.25;

            if (pendingHC > maxPending || elapsed > 180_000) {
                AscensionManager._luckyWaitStart = 0;
                return false;
            }

            // If >= 1e7 and need 4 sevens, check if a 7777-prefix band is reachable within 1.25x target
            if (projected >= 1e7 && needSevens === 4) {
                const band = AscensionManager.findNearest7777Band(projected);
                if (band !== null && (band - currentPrestige) > maxPending) {
                    // Band unreachable within cap; still allow organic match until cap expires
                }
            }

            // Briefly pause clicking when within 5 prestige of a matching Lucky 7s number so low-prestige runs don't overshoot
            for (let k = 1; k <= 5; k++) {
                if (AscensionManager.countSevens(projected + k) >= needSevens) {
                    AscensionManager.pauseClickForLucky7s = true;
                    break;
                }
            }
            return true;
        },

        getRemainingHeavenlyCount: () => {
            const allUpgrades = Array.isArray(Game.UpgradesById) && Game.UpgradesById.length > 0
                ? Game.UpgradesById
                : Object.values(Game.Upgrades || {});
            let remaining = 0;
            for (const u of allUpgrades) {
                if (u && u.pool === 'prestige' && !u.bought) remaining++;
            }
            return remaining;
        },

        hasAllHeavenlyUpgrades: () => {
            const allUpgrades = Array.isArray(Game.UpgradesById) && Game.UpgradesById.length > 0
                ? Game.UpgradesById
                : Object.values(Game.Upgrades || {});
            let prestigeTotal = 0;
            let remaining = 0;
            for (const u of allUpgrades) {
                if (u && u.pool === 'prestige') {
                    prestigeTotal++;
                    if (!u.bought) remaining++;
                }
            }
            return prestigeTotal > 0 && remaining === 0;
        },

        getStockAscensionHold: () => {
            if (!Settings.completionMode || Settings.endlessCycle) return null;
            const market = GameBridge.getStocks();
            if (!market || !Number.isFinite(market.profit) || market.profit < 2_000_000) return null;
            const hasAchiev = typeof Game.HasAchiev === 'function';
            if (Settings.gaseousGoal && (!hasAchiev || !Game.HasAchiev('Gaseous assets'))) {
                if (market.profit < 31_536_000) {
                    return { profit: market.profit, targetProfit: 31_536_000, label: 'Gaseous' };
                }
            }
            if (!hasAchiev || !Game.HasAchiev('Liquid assets')) {
                if (market.profit < 10_000_000) {
                    return { profit: market.profit, targetProfit: 10_000_000, label: 'Liquid' };
                }
            }
            return null;
        },

        getTargetHC: () => {
            const currentPrestige = GameBridge.getPrestige();
            if (currentPrestige === 0) return 440;
            if (Settings.endlessCycle) return 1;
            if (currentPrestige < 1500) return 3827;
            if (currentPrestige < 15000) return 36912;
            if (currentPrestige < 100000) return 200000;
            if (currentPrestige < 1e7) return Math.max(Math.floor(currentPrestige * 2), 100000);
            // Once 100% of Heavenly Upgrades are owned, switch to 10x prestige jumps so maxed Garden/Stocks/Dragon aren't wiped prematurely!
            if (AscensionManager.getRemainingHeavenlyCount() === 0) return Math.floor(currentPrestige * 10);
            return Math.floor(currentPrestige * 5);
        },

        getProgress: () => {
            const pendingHC = GameBridge.getPendingPrestige();
            const targetHC = AscensionManager.getTargetHC();
            const pct = targetHC > 0 ? Math.min(100, (pendingHC / targetHC) * 100) : 0;
            return { pendingHC, targetHC, pct };
        },

        _canBuyHeavenly: (u) => {
            if (!u || u.bought) return false;
            if (u.canBePurchased === false) return false;
            const price = typeof u.getPrice === 'function' ? u.getPrice() : (u.basePrice || 0);
            if ((Game.heavenlyChips || 0) < price) return false;
            const parents = Array.isArray(u.parents) ? u.parents : [];
            if (!parents.every(p => {
                const parentObj = typeof p === 'string' ? Game.Upgrades?.[p] : p;
                return !!(parentObj && parentObj.bought);
            })) return false;
            if (typeof u.showIf === 'function' && !u.showIf()) return false;
            return true;
        },

        buyHeavenlyUpgrades: () => {
            if (typeof Game.BuildAscendTree === 'function') Game.BuildAscendTree();
            let totalBought = 0;

            // 1. Converge completely on exact priority list first so Step 2 never steals HC
            let boughtInPass = true;
            let safetyPasses = 0;
            while (boughtInPass && safetyPasses < 15) {
                boughtInPass = false;
                safetyPasses++;
                for (const name of HEAVENLY_PRIORITY_LIST) {
                    const u = Game.Upgrades?.[name];
                    if (AscensionManager._canBuyHeavenly(u)) {
                        u.buy();
                        GameBridge.closePrompt();
                        if (u.bought) {
                            totalBought++;
                            boughtInPass = true;
                        }
                    }
                }
            }

            // 2. Sweep remaining affordable prestige / Unshackled upgrades sorted by price
            boughtInPass = true;
            safetyPasses = 0;
            while (boughtInPass && safetyPasses < 15) {
                boughtInPass = false;
                safetyPasses++;
                const allUpgrades = Array.isArray(Game.UpgradesById) && Game.UpgradesById.length > 0
                    ? Game.UpgradesById
                    : Object.values(Game.Upgrades || {});
                const remaining = allUpgrades
                    .filter(u => u && u.pool === 'prestige' && AscensionManager._canBuyHeavenly(u))
                    .sort((a, b) => {
                        const pa = typeof a.getPrice === 'function' ? a.getPrice() : (a.basePrice || 0);
                        const pb = typeof b.getPrice === 'function' ? b.getPrice() : (b.basePrice || 0);
                        return pa - pb;
                    });

                for (const u of remaining) {
                    if (AscensionManager._canBuyHeavenly(u)) {
                        u.buy();
                        GameBridge.closePrompt();
                        if (u.bought) {
                            totalBought++;
                            boughtInPass = true;
                        }
                    }
                }
            }

            if (totalBought > 0) {
                Overlay.log(`Ascension: Bought ${totalBought} Heavenly Upgrades!`, 'combo');
            }
            return totalBought;
        },

        assignPermanentSlots: () => {
            const unlockedSlots = PERM_SLOT_NAMES
                .map((name, idx) => (Game.Has?.(name) || Game.Upgrades?.[name]?.bought) ? idx : -1)
                .filter(idx => idx >= 0);
            if (unlockedSlots.length === 0) return;

            const rawList = Array.isArray(Game.UpgradesById) && Game.UpgradesById.length > 0
                ? Game.UpgradesById
                : Object.values(Game.Upgrades || {});
            const seenIds = new Set();
            const eligible = [];
            for (const u of rawList) {
                if (!u || seenIds.has(u.id)) continue;
                seenIds.add(u.id);
                if (!u.bought || u.unlocked === 0 || u.unlocked === false || u.noPerm) continue;
                if (u.pool !== '' && u.pool !== 'cookie') continue;
                if (u.name === 'Chocolate egg') continue;
                eligible.push(u);
            }
            if (eligible.length === 0) return;

            eligible.sort((a, b) => (b.basePrice || 0) - (a.basePrice || 0));

            if (!Array.isArray(Game.permanentUpgrades)) {
                Game.permanentUpgrades = [-1, -1, -1, -1, -1];
            }

            const chosen = new Set();
            const pick = (predicate) => {
                const found = eligible.find(u => !chosen.has(u.id) && predicate(u));
                if (found) {
                    chosen.add(found.id);
                    return found;
                }
                return null;
            };

            const isKitten = u => u.kitten === 1 || (typeof u.name === 'string' && u.name.includes('Kitten'));
            const isFingers = u => typeof u.name === 'string' && u.name.toLowerCase().endsWith('fingers');
            const isBuildingTier = u => !!(u.buildingTie || (u.tier && u.pool === ''));
            const isBiscuitOrFortune = u => u.pool === 'cookie' || u.name === 'Fortune #103' || u.name === 'Fortune #104';

            const slotSelectors = [
                () => pick(isKitten) || pick(isFingers) || pick(() => true),
                () => pick(isFingers) || pick(isKitten) || pick(isBuildingTier) || pick(() => true),
                () => pick(u => u.name === 'Omelette') || pick(isKitten) || pick(u => u.name === 'Fortune #103') || pick(isBuildingTier) || pick(() => true),
                () => pick(isBuildingTier) || pick(u => u.name === 'Fortune #103') || pick(() => true),
                () => pick(isBiscuitOrFortune) || pick(isBuildingTier) || pick(() => true)
            ];

            for (const slotIdx of unlockedSlots) {
                const selected = slotSelectors[slotIdx]?.();
                if (selected) {
                    Game.permanentUpgrades[slotIdx] = selected.id;
                }
            }

            if (typeof Game.BuildAscendTree === 'function') Game.BuildAscendTree();
            GameBridge.closePrompt();
            Overlay.log(`Ascension: Assigned ${chosen.size} Permanent Upgrade slot(s)`, 'info');
        },

        performPreAscensionCashOut: () => {
            // 1. Liquidate all owned Stock Market shares
            StockManager.liquidateAll();

            // 2. Slot Skruuia (scorn) -> Diamond before popping wrinklers for a free +15% wrinkler payout (swaps reset on ascend anyway!)
            if (GameBridge.getActiveWrinklers().some(w => (w.sucked || 0) > 0)) {
                const pantheon = GameBridge.getPantheon();
                if (pantheon?.gods?.scorn && (pantheon.swaps || 0) >= 1 && pantheon.slot?.[0] !== pantheon.gods.scorn.id) {
                    if (PantheonManager._slotGod(pantheon, pantheon.gods.scorn, 0)) {
                        Overlay.log('Ascension: Slotted Skruuia -> Diamond (+15% wrinkler payout)!', 'combo');
                    }
                }
            }

            // 3. Pop all wrinklers & synchronously credit cookies BEFORE AscendTimer starts
            GameBridge.collectWrinklers();

            // 3. Chocolate egg cash-out (+5% of total bank after selling all buildings with Earth Shatterer)
            const chocEgg = Game.Upgrades?.['Chocolate egg'];
            if (chocEgg && chocEgg.unlocked && !chocEgg.bought) {
                const earthShattererId = GameBridge.getDragonAuraId('Earth Shatterer', 5);
                if (DragonManager.isAuraUnlocked(GameBridge.getDragonLevel(), earthShattererId) &&
                    Game.dragonAura !== earthShattererId && Game.dragonAura2 !== earthShattererId) {
                    GameBridge.setDragonAura(0, earthShattererId);
                }
                if (Game.buyMode !== -1) {
                    for (const obj of GameBridge.getObjects()) {
                        if (obj && (obj.amount || 0) > 0) {
                            GameBridge.sellBuilding(obj.id, obj.amount);
                        }
                    }
                }
                if (GameBridge.buyUpgrade('Chocolate egg')) {
                    Overlay.log('Ascension: Cashed out Chocolate egg (+5% bank)!', 'combo');
                }
            }

            // 4. 'Debt evasion' free achievement (0 prestige cost: Game.Spend does not reduce cookiesEarned!)
            const market = GameBridge.getStocks();
            if (market && typeof market.takeLoan === 'function' && (market.officeLevel || 0) >= 2 &&
                !Game.HasAchiev?.('Debt evasion') &&
                !GameBridge.hasBuff('Loan 1') && !GameBridge.hasBuff('Loan 1 (interest)')) {
                market.takeLoan(1);
                Overlay.log('Ascension: Took Loan 1 for free Debt evasion achievement!', 'combo');
            }

            // 5. Ascend!
            AscensionManager.pauseClickForLucky7s = false;
            AscensionManager._luckyWaitStart = 0;
            GameBridge.ascend();
        },

        tick: () => {
            if (!Settings.autoAscend) {
                AscensionManager.cancelReincarnation();
                AscensionManager.pauseClickForLucky7s = false;
                return;
            }

            if (GameBridge.getAscensionMode()) {
                if (Game.OnAscend && !Game.ReincarnateTimer) {
                    if (!AscensionManager._processedAscend) {
                        AscensionManager._processedAscend = true;
                        AscensionManager.buyHeavenlyUpgrades();
                        AscensionManager.assignPermanentSlots();
                    }
                    if (AscensionManager.reincarnationTimer === null) {
                        AscensionManager.reincarnationTimer = setTimeout(() => {
                            AscensionManager.reincarnationTimer = null;
                            if (bot.running && Settings.autoAscend && GameBridge.isReady()) {
                                GameBridge.reincarnate();
                            }
                        }, 5000);
                    }
                }
                return;
            }

            AscensionManager._processedAscend = false;
            AscensionManager.cancelReincarnation();

            // Never ascend mid-click-burst while actively printing cookies
            const combo = ComboManager.getComboState();
            if (combo.hasClickBuff || combo.hasElderFrenzy) return;

            const currentPrestige = GameBridge.getPrestige();
            const pendingHC = GameBridge.getPendingPrestige();
            const targetHC = AscensionManager.getTargetHC();

            // First run slow-run safety floor (365 HC if >4h elapsed)
            const runElapsedMs = Game.startDate ? (Date.now() - Game.startDate) : 0;
            const effectiveTarget = (currentPrestige === 0 && runElapsedMs > 4 * 3600 * 1000) ? 365 : targetHC;

            if (pendingHC >= effectiveTarget && effectiveTarget > 0) {
                const stockHold = AscensionManager.getStockAscensionHold();
                if (stockHold) {
                    if (!AscensionManager._loggedStockHold) {
                        AscensionManager._loggedStockHold = true;
                        Overlay.log(`Ascension: Holding for ${stockHold.label} assets ($${Format.cookies(stockHold.profit)} / $${Format.cookies(stockHold.targetProfit)})!`, 'info');
                    }
                    return;
                }
                AscensionManager._loggedStockHold = false;
                if (!Settings.endlessCycle && AscensionManager.shouldWaitForLucky7s(currentPrestige, pendingHC, effectiveTarget)) {
                    return;
                }
                AscensionManager.performPreAscensionCashOut();
                Overlay.log(`Ascension: Ascending with +${Format.cookies(pendingHC)} HC (target ${Format.cookies(effectiveTarget)})!`, 'combo');
            } else {
                AscensionManager._loggedStockHold = false;
                AscensionManager._luckyWaitStart = 0;
                AscensionManager.pauseClickForLucky7s = false;
            }
        }
    };

    // --- 8. High-Speed Exact Optimizer & Dragon Aura Simulator ---

    const gainFields = [
        'buildingCps', 'computedMouseCps', 'cookiesMultByType', 'cookiesPs',
        'cookiesPsByType', 'cookiesPsRaw', 'cookiesPsRawHighest', 'computeLumpTimes',
        'cpsSucked', 'effs', 'globalCpsMult', 'milkProgress', 'recalculateGains',
        'runModHookOnValue', 'unbuffedCps', 'Win'
    ];

    const SKIP_UPGRADE_NAMES = new Set([
        'Elder Covenant',
        'Revoke Elder Covenant',
        'Chocolate egg',
        'Sugar frenzy'
    ]);

    const HIGH_PRIORITY_UPGRADES = new Set([
        'Lucky day',
        'Serendipity',
        'Get lucky',
        'Omelette'
    ]);

    const PROGRESSION_UNLOCKER_UPGRADES = new Set([
        'Bingo center/Research facility',
        'One mind',
        'Communal brainsweep',
        'Elder Pact',
        'Dragon scale',
        'Dragon claw',
        'Dragon fang',
        'Dragon teddy bear'
    ]);

    const MILESTONE_THRESHOLDS = [1, 5, 10, 25, 50, 100, 150, 200, 250, 300, 350, 400, 450, 500, 550, 600, 650, 700];

    const Optimizer = {
        _snapshotGame: () => {
            const before = gainFields.map(key => [key, Object.getOwnPropertyDescriptor(Game, key)]);
            const buildings = GameBridge.getObjects().map(b => [b, b?.storedCps, b?.storedTotalCps]);
            Game.Win = () => {};
            Game.runModHookOnValue = (_, input) => input;
            Game.computeLumpTimes = () => {};
            if (Game.cookiesPsByType) Game.cookiesPsByType = { ...Game.cookiesPsByType };
            if (Game.cookiesMultByType) Game.cookiesMultByType = { ...Game.cookiesMultByType };
            return () => {
                for (const [building, cps, total] of buildings) {
                    if (!building) continue;
                    building.storedCps = cps;
                    building.storedTotalCps = total;
                }
                for (const [key, descriptor] of before) {
                    if (descriptor) Object.defineProperty(Game, key, descriptor);
                    else delete Game[key];
                }
            };
        },

        // Simulates exact Dragon Aura pair comparing Game.cookiesPs (NOT cookiesPsRaw, because Dragon's Fortune applies after cookiesPsRaw!)
        simulateDragonAuras: (aura0, aura1 = 0) => {
            const restore = Optimizer._snapshotGame();
            const prev0 = Game.dragonAura;
            const prev1 = Game.dragonAura2;
            try {
                Game.dragonAura = aura0;
                Game.dragonAura2 = aura1;
                if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
                const cps = Number.isFinite(Game.cookiesPs)
                    ? Game.cookiesPs
                    : (Number.isFinite(Game.unbuffedCps) ? Game.unbuffedCps : (Game.cookiesPsRaw || 0));
                return Number.isFinite(cps) ? Math.max(0, cps) : 0;
            } catch (err) {
                console.error('Dragon aura simulation error:', err);
                return 0;
            } finally {
                Game.dragonAura = prev0;
                Game.dragonAura2 = prev1;
                restore();
            }
        },

        simulateGain: (item, field, value) => {
            const restore = Optimizer._snapshotGame();
            const previous = item[field];
            try {
                if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
                const baselineCps = Game.cookiesPsRaw || 0;
                const baselineMouse = Game.computedMouseCps || 0;

                item[field] = value;
                if (typeof Game.CalculateGains === 'function') Game.CalculateGains();

                const passive = (Game.cookiesPsRaw || 0) - baselineCps;
                const click = (Game.computedMouseCps || 0) - baselineMouse;
                return {
                    passive: Number.isFinite(passive) ? Math.max(0, passive) : 0,
                    click: Number.isFinite(click) ? Math.max(0, click) : 0
                };
            } catch (err) {
                console.error(`Could not estimate the gain for ${item.name}`, err);
                return null;
            } finally {
                item[field] = previous;
                restore();
            }
        },

        getNextHighPriorityUpgradePrice: () => {
            let lowest = Infinity;
            for (const upg of GameBridge.getUpgrades()) {
                if (!upg || upg.locked || upg.bought || upg.unlocked === 0 || upg.unlocked === false) continue;
                if (upg.pool === 'toggle' || upg.pool === 'debug' || upg.pool === 'prestige') continue;
                if (SKIP_UPGRADE_NAMES.has(upg.name)) continue;
                const isPriority = HIGH_PRIORITY_UPGRADES.has(upg.name)
                    || PROGRESSION_UNLOCKER_UPGRADES.has(upg.name)
                    || upg.kitten === 1 || (typeof upg.name === 'string' && upg.name.includes('Kitten'))
                    || upg.tier === 'fortune';
                if (!isPriority) continue;
                const price = typeof upg.getPrice === 'function' ? upg.getPrice() : (upg.basePrice || 0);
                if (Number.isFinite(price) && price > 0 && price < lowest) lowest = price;
            }
            return lowest;
        },

        recommendNextPurchase: (isDeferred = () => false) => {
            const candidates = [];
            const bank = GameBridge.getCookies();
            const rawCpsNow = GameBridge.getCpsRaw();
            const cps = GameBridge.getCps() || rawCpsNow || 1;
            const mouseCpsNow = GameBridge.getMouseCps();
            const clickRate = Settings.autoClick ? 50 : 0;
            const effectiveCps = Math.max(1, cps + mouseCpsNow * clickRate);
            const isEarlyGame = GameBridge.getPrestige() < 100;
            const objects = GameBridge.getObjects();
            const upgrades = GameBridge.getUpgrades();
            const totalBuildings = objects.reduce((a, b) => a + (b?.amount || 0), 0);

            // Lucky bank reserve (never blocks early game or when bank < reserve)
            const hasGetLucky = !!Game.Has?.('Get lucky');
            const hasLuckyUpgrades = hasGetLucky || !!Game.Has?.('Lucky day') || !!Game.Has?.('Serendipity');
            const singleLuckyReserve = (Settings.luckyReserve && !isEarlyGame && hasLuckyUpgrades && rawCpsNow > 0)
                ? rawCpsNow * 6000
                : 0;
            const luckyReserve = (Settings.luckyReserve && !isEarlyGame && hasLuckyUpgrades && rawCpsNow > 0)
                ? rawCpsNow * (hasGetLucky ? 42000 : 6000)
                : 0;
            const enforceReserve = luckyReserve > 0 && bank >= luckyReserve;

            // Single-snapshot pass: compute baseline ONCE instead of twice per candidate!
            const restore = Optimizer._snapshotGame();
            try {
                let baselineCps = rawCpsNow;
                let baselineMouse = mouseCpsNow;
                if (typeof Game.CalculateGains === 'function') {
                    Game.CalculateGains();
                    baselineCps = Game.cookiesPsRaw || 0;
                    baselineMouse = Game.computedMouseCps || 0;
                }
                const baselineEffectiveCps = Math.max(1, baselineCps + baselineMouse * clickRate);

                for (const obj of objects) {
                    if (!obj || obj.locked || isDeferred('building', obj.id)) continue;
                    const price = typeof obj.getPrice === 'function' ? obj.getPrice() : obj.price;
                    if (!Number.isFinite(price) || price < 0) continue;

                    const prevAmount = obj.amount;
                    let passive = 0, click = 0;
                    try {
                        obj.amount = (prevAmount || 0) + 1;
                        if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
                        passive = Math.max(0, (Game.cookiesPsRaw || 0) - baselineCps);
                        click = Math.max(0, (Game.computedMouseCps || 0) - baselineMouse);
                    } catch (err) {
                        console.error(`Could not estimate the gain for ${obj.name}`, err);
                        continue;
                    } finally {
                        obj.amount = prevAmount;
                    }

                    const delta = Math.max(0.1, passive + click * clickRate);
                    const reserveRequired = enforceReserve ? luckyReserve : 0;
                    const effectivePriceForTta = price + reserveRequired;
                    const tta = Math.max(0, (effectivePriceForTta - bank) / effectiveCps);
                    let payback = price / delta;

                    // Exact milestone lookahead across Tier-upgrade / achievement thresholds (1, 5, 10, 25, 50, ..., 700)
                    const amt = obj.amount || 0;
                    const nextMilestone = MILESTONE_THRESHOLDS.find(m => m > amt);
                    const distance = nextMilestone !== undefined
                        ? (nextMilestone - amt)
                        : (Math.ceil((amt + 1) / 50) * 50 - amt);
                    if (distance <= 3) payback *= (0.35 + distance * 0.12);
                    else if (distance <= 5) payback *= (0.4 + distance * 0.1);

                    if (obj.name === 'Cursor' && amt < 15) payback *= 0.1;
                    if (obj.name === 'Grandma' && amt < 5) payback *= 0.1;

                    candidates.push({
                        type: 'building',
                        id: obj.id,
                        name: obj.name,
                        price,
                        tta,
                        score: payback + tta,
                        expectedRaw: passive,
                        reserveRequired
                    });
                }

                for (const upg of upgrades) {
                    if (!upg || upg.locked || upg.bought || upg.unlocked === 0 || upg.unlocked === false) continue;
                    if (upg.pool === 'toggle' || upg.pool === 'debug' || upg.pool === 'prestige') continue;
                    if (SKIP_UPGRADE_NAMES.has(upg.name)) continue;
                    if (isDeferred('upgrade', upg.id)) continue;

                    const price = typeof upg.getPrice === 'function' ? upg.getPrice() : (upg.basePrice || 0);
                    if (!Number.isFinite(price) || price <= 0) continue;

                    const prevBought = upg.bought;
                    let passive = 0, click = 0;
                    try {
                        upg.bought = 1;
                        if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
                        passive = Math.max(0, (Game.cookiesPsRaw || 0) - baselineCps);
                        click = Math.max(0, (Game.computedMouseCps || 0) - baselineMouse);
                    } catch (err) {
                        console.error(`Could not estimate the gain for ${upg.name}`, err);
                        continue;
                    } finally {
                        upg.bought = prevBought;
                    }

                    const delta = Math.max(0.1, passive + click * clickRate);
                    const cpsGainRatio = delta / baselineEffectiveCps;
                    let payback = price / delta;
                    let isHighPriority = false;

                    const isFortune = upg.tier === 'fortune' || (typeof upg.name === 'string' && upg.name.startsWith('Fortune #'));
                    const isProgression = PROGRESSION_UNLOCKER_UPGRADES.has(upg.name) || isFortune;

                    // 2x building tier upgrade on a building contributing >= 10% CpS (e.g. 'Obey')
                    const tieObj = (upg.buildingTie1 && typeof upg.buildingTie1 === 'object')
                        ? upg.buildingTie1
                        : (typeof upg.buildingTie1 === 'string'
                            ? Game.Objects?.[upg.buildingTie1]
                            : (typeof upg.buildingTie === 'string' ? Game.Objects?.[upg.buildingTie] : upg.buildingTie));
                    const tieShare = tieObj ? ((tieObj.storedTotalCps || 0) / Math.max(1, baselineCps)) : 0;
                    const isStrongBuildingTier = !!(tieObj && upg.tier !== 'fortune' && tieShare >= 0.10);

                    if (HIGH_PRIORITY_UPGRADES.has(upg.name)) {
                        payback = 0.0001;
                        isHighPriority = true;
                    } else if (upg.kitten === 1 || upg.name.includes('Kitten')) {
                        payback *= 0.01;
                        isHighPriority = true;
                    } else if (upg.name.includes('Synergy')) {
                        payback *= 0.5;
                        isHighPriority = true;
                    } else if (upg.name === 'A crumbly egg' || upg.name === 'A festive hat' || upg.name === 'Sacrificial rolling pins') {
                        payback *= 0.05;
                        isHighPriority = true;
                    } else if (isProgression) {
                        payback *= 0.1;
                        isHighPriority = true;
                    }

                    if (upg.name.toLowerCase().includes('fingers')) {
                        if (totalBuildings > 500) payback *= 0.1;
                        else if (totalBuildings > 200) payback *= 0.5;
                        isHighPriority = true;
                    }
                    if (upg.name.includes('Unshackled')) {
                        payback *= 0.2;
                        isHighPriority = true;
                    }

                    // Smart Lucky Reserve bypass & shrink
                    let reserveRequired = 0;
                    if (enforceReserve) {
                        if (isHighPriority || cpsGainRatio >= 0.15 || isStrongBuildingTier || isProgression) {
                            reserveRequired = 0;
                        } else if (cpsGainRatio >= 0.05 || price < luckyReserve * 0.15) {
                            reserveRequired = Math.min(luckyReserve, singleLuckyReserve);
                        } else {
                            reserveRequired = luckyReserve;
                        }
                    }

                    const tta = Math.max(0, (price + reserveRequired - bank) / effectiveCps);

                    candidates.push({
                        type: 'upgrade',
                        id: upg.id,
                        name: upg.name,
                        price,
                        tta,
                        score: payback + tta,
                        expectedRaw: passive,
                        reserveRequired
                    });
                }
            } catch (err) {
                console.error('Optimizer snapshot error:', err);
            } finally {
                restore();
            }

            candidates.sort((a, b) => a.score - b.score);

            if (isEarlyGame) {
                const affordable = candidates.filter(c => c.price <= bank || c.tta < 300);
                if (affordable.length > 0) return affordable[0];
            }

            return candidates[0] ?? null;
        }
    };

    // --- 9. Upgraded v8.0 Dark-Glass Domination HUD (`Overlay`) ---

    const Overlay = {
        root: null,
        logContainer: null,
        lastTarget: null,
        sessionBuys: 0,

        init: () => {
            if (typeof document === 'undefined') return;
            if (document.getElementById?.('cookie-bot-overlay')) {
                Overlay.root = document.getElementById('cookie-bot-overlay');
                Overlay.logContainer = document.getElementById('bot-logs');
                return;
            }

            const css = `
#cookie-bot-overlay {
    position: fixed;
    bottom: 16px;
    left: 16px;
    width: 344px;
    background: linear-gradient(165deg, rgba(22, 18, 30, 0.95), rgba(12, 10, 18, 0.96));
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    color: #f4efe6;
    border: 1px solid rgba(245, 176, 65, 0.42);
    border-radius: 14px;
    box-shadow: 0 16px 42px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 224, 150, 0.14);
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    font-size: 12px;
    z-index: 999999999;
    overflow: hidden;
    user-select: none;
    transition: width 0.18s ease, box-shadow 0.18s ease;
}
#cookie-bot-overlay.minimized { width: 274px; }
#cookie-bot-overlay.minimized #bot-body { display: none; }
#cookie-bot-overlay.minimized .bot-phase-badge { display: none; }
#bot-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    padding: 8px 10px;
    background: linear-gradient(90deg, rgba(245, 176, 65, 0.18), rgba(168, 85, 247, 0.08));
    border-bottom: 1px solid rgba(245, 176, 65, 0.24);
    cursor: grab;
}
#bot-header:active { cursor: grabbing; }
.bot-brand { display: flex; align-items: center; gap: 5px; min-width: 0; flex-wrap: nowrap; }
.bot-dot {
    width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0;
    background: #38d399; box-shadow: 0 0 8px #38d399;
    transition: background 0.2s, box-shadow 0.2s;
}
.bot-dot.paused { background: #f87171; box-shadow: 0 0 8px #f87171; }
.bot-title { font-weight: 700; font-size: 12.5px; color: #ffe3a8; letter-spacing: 0.1px; white-space: nowrap; }
.bot-badge {
    font-size: 9.5px; font-weight: 700; padding: 1px 5px; border-radius: 999px; white-space: nowrap; flex-shrink: 0;
    background: rgba(245, 176, 65, 0.22); color: #ffd166; border: 1px solid rgba(245, 176, 65, 0.4);
}
.bot-phase-badge {
    font-size: 9px; font-weight: 700; padding: 1px 5px; border-radius: 999px; white-space: nowrap; flex-shrink: 0;
    background: rgba(139, 92, 246, 0.22); color: #ddd6fe; border: 1px solid rgba(167, 139, 250, 0.4);
    text-transform: uppercase; letter-spacing: 0.2px;
}
.bot-phase-badge.mega {
    background: rgba(245, 158, 11, 0.3); color: #fef08a; border-color: rgba(251, 191, 36, 0.7);
}
.bot-header-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
.bot-btn {
    background: rgba(255, 255, 255, 0.06);
    color: #f4efe6;
    border: 1px solid rgba(255, 255, 255, 0.16);
    border-radius: 7px;
    cursor: pointer;
    font-size: 11px;
    font-weight: 600;
    padding: 3px 7px;
    white-space: nowrap;
    transition: all 0.15s ease;
}
.bot-btn:hover { background: rgba(245, 176, 65, 0.22); border-color: rgba(245, 176, 65, 0.55); color: #fff; }
.bot-btn.primary { background: rgba(245, 176, 65, 0.2); border-color: rgba(245, 176, 65, 0.5); color: #ffd166; }
.bot-btn.danger { background: rgba(248, 113, 113, 0.16); border-color: rgba(248, 113, 113, 0.45); color: #fca5a5; }
.bot-btn.perf-on { background: rgba(56, 211, 153, 0.18); border-color: rgba(56, 211, 153, 0.5); color: #6ee7b7; }
#bot-body { padding: 9px 12px; display: flex; flex-direction: column; gap: 8px; }
.bot-card {
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: 10px;
    padding: 8px 10px;
}
.bot-card-top { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; margin-bottom: 4px; }
.bot-label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.6px; color: #b8ad9b; font-weight: 600; }
.bot-target-name { font-size: 13px; font-weight: 700; color: #fff6e5; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 245px; }
.bot-target-meta { font-family: ui-monospace, Consolas, monospace; font-size: 10.5px; color: #ffd166; white-space: nowrap; }
.bot-progress-track {
    width: 100%; height: 6px; border-radius: 999px;
    background: rgba(255, 255, 255, 0.08); overflow: hidden;
}
.bot-progress-fill {
    height: 100%; width: 0%; border-radius: 999px;
    background: linear-gradient(90deg, #f59e0b, #ffd166);
    transition: width 0.25s ease;
}
.bot-progress-fill.ascend {
    background: linear-gradient(90deg, #8b5cf6, #38bdf8);
}
.bot-stats-row {
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px;
}
.bot-stat-box {
    background: rgba(255, 255, 255, 0.035);
    border: 1px solid rgba(255, 255, 255, 0.07);
    border-radius: 8px;
    padding: 5px 6px;
    min-width: 0;
    overflow: hidden;
}
.bot-stat-val { font-size: 11px; font-weight: 700; color: #f4efe6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bot-buffs-row { display: flex; flex-wrap: wrap; gap: 4px; min-height: 18px; align-items: center; }
.bot-buff-pill {
    font-size: 10px; font-weight: 600; padding: 1px 6px; border-radius: 6px;
    background: rgba(251, 191, 36, 0.18); color: #fde68a; border: 1px solid rgba(251, 191, 36, 0.35);
}
.bot-buff-none { font-size: 10px; color: #8c8275; }
.bot-toggles { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
.bot-pill {
    background: rgba(255, 255, 255, 0.04);
    color: #9c9284;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 7px;
    padding: 4px 2px;
    font-size: 10px;
    font-weight: 600;
    cursor: pointer;
    text-align: center;
    transition: all 0.15s ease;
}
.bot-pill.on {
    background: rgba(56, 211, 153, 0.16);
    color: #6ee7b7;
    border-color: rgba(56, 211, 153, 0.45);
}
.bot-pill.ai-on {
    background: rgba(245, 176, 65, 0.22);
    color: #ffd166;
    border-color: rgba(245, 176, 65, 0.55);
}
#bot-bootstrap-bar {
    display: none;
    background: rgba(99, 102, 241, 0.12);
    border: 1px solid rgba(129, 140, 248, 0.3);
    border-radius: 8px;
    padding: 6px 8px;
}
#bot-bootstrap-bar .bot-progress-fill { background: linear-gradient(90deg, #6366f1, #a78bfa); }
.bot-tabs { display: flex; gap: 6px; border-bottom: 1px solid rgba(255, 255, 255, 0.09); padding-bottom: 5px; }
.bot-tab {
    background: transparent; border: none; color: #8c8275; font-size: 11px; font-weight: 600;
    cursor: pointer; padding: 2px 6px; border-radius: 5px;
}
.bot-tab.active { color: #ffd166; background: rgba(245, 176, 65, 0.14); }
#bot-logs {
    height: 110px; overflow-y: auto; display: flex; flex-direction: column; gap: 3px;
    font-family: ui-monospace, Consolas, monospace; font-size: 10.5px; padding-right: 3px;
}
#bot-logs::-webkit-scrollbar { width: 4px; }
#bot-logs::-webkit-scrollbar-thumb { background: rgba(245, 176, 65, 0.3); border-radius: 4px; }
.bot-log-entry { line-height: 1.35; color: #d6cfc2; word-break: break-word; }
.bot-log-entry.buy { color: #6ee7b7; }
.bot-log-entry.upgrade { color: #93c5fd; }
.bot-log-entry.combo { color: #fcd34d; }
.bot-log-entry.ai { color: #c4b5fd; }
.bot-log-entry.warn { color: #fca5a5; }
#bot-modules { display: none; flex-direction: column; gap: 6px; }
.bot-mod-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 5px; }
.bot-mod-item {
    background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.07);
    border-radius: 7px; padding: 5px 7px; min-width: 0; overflow: hidden;
}
.bot-mod-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 5px; }
.bot-mod-actions.tri { grid-template-columns: repeat(3, minmax(0, 1fr)); }
`;

            if (document.head?.appendChild) {
                const style = document.createElement('style');
                style.id = 'cookie-bot-styles';
                style.innerText = css;
                document.head.appendChild(style);
            }

            const div = document.createElement('div');
            div.id = 'cookie-bot-overlay';
            div.innerHTML = `
                <div id="bot-header">
                    <div class="bot-brand">
                        <span id="bot-status-dot" class="bot-dot"></span>
                        <span class="bot-title">Omniscient Bot</span>
                        <span class="bot-badge">v9.2</span>
                        <span id="bot-phase-badge" class="bot-phase-badge">Grandmaster</span>
                    </div>
                    <div class="bot-header-actions">
                        <button id="bot-stop-btn" class="bot-btn danger" title="Pause or Resume Bot">Pause</button>
                        <button id="bot-min-btn" class="bot-btn" title="Minimize / Expand">_</button>
                    </div>
                </div>
                <div id="bot-body">
                    <div class="bot-card">
                        <div class="bot-card-top">
                            <span class="bot-label">Next Purchase</span>
                            <span id="stat-target-meta" class="bot-target-meta">—</span>
                        </div>
                        <div id="stat-target" class="bot-target-name">Calculating...</div>
                        <div class="bot-progress-track" style="margin-top:5px;">
                            <div id="bot-progress-fill" class="bot-progress-fill"></div>
                        </div>
                    </div>
                    <div class="bot-card" style="padding:6px 10px;">
                        <div class="bot-card-top" style="margin-bottom:3px;">
                            <span class="bot-label">Ascension Goal</span>
                            <span id="stat-ascend-meta" class="bot-target-meta" style="color:#c4b5fd;">0 / 440 HC</span>
                        </div>
                        <div class="bot-progress-track">
                            <div id="bot-ascend-fill" class="bot-progress-fill ascend"></div>
                        </div>
                    </div>
                    <div class="bot-stats-row">
                        <div class="bot-stat-box">
                            <div class="bot-label">Mode</div>
                            <div id="stat-mode" class="bot-stat-val">Optimizer</div>
                        </div>
                        <div class="bot-stat-box">
                            <div class="bot-label">State</div>
                            <div id="stat-state" class="bot-stat-val">Active</div>
                        </div>
                        <div class="bot-stat-box">
                            <div class="bot-label">Clicks/s</div>
                            <div id="stat-clicks-sec" class="bot-stat-val">0/s</div>
                        </div>
                        <div class="bot-stat-box">
                            <div class="bot-label">Bought</div>
                            <div id="stat-bought" class="bot-stat-val">0</div>
                        </div>
                    </div>
                    <div class="bot-buffs-row" id="stat-buffs">
                        <span class="bot-buff-none">No active buffs</span>
                    </div>
                    <div class="bot-toggles">
                        <button id="bot-toggle-click" class="bot-pill on" title="Zero-jitter 50 cps auto-clicker & smart shimmer popper">Click</button>
                        <button id="bot-toggle-buy" class="bot-pill on" title="Auto-buy optimal speedrun items & bulk buildings">Buy</button>
                        <button id="bot-rl-btn" class="bot-pill" title="Opt-in TensorFlow AI mode">AI</button>
                        <button id="bot-toggle-mini" class="bot-pill on" title="Auto-manage FtHoF Planner, Combos, Dragon, Garden, Stocks, Pantheon, Seasons">Mini</button>
                        <button id="bot-toggle-ascend" class="bot-pill on" title="Auto-Ascend with Lucky 7s timing, Heavenly Upgrades & Permanent Slots">Ascend</button>
                    </div>
                    <div id="bot-bootstrap-bar">
                        <div class="bot-card-top" style="margin-bottom:4px;">
                            <span class="bot-label" style="color:#c4b5fd;">AI Learning Progress</span>
                            <span id="bot-bootstrap-text" class="bot-target-meta" style="color:#c4b5fd;">0 / 2000</span>
                        </div>
                        <div class="bot-progress-track">
                            <div id="bot-bootstrap-fill" class="bot-progress-fill"></div>
                        </div>
                    </div>
                    <div class="bot-tabs">
                        <button id="bot-tab-logs" class="bot-tab active">Activity</button>
                        <button id="bot-tab-modules" class="bot-tab">Modules</button>
                    </div>
                    <div id="bot-logs"></div>
                    <div id="bot-modules">
                        <div class="bot-mod-grid">
                            <div class="bot-mod-item"><div class="bot-label">Grimoire</div><div id="mod-grimoire" class="bot-stat-val">—</div></div>
                            <div class="bot-mod-item"><div class="bot-label">FtHoF Queue</div><div id="mod-fthof" class="bot-stat-val">—</div></div>
                            <div class="bot-mod-item"><div class="bot-label">Dragon</div><div id="mod-dragon" class="bot-stat-val">—</div></div>
                            <div class="bot-mod-item"><div class="bot-label">Garden</div><div id="mod-garden" class="bot-stat-val">—</div></div>
                            <div class="bot-mod-item"><div class="bot-label">Garden Mode</div><div id="mod-garden-mode" class="bot-stat-val">—</div></div>
                            <div class="bot-mod-item"><div class="bot-label">Season &amp; Drops</div><div id="mod-season" class="bot-stat-val">—</div></div>
                            <div class="bot-mod-item"><div class="bot-label">Pantheon</div><div id="mod-pantheon" class="bot-stat-val">—</div></div>
                            <div class="bot-mod-item"><div class="bot-label">Stocks</div><div id="mod-stocks" class="bot-stat-val">—</div></div>
                            <div class="bot-mod-item"><div class="bot-label">Next Lump</div><div id="mod-lump" class="bot-stat-val">—</div></div>
                            <div class="bot-mod-item"><div class="bot-label">Best Combo</div><div id="mod-best-combo" class="bot-stat-val">—</div></div>
                            <div class="bot-mod-item" style="grid-column:span 2;"><div class="bot-label">Completion</div><div id="mod-completion" class="bot-stat-val">—</div></div>
                        </div>
                        <div class="bot-mod-actions tri">
                            <button id="bot-orbs-btn" class="bot-btn" title="Toggle Dragon Orbs natural Golden Cookie spawning">Orbs: ON</button>
                            <button id="bot-garden-btn" class="bot-btn" title="Cycle Garden Strategy: Auto / Breed / Combo / Whiskerbloom / Lumps">Gdn: Auto</button>
                            <button id="bot-endless-btn" class="bot-btn" title="Opt-in Endless Cycle (+1 HC rapid ascension farming)">Endless: OFF</button>
                        </div>
                        <div class="bot-mod-actions">
                            <button id="bot-complete-btn" class="bot-btn" title="Toggle 100% Completion automation (Stock guard, 500-stock sweep, Lump Garden, specialty achievements)">Complete: ON</button>
                            <button id="bot-gaseous-btn" class="bot-btn" title="Hold Auto-Ascend up to $31.54M for Gaseous assets shadow achievement">Gaseous: OFF</button>
                        </div>
                        <div class="bot-mod-actions">
                            <button id="bot-perf-btn" class="bot-btn" title="Toggle Cookie Clicker performance prefs (particles, fancy, filters, etc.)">Perf: OFF</button>
                            <button id="bot-reset-ai-btn" class="bot-btn">Reset &amp; Retrain AI</button>
                        </div>
                    </div>
                </div>`;

            document.body?.appendChild?.(div);
            Overlay.root = div;
            Overlay.logContainer = document.getElementById?.('bot-logs') || null;

            if (Settings.position && div.style) {
                div.style.left = `${Settings.position.left}px`;
                div.style.top = `${Settings.position.top}px`;
                div.style.right = 'auto';
                div.style.bottom = 'auto';
            }
            if (Settings.minimized) div.classList?.add?.('minimized');

            Overlay._bindEvents();
            Overlay.updateStatusUI();
            Overlay._applyTab(Settings.activeTab);
        },

        _bindEvents: () => {
            const stopBtn = document.getElementById?.('bot-stop-btn');
            if (stopBtn) {
                stopBtn.onclick = () => {
                    if (bot.running) bot.stop();
                    else bot.start();
                };
            }

            const minBtn = document.getElementById?.('bot-min-btn');
            if (minBtn) {
                minBtn.onclick = () => {
                    Settings.minimized = !Settings.minimized;
                    Settings.save();
                    Overlay.root?.classList?.toggle?.('minimized', Settings.minimized);
                    minBtn.innerText = Settings.minimized ? '+' : '_';
                };
                minBtn.innerText = Settings.minimized ? '+' : '_';
            }

            const rlBtn = document.getElementById?.('bot-rl-btn');
            if (rlBtn) rlBtn.onclick = () => RLEngine.toggle();

            const perfBtn = document.getElementById?.('bot-perf-btn');
            if (perfBtn) {
                perfBtn.onclick = () => {
                    Settings.perfMode = !Settings.perfMode;
                    Settings.applyPerfMode(Settings.perfMode);
                    Settings.save();
                    Overlay.updateStatusUI();
                    Overlay.log(`Perf Mode: ${Settings.perfMode ? 'ON (low-FPS visuals disabled)' : 'OFF (visuals restored)'}`, 'info');
                };
            }

            const orbsBtn = document.getElementById?.('bot-orbs-btn');
            if (orbsBtn) {
                orbsBtn.onclick = () => {
                    Settings.dragonOrbs = !Settings.dragonOrbs;
                    Settings.save();
                    Overlay.updateStatusUI();
                    Overlay.log(`Dragon Orbs: ${Settings.dragonOrbs ? 'ON' : 'OFF'}`, 'info');
                };
            }

            const gdnBtn = document.getElementById?.('bot-garden-btn');
            if (gdnBtn) {
                const modes = ['auto', 'breed', 'combo', 'whiskerbloom', 'lumps'];
                gdnBtn.onclick = () => {
                    const idx = modes.indexOf(Settings.gardenMode);
                    Settings.gardenMode = modes[(idx + 1) % modes.length];
                    Settings.save();
                    Overlay.updateStatusUI();
                    Overlay.log(`Garden Strategy: ${Settings.gardenMode}`, 'info');
                };
            }

            const endlessBtn = document.getElementById?.('bot-endless-btn');
            if (endlessBtn) {
                endlessBtn.onclick = () => {
                    Settings.endlessCycle = !Settings.endlessCycle;
                    Settings.save();
                    Overlay.updateStatusUI();
                    Overlay.log(`Endless Cycle Mode: ${Settings.endlessCycle ? 'ON (+1 HC farming)' : 'OFF'}`, Settings.endlessCycle ? 'combo' : 'info');
                };
            }

            const completeBtn = document.getElementById?.('bot-complete-btn');
            if (completeBtn) {
                completeBtn.onclick = () => {
                    Settings.completionMode = !Settings.completionMode;
                    Settings.save();
                    Overlay.updateStatusUI();
                    Overlay.log(`Completion Mode: ${Settings.completionMode ? 'ON' : 'OFF'}`, Settings.completionMode ? 'combo' : 'info');
                };
            }

            const gaseousBtn = document.getElementById?.('bot-gaseous-btn');
            if (gaseousBtn) {
                gaseousBtn.onclick = () => {
                    Settings.gaseousGoal = !Settings.gaseousGoal;
                    Settings.save();
                    Overlay.updateStatusUI();
                    Overlay.log(`Gaseous Assets Hold ($31.54M): ${Settings.gaseousGoal ? 'ON' : 'OFF'}`, Settings.gaseousGoal ? 'combo' : 'info');
                };
            }

            const bindToggle = (id, key, label) => {
                const el = document.getElementById?.(id);
                if (!el) return;
                el.onclick = () => {
                    Settings[key] = !Settings[key];
                    Settings.save();
                    Overlay.updateStatusUI();
                    Overlay.log(`${label}: ${Settings[key] ? 'ON' : 'OFF'}`, 'info');
                };
            };

            bindToggle('bot-toggle-click', 'autoClick', 'Auto-Click');
            bindToggle('bot-toggle-buy', 'autoBuy', 'Auto-Buy');
            bindToggle('bot-toggle-mini', 'minigames', 'Minigames');
            bindToggle('bot-toggle-ascend', 'autoAscend', 'Auto-Ascend');

            const tabLogs = document.getElementById?.('bot-tab-logs');
            const tabModules = document.getElementById?.('bot-tab-modules');
            if (tabLogs) tabLogs.onclick = () => Overlay._applyTab('logs');
            if (tabModules) tabModules.onclick = () => Overlay._applyTab('modules');

            const resetAiBtn = document.getElementById?.('bot-reset-ai-btn');
            if (resetAiBtn) resetAiBtn.onclick = () => RLEngine.resetModel();

            // Dragging support
            const header = document.getElementById?.('bot-header');
            if (header && header.addEventListener && typeof window !== 'undefined' && window.addEventListener) {
                let dragging = false, offsetX = 0, offsetY = 0;
                header.addEventListener('mousedown', (e) => {
                    if (e.target?.tagName === 'BUTTON') return;
                    const rect = Overlay.root?.getBoundingClientRect?.();
                    if (!rect) return;
                    dragging = true;
                    offsetX = e.clientX - rect.left;
                    offsetY = e.clientY - rect.top;
                });
                window.addEventListener('mousemove', (e) => {
                    if (!dragging || !Overlay.root?.style) return;
                    const maxX = Math.max(0, (window.innerWidth || 1280) - (Overlay.root.offsetWidth || 344));
                    const maxY = Math.max(0, (window.innerHeight || 720) - 48);
                    const left = Math.min(maxX, Math.max(0, e.clientX - offsetX));
                    const top = Math.min(maxY, Math.max(0, e.clientY - offsetY));
                    Overlay.root.style.left = `${left}px`;
                    Overlay.root.style.top = `${top}px`;
                    Overlay.root.style.right = 'auto';
                    Overlay.root.style.bottom = 'auto';
                    Settings.position = { left, top };
                });
                window.addEventListener('mouseup', () => {
                    if (dragging) {
                        dragging = false;
                        Settings.save();
                    }
                });
            }
        },

        _applyTab: (tab) => {
            Settings.activeTab = tab;
            Settings.save();
            const logsEl = document.getElementById?.('bot-logs');
            const modsEl = document.getElementById?.('bot-modules');
            const tabLogs = document.getElementById?.('bot-tab-logs');
            const tabMods = document.getElementById?.('bot-tab-modules');
            if (logsEl?.style) logsEl.style.display = tab === 'logs' ? 'flex' : 'none';
            if (modsEl?.style) modsEl.style.display = tab === 'modules' ? 'flex' : 'none';
            tabLogs?.classList?.toggle?.('active', tab === 'logs');
            tabMods?.classList?.toggle?.('active', tab === 'modules');
        },

        updateStatusUI: () => {
            const setText = (id, txt) => {
                const el = document.getElementById?.(id);
                if (el) el.innerText = txt;
            };
            const setClass = (id, cls, active) => {
                const el = document.getElementById?.(id);
                el?.classList?.toggle?.(cls, active);
            };

            setText('stat-state', bot.running ? 'Active' : 'STOPPED');
            setClass('bot-status-dot', 'paused', !bot.running);

            const stopBtn = document.getElementById?.('bot-stop-btn');
            if (stopBtn) {
                stopBtn.innerText = bot.running ? 'Pause' : 'Resume';
                stopBtn.classList?.toggle?.('danger', bot.running);
                stopBtn.classList?.toggle?.('primary', !bot.running);
            }

            const modeLabel = (RLEngine.enabled && RLEngine.model)
                ? 'AI + Opt'
                : (Bootstrap.active ? 'Opt (Train)' : 'Optimizer');
            setText('stat-mode', modeLabel);
            setText('stat-clicks-sec', `${bot.getClicksPerSec()}/s`);
            setText('stat-bought', String(Overlay.sessionBuys));

            setClass('bot-toggle-click', 'on', Settings.autoClick);
            setClass('bot-toggle-buy', 'on', Settings.autoBuy);
            setClass('bot-toggle-mini', 'on', Settings.minigames);
            setClass('bot-toggle-ascend', 'on', Settings.autoAscend);

            const rlBtn = document.getElementById?.('bot-rl-btn');
            if (rlBtn) {
                rlBtn.innerText = RLEngine.enabled ? 'AI ON' : 'AI';
                rlBtn.classList?.toggle?.('ai-on', RLEngine.enabled);
            }

            const perfBtn = document.getElementById?.('bot-perf-btn');
            if (perfBtn) {
                perfBtn.innerText = Settings.perfMode ? 'Perf: ON' : 'Perf: OFF';
                perfBtn.classList?.toggle?.('perf-on', Settings.perfMode);
            }

            const orbsBtn = document.getElementById?.('bot-orbs-btn');
            if (orbsBtn) {
                orbsBtn.innerText = Settings.dragonOrbs ? 'Orbs: ON' : 'Orbs: OFF';
                orbsBtn.classList?.toggle?.('perf-on', Settings.dragonOrbs);
            }

            const gdnBtn = document.getElementById?.('bot-garden-btn');
            if (gdnBtn) {
                const gdnLabels = { auto: 'Auto', breed: 'Breed', combo: 'Combo', whiskerbloom: 'Whisk', lumps: 'Lumps' };
                gdnBtn.innerText = `Gdn: ${gdnLabels[Settings.gardenMode] || 'Auto'}`;
            }

            const endlessBtn = document.getElementById?.('bot-endless-btn');
            if (endlessBtn) {
                endlessBtn.innerText = Settings.endlessCycle ? 'Endless: ON' : 'Endless: OFF';
                endlessBtn.classList?.toggle?.('perf-on', Settings.endlessCycle);
            }

            const completeBtn = document.getElementById?.('bot-complete-btn');
            if (completeBtn) {
                completeBtn.innerText = Settings.completionMode ? 'Complete: ON' : 'Complete: OFF';
                completeBtn.classList?.toggle?.('perf-on', Settings.completionMode);
            }

            const gaseousBtn = document.getElementById?.('bot-gaseous-btn');
            if (gaseousBtn) {
                gaseousBtn.innerText = Settings.gaseousGoal ? 'Gaseous: ON' : 'Gaseous: OFF';
                gaseousBtn.classList?.toggle?.('perf-on', Settings.gaseousGoal);
            }

            const bootBar = document.getElementById?.('bot-bootstrap-bar');
            if (bootBar?.style) {
                bootBar.style.display = Bootstrap.active ? 'block' : 'none';
                if (Bootstrap.active) {
                    setText('bot-bootstrap-text', `${Bootstrap.progress} / ${Bootstrap.targetRecords}`);
                    const fill = document.getElementById?.('bot-bootstrap-fill');
                    if (fill?.style) fill.style.width = `${Math.min(100, (Bootstrap.progress / Bootstrap.targetRecords) * 100)}%`;
                }
            }
        },

        log: (msg, kind = 'info') => {
            if (!Overlay.logContainer) return;
            const entry = document.createElement('div');
            if (entry.className !== undefined) entry.className = `bot-log-entry ${kind}`;
            entry.innerText = `[${new Date().toLocaleTimeString().split(' ')[0]}] ${msg}`;
            Overlay.logContainer.prepend(entry);
            while (Overlay.logContainer.children.length > 50) {
                Overlay.logContainer.lastChild?.remove?.();
            }
        },

        update: (target) => {
            Overlay.lastTarget = target;
            const targetEl = document.getElementById?.('stat-target');
            const metaEl = document.getElementById?.('stat-target-meta');
            const fillEl = document.getElementById?.('bot-progress-fill');

            if (target) {
                const etaStr = Format.eta(target.tta);
                const reserve = target.reserveRequired || 0;
                const effectiveNeeded = target.price + reserve;
                if (targetEl) targetEl.innerText = `${target.name} (${etaStr})`;
                if (metaEl) {
                    metaEl.innerText = reserve > 0
                        ? `${Format.cookies(target.price)} (+${Format.cookies(reserve)} res)`
                        : `${Format.cookies(target.price)} · ${etaStr}`;
                }
                if (fillEl?.style) {
                    const pct = effectiveNeeded > 0 ? Math.min(100, (GameBridge.getCookies() / effectiveNeeded) * 100) : 100;
                    fillEl.style.width = `${pct.toFixed(1)}%`;
                }
            } else {
                if (targetEl) targetEl.innerText = GameBridge.getAscensionMode()
                    ? 'Ascending...'
                    : (Game.buyMode === -1 ? 'Paused (Sell Mode)' : (Settings.autoBuy ? 'None' : 'Auto-Buy Off'));
                if (metaEl) metaEl.innerText = '—';
                if (fillEl?.style) fillEl.style.width = '0%';
            }

            // Ascension progress bar
            const asc = AscensionManager.getProgress();
            const stockHold = AscensionManager.getStockAscensionHold();
            const ascMeta = document.getElementById?.('stat-ascend-meta');
            const ascFill = document.getElementById?.('bot-ascend-fill');
            if (ascMeta) {
                ascMeta.innerText = (stockHold && asc.pendingHC >= asc.targetHC)
                    ? `Hold ${stockHold.label}: $${Format.cookies(stockHold.profit)} / $${Format.cookies(stockHold.targetProfit)}`
                    : `Ascend: ${Format.cookies(asc.pendingHC)} / ${Format.cookies(asc.targetHC)} HC`;
            }
            if (ascFill?.style) ascFill.style.width = `${asc.pct.toFixed(1)}%`;

            // Combo / Phase badge (shows live multiplier during bursts!)
            const phaseEl = document.getElementById?.('bot-phase-badge');
            const liveMult = ComboManager.getCurrentMultiplier();
            if (phaseEl) {
                const combo = ComboManager.getComboState();
                let phaseText = 'Early Run';
                let isMega = false;
                if (GameBridge.getAscensionMode()) {
                    phaseText = 'Ascending';
                } else if (combo.isMegaCombo) {
                    phaseText = liveMult >= 100 ? `MEGA ×${Format.cookies(liveMult)}` : 'MEGA COMBO';
                    isMega = true;
                } else if (combo.hasProductionCombo) {
                    phaseText = liveMult >= 100 ? `COMBO ×${Format.cookies(liveMult)}` : 'COMBO';
                    isMega = true;
                } else if (Intelligence.canQuadCastNow()) {
                    phaseText = '4x Ready';
                } else if (Intelligence.canDualCastNow()) {
                    phaseText = '2x Ready';
                } else if (FtHoFPlanner.isQueueReady()) {
                    phaseText = 'FtHoF Ready';
                } else if (GameBridge.getPrestige() >= 1e7) {
                    phaseText = 'Endgame';
                } else if (GameBridge.getPrestige() >= 440) {
                    phaseText = 'Mid Run';
                }
                phaseEl.innerText = phaseText;
                phaseEl.classList?.toggle?.('mega', isMega);
            }

            // Buff pills
            const buffsEl = document.getElementById?.('stat-buffs');
            if (buffsEl && typeof document !== 'undefined') {
                const activeBuffs = Object.values(GameBridge.getBuffs()).filter(Boolean);
                if (activeBuffs.length === 0) {
                    buffsEl.innerHTML = '<span class="bot-buff-none">No active buffs</span>';
                } else {
                    buffsEl.innerHTML = activeBuffs
                        .slice(0, 4)
                        .map(b => `<span class="bot-buff-pill">${b.name || b.type?.name || 'Buff'}</span>`)
                        .join('');
                }
            }

            // Modules tab summary
            const grimoire = GameBridge.getGrimoire();
            const garden = GameBridge.getGarden();
            const market = GameBridge.getStocks();
            const setMod = (id, val) => { const el = document.getElementById?.(id); if (el) el.innerText = val; };

            if (grimoire) {
                const tag = Intelligence.canQuadCastNow() ? ' · 4x' : (Intelligence.canDualCastNow() ? ' · 2x' : '');
                setMod('mod-grimoire', `${Math.floor(grimoire.magic || 0)}/${grimoire.magicM || 0}${tag}`);
            } else {
                setMod('mod-grimoire', 'Locked');
            }

            setMod('mod-fthof', FtHoFPlanner.getQueueStrip(4));
            setMod('mod-dragon', DragonManager.getActiveAuraNames());

            if (garden?.plot) {
                let planted = 0;
                for (const row of garden.plot) for (const tile of row) if (tile?.[0] > 0) planted++;
                const soilName = garden.soilsById?.[garden.soil]?.name || '';
                const seedCount = (garden.plantsN > 0) ? `${garden.plantsUnlockedN || 0}/${garden.plantsN}` : `${planted}`;
                setMod('mod-garden', soilName ? `${seedCount} · ${soilName}` : `${seedCount} planted`);
                setMod('mod-garden-mode', garden.freeze ? 'Frozen' : GardenManager.currentMode);
            } else {
                setMod('mod-garden', 'Locked');
                setMod('mod-garden-mode', 'Locked');
            }

            const seasonName = GameBridge.getSeason() || 'Default';
            const drops = SeasonManager.getDropStatus();
            setMod('mod-season', drops.totalDrops > 0 ? `${seasonName} (${drops.totalOwned}/${drops.totalDrops})` : seasonName);

            setMod('mod-pantheon', PantheonManager.getSummary());

            if (market) {
                const profitStr = Number.isFinite(market.profit) && market.profit > 0
                    ? ` · $${Format.cookies(market.profit)}`
                    : ` · ${market.brokers || 0}B`;
                setMod('mod-stocks', `Lv.${market.officeLevel || 0}${profitStr}`);
            } else {
                setMod('mod-stocks', 'Locked');
            }

            const lumpState = GameBridge.getLumpState();
            if (lumpState) {
                setMod('mod-lump', lumpState.isRipe ? `Ripe! (${lumpState.typeName.slice(0, 5)})` : Format.eta(lumpState.msToRipe / 1000));
            } else {
                setMod('mod-lump', `${GameBridge.getLumps()} stored`);
            }
            setMod('mod-best-combo', `×${Format.cookies(ComboManager.bestMultiplier)}`);

            const comp = AchievementBooster.getCompletionSummary();
            if (comp.normalTotal > 0) {
                setMod('mod-completion', `${comp.normalOwned}/${comp.normalTotal} Normal (${comp.shadowOwned} Shad) · ${comp.focus}`);
            } else {
                setMod('mod-completion', comp.focus);
            }

            Overlay.updateStatusUI();
        }
    };

    // --- 10. Bot Controller (Zero-Jitter Click Loop + Separate Shimmer Loop + Logic Loop) ---
    const bot = {
        running: false,
        isTicking: false,
        clickId: null,
        clickIntervalMs: 10,
        shimmerId: null,
        logicId: null,
        checkReadyId: null,
        deferredPurchases: new Map(),
        _lastCookieClicksSample: null,
        _lastCookieClicksTime: 0,
        _clicksPerSec: 0,
        _clickTimestamps: [],

        _exposeModules: () => {
            globalThis.botModules = {
                createSeededRandom, FtHoFPlanner,
                RLEngine, Optimizer, Settings, GameBridge,
                AscensionManager, Intelligence, GodzamokManager, ComboManager,
                DragonManager, GardenManager, StockManager, PantheonManager,
                LumpManager, SeasonManager, GrandmaManager, WrinklerManager,
                AchievementBooster, Learning, Overlay, bot
            };
        },

        _recordClick: () => {
            const now = Date.now();
            bot._clickTimestamps.push(now);
            const cutoff = now - 1000;
            while (bot._clickTimestamps.length > 0 && bot._clickTimestamps[0] < cutoff) {
                bot._clickTimestamps.shift();
            }
        },

        _updateClicksPerSec: () => {
            const now = Date.now();
            if (typeof Game !== 'undefined' && Number.isFinite(Game.cookieClicks)) {
                if (bot._lastCookieClicksSample !== null && now > bot._lastCookieClicksTime) {
                    const dtSec = (now - bot._lastCookieClicksTime) / 1000;
                    const delta = Math.max(0, Game.cookieClicks - bot._lastCookieClicksSample);
                    if (dtSec >= 0.25) {
                        bot._clicksPerSec = Math.round(delta / dtSec);
                        bot._lastCookieClicksSample = Game.cookieClicks;
                        bot._lastCookieClicksTime = now;
                    }
                } else {
                    bot._lastCookieClicksSample = Game.cookieClicks;
                    bot._lastCookieClicksTime = now;
                }
            } else {
                const cutoff = now - 1000;
                while (bot._clickTimestamps.length > 0 && bot._clickTimestamps[0] < cutoff) {
                    bot._clickTimestamps.shift();
                }
                bot._clicksPerSec = bot._clickTimestamps.length;
            }
        },

        getClicksPerSec: () => {
            bot._updateClicksPerSec();
            return bot._clicksPerSec;
        },

        _clickPollStep: () => {
            if (!bot.running || !Settings.autoClick || !GameBridge.isReady() || GameBridge.getAscensionMode()) return;
            if (AscensionManager.pauseClickForLucky7s) return;
            try {
                // Zero-jitter 50 cps guard: Cookie Clicker enforces 20ms min interval (Game.lastClick)
                if (Date.now() - (Game.lastClick || 0) >= 20) {
                    GameBridge.clickBigCookie();
                }
            } catch (err) {
                console.error('Click error', err);
            }
        },

        _shimmerPollStep: () => {
            if (!bot.running || !Settings.autoClick || !GameBridge.isReady() || GameBridge.getAscensionMode()) return;
            try {
                Intelligence.pruneShimmerTracking();
                const shimmers = GameBridge.getShimmers();
                const fps = Number.isFinite(Game.fps) && Game.fps > 0 ? Game.fps : 30;
                const cfBuff = GameBridge.getBuffs()?.['Click frenzy'];
                const hasDragonflightRisk = !!(cfBuff && (cfBuff.time || 0) > 5 * fps && typeof Game.auraMult === 'function' && Game.auraMult('Dragonflight') > 0);
                for (const s of shimmers) {
                    if (!s) continue;
                    if (Intelligence.isHeldOrJunkFtHoFShimmer(s)) continue;
                    if (AchievementBooster.shouldHoldForFourLeafCookie(s, shimmers)) continue;
                    if (AchievementBooster.shouldHoldForFadingLuck(s, shimmers)) continue;
                    // Protect active Click Frenzy (>5s left) from Dragonflight's 80% CF-kill roll on natural GCs (still pop reindeer & storm drops!)
                    if (hasDragonflightRisk && s.type === 'golden' && !s.noCount && (!Number.isFinite(s.life) || s.life > 2 * fps)) {
                        continue;
                    }
                    GameBridge.clickShimmer(s);
                }
                GameBridge.clickTicker();
            } catch (err) {
                console.error('Shimmer click error', err);
            }
        },

        _syncClickTimerRate: () => {
            if (!bot.running) return;
            const combo = ComboManager.getComboState();
            const isBurst = combo.hasClickFrenzy || combo.hasDragonflight || combo.hasDevastation || combo.hasElderFrenzy;
            const desiredMs = isBurst ? 5 : 10;
            if (bot.clickId !== null && bot.clickIntervalMs === desiredMs) return;
            if (bot.clickId !== null) clearInterval(bot.clickId);
            bot.clickIntervalMs = desiredMs;
            bot.clickId = setInterval(bot._clickPollStep, desiredMs);
        },

        start: () => {
            if (bot.running) return;
            Settings.init();
            Overlay.init();
            Learning.init();
            if (Settings.perfMode) Settings.applyPerfMode(true);
            bot._exposeModules();
            if (!RLEngine.model && RLEngine.status === 'loading') {
                RLEngine.init();
            }
            bot.running = true;
            Overlay.updateStatusUI();

            // Zero-jitter fast click poller (10ms normal, 5ms during active click bursts) gated by >= 20ms Game.lastClick
            bot.clickIntervalMs = 10;
            bot.clickId = setInterval(bot._clickPollStep, 10);

            // Separate lightweight 100ms shimmer & fortune ticker scanner
            bot.shimmerId = setInterval(bot._shimmerPollStep, 100);

            bot.logicId = setInterval(() => {
                if (!bot.running || bot.isTicking) return;
                if (RLEngine.enabled && RLEngine.model && !Bootstrap.active) {
                    bot.isTicking = true;
                    Promise.resolve(bot.tickAsync())
                        .catch(err => console.error('Logic error', err))
                        .finally(() => { bot.isTicking = false; });
                } else {
                    bot.isTicking = true;
                    try {
                        bot.tick();
                    } catch (err) {
                        console.error('Logic error', err);
                    } finally {
                        bot.isTicking = false;
                    }
                }
            }, 1000);
        },

        _runManagers: () => {
            bot._updateClicksPerSec();
            AscensionManager.tick();
            if (GameBridge.getAscensionMode()) {
                bot.deferredPurchases.clear();
                GodzamokManager.soldBuildings = [];
                GodzamokManager.isActive = false;
                GodzamokManager.waveCount = 0;
                Intelligence.resetState();
                ComboManager.managedGoldenSwitch = false;
                GrandmaManager.didCovenantOnce = false;
                PantheonManager.swappedToMokalsiumForCombo = false;
                GardenManager.managedFreeze = false;
                AscensionManager.pauseClickForLucky7s = false;
                AscensionManager._luckyWaitStart = 0;
                AchievementBooster.reset();
                DragonManager._petQuarter = -1;
                DragonManager._petAttemptsThisQuarter = 0;
                GardenManager.currentMode = 'Idle';
                Overlay.update(null);
                return false;
            }
            bot._syncClickTimerRate();
            if (Settings.minigames) {
                AchievementBooster.tick();
                Intelligence.tick();
                GodzamokManager.tick();
                ComboManager.tick();
                DragonManager.tick();
                GardenManager.tick();
                StockManager.tick();
                PantheonManager.tick();
                LumpManager.tick();
                WrinklerManager.tick();
                SeasonManager.tick();
                GrandmaManager.tick();
            }
            if (Game.buyMode === -1 || !Settings.autoBuy) {
                Overlay.update(null);
                return false;
            }
            return true;
        },

        _executePurchaseStep: (target, now) => {
            const reserve = target.reserveRequired || 0;
            const needed = target.price + reserve;
            if (GameBridge.getCookies() < needed && Settings.minigames) {
                // Smart Wrinkler Cash-Out: pop ONLY minimum non-shiny wrinklers needed so purchase executes on the SAME tick!
                WrinklerManager.tick(target);
            }
            if (GameBridge.getCookies() < needed) {
                DataCollector.collect('wait', null);
                return 'unaffordable';
            }

            let bought = false;
            let boughtCount = 1;
            try {
                if (target.type === 'building') {
                    const preCps = GameBridge.getCpsRaw();
                    const building = GameBridge.getObjects()[target.id];
                    const expectedRaw = target.expectedRaw > 0 ? target.expectedRaw : (building?.storedCps || 0);

                    // Bulk-buy acceleration (100x or 10x) when affordable above reserve and won't starve a high-priority upgrade
                    let chunk = 1;
                    if (building && typeof building.getSumPrice === 'function') {
                        const bank = GameBridge.getCookies();
                        const nextPriorityUpgPrice = Optimizer.getNextHighPriorityUpgradePrice();
                        for (const candidateChunk of [100, 10]) {
                            const sumPrice = building.getSumPrice(candidateChunk);
                            if (Number.isFinite(sumPrice) && bank >= sumPrice + reserve) {
                                const wouldStarvePriority = Number.isFinite(nextPriorityUpgPrice)
                                    && bank >= nextPriorityUpgPrice
                                    && (bank - sumPrice) < nextPriorityUpgPrice;
                                if (!wouldStarvePriority) {
                                    chunk = candidateChunk;
                                    break;
                                }
                            }
                        }
                    }

                    const beforeAmt = building?.amount || 0;
                    bought = GameBridge.buyBuilding(target.id, chunk);
                    if (bought) {
                        boughtCount = Math.max(1, (building?.amount || 0) - beforeAmt);
                        if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
                        Learning.reportOutcome('building', target.id, expectedRaw * boughtCount, GameBridge.getCpsRaw() - preCps);
                        DataCollector.collect('building', target.id);
                    }
                } else {
                    const preCps = GameBridge.getCpsRaw();
                    bought = GameBridge.buyUpgrade(target.id);
                    if (bought) {
                        if (typeof Game.CalculateGains === 'function') Game.CalculateGains();
                        if (target.expectedRaw > 0) {
                            Learning.reportOutcome('upgrade', target.id, target.expectedRaw, GameBridge.getCpsRaw() - preCps);
                        }
                        DataCollector.collect('upgrade', target.id);
                    }
                }
            } catch (err) {
                console.error(`Failed to buy ${target.name}`, err);
            }

            if (bought) {
                Overlay.sessionBuys += boughtCount;
                return 'bought';
            }

            bot.deferredPurchases.set(`${target.type}:${target.id}`, now + 5000);
            Overlay.log(`Deferred ${target.name} (trying other items)`, 'warn');
            return 'failed';
        },

        tick: () => {
            if (!GameBridge.isReady()) return;
            if (!bot._runManagers()) return;

            const now = Date.now();
            for (const [key, until] of bot.deferredPurchases) {
                if (now >= until) bot.deferredPurchases.delete(key);
            }
            const isDeferred = (type, id) => bot.deferredPurchases.has(`${type}:${id}`);

            let purchaseCount = 0;
            let lastTarget = null;
            let firstBoughtName = null;

            while (purchaseCount < 50) {
                const target = Optimizer.recommendNextPurchase(isDeferred);
                lastTarget = target;
                if (!target) break;

                const result = bot._executePurchaseStep(target, now);
                if (result === 'bought') {
                    if (!firstBoughtName) firstBoughtName = target.name;
                    if (target.type === 'upgrade') {
                        Overlay.log(`Bought ${target.name}`, 'upgrade');
                    }
                    purchaseCount++;
                } else {
                    break;
                }
            }

            if (purchaseCount > 0 && firstBoughtName) {
                if (purchaseCount > 1) {
                    Overlay.log(`Bought ${firstBoughtName} (+${purchaseCount - 1} more)`, 'buy');
                } else {
                    Overlay.log(`Bought ${firstBoughtName}`, 'buy');
                }
            }

            Overlay.update(lastTarget);
        },

        tickAsync: async () => {
            if (!GameBridge.isReady()) return;
            if (!bot._runManagers()) return;

            const now = Date.now();
            for (const [key, until] of bot.deferredPurchases) {
                if (now >= until) bot.deferredPurchases.delete(key);
            }
            const isDeferred = (type, id) => bot.deferredPurchases.has(`${type}:${id}`);

            let purchaseCount = 0;
            let lastTarget = null;
            let firstBoughtName = null;

            while (purchaseCount < 50) {
                let target = null;
                if (Bootstrap.active || !RLEngine.enabled || !RLEngine.model) {
                    target = Optimizer.recommendNextPurchase(isDeferred);
                } else {
                    target = await RLEngine.predict(isDeferred);
                    if (!target) target = Optimizer.recommendNextPurchase(isDeferred);
                }

                lastTarget = target;
                if (!target) break;

                const result = bot._executePurchaseStep(target, now);
                if (result === 'bought') {
                    if (!firstBoughtName) firstBoughtName = target.name;
                    if (target.type === 'upgrade') {
                        Overlay.log(`Bought ${target.name}`, 'upgrade');
                    }
                    purchaseCount++;
                } else {
                    break;
                }
            }

            if (purchaseCount > 0 && firstBoughtName) {
                if (purchaseCount > 1) {
                    Overlay.log(`Bought ${firstBoughtName} (+${purchaseCount - 1} more)`, 'buy');
                } else {
                    Overlay.log(`Bought ${firstBoughtName}`, 'buy');
                }
            }

            Overlay.update(lastTarget);
        },

        stop: () => {
            bot.running = false;
            bot.isTicking = false;
            clearInterval(bot.clickId);
            clearInterval(bot.shimmerId);
            clearInterval(bot.logicId);
            clearInterval(bot.checkReadyId);
            bot.clickId = null;
            bot.shimmerId = null;
            bot.logicId = null;
            bot.checkReadyId = null;
            bot._clicksPerSec = 0;
            bot._clickTimestamps = [];
            bot._lastCookieClicksSample = null;
            bot._lastCookieClicksTime = 0;
            AscensionManager.cancelReincarnation();
            Overlay.updateStatusUI();
        }
    };

    bot.checkReadyId = setInterval(() => {
        if (typeof Game !== 'undefined' && Game.ready) {
            clearInterval(bot.checkReadyId);
            bot.checkReadyId = null;
            bot.start();
        }
    }, 1000);
})();
