/**
 * main.js
 * Entry point.
 */
import { BotController } from './core/controller.js';
import { Overlay } from './ui/overlay.js';
import { Learning } from './brain/learning.js';

// Wait for Game to load
const checkReady = setInterval(() => {
    if (typeof Game !== 'undefined' && Game.ready) {
        clearInterval(checkReady);
        initBot();
    }
}, 1000);

function initBot() {
    Learning.init();
    Overlay.init();
    const bot = new BotController();
    bot.start();

    // Update UI Loop
    setInterval(() => {
        Overlay.update(bot.getstatus());
    }, 1000);

    console.log("Cookie Bot loaded!");
}
