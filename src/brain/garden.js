import { GameBridge } from '../core/bridge.js';
import { Overlay } from '../ui/overlay.js';

/**
 * Garden.js
 * Manages the Garden Minigame: Auto-Harvest and Auto-Plant.
 */
export const GardenManager = {
    tick: () => {
        if (!GameBridge.isReady()) return;

        const garden = GameBridge.getGarden();
        if (!garden) return;

        // Buff Scanning for Soil Control
        const buffs = GameBridge.getBuffs();
        let hasCombo = false;
        for (let i in buffs) {
            if (buffs[i].name === 'Frenzy' || buffs[i].name === 'Click frenzy') hasCombo = true;
        }

        // Soil Management
        // 0=dirt, 1=fertilizer, 2=clay, 3=pebbles, 4=woodchips
        if (hasCombo && garden.soil !== 2) {
            const clay = garden.soils['clay'];
            if (clay && garden.nextSoil <= Date.now()) {
                garden.soil = clay.id;
                Overlay.log("Garden: Switched to Clay for longer buffs.");
            }
        } else if (!hasCombo && garden.soil !== 1) {
            const fertilizer = garden.soils['fertilizer'];
            if (fertilizer && garden.nextSoil <= Date.now()) {
                garden.soil = fertilizer.id;
                Overlay.log("Garden: Switched to Fertilizer for faster growth.");
            }
        }

        const whiskerbloom = garden.plants['whiskerbloom'];
        const wheat = garden.plants['bakersWheat'];
        const clover = garden.plants['goldenClover'];
        const thumbcorn = garden.plants['thumbcorn'];
        const cronerice = garden.plants['cronerice'];
        const queenbeet = garden.plants['queenbeet'];
        const duketater = garden.plants['duketater'];
        const shimmerlily = garden.plants['shimmerlily'];
        const elderwort = garden.plants['elderwort'];
        const bakeberry = garden.plants['bakeberry'];
        const chocoroot = garden.plants['chocoroot'];
        const whiteChocoroot = garden.plants['white chocoroot'];
        const whiteMildew = garden.plants['white mildew'];

        // Enhanced Plant Priority System
        const plantPriority = [
            // Tier 1: Rare mutations with special effects
            { plant: whiteChocoroot, priority: 10, reason: "White chocoroot - rare mutation" },
            { plant: whiteMildew, priority: 10, reason: "White mildew - rare mutation" },
            { plant: shimmerlily, priority: 9, reason: "Shimmerlily - golden cookie effect" },
            { plant: elderwort, priority: 9, reason: "Elderwort - wrinkler effect" },

            // Tier 2: High-value plants
            { plant: queenbeet, priority: 8, reason: "Queenbeet - high CpS" },
            { plant: duketater, priority: 8, reason: "Duketater - high CpS" },
            { plant: bakeberry, priority: 7, reason: "Bakeberry - cookie production" },
            { plant: chocoroot, priority: 7, reason: "Chocoroot - cookie production" },

            // Tier 3: Standard high-value plants
            { plant: cronerice, priority: 6, reason: "Cronerice - high value" },
            { plant: thumbcorn, priority: 6, reason: "Thumbcorn - high value" },
            { plant: clover, priority: 5, reason: "Golden clover - luck" },
            { plant: whiskerbloom, priority: 5, reason: "Whiskerbloom - milk" },

            // Tier 4: Basic plants
            { plant: wheat, priority: 4, reason: "Baker's wheat - basic" }
        ];

        // Count existing plants for mutation strategy
        const plantCounts = {};
        let emptyTiles = 0;

        // First pass: Count plants and harvest mature ones
        for (let y = 0; y < garden.plot.length; y++) {
            for (let x = 0; x < garden.plot[y].length; x++) {
                const tile = garden.plot[y][x];
                const plantId = tile[0];

                if (plantId > 0) {
                    const age = tile[1];
                    const plantData = garden.plantsById[plantId - 1];

                    // Count plants for mutation strategy
                    if (!plantCounts[plantData.name]) plantCounts[plantData.name] = 0;
                    plantCounts[plantData.name]++;

                    // Harvest if mature
                    if (age >= plantData.mature) {
                        GameBridge.harvestPlant(y, x);
                        Overlay.log(`Garden: Harvested mature ${plantData.name}`);
                    }
                } else {
                    emptyTiles++;
                }
            }
        }

        // Second pass: Planting strategy with mutation optimization
        for (let y = 0; y < garden.plot.length; y++) {
            for (let x = 0; x < garden.plot[y].length; x++) {
                const tile = garden.plot[y][x];
                const plantId = tile[0];

                if (plantId === 0) { // Empty tile
                    // Mutation Strategy: Plant near existing plants to encourage mutations
                    const adjacentPlants = this.getAdjacentPlants(garden, y, x);

                    // Find best plant to plant based on priority and mutation potential
                    for (const { plant, priority, reason } of plantPriority) {
                        if (plant && plant.unlocked) {
                            // Check if we should plant this based on mutation strategy
                            if (this.shouldPlantForMutation(plant, adjacentPlants, plantCounts)) {
                                GameBridge.plantSeed(plant.id, y, x);
                                Overlay.log(`Garden: Planted ${plant.name} (Priority: ${priority} - ${reason})`);
                                break;
                            }
                        }
                    }
                }
            }
        }

        // Special handling for rare mutations
        this.handleRareMutations(garden, plantCounts);
    },

    getAdjacentPlants: (garden, y, x) => {
        const adjacent = [];
        const directions = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];

        for (const [dy, dx] of directions) {
            const ny = y + dy;
            const nx = x + dx;
            if (ny >= 0 && ny < garden.plot.length && nx >= 0 && nx < garden.plot[ny].length) {
                const tile = garden.plot[ny][nx];
                if (tile[0] > 0) {
                    const plantData = garden.plantsById[tile[0] - 1];
                    adjacent.push(plantData.name);
                }
            }
        }

        return adjacent;
    },

    shouldPlantForMutation: (plant, adjacentPlants, plantCounts) => {
        // Mutation strategy: Plant near compatible plants
        const mutationPairs = {
            'bakeberry': ['chocoroot', 'queenbeet'],
            'chocoroot': ['bakeberry', 'duketater'],
            'queenbeet': ['bakeberry', 'elderwort'],
            'duketater': ['chocoroot', 'shimmerlily'],
            'elderwort': ['queenbeet', 'white mildew'],
            'shimmerlily': ['duketater', 'white chocoroot'],
            'white mildew': ['elderwort'],
            'white chocoroot': ['shimmerlily']
        };

        const plantName = plant.name.toLowerCase();

        // Check if this plant can mutate with adjacent plants
        if (mutationPairs[plantName]) {
            for (const adjacentPlant of adjacentPlants) {
                if (mutationPairs[plantName].includes(adjacentPlant.toLowerCase())) {
                    // Don't overplant - keep diversity
                    if (!plantCounts[plant.name] || plantCounts[plant.name] < 4) {
                        return true;
                    }
                }
            }
        }

        // Default: plant if we don't have too many of this type
        return !plantCounts[plant.name] || plantCounts[plant.name] < 6;
    },

    handleRareMutations: (garden, plantCounts) => {
        // Look for opportunities to create rare mutations
        const mutationOpportunities = [
            {
                name: 'white chocoroot',
                requires: ['shimmerlily', 'chocoroot'],
                minEach: 2
            },
            {
                name: 'white mildew',
                requires: ['elderwort', 'bakeberry'],
                minEach: 2
            }
        ];

        for (const opp of mutationOpportunities) {
            let hasRequirements = true;
            for (const req of opp.requires) {
                if (!plantCounts[req] || plantCounts[req] < opp.minEach) {
                    hasRequirements = false;
                    break;
                }
            }

            if (hasRequirements && (!plantCounts[opp.name] || plantCounts[opp.name] < 2)) {
                // Find empty tiles near the required plants
                for (let y = 0; y < garden.plot.length; y++) {
                    for (let x = 0; x < garden.plot[y].length; x++) {
                        const tile = garden.plot[y][x];
                        if (tile[0] === 0) { // Empty tile
                            const adjacentPlants = this.getAdjacentPlants(garden, y, x);
                            let hasAdjacentReqs = false;

                            for (const req of opp.requires) {
                                if (adjacentPlants.includes(req)) {
                                    hasAdjacentReqs = true;
                                    break;
                                }
                            }

                            if (hasAdjacentReqs) {
                                // Plant the missing component to encourage mutation
                                const missingPlant = opp.requires.find(req => !adjacentPlants.includes(req));
                                if (missingPlant) {
                                    const plant = garden.plants[missingPlant];
                                    if (plant && plant.unlocked) {
                                        GameBridge.plantSeed(plant.id, y, x);
                                        Overlay.log(`Garden: Planting ${missingPlant} to encourage ${opp.name} mutation`);
                                        return;
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
};