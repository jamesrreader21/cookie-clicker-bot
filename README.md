# 🍪 Cookie Clicker Omniscient Bot V5

The ultimate AI-driven bot for [Cookie Clicker](https://orteil.dashnet.org/cookieclicker/), designed for maximum efficiency, record-time completion, and 100% feature coverage.

## 🚀 Features

*   **Omniscient Optimizer**: Simulates every possible purchase in real-time to find the mathematical best ROI.
*   **ACE Learning Layer**: An Adaptive Correction Engine that learns from actual game state changes to account for hidden synergies and multipliers.
*   **Combo Stacking**: Automatically manages "Force the Hand of Fate" and other spells during high-multiplier buffs (Frenzies, Building Specials).
*   **Minigame Master**:
    *   **Garden**: Auto-plants and harvests based on active buffs.
    *   **Stock Market**: Runs an aggressive trend-following algorithm for maximum profit.
    *   **Pantheon**: Precisely slots spirits (Godzamok, Mokalsium, etc.) for optimal phases.
    *   **Grimoire**: Strategic mana management including triple-stacking using Sugar Lumps.
*   **Dragon Trainer**: Auto-levels Krumblor and shifts auras (Radiant Appetite, etc.) for peak efficiency.
*   **Auto-Ascension**: Ascends at optimal prestige levels and handles re-investment automatically.

---

## 🛠️ How to Use

### Method 1: Desktop App (Recommended for Automation)
This provides a standalone window with automatic save/load capabilities.

1.  **Install Node.js**: Ensure you have [Node.js](https://nodejs.org/) installed.
2.  **Install Dependencies**:
    ```bash
    npm install
    ```
3.  **Run the Bot**:
    ```bash
    npm start
    ```
4.  **Auto-Save**: The bot will load your save from `SpacePuppetBakery.txt` on launch and save your progress back to it on exit.

### Method 2: Browser Extension (Tampermonkey)
Best for running in your normal browser while you play.

1.  Install the **Tampermonkey** extension for your browser.
2.  Drag the `bot.user.js` file from this project into your browser.
3.  Click **Install**.
4.  The bot will now load automatically whenever you visit the Cookie Clicker website.

### Method 3: Console Inject (Quickest)
1.  Open Cookie Clicker in your browser.
2.  Press **F12** to open the developer tools and go to the **Console** tab.
3.  Copy the contents of `bot.user.js` and paste it into the console, then hit **Enter**.

---

## 🔧 Technical Details

### Adaptive Strategy Engine
Unlike simple bots that just click, this bot calculates the "Total Cost to Payback" for every building and upgrade. It accounts for:
- Price scaling of buildings.
- Production bonuses from achievements.
- Synergies between buildings and upgrades.
- The value of clicking power vs. passive income.

### Recent Stability Fixes
- **Accurate Pricing**: The bot now queries the live game state for upgrade prices, overcoming issues where base prices were used instead of dynamic prices (e.g., "Increased merriness").
- **Enhanced Validation**: Every potential purchase is validated for availability, unlock status, and affordability before the optimizer attempts to execute.

---

## 📜 License
This project is for educational and entertainment purposes. Cookie Clicker is owned by Orteil and DashNet.
