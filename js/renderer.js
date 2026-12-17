/* Каждый сам за себя — WebGL2-рендерер: освещение, тени, небо, частицы */
(function (global) {
  'use strict';

  const LIT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 aColor;
uniform mat4 uModel;
uniform mat4 uViewProj;
uniform mat4 uLightVP;
uniform mat3 uNormalMat;
out vec3 vWorld;
out vec3 vNormal;
out vec4 vColor;
out vec4 vShadowPos;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorld = wp.xyz;
  vNormal = uNormalMat * aNormal;
  vColor = aColor;
  vShadowPos = uLightVP * wp;
  gl_Position = uViewProj * wp;
}`;

  const LIT_FS = `#version 300 es
precision highp float;
precision highp sampler2D;
in vec3 vWorld;
in vec3 vNormal;
in vec4 vColor;
in vec4 vShadowPos;
uniform sampler2D uShadowMap;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uSkyAmbient;
uniform vec3 uGroundAmbient;
uniform vec3 uFogColor;
uniform float uFogNear;
uniform float uFogFar;
uniform float uAlpha;
uniform float uSpecular;
uniform float uShininess;
uniform float uUseShadow;
uniform vec3 uEmissive;
uniform vec3 uTint;
out vec4 outColor;

float shadowFactor(vec4 sp, vec3 N) {
  if (uUseShadow < 0.5) return 1.0;
  vec3 p = sp.xyz / sp.w * 0.5 + 0.5;
  if (p.x <= 0.0 || p.x >= 1.0 || p.y <= 0.0 || p.y >= 1.0) return 1.0;
  float ndl = max(dot(N, uSunDir), 0.0);
  float bias = max(0.0024 * (1.0 - ndl), 0.0007);
  vec2 texel = 1.0 / vec2(textureSize(uShadowMap, 0));
  float sum = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float d = texture(uShadowMap, p.xy + vec2(float(x), float(y)) * texel).r;
      sum += (p.z - bias > d) ? 0.0 : 1.0;
    }
  }
  return sum / 9.0;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 albedo = vColor.rgb * uTint;
  float nl = dot(N, uSunDir);
  float wrap = clamp((nl + 0.34) / 1.34, 0.0, 1.0);
  float sh = shadowFactor(vShadowPos, N);
  vec3 hemi = mix(uGroundAmbient, uSkyAmbient, N.y * 0.5 + 0.5);
  vec3 light = hemi + uSunColor * wrap * mix(0.42, 1.0, sh);
  vec3 col = albedo * light;
  vec3 V = normalize(uCamPos - vWorld);
  vec3 H = normalize(V + uSunDir);
  float spec = pow(max(dot(N, H), 0.0), uShininess) * uSpecular * sh * smoothstep(0.0, 0.25, nl);
  col += uSunColor * spec;
  float fog = smoothstep(uFogNear, uFogFar, distance(vWorld, uCamPos));
  col = mix(col, uFogColor, fog);
  col += uEmissive * (1.0 - fog * 0.5);
  outColor = vec4(col, vColor.a * uAlpha);
}`;

  const UNLIT_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec4 aColor;
uniform mat4 uModel;
uniform mat4 uViewProj;
out vec4 vColor;
void main() {
  vColor = aColor;
  gl_Position = uViewProj * uModel * vec4(aPos, 1.0);
}`;

  const UNLIT_FS = `#version 300 es
precision highp float;
in vec4 vColor;
uniform float uAlpha;
uniform float uUseShadow;
uniform vec3 uEmissive;
uniform vec3 uTint;
out vec4 outColor;
void main() {
  outColor = vec4(vColor.rgb * uTint + uEmissive, vColor.a * uAlpha);
}`;

  const DEPTH_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uModel;
uniform mat4 uLightVP;
void main() {
  gl_Position = uLightVP * uModel * vec4(aPos, 1.0);
}`;

  const DEPTH_FS = `#version 300 es
