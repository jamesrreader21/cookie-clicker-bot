import { GameBridge } from '../core/bridge.js';
import { Overlay } from '../ui/overlay.js';

/**
 * ComboManager.js
 * Handles expensive toggles like Golden Switch and Shimmering Veil.
 */
export const ComboManager = {
    tick: () => {
        if (!GameBridge.isReady()) return;

        const buffs = GameBridge.getBuffs();
        let hasClickFrenzy = false;
        let hasFrenzy = false;

        for (let i in buffs) {
            if (buffs[i].name === 'Click frenzy') hasClickFrenzy = true;
            if (buffs[i].name === 'Frenzy') hasFrenzy = true;
        }

        const isMegaCombo = hasClickFrenzy && hasFrenzy;

        // 1. MEGA COMBO ACTIVATION
        if (isMegaCombo) {
            // Turn on Golden Switch for massive multiplier
            GameBridge.setGoldenSwitch(true);
            // Turn on Shimmering Veil (if safe)
            GameBridge.setShimmeringVeil(true);

            if (!ComboManager._active) {
                Overlay.log("Combos: MEGA COMBO DETECTED! Activating Switches.");
                ComboManager._active = true;
            }
        }
        // 2. COMBO COOLDOWN
        else if (ComboManager._active && !hasClickFrenzy) {
            // Turn off to allow Golden Cookies to spawn again
            GameBridge.setGoldenSwitch(false);
            // We usually keep the veil on until it breaks, but for safety we can toggle it

            Overlay.log("Combos: Combo ended. Deactivating Switches.");
            ComboManager._active = false;
        }
    },

    _active: false
};
