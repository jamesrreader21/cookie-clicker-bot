import { GameBridge } from '../core/bridge.js';
import { Overlay } from '../ui/overlay.js';
import { Learning } from './learning.js';

/**
 * Dragon.js
 * Manages Krumblor the Cookie Dragon.
 * Features: Auto-Aura swapping with advanced combo detection.
 */
export const DragonManager = {
    // Auras
    AURAS: {
        BreathOfMilk: 0,
        EarthShatterer: 5, // 50% building refund on sell
        RadiantAppetite: 15, // x2 Production
        Dragonflight: 9,
        DragonsFortune: 11, // +7% per GC on screen
        AncientBlessing: 12 // +10% CpS, +10% clicking
    },

    tick: () => {
        if (!GameBridge.isReady()) return;

        const level = GameBridge.getDragonLevel();
        if (level < 5) return;

        const buffs = GameBridge.getBuffs();
        let hasClickFrenzy = false;
        let hasFrenzy = false;
        let hasBuildingSpecial = false;
        let hasElderPledge = false;
        let goldenCookiesOnScreen = 0;

        // Enhanced buff detection
        for (let i in buffs) {
            const buff = buffs[i];
            if (buff.name === 'Click frenzy') hasClickFrenzy = true;
            if (buff.name === 'Frenzy') hasFrenzy = true;
            if (buff.type && buff.type.name === 'building buff') hasBuildingSpecial = true;
            if (buff.name === 'Elder Pledge') hasElderPledge = true;
        }

        // Count golden cookies
        const shimmers = GameBridge.getShimmers();
        goldenCookiesOnScreen = shimmers.filter(s => s.type === 'golden').length;

        // Advanced combo detection
        const isMegaCombo = hasClickFrenzy && hasFrenzy;
        const isElderCombo = hasElderPledge && (hasFrenzy || hasClickFrenzy);
        const isGoldenCombo = goldenCookiesOnScreen >= 2 && (hasFrenzy || hasClickFrenzy);

        // ADVANCED AURA SWAPPING STRATEGY
        if (isMegaCombo || isElderCombo) {
            // Mega combos: Earth Shatterer for Godzamok strategy
            if (level >= 15 && DragonManager._currentAura !== DragonManager.AURAS.EarthShatterer) {
                GameBridge.setDragonAura(0, DragonManager.AURAS.EarthShatterer);
                DragonManager._currentAura = DragonManager.AURAS.EarthShatterer;
                Overlay.log("Dragon: Mega Combo! Swapped to Earth Shatterer (Godzamok Mode)");
                DragonManager._trackAuraPerformance(DragonManager.AURAS.EarthShatterer);
            }
        }
        else if (isGoldenCombo && level >= 11) {
            // Multiple golden cookies: Dragon's Fortune for maximum benefit
            if (DragonManager._currentAura !== DragonManager.AURAS.DragonsFortune) {
                GameBridge.setDragonAura(0, DragonManager.AURAS.DragonsFortune);
                DragonManager._currentAura = DragonManager.AURAS.DragonsFortune;
                Overlay.log("Dragon: Golden Combo! Swapped to Dragon's Fortune");
                DragonManager._trackAuraPerformance(DragonManager.AURAS.DragonsFortune);
            }
        }
        else if (hasClickFrenzy) {
            // Click frenzy: Earth Shatterer for building sell strategy
            if (level >= 15 && DragonManager._currentAura !== DragonManager.AURAS.EarthShatterer) {
                GameBridge.setDragonAura(0, DragonManager.AURAS.EarthShatterer);
                DragonManager._currentAura = DragonManager.AURAS.EarthShatterer;
                Overlay.log("Dragon: Click Frenzy! Swapped to Earth Shatterer (Combo Mode)");
                DragonManager._trackAuraPerformance(DragonManager.AURAS.EarthShatterer);
            }
        }
        else {
            // Default strategy based on game phase and learning
            const prestigeLevel = GameBridge.getPrestige();

            if (prestigeLevel > 10000 && level >= 12) {
                // Late game: Ancient Blessing for balanced boost
                if (DragonManager._currentAura !== DragonManager.AURAS.AncientBlessing) {
                    GameBridge.setDragonAura(0, DragonManager.AURAS.AncientBlessing);
                    DragonManager._currentAura = DragonManager.AURAS.AncientBlessing;
                    Overlay.log("Dragon: Late Game! Swapped to Ancient Blessing");
                    DragonManager._trackAuraPerformance(DragonManager.AURAS.AncientBlessing);
                }
            }
            else if (level >= 15) {
                // Mid game: Radiant Appetite for maximum CpS
                if (DragonManager._currentAura !== DragonManager.AURAS.RadiantAppetite) {
                    GameBridge.setDragonAura(0, DragonManager.AURAS.RadiantAppetite);
                    DragonManager._currentAura = DragonManager.AURAS.RadiantAppetite;
                    Overlay.log("Dragon: Growth Mode! Swapped to Radiant Appetite");
                    DragonManager._trackAuraPerformance(DragonManager.AURAS.RadiantAppetite);
                }
            } else if (level >= 10) {
                // Early game: Breath of Milk for milk percentage
                if (DragonManager._currentAura !== DragonManager.AURAS.BreathOfMilk) {
                    GameBridge.setDragonAura(0, DragonManager.AURAS.BreathOfMilk);
                    DragonManager._currentAura = DragonManager.AURAS.BreathOfMilk;
                    Overlay.log("Dragon: Early Game! Swapped to Breath of Milk");
                    DragonManager._trackAuraPerformance(DragonManager.AURAS.BreathOfMilk);
                }
            }
        }

        // Second aura slot management (if available)
        if (level >= 20) {
            DragonManager._manageSecondAura(buffs, goldenCookiesOnScreen);
        }
    },

    _manageSecondAura: (buffs, goldenCookiesOnScreen) => {
        const level = GameBridge.getDragonLevel();

        // Check for combo conditions
        let hasFrenzy = false;
        let hasClickFrenzy = false;
        for (let i in buffs) {
            if (buffs[i].name === 'Frenzy') hasFrenzy = true;
            if (buffs[i].name === 'Click frenzy') hasClickFrenzy = true;
        }

        const isCombo = hasFrenzy || hasClickFrenzy;

        if (isCombo && goldenCookiesOnScreen >= 1 && level >= 11) {
            // During combos with golden cookies: Dragon's Fortune in second slot
            if (DragonManager._currentAura2 !== DragonManager.AURAS.DragonsFortune) {
                GameBridge.setDragonAura(1, DragonManager.AURAS.DragonsFortune);
                DragonManager._currentAura2 = DragonManager.AURAS.DragonsFortune;
                Overlay.log("Dragon: Combo + GC! Added Dragon's Fortune to second slot");
            }
        } else {
            // Default second aura: Radiant Appetite for extra CpS
            if (level >= 15 && DragonManager._currentAura2 !== DragonManager.AURAS.RadiantAppetite) {
                GameBridge.setDragonAura(1, DragonManager.AURAS.RadiantAppetite);
                DragonManager._currentAura2 = DragonManager.AURAS.RadiantAppetite;
                Overlay.log("Dragon: Added Radiant Appetite to second slot");
            }
        }
    },

    _trackAuraPerformance: (auraId) => {
        // Measure CpS before and after aura swap to track effectiveness
        setTimeout(() => {
            const cpsBefore = GameBridge.getCps();
            setTimeout(() => {
                const cpsAfter = GameBridge.getCps();
                const cpsImpact = ((cpsAfter - cpsBefore) / cpsBefore) * 100;
                Learning.reportAuraPerformance(auraId, cpsImpact);
            }, 5000); // Measure impact after 5 seconds
        }, 1000); // Wait 1 second before measuring
    },

    _currentAura: null,
    _currentAura2: null
};
