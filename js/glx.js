/* Каждый сам за себя — геометрия, сборка мешей, узлы сцены */
(function (global) {
  'use strict';

  const geoCache = {};
  function cached(key, fn) {
    if (!geoCache[key]) geoCache[key] = fn();
    return geoCache[key];
  }

  const GEO = {
    sphere(lat, lon) {
      lat = lat || 20; lon = lon || 16;
      return cached('sphere:' + lat + ':' + lon, function () {
        const positions = [], normals = [], indices = [];
        for (let i = 0; i <= lat; i++) {
          const theta = i * Math.PI / lat;
          const st = Math.sin(theta), ct = Math.cos(theta);
          for (let j = 0; j <= lon; j++) {
            const phi = j * 2 * Math.PI / lon;
            const x = st * Math.cos(phi), y = ct, z = st * Math.sin(phi);
            positions.push(x, y, z);
            normals.push(x, y, z);
          }
        }
        for (let i = 0; i < lat; i++) {
          for (let j = 0; j < lon; j++) {
            const a = i * (lon + 1) + j, b = a + lon + 1;
            indices.push(a, b, a + 1, a + 1, b, b + 1);
          }
        }
        return { positions: new Float32Array(positions), normals: new Float32Array(normals), indices: new Uint32Array(indices) };
      });
    },

    box() {
      return cached('box', function () {
        const p = [], n = [], idx = [];
        const faces = [
          { n: [1, 0, 0], v: [[0.5, -0.5, 0.5], [0.5, -0.5, -0.5], [0.5, 0.5, -0.5], [0.5, 0.5, 0.5]] },
          { n: [-1, 0, 0], v: [[-0.5, -0.5, -0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, 0.5], [-0.5, 0.5, -0.5]] },
          { n: [0, 1, 0], v: [[-0.5, 0.5, 0.5], [0.5, 0.5, 0.5], [0.5, 0.5, -0.5], [-0.5, 0.5, -0.5]] },
          { n: [0, -1, 0], v: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5]] },
          { n: [0, 0, 1], v: [[-0.5, -0.5, 0.5], [0.5, -0.5, 0.5], [0.5, 0.5, 0.5], [-0.5, 0.5, 0.5]] },
          { n: [0, 0, -1], v: [[0.5, -0.5, -0.5], [-0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]] }
        ];
        let base = 0;
        for (const f of faces) {
          for (const v of f.v) { p.push(v[0], v[1], v[2]); n.push(f.n[0], f.n[1], f.n[2]); }
          idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
          base += 4;
        }
        return { positions: new Float32Array(p), normals: new Float32Array(n), indices: new Uint32Array(idx) };
      });
    },

    /* Цилиндр/конус/усечённый конус с крышками, ось Y, центр в нуле, высота 1 */
    cylinder(seg, rTop, rBot, caps) {
      seg = seg || 20; caps = caps !== false;
      const key = 'cyl:' + seg + ':' + rTop + ':' + rBot + ':' + caps;
      return cached(key, function () {
        const p = [], n = [], idx = [];
        const h = 1;
        const ny = (rBot - rTop) / h;
        // боковая поверхность (гладкие нормали)
        for (let j = 0; j <= seg; j++) {
          const phi = j * 2 * Math.PI / seg;
          const cx = Math.cos(phi), cz = Math.sin(phi);
          let nx = cx, nyy = ny, nz = cz;
          const nl = Math.hypot(nx, nyy, nz) || 1;
          nx /= nl; nyy /= nl; nz /= nl;
          p.push(cx * rTop, h / 2, cz * rTop); n.push(nx, nyy, nz);
          p.push(cx * rBot, -h / 2, cz * rBot); n.push(nx, nyy, nz);
        }
        for (let j = 0; j < seg; j++) {
          const a = j * 2, b = a + 2;
          idx.push(a, a + 1, b, b, a + 1, b + 1);
        }
        if (caps) {
          // верхняя крышка
          if (rTop > 0.0001) {
            let base = p.length / 3;
            p.push(0, h / 2, 0); n.push(0, 1, 0);
            for (let j = 0; j <= seg; j++) {
              const phi = j * 2 * Math.PI / seg;
              p.push(Math.cos(phi) * rTop, h / 2, Math.sin(phi) * rTop); n.push(0, 1, 0);
            }
            for (let j = 0; j < seg; j++) idx.push(base, base + 1 + j, base + 2 + j);
          }
          // нижняя крышка
          if (rBot > 0.0001) {
            let base = p.length / 3;
            p.push(0, -h / 2, 0); n.push(0, -1, 0);
            for (let j = 0; j <= seg; j++) {
              const phi = j * 2 * Math.PI / seg;
              p.push(Math.cos(phi) * rBot, -h / 2, Math.sin(phi) * rBot); n.push(0, -1, 0);
            }
            for (let j = 0; j < seg; j++) idx.push(base, base + 2 + j, base + 1 + j);
          }
        }
        return { positions: new Float32Array(p), normals: new Float32Array(n), indices: new Uint32Array(idx) };
      });
    },

    /* Тор в плоскости XY (ось Z), R — радиус кольца, r — радиус трубки */
    torus(R, r, segU, segV, arc, start) {
      R = R === undefined ? 1 : R; r = r === undefined ? 0.25 : r;
      segU = segU || 32; segV = segV || 12;
      arc = arc === undefined ? Math.PI * 2 : arc; start = start || 0;
      const key = 'torus:' + R + ':' + r + ':' + segU + ':' + segV + ':' + arc + ':' + start;
      return cached(key, function () {
        const p = [], n = [], idx = [];
        for (let i = 0; i <= segU; i++) {
          const u = start + arc * (i / segU);
          const cu = Math.cos(u), su = Math.sin(u);
          for (let j = 0; j <= segV; j++) {
            const v = 2 * Math.PI * (j / segV);
            const cv = Math.cos(v), sv = Math.sin(v);
            p.push((R + r * cv) * cu, (R + r * cv) * su, r * sv);
            n.push(cv * cu, cv * su, sv);
          }
        }
        const row = segV + 1;
        for (let i = 0; i < segU; i++) {
          for (let j = 0; j < segV; j++) {
            const a = i * row + j, b = a + row;
            idx.push(a, b, a + 1, a + 1, b, b + 1);
          }
        }
        return { positions: new Float32Array(p), normals: new Float32Array(n), indices: new Uint32Array(idx) };
      });
    },

    /* Диск в плоскости XY, нормаль +Z */
    disc(seg) {
      seg = seg || 32;
      return cached('disc:' + seg, function () {
        const p = [], n = [], idx = [];
        p.push(0, 0, 0); n.push(0, 0, 1);
        for (let j = 0; j <= seg; j++) {
          const a = j * 2 * Math.PI / seg;
          p.push(Math.cos(a), Math.sin(a), 0); n.push(0, 0, 1);
        }
        for (let j = 0; j < seg; j++) idx.push(0, 1 + j, 2 + j);
        return { positions: new Float32Array(p), normals: new Float32Array(n), indices: new Uint32Array(idx) };
      });
    },

    /* Кольцо (annulus) в плоскости XY, нормаль +Z */
    ring(inner, outer, seg) {
      inner = inner === undefined ? 0.6 : inner; outer = outer === undefined ? 1 : outer; seg = seg || 48;
      const key = 'ring:' + inner + ':' + outer + ':' + seg;
      return cached(key, function () {
        const p = [], n = [], idx = [];
        for (let j = 0; j <= seg; j++) {
          const a = j * 2 * Math.PI / seg;
          const c = Math.cos(a), s = Math.sin(a);
          p.push(c * inner, s * inner, 0); n.push(0, 0, 1);
          p.push(c * outer, s * outer, 0); n.push(0, 0, 1);
        }
        for (let j = 0; j < seg; j++) {
          const a = j * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
        return { positions: new Float32Array(p), normals: new Float32Array(n), indices: new Uint32Array(idx) };
      });
    },

    /* Экструдированная звезда в плоскости XY, глубина по Z */
    star(points, innerR, depth) {
      points = points || 5; innerR = innerR === undefined ? 0.45 : innerR; depth = depth === undefined ? 0.22 : depth;
      const key = 'star:' + points + ':' + innerR + ':' + depth;
      return cached(key, function () {
        const p = [], n = [], idx = [];
        const outline = [];
        const count = points * 2;
        for (let i = 0; i < count; i++) {
          const ang = Math.PI / 2 + i * Math.PI / points;
          const rr = (i % 2 === 0) ? 1 : innerR;
          outline.push([Math.cos(ang) * rr, Math.sin(ang) * rr]);
        }
        const hz = depth / 2;
        // передняя грань
        let base = 0;
        p.push(0, 0, hz); n.push(0, 0, 1);
        for (let i = 0; i < count; i++) { p.push(outline[i][0], outline[i][1], hz); n.push(0, 0, 1); }
        for (let i = 0; i < count; i++) idx.push(base, base + 1 + i, base + 1 + ((i + 1) % count));
        // задняя грань
        base = p.length / 3;
        p.push(0, 0, -hz); n.push(0, 0, -1);
        for (let i = 0; i < count; i++) { p.push(outline[i][0], outline[i][1], -hz); n.push(0, 0, -1); }
        for (let i = 0; i < count; i++) idx.push(base, base + 1 + ((i + 1) % count), base + 1 + i);
        // боковые грани
        for (let i = 0; i < count; i++) {
          const a = outline[i], b = outline[(i + 1) % count];
          const ex = b[0] - a[0], ey = b[1] - a[1];
          let nx = ey, ny = -ex;
          const nl = Math.hypot(nx, ny) || 1;
          nx /= nl; ny /= nl;
          base = p.length / 3;
          p.push(a[0], a[1], hz, b[0], b[1], hz, b[0], b[1], -hz, a[0], a[1], -hz);
          for (let k = 0; k < 4; k++) n.push(nx, ny, 0);
          idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        }
        return { positions: new Float32Array(p), normals: new Float32Array(n), indices: new Uint32Array(idx) };
      });
    },

    plane() {
      return cached('plane', function () {
        const p = new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]);
        const n = new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
        const idx = new Uint32Array([0, 1, 2, 0, 2, 3]);
        return { positions: p, normals: n, indices: idx };
      });
    }
  };

  function createMesh(gl, positions, normals, colors, indices) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    let buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 0, 0);
    const ibuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao: vao, count: indices.length, mode: gl.TRIANGLES, vbo: buf, ibo: ibuf };
  }

  /* Строитель статической геометрии с цветами вершин */
  class MeshBuilder {
    constructor() {
      this.pos = [];
      this.nor = [];
      this.col = [];
      this.idx = [];
      this._nm = new Float32Array(9);
      this._m = new Float32Array(16);
      this._p = [0, 0, 0];
    }

    add(geo, matrix, color) {
      const base = this.pos.length / 3;
      const nm = M4.normalMat3(this._nm, matrix);
      const gp = geo.positions, gn = geo.normals, gi = geo.indices;
      const n = gp.length / 3;
      const isFn = typeof color === 'function';
      const px = this._p;
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        const x = gp[i3], y = gp[i3 + 1], z = gp[i3 + 2];
        px[0] = x; px[1] = y; px[2] = z;
        const wx = matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12];
        const wy = matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13];
        const wz = matrix[2] * x + matrix[6] * y + matrix[10] * z + matrix[14];
        this.pos.push(wx, wy, wz);
        let nx = nm[0] * gn[i3] + nm[3] * gn[i3 + 1] + nm[6] * gn[i3 + 2];
        let ny = nm[1] * gn[i3] + nm[4] * gn[i3 + 1] + nm[7] * gn[i3 + 2];
        let nz = nm[2] * gn[i3] + nm[5] * gn[i3 + 1] + nm[8] * gn[i3 + 2];
        const nl = Math.hypot(nx, ny, nz) || 1;
        this.nor.push(nx / nl, ny / nl, nz / nl);
        const c = isFn ? color(i, x, y, z) : color;
        this.col.push(c[0], c[1], c[2], c.length > 3 ? c[3] : 1);
      }
      for (let j = 0; j < gi.length; j++) this.idx.push(base + gi[j]);
      return this;
    }

    /* Удобная обёртка: позиция, масштаб, поворот (XYZ), цвет */
    put(geo, pos, scale, rot, color) {
      const s = scale || [1, 1, 1];
      const r = rot || [0, 0, 0];
      M4.compose(this._m, pos[0], pos[1], pos[2], r[0], r[1], r[2], s[0], s[1], s[2]);
      return this.add(geo, this._m, color);
    }

    build(gl) {
      return createMesh(gl, new Float32Array(this.pos), new Float32Array(this.nor), new Float32Array(this.col), new Uint32Array(this.idx));
    }

    get triangleCount() { return this.idx.length / 3; }
  }

  /* Узлы сцены */
  const N = {
    create(mesh, tint, opts) {
      opts = opts || {};
      return {
        mesh: mesh || null,
        tint: tint ? [tint[0], tint[1], tint[2]] : [1, 1, 1],
        emissive: opts.emissive ? [opts.emissive[0], opts.emissive[1], opts.emissive[2]] : [0, 0, 0],
        alpha: opts.alpha === undefined ? 1 : opts.alpha,
        blend: opts.blend || 'opaque',
        shader: opts.shader || 'lit',
        castShadow: opts.castShadow === undefined ? true : opts.castShadow,
        specular: opts.specular || 0,
        shininess: opts.shininess || 24,
        fog: opts.fog === undefined ? true : opts.fog,
        visible: true,
        pos: [0, 0, 0],
        rot: [0, 0, 0],
        scale: [1, 1, 1],
        children: [],
        parent: null,
        world: new Float32Array(16),
        normalMat: new Float32Array(9),
        local: new Float32Array(16),
        name: opts.name || ''
      };
    },

    add(parent, child) {
      child.parent = parent;
      parent.children.push(child);
      return child;
    },

    /* Быстрое создание дочернего узла */
    part(parent, mesh, tint, pos, scale, rot, opts) {
      const n = N.create(mesh, tint, opts);
      if (pos) { n.pos[0] = pos[0]; n.pos[1] = pos[1]; n.pos[2] = pos[2]; }
      if (scale) { n.scale[0] = scale[0]; n.scale[1] = scale[1]; n.scale[2] = scale[2]; }
      if (rot) { n.rot[0] = rot[0]; n.rot[1] = rot[1]; n.rot[2] = rot[2]; }
      return N.add(parent, n);
    },

    setPos(n, x, y, z) { n.pos[0] = x; n.pos[1] = y; n.pos[2] = z; },
    setRot(n, x, y, z) { n.rot[0] = x; n.rot[1] = y; n.rot[2] = z; },
    setScale(n, x, y, z) { n.scale[0] = x; n.scale[1] = y; n.scale[2] = z; }
  };

  /* Стандартные белые меши для узлов (цвет задаётся tint) */
  function buildUnitMeshes(gl) {
    const defs = {
      sphere: GEO.sphere(24, 18),
      sphereLow: GEO.sphere(14, 10),
      box: GEO.box(),
      cylinder: GEO.cylinder(24, 1, 1, true),
      frustum: GEO.cylinder(24, 0.7, 1, true),
      cone: GEO.cylinder(24, 0.08, 1, true),
      torus: GEO.torus(1, 0.25, 36, 12),
      torusThin: GEO.torus(1, 0.09, 48, 10),
      torusArc: GEO.torus(1, 0.12, 48, 12, Math.PI, 0),
      star: GEO.star(5, 0.46, 0.24),
      disc: GEO.disc(48),
      ring: GEO.ring(0.68, 1, 48),
      plane: GEO.plane()
    };
    const out = {};
    for (const k in defs) {
      const g = defs[k];
      const colors = new Float32Array((g.positions.length / 3) * 4);
      colors.fill(1);
      out[k] = createMesh(gl, g.positions, g.normals, colors, g.indices);
    }
    return out;
  }

  global.GLX = {
    GEO: GEO,
    MeshBuilder: MeshBuilder,
    createMesh: createMesh,
    buildUnitMeshes: buildUnitMeshes
  };
  global.N = N;
})(window);
