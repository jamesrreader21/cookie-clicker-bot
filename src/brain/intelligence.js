/**
 * Intelligence.js
 * Handles complex behaviors: Minigames, Combos, and "Smart" decisions.
 */
import { GameBridge } from '../core/bridge.js';
import { Overlay } from '../ui/overlay.js';

export const Intelligence = {
    state: {
        isSavingForCombo: false,
        lastCast: 0
    },

    tick: () => {
        if (!GameBridge.isReady()) return;
        Intelligence.handleGrimoire();
    },

    handleGrimoire: () => {
        const grimoire = GameBridge.getGrimoire();
        if (!grimoire) return;

        // Mana Logic
        const maxMagic = grimoire.maxMagic;
        const currentMagic = grimoire.magic;

        // Buff Scanning
        const buffs = GameBridge.getBuffs();
        let hasFrenzy = false;
        let hasBuildingSpecial = false;
        let hasClickFrenzy = false;

        for (let i in buffs) {
            const buff = buffs[i];
            if (buff.name === 'Frenzy') hasFrenzy = true;
            if (buff.name === 'Click frenzy') hasClickFrenzy = true;
            if (buff.type && buff.type.name === 'building buff') hasBuildingSpecial = true;
        }

        const fthof = grimoire.spells['hand of fate'];
        const cost = 10 + (maxMagic * 0.6);

        // STRATEGY: Advanced Combo Stacking
        // Target: Frenzy + Building Special + Click Frenzy (via FtHoF)

        // 1. DUAL CAST Logic (if we have a sugar lump and a huge combo potential)
        if (hasFrenzy && hasBuildingSpecial && !hasClickFrenzy) {
            if (currentMagic >= cost) {
                Overlay.log("Grimoire: High Potential Combo! Casting FtHoF.");
                GameBridge.castSpell('hand of fate');

                // If we still have a lump and magic is low, refill and cast again for triple stack
                if (GameBridge.getLumps() > 0) {
                    if (GameBridge.refillMagic()) {
                        Overlay.log("Grimoire: Dual Casting FtHoF (Sugar Lump consumed).");
                        GameBridge.castSpell('hand of fate');
                    }
                }
            }
        }
        // 2. STANDARD COMBO
        else if (hasFrenzy && !hasClickFrenzy && currentMagic >= cost) {
            Overlay.log("Grimoire: Casting FtHoF for Combo!");
            GameBridge.castSpell('hand of fate');
        }

        // 3. MANA RECOVERY (Spam cheap spells if magic is full to level up)
        if (currentMagic >= maxMagic - 1) {
            const haggler = grimoire.spells['haggler\'s charm'];
            if (haggler && currentMagic >= (10 + maxMagic * 0.1)) {
                GameBridge.castSpell('haggler\'s charm');
                Overlay.log("Grimoire: Magic full, casting Haggler's Charm to cycle.");
            }
        }
    }
};
