import { GameBridge } from '../core/bridge.js';
import { Overlay } from '../ui/overlay.js';

/**
 * StockManager.js
 * Automatically trades in the Stock Market with advanced trend analysis and pattern recognition.
 */
export const StockManager = {
    history: {}, // Track prices for trend analysis
    pricePatterns: {}, // Track price patterns for each stock
    trendStrength: {}, // Track trend strength
    volumeAnalysis: {}, // Track trading volume patterns

    tick: () => {
        const market = GameBridge.getStocks();
        if (!market) return;

        // Hire Brokers automatically if we have more than 1 day's worth of CpS in bank
        if (market.brokers < market.maxBrokers && GameBridge.getCookies() > GameBridge.getCps() * 86400) {
            const brokerCost = market.getBrokerPrice();
            if (GameBridge.getCookies() > brokerCost) {
                market.buyBroker();
                Overlay.log(`Stocks: Hired broker for $${brokerCost.toFixed(0)}`);
            }
        }

        market.goodsById.forEach(good => {
            const price = good.val;
            const id = good.id;
            const maxStock = market.getGoodMaxStock(good);

            // Initialize tracking if not exists
            if (!StockManager.history[id]) {
                StockManager.history[id] = [];
                StockManager.pricePatterns[id] = {
                    risingTrend: 0,
                    fallingTrend: 0,
                    volatility: 0,
                    patternHistory: []
                };
                StockManager.trendStrength[id] = 0;
                StockManager.volumeAnalysis[id] = {
                    recentTrades: [],
                    volumeTrend: 0
                };
            }

            // Update price history
            StockManager.history[id].push(price);
            if (StockManager.history[id].length > 20) StockManager.history[id].shift();

            // Advanced trend analysis
            StockManager._analyzeTrends(id, price);
            StockManager._analyzePatterns(id, price);
            StockManager._analyzeVolume(id, good);

            const prices = StockManager.history[id];
            const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
            const isRising = prices.length > 2 && prices[prices.length - 1] > prices[prices.length - 2];
            const isFalling = prices.length > 2 && prices[prices.length - 1] < prices[prices.length - 2];

            // Pattern recognition
            const patternData = StockManager.pricePatterns[id];
            const trendData = StockManager.trendStrength[id];

            // ADVANCED BUYING STRATEGY
            const buyThreshold = 10 + market.officeLevel * 5; // Scaling threshold

            // Pattern-based buying conditions
            const shouldBuy = StockManager._shouldBuyStock(id, price, good, isRising, isFalling, patternData);

            if (good.stock < maxStock && shouldBuy) {
                const amountToBuy = Math.min(maxStock - good.stock, Math.floor((GameBridge.getCookies() * 0.3) / price));
                if (amountToBuy > 0) {
                    market.buyGood(id, amountToBuy);
                    Overlay.log(`Stocks: Buying ${good.name} at $${price.toFixed(2)} (Pattern: ${StockManager._getPatternDescription(patternData)})`);
                    StockManager.volumeAnalysis[id].recentTrades.push({ type: 'buy', price: price, amount: amountToBuy, time: Date.now() });
                }
            }

            // ADVANCED SELLING STRATEGY
            const sellThreshold = 60 + market.officeLevel * 10;

            // Pattern-based selling conditions
            const shouldSell = StockManager._shouldSellStock(id, price, good, isRising, isFalling, patternData);

            if (good.stock > 0 && shouldSell) {
                market.sellGood(id, good.stock);
                Overlay.log(`Stocks: Selling ${good.name} at $${price.toFixed(2)} (Pattern: ${StockManager._getPatternDescription(patternData)})`);
                StockManager.volumeAnalysis[id].recentTrades.push({ type: 'sell', price: price, amount: good.stock, time: Date.now() });
            }

            // Clean up old trades
            if (StockManager.volumeAnalysis[id].recentTrades.length > 10) {
                StockManager.volumeAnalysis[id].recentTrades.shift();
            }
        });
    },

    _analyzeTrends: (id, currentPrice) => {
        const history = StockManager.history[id];
        if (history.length < 3) return;

        // Calculate moving averages
        const shortMA = history.slice(-5).reduce((a, b) => a + b, 0) / 5;
        const longMA = history.slice(-15).reduce((a, b) => a + b, 0) / 15;

        // Trend strength: difference between short and long MAs
        StockManager.trendStrength[id] = shortMA - longMA;

        // Update pattern data
        const patternData = StockManager.pricePatterns[id];
        if (currentPrice > history[history.length - 2]) {
            patternData.risingTrend++;
            patternData.fallingTrend = Math.max(0, patternData.fallingTrend - 0.5);
        } else {
            patternData.fallingTrend++;
            patternData.risingTrend = Math.max(0, patternData.risingTrend - 0.5);
        }

        // Calculate volatility
        const priceChanges = [];
        for (let i = 1; i < history.length; i++) {
            priceChanges.push(Math.abs(history[i] - history[i - 1]));
        }
        patternData.volatility = priceChanges.reduce((a, b) => a + b, 0) / priceChanges.length;

        // Store pattern history
        patternData.patternHistory.push({
            price: currentPrice,
            trend: currentPrice > history[history.length - 2] ? 'up' : 'down',
            volatility: patternData.volatility,
            time: Date.now()
        });

        if (patternData.patternHistory.length > 10) {
            patternData.patternHistory.shift();
        }
    },

    _analyzePatterns: (id, currentPrice) => {
        const history = StockManager.history[id];
        const patternData = StockManager.pricePatterns[id];

        if (history.length < 5) return;

        // Look for common patterns
        // 1. Head and Shoulders (reversal pattern)
        // 2. Double Bottom/Top (reversal pattern)
        // 3. Flags and Pennants (continuation patterns)

        // Simple pattern detection
        const recentPrices = history.slice(-5);
        const priceChanges = recentPrices.map((price, i, arr) => i > 0 ? price - arr[i - 1] : 0).slice(1);

        // Detect trend reversals
        const wasRising = recentPrices[0] < recentPrices[2];
        const nowFalling = recentPrices[2] > recentPrices[4];

        if (wasRising && nowFalling) {
            patternData.patternHistory.push({ pattern: 'reversal_down', strength: 0.8 });
        }

        const wasFalling = recentPrices[0] > recentPrices[2];
        const nowRising = recentPrices[2] < recentPrices[4];

        if (wasFalling && nowRising) {
            patternData.patternHistory.push({ pattern: 'reversal_up', strength: 0.8 });
        }
    },

    _analyzeVolume: (id, good) => {
        const volumeData = StockManager.volumeAnalysis[id];

        // Simple volume analysis based on our own trades
        const recentTrades = volumeData.recentTrades;

        if (recentTrades.length < 2) return;

        // Calculate recent volume trend
        const recentVolume = recentTrades.slice(-3).reduce((sum, trade) => sum + trade.amount, 0);
        const olderVolume = recentTrades.slice(0, 3).reduce((sum, trade) => sum + trade.amount, 0);

        volumeData.volumeTrend = recentVolume - olderVolume;

        // Volume confirms trend
        const priceHistory = StockManager.history[id];
        if (priceHistory.length >= 3) {
            const priceTrend = priceHistory[priceHistory.length - 1] - priceHistory[priceHistory.length - 3];
            if (priceTrend > 0 && volumeData.volumeTrend > 0) {
                // Rising price with increasing volume = strong uptrend
                StockManager.trendStrength[id] *= 1.2;
            } else if (priceTrend < 0 && volumeData.volumeTrend > 0) {
                // Falling price with increasing volume = strong downtrend
                StockManager.trendStrength[id] *= 1.2;
            }
        }
    },

    _shouldBuyStock: (id, price, good, isRising, isFalling, patternData) => {
        const buyThreshold = 10 + (GameBridge.getStocks().officeLevel || 0) * 5;

        // Basic conditions
        const isCheap = price < 5;
        const isAtSupport = price < buyThreshold && isRising;

        // Pattern-based conditions
        const hasStrongUptrend = StockManager.trendStrength[id] > 2;
        const hasReversalPattern = patternData.patternHistory.some(p => p.pattern === 'reversal_up');
        const lowVolatility = patternData.volatility < 1.5;
        const highVolatilityBottom = patternData.volatility > 3 && isFalling;

        // Volume conditions
        const volumeData = StockManager.volumeAnalysis[id];
        const hasVolumeConfirmation = volumeData.volumeTrend > 0;

        // Buy if:
        // 1. Very cheap (floor buying)
        // 2. At support with rising trend
        // 3. Strong uptrend with volume confirmation
        // 4. Reversal pattern detected
        // 5. High volatility bottom (potential reversal)
        return isCheap ||
            isAtSupport ||
            (hasStrongUptrend && hasVolumeConfirmation) ||
            hasReversalPattern ||
            highVolatilityBottom;
    },

    _shouldSellStock: (id, price, good, isRising, isFalling, patternData) => {
        const sellThreshold = 60 + (GameBridge.getStocks().officeLevel || 0) * 10;

        // Basic conditions
        const isExpensive = price > 100;
        const isAtResistance = price > sellThreshold && isFalling;

        // Pattern-based conditions
        const hasStrongDowntrend = StockManager.trendStrength[id] < -2;
        const hasReversalPattern = patternData.patternHistory.some(p => p.pattern === 'reversal_down');
        const highVolatilityTop = patternData.volatility > 3 && isRising;

        // Volume conditions
        const volumeData = StockManager.volumeAnalysis[id];
        const hasVolumeConfirmation = volumeData.volumeTrend > 0;

        // Sell if:
        // 1. Very expensive (peak selling)
        // 2. At resistance with falling trend
        // 3. Strong downtrend with volume confirmation
        // 4. Reversal pattern detected
        // 5. High volatility top (potential reversal)
        return isExpensive ||
            isAtResistance ||
            (hasStrongDowntrend && hasVolumeConfirmation) ||
            hasReversalPattern ||
            highVolatilityTop;
    },

    _getPatternDescription: (patternData) => {
        if (patternData.risingTrend > 3) return 'Strong Uptrend';
        if (patternData.fallingTrend > 3) return 'Strong Downtrend';
        if (patternData.volatility > 4) return 'High Volatility';
        if (patternData.volatility < 1) return 'Low Volatility';

        const recentPatterns = patternData.patternHistory.slice(-3);
        const reversalUp = recentPatterns.some(p => p.pattern === 'reversal_up');
        const reversalDown = recentPatterns.some(p => p.pattern === 'reversal_down');

        if (reversalUp) return 'Reversal Up';
        if (reversalDown) return 'Reversal Down';

        return 'Neutral';
    }
};