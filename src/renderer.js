import { BLOCK, BLOCK_FACES, BLOCK_TRANSPARENT } from './blocks.js';
import { CHUNK_SIZE, CHUNK_HEIGHT, RENDER_DISTANCE } from './world.js';

const ATLAS_SIZE = 4;
const TEX_SIZE = 16;
const TEX_PX = TEX_SIZE * ATLAS_SIZE;

// Face definitions: [normal, vertices (4x position), uv face]
// Each face: normal direction, 4 vertex offsets, texture face index (0=top,1=side,2=bottom)
const FACES = [
  { dir: [0, 1, 0], corners: [[0,1,0],[1,1,0],[1,1,1],[0,1,1]], face: 0 },   // top
  { dir: [0,-1, 0], corners: [[0,0,1],[1,0,1],[1,0,0],[0,0,0]], face: 2 },   // bottom
  { dir: [1, 0, 0], corners: [[1,0,0],[1,1,0],[1,1,1],[1,0,1]], face: 1 },   // right
  { dir: [-1,0, 0], corners: [[0,0,1],[0,1,1],[0,1,0],[0,0,0]], face: 1 },   // left
  { dir: [0, 0, 1], corners: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]], face: 1 },   // front
  { dir: [0, 0,-1], corners: [[1,0,0],[0,0,0],[0,1,0],[1,1,0]], face: 1 },   // back
];

