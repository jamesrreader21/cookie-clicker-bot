/**
 * Wrinklers.js
 * Manages Wrinklers (Grandmapocalypse).
 */
import { GameBridge } from '../core/bridge.js';
import { Overlay } from '../ui/overlay.js';

export const WrinklerManager = {
    tick: () => {
        if (!GameBridge.isReady()) return;

        const wrinklers = GameBridge.getWrinklers();
        const currentSeason = GameBridge.getSeason();
        const buffs = GameBridge.getBuffs();

        // Enhanced Wrinkler Strategy
        // 1. Always pop during ascension
        if (GameBridge.getAscensionMode()) {
            wrinklers.forEach((w, id) => {
                if (w.close >= 1) GameBridge.popWrinkler(id);
            });
            return;
        }

        // 2. Seasonal strategies
        if (currentSeason === 'halloween' && wrinklers.length >= 6) {
            // Halloween: More aggressive popping for seasonal drops
            let poppedCount = 0;
            for (let i = 0; i < wrinklers.length; i++) {
                if (poppedCount >= 2) break; // Pop max 2 per tick
                const w = wrinklers[i];
                if (w && w.close >= 1 && !w.shiny) {
                    GameBridge.popWrinkler(i);
                    poppedCount++;
                }
            }
            if (poppedCount > 0) {
                Overlay.log(`Wrinklers: Popped ${poppedCount} for Halloween drops`);
            }
        }

        // 3. Combo optimization
        let hasFrenzy = false;
        let hasClickFrenzy = false;
        for (let i in buffs) {
            if (buffs[i].name === 'Frenzy') hasFrenzy = true;
            if (buffs[i].name === 'Click frenzy') hasClickFrenzy = true;
        }

        // During combos, pop a few wrinklers for immediate cookie boost
        if ((hasFrenzy || hasClickFrenzy) && wrinklers.length >= 8) {
            let poppedCount = 0;
            for (let i = 0; i < wrinklers.length; i++) {
                if (poppedCount >= 1) break; // Pop just 1 during combos
                const w = wrinklers[i];
                if (w && w.close >= 1 && !w.shiny) {
                    GameBridge.popWrinkler(i);
                    poppedCount++;
                    Overlay.log("Wrinklers: Popped 1 for combo boost");
                }
            }
        }

        // 4. Strategic popping based on game phase
        const prestigeLevel = GameBridge.getPrestige();
        const cookies = GameBridge.getCookies();

        // Early game: Keep wrinklers for passive gain
        // Mid game: Pop some for active progression
        // Late game: More aggressive popping
        if (prestigeLevel > 5000 && wrinklers.length >= 10 && cookies > GameBridge.getCps() * 3600) {
            // Late game: Pop 1-2 wrinklers when we have plenty of cookies
            let poppedCount = 0;
            for (let i = 0; i < wrinklers.length; i++) {
                if (poppedCount >= 2) break;
                const w = wrinklers[i];
                if (w && w.close >= 1 && !w.shiny) {
                    GameBridge.popWrinkler(i);
                    poppedCount++;
                }
            }
            if (poppedCount > 0) {
                Overlay.log(`Wrinklers: Late-game pop of ${poppedCount} wrinklers`);
            }
        }

        // 5. Wrinkler cap management
        if (wrinklers.length >= 12) {
            // At max capacity, pop the least valuable ones
            let poppedCount = 0;
            for (let i = 0; i < wrinklers.length; i++) {
                if (poppedCount >= 2) break;
                const w = wrinklers[i];
                if (w && w.close >= 1 && !w.shiny && w.sucked < 1000000) {
                    // Pop wrinklers that haven't sucked much
                    GameBridge.popWrinkler(i);
                    poppedCount++;
                }
            }
            if (poppedCount > 0) {
                Overlay.log(`Wrinklers: Cap management - popped ${poppedCount}`);
            }
        }
    }
};