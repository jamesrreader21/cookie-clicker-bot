import { GameBridge } from '../core/bridge.js';
import { Overlay } from '../ui/overlay.js';

/**
 * LumpManager.js
 * Automatically spends Sugar Lumps on the most beneficial upgrades.
 */
export const LumpManager = {
    tick: () => {
        if (!GameBridge.isReady()) return;

        const lumps = GameBridge.getLumps();
        if (lumps <= 0) return;

        // 1. Unlock Minigames (Critical Priority)
        // Leveling these buildings to 1 unlocks their respective minigames.
        const minigameBuildings = ['Wizard tower', 'Temple', 'Farm', 'Bank'];

        for (let name of minigameBuildings) {
            const obj = Game.Objects[name];
            if (obj && obj.level === 0) {
                Overlay.log(`Lumps: Unlocking minigame for ${name}`);
                GameBridge.levelUp(obj.id);
                return; // Spend one at a time per tick
            }
        }

        // 2. Strategic Saving
        // The "Sugar Baking" heavenly upgrade gives +1% CpS per lump in bank (up to 100).
        // We save 100 lumps before spending on further level-ups.
        if (lumps < 100) return;

        // 3. Garden Expansion
        // Leveling the Farm increases the Garden size. Level 10 is the max size (6x6).
        const farm = Game.Objects['Farm'];
        if (farm && farm.level < 10) {
            Overlay.log(`Lumps: Expanding Garden (Farm Level ${farm.level} -> ${farm.level + 1})`);
            GameBridge.levelUp(farm.id);
            return;
        }

        // 4. Stock Market Storage
        // Leveling the Bank increases the storage capacity of the Stock Market.
        const bank = Game.Objects['Bank'];
        if (bank && bank.level < 10) {
            Overlay.log(`Lumps: Increasing Bank storage (Level ${bank.level})`);
            GameBridge.levelUp(bank.id);
            return;
        }
    }
};
