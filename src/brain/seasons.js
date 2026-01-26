/**
 * Seasons.js
 * Manages Seasons and Santa.
 */
import { GameBridge } from '../core/bridge.js';

export const SeasonManager = {
    tick: () => {
        if (!GameBridge.isReady()) return;

        // 1. Santa (Simple: Auto-Upgrade)
        // Santa has 14 levels. Each click upgrades it.
        // We just spam click it if available.
        // Game checks cost.
        if (GameBridge.getSantaLevel() < 14) {
            GameBridge.upgradeSanta();
        }

        // 2. Enhanced Season Switching Strategy
        const currentSeason = GameBridge.getSeason();
        const currentDate = new Date();
        const month = currentDate.getMonth(); // 0-11
        const day = currentDate.getDate();

        // Special seasonal events
        const isChristmasSeason = (month === 11 && day >= 15) || (month === 0 && day <= 5); // Dec 15 - Jan 5
        const isValentinesSeason = month === 1 && day >= 10 && day <= 20; // Feb 10-20
        const isEasterSeason = (month === 3 && day >= 15) || (month === 4 && day <= 5); // Apr 15 - May 5
        const isHalloweenSeason = month === 9 && day >= 25; // Oct 25+

        // Season selection logic
        let targetSeason = currentSeason;

        if (isChristmasSeason) {
            targetSeason = 'christmas'; // Best for reindeer cookies
        } else if (isValentinesSeason) {
            targetSeason = 'valentines'; // Best for CpS multipliers
        } else if (isEasterSeason) {
            targetSeason = 'easter'; // Best for golden cookie frequency
        } else if (isHalloweenSeason) {
            targetSeason = 'halloween'; // Best for wrinkler management
        } else {
            // Default strategy based on game phase
            const prestigeLevel = GameBridge.getPrestige();
            if (prestigeLevel > 10000) {
                targetSeason = 'valentines'; // Late game: maximize CpS
            } else {
                targetSeason = 'christmas'; // Early-mid game: reindeer cookies
            }
        }

        // Switch seasons if needed
        if (currentSeason !== targetSeason) {
            let seasonUpgradeName;
            switch (targetSeason) {
                case 'christmas': seasonUpgradeName = 'festive biscuit'; break;
                case 'valentines': seasonUpgradeName = 'romantic biscuit'; break;
                case 'easter': seasonUpgradeName = 'spring biscuit'; break;
                case 'halloween': seasonUpgradeName = 'spooky biscuit'; break;
                case 'business': seasonUpgradeName = 'business biscuit'; break;
                default: seasonUpgradeName = 'festive biscuit';
            }

            GameBridge.setSeason(seasonUpgradeName);
            console.log(`[Seasons] Switching to ${targetSeason} season for optimal performance`);
        }

        // 3. Handle seasonal cookies and events
        this.handleSeasonalEvents();
    },

    handleSeasonalEvents: () => {
        const currentSeason = GameBridge.getSeason();
        const buffs = GameBridge.getBuffs();

        // Season-specific strategies
        switch (currentSeason) {
            case 'christmas':
                // Prioritize clicking reindeer during Christmas
                const shimmers = GameBridge.getShimmers();
                shimmers.forEach(shimmer => {
                    if (shimmer.type === 'reindeer') {
                        GameBridge.clickShimmer(shimmer);
                    }
                });
                break;

            case 'valentines':
                // Look for heart cookies (extra CpS)
                break;

            case 'easter':
                // Prioritize golden cookies during Easter
                break;

            case 'halloween':
                // Handle wrinklers more aggressively during Halloween
                const wrinklers = GameBridge.getWrinklers();
                if (wrinklers.length >= 8) {
                    // Pop some wrinklers for Halloween drops
                    for (let i = 0; i < Math.min(3, wrinklers.length); i++) {
                        if (wrinklers[i].close >= 1 && !wrinklers[i].shiny) {
                            GameBridge.popWrinkler(i);
                        }
                    }
                }
                break;
        }
    }
};
