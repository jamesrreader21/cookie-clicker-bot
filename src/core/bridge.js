/**
 * GameBridge.js
 * A wrapper around the global 'Game' object to ensure typesafety and safe access.
 */
export const GameBridge = {
    /**
     * Checks if the Game object is ready.
     */
    isReady: () => {
        return typeof Game !== 'undefined' && Game.ready;
    },

    /**
     * Gets the current Cookies Per Second (raw, without Frenzy modifiers mostly, 
     * but we want the effective one for calculations usually).
     */
    getCps: () => {
        return Game.cookiesPs;
    },

    /**
     * Gets the current number of cookies in bank.
     */
    getCookies: () => {
        return Game.cookies;
    },

    /**
     * Gets all buildings (Objects).
     */
    getObjects: () => {
        return Game.ObjectsById;
    },

    /**
     * Gets all upgrades.
     */
    getUpgrades: () => {
        return Game.UpgradesInStore;
    },

    /**
     * Buy a building by ID.
     */
    buyBuilding: (id) => {
        const obj = Game.ObjectsById[id];
        if (obj) obj.buy(1);
    },

    /**
     * Buy an upgrade by ID.
     */
    buyUpgrade: (id) => {
        const upg = Game.UpgradesById[id];
        if (upg) upg.buy();
    },

    /**
     * Click the big cookie.
     */
    clickBigCookie: () => {
        if (Game.ClickCookie) Game.ClickCookie();
    },

    /**
     * Shimmers (Golden Cookies, Reindeer).
     */
    getShimmers: () => {
        return Game.shimmers;
    },

    clickShimmer: (shimmer) => {
        if (shimmer && shimmer.pop) shimmer.pop();
    },

    // --- V2 Features ---

    getAscensionMode: () => Game.AscendTimer > 0 || Game.OnAscend,
    getPrestige: () => Game.prestige,
    getHeavenlyChips: () => Game.heavenlyChips,

    ascend: () => {
        if (!Game.OnAscend && Game.AscendTimer === 0) {
            Game.Ascend(1); // Trigger Ascend Screen
        }
    },

    reincarnate: () => {
        if (Game.OnAscend) {
            Game.Reincarnate(1); // Click "Reincarnate" button
        }
    },

    hasUpgrade: (id) => Game.Has(id), // ID can be name or ID int

    // Minigames
    getGrimoire: () => {
        // Wizard tower is object 7
        const wizard = Game.Objects['Wizard tower'];
        if (wizard && wizard.minigameLoaded) return wizard.minigame;
        return null;
    },

    castSpell: (spellName) => {
        const grimoire = GameBridge.getGrimoire();
        if (!grimoire) return;
        const spell = grimoire.spells[spellName.toLowerCase()];
        if (spell && grimoire.magic >= spell.costMin) {
            grimoire.castSpell(spell, {});
        }
    },

    getBuffs: () => {
        return Game.buffs; // Object of active buffs
    },

    // --- V3 Features ---

    // Godzamok
    sellBuilding: (id, amount) => {
        const obj = Game.ObjectsById[id];
        if (obj) obj.sell(amount);
    },

    // Dragon
    getDragonLevel: () => Game.dragonLevel,
    canUpgradeDragon: () => {
        // Game.UpgradeDragon() checks internal requirements, but we can verify resource match?
        // Simpler to just try it if safe, but let's check level.
        return Game.dragonLevel < 25; // Max level verification
    },
    upgradeDragon: () => {
        Game.UpgradeDragon();
    },
    setDragonAura: (slot, auraId) => {
        // Slot 0 = First Aura, Slot 1 = Second Aura
        if (slot === 0) Game.dragonAura = auraId;
        if (slot === 1) Game.dragonAura2 = auraId;
        // Trigger update
        Game.recalculateGains = 1;
    },

    // --- V5 Omniscience Features ---

    // Learning: Raw Cps (Unwithered)
    getCpsRaw: () => Game.cookiesPsRaw,

    // Seasons / Santa
    getSeason: () => Game.season,
    setSeason: (season) => {
        if (Game.Upgrades[season] && Game.Upgrades[season].buy) Game.Upgrades[season].buy();
    },
    getSantaLevel: () => Game.santaLevel,
    upgradeSanta: () => Game.UpgradeSanta(),

    // Wrinklers
    getWrinklers: () => Game.wrinklers,
    popWrinkler: (id) => {
        // Use click() to trigger all game effects (drops, etc.)
        if (Game.wrinklers[id] && Game.wrinklers[id].close >= 1) {
            Game.wrinklers[id].click();
        }
    },

    // Garden
    getGarden: () => {
        if (Game.Objects['Farm'].minigameLoaded) return Game.Objects['Farm'].minigame;
        return null;
    },
    harvestPlant: (y, x) => {
        const garden = GameBridge.getGarden();
        if (garden) garden.harvest(x, y);
    },

    plantSeed: (seedId, y, x) => {
        const garden = GameBridge.getGarden();
        if (garden) garden.useTool(seedId, x, y);
    },

    // Sugar Lumps
    getLumps: () => Game.lumps,
    levelUp: (id) => {
        const obj = Game.ObjectsById[id];
        if (obj && obj.levelUp) obj.levelUp();
    },

    // Stocks (Bank)
    getStocks: () => {
        const bank = Game.Objects['Bank'];
        if (bank && bank.minigameLoaded) return bank.minigame;
        return null;
    },

    // Pantheon (Temple)
    getPantheon: () => {
        const temple = Game.Objects['Temple'];
        if (temple && temple.minigameLoaded) return temple.minigame;
        return null;
    },

    // Ticker / Fortunes
    clickTicker: () => {
        if (Game.TickerEffect && Game.TickerEffect.type === 'fortune') {
            Game.tickerL.click();
        }
    },

    // Special Toggles
    setGoldenSwitch: (state) => {
        const upg = Game.Upgrades['Golden switch'];
        if (upg && upg.bought && !!Game.Has('Golden switch') !== state) {
            upg.click();
        }
    },

    setShimmeringVeil: (state) => {
        const upg = Game.Upgrades['Shimmering veil [off]'] || Game.Upgrades['Shimmering veil [on]'];
        if (upg && upg.bought && !!Game.Has('Shimmering veil') !== state) {
            upg.click();
        }
    },

    refillMagic: () => {
        const grimoire = GameBridge.getGrimoire();
        if (grimoire && GameBridge.getLumps() > 0 && grimoire.lumpT < Date.now()) {
            grimoire.lumpRefill.click();
            return true;
        }
        return false;
    }
};
