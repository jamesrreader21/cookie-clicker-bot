/**
 * Godzamok.js
 * Handles the Pantheon "Godzamok" strategy: Selling buildings during Click Frenzies.
 */
import { GameBridge } from '../core/bridge.js';
import { Overlay } from '../ui/overlay.js';

export const GodzamokManager = {
    // Configuration
    hasGodzamok: true, // simplified assumption, in real V3 we'd check Pantheon slots
    isActive: false,

    // Buildings to sacrifice (Low CPS contribution, high quantity)
    // We SKIP Wizard Tower to preserve Mana.
    sacrificeTargetNames: ['Farm', 'Mine', 'Factory', 'Bank', 'Temple', 'Shipment', 'Alchemy lab'],

    tick: () => {
        if (!GameBridge.isReady()) return;

        const buffs = GameBridge.getBuffs();
        let hasClickFrenzy = false;
        let hasDragonflight = false;

        for (let i in buffs) {
            if (buffs[i].name === 'Click frenzy') hasClickFrenzy = true;
            if (buffs[i].name === 'Dragonflight') hasDragonflight = true;
        }

        const shouldSell = hasClickFrenzy || hasDragonflight;

        if (shouldSell && !GodzamokManager.isActive) {
            GodzamokManager.executeSell();
        } else if (!shouldSell && GodzamokManager.isActive) {
            // Reset state, recovery is handled by Optimizer naturally (it will see cheap buildings and buy them)
            GodzamokManager.isActive = false;
            console.log("[Godzamok] Combo ended. Switching to Recovery Mode (Optimizer will rebuild).");
        }
    },

    executeSell: () => {
        console.log("[Godzamok] ACTIVATING! Selling buildings for massive Click Power!");
        Overlay.log("Godzamok: Selling buildings for Click Power!");

        const objects = GameBridge.getObjects();
        const cps = GameBridge.getCps();

        // STRATEGY: Optimal Sacrifice
        // We calculate if the building is actually worth keeping vs selling.
        // If it contributes < 1% of total CpS, it's a prime sacrifice.

        for (let id in objects) {
            const obj = objects[id];
            const contribution = (obj.storedTotalCps * Game.globalCpsMult) / cps;

            if (GodzamokManager.sacrificeTargetNames.includes(obj.name) || contribution < 0.01) {
                // Safety Floor: Keep 10 buildings (to maintain synergies/upgrades)
                const keep = 10;
                const toSell = obj.amount - keep;

                if (toSell > 0 && obj.name !== 'Wizard tower') { // NEVER sell towers (mana)
                    GameBridge.sellBuilding(obj.id, toSell);
                }
            }
        }

        GodzamokManager.isActive = true;
    }
};
