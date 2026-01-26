/**
 * Learning.js
 * Adaptive Correction Engine (ACE)
 * Tracks the actual efficiency of buildings vs their stated efficiency.
 */
import { GameBridge } from '../core/bridge.js';
import { Overlay } from '../ui/overlay.js';

export const Learning = {
    weights: {}, // Map of ID -> CorrectionFactor (e.g. 1.2)
    learningRate: 0.15, // How fast we adapt (EMA alpha)
    upgradePerformance: {}, // Track upgrade effectiveness
    seasonPerformance: {}, // Track seasonal performance
    auraPerformance: {}, // Track dragon aura effectiveness

    init: () => {
        Learning.load();
        console.log("[Learning] ACE Initialized. Loaded weights:", Learning.weights);
    },

    load: () => {
        const data = localStorage.getItem('CookieBot_ACE_Weights');
        if (data) {
            try {
                const loadedData = JSON.parse(data);
                Learning.weights = loadedData.weights || {};
                Learning.upgradePerformance = loadedData.upgradePerformance || {};
                Learning.seasonPerformance = loadedData.seasonPerformance || {};
                Learning.auraPerformance = loadedData.auraPerformance || {};
            } catch (e) {
                console.error("[Learning] Corrupt save data", e);
            }
        }
    },

    save: () => {
        const data = {
            weights: Learning.weights,
            upgradePerformance: Learning.upgradePerformance,
            seasonPerformance: Learning.seasonPerformance,
            auraPerformance: Learning.auraPerformance
        };
        localStorage.setItem('CookieBot_ACE_Weights', JSON.stringify(data));
    },

    /**
     * Reset ALL learning data to start fresh after ascension
     * Called when the bot ascends to ensure clean slate for new run
     */
    onAscension: () => {
        console.log("[Learning] Resetting ALL learning data for fresh start...");

        // Reset all learning data to start completely fresh
        Learning.weights = {};
        Learning.upgradePerformance = {};
        Learning.seasonPerformance = {};
        Learning.auraPerformance = {};

        Learning.save();
        console.log("[Learning] All learning data reset. Starting with clean slate.");
    },

    getCorrection: (id) => {
        if (!Learning.weights[id]) return 1.0;
        return Learning.weights[id];
    },

    /**
     * Reports a purchase outcome.
     * @param {string} id - Building ID/Name
     * @param {number} expectedGain - What the game said it would give
     * @param {number} actualGain - What it actually gave
     */
    reportOutcome: (id, expectedGain, actualGain) => {
        // V5: We generally expect 'actualGain' to be raw CpS difference now.
        if (expectedGain <= 0) return;

        let factor = actualGain / expectedGain;

        // V5 Noise Filter:
        // If factor is negative (someone clicked a Golden Cookie OFF?), discard.
        if (factor <= 0) return;

        // If factor is HUGE (clicked a Golden Cookie ON?), discard.
        if (factor > 50) return;

        // Get current weight
        const currentWeight = Learning.weights[id] || 1.0;

        // Exponential Moving Average (EMA)
        const newWeight = currentWeight + Learning.learningRate * (factor - currentWeight);

        Learning.weights[id] = newWeight;
        Learning.save();

        console.log(`[Learning] Updated ${id}: Gain=${actualGain.toFixed(1)} (Exp:${expectedGain.toFixed(1)}). Weight: ${currentWeight.toFixed(2)} -> ${newWeight.toFixed(2)}`);
        Overlay.log(`ACE: ${id} weight ${currentWeight.toFixed(2)}->${newWeight.toFixed(2)}`);
    },

    /**
     * Track upgrade performance
     */
    reportUpgradePerformance: (upgradeId, effectivenessScore) => {
        if (!Learning.upgradePerformance[upgradeId]) {
            Learning.upgradePerformance[upgradeId] = {
                count: 0,
                totalScore: 0,
                averageScore: 0
            };
        }

        const upgradeData = Learning.upgradePerformance[upgradeId];
        upgradeData.count++;
        upgradeData.totalScore += effectivenessScore;
        upgradeData.averageScore = upgradeData.totalScore / upgradeData.count;

        Learning.save();
        console.log(`[Learning] Upgrade ${upgradeId} effectiveness: ${effectivenessScore.toFixed(2)} (Avg: ${upgradeData.averageScore.toFixed(2)})`);
    },

    /**
     * Track seasonal performance
     */
    reportSeasonPerformance: (season, cpsMultiplier) => {
        if (!Learning.seasonPerformance[season]) {
            Learning.seasonPerformance[season] = {
                samples: 0,
                totalMultiplier: 0,
                averageMultiplier: 0
            };
        }

        const seasonData = Learning.seasonPerformance[season];
        seasonData.samples++;
        seasonData.totalMultiplier += cpsMultiplier;
        seasonData.averageMultiplier = seasonData.totalMultiplier / seasonData.samples;

        Learning.save();
        console.log(`[Learning] Season ${season} performance: ${cpsMultiplier.toFixed(2)}x (Avg: ${seasonData.averageMultiplier.toFixed(2)}x)`);
    },

    /**
     * Track dragon aura effectiveness
     */
    reportAuraPerformance: (auraId, cpsImpact) => {
        if (!Learning.auraPerformance[auraId]) {
            Learning.auraPerformance[auraId] = {
                samples: 0,
                totalImpact: 0,
                averageImpact: 0
            };
        }

        const auraData = Learning.auraPerformance[auraId];
        auraData.samples++;
        auraData.totalImpact += cpsImpact;
        auraData.averageImpact = auraData.totalImpact / auraData.samples;

        Learning.save();
        console.log(`[Learning] Aura ${auraId} impact: ${cpsImpact.toFixed(2)}% (Avg: ${auraData.averageImpact.toFixed(2)}%)`);
    },

    /**
     * Get best performing upgrades based on learned data
     */
    getBestUpgrades: () => {
        const upgrades = Object.entries(Learning.upgradePerformance)
            .filter(([_, data]) => data.count >= 3) // Only consider upgrades with enough data
            .sort((a, b) => b[1].averageScore - a[1].averageScore);

        return upgrades.slice(0, 5).map(([id]) => id);
    },

    /**
     * Get best season based on learned performance
     */
    getBestSeason: () => {
        const seasons = Object.entries(Learning.seasonPerformance)
            .filter(([_, data]) => data.samples >= 2) // Only consider seasons with enough data
            .sort((a, b) => b[1].averageMultiplier - a[1].averageMultiplier);

        return seasons.length > 0 ? seasons[0][0] : 'christmas';
    },

    /**
     * Detect the current game phase based on cookies and buildings
     * @returns {string} 'early', 'mid', or 'late'
     */
    getGamePhase: () => {
        if (!GameBridge.isReady()) return 'early';

        const cookies = GameBridge.getCookies();
        const cps = GameBridge.getCps();
        const buildings = GameBridge.getObjects();
        const totalBuildings = Object.values(buildings).reduce((sum, obj) => sum + obj.amount, 0);

        // Early game: low cookies, low CPS, few buildings
        if (cookies < 1000000 && cps < 10000 && totalBuildings < 50) {
            return 'early';
        }
        // Late game: high cookies, high CPS, many buildings
        else if (cookies > 1000000000 || cps > 1000000 || totalBuildings > 200) {
            return 'late';
        }
        // Mid game: everything else
        else {
            return 'mid';
        }
    },

    /**
     * Check if we're in early game where we should be more conservative
     * @returns {boolean}
     */
    isEarlyGame: () => {
        return Learning.getGamePhase() === 'early';
    }
};
