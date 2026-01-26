/**
 * Ascension.js
 * Manages the Legacy/Prestige lifecycle.
 */
import { GameBridge } from '../core/bridge.js';
import { Learning } from '../brain/learning.js';

export const AscensionManager = {
    // Config
    targets: {
        firstRun: 365,
        multiplier: 10 // Ascend at 10x previous prestige
    },

    tick: () => {
        if (!GameBridge.isReady()) return;

        // If we are currently IN the ascension screen, handle re-incarnation
        if (GameBridge.getAscensionMode()) {
            AscensionManager.handleReincarnation();
            return;
        }

        const currentPrestige = GameBridge.getPrestige();
        const chipsOwned = GameBridge.getHeavenlyChips();

        // 1. Determine Target
        let target = AscensionManager.targets.firstRun;

        // If we have ascended before (chipsOwned > 0), target is higher.
        // Simple Logic: Target = (ChipsOwned + CurrentPrestige) * 10? 
        // Or simply: if ChipsOwned > 0, we are in "Late Game" mode.
        if (chipsOwned > 0) {
            const prestigeGain = Game.HowMuchPrestige(Game.cookiesReset + Game.cookiesEarned) - Game.HowMuchPrestige(Game.cookiesReset);

            // Aggressive Ascension for Achievements & Heavenly Upgrades
            if (chipsOwned < 1000000) { // Early game: Ascend when prestige is +10%
                if (prestigeGain > (chipsOwned * 0.1)) AscensionManager.triggerAscension();
            } else { // Mid-Late game: Ascend when prestige is +50%
                if (prestigeGain > (chipsOwned * 0.5)) AscensionManager.triggerAscension();
            }
        } else {
            // First run
            // Prestige Level (Game.prestige just shows total? No, we need "Ascend Now" amount)
            const prestigeNow = Game.HowMuchPrestige(Game.cookiesReset + Game.cookiesEarned) - Game.HowMuchPrestige(Game.cookiesReset);

            if (prestigeNow >= AscensionManager.targets.firstRun) {
                AscensionManager.triggerAscension();
            }
        }
    },

    triggerAscension: () => {
        console.log("[Ascension] Target Reached! Ascending...");
        // Optional: Sell all buildings for extra crumbs? (Marginal gain in modern versions but good practice)
        // GameBridge.sellAll(); // Not implemented yet
        GameBridge.ascend();
    },

    handleReincarnation: () => {
        // We are on the heavenly screen.
        // 1. Buy Upgrades
        console.log("[Ascension] Purchasing Heavenly Upgrades...");

        // Priority order for heavenly upgrades
        const heavenlyUpgradePriority = [
            'Heavenly cookies',      // +1% CpS per heavenly cookie
            'Heavenly key',          // Unlocks more upgrades
            'Heavenly chip secret',  // More heavenly chips
            'Heavenly luck',         // Better golden cookie drops
            'Heavenly fortune',      // More cookies from clicks
            'Heavenly business',     // Better building efficiency
            'Heavenly industry',     // Faster production
            'Heavenly labor',        // More cookies from clicks
            'Heavenly service',      // Better wrinkler management
            'Heavenly agriculture',  // Garden improvements
            'Heavenly magic',        // Grimoire enhancements
            'Heavenly dragon',       // Dragon improvements
            'Heavenly pantheon',     // Pantheon enhancements
            'Heavenly stock',        // Stock market improvements
            'Heavenly season',       // Seasonal improvements
            'Heavenly sugar',        // Sugar lump improvements
            'Heavenly wrinkler',     // Wrinkler improvements
            'Heavenly shimmer',      // Golden cookie improvements
            'Heavenly fortune cookie' // Better fortune effects
        ];

        // Buy upgrades in priority order
        let upgradesPurchased = 0;
        const maxUpgradesPerAscension = 5; // Don't spend all chips at once

        for (const upgradeName of heavenlyUpgradePriority) {
            if (upgradesPurchased >= maxUpgradesPerAscension) break;

            const upgrade = Game.Upgrades[upgradeName];
            if (upgrade && !upgrade.bought && upgrade.canBuy()) {
                upgrade.buy();
                console.log(`[Ascension] Purchased heavenly upgrade: ${upgradeName}`);
                upgradesPurchased++;
            }
        }

        // 2. Reincarnate
        console.log("[Ascension] Reincarnating...");

        // Reset ALL learning data for fresh start on new run
        Learning.onAscension();

        setTimeout(() => {
            GameBridge.reincarnate();
        }, 5000); // Wait 5s for animation
    }
};
