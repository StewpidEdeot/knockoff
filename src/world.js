import { createNoise, fbm2 } from './noise.js';
import { BLOCK, BLOCK_SOLID, BLOCK_TRANSPARENT } from './blocks.js';

export const CHUNK_SIZE = 16;
export const CHUNK_HEIGHT = 128;
export const SEA_LEVEL = 32;
export const RENDER_DISTANCE = 5;

export class World {
  constructor(seed) {
    this.seed = seed;
    this.noise = createNoise(seed);
    this.chunks = new Map();
    this.pendingMeshes = new Set();
  }

  key(cx, cz) {
    return `${cx},${cz}`;
  }

  getChunk(cx, cz) {
    return this.chunks.get(this.key(cx, cz));
  }

  getBlock(x, y, z) {
    if (y < 0 || y >= CHUNK_HEIGHT) return BLOCK.AIR;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz);
    if (!chunk) return BLOCK.AIR;
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    return chunk.blocks[lx + lz * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE];
  }

  setBlock(x, y, z, type) {
    if (y < 0 || y >= CHUNK_HEIGHT) return;
    const cx = Math.floor(x / CHUNK_SIZE);
    const cz = Math.floor(z / CHUNK_SIZE);
    const chunk = this.getChunk(cx, cz);
    if (!chunk) return;
    const lx = ((x % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const lz = ((z % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    chunk.blocks[lx + lz * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE] = type;
    chunk.dirty = true;

    // Mark neighboring chunks dirty if on edge
    if (lx === 0) this.markDirty(cx - 1, cz);
    if (lx === CHUNK_SIZE - 1) this.markDirty(cx + 1, cz);
    if (lz === 0) this.markDirty(cx, cz - 1);
    if (lz === CHUNK_SIZE - 1) this.markDirty(cx, cz + 1);
  }

  markDirty(cx, cz) {
    const chunk = this.getChunk(cx, cz);
    if (chunk) chunk.dirty = true;
  }

  isSolid(x, y, z) {
    const b = this.getBlock(x, y, z);
    return BLOCK_SOLID[b];
  }

  isTransparent(x, y, z) {
    const b = this.getBlock(x, y, z);
    return BLOCK_TRANSPARENT[b] ?? false;
  }

  generateChunk(cx, cz) {
    const key = this.key(cx, cz);
    if (this.chunks.has(key)) return this.chunks.get(key);

    const blocks = new Uint8Array(CHUNK_SIZE * CHUNK_SIZE * CHUNK_HEIGHT);
    const ox = cx * CHUNK_SIZE;
    const oz = cz * CHUNK_SIZE;

    for (let lx = 0; lx < CHUNK_SIZE; lx++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const wx = ox + lx;
        const wz = oz + lz;

        // Multi-octave terrain height
        const baseHeight = fbm2(this.noise, wx * 0.005, wz * 0.005, 4) * 0.5 + 0.5;
        const detail = fbm2(this.noise, wx * 0.02, wz * 0.02, 3) * 0.3;
        const mountain = Math.max(0, fbm2(this.noise, wx * 0.003 + 100, wz * 0.003 + 100, 5)) * 0.6;

        const height = Math.floor(SEA_LEVEL + (baseHeight + detail + mountain) * 30);
        const clampedHeight = Math.min(height, CHUNK_HEIGHT - 1);

        for (let y = 0; y <= clampedHeight; y++) {
          let block;
          if (y === 0) {
            block = BLOCK.BEDROCK;
          } else if (y < clampedHeight - 4) {
            block = BLOCK.STONE;
            // Ore generation
            const oreNoise = this.noise.simplex3(wx * 0.1, y * 0.1, wz * 0.1);
            if (oreNoise > 0.7 && y < SEA_LEVEL - 5) block = BLOCK.COAL_ORE;
            if (oreNoise > 0.8 && y < SEA_LEVEL - 15) block = BLOCK.IRON_ORE;
          } else if (y < clampedHeight) {
            block = clampedHeight > SEA_LEVEL + 8 ? BLOCK.SNOW : BLOCK.DIRT;
          } else {
            // Surface block
            if (clampedHeight <= SEA_LEVEL) {
              block = BLOCK.SAND;
            } else if (clampedHeight > SEA_LEVEL + 8) {
              block = BLOCK.SNOW;
            } else {
              block = BLOCK.GRASS;
            }
          }
          blocks[lx + lz * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE] = block;
        }

        // Water fill
        for (let y = clampedHeight + 1; y <= SEA_LEVEL; y++) {
          blocks[lx + lz * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE] = BLOCK.WATER;
        }
      }
    }

    // Tree generation
    for (let lx = 2; lx < CHUNK_SIZE - 2; lx++) {
      for (let lz = 2; lz < CHUNK_SIZE - 2; lz++) {
        const wx = ox + lx;
        const wz = oz + lz;
        const treeNoise = this.noise.simplex2(wx * 0.5, wz * 0.5);
        if (treeNoise > 0.75) {
          // Find surface
          let surfaceY = -1;
          for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
            const b = blocks[lx + lz * CHUNK_SIZE + y * CHUNK_SIZE * CHUNK_SIZE];
            if (b === BLOCK.GRASS || b === BLOCK.DIRT) {
              surfaceY = y;
              break;
            }
          }
          if (surfaceY > SEA_LEVEL && surfaceY < CHUNK_HEIGHT - 10) {
            this.placeTree(blocks, lx, surfaceY + 1, lz);
          }
        }
      }
    }

    const chunk = { blocks, dirty: true, mesh: null };
    this.chunks.set(key, chunk);
    return chunk;
  }

  placeTree(blocks, lx, baseY, lz) {
    const trunkHeight = 4 + Math.floor((this.noise.simplex2(lx * 0.7, lz * 0.7) + 1) * 1.5);
    // Trunk
    for (let y = 0; y < trunkHeight; y++) {
      const by = baseY + y;
      if (by < CHUNK_HEIGHT && lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) {
        blocks[lx + lz * CHUNK_SIZE + by * CHUNK_SIZE * CHUNK_SIZE] = BLOCK.WOOD;
      }
    }
    // Leaves
    const leafBase = baseY + trunkHeight - 1;
    for (let dy = 0; dy < 4; dy++) {
      const radius = dy < 2 ? 2 : 1;
      for (let dx = -radius; dx <= radius; dx++) {
        for (let dz = -radius; dz <= radius; dz++) {
          if (dx === 0 && dz === 0 && dy < 2) continue; // trunk
          const nx = lx + dx;
          const nz = lz + dz;
          const ny = leafBase + dy;
          if (nx >= 0 && nx < CHUNK_SIZE && nz >= 0 && nz < CHUNK_SIZE && ny < CHUNK_HEIGHT) {
            if (Math.abs(dx) + Math.abs(dz) < radius + 2) {
              const idx = nx + nz * CHUNK_SIZE + ny * CHUNK_SIZE * CHUNK_SIZE;
              if (blocks[idx] === BLOCK.AIR) blocks[idx] = BLOCK.LEAVES;
            }
          }
        }
      }
    }
  }

  updateChunks(playerX, playerZ) {
    const pcx = Math.floor(playerX / CHUNK_SIZE);
    const pcz = Math.floor(playerZ / CHUNK_SIZE);

    // Generate needed chunks
    for (let dx = -RENDER_DISTANCE; dx <= RENDER_DISTANCE; dx++) {
      for (let dz = -RENDER_DISTANCE; dz <= RENDER_DISTANCE; dz++) {
        if (dx * dx + dz * dz > RENDER_DISTANCE * RENDER_DISTANCE) continue;
        this.generateChunk(pcx + dx, pcz + dz);
      }
    }

    // Unload far chunks
    for (const [key, chunk] of this.chunks) {
      const [cx, cz] = key.split(',').map(Number);
      if (Math.abs(cx - pcx) > RENDER_DISTANCE + 2 || Math.abs(cz - pcz) > RENDER_DISTANCE + 2) {
        this.chunks.delete(key);
      }
    }
  }
}
