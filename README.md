# Cookie Clicker - Omniscient Bot (v9.0.0 — Grandmaster Edition)

An endgame-complete Cookie Clicker automation companion engineered to dominate every phase from 0 cookies to full 34-seed Garden completion, Lucky 7s / Endless Cycle ascensions, Hexa-Cast Caramelized combos, Multi-Wave Godzamok, and Dragon Orbs natural GC farming. Verified directly against Cookie Clicker v2.058 (`01/13/2026 - housekeeping`).

## Quick Ways to Run

### Option A: Browser (Tampermonkey)
1. Install the **Tampermonkey** extension in Chrome, Edge, or Firefox.
2. Open Tampermonkey → **Create a new script**.
3. Replace the contents with `bot.user.js` from this folder and press **Ctrl + S** to save.
4. Open [Cookie Clicker](https://orteil.dashnet.org/cookieclicker/) — the **Omniscient Bot** panel will appear in the **bottom-left corner** automatically (leaving the right-side store completely clear).

### Option B: Desktop App
Double-click `launch_game.bat` (or run `npm install` then `npm start` in this folder to launch the standalone desktop window with `backgroundThrottling: false` and automatic save backups).

## Grandmaster Features (v9.0.0)

- **Multi-Wave Godzamok & Pantheon Synchronization**:
  - Automatically rebuys the cheap sacrifice building (`<= 5%` of bank) and triggers Wave 2 / Wave 3 `Devastation` inside active `Click frenzy` / `Dragonflight` windows (`>= 6s` left) for continuous overlapping click multipliers.
  - Keeps **Godzamok** in Diamond during long `>= 11s` Click Frenzies without Elder Frenzy so Wave 2 fires seamlessly, only swapping **Mokalsium** in on Elder Frenzy or the final click wave, and swapping **Skruuia** into Diamond before pre-ascension wrinkler cash-out.
- **Hexa-Cast Caramelized Combo & Ripe Sugar Lump Harvesting**:
  - Auto-harvests ripe Sugar Lumps (`Game.clickLump()`), while holding ripe **Caramelized** lumps (`msToOverripe > 120s`) when a lump refill cooldown reset unlocks a 6-cast Mega-Combo (`Quad-Cast` + Caramelized harvest + 2 more FtHoF casts!).
- **Full Grimoire Speedrun Spell Arsenal**:
  - **Diminish Ineptitude (`Magic adept` / `Magic inept`)**: Automatically casts Diminish Ineptitude before a planned FtHoF when a Click Frenzy or Building Special would otherwise backfire, or intentionally forces a backfire to turn an `Elder Frenzy` (`blood frenzy`) roll reliable.
  - **Stretch Time**: Casts `Stretch Time` during Mega-Combos (`EF + CF` or `CF + BS`) when it will not cause buff-loss backfire.
  - **Gambler's Fever Dream**: Burns dead FtHoF queue positions at half mana cost when a high-value spell is 3+ casts away and safe against backfire.
  - **Spontaneous Edifice & Conjure Baked Goods**: Builds free top-tier buildings (`< 400` cap) near full mana and bursts Conjure Baked Goods during natural Frenzies when no combo spell is queued.
- **Dragon Orbs & Dragonflight Protection**:
  - Automatically pulses **Dragon Orbs** (selling 1 cheap top-tier building at `< 1%` of bank) when idle with 0 buffs and 0 GCs on screen to spawn free natural Golden Cookies on demand.
  - **Dragonflight Click Frenzy Protection**: When a `Click frenzy` (`> 5s` left) is active and `Dragonflight` aura is equipped, holds natural GCs to protect the 80% Dragonflight-kills-Click-Frenzy rule while still clicking Reindeer immediately.
- **Buff-Safe Garden Planting & Custom Garden Modes**:
  - Blocks expensive CpS-scaled planting (`cost >= 15` min CpS) during inflated Golden Cookie buffs (planting cheaply during Clot/unbuffed instead), with selectable **Garden Mode** (`Auto`, `Breed`, `Combo`, `Whiskerbloom`).
- **Endless Cycle & 10× Deep Endgame Scaling**:
  - Automatically jumps to `10×` prestige scaling once all Heavenly Upgrades are bought, plus an opt-in **Endless Cycle** toggle for rapid 1 HC ascension farming toward the 1,000-ascension Shadow Achievement.
- **All v8.0.0 Domination Systems Included**:
  - Zero-jitter 50 cps clicker + Perf Mode, deterministic ARC4 FtHoF queue aligner + Season-Toggle Shifting, live Dragon Aura CpS simulator + Krumblor petting, 34-seed Garden breeder + Auto-Freeze + Sacrifice, Lucky 7s timing, Stock Liquidation + Debt Evasion + Smart Wrinkler Cash-Out, and Free Milk Achievement Booster.

## Dashboard Controls

- **Header (`Pause` / `Resume`, `_`, Live Multiplier Badge & Phase Badge)**: Drag the top bar to move the panel anywhere on screen. Displays live phase (`Early Run`, `FtHoF Ready`, `2x Ready`, `4x Ready`, `COMBO`, `MEGA COMBO`, `Ascending`) and live CpS/Click combo multiplier (`123.4K×`).
- **Next Purchase & Ascension Goal Cards**: Shows exact progress including Lucky Reserve (`+res`), ETA, and live Ascension progress (`Ascend: X / Y HC`).
- **Live Stats Strip**: Shows **Mode**, **State**, live **Clicks/s** (`49/s`), and **Bought** count.
- **Quick Toggle Pills**: **Click**, **Buy**, **AI** (opt-in TensorFlow.js), **Mini**, **Ascend**, **Orbs**, **Garden** (`Auto`/`Breed`/`Combo`/`Whisker`), and **Endless**.
- **Activity / Modules Tabs**: Switch between the live event log and a 10-panel summary (**Grimoire**, **FtHoF Queue** 4-cast preview, **Lump**, **Best Combo**, **Dragon**, **Garden**, **Garden Mode**, **Season & Drops**, **Pantheon**, **Stocks**) plus **Perf Mode** and **Reset & Retrain AI** buttons.
