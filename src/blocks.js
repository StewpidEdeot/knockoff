// Block type definitions

export const BLOCK = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  SAND: 4,
  WATER: 5,
  WOOD: 6,
  LEAVES: 7,
  SNOW: 8,
  BEDROCK: 9,
  COAL_ORE: 10,
  IRON_ORE: 11,
  PLANKS: 12,
  COBBLESTONE: 13,
  GLASS: 14,
  BRICK: 15,
};

export const BLOCK_NAMES = {
  [BLOCK.GRASS]: 'Grass',
  [BLOCK.DIRT]: 'Dirt',
  [BLOCK.STONE]: 'Stone',
  [BLOCK.SAND]: 'Sand',
  [BLOCK.WOOD]: 'Wood',
  [BLOCK.LEAVES]: 'Leaves',
  [BLOCK.SNOW]: 'Snow',
  [BLOCK.COAL_ORE]: 'Coal Ore',
  [BLOCK.IRON_ORE]: 'Iron Ore',
  [BLOCK.PLANKS]: 'Planks',
  [BLOCK.COBBLESTONE]: 'Cobblestone',
  [BLOCK.GLASS]: 'Glass',
  [BLOCK.BRICK]: 'Brick',
};

// Texture atlas indices: [top, side, bottom]
export const BLOCK_FACES = {
  [BLOCK.GRASS]: [0, 1, 2],
  [BLOCK.DIRT]: [2, 2, 2],
  [BLOCK.STONE]: [3, 3, 3],
  [BLOCK.SAND]: [4, 4, 4],
  [BLOCK.WATER]: [5, 5, 5],
  [BLOCK.WOOD]: [7, 6, 7],
  [BLOCK.LEAVES]: [8, 8, 8],
  [BLOCK.SNOW]: [9, 9, 9],
  [BLOCK.BEDROCK]: [10, 10, 10],
  [BLOCK.COAL_ORE]: [11, 11, 11],
  [BLOCK.IRON_ORE]: [12, 12, 12],
  [BLOCK.PLANKS]: [13, 13, 13],
  [BLOCK.COBBLESTONE]: [14, 14, 14],
  [BLOCK.GLASS]: [15, 15, 15],
  [BLOCK.BRICK]: [16, 16, 16],
};

export const BLOCK_SOLID = {
  [BLOCK.AIR]: false,
  [BLOCK.GRASS]: true,
  [BLOCK.DIRT]: true,
  [BLOCK.STONE]: true,
  [BLOCK.SAND]: true,
  [BLOCK.WATER]: false,
  [BLOCK.WOOD]: true,
  [BLOCK.LEAVES]: true,
  [BLOCK.SNOW]: true,
  [BLOCK.BEDROCK]: true,
  [BLOCK.COAL_ORE]: true,
  [BLOCK.IRON_ORE]: true,
  [BLOCK.PLANKS]: true,
  [BLOCK.COBBLESTONE]: true,
  [BLOCK.GLASS]: true,
  [BLOCK.BRICK]: true,
};

export const BLOCK_TRANSPARENT = {
  [BLOCK.AIR]: true,
  [BLOCK.WATER]: true,
  [BLOCK.GLASS]: true,
  [BLOCK.LEAVES]: true,
};

export const HOTBAR_BLOCKS = [
  BLOCK.GRASS, BLOCK.DIRT, BLOCK.STONE, BLOCK.COBBLESTONE,
  BLOCK.SAND, BLOCK.WOOD, BLOCK.PLANKS, BLOCK.BRICK,
  BLOCK.GLASS, BLOCK.LEAVES, BLOCK.SNOW, BLOCK.COAL_ORE,
  BLOCK.IRON_ORE,
];

// Colors for hotbar swatches (CSS)
export const BLOCK_COLORS = {
  [BLOCK.GRASS]: '#5d9b3a',
  [BLOCK.DIRT]: '#8b6a3e',
  [BLOCK.STONE]: '#8a8a8a',
  [BLOCK.SAND]: '#d4c57c',
  [BLOCK.WATER]: '#3a7ec8',
  [BLOCK.WOOD]: '#7a5230',
  [BLOCK.LEAVES]: '#3d7a1c',
  [BLOCK.SNOW]: '#eef4f8',
  [BLOCK.BEDROCK]: '#3a3a3a',
  [BLOCK.COAL_ORE]: '#5a5a5a',
  [BLOCK.IRON_ORE]: '#b8a07a',
  [BLOCK.PLANKS]: '#b8935a',
  [BLOCK.COBBLESTONE]: '#7a7a7a',
  [BLOCK.GLASS]: '#c8e8f8',
  [BLOCK.BRICK]: '#9a4a3a',
};
