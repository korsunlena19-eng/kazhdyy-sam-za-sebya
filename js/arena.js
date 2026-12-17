/* Каждый сам за себя — арена: Колизей, трибуны, зрители, факелы, ворота */
(function (global) {
  'use strict';

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function angDiff(a, b) {
    let d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  }
  /* Геометрия с нормалями внутрь (для внутренних стен чаши арены) */
  function inwardGeo(geo) {
    const n = new Float32Array(geo.normals.length);
    for (let i = 0; i < n.length; i++) n[i] = -geo.normals[i];
    const idx = new Uint32Array(geo.indices.length);
    for (let i = 0; i < geo.indices.length; i += 3) {
      idx[i] = geo.indices[i]; idx[i + 1] = geo.indices[i + 2]; idx[i + 2] = geo.indices[i + 1];
    }
    return { positions: geo.positions, normals: n, indices: idx };
  }

  function buildArena(gl, U) {
    const G = GLX.GEO;
    const main = new GLX.MeshBuilder();
    const glow = new GLX.MeshBuilder();
    const rnd = mulberry32(20261217);
    const TAU = Math.PI * 2;

    const SAND = [0.78, 0.65, 0.42];
    const SAND_D = [0.66, 0.54, 0.35];
    const STONE = [0.68, 0.58, 0.45];
    const STONE_L = [0.80, 0.70, 0.55];
    const STONE_D = [0.52, 0.43, 0.33];
    const RECESS = [0.085, 0.07, 0.055];
    const GOLD = [0.94, 0.73, 0.28];
    const RED = [0.60, 0.10, 0.10];
    const METAL = [0.36, 0.34, 0.32];

    const box = G.box();
    const cyl = G.cylinder(24, 1, 1, true);
    const invCyl = inwardGeo(G.cylinder(72, 1, 1, false));
    const cone = G.cylinder(16, 0.08, 1, true);

    const torchPositions = [];

    // ================= песок арены =================
    function sandColor(i, x, y) {
      const r = Math.hypot(x, y);
      const n = Math.sin(x * 1.7 + 2.1) * Math.cos(y * 1.3 - 1.2) + 0.5 * Math.sin(x * 4.1 + y * 3.3);
      const t = 0.94 + 0.06 * n;
      const edge = Math.min(1, Math.max(0, (r - 12.5) / 5));
      return [(SAND[0] - 0.07 * edge) * t, (SAND[1] - 0.06 * edge) * t, (SAND[2] - 0.05 * edge) * t];
    }
    main.put(G.disc(80), [0, 0.004, 0], [17.4, 17.4, 1], [-Math.PI / 2, 0, 0], sandColor);
    // разметка на песке
    main.put(G.ring(4.35, 4.62, 72), [0, 0.014, 0], [1, 1, 1], [-Math.PI / 2, 0, 0], SAND_D);
    main.put(G.ring(9.3, 9.43, 84), [0, 0.014, 0], [1, 1, 1], [-Math.PI / 2, 0, 0], SAND_D);
    main.put(G.ring(14.6, 14.78, 96), [0, 0.014, 0], [1, 1, 1], [-Math.PI / 2, 0, 0], SAND_D);
    // каменный бортик
    main.put(G.ring(16.15, 17.35, 96), [0, 0.17, 0], [1, 1, 1], [-Math.PI / 2, 0, 0], STONE_L);

    // ================= стена с арками =================
    const N_BAYS = 28;
    const R_PILLAR = 17.35;
    const PILLAR_H = 4.9;

    function buildGateBay(am) {
      const ax = Math.sin(am), az = Math.cos(am);
      const tx = Math.cos(am), tz = -Math.sin(am);
      // тёмный проём
      main.put(box, [ax * 18.35, 1.95, az * 18.35], [3.3, 2.9, 0.3], [0, am, 0], RECESS);
      main.put(G.torus(1.52, 0.36, 18, 8, Math.PI, 0), [ax * 18.05, 2.95, az * 18.05], [1, 1, 1], [0, am, 0], STONE_L);
      for (const s of [-1, 1]) {
        main.put(box, [ax * 18.05 + tx * s * 1.68, 1.75, az * 18.05 + tz * s * 1.68], [0.42, 2.9, 0.9], [0, am, 0], STONE_L);
        main.put(box, [ax * 18.05 + tx * s * 1.68, 0.32, az * 18.05 + tz * s * 1.68], [0.62, 0.64, 1.1], [0, am, 0], STONE);
      }
      // решётка ворот
      for (let k = -3; k <= 3; k++) {
        main.put(box, [ax * 18.12 + tx * k * 0.36, 1.72, az * 18.12 + tz * k * 0.36], [0.07, 2.7, 0.07], [0, am, 0], METAL);
      }
      for (const y of [0.95, 2.0, 3.02]) {
        main.put(box, [ax * 18.12, y, az * 18.12], [2.3, 0.07, 0.08], [0, am, 0], METAL);
      }
      // золотая перекладина над воротами
      main.put(box, [ax * 17.9, 4.42, az * 17.9], [3.9, 0.22, 0.55], [0, am, 0], GOLD);
    }

    for (let i = 0; i < N_BAYS; i++) {
      const a = i * TAU / N_BAYS;
      const px = Math.sin(a) * R_PILLAR, pz = Math.cos(a) * R_PILLAR;
      // колонна
      main.put(box, [px, PILLAR_H / 2, pz], [0.95, PILLAR_H, 0.95], [0, a, 0], STONE);
      main.put(box, [px, 0.35, pz], [1.4, 0.7, 1.4], [0, a, 0], STONE_D);
      main.put(box, [px, PILLAR_H - 0.18, pz], [1.32, 0.42, 1.32], [0, a, 0], STONE_L);
      main.put(box, [px, 2.0, pz], [0.99, 0.13, 0.99], [0, a, 0], STONE_L);

      const am = a + Math.PI / N_BAYS;
      const ax = Math.sin(am), az = Math.cos(am);
      const tx = Math.cos(am), tz = -Math.sin(am);

      if (Math.abs(angDiff(am, Math.PI)) < Math.PI / N_BAYS) {
        buildGateBay(am);
      } else {
        // нижняя часть стены
        main.put(box, [ax * 17.75, 0.85, az * 17.75], [3.1, 1.7, 0.78], [0, am, 0], STONE);
        main.put(box, [ax * 17.55, 1.78, az * 17.55], [3.2, 0.18, 0.92], [0, am, 0], STONE_L);
        // тёмный арочный проём
        main.put(box, [ax * 18.25, 3.15, az * 18.25], [2.4, 2.7, 0.3], [0, am, 0], RECESS);
        // арка
        main.put(G.torus(1.22, 0.30, 16, 8, Math.PI, 0), [ax * 18.02, 3.15, az * 18.02], [1, 1, 1], [0, am, 0], STONE_L);
        for (const s of [-1, 1]) {
          main.put(box, [ax * 18.02 + tx * s * 1.42, 2.55, az * 18.02 + tz * s * 1.42], [0.36, 1.62, 0.84], [0, am, 0], STONE_L);
        }
        // тёмная глубина за аркой
        main.put(box, [ax * 18.55, 2.95, az * 18.55], [2.0, 2.3, 0.2], [0, am, 0], [0.05, 0.04, 0.035]);
      }
    }

    // знамёна на каждой четвёртой колонне
    for (let i = 0; i < N_BAYS; i += 4) {
      const a = i * TAU / N_BAYS;
      if (Math.abs(angDiff(a, Math.PI)) < 0.2) continue;
      const px = Math.sin(a), pz = Math.cos(a);
      main.put(box, [px * 16.72, 2.72, pz * 16.72], [0.86, 2.2, 0.06], [0, a, 0], RED);
      main.put(box, [px * 16.70, 3.85, pz * 16.70], [0.96, 0.10, 0.10], [0, a, 0], GOLD);
      main.put(cone, [px * 16.72, 1.45, pz * 16.72], [0.5, 0.30, 0.06], [0, a, Math.PI], RED);
      main.put(G.cylinder(20, 1, 1, true), [px * 16.68, 2.92, pz * 16.68], [0.24, 0.05, 0.24], [0, a, Math.PI / 2], GOLD);
    }

    // ================= факелы =================
    for (let i = 0; i < N_BAYS; i += 2) {
      const a = i * TAU / N_BAYS;
      if (Math.abs(angDiff(a, Math.PI)) < 0.12) continue;
      const px = Math.sin(a), pz = Math.cos(a);
      main.put(box, [px * 16.95, 2.42, pz * 16.95], [0.34, 0.12, 0.55], [0, a, 0], METAL);
      main.put(cyl, [px * 16.62, 2.55, pz * 16.62], [0.34, 0.26, 0.34], [0, a, 0], METAL);
      main.put(cyl, [px * 16.62, 2.71, pz * 16.62], [0.42, 0.07, 0.42], [0, a, 0], GOLD);
      glow.put(G.sphere(10, 8), [px * 16.62, 2.91, pz * 16.62], [0.22, 0.36, 0.22], [0, 0, 0], [1.0, 0.55, 0.16]);
      glow.put(G.sphere(8, 6), [px * 16.62, 2.97, pz * 16.62], [0.11, 0.22, 0.11], [0, 0, 0], [1.0, 0.9, 0.45]);
      torchPositions.push({ x: px * 16.55, y: 2.96, z: pz * 16.55 });
    }
    // чаши с огнём у ворот
    for (const s of [-1, 1]) {
      const gx = s * 2.7, gz = -15.5;
      main.put(cyl, [gx, 0.5, gz], [0.42, 1.0, 0.42], [0, 0, 0], STONE_D);
      main.put(cyl, [gx, 1.08, gz], [0.62, 0.26, 0.62], [0, 0, 0], METAL);
      main.put(cyl, [gx, 1.23, gz], [0.68, 0.06, 0.68], [0, 0, 0], GOLD);
      glow.put(G.sphere(10, 8), [gx, 1.42, gz], [0.34, 0.46, 0.34], [0, 0, 0], [1.0, 0.55, 0.16]);
      glow.put(G.sphere(8, 6), [gx, 1.52, gz], [0.17, 0.28, 0.17], [0, 0, 0], [1.0, 0.9, 0.45]);
      torchPositions.push({ x: gx, y: 1.52, z: gz });
    }

    // ================= карниз и трибуны =================
    main.put(G.ring(16.2, 19.9, 96), [0, 4.98, 0], [1, 1, 1], [-Math.PI / 2, 0, 0], STONE_L);
    main.put(G.ring(16.5, 19.3, 96), [0, 5.28, 0], [1, 1, 1], [-Math.PI / 2, 0, 0], STONE_D);

    const tierR = [21.5, 23.8, 26.1, 28.4, 30.7];
    const tierY = [5.70, 6.95, 8.20, 9.45, 10.70];
    const tierCol = [[0.62, 0.53, 0.41], [0.56, 0.48, 0.37]];
    let prevY = 4.98;
    for (let i = 0; i < tierR.length; i++) {
      const inner = i === 0 ? 19.9 : tierR[i - 1];
      const outer = tierR[i];
      // трибуна — кольцо (а не сплошной диск), поэтому чаша арены открыта сверху
      main.put(G.ring(inner, outer, 96), [0, tierY[i], 0], [1, 1, 1], [-Math.PI / 2, 0, 0], tierCol[i % 2]);
      // вертикальный подступенок (нормали внутрь, к арене)
      const rh = tierY[i] - prevY;
      main.put(invCyl, [0, prevY + rh / 2, 0], [inner, rh, inner], [0, 0, 0], tierCol[(i + 1) % 2]);
      // бортик ступени
      main.put(G.ring(outer - 0.2, outer + 0.12, 96), [0, tierY[i] + 0.03, 0], [1, 1, 1], [-Math.PI / 2, 0, 0], STONE_L);
      prevY = tierY[i];
    }

    // ================= зрители =================
    const shirtCols = [
      [0.86, 0.32, 0.26], [0.93, 0.72, 0.28], [0.30, 0.55, 0.82], [0.42, 0.70, 0.46],
      [0.74, 0.45, 0.70], [0.90, 0.86, 0.80], [0.58, 0.38, 0.26], [0.22, 0.62, 0.66],
      [0.80, 0.56, 0.24], [0.66, 0.22, 0.34], [0.95, 0.82, 0.30]
    ];
    const skinCols = [[0.99, 0.82, 0.30], [0.94, 0.74, 0.57], [0.74, 0.52, 0.36], [0.98, 0.86, 0.74], [0.48, 0.33, 0.23]];
    for (let i = 0; i < tierR.length; i++) {
      const inner = i === 0 ? 19.9 : tierR[i - 1];
      const seatR = inner + (tierR[i] - inner) * 0.56;
      const count = Math.floor(TAU * seatR / 1.5);
      for (let k = 0; k < count; k++) {
        if (rnd() < 0.13) continue;
        const a = (k + 0.5) * TAU / count + (rnd() - 0.5) * 0.02;
        const rr = seatR + (rnd() - 0.5) * 0.5;
        const x = Math.sin(a) * rr, z = Math.cos(a) * rr;
        const yaw = a + Math.PI;
        const shirt = shirtCols[Math.floor(rnd() * shirtCols.length)];
        const skin = skinCols[Math.floor(rnd() * skinCols.length)];
        const h = 0.95 + rnd() * 0.18;
        const excited = rnd() < 0.12;
        const baseY = tierY[i];
        main.put(box, [x, baseY + 0.36 * h + (excited ? 0.15 : 0), z], [0.5, 0.66 * h, 0.38], [0, yaw, 0], shirt);
        main.put(box, [x, baseY + (excited ? 1.12 : 0.96) * h + 0.02, z], [0.32, 0.32, 0.32], [0, yaw, 0], skin);
        if (excited) {
          main.put(box, [x + Math.cos(a) * 0.33, baseY + 1.18, z - Math.sin(a) * 0.33], [0.14, 0.55, 0.16], [0, yaw, 0], shirt);
        }
      }
    }

    // ================= внешняя стена над трибунами =================
    main.put(invCyl, [0, 12.95, 0], [30.9, 4.9, 30.9], [0, 0, 0], [0.72, 0.63, 0.50]);
    main.put(G.ring(30.5, 31.7, 96), [0, 15.4, 0], [1, 1, 1], [-Math.PI / 2, 0, 0], STONE_L);
    main.put(G.ring(29.7, 31.4, 96), [0, 15.12, 0], [1, 1, 1], [-Math.PI / 2, 0, 0], STONE_D);
    for (let k = 0; k < 24; k++) {
      const a = k * TAU / 24 + 0.07;
      const wx = Math.sin(a), wz = Math.cos(a);
      main.put(box, [wx * 30.66, 13.55, wz * 30.66], [1.7, 1.9, 0.25], [0, a, 0], [0.10, 0.085, 0.07]);
      main.put(G.torus(0.85, 0.2, 10, 6, Math.PI, 0), [wx * 30.5, 13.25, wz * 30.5], [1, 1, 1], [0, a, 0], STONE_L);
      // мачты с флагами
      if (k % 3 === 0) {
        const x = wx * 30.4, z = wz * 30.4;
        main.put(cyl, [x, 17.45, z], [0.09, 4.1, 0.09], [0, 0, 0], [0.34, 0.26, 0.18]);
        main.put(box, [x + Math.cos(a) * 0.7, 18.9, z - Math.sin(a) * 0.7], [1.35, 0.75, 0.05], [0, a, 0], RED);
        main.put(box, [x + Math.cos(a) * 0.7, 18.9, z - Math.sin(a) * 0.7], [1.4, 0.10, 0.07], [0, a, 0], GOLD);
      }
    }

    const mainMesh = main.build(gl);
    const glowMesh = glow.build(gl);
    return {
      mainMesh: mainMesh,
      glowMesh: glowMesh,
      torches: torchPositions,
      triangles: main.triangleCount + glow.triangleCount
    };
  }

  global.buildArena = buildArena;
})(window);
