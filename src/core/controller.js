/**
 * BotController.js
 * The main loop.
 */
import { GameBridge } from './bridge.js';
import { Optimizer } from '../brain/optimizer.js';
import { Intelligence } from '../brain/intelligence.js';
import { AscensionManager } from './ascension.js';
import { GodzamokManager } from '../brain/godzamok.js';
import { DragonManager } from '../brain/dragon.js';
import { Learning } from '../brain/learning.js';
import { SeasonManager } from '../brain/seasons.js';
import { WrinklerManager } from '../brain/wrinklers.js';
import { GardenManager } from '../brain/garden.js';
import { LumpManager } from '../brain/lumps.js';
import { StockManager } from '../brain/stocks.js';
import { PantheonManager } from '../brain/pantheon.js';
import { ComboManager } from '../brain/combos.js';
import { Overlay } from '../ui/overlay.js';

export class BotController {
    constructor() {
        this.isRunning = false;
        this.intervalId = null;
        this.clickIntervalId = null;
        this.target = null;
    }

    start() {
        if (this.isRunning) return;
        this.isRunning = true;

        // Logic Loop (1s)
        this.intervalId = setInterval(() => this.tick(), 1000);

        // Click Loop (Fast!)
        this.clickIntervalId = setInterval(() => this.clickTick(), 50);
    }

    stop() {
        this.isRunning = false;
        clearInterval(this.intervalId);
        clearInterval(this.clickIntervalId);
    }

    clickTick() {
        if (!GameBridge.isReady()) return;
        GameBridge.clickBigCookie();
        GameBridge.getShimmers().forEach(s => GameBridge.clickShimmer(s));

        // Fortune Ticker
        GameBridge.clickTicker();
    }

    tick() {
        if (!GameBridge.isReady()) return;

        // Expert Modules (V3/V5)
        Intelligence.tick();
        GodzamokManager.tick();
        DragonManager.tick();
        SeasonManager.tick();
        WrinklerManager.tick();
        GardenManager.tick();
        LumpManager.tick();
        StockManager.tick();
        PantheonManager.tick();
        ComboManager.tick();
        AscensionManager.tick();

        // If we are ascending, stop buying stuff
        if (GameBridge.getAscensionMode()) return;

        // Standard Buying Logic (V4 Learning Integrated)
        this.target = Optimizer.recommendNextPurchase();
        if (this.target) {
            const bank = GameBridge.getCookies();

            // V5 FIX: Prevent purchasing already-bought upgrades
            // Check if this is an upgrade that's already purchased
            if (this.target.type === 'upgrade') {
                const upg = GameBridge.getUpgrades().find(u => u.id === this.target.id);
                if (upg && upg.bought) {
                    console.log(`[FIX] Skipping already-bought upgrade: ${this.target.name}`);
                    // The bot will naturally try the next best option in the next tick
                    return;
                }
            }

            if (bank >= this.target.price) {
                console.log(`[Cookie Bot] Buying ${this.target.name}`);
                Overlay.log(`Buying ${this.target.name}`);

                // Measurement Start (V5: Use RAW Cps to ignore Wrinklers)
                const preCps = GameBridge.getCpsRaw();
                const buffsBefore = Object.keys(GameBridge.getBuffs()).length;

                // Execute
                let purchaseSuccessful = false;

                if (this.target.type === 'building') {
                    GameBridge.buyBuilding(this.target.id);

                    // Measurement End
                    const postCps = GameBridge.getCpsRaw();
                    const buffsAfter = Object.keys(GameBridge.getBuffs()).length;

                    // V5 Noise Check: If buffs changed, discard
                    if (buffsBefore === buffsAfter) {
                        const actualGain = postCps - preCps;
                        const obj = GameBridge.getObjects()[this.target.id];

                        let expectedRaw = 0;
                        if (typeof obj.cps === 'function') {
                            expectedRaw = obj.cps(obj);
                        } else {
                            expectedRaw = (obj.storedCps || 0) * (Game.globalCpsMult || 1);
                        }

                        Learning.reportOutcome(this.target.id, expectedRaw, actualGain);
                    }
                    purchaseSuccessful = true;
                } else if (this.target.type === 'upgrade') {
                    try {
                        GameBridge.buyUpgrade(this.target.id);
                        purchaseSuccessful = true;
                    } catch (e) {
                        console.log(`Failed to buy upgrade ${this.target.name}:`, e);
                        purchaseSuccessful = false;
                    }
                    // We don't track upgrades in ACE yet (too complex/one-off)
                }

                if (!purchaseSuccessful) {
                    console.log(`Cannot purchase ${this.target.name}, will try next target`);
                    // The bot will naturally try the next best option in the next tick
                }
            } else {
                // The Optimzer already penalized "waiting" in the score.
                // So if the top recommendation is expensive, it means it's WORTH waiting for.
                // We just do nothing and save up.
            }
        }
    }

    getstatus() {
        return {
            target: this.target,
            isRunning: this.isRunning
        };
    }
}