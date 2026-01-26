import { GameBridge } from '../core/bridge.js';
import { Overlay } from '../ui/overlay.js';

/**
 * PantheonManager.js
 * Automatically slots spirits into the Pantheon.
 */
export const PantheonManager = {
    tick: () => {
        const pantheon = GameBridge.getPantheon();
        if (!pantheon) return;

        // Ideal Early-Mid Game Setup:
        // Diamond: Godzamok (Massive click boost on sell)
        // Ruby: Mokalsium (Huge CpS boost from milk)
        // Jade: Muridal (Extra clicking)

        // Mapping names to internal Spirit IDs
        const spirits = {
            'godzamok': 0,
            'mokalsium': 2,
            'muridal': 4
        };

        // Slot Check & Swap (Requires Swaps available)
        if (pantheon.swaps > 0 && pantheon.spirits) {
            // Check Diamond
            if (pantheon.slot[0] !== spirits.godzamok) {
                pantheon.dragSpirit(pantheon.spirits['godzamok'], 0);
                Overlay.log("Pantheon: Slotting Godzamok in Diamond");
            }
            // Check Ruby
            else if (pantheon.slot[1] !== spirits.mokalsium) {
                pantheon.dragSpirit(pantheon.spirits['mokalsium'], 1);
                Overlay.log("Pantheon: Slotting Mokalsium in Ruby");
            }
            // Check Jade
            else if (pantheon.slot[2] !== spirits.muridal) {
                pantheon.dragSpirit(pantheon.spirits['muridal'], 2);
                Overlay.log("Pantheon: Slotting Muridal in Jade");
            }
        }
    }
};
