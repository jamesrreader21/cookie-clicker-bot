/**
 * Optimizer.js
 * The brain of the operation. Calculates the best Return On Investment (ROI).
 */
import { GameBridge } from '../core/bridge.js';
import { Learning } from './learning.js';

export const Optimizer = {
    /**
     * Simulates the CpS gain from buying an item by temporarily modifying the game state.
     * This is the most accurate way to account for synergies and complex multipliers.
     */
    simulateGain: (type, id) => {
        if (!GameBridge.isReady()) return 0;

        const originalCps = Game.cookiesPsRaw; // Use Raw to avoid buff noise during simulation
        let gain = 0;

        if (type === 'building') {
            const obj = Game.ObjectsById[id];
            obj.amount++;
            Game.CalculateGains();
            gain = Game.cookiesPsRaw - originalCps;
            obj.amount--;
        } else if (type === 'upgrade') {
            const upg = Game.UpgradesById[id];
            const oldBought = upg.bought;
            upg.bought = 1;
            Game.CalculateGains();
            gain = Game.cookiesPsRaw - originalCps;
            upg.bought = oldBought;
        }

        Game.CalculateGains(); // Restore original state
        return Math.max(0.1, gain);
    },

    /**
     * Scans all available buildings and upgrades to find the best purchase.
     * Recommendation is based on the "Payback Period" vs "Time to Afford".
     */
    recommendNextPurchase: () => {
        if (!GameBridge.isReady()) return null;

        const cps = GameBridge.getCps();
        const bank = GameBridge.getCookies();
        const candidates = [];
        const isEarlyGame = Learning.isEarlyGame();

        // 1. Analyze Buildings
        GameBridge.getObjects().forEach(obj => {
            if (obj.locked) return;

            const price = obj.price;

            // OMNISCIENT VISION: Use real-time simulation for perfect accuracy
            // AND V5 ACE Correction: Adjust by learned weights
            const deltaCps = Optimizer.simulateGain('building', obj.id) * Learning.getCorrection(obj.id);

            const tta = Math.max(0, (price - bank) / (cps || 1)); // seconds to wait
            let payback = price / deltaCps; // seconds to pay back

            // --- V3 EXPERT LOGIC: Achievement Milestone Bias ---
            const quantity = obj.amount;
            const nextMilestone = Math.ceil((quantity + 1) / 50) * 50;
            const distance = nextMilestone - quantity;

            if (distance <= 5) {
                // Aggressive bias to finish building milestones (unlocks milk/achievements)
                payback *= (0.4 + (distance * 0.1));
            }

            candidates.push({
                type: 'building',
                id: obj.id,
                name: obj.name,
                price: price,
                deltaCps: deltaCps,
                tta: tta,
                payback: payback,
                score: payback + tta
            });
        });

        // 2. Analyze Upgrades
        GameBridge.getUpgrades().forEach(upg => {
            if (upg.locked) return;

            // Skip seasonal upgrades that aren't available for purchase
            // V5 FIX: Don't skip upgrades just because they're already bought - we need to see their actual CPS contribution
            const isSeasonalUpgrade = upg.name.includes('Santa') || upg.name.includes('Easter') ||
                upg.name.includes('Halloween') || upg.name.includes('Valentine') ||
                upg.name.includes('Christmas') || upg.name.includes('Naughty') ||
                upg.name.includes('Nice') || upg.name.includes('Reindeer') ||
                upg.name.includes('Elf') || upg.name.includes('Snow') ||
                upg.name.includes('Festive') || upg.name.includes('Egg') ||
                upg.name.includes('Bunny') || upg.name.includes('Pumpkin');

            // V5 FIX: Only skip seasonal upgrades that aren't unlocked or available in pool
            // Allow already-bought upgrades to be processed so we can see their actual CPS values
            if (isSeasonalUpgrade && (!upg.unlocked || !upg.pool)) {
                console.log(`[FILTER] Skipping seasonal upgrade: ${upg.name} (unlocked: ${upg.unlocked}, pool: ${upg.pool})`);
                return; // Skip this upgrade
            }

            // V5 FIX: Don't skip upgrades just because they're already bought
            // We need to see the actual CPS values from all upgrades in the game state
            // Only skip if the upgrade is locked
            if (upg.locked) {
                console.log(`[FILTER] Skipping locked upgrade: ${upg.name}`);
                return;
            }

            // OMNISCIENT VISION: Use real-time simulation for perfect accuracy
            // AND V5 ACE Correction: Adjust by learned weights (same as buildings)
            const deltaCps = Optimizer.simulateGain('upgrade', upg.id) * Learning.getCorrection(upg.id);

            // READ ACTUAL VALUES FROM GAME STATE - NO GUESSING
            // Get the actual current price from the game, not basePrice
            let price;
            if (typeof upg.getPrice === 'function') {
                price = upg.getPrice(); // Use getPrice() method if available (most accurate)
            } else if (upg.price !== undefined) {
                price = upg.price; // Fallback to price property
            } else {
                price = upg.basePrice; // Last resort fallback
            }

            // V5 FIX: Special handling for "Increased merriness" and other seasonal upgrades
            // These upgrades often have dynamic pricing that can be misreported
            if (upg.name && upg.name.includes('merriness')) {
                console.log(`[PRICING FIX] Checking special pricing for ${upg.name}`);
                // Get the actual price from the game's upgrade pool if available
                const actualUpgrade = Game.UpgradesInStore.find(u => u.name === upg.name);
                if (actualUpgrade && typeof actualUpgrade.getPrice === 'function') {
                    const actualPrice = actualUpgrade.getPrice();
                    console.log(`[PRICING FIX] Corrected price for ${upg.name}: ${price} -> ${actualPrice}`);
                    price = actualPrice;
                }
            }

            // V5 FIX: VERIFY UPGRADE CAN ACTUALLY BE PURCHASED - NO ASSUMPTIONS
            // Check if the upgrade is actually available for purchase in the current game state
            // V5 FIX: Allow already-bought upgrades to be processed so we can see their actual CPS values
            const canActuallyBuy = upg.unlocked && upg.pool && !upg.locked;
            if (!canActuallyBuy) {
                console.log(`[VERIFICATION] Skipping upgrade ${upg.name} - not actually purchasable (unlocked: ${upg.unlocked}, pool: ${upg.pool}, locked: ${upg.locked})`);
                return; // Skip this upgrade
            }

            // V5 FIX: VERIFY PRICE IS VALID - NO ESTIMATIONS
            // For already-bought upgrades, we still want to see their CPS contribution
            // So we don't skip them even if they have no price
            if (!upg.bought && (price === undefined || price === null || isNaN(price) || price <= 0)) {
                console.log(`[VERIFICATION] Skipping upgrade ${upg.name} - invalid price: ${price}`);
                return; // Skip upgrades with invalid prices
            }

            // V5 FIX: For already-bought upgrades, set a nominal price for calculation purposes
            // This allows us to see their CPS contribution in the optimizer
            if (upg.bought && (price === undefined || price === null || isNaN(price) || price <= 0)) {
                price = 0; // Already bought, so no cost to "purchase" again
                console.log(`[VERIFICATION] Using nominal price for already-bought upgrade ${upg.name}: ${price}`);
            }

            // V5 FIX: Add robust price validation to prevent mispriced upgrades
            // If price seems unreasonable compared to bank and CPS, flag it
            const priceValidationRatio = bank > 0 ? price / bank : price;
            const isPriceSuspicious = priceValidationRatio > 100 && price > bank * 10;

            if (isPriceSuspicious) {
                console.log(`[PRICE VALIDATION] Suspicious price detected for ${upg.name}: ${price} (bank: ${bank}, ratio: ${priceValidationRatio.toFixed(2)})`);
                // Try to get the actual price from the game store
                const storeUpgrade = Game.UpgradesInStore.find(u => u.id === upg.id);
                if (storeUpgrade && typeof storeUpgrade.getPrice === 'function') {
                    const correctedPrice = storeUpgrade.getPrice();
                    console.log(`[PRICE VALIDATION] Corrected price for ${upg.name}: ${price} -> ${correctedPrice}`);
                    price = correctedPrice;
                } else {
                    console.log(`[PRICE VALIDATION] Cannot verify price for ${upg.name}, skipping for safety`);
                    return; // Skip this upgrade if we can't verify the price
                }
            }

            const tta = Math.max(0, (price - bank) / (cps || 1));
            let payback = price / deltaCps;

            // --- V3 EXPERT LOGIC: Kitten & Synergy Prioritization ---
            if (upg.name.includes('Kitten')) {
                payback *= 0.05; // Kittens are always top priority (massive milk multiplier)
            } else if (upg.name.includes('synergy') || upg.name.includes('Synergy')) {
                payback *= 0.8; // Synergies are usually very strong
            }

            candidates.push({
                type: 'upgrade',
                id: upg.id,
                name: upg.name,
                price: price,
                deltaCps: deltaCps,
                tta: tta,
                payback: payback,
                score: payback + tta
            });
        });

        // Sort by Score (Lower is better)
        candidates.sort((a, b) => a.score - b.score);

        // Early game affordability filter
        if (isEarlyGame) {
            // In early game, be more conservative about expensive purchases
            // Filter out candidates that are too expensive relative to our current bank
            const affordableCandidates = candidates.filter(candidate => {
                // If we can afford it now, it's fine
                if (bank >= candidate.price) return true;

                // If it would take more than 5 minutes to afford, it's probably too expensive for early game
                const timeToAfford = candidate.tta;
                if (timeToAfford > 300) { // 5 minutes in seconds
                    console.log(`[Optimizer] Skipping ${candidate.name} - would take ${(timeToAfford / 60).toFixed(1)} minutes to afford in early game`);
                    return false;
                }

                return true;
            });

            if (affordableCandidates.length > 0) {
                return affordableCandidates[0];
            }
        }

        return candidates.length > 0 ? candidates[0] : null;
    }
};
