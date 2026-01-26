/**
 * Overlay.js
 * Visual feedback for the bot.
 */
export const Overlay = {
    element: null,
    content: null,
    logContainer: null,
    minimized: false,

    init: () => {
        if (document.getElementById('cookie-bot-overlay')) return;

        const css = `
            #cookie-bot-overlay {
                position: fixed; bottom: 10px; right: 10px;
                width: 300px;
                background: rgba(0, 0, 0, 0.9);
                color: #0f0;
                border: 1px solid #0f0;
                border-radius: 8px;
                font-family: 'Courier New', monospace;
                font-size: 12px;
                z-index: 1000000;
                box-shadow: 0 0 10px rgba(0, 255, 0, 0.2);
                display: flex; flex-direction: column;
            }
            #bot-header {
                display: flex; justify-content: space-between; align-items: center;
                padding: 8px 12px;
                border-bottom: 1px solid #005500;
                background: rgba(0, 20, 0, 0.5);
                border-radius: 8px 8px 0 0;
            }
            #bot-content {
                padding: 10px;
                display: flex; flex-direction: column; gap: 8px;
            }
            #bot-logs {
                height: 120px;
                overflow-y: auto;
                border-top: 1px solid #005500;
                padding-top: 5px;
                margin-top: 5px;
                font-size: 10px;
                color: #aaa;
            }
            .log-entry { margin-bottom: 2px; }
            .log-time { color: #666; margin-right: 4px; }
            button.bot-btn {
                background: #000; color: #0f0; border: 1px solid #0f0;
                cursor: pointer; font-family: inherit; font-size: 10px;
                padding: 2px 6px; margin-left: 5px;
            }
            button.bot-btn:hover { background: #002200; }
            button.bot-btn.stop { border-color: #f00; color: #f00; }
            button.bot-btn.stop:hover { background: #220000; }
            
            /* Scrollbar */
            #bot-logs::-webkit-scrollbar { width: 5px; }
            #bot-logs::-webkit-scrollbar-track { background: #000; }
            #bot-logs::-webkit-scrollbar-thumb { background: #005500; }
        `;

        const style = document.createElement('style');
        style.innerText = css;
        document.head.appendChild(style);

        const div = document.createElement('div');
        div.id = 'cookie-bot-overlay';
        div.innerHTML = `
            <div id="bot-header">
                <strong>Omniscient V5</strong>
                <div>
                    <button id="bot-min-btn" class="bot-btn">_</button>
                    <button id="bot-stop-btn" class="bot-btn stop">STOP</button>
                </div>
            </div>
            <div id="bot-content">
                <div id="bot-stats">
                    <div>Target: <span id="stat-target">...</span></div>
                    <div>State: <span id="stat-state">Initializing</span></div>
                </div>
                <div id="bot-logs"></div>
            </div>
        `;
        document.body.appendChild(div);

        Overlay.element = div;
        Overlay.content = document.getElementById('bot-content');
        Overlay.logContainer = document.getElementById('bot-logs');

        document.getElementById('bot-min-btn').onclick = Overlay.toggleMinimize;
    },

    toggleMinimize: () => {
        Overlay.minimized = !Overlay.minimized;
        Overlay.content.style.display = Overlay.minimized ? 'none' : 'flex';
        document.getElementById('bot-min-btn').innerText = Overlay.minimized ? '+' : '_';
    },

    log: (msg) => {
        if (!Overlay.logContainer) return;
        const entry = document.createElement('div');
        entry.className = 'log-entry';
        const time = new Date().toLocaleTimeString().split(' ')[0];
        entry.innerHTML = `<span class="log-time">[${time}]</span> ${msg}`;
        Overlay.logContainer.prepend(entry);
        if (Overlay.logContainer.children.length > 50) {
            Overlay.logContainer.lastChild.remove();
        }
    },

    update: (data) => {
        if (!Overlay.element) Overlay.init();
        if (Overlay.minimized) return;

        const targetEl = document.getElementById('stat-target');
        const stateEl = document.getElementById('stat-state');

        if (data.target) {
            targetEl.innerText = `${data.target.name} (${Math.ceil(data.target.tta)}s)`;
        } else if (data.target === null) {
            targetEl.innerText = "None / Saving";
        }

        if (data.text) stateEl.innerHTML = data.text;
    }
};
