import { BLOCK, BLOCK_SOLID } from './blocks.js';
import { CHUNK_HEIGHT } from './world.js';

const GRAVITY = 28;
const JUMP_VEL = 9;
const PLAYER_HEIGHT = 1.7;
const PLAYER_WIDTH = 0.3;
const EYE_HEIGHT = 1.6;
const REACH = 6;

export class Player {
  constructor(world) {
    this.world = world;
    this.x = 0;
    this.y = 50;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.sprinting = false;
    this.crouching = false;
    this.selectedSlot = 0;
    this.flying = false;
  }

  get eyeX() { return this.x; }
  get eyeY() { return this.y + EYE_HEIGHT; }
  get eyeZ() { return this.z; }

  get camera() {
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    return {
      eye: [this.eyeX, this.eyeY, this.eyeZ],
      target: [this.eyeX + cp * sy, this.eyeY + sp, this.eyeZ - cp * cy],
      up: [0, 1, 0],
    };
  }

  get forward() {
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);
    return [sy, 0, -cy];
  }

  get right() {
    const f = this.forward;
    return [f[2], 0, -f[0]];
  }

  update(dt, keys) {
    this.sprinting = keys.sprint;
    this.crouching = keys.crouch;
    const speed = this.sprinting ? 8 : this.crouching ? 2 : 4.5;
    const flySpeed = this.sprinting ? 20 : 10;

    let mx = 0, mz = 0, my = 0;
    const fwd = this.forward;
    const rgt = this.right;

    if (keys.forward) { mx += fwd[0]; mz += fwd[2]; }
    if (keys.backward) { mx -= fwd[0]; mz -= fwd[2]; }
    if (keys.left) { mx -= rgt[0]; mz -= rgt[2]; }
    if (keys.right) { mx += rgt[0]; mz += rgt[2]; }

    // Normalize horizontal movement
    const len = Math.sqrt(mx * mx + mz * mz);
    if (len > 0) { mx /= len; mz /= len; }

    if (this.flying) {
      if (keys.jump) my = 1;
      if (keys.crouch) my = -1;
      this.vx = mx * flySpeed;
      this.vy = my * flySpeed;
      this.vz = mz * flySpeed;
    } else {
      this.vx = mx * speed;
      this.vz = mz * speed;

      if (keys.jump && this.onGround) {
        this.vy = JUMP_VEL;
        this.onGround = false;
      }

      this.vy -= GRAVITY * dt;
    }

    // Move with collision
    this.moveWithCollision(dt);

    // Prevent falling into void
    if (this.y < -10) {
      this.y = 80;
      this.vy = 0;
    }
  }

  moveWithCollision(dt) {
    const steps = 3;
    const sdt = dt / steps;

    for (let s = 0; s < steps; s++) {
      // X axis
      const nx = this.x + this.vx * sdt;
      if (!this.collides(nx, this.y, this.z)) {
        this.x = nx;
      } else {
        this.vx = 0;
      }

      // Z axis
      const nz = this.z + this.vz * sdt;
      if (!this.collides(this.x, this.y, nz)) {
        this.z = nz;
      } else {
        this.vz = 0;
      }

      // Y axis
      const ny = this.y + this.vy * sdt;
      if (!this.collides(this.x, ny, this.z)) {
        this.y = ny;
        this.onGround = false;
      } else {
        if (this.vy < 0) this.onGround = true;
        this.vy = 0;
      }
    }
  }

  collides(x, y, z) {
    const w = PLAYER_WIDTH;
    for (let dy = 0; dy < PLAYER_HEIGHT; dy += 0.5) {
      const by = Math.floor(y + dy);
      if (
        this.world.isSolid(Math.floor(x - w), by, Math.floor(z - w)) ||
        this.world.isSolid(Math.floor(x + w), by, Math.floor(z - w)) ||
        this.world.isSolid(Math.floor(x - w), by, Math.floor(z + w)) ||
        this.world.isSolid(Math.floor(x + w), by, Math.floor(z + w))
      ) {
        return true;
      }
    }
    // Check top of head
    const topY = Math.floor(y + PLAYER_HEIGHT);
    if (
      this.world.isSolid(Math.floor(x - w), topY, Math.floor(z - w)) ||
      this.world.isSolid(Math.floor(x + w), topY, Math.floor(z - w)) ||
      this.world.isSolid(Math.floor(x - w), topY, Math.floor(z + w)) ||
      this.world.isSolid(Math.floor(x + w), topY, Math.floor(z + w))
    ) {
      return true;
    }
    return false;
  }

  // Raycast for block selection
  raycast() {
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const cy = Math.cos(this.yaw);
    const sy = Math.sin(this.yaw);

    const dx = cp * sy;
    const dy = sp;
    const dz = -cp * cy;

    let x = this.eyeX;
    let y = this.eyeY;
    let z = this.eyeZ;

    let prevX = Math.floor(x);
    let prevY = Math.floor(y);
    let prevZ = Math.floor(z);

    const step = 0.05;
    for (let t = 0; t < REACH; t += step) {
      x = this.eyeX + dx * t;
      y = this.eyeY + dy * t;
      z = this.eyeZ + dz * t;

      const bx = Math.floor(x);
      const by = Math.floor(y);
      const bz = Math.floor(z);

      if (bx !== prevX || by !== prevY || bz !== prevZ) {
        const block = this.world.getBlock(bx, by, bz);
        if (block !== BLOCK.AIR && block !== BLOCK.WATER) {
          return {
            block: { x: bx, y: by, z: bz },
            normal: { x: prevX - bx, y: prevY - by, z: prevZ - bz },
            type: block,
          };
        }
        prevX = bx;
        prevY = by;
        prevZ = bz;
      }
    }
    return null;
  }

  breakBlock() {
    const hit = this.raycast();
    if (hit && hit.type !== BLOCK.BEDROCK) {
      this.world.setBlock(hit.block.x, hit.block.y, hit.block.z, BLOCK.AIR);
      return true;
    }
    return false;
  }

  placeBlock(blockType) {
    const hit = this.raycast();
    if (!hit) return false;

    const px = hit.block.x + hit.normal.x;
    const py = hit.block.y + hit.normal.y;
    const pz = hit.block.z + hit.normal.z;

    // Don't place inside player
    const dx = px + 0.5 - this.x;
    const dy = py + 0.5 - (this.y + 0.9);
    const dz = pz + 0.5 - this.z;
    if (Math.abs(dx) < 0.8 && Math.abs(dz) < 0.8 && dy > -1.8 && dy < 0.2) return false;

    const targetBlock = this.world.getBlock(px, py, pz);
    if (targetBlock === BLOCK.AIR || targetBlock === BLOCK.WATER) {
      this.world.setBlock(px, py, pz, blockType);
      return true;
    }
    return false;
  }

  spawn() {
    // Find a safe spawn point
    for (let y = CHUNK_HEIGHT - 1; y >= 0; y--) {
      if (this.world.isSolid(0, y, 0)) {
        this.x = 0.5;
        this.y = y + 1;
        this.z = 0.5;
        return;
      }
    }
    this.x = 0.5;
    this.y = 50;
    this.z = 0.5;
  }
}