precision highp float;
void main() {}`;

  const SKY_VS = `#version 300 es
precision highp float;
out vec2 vNdc;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2)) * 2.0 - 1.0;
  vNdc = p;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

  const SKY_FS = `#version 300 es
precision highp float;
in vec2 vNdc;
uniform mat4 uInvViewProj;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec3 uTopColor;
uniform vec3 uHorizonColor;
uniform vec3 uBottomColor;
uniform vec3 uSunColor;
uniform vec3 uCloudColor;
uniform float uTime;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}

void main() {
  vec4 np = uInvViewProj * vec4(vNdc, 1.0, 1.0);
  vec3 dir = normalize(np.xyz / np.w - uCamPos);
  float h = dir.y;
  vec3 col;
  if (h >= 0.0) col = mix(uHorizonColor, uTopColor, pow(clamp(h, 0.0, 1.0), 0.46));
  else col = mix(uHorizonColor, uBottomColor, clamp(-h * 2.6, 0.0, 1.0));
  float sd = max(dot(dir, uSunDir), 0.0);
  col += uSunColor * (pow(sd, 1400.0) * 2.6 + pow(sd, 78.0) * 0.32 + pow(sd, 7.0) * 0.10);
  if (h > 0.012) {
    float t = 150.0 / h;
    vec2 p = uCamPos.xz + dir.xz * t;
    vec2 q = p * 0.0024 + vec2(uTime * 0.0065, uTime * 0.0028);
    float n = fbm(q * 2.1);
    n += 0.45 * fbm(q * 5.3 + 9.0);
    float cover = smoothstep(1.04, 1.52, n + 0.30);
    float fade = smoothstep(0.012, 0.10, h);
    float shade = smoothstep(0.35, 1.15, n + 0.15);
    vec3 cc = mix(uCloudColor * 0.80, uCloudColor, shade);
    col = mix(col, cc, cover * fade * 0.94);
  }
  col = mix(col, uHorizonColor, pow(1.0 - clamp(abs(h), 0.0, 1.0), 16.0) * 0.32);
  outColor = vec4(col, 1.0);
}`;

  const SEA_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
uniform mat4 uViewProj;
out vec3 vWorld;
void main() {
  vWorld = aPos;
  gl_Position = uViewProj * vec4(aPos, 1.0);
}`;

  const SEA_FS = `#version 300 es
precision highp float;
in vec3 vWorld;
uniform vec3 uCamPos;
uniform vec3 uFogColor;
uniform vec3 uLightColor;
uniform vec3 uShadeColor;
uniform float uTime;
uniform float uFadeStart;
uniform float uFadeEnd;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = m * p; a *= 0.5; }
  return v;
}

