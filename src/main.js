import { World } from './world.js';
import { Renderer } from './renderer.js';
import { Player } from './player.js';
import { BLOCK, HOTBAR_BLOCKS, BLOCK_NAMES, BLOCK_COLORS } from './blocks.js';

const canvas = document.getElementById('world');
const coordsEl = document.getElementById('coords');
const fpsEl = document.getElementById('fps');
const messageEl = document.getElementById('message');
const hotbarEl = document.getElementById('hotbar');
const pauseEl = document.getElementById('pause');
const seedInput = document.getElementById('seed');
const generateBtn = document.getElementById('generate');
const playBtn = document.getElementById('play');

let world, renderer, player;
let locked = false;
let lastTime = 0;
let frameCount = 0;
let fpsTimer = 0;

const keys = {
  forward: false, backward: false, left: false, right: false,
  jump: false, crouch: false, sprint: false,
};

function init(seed) {
  world = new World(seed);
  if (!renderer) renderer = new Renderer(canvas);
  player = new Player(world);

  // Generate initial chunks
  world.updateChunks(0, 0);
  player.spawn();

  buildHotbar();
  updateHotbar();
}

function buildHotbar() {
  hotbarEl.innerHTML = '';
  HOTBAR_BLOCKS.forEach((block, i) => {
    const slot = document.createElement('div');
    slot.className = 'slot';
    slot.innerHTML = `
      <span class="slot-number">${i + 1 > 9 ? 0 : i + 1}</span>
      <div class="swatch" style="background:${BLOCK_COLORS[block]}"></div>
    `;
    slot.addEventListener('click', () => {
      player.selectedSlot = i;
      updateHotbar();
    });
    hotbarEl.appendChild(slot);
  });
}

function updateHotbar() {
  const slots = hotbarEl.querySelectorAll('.slot');
  slots.forEach((s, i) => s.classList.toggle('selected', i === player.selectedSlot));
}

function showMessage(text, duration = 2000) {
  messageEl.textContent = text;
  messageEl.classList.add('show');
  clearTimeout(messageEl._timer);
  messageEl._timer = setTimeout(() => messageEl.classList.remove('show'), duration);
}

// Input handling
function setupInput() {
  document.addEventListener('pointerlockchange', () => {
    locked = document.pointerLockElement === canvas;
    if (!locked) {
      pauseEl.classList.remove('hidden');
      Object.keys(keys).forEach(k => keys[k] = false);
    }
  });

  canvas.addEventListener('click', () => {
    if (!locked) canvas.requestPointerLock();
  });

  document.addEventListener('mousemove', (e) => {
    if (!locked) return;
    player.yaw += e.movementX * 0.002;
    player.pitch -= e.movementY * 0.002;
    player.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, player.pitch));
  });

  document.addEventListener('mousedown', (e) => {
    if (!locked) return;
    if (e.button === 0) {
      if (player.breakBlock()) {
        showMessage('Block broken');
      }
    } else if (e.button === 2) {
      const blockType = HOTBAR_BLOCKS[player.selectedSlot];
      if (player.placeBlock(blockType)) {
        showMessage(`Placed ${BLOCK_NAMES[blockType]}`);
      }
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  document.addEventListener('keydown', (e) => {
    if (!locked) return;
    switch (e.code) {
      case 'KeyW': keys.forward = true; break;
      case 'KeyS': keys.backward = true; break;
      case 'KeyA': keys.left = true; break;
      case 'KeyD': keys.right = true; break;
      case 'Space': keys.jump = true; e.preventDefault(); break;
      case 'ShiftLeft': case 'ShiftRight': keys.sprint = true; break;
      case 'ControlLeft': case 'ControlRight': keys.crouch = true; e.preventDefault(); break;
      case 'KeyF': player.flying = !player.flying; showMessage(player.flying ? 'Flying enabled' : 'Flying disabled'); break;
      case 'Digit1': case 'Digit2': case 'Digit3': case 'Digit4':
      case 'Digit5': case 'Digit6': case 'Digit7': case 'Digit8':
      case 'Digit9':
        player.selectedSlot = parseInt(e.code[5]) - 1;
        updateHotbar();
        break;
      case 'Digit0':
        player.selectedSlot = 9;
        updateHotbar();
        break;
    }
  });

  document.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'KeyW': keys.forward = false; break;
      case 'KeyS': keys.backward = false; break;
      case 'KeyA': keys.left = false; break;
      case 'KeyD': keys.right = false; break;
      case 'Space': keys.jump = false; break;
      case 'ShiftLeft': case 'ShiftRight': keys.sprint = false; break;
      case 'ControlLeft': case 'ControlRight': keys.crouch = false; break;
    }
  });

  document.addEventListener('wheel', (e) => {
    if (!locked) return;
    if (e.deltaY > 0) {
      player.selectedSlot = (player.selectedSlot + 1) % HOTBAR_BLOCKS.length;
    } else {
      player.selectedSlot = (player.selectedSlot - 1 + HOTBAR_BLOCKS.length) % HOTBAR_BLOCKS.length;
    }
    updateHotbar();
  });
}

// Game loop
function gameLoop(time) {
  requestAnimationFrame(gameLoop);

  const dt = Math.min((time - lastTime) / 1000, 0.1);
  lastTime = time;

  // FPS counter
  frameCount++;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    fpsEl.textContent = `${Math.round(frameCount / fpsTimer)} fps`;
    frameCount = 0;
    fpsTimer = 0;
  }

  if (locked) {
    player.update(dt, keys);
    world.updateChunks(player.x, player.z);
    coordsEl.textContent = `${Math.floor(player.x)}, ${Math.floor(player.y)}, ${Math.floor(player.z)}`;
  }

  const hit = locked ? player.raycast() : null;
  renderer.render(world, player.camera, [player.x, player.eyeY, player.z]);
  if (hit) renderer.renderHighlight(world, player.camera, hit.block);
}

// Pause menu
playBtn.addEventListener('click', () => {
  pauseEl.classList.add('hidden');
  canvas.requestPointerLock();
});

generateBtn.addEventListener('click', () => {
  const seed = seedInput.value.trim() || 'blockfield';
  init(seed);
  pauseEl.classList.add('hidden');
  canvas.requestPointerLock();
});

// Start
setupInput();
init('blockfield');
requestAnimationFrame(gameLoop);