// Ambient occlusion per face direction
const FACE_AO = [1.0, 0.5, 0.7, 0.7, 0.8, 0.8];

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) throw new Error('WebGL not supported');
    this.gl = gl;

    // Enable Uint32 index buffers
    const ext = gl.getExtension('OES_element_index_uint');

    this.resize();
    window.addEventListener('resize', () => this.resize());

    this.setupShaders();
    this.setupTextures();
    this.setupBuffers();
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = this.canvas.clientWidth * dpr;
    this.canvas.height = this.canvas.clientHeight * dpr;
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.aspect = this.canvas.clientWidth / this.canvas.clientHeight;
  }

  setupShaders() {
    const gl = this.gl;

    const vsSource = `
      attribute vec3 aPos;
      attribute vec2 aUV;
      attribute float aLight;
      attribute float aFog;

      uniform mat4 uProj;
      uniform mat4 uView;

      varying vec2 vUV;
      varying float vLight;
      varying float vFog;

      void main() {
        gl_Position = uProj * uView * vec4(aPos, 1.0);
        vUV = aUV;
        vLight = aLight;
        vFog = aFog;
      }
    `;

    const fsSource = `
      precision mediump float;

      varying vec2 vUV;
      varying float vLight;
      varying float vFog;

      uniform sampler2D uAtlas;

      void main() {
        vec4 tex = texture2D(uAtlas, vUV);
        if (tex.a < 0.5) discard;
        vec3 color = tex.rgb * vLight;
        vec3 fogColor = vec3(0.51, 0.72, 0.85);
        gl_FragColor = vec4(mix(color, fogColor, vFog), tex.a);
      }
    `;

    const vs = this.compileShader(gl.VERTEX_SHADER, vsSource);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, fsSource);

    this.program = gl.createProgram();
    gl.attachShader(this.program, vs);
    gl.attachShader(this.program, fs);
    gl.linkProgram(this.program);

    this.aPos = gl.getAttribLocation(this.program, 'aPos');
    this.aUV = gl.getAttribLocation(this.program, 'aUV');
    this.aLight = gl.getAttribLocation(this.program, 'aLight');
    this.aFog = gl.getAttribLocation(this.program, 'aFog');
    this.uProj = gl.getUniformLocation(this.program, 'uProj');
    this.uView = gl.getUniformLocation(this.program, 'uView');
    this.uAtlas = gl.getUniformLocation(this.program, 'uAtlas');
  }

  compileShader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  setupTextures() {
    const gl = this.gl;
    const canvas = document.createElement('canvas');
    canvas.width = TEX_PX;
    canvas.height = TEX_PX;
    const ctx = canvas.getContext('2d');

    // Generate texture atlas procedurally
    this.generateAtlas(ctx, ATLAS_SIZE, TEX_SIZE);

    this.texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  generateAtlas(ctx, cols, size) {
    const textures = this.generateTextures(size);
    for (let i = 0; i < textures.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      ctx.putImageData(textures[i], col * size, row * size);
    }
  }

  generateTextures(size) {
    const textures = [];
    // Index 0: Grass top
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 13 + y * 7);
      const g = 100 + r * 60;
      return [50 + r * 20, g, 30 + r * 15, 255];
    }));
    // Index 1: Grass side
    textures.push(this.makeTexture(size, (x, y) => {
      if (y < 4) {
        const r = this.pseudoRandom(x * 13 + y * 7);
        return [50 + r * 20, 100 + r * 60, 30 + r * 15, 255];
      }
      const r = this.pseudoRandom(x * 11 + y * 5);
      return [120 + r * 30, 85 + r * 20, 50 + r * 15, 255];
    }));
    // Index 2: Dirt
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 11 + y * 5);
      return [120 + r * 30, 85 + r * 20, 50 + r * 15, 255];
    }));
    // Index 3: Stone
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 17 + y * 13);
      const v = 110 + r * 40;
      return [v, v, v, 255];
    }));
    // Index 4: Sand
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 7 + y * 11);
      return [200 + r * 30, 185 + r * 25, 130 + r * 20, 255];
    }));
    // Index 5: Water
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 3 + y * 5);
      return [40 + r * 20, 100 + r * 30, 180 + r * 30, 180];
    }));
    // Index 6: Wood side (bark)
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 3 + y * 17);
      const stripe = (y % 4 < 2) ? 10 : 0;
      return [90 + r * 20 + stripe, 65 + r * 15 + stripe, 35 + r * 10, 255];
    }));
    // Index 7: Wood top (rings)
    textures.push(this.makeTexture(size, (x, y) => {
      const cx = x - size / 2, cy = y - size / 2;
      const dist = Math.sqrt(cx * cx + cy * cy);
      const ring = Math.sin(dist * 1.5) * 0.5 + 0.5;
      const r = this.pseudoRandom(x * 5 + y * 3) * 0.3;
      const v = 140 + ring * 30 + r * 20;
      return [v, v * 0.75, v * 0.45, 255];
    }));
    // Index 8: Leaves
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 19 + y * 23);
      if (r > 0.7) return [0, 0, 0, 0]; // holes
      return [30 + r * 40, 90 + r * 50, 20 + r * 20, 200];
    }));
    // Index 9: Snow
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 7 + y * 3);
      const v = 230 + r * 25;
      return [v, v, v + 2, 255];
    }));
    // Index 10: Bedrock
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 23 + y * 19);
      const v = 30 + r * 40;
      return [v, v, v, 255];
    }));
    // Index 11: Coal ore
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 17 + y * 13);
      const v = 110 + r * 40;
      const ore = this.pseudoRandom(x * 31 + y * 37);
      if (ore > 0.7) return [30, 30, 30, 255];
      return [v, v, v, 255];
    }));
    // Index 12: Iron ore
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 17 + y * 13);
      const v = 110 + r * 40;
      const ore = this.pseudoRandom(x * 29 + y * 41);
      if (ore > 0.7) return [180 + ore * 40, 150 + ore * 30, 100, 255];
      return [v, v, v, 255];
    }));
    // Index 13: Planks
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 3 + y * 7);
      const plank = (x % 4 === 0) ? -15 : 0;
      return [170 + r * 20 + plank, 130 + r * 15 + plank, 75 + r * 10 + plank, 255];
    }));
    // Index 14: Cobblestone
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 31 + y * 17);
      const v = 90 + r * 50;
      const edge = ((x + y * 3) % 5 === 0) ? -20 : 0;
      return [v + edge, v + edge, v + edge, 255];
    }));
    // Index 15: Glass
    textures.push(this.makeTexture(size, (x, y) => {
      const edge = (x === 0 || y === 0 || x === size - 1 || y === size - 1) ? 1 : 0;
      if (edge) return [180, 210, 230, 200];
      return [200, 225, 240, 40];
    }));
    // Index 16: Brick
    textures.push(this.makeTexture(size, (x, y) => {
      const r = this.pseudoRandom(x * 7 + y * 13);
      const row = Math.floor(y / 4);
      const offset = (row % 2) * 4;
      const isMortar = (y % 4 === 0) || ((x + offset) % 8 === 0);
      if (isMortar) return [180, 175, 165, 255];
      return [160 + r * 30, 70 + r * 20, 55 + r * 15, 255];
    }));

    return textures;
  }

  pseudoRandom(n) {
    const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  makeTexture(size, colorFn) {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const [r, g, b, a] = colorFn(x, y);
        const i = (y * size + x) * 4;
        data[i] = Math.max(0, Math.min(255, r));
        data[i + 1] = Math.max(0, Math.min(255, g));
        data[i + 2] = Math.max(0, Math.min(255, b));
        data[i + 3] = Math.max(0, Math.min(255, a));
      }
    }
    return new ImageData(data, size, size);
  }

  setupBuffers() {
    const gl = this.gl;
    this.vao = {
      pos: gl.createBuffer(),
      uv: gl.createBuffer(),
      light: gl.createBuffer(),
      fog: gl.createBuffer(),
      index: gl.createBuffer(),
    };
  }

  buildChunkMesh(world, cx, cz, playerPos) {
    const chunk = world.getChunk(cx, cz);
    if (!chunk) return null;

    const positions = [];
    const uvs = [];
    const lights = [];
    const fogs = [];
    const indices = [];
    let vertCount = 0;

    const ox = cx * CHUNK_SIZE;
    const oz = cz * CHUNK_SIZE;
    const fogDist = RENDER_DISTANCE * CHUNK_SIZE * 0.7;
    const fogStart = fogDist * 0.6;

    for (let ly = 0; ly < CHUNK_HEIGHT; ly++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        for (let lx = 0; lx < CHUNK_SIZE; lx++) {
          const block = chunk.blocks[lx + lz * CHUNK_SIZE + ly * CHUNK_SIZE * CHUNK_SIZE];
          if (block === BLOCK.AIR) continue;

          const faces = BLOCK_FACES[block];
          if (!faces) continue;

          const wx = ox + lx;
          const wz = oz + lz;

          for (let f = 0; f < 6; f++) {
            const face = FACES[f];
            const nx = wx + face.dir[0];
            const ny = ly + face.dir[1];
            const nz = wz + face.dir[2];

            const neighbor = world.getBlock(nx, ny, nz);
            if (neighbor !== BLOCK.AIR && !BLOCK_TRANSPARENT[neighbor]) continue;
            if (block === BLOCK.WATER && neighbor === BLOCK.WATER) continue;

            const texIdx = faces[face.face];
            const texCol = texIdx % ATLAS_SIZE;
            const texRow = Math.floor(texIdx / ATLAS_SIZE);
            const u0 = texCol / ATLAS_SIZE;
            const v0 = texRow / ATLAS_SIZE;
            const u1 = (texCol + 1) / ATLAS_SIZE;
            const v1 = (texRow + 1) / ATLAS_SIZE;

            const light = FACE_AO[f];

            for (let c = 0; c < 4; c++) {
              const corner = face.corners[c];
              const vx = wx + corner[0];
              const vy = ly + corner[1];
              const vz = wz + corner[2];
              positions.push(vx, vy, vz);

              // Compute UV from vertex position projected onto face plane
              let u, v;
              if (face.dir[1] !== 0) {
                // Top/bottom faces: map x->u, z->v
                u = (corner[0] === 0) ? u0 : u1;
                v = (corner[2] === 0) ? v0 : v1;
              } else if (face.dir[0] !== 0) {
                // Left/right faces: map z->u, y->v
                u = (corner[2] === 0) ? u1 : u0;
                v = (corner[1] === 0) ? v1 : v0;
              } else {
                // Front/back faces: map x->u, y->v
                u = (corner[0] === 0) ? u0 : u1;
                v = (corner[1] === 0) ? v1 : v0;
              }
              uvs.push(u, v);
              lights.push(light);

              // Distance-based fog
              const dx = vx - playerPos[0];
              const dy = vy - playerPos[1];
              const dz = vz - playerPos[2];
              const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
              const fog = Math.max(0, Math.min(1, (dist - fogStart) / (fogDist - fogStart)));
              fogs.push(fog);
            }

            indices.push(
              vertCount, vertCount + 1, vertCount + 2,
              vertCount, vertCount + 2, vertCount + 3
            );
            vertCount += 4;
          }
        }
      }
    }

    if (vertCount === 0) return null;

    return {
      positions: new Float32Array(positions),
      uvs: new Float32Array(uvs),
      lights: new Float32Array(lights),
      fogs: new Float32Array(fogs),
      indices: new Uint32Array(indices),
      count: indices.length,
    };
  }

  createMesh(data) {
    if (!data) return null;
    const gl = this.gl;
    const mesh = {
      posBuf: gl.createBuffer(),
      uvBuf: gl.createBuffer(),
      lightBuf: gl.createBuffer(),
      fogBuf: gl.createBuffer(),
      idxBuf: gl.createBuffer(),
      count: data.count,
      disposed: false,
    };

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.positions, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.uvs, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.lightBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.lights, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.fogBuf);
    gl.bufferData(gl.ARRAY_BUFFER, data.fogs, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, data.indices, gl.STATIC_DRAW);

    return mesh;
  }

  disposeMesh(mesh) {
    if (!mesh || mesh.disposed) return;
    const gl = this.gl;
    gl.deleteBuffer(mesh.posBuf);
    gl.deleteBuffer(mesh.uvBuf);
    gl.deleteBuffer(mesh.lightBuf);
    gl.deleteBuffer(mesh.fogBuf);
    gl.deleteBuffer(mesh.idxBuf);
    mesh.disposed = true;
  }

  render(world, camera, playerPos) {
    const gl = this.gl;
    gl.clearColor(0.51, 0.72, 0.85, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    gl.useProgram(this.program);

    const proj = this.perspective(70, this.aspect, 0.1, 500);
    const view = this.lookAt(camera.eye, camera.target, camera.up);

    gl.uniformMatrix4fv(this.uProj, false, proj);
    gl.uniformMatrix4fv(this.uView, false, view);
    gl.uniform1i(this.uAtlas, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texture);

    // Build dirty meshes
    for (const [key, chunk] of world.chunks) {
      if (chunk.dirty) {
        const [cx, cz] = key.split(',').map(Number);
        const data = this.buildChunkMesh(world, cx, cz, playerPos || camera.eye);
        this.disposeMesh(chunk.mesh);
        chunk.mesh = this.createMesh(data);
        chunk.dirty = false;
      }
    }

    // Draw all chunk meshes
    for (const chunk of world.chunks.values()) {
      const mesh = chunk.mesh;
      if (!mesh || mesh.disposed) continue;

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
      gl.enableVertexAttribArray(this.aPos);
      gl.vertexAttribPointer(this.aPos, 3, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uvBuf);
      gl.enableVertexAttribArray(this.aUV);
      gl.vertexAttribPointer(this.aUV, 2, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.lightBuf);
      gl.enableVertexAttribArray(this.aLight);
      gl.vertexAttribPointer(this.aLight, 1, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.fogBuf);
      gl.enableVertexAttribArray(this.aFog);
      gl.vertexAttribPointer(this.aFog, 1, gl.FLOAT, false, 0, 0);

      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idxBuf);
      gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_INT, 0);
    }
  }

  perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov * Math.PI / 360);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0,
    ]);
  }

  lookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let len = Math.sqrt(zx * zx + zy * zy + zz * zz);
    if (len > 0) { zx /= len; zy /= len; zz /= len; }

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.sqrt(xx * xx + xy * xy + xz * xz);
    if (len > 0) { xx /= len; xy /= len; xz /= len; }

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    return new Float32Array([
      xx, xy, xz, 0,
      yx, yy, yz, 0,
      zx, zy, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1,
    ]);
  }

  renderHighlight(world, camera, hitBlock) {
    if (!hitBlock) return;
    const gl = this.gl;

    // Wireframe cube highlight
    const x = hitBlock.x, y = hitBlock.y, z = hitBlock.z;
    const edges = [
      // Bottom face
      x,y,z, x+1,y,z,  x+1,y,z, x+1,y,z+1,  x+1,y,z+1, x,y,z+1,  x,y,z+1, x,y,z,
      // Top face
      x,y+1,z, x+1,y+1,z,  x+1,y+1,z, x+1,y+1,z+1,  x+1,y+1,z+1, x,y+1,z+1,  x,y+1,z+1, x,y+1,z,
      // Verticals
      x,y,z, x,y+1,z,  x+1,y,z, x+1,y+1,z,  x+1,y,z+1, x+1,y+1,z+1,  x,y,z+1, x,y+1,z+1,
    ];

    if (!this._highlightBuf) {
      this._highlightBuf = gl.createBuffer();
      this._highlightProgram = this._createLineShader();
    }

    gl.useProgram(this._highlightProgram);
    const proj = this.perspective(70, this.aspect, 0.1, 500);
    const view = this.lookAt(camera.eye, camera.target, camera.up);
    gl.uniformMatrix4fv(gl.getUniformLocation(this._highlightProgram, 'uProj'), false, proj);
    gl.uniformMatrix4fv(gl.getUniformLocation(this._highlightProgram, 'uView'), false, view);

    gl.bindBuffer(gl.ARRAY_BUFFER, this._highlightBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(edges), gl.DYNAMIC_DRAW);
    const aPos = gl.getAttribLocation(this._highlightProgram, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.lineWidth(2);
    gl.drawArrays(gl.LINES, 0, edges.length / 3);
    gl.disable(gl.BLEND);
    gl.enable(gl.CULL_FACE);
    gl.disableVertexAttribArray(aPos);
  }

  _createLineShader() {
    const gl = this.gl;
    const vs = this.compileShader(gl.VERTEX_SHADER, `
      attribute vec3 aPos;
      uniform mat4 uProj;
      uniform mat4 uView;
      void main() {
        gl_Position = uProj * uView * vec4(aPos, 1.0);
      }
    `);
    const fs = this.compileShader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      void main() {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 0.4);
      }
    `);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    return prog;
  }
}