void main() {
  vec2 p = vWorld.xz * 0.013 + vec2(uTime * 0.007, uTime * 0.003);
  float n = fbm(p * 1.3);
  n += 0.38 * fbm(p * 3.4 + 4.0);
  float c = smoothstep(0.62, 1.10, n);
  vec3 col = mix(uShadeColor, uLightColor, c);
  float dist = distance(vWorld.xz, uCamPos.xz);
  float fade = smoothstep(uFadeStart, uFadeEnd, dist);
  col = mix(col, uFogColor, fade);
  outColor = vec4(col, 1.0);
}`;

  const PART_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in float aSize;
layout(location=2) in vec4 aColor;
uniform mat4 uViewProj;
uniform float uPointScale;
out vec4 vColor;
void main() {
  vec4 cp = uViewProj * vec4(aPos, 1.0);
  gl_Position = cp;
  gl_PointSize = clamp(aSize * uPointScale / max(cp.w, 0.15), 1.0, 64.0);
  vColor = aColor;
}`;

  const PART_FS = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c) * 2.0;
  if (d > 1.0) discard;
  float a = smoothstep(1.0, 0.30, d) * vColor.a;
  vec3 col = vColor.rgb + vec3(0.30) * (1.0 - smoothstep(0.0, 0.55, d));
  outColor = vec4(col, a);
}`;

  function compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Ошибка компиляции шейдера: ' + log);
    }
    return sh;
  }

  function makeProgram(gl, vsSrc, fsSrc, label) {
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      throw new Error('Ошибка линковки программы ' + (label || '') + ': ' + log);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    const u = {};
    const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(prog, i);
      if (!info) continue;
      const name = info.name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(prog, name);
    }
    return { program: prog, u: u };
  }

  class ParticleSystem {
    constructor(gl, opts) {
      opts = opts || {};
      this.gl = gl;
      this.max = opts.max || 600;
      this.blend = opts.blend || 'additive'; // 'additive' | 'alpha'
      this.gravity = opts.gravity === undefined ? 0 : opts.gravity;
      this.drag = opts.drag === undefined ? 1.2 : opts.drag;
      this.particles = [];
      this.data = new Float32Array(this.max * 8);
      this.vao = gl.createVertexArray();
      gl.bindVertexArray(this.vao);
      this.vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
      gl.bindVertexArray(null);
    }

    spawn(p) {
      if (this.particles.length >= this.max) this.particles.shift();
      this.particles.push({
        x: p.x, y: p.y, z: p.z,
        vx: p.vx || 0, vy: p.vy || 0, vz: p.vz || 0,
        size: p.size || 0.3,
        endSize: p.endSize === undefined ? p.size || 0.3 : p.endSize,
        r: p.color[0], g: p.color[1], b: p.color[2],
        a: p.color.length > 3 ? p.color[3] : 1,
        life: p.life || 1, maxLife: p.life || 1,
        gravity: p.gravity === undefined ? this.gravity : p.gravity,
        drag: p.drag === undefined ? this.drag : p.drag,
        spin: p.spin || 0
      });
    }

    update(dt) {
      const arr = this.particles;
      for (let i = arr.length - 1; i >= 0; i--) {
        const p = arr[i];
        p.life -= dt;
        if (p.life <= 0) { arr[i] = arr[arr.length - 1]; arr.pop(); continue; }
        p.vy += p.gravity * dt;
        const d = Math.exp(-p.drag * dt);
        p.vx *= d; p.vy *= d; p.vz *= d;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      }
    }

    upload() {
      const arr = this.particles, data = this.data, gl = this.gl;
      let n = Math.min(arr.length, this.max);
      for (let i = 0; i < n; i++) {
        const p = arr[i];
        const t = p.life / p.maxLife;
        const fade = t > 0.75 ? (1 - t) / 0.25 : Math.min(1, t / 0.35);
        const o = i * 8;
        data[o] = p.x; data[o + 1] = p.y; data[o + 2] = p.z;
        data[o + 3] = p.size + (p.endSize - p.size) * (1 - t);
        data[o + 4] = p.r; data[o + 5] = p.g; data[o + 6] = p.b;
        data[o + 7] = p.a * Math.max(0, Math.min(1, fade));
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8);
      return n;
    }
  }

  class Renderer {
    constructor(canvas, opts) {
      this.canvas = canvas;
      const gl = canvas.getContext('webgl2', {
        antialias: true, alpha: false, depth: true, stencil: false,
        powerPreference: 'high-performance', preserveDrawingBuffer: false
      });
      if (!gl) throw new Error('WebGL2 недоступен. Обновите браузер.');
      this.gl = gl;
      this.maxDpr = 2;
      this.time = 0;
      this.stats = { draws: 0, tris: 0 };

      this.lit = makeProgram(gl, LIT_VS, LIT_FS, 'lit');
      this.unlit = makeProgram(gl, UNLIT_VS, UNLIT_FS, 'unlit');
      this.depth = makeProgram(gl, DEPTH_VS, DEPTH_FS, 'depth');
      this.sky = makeProgram(gl, SKY_VS, SKY_FS, 'sky');
      this.sea = makeProgram(gl, SEA_VS, SEA_FS, 'sea');
      this.part = makeProgram(gl, PART_VS, PART_FS, 'particles');

      this.units = GLX.buildUnitMeshes(gl);

      // --- теневая карта ---
      this.shadowSize = (opts && opts.shadowSize) || 2048;
      this.shadowTex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.shadowFbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
      gl.drawBuffers([gl.NONE]);
      gl.readBuffer(gl.NONE);
      const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      if (status !== gl.FRAMEBUFFER_COMPLETE) {
        console.warn('Теневой FBO неполный:', status);
      }

      // --- пустой VAO для неба ---
      this.skyVao = gl.createVertexArray();

      // --- море облаков ---
      const S = 1100;
      const seaGeo = new Float32Array([-S, 0, -S, S, 0, -S, S, 0, S, -S, 0, -S, S, 0, S, -S, 0, S]);
      this.seaVao = gl.createVertexArray();
      gl.bindVertexArray(this.seaVao);
      const seaBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, seaBuf);
      gl.bufferData(gl.ARRAY_BUFFER, seaGeo, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindVertexArray(null);

      // временные матрицы
      this._proj = M4.create();
      this._view = M4.create();
      this._viewProj = M4.create();
      this._invVP = M4.create();
      this._lightView = M4.create();
      this._lightProj = M4.create();
      this._lightVP = M4.create();
      this._identity = M4.create();
      this._normalIdentity = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
      this._items = [];
      this._shadowItems = [];
      this._opaque = [];
      this._alpha = [];
      this._additive = [];
      this._staticItems = [];
      this._p = [0, 0, 0];

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.CULL_FACE);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    }

    resize() {
      const c = this.canvas;
      const dpr = Math.min(global.devicePixelRatio || 1, this.maxDpr);
      const w = Math.max(1, Math.round((c.clientWidth || 1280) * dpr));
      const h = Math.max(1, Math.round((c.clientHeight || 720) * dpr));
      if (c.width !== w || c.height !== h) {
        c.width = w; c.height = h;
        return true;
      }
      return false;
    }

    setQuality(dpr) { this.maxDpr = dpr; this.resize(); }

    _traverse(node, parentWorld, out) {
      if (!node.visible) return;
      M4.compose(node.local, node.pos[0], node.pos[1], node.pos[2], node.rot[0], node.rot[1], node.rot[2], node.scale[0], node.scale[1], node.scale[2]);
      if (parentWorld) M4.mul(parentWorld, node.local, node.world); else node.world.set(node.local);
      M4.normalMat3(node.normalMat, node.world);
      if (node.mesh) out.push(node);
      const ch = node.children;
      for (let i = 0; i < ch.length; i++) this._traverse(ch[i], node.world, out);
    }

    _collect(scene) {
      this._items.length = 0;
      this._staticItems.length = 0;
      const items = this._items;
      // статические меши (identity)
      const sm = scene.staticMeshes || [];
      for (let i = 0; i < sm.length; i++) {
        const s = sm[i];
        if (!s.mesh || s.visible === false) continue;
        const it = {
          mesh: s.mesh, world: this._identity, normalMat: this._normalIdentity,
          tint: s.tint || [1, 1, 1], emissive: s.emissive || [0, 0, 0],
          alpha: s.alpha === undefined ? 1 : s.alpha, blend: s.blend || 'opaque',
          shader: s.shader || 'lit', castShadow: s.castShadow !== false,
          specular: s.specular || 0, shininess: s.shininess || 20, isStatic: true
        };
        this._staticItems.push(it);
      }
      const roots = scene.roots || [];
      for (let i = 0; i < roots.length; i++) this._traverse(roots[i], null, items);
    }

    render(scene) {
      const gl = this.gl;
      const w = this.canvas.width, h = this.canvas.height;
      const cam = scene.camera, env = scene.env;
      const time = scene.time || 0;
      this.time = time;

      M4.perspective(this._proj, cam.fov, w / h, cam.near || 0.1, cam.far || 900);
      M4.lookAt(this._view, cam.pos, cam.target, [0, 1, 0]);
      M4.mul(this._proj, this._view, this._viewProj);
      M4.invert(this._invVP, this._viewProj);

      // световая матрица
      const sh = scene.shadow;
      const sun = env.sunDir;
      const half = sh.half || 60;
      const dist = half * 1.9;
      const eye = this._p;
      eye[0] = sh.center[0] + sun[0] * dist;
      eye[1] = sh.center[1] + sun[1] * dist;
      eye[2] = sh.center[2] + sun[2] * dist;
      M4.lookAt(this._lightView, eye, sh.center, [0, 1, 0]);
      M4.ortho(this._lightProj, -half, half, -half, half, 1, dist * 1.9);
      M4.mul(this._lightProj, this._lightView, this._lightVP);

      this._collect(scene);
      const items = this._items, staticItems = this._staticItems;

      // разделение по типам
      this._opaque.length = 0; this._alpha.length = 0; this._additive.length = 0;
      this._shadowItems.length = 0;
      const bucketsOf = (arr, isStatic) => {
        for (let i = 0; i < arr.length; i++) {
          const it = arr[i];
          if (it.blend === 'alpha') this._alpha.push(it);
          else if (it.blend === 'additive') this._additive.push(it);
          else this._opaque.push(it);
          if (it.castShadow && it.mesh && it.blend !== 'additive') this._shadowItems.push(it);
        }
      };
      bucketsOf(staticItems, true);
      bucketsOf(items, false);

      this.stats.draws = 0;

      // ================= теневой проход =================
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowFbo);
      gl.viewport(0, 0, this.shadowSize, this.shadowSize);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.clearDepth(1.0);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(this.depth.program);
      gl.uniformMatrix4fv(this.depth.u.uLightVP, false, this._lightVP);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.6, 2.4);
      for (let i = 0; i < this._shadowItems.length; i++) {
        const it = this._shadowItems[i];
        gl.uniformMatrix4fv(this.depth.u.uModel, false, it.world);
        gl.bindVertexArray(it.mesh.vao);
        gl.drawElements(it.mesh.mode, it.mesh.count, gl.UNSIGNED_INT, 0);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);

      // ================= основной проход =================
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.clearColor(env.fogColor[0], env.fogColor[1], env.fogColor[2], 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);

      // --- небо ---
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.BLEND);
      gl.useProgram(this.sky.program);
      const su = this.sky.u;
      gl.uniformMatrix4fv(su.uInvViewProj, false, this._invVP);
      gl.uniform3fv(su.uCamPos, cam.pos);
      gl.uniform3fv(su.uSunDir, sun);
      gl.uniform3fv(su.uTopColor, scene.sky.top);
      gl.uniform3fv(su.uHorizonColor, scene.sky.horizon);
      gl.uniform3fv(su.uBottomColor, scene.sky.bottom);
      gl.uniform3fv(su.uSunColor, scene.sky.sun);
      gl.uniform3fv(su.uCloudColor, scene.sky.cloud);
      gl.uniform1f(su.uTime, time);
      gl.bindVertexArray(this.skyVao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.stats.draws++;

      // --- непрозрачные ---
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      this._drawList(this._opaque, cam, env, true);

      // --- море облаков ---
      if (scene.sea && scene.sea.visible !== false) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);
        gl.useProgram(this.sea.program);
        const u = this.sea.u;
        gl.uniformMatrix4fv(u.uViewProj, false, this._viewProj);
        gl.uniform3fv(u.uCamPos, cam.pos);
        gl.uniform3fv(u.uFogColor, env.fogColor);
        gl.uniform3fv(u.uLightColor, scene.sea.light);
        gl.uniform3fv(u.uShadeColor, scene.sea.shade);
        gl.uniform1f(u.uTime, time);
        gl.uniform1f(u.uFadeStart, scene.sea.fadeStart || 140);
        gl.uniform1f(u.uFadeEnd, scene.sea.fadeEnd || 420);
        gl.bindVertexArray(this.seaVao);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        this.stats.draws++;
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }

      // --- полупрозрачные (сортировка от дальних) ---
      const cpos = cam.pos;
      for (let i = 0; i < this._alpha.length; i++) {
        const it = this._alpha[i];
        it._d = Math.hypot(it.world[12] - cpos[0], it.world[13] - cpos[1], it.world[14] - cpos[2]);
      }
      this._alpha.sort((a, b) => b._d - a._d);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      this._drawList(this._alpha, cam, env, true);

      // --- аддитивные ---
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      this._drawList(this._additive, cam, env, true);

      // --- частицы ---
      if (scene.particles && scene.particles.length) {
        gl.useProgram(this.part.program);
        gl.uniformMatrix4fv(this.part.u.uViewProj, false, this._viewProj);
        const pointScale = h / (2 * Math.tan(cam.fov / 2));
        gl.uniform1f(this.part.u.uPointScale, pointScale);
        for (let i = 0; i < scene.particles.length; i++) {
          const ps = scene.particles[i];
          const n = ps.upload();
          if (!n) continue;
          gl.blendFunc(gl.SRC_ALPHA, ps.blend === 'alpha' ? gl.ONE_MINUS_SRC_ALPHA : gl.ONE);
          gl.bindVertexArray(ps.vao);
          gl.drawArrays(gl.POINTS, 0, n);
          this.stats.draws++;
        }
      }

      gl.bindVertexArray(null);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
    }

    _drawList(list, cam, env, shadows) {
      const gl = this.gl;
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        const mesh = it.mesh;
        if (it.shader === 'unlit') {
          gl.useProgram(this.unlit.program);
          const u = this.unlit.u;
          gl.uniformMatrix4fv(u.uModel, false, it.world);
          gl.uniformMatrix4fv(u.uViewProj, false, this._viewProj);
          gl.uniform3fv(u.uTint, it.tint);
          gl.uniform3fv(u.uEmissive, it.emissive);
          gl.uniform1f(u.uAlpha, it.alpha);
        } else {
          gl.useProgram(this.lit.program);
          const u = this.lit.u;
          gl.uniformMatrix4fv(u.uModel, false, it.world);
          gl.uniformMatrix3fv(u.uNormalMat, false, it.normalMat);
          gl.uniformMatrix4fv(u.uViewProj, false, this._viewProj);
          gl.uniformMatrix4fv(u.uLightVP, false, this._lightVP);
          gl.uniform3fv(u.uCamPos, cam.pos);
          gl.uniform3fv(u.uSunDir, env.sunDir);
          gl.uniform3fv(u.uSunColor, env.sunColor);
          gl.uniform3fv(u.uSkyAmbient, env.skyAmbient);
          gl.uniform3fv(u.uGroundAmbient, env.groundAmbient);
          gl.uniform3fv(u.uFogColor, env.fogColor);
          gl.uniform1f(u.uFogNear, env.fogNear);
          gl.uniform1f(u.uFogFar, env.fogFar);
          gl.uniform3fv(u.uTint, it.tint);
          gl.uniform3fv(u.uEmissive, it.emissive);
          gl.uniform1f(u.uAlpha, it.alpha);
          gl.uniform1f(u.uSpecular, it.specular);
          gl.uniform1f(u.uShininess, it.shininess);
          gl.uniform1f(u.uUseShadow, shadows && it.castShadow ? 1 : 0);
          if (this._shadowUnitAssigned !== true) {
            gl.uniform1i(u.uShadowMap, 0);
            this._shadowUnitAssigned = true;
          }
        }
        gl.bindVertexArray(mesh.vao);
        gl.drawElements(mesh.mode, mesh.count, gl.UNSIGNED_INT, 0);
        this.stats.draws++;
        this.stats.tris += mesh.count / 3;
      }
    }
  }

  global.Renderer = Renderer;
  global.ParticleSystem = ParticleSystem;
})(window);
