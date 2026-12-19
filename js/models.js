/* Каждый сам за себя — роблокс-человечки, оружие, ракушки и стрелы */
(function (global) {
  'use strict';

  const SKIN = [0.99, 0.82, 0.30];
  const DARK = [0.10, 0.08, 0.07];
  const BONE = [0.92, 0.87, 0.74];
  const BRIGHT = [0.92, 0.94, 0.97];

  // поза покоя для каждой руки (рад)
  const REST = {
    sword: { r: -0.95, l: -0.35, rz: 0.12, lz: -0.16 },
    spear: { r: -1.05, l: -0.35, rz: 0.10, lz: -0.14 },
    bow: { r: -0.45, l: -0.95, rz: 0.10, lz: -0.10 },
    axe: { r: -1.00, l: -0.40, rz: 0.16, lz: -0.14 },
    daggers: { r: -0.95, l: -0.95, rz: 0.14, lz: -0.14 },
    hammer: { r: -1.05, l: -0.42, rz: 0.16, lz: -0.14 },
    samurai: { r: -0.95, l: -0.35, rz: 0.12, lz: -0.16 },
    slinger: { r: -0.45, l: -0.95, rz: 0.10, lz: -0.10 },
    reaper: { r: -1.05, l: -0.35, rz: 0.14, lz: -0.16 },
    guard: { r: -1.05, l: -0.35, rz: 0.10, lz: -0.16 },
    tamer: { r: -0.95, l: -0.35, rz: 0.12, lz: -0.16 },
    mace: { r: -1.05, l: -0.42, rz: 0.16, lz: -0.14 },
    flail: { r: -1.00, l: -0.42, rz: 0.16, lz: -0.14 },
    brawler: { r: -0.95, l: -0.95, rz: 0.14, lz: -0.14 },
    javelineer: { r: -0.45, l: -0.95, rz: 0.10, lz: -0.10 },
    priest: { r: -1.00, l: -0.35, rz: 0.12, lz: -0.16 },
    pyromancer: { r: -1.00, l: -0.35, rz: 0.12, lz: -0.16 },
    crossbow: { r: -0.45, l: -0.95, rz: 0.10, lz: -0.10 },
    lumberjack: { r: -0.95, l: -0.95, rz: 0.14, lz: -0.14 },
    breaker: { r: -1.00, l: -0.38, rz: 0.14, lz: -0.15 },
    paladin: { r: -0.95, l: -0.40, rz: 0.14, lz: -0.15 }
  };

  const clamp01 = function (v) { return v < 0 ? 0 : (v > 1 ? 1 : v); };
  const lerp = function (a, b, t) { return a + (b - a) * t; };
  const smooth = function (t) { t = clamp01(t); return t * t * (3 - 2 * t); };
  const easeOut = function (t) { t = clamp01(t); return 1 - (1 - t) * (1 - t); };
  const easeIn = function (t) { t = clamp01(t); return t * t; };

  /* Поза атаки: p — доля времени атаки, h — доля момента удара */
  function attackPose(style, p, h, rest) {
    const o = { armRx: rest.r, armRz: rest.rz, armLx: rest.l, armLz: rest.lz, torsoYaw: 0, rigX: 0, crouch: 0, rigYaw: 0 };
    if (style === 'slash') {
      const wind = 0.75 * h;
      if (p < wind) {
        const u = easeOut(p / wind);
        o.armRx = lerp(rest.r, -2.75, u); o.armRz = lerp(rest.rz, 0.55, u);
        o.torsoYaw = 0.5 * u; o.rigX = -0.08 * u;
        o.armLx = lerp(rest.l, -0.8, u); o.armLz = lerp(rest.lz, -0.3, u);
      } else if (p < h + 0.16) {
        const v = smooth((p - wind) / (h + 0.16 - wind));
        o.armRx = lerp(-2.75, 0.35, v); o.armRz = lerp(0.55, 0.06, v);
        o.torsoYaw = lerp(0.5, -0.45, v); o.rigX = lerp(-0.08, 0.2, v);
        o.armLx = lerp(-0.8, 0.25, v); o.armLz = lerp(-0.3, rest.lz, v);
        o.crouch = 0.04 * v;
      } else {
        const v = smooth((p - h - 0.16) / Math.max(0.01, 1 - h - 0.16));
        o.armRx = lerp(0.35, rest.r, v); o.armRz = lerp(0.06, rest.rz, v);
        o.torsoYaw = lerp(-0.45, 0, v); o.rigX = lerp(0.2, 0, v);
        o.armLx = lerp(0.25, rest.l, v);
        o.crouch = 0.04 * (1 - v);
      }
    } else if (style === 'thrust') {
      const wind = 0.7 * h;
      if (p < wind) {
        const u = easeOut(p / wind);
        o.armRx = lerp(rest.r, -0.25, u); o.torsoYaw = 0.45 * u; o.rigX = -0.06 * u;
        o.armLx = lerp(rest.l, -1.15, u); o.armLz = lerp(rest.lz, 0.25, u);
      } else if (p < h + 0.08) {
        const v = easeOut((p - wind) / (h + 0.08 - wind));
        o.armRx = lerp(-0.25, -1.62, v); o.torsoYaw = lerp(0.45, -0.45, v);
        o.rigX = lerp(-0.06, 0.24, v);
        o.armLx = lerp(-1.15, -0.55, v); o.armLz = lerp(0.25, 0.15, v);
        o.crouch = 0.03 * v;
      } else {
        const v = smooth((p - h - 0.08) / Math.max(0.01, 1 - h - 0.08));
        o.armRx = lerp(-1.62, rest.r, v); o.torsoYaw = lerp(-0.45, 0, v);
        o.rigX = lerp(0.24, 0, v);
        o.armLx = lerp(-0.55, rest.l, v); o.armLz = lerp(0.15, rest.lz, v);
        o.crouch = 0.03 * (1 - v);
      }
    } else if (style === 'slam') {
      const wind = 0.72 * h;
      if (p < wind) {
        const u = easeOut(p / wind);
        o.armRx = lerp(rest.r, -2.85, u); o.armRz = lerp(rest.rz, 0.25, u);
        o.armLx = lerp(rest.l, -2.6, u); o.armLz = lerp(rest.lz, -0.25, u);
        o.torsoYaw = 0.15 * u; o.rigX = -0.14 * u;
      } else if (p < h + 0.14) {
        const v = easeIn((p - wind) / (h + 0.14 - wind));
        o.armRx = lerp(-2.85, 0.35, v); o.armRz = lerp(0.25, 0.06, v);
        o.armLx = lerp(-2.6, 0.5, v); o.armLz = lerp(-0.25, -0.2, v);
        o.torsoYaw = lerp(0.15, 0, v); o.rigX = lerp(-0.14, 0.34, v);
        o.crouch = 0.09 * v;
      } else {
        const v = smooth((p - h - 0.14) / Math.max(0.01, 1 - h - 0.14));
        o.armRx = lerp(0.35, rest.r, v); o.armRz = lerp(0.06, rest.rz, v);
        o.armLx = lerp(0.5, rest.l, v); o.armLz = lerp(-0.2, rest.lz, v);
        o.torsoYaw = 0; o.rigX = lerp(0.34, 0, v); o.crouch = 0.09 * (1 - v);
      }
    } else if (style === 'stab') {
      const wind = 0.55 * h;
      if (p < wind) {
        const u = p / wind;
        o.armRx = lerp(rest.r, -0.3, u); o.armRz = lerp(rest.rz, 0.3, u);
        o.armLx = lerp(rest.l, -0.4, u); o.armLz = lerp(rest.lz, -0.3, u);
        o.torsoYaw = 0.3 * u; o.rigX = -0.05 * u;
      } else if (p < h + 0.08) {
        const v = easeOut((p - wind) / (h + 0.08 - wind));
        o.armRx = lerp(-0.3, -1.65, v); o.armRz = lerp(0.3, -0.15, v);
        o.armLx = lerp(-0.4, -1.3, v); o.armLz = lerp(-0.3, 0.5, v);
        o.torsoYaw = lerp(0.3, -0.35, v); o.rigX = lerp(-0.05, 0.16, v);
      } else {
        const v = smooth((p - h - 0.08) / Math.max(0.01, 1 - h - 0.08));
        o.armRx = lerp(-1.65, rest.r, v); o.armRz = lerp(-0.15, rest.rz, v);
        o.armLx = lerp(-1.3, rest.l, v); o.armLz = lerp(0.5, rest.lz, v);
        o.torsoYaw = lerp(-0.35, 0, v); o.rigX = lerp(0.16, 0, v);
      }
    } else if (style === 'shoot') {
      const wind = 0.8 * h;
      if (p < wind) {
        const u = easeOut(p / wind);
        o.armLx = lerp(rest.l, -1.62, u); o.armLz = lerp(rest.lz, 0.20, u);
        o.armRx = lerp(rest.r, -1.30, u); o.armRz = lerp(rest.rz, -0.55, u);
        o.torsoYaw = -0.28 * u;
      } else if (p < h + 0.14) {
        const v = easeOut((p - wind) / (h + 0.14 - wind));
        o.armLx = lerp(-1.62, -1.55, v); o.armLz = 0.20;
        o.armRx = lerp(-1.30, -1.10, v); o.armRz = lerp(-0.55, 0.55, v);
        o.torsoYaw = lerp(-0.28, 0, v);
      } else {
        const v = smooth((p - h - 0.14) / Math.max(0.01, 1 - h - 0.14));
        o.armLx = lerp(-1.55, rest.l, v); o.armRx = lerp(-1.10, rest.r, v);
        o.armRz = lerp(0.55, rest.rz, v); o.armLz = lerp(0.20, rest.lz, v);
        o.torsoYaw = 0;
      }
    }
    return o;
  }

  class FighterModel {
    constructor(U, cls, opts) {
      opts = opts || {};
      this.U = U;
      this.cls = cls;
      this.isBot = !!opts.bot;
      this.P = cls.palette;
      this.time = Math.random() * 10;

      this.root = N.create(null, null, { name: 'fighter-' + cls.id });
      this.roll = N.part(this.root, null, null, [0, 0.95, 0]);
      this.rig = N.part(this.roll, null, null, [0, -0.95, 0]);
      this.rigBaseY = -0.95;
      this.blockBlend = 0;
      this.walkBlend = 0;
      this.rootY = 0;

      const P = this.P;
      const soft = { specular: 0.05, shininess: 16 };

      // ----- ноги -----
      this.legs = [];
      for (const s of [-1, 1]) {
        const leg = N.part(this.rig, null, null, [s * 0.165, 0.88, 0]);
        N.part(leg, U.box, P.legs, [0, -0.41, 0], [0.31, 0.82, 0.33], null, soft);
        N.part(leg, U.box, P.boots, [0, -0.82, 0.03], [0.33, 0.14, 0.37], null, soft);
        this.legs.push(leg);
      }
      this.legL = this.legs[0];
      this.legR = this.legs[1];

      // ----- туловище -----
      this.torso = N.part(this.rig, U.box, P.torso, [0, 1.27, 0], [0.62, 0.78, 0.36], null, soft);
      N.part(this.rig, U.box, P.accent, [0, 0.94, 0], [0.65, 0.10, 0.39], null, soft);

      // ----- голова -----
      this.head = N.part(this.rig, null, null, [0, 1.90, 0]);
      N.part(this.head, U.box, SKIN, [0, 0, 0], [0.46, 0.46, 0.46], null, soft);
      // глаза
      for (const s of [-1, 1]) {
        N.part(this.head, U.box, DARK, [s * 0.095, 0.06, 0.232], [0.075, 0.10, 0.02], null, { castShadow: false });
        N.part(this.head, U.box, [1, 1, 1], [s * 0.075, 0.085, 0.238], [0.024, 0.026, 0.016], null, { castShadow: false });
      }
      // улыбка
      N.part(this.head, U.box, DARK, [0, -0.085, 0.232], [0.15, 0.03, 0.02], null, { castShadow: false });
      for (const s of [-1, 1]) {
        N.part(this.head, U.box, DARK, [s * 0.085, -0.066, 0.232], [0.035, 0.055, 0.02], null, { castShadow: false });
      }

      // ----- руки -----
      this.arms = {};
      for (const s of [1, -1]) {
        const arm = N.part(this.rig, null, null, [s * 0.45, 1.61, 0]);
        N.part(arm, U.box, P.arms, [0, -0.36, 0], [0.27, 0.78, 0.29], null, soft);
        N.part(arm, U.box, SKIN, [0, -0.80, 0.01], [0.25, 0.16, 0.31], null, soft);
        if (s === 1) this.armR = arm; else this.armL = arm;
      }

      // ----- оружие и детали класса -----
      this.shield = null;
      this.weaponRoot = null;
      this.bow = null;
      this._accessories();
      this._weapon();
      this._applyClassExtras();
    }

    _box(parent, color, pos, scale, rot, opts) {
      return N.part(parent, this.U.box, color, pos, scale, rot, opts || { specular: 0.08, shininess: 20 });
    }

    _accessories() {
      const U = this.U, P = this.P, head = this.head, id = this.cls.id;
      const metalOpts = { specular: 0.45, shininess: 48 };

      if (id === 'sword' || id === 'spear') {
        for (const s of [-1, 1]) this._box(this.rig, P.metal, [s * 0.46, 1.69, 0], [0.34, 0.15, 0.38], null, metalOpts);
        this._box(head, P.metal, [0, 0.24, 0], [0.50, 0.14, 0.50], null, metalOpts);
        for (const s of [-1, 1]) this._box(head, P.metal, [s * 0.245, 0.04, 0], [0.05, 0.28, 0.42], null, metalOpts);
        // гребень шлема
        this._box(head, P.cloth, [0, 0.37, 0], [0.12, 0.16, 0.44], null, { specular: 0.05 });
        this._box(head, P.cloth, [0, 0.31, -0.28], [0.10, 0.28, 0.16], [-0.55, 0, 0], { specular: 0.05 });
        // юбка из ремней
        this._box(this.rig, P.cloth, [0, 0.77, 0], [0.64, 0.27, 0.38], null, { specular: 0.04 });
        if (id === 'spear') {
          this._box(this.rig, P.accent, [0, 0.65, 0], [0.66, 0.06, 0.40], null, { specular: 0.1 });
        }
      } else if (id === 'bow') {
        // капюшон
        this._box(head, P.cloth, [0, 0.25, 0], [0.52, 0.13, 0.52], null, { specular: 0.04 });
        for (const s of [-1, 1]) this._box(head, P.cloth, [s * 0.245, 0.06, -0.01], [0.07, 0.35, 0.48], null, { specular: 0.04 });
        this._box(head, P.cloth, [0, 0.03, -0.245], [0.50, 0.42, 0.07], null, { specular: 0.04 });
        this._box(head, P.cloth, [0, 0.31, -0.10], [0.26, 0.10, 0.28], [0.35, 0, 0], { specular: 0.04 });
        // наручи
        for (const s of [1, -1]) {
          const arm = s === 1 ? this.armR : this.armL;
          this._box(arm, P.accent, [0, -0.46, 0], [0.30, 0.17, 0.32], null, { specular: 0.05 });
        }
        // колчан со стрелами за спиной
        const q = N.part(this.rig, null, null, [-0.24, 1.42, -0.30], [1, 1, 1], [0.18, 0, 0.42]);
        N.part(q, U.cylinder, P.accent, [0, 0, 0], [0.10, 0.62, 0.10], null, { specular: 0.06 });
        for (let i = 0; i < 3; i++) {
          const ox = (i - 1) * 0.055;
          N.part(q, U.cylinder, BONE, [ox, 0.37, (i - 1) * 0.03], [0.018, 0.16, 0.018], null, { castShadow: false });
          N.part(q, U.box, P.cloth, [ox, 0.45, (i - 1) * 0.03], [0.07, 0.07, 0.02], null, { castShadow: false });
        }
      } else if (id === 'axe') {
        // меховая накидка
        this._box(this.rig, P.cloth, [0, 1.57, 0], [0.74, 0.22, 0.48], null, { specular: 0.04 });
        for (const s of [-1, 1]) this._box(this.rig, P.cloth, [s * 0.47, 1.67, 0], [0.40, 0.24, 0.42], null, { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 0.80, 0.02], [0.56, 0.30, 0.40], null, { specular: 0.04 });
        for (const s of [1, -1]) {
          const arm = s === 1 ? this.armR : this.armL;
          this._box(arm, P.accent, [0, -0.48, 0], [0.30, 0.18, 0.32], null, { specular: 0.05 });
        }
        // рогатый шлем
        this._box(head, P.metal, [0, 0.24, 0], [0.50, 0.15, 0.50], null, metalOpts);
        for (const s of [-1, 1]) {
          N.part(head, U.cone, BONE, [s * 0.32, 0.27, 0], [0.085, 0.32, 0.085], [0, 0, -s * 1.05], { specular: 0.1 });
        }
        this._box(head, P.accent, [0, 0.18, 0.235], [0.30, 0.05, 0.03], null, { specular: 0.05 });
      } else if (id === 'daggers') {
        const hood = [0.10, 0.11, 0.16];
        this._box(head, hood, [0, 0.25, 0], [0.52, 0.13, 0.52], null, { specular: 0.03 });
        for (const s of [-1, 1]) this._box(head, hood, [s * 0.245, 0.06, -0.01], [0.07, 0.35, 0.48], null, { specular: 0.03 });
        this._box(head, hood, [0, 0.03, -0.245], [0.50, 0.42, 0.07], null, { specular: 0.03 });
        this._box(head, hood, [0, -0.10, 0.236], [0.36, 0.14, 0.03], null, { specular: 0.03 }); // маска
        // плащ
        this._box(this.rig, P.cloth, [0, 1.28, -0.255], [0.56, 0.78, 0.06], [0.13, 0, 0], { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 1.64, -0.215], [0.62, 0.09, 0.10], null, { specular: 0.1 });
        for (const s of [-1, 1]) this._box(this.rig, P.accent, [s * 0.25, 1.62, 0.16], [0.06, 0.34, 0.05], null, { specular: 0.1 });
        for (const s of [1, -1]) {
          const arm = s === 1 ? this.armR : this.armL;
          this._box(arm, P.accent, [0, -0.50, 0], [0.295, 0.12, 0.315], null, { specular: 0.08 });
        }
      } else if (id === 'hammer') {
        // тяжёлые наплечники
        for (const s of [-1, 1]) {
          this._box(this.rig, P.metal, [s * 0.47, 1.70, 0], [0.40, 0.22, 0.46], null, metalOpts);
          this._box(this.rig, P.accent, [s * 0.47, 1.595, 0], [0.41, 0.045, 0.47], null, { specular: 0.2 });
        }
        // нагрудник
        this._box(this.rig, P.metal, [0, 1.34, 0.185], [0.50, 0.46, 0.04], null, metalOpts);
        this._box(this.rig, P.accent, [0, 1.56, 0.19], [0.52, 0.06, 0.05], null, { specular: 0.2 });
        this._box(this.rig, P.accent, [0, 1.10, 0.19], [0.38, 0.06, 0.05], null, { specular: 0.2 });
        // шлем-ведро
        this._box(head, P.metal, [0, 0.13, -0.005], [0.52, 0.36, 0.54], null, metalOpts);
        this._box(head, P.metal, [0, 0.30, 0], [0.40, 0.08, 0.42], null, metalOpts);
        this._box(head, [0.06, 0.06, 0.08], [0, 0.07, 0.262], [0.34, 0.06, 0.03], null, { castShadow: false });
        for (const s of [-1, 1]) this._box(head, [0.10, 0.10, 0.13], [s * 0.09, 0.07, 0.272], [0.06, 0.035, 0.02], null, { castShadow: false });
        this._box(head, P.accent, [0, 0.245, 0.262], [0.38, 0.04, 0.03], null, { specular: 0.2 });
        for (const s of [-1, 1]) this._box(this.rig, P.metal, [0, 1.58, 0], [0.70, 0.14, 0.44], null, metalOpts);
        // броня на ногах
        for (const leg of [this.legL, this.legR]) {
          this._box(leg, P.metal, [0, -0.40, 0.17], [0.27, 0.42, 0.05], null, metalOpts);
        }
      } else if (id === 'samurai') {
        // кабуто с золотым полумесяцем
        this._box(head, P.metal, [0, 0.24, 0], [0.52, 0.16, 0.52], null, metalOpts);
        this._box(head, P.metal, [0, 0.19, 0], [0.56, 0.06, 0.56], null, metalOpts);
        for (const s of [-1, 1]) this._box(head, P.metal, [s * 0.30, 0.10, -0.02], [0.09, 0.24, 0.46], [0, 0, s * 0.25], metalOpts);
        this._box(head, P.accent, [0, 0.36, 0.255], [0.07, 0.20, 0.05], null, metalOpts);
        for (const s of [-1, 1]) this._box(head, P.accent, [s * 0.11, 0.40, 0.255], [0.06, 0.22, 0.05], [0, 0, s * 0.55], metalOpts);
        // лакированные наплечники и набедренники
        for (const s of [-1, 1]) {
          this._box(this.rig, P.cloth, [s * 0.48, 1.68, 0], [0.42, 0.20, 0.46], null, metalOpts);
          this._box(this.rig, P.accent, [s * 0.48, 1.585, 0], [0.43, 0.05, 0.47], null, metalOpts);
        }
        this._box(this.rig, P.cloth, [0, 0.78, 0], [0.66, 0.30, 0.40], null, { specular: 0.05 });
        this._box(this.rig, P.accent, [0, 0.95, 0], [0.67, 0.07, 0.41], null, metalOpts);
        for (const s of [-1, 1]) this._box(this.rig, P.accent, [s * 0.17, 0.76, 0.20], [0.10, 0.24, 0.03], null, metalOpts);
      } else if (id === 'slinger') {
        // косынка на голове
        this._box(head, P.cloth, [0, 0.25, 0], [0.54, 0.12, 0.54], null, { specular: 0.03 });
        for (const s of [-1, 1]) this._box(head, P.cloth, [s * 0.25, 0.08, -0.01], [0.07, 0.30, 0.48], null, { specular: 0.03 });
        this._box(head, P.cloth, [0, 0.04, -0.245], [0.50, 0.36, 0.07], null, { specular: 0.03 });
        this._box(this.rig, P.cloth, [0, 1.58, 0], [0.60, 0.14, 0.46], null, { specular: 0.03 });
        this._box(this.rig, P.accent, [0, 0.95, 0], [0.65, 0.10, 0.39], null, { specular: 0.05 });
        this._box(this.rig, P.accent, [0.26, 0.86, 0.16], [0.20, 0.20, 0.14], null, { specular: 0.05 });
        this._box(this.rig, P.cloth, [0, 0.78, 0], [0.62, 0.26, 0.38], null, { specular: 0.03 });
        for (const s of [1, -1]) {
          const arm = s === 1 ? this.armR : this.armL;
          this._box(arm, P.accent, [0, -0.46, 0], [0.29, 0.13, 0.31], null, { specular: 0.05 });
        }
      } else if (id === 'reaper') {
        const hood = [0.10, 0.10, 0.13];
        this._box(head, hood, [0, 0.25, 0], [0.54, 0.14, 0.54], null, { specular: 0.03 });
        for (const s of [-1, 1]) this._box(head, hood, [s * 0.25, 0.05, -0.01], [0.08, 0.38, 0.50], null, { specular: 0.03 });
        this._box(head, hood, [0, 0.02, -0.25], [0.52, 0.44, 0.08], null, { specular: 0.03 });
        // костяная маска-челюсть
        this._box(head, BONE, [0, -0.10, 0.243], [0.34, 0.13, 0.03], null, { specular: 0.1 });
        for (const s of [-1, 1]) this._box(head, [0.12, 0.1, 0.08], [s * 0.075, -0.11, 0.262], [0.03, 0.09, 0.012], null, { castShadow: false });
        // рваный плащ и костяные наплечники
        this._box(this.rig, P.cloth, [0, 1.25, -0.255], [0.60, 0.90, 0.06], [0.12, 0, 0], { specular: 0.03 });
        for (const s of [-1, 0, 1]) this._box(this.rig, P.cloth, [s * 0.2, 0.74, -0.30], [0.18, 0.30, 0.05], [0.12, 0, 0], { specular: 0.03 });
        this._box(this.rig, P.accent, [0, 1.66, -0.215], [0.64, 0.09, 0.10], null, metalOpts);
        for (const s of [-1, 1]) this._box(this.rig, BONE, [s * 0.47, 1.70, 0], [0.30, 0.13, 0.40], [0, 0, s * 0.2], { specular: 0.1 });
      } else if (id === 'guard') {
        for (const s of [-1, 1]) this._box(this.rig, P.metal, [s * 0.46, 1.69, 0], [0.36, 0.16, 0.40], null, metalOpts);
        this._box(head, P.metal, [0, 0.24, 0], [0.50, 0.15, 0.50], null, metalOpts);
        for (const s of [-1, 1]) this._box(head, P.metal, [s * 0.245, 0.04, 0], [0.05, 0.28, 0.42], null, metalOpts);
        this._box(head, P.cloth, [0, 0.38, 0], [0.12, 0.18, 0.46], null, { specular: 0.04 });
        this._box(head, P.cloth, [0, 0.31, -0.30], [0.10, 0.30, 0.16], [-0.55, 0, 0], { specular: 0.04 });
        this._box(this.rig, P.cloth, [0, 0.78, 0], [0.64, 0.28, 0.38], null, { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 0.65, 0], [0.66, 0.06, 0.40], null, metalOpts);
        this._box(this.rig, P.cloth, [0, 1.36, 0.185], [0.28, 0.42, 0.03], null, { specular: 0.04 });
      } else if (id === 'tamer') {
        // широкополая шляпа
        this._box(head, P.cloth, [0, 0.27, 0], [0.72, 0.05, 0.72], null, { specular: 0.05 });
        this._box(head, P.cloth, [0, 0.38, 0], [0.36, 0.20, 0.36], null, { specular: 0.05 });
        this._box(head, P.accent, [0, 0.305, 0], [0.38, 0.045, 0.38], null, metalOpts);
        // шейный платок и жилет
        this._box(this.rig, P.accent, [0, 1.60, 0.02], [0.58, 0.10, 0.44], null, { specular: 0.05 });
        this._box(this.rig, P.accent, [0.10, 1.44, -0.20], [0.14, 0.30, 0.06], [0.3, 0, 0.15], { specular: 0.05 });
        this._box(this.rig, P.cloth, [0, 1.30, 0.185], [0.36, 0.50, 0.03], null, { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 0.95, 0], [0.65, 0.09, 0.39], null, { specular: 0.08 });
        for (const s of [-1, 1]) this._box(this.rig, P.cloth, [s * 0.34, 1.52, 0], [0.22, 0.16, 0.42], null, { specular: 0.04 });
      } else if (id === 'mace') {
        for (const s of [-1, 1]) {
          this._box(this.rig, P.metal, [s * 0.47, 1.70, 0], [0.38, 0.20, 0.44], null, metalOpts);
          this._box(this.rig, P.accent, [s * 0.47, 1.60, 0], [0.39, 0.045, 0.45], null, metalOpts);
        }
        this._box(this.rig, P.metal, [0, 1.34, 0.185], [0.46, 0.44, 0.04], null, metalOpts);
        this._box(this.rig, P.cloth, [0, 0.77, 0], [0.64, 0.28, 0.38], null, { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 0.66, 0], [0.66, 0.06, 0.40], null, metalOpts);
        this._box(head, P.metal, [0, 0.24, 0], [0.50, 0.15, 0.50], null, metalOpts);
        for (const s of [-1, 1]) this._box(head, P.metal, [s * 0.245, 0.04, 0], [0.05, 0.28, 0.42], null, metalOpts);
        this._box(head, P.cloth, [0, 0.36, -0.02], [0.10, 0.14, 0.46], null, { specular: 0.04 });
        this._box(head, P.accent, [0, 0.185, 0.235], [0.34, 0.05, 0.03], null, metalOpts);
      } else if (id === 'flail') {
        // кожаный капюшон
        this._box(head, P.accent, [0, 0.25, 0], [0.54, 0.13, 0.52], null, { specular: 0.04 });
        for (const s of [-1, 1]) this._box(head, P.accent, [s * 0.25, 0.06, -0.01], [0.07, 0.34, 0.48], null, { specular: 0.04 });
        this._box(head, P.accent, [0, 0.03, -0.245], [0.50, 0.40, 0.07], null, { specular: 0.04 });
        // ремень через грудь
        this._box(this.rig, P.accent, [0, 1.32, 0.188], [0.11, 0.80, 0.03], [0, 0, 0.62], { specular: 0.06 });
        this._box(this.rig, P.accent, [0, 0.95, 0], [0.66, 0.10, 0.40], null, { specular: 0.06 });
        this._box(this.rig, P.cloth, [0, 0.78, 0], [0.62, 0.28, 0.38], null, { specular: 0.04 });
        for (const s of [-1, 1]) this._box(this.rig, P.cloth, [s * 0.47, 1.68, 0], [0.38, 0.18, 0.42], null, { specular: 0.04 });
        for (const s of [1, -1]) {
          const arm = s === 1 ? this.armR : this.armL;
          this._box(arm, P.cloth, [0, -0.46, 0], [0.30, 0.17, 0.32], null, { specular: 0.05 });
        }
      } else if (id === 'brawler') {
        // повязка на голове
        this._box(head, P.cloth, [0, 0.15, 0.235], [0.48, 0.075, 0.02], null, { specular: 0.04 });
        for (const s of [-1, 1]) this._box(head, P.cloth, [s * 0.245, 0.15, 0], [0.02, 0.075, 0.48], null, { specular: 0.04 });
        this._box(head, P.cloth, [0.05, 0.08, -0.28], [0.06, 0.26, 0.04], [0.3, 0, 0.25], { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 0.95, 0], [0.66, 0.11, 0.40], null, metalOpts);
        this._box(this.rig, P.cloth, [0, 1.54, 0], [0.64, 0.08, 0.39], null, { specular: 0.04 });
        this._box(this.armL, P.cloth, [0, -0.42, 0], [0.29, 0.10, 0.31], null, { specular: 0.04 });
      } else if (id === 'javelineer') {
        this._box(this.rig, P.metal, [-0.46, 1.69, 0], [0.34, 0.15, 0.38], null, metalOpts);
        this._box(head, P.metal, [0, 0.24, 0], [0.50, 0.14, 0.50], null, metalOpts);
        for (const s of [-1, 1]) this._box(head, P.metal, [s * 0.245, 0.04, 0], [0.05, 0.26, 0.42], null, metalOpts);
        this._box(head, P.cloth, [0, 0.36, 0], [0.11, 0.15, 0.44], null, { specular: 0.04 });
        this._box(head, P.cloth, [0, 0.30, -0.28], [0.09, 0.25, 0.15], [-0.55, 0, 0], { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 0.95, 0], [0.65, 0.10, 0.39], null, { specular: 0.06 });
        this._box(this.rig, P.cloth, [0, 0.78, 0], [0.62, 0.26, 0.38], null, { specular: 0.04 });
        // два запасных копья за спиной
        const j1 = N.part(this.rig, null, null, [0.10, 1.35, -0.30], [1, 1, 1], [0.15, 0, -0.55]);
        N.part(j1, U.cylinder, [0.42, 0.28, 0.16], [0, 0, 0], [0.045, 1.9, 0.045], null, { specular: 0.05 });
        N.part(j1, U.cone, P.metal, [0, 0.98, 0], [0.07, 0.2, 0.07], null, metalOpts);
        const j2 = N.part(this.rig, null, null, [0.16, 1.32, -0.33], [1, 1, 1], [0.15, 0, -0.42]);
        N.part(j2, U.cylinder, [0.42, 0.28, 0.16], [0, 0, 0], [0.045, 1.8, 0.045], null, { specular: 0.05 });
        N.part(j2, U.cone, P.metal, [0, 0.93, 0], [0.07, 0.2, 0.07], null, metalOpts);
      } else if (id === 'priest') {
        // митра
        this._box(head, P.cloth, [0, 0.42, 0], [0.32, 0.36, 0.32], null, { specular: 0.04 });
        this._box(head, P.cloth, [0, 0.60, 0], [0.22, 0.10, 0.22], null, { specular: 0.04 });
        this._box(head, P.accent, [0, 0.33, 0], [0.40, 0.06, 0.40], null, metalOpts);
        this._box(head, P.accent, [0, 0.45, 0.172], [0.05, 0.22, 0.03], null, metalOpts);
        this._box(head, P.accent, [0, 0.49, 0.172], [0.14, 0.05, 0.03], null, metalOpts);
        // длинная ряса
        this._box(this.rig, P.cloth, [0, 0.80, 0], [0.66, 0.36, 0.40], null, { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 0.95, 0], [0.67, 0.07, 0.41], null, metalOpts);
        for (const s of [-1, 1]) this._box(this.rig, P.accent, [s * 0.14, 1.24, 0.19], [0.10, 0.56, 0.025], null, metalOpts);
        this._box(this.rig, P.accent, [0, 1.38, 0.20], [0.14, 0.14, 0.03], null, metalOpts);
        for (const s of [-1, 1]) this._box(this.rig, P.cloth, [s * 0.455, 1.66, 0], [0.34, 0.14, 0.40], null, { specular: 0.04 });
      } else if (id === 'pyromancer') {
        // остроконечная шляпа
        this._box(head, P.cloth, [0, 0.26, 0], [0.64, 0.055, 0.64], null, { specular: 0.04 });
        N.part(head, U.cone, P.cloth, [0, 0.58, 0], [0.28, 0.62, 0.28], null, { specular: 0.04 });
        this._box(head, P.accent, [0, 0.30, 0], [0.44, 0.05, 0.44], null, metalOpts);
        // мантия
        this._box(this.rig, P.cloth, [0, 0.78, 0], [0.66, 0.32, 0.40], null, { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 0.95, 0], [0.67, 0.07, 0.41], null, metalOpts);
        this._box(this.rig, P.accent, [0, 1.10, 0.19], [0.16, 0.34, 0.025], null, metalOpts);
        N.part(this.rig, U.sphere, [1.0, 0.55, 0.16], [0, 1.40, 0.20], [0.10, 0.13, 0.05], null, { emissive: [0.7, 0.25, 0.05], castShadow: false });
        for (const s of [-1, 1]) this._box(this.rig, P.cloth, [s * 0.455, 1.66, 0], [0.36, 0.16, 0.42], null, { specular: 0.04 });
      } else if (id === 'crossbow') {
        // шапочка с пером
        this._box(head, P.cloth, [0, 0.25, 0], [0.52, 0.14, 0.52], null, { specular: 0.04 });
        this._box(head, P.accent, [0, 0.185, 0], [0.54, 0.045, 0.54], null, { specular: 0.05 });
        this._box(head, P.metal, [0.31, 0.36, -0.02], [0.05, 0.30, 0.16], [0, 0, -0.35], { specular: 0.1 });
        for (const s of [1, -1]) {
          const arm = s === 1 ? this.armR : this.armL;
          this._box(arm, P.accent, [0, -0.46, 0], [0.30, 0.17, 0.32], null, { specular: 0.05 });
        }
        this._box(this.rig, P.cloth, [0, 1.32, 0.185], [0.34, 0.46, 0.03], null, { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 1.30, 0.19], [0.08, 0.72, 0.03], [0, 0, 0.6], { specular: 0.05 });
        // колчан с болтами
        const q = N.part(this.rig, null, null, [0.24, 1.42, -0.30], [1, 1, 1], [-0.18, 0, -0.42]);
        N.part(q, U.cylinder, P.accent, [0, 0, 0], [0.10, 0.56, 0.10], null, { specular: 0.05 });
        for (let i = 0; i < 3; i++) {
          const ox = (i - 1) * 0.05;
          N.part(q, U.box, P.metal, [ox, 0.34, (i - 1) * 0.03], [0.035, 0.24, 0.035], null, { castShadow: false });
          N.part(q, U.box, [0.85, 0.86, 0.9], [ox, 0.47, (i - 1) * 0.03], [0.09, 0.05, 0.03], null, { castShadow: false });
        }
      } else if (id === 'lumberjack') {
        // вязаная шапка и борода
        this._box(head, P.cloth, [0, 0.25, 0], [0.52, 0.17, 0.52], null, { specular: 0.03 });
        this._box(head, P.accent, [0, 0.17, 0], [0.54, 0.07, 0.54], null, { specular: 0.03 });
        this._box(head, [0.42, 0.24, 0.12], [0, -0.20, 0.20], [0.36, 0.22, 0.10], null, { specular: 0.04 });
        for (const s of [-1, 1]) this._box(head, [0.42, 0.24, 0.12], [s * 0.14, -0.22, 0.135], [0.12, 0.26, 0.08], null, { specular: 0.04 });
        // подтяжки
        for (const s of [-1, 1]) this._box(this.rig, P.accent, [s * 0.15, 1.28, 0.188], [0.07, 0.66, 0.03], [0, 0, s * 0.05], { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 0.95, 0], [0.66, 0.10, 0.40], null, { specular: 0.06 });
        this._box(this.rig, P.cloth, [0, 0.77, 0], [0.62, 0.26, 0.38], null, { specular: 0.04 });
        for (const s of [-1, 1]) this._box(this.rig, P.cloth, [s * 0.455, 1.66, 0], [0.30, 0.12, 0.36], null, { specular: 0.04 });
        for (const s of [1, -1]) {
          const arm = s === 1 ? this.armR : this.armL;
          this._box(arm, P.accent, [0, -0.46, 0], [0.30, 0.16, 0.32], null, { specular: 0.05 });
        }
      } else if (id === 'breaker') {
        // каска с лампой
        this._box(head, P.metal, [0, 0.24, 0], [0.50, 0.15, 0.50], null, metalOpts);
        this._box(head, P.metal, [0, 0.17, 0.04], [0.56, 0.05, 0.60], null, metalOpts);
        N.part(head, U.box, P.accent, [0, 0.30, 0.26], [0.13, 0.13, 0.08], null, { emissive: [0.45, 0.36, 0.16], specular: 0.2 });
        N.part(head, U.box, [1.0, 0.95, 0.7], [0, 0.30, 0.305], [0.07, 0.07, 0.02], null, { shader: 'unlit', emissive: [0.9, 0.85, 0.6], castShadow: false });
        // нагрудник и нарукавники
        this._box(this.rig, P.cloth, [0, 1.32, 0.185], [0.44, 0.42, 0.04], null, { specular: 0.05 });
        this._box(this.rig, P.accent, [0, 0.95, 0], [0.66, 0.10, 0.40], null, metalOpts);
        for (const s of [-1, 1]) this._box(this.rig, P.accent, [s * 0.46, 1.68, 0], [0.36, 0.15, 0.40], null, { specular: 0.1 });
        for (const s of [1, -1]) {
          const arm = s === 1 ? this.armR : this.armL;
          this._box(arm, P.accent, [0, -0.46, 0], [0.31, 0.20, 0.33], null, { specular: 0.08 });
        }
        for (const leg of [this.legL, this.legR]) this._box(leg, P.cloth, [0, -0.40, 0.17], [0.27, 0.30, 0.05], null, { specular: 0.04 });
      } else if (id === 'paladin') {
        // шлем с крестом
        this._box(head, P.metal, [0, 0.13, 0], [0.52, 0.36, 0.54], null, metalOpts);
        this._box(head, P.accent, [0, 0.33, 0], [0.30, 0.06, 0.50], null, metalOpts);
        this._box(head, [0.05, 0.05, 0.07], [0, 0.07, 0.262], [0.34, 0.06, 0.03], null, { castShadow: false });
        this._box(head, P.accent, [0, 0.16, 0.276], [0.055, 0.30, 0.03], null, metalOpts);
        this._box(head, P.accent, [0, 0.21, 0.276], [0.17, 0.055, 0.03], null, metalOpts);
        // большие наплечники и нагрудник с крестом
        for (const s of [-1, 1]) {
          this._box(this.rig, P.metal, [s * 0.48, 1.70, 0], [0.42, 0.22, 0.46], null, metalOpts);
          this._box(this.rig, P.accent, [s * 0.48, 1.59, 0], [0.43, 0.05, 0.47], null, metalOpts);
        }
        this._box(this.rig, P.metal, [0, 1.34, 0.185], [0.48, 0.44, 0.04], null, metalOpts);
        this._box(this.rig, P.accent, [0, 1.36, 0.20], [0.05, 0.28, 0.03], null, metalOpts);
        this._box(this.rig, P.accent, [0, 1.40, 0.20], [0.18, 0.05, 0.03], null, metalOpts);
        // табард и плащ
        this._box(this.rig, P.cloth, [0, 1.05, 0.19], [0.34, 0.56, 0.03], null, { specular: 0.04 });
        this._box(this.rig, P.accent, [0, 1.05, 0.205], [0.06, 0.50, 0.03], null, metalOpts);
        this._box(this.rig, P.cloth, [0, 1.22, -0.26], [0.64, 0.95, 0.06], [0.12, 0, 0], { specular: 0.04 });
        for (const leg of [this.legL, this.legR]) this._box(leg, P.metal, [0, -0.40, 0.17], [0.27, 0.42, 0.05], null, metalOpts);
      }
    }

    _weapon() {
      const U = this.U, P = this.P, id = this.cls.id;
      const metalOpts = { specular: 0.55, shininess: 46 };
      const woodOpts = { specular: 0.05, shininess: 12 };

      if (id === 'sword') {
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        this._box(w, [0.24, 0.15, 0.10], [0, -0.05, 0], [0.055, 0.22, 0.055], null, woodOpts);
        N.part(w, U.sphere, P.accent, [0, 0.07, 0], [0.075, 0.075, 0.075], null, metalOpts);
        this._box(w, P.accent, [0, -0.18, 0], [0.36, 0.07, 0.12], null, metalOpts);
        this._box(w, P.metal, [0, -0.62, 0], [0.13, 0.82, 0.045], null, metalOpts);
        this._box(w, BRIGHT, [0, -0.62, 0], [0.04, 0.84, 0.065], null, metalOpts);
        this._box(w, P.metal, [0, -1.07, 0], [0.08, 0.10, 0.045], null, metalOpts);
      } else if (id === 'spear') {
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.42, 0.28, 0.16], [0, -0.60, 0], [0.05, 2.5, 0.05], null, woodOpts);
        N.part(w, U.cylinder, P.accent, [0, -1.80, 0], [0.075, 0.12, 0.075], null, metalOpts);
        N.part(w, U.cone, P.metal, [0, -1.99, 0], [0.095, 0.34, 0.095], [Math.PI, 0, 0], metalOpts);
        N.part(w, U.sphere, P.accent, [0, 0.67, 0], [0.068, 0.068, 0.068], null, metalOpts);
      } else if (id === 'axe') {
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.42, 0.28, 0.16], [0, -0.52, 0], [0.06, 1.76, 0.06], null, woodOpts);
        this._box(w, P.accent, [0, -1.12, 0], [0.16, 0.26, 0.18], null, metalOpts);
        this._box(w, P.metal, [0.27, -1.12, 0], [0.50, 0.52, 0.10], null, metalOpts);
        this._box(w, BRIGHT, [0.54, -1.12, 0], [0.10, 0.56, 0.13], null, metalOpts);
        this._box(w, P.metal, [-0.14, -1.12, 0], [0.16, 0.16, 0.09], null, metalOpts);
        N.part(w, U.sphere, P.accent, [0, 0.37, 0], [0.075, 0.075, 0.075], null, metalOpts);
      } else if (id === 'daggers') {
        for (const arm of [this.armL, this.armR]) {
          const w = N.part(arm, null, null, [0, -0.84, 0.05]);
          if (arm === this.armR) this.weaponRoot = w;
          this._box(w, [0.20, 0.13, 0.10], [0, -0.04, 0], [0.055, 0.17, 0.055], null, woodOpts);
          this._box(w, P.accent, [0, -0.14, 0], [0.23, 0.05, 0.10], null, metalOpts);
          this._box(w, P.metal, [0, -0.40, 0], [0.10, 0.48, 0.035], null, metalOpts);
          this._box(w, BRIGHT, [0, -0.40, 0], [0.032, 0.50, 0.05], null, metalOpts);
          this._box(w, P.metal, [0, -0.68, 0], [0.055, 0.085, 0.035], null, metalOpts);
        }
      } else if (id === 'hammer') {
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.36, 0.36, 0.40], [0, -0.52, 0], [0.055, 1.86, 0.055], null, woodOpts);
        this._box(w, P.metal, [0, -1.30, 0], [0.66, 0.42, 0.42], null, metalOpts);
        for (const s of [-1, 1]) this._box(w, P.accent, [s * 0.31, -1.30, 0], [0.075, 0.45, 0.45], null, metalOpts);
        this._box(w, P.accent, [0, -1.30, 0.215], [0.17, 0.20, 0.03], null, metalOpts);
        this._box(w, P.accent, [0, -1.30, -0.215], [0.17, 0.20, 0.03], null, metalOpts);
        N.part(w, U.sphere, P.accent, [0, 0.42, 0], [0.08, 0.08, 0.08], null, metalOpts);
      } else if (id === 'bow') {
        // лук закреплён перед левым плечом, тетива — вертикальная
        this.bow = N.part(this.rig, null, null, [-0.46, 1.42, 0.42], [0.86, 0.44, 0.34], [0, -Math.PI / 2, -Math.PI / 2]);
        N.part(this.bow, U.torusArc, P.accent, [0, 0, 0], [1, 1, 1], null, { specular: 0.15, shininess: 20 });
        N.part(this.bow, U.torusArc, BRIGHT, [0, -0.11, 0], [0.62, 0.62, 0.42], [0, 0, 0], { castShadow: false });
        N.part(this.rig, U.box, [0.96, 0.94, 0.86], [-0.46, 1.42, 0.42], [0.016, 1.72, 0.016], null, { castShadow: false });
      } else if (id === 'samurai') {
        // катана
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        this._box(w, [0.16, 0.12, 0.16], [0, -0.08, 0], [0.05, 0.26, 0.055], null, woodOpts);
        this._box(w, P.accent, [0, -0.08, 0], [0.058, 0.06, 0.062], null, metalOpts);
        N.part(w, U.cylinder, P.accent, [0, -0.245, 0], [0.16, 0.035, 0.16], null, metalOpts);
        this._box(w, P.metal, [0.01, -0.74, 0], [0.085, 1.0, 0.035], [0, 0, 0.035], metalOpts);
        this._box(w, BRIGHT, [0.03, -0.74, 0], [0.03, 1.0, 0.05], [0, 0, 0.035], metalOpts);
        this._box(w, P.metal, [0.03, -1.27, 0], [0.05, 0.12, 0.035], [0, 0, 0.22], metalOpts);
      } else if (id === 'slinger') {
        // праща с камнем в левой руке
        const sl = N.part(this.rig, null, null, [-0.44, 1.46, 0.44]);
        this.weaponRoot = sl;
        this._box(sl, P.accent, [0, 0.16, 0], [0.20, 0.16, 0.14], null, { specular: 0.06 });
        N.part(sl, U.sphere, [0.60, 0.58, 0.52], [0, 0.17, 0.06], [0.11, 0.11, 0.11], null, { specular: 0.1 });
        this._box(sl, P.accent, [-0.07, -0.14, 0], [0.025, 0.46, 0.025], [0, 0, 0.16], { specular: 0.04 });
        this._box(sl, P.accent, [0.07, -0.14, 0], [0.025, 0.46, 0.025], [0, 0, -0.16], { specular: 0.04 });
        this._box(sl, [0.30, 0.22, 0.14], [0, -0.38, 0], [0.08, 0.12, 0.06], null, { specular: 0.04 });
      } else if (id === 'reaper') {
        // коса
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.34, 0.25, 0.17], [0, -0.55, 0], [0.055, 2.35, 0.055], null, woodOpts);
        this._box(w, P.accent, [0, 0.60, 0], [0.08, 0.10, 0.08], null, metalOpts);
        this._box(w, P.metal, [0.26, -1.66, 0], [0.58, 0.13, 0.06], [0, 0, 0.10], metalOpts);
        this._box(w, P.metal, [0.62, -1.79, 0], [0.36, 0.11, 0.055], [0, 0, 0.55], metalOpts);
        this._box(w, P.metal, [0.83, -1.98, 0], [0.22, 0.09, 0.05], [0, 0, 1.0], metalOpts);
        this._box(w, BRIGHT, [0.30, -1.73, 0], [0.58, 0.05, 0.07], [0, 0, 0.10], metalOpts);
        this._box(w, BRIGHT, [0.64, -1.84, 0], [0.36, 0.045, 0.065], [0, 0, 0.55], metalOpts);
        this._box(w, BRIGHT, [0.86, -2.02, 0], [0.22, 0.04, 0.06], [0, 0, 1.0], metalOpts);
        this._box(w, P.accent, [0.05, -1.62, 0], [0.16, 0.18, 0.10], null, metalOpts);
      } else if (id === 'guard') {
        // алебарда
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.36, 0.27, 0.18], [0, -0.55, 0], [0.055, 2.6, 0.055], null, woodOpts);
        this._box(w, P.accent, [0, -1.55, 0], [0.15, 0.24, 0.15], null, metalOpts);
        N.part(w, U.cone, P.metal, [0, -2.06, 0], [0.09, 0.36, 0.09], [Math.PI, 0, 0], metalOpts);
        this._box(w, P.metal, [0.26, -1.58, 0], [0.46, 0.36, 0.07], null, metalOpts);
        this._box(w, BRIGHT, [0.51, -1.58, 0], [0.09, 0.40, 0.09], null, metalOpts);
        this._box(w, P.metal, [-0.13, -1.58, 0], [0.16, 0.14, 0.07], null, metalOpts);
        N.part(w, U.sphere, P.accent, [0, 0.73, 0], [0.07, 0.07, 0.07], null, metalOpts);
      } else if (id === 'tamer') {
        // плеть
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        this._box(w, [0.20, 0.13, 0.10], [0, -0.06, 0], [0.06, 0.32, 0.06], null, woodOpts);
        this._box(w, P.accent, [0, -0.10, 0], [0.07, 0.06, 0.07], null, metalOpts);
        this._box(w, [0.24, 0.17, 0.10], [0.01, -0.48, 0.04], [0.04, 0.52, 0.04], [0.16, 0, 0], woodOpts);
        this._box(w, [0.24, 0.17, 0.10], [0.03, -0.98, 0.13], [0.036, 0.52, 0.036], [0.36, 0, 0.04], woodOpts);
        this._box(w, [0.24, 0.17, 0.10], [0.06, -1.44, 0.27], [0.033, 0.46, 0.033], [0.62, 0, 0.06], woodOpts);
        this._box(w, BRIGHT, [0.08, -1.70, 0.43], [0.05, 0.12, 0.05], [0.62, 0, 0.06], metalOpts);
      } else if (id === 'mace') {
        // шипастая булава
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.34, 0.30, 0.24], [0, -0.50, 0], [0.06, 1.45, 0.06], null, woodOpts);
        this._box(w, P.accent, [0, -1.10, 0], [0.15, 0.22, 0.15], null, metalOpts);
        N.part(w, U.sphere, P.metal, [0, -1.33, 0], [0.30, 0.30, 0.30], null, metalOpts);
        N.part(w, U.cone, P.metal, [0.38, -1.33, 0], [0.075, 0.22, 0.075], [0, 0, -Math.PI / 2], metalOpts);
        N.part(w, U.cone, P.metal, [-0.38, -1.33, 0], [0.075, 0.22, 0.075], [0, 0, Math.PI / 2], metalOpts);
        N.part(w, U.cone, P.metal, [0, -1.33, 0.38], [0.075, 0.22, 0.075], [Math.PI / 2, 0, 0], metalOpts);
        N.part(w, U.cone, P.metal, [0, -1.33, -0.38], [0.075, 0.22, 0.075], [-Math.PI / 2, 0, 0], metalOpts);
        N.part(w, U.cone, P.metal, [0, -1.66, 0], [0.085, 0.24, 0.085], [Math.PI, 0, 0], metalOpts);
        N.part(w, U.cone, P.metal, [0, -1.00, 0], [0.07, 0.18, 0.07], null, metalOpts);
        N.part(w, U.sphere, P.accent, [0, 0.27, 0], [0.07, 0.07, 0.07], null, metalOpts);
      } else if (id === 'flail') {
        // цеп с шипастым шаром
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.22, 0.15, 0.12], [0, -0.16, 0], [0.065, 0.48, 0.065], null, woodOpts);
        N.part(w, U.sphere, P.accent, [0, 0.10, 0], [0.075, 0.075, 0.075], null, metalOpts);
        N.part(w, U.cylinder, [0.36, 0.36, 0.38], [0, -0.58, 0], [0.028, 0.42, 0.028], null, metalOpts);
        N.part(w, U.cylinder, [0.36, 0.36, 0.38], [0.02, -0.95, 0.02], [0.028, 0.36, 0.028], [0.08, 0, 0.06], metalOpts);
        N.part(w, U.sphere, P.metal, [0.03, -1.22, 0.05], [0.25, 0.25, 0.25], null, metalOpts);
        N.part(w, U.cone, P.metal, [0.33, -1.22, 0.05], [0.07, 0.2, 0.07], [0, 0, -Math.PI / 2], metalOpts);
        N.part(w, U.cone, P.metal, [-0.27, -1.22, 0.05], [0.07, 0.2, 0.07], [0, 0, Math.PI / 2], metalOpts);
        N.part(w, U.cone, P.metal, [0.03, -1.22, 0.35], [0.07, 0.2, 0.07], [Math.PI / 2, 0, 0], metalOpts);
        N.part(w, U.cone, P.metal, [0.03, -1.22, -0.25], [0.07, 0.2, 0.07], [-Math.PI / 2, 0, 0], metalOpts);
        N.part(w, U.cone, P.metal, [0.03, -1.54, 0.05], [0.08, 0.22, 0.08], [Math.PI, 0, 0], metalOpts);
        N.part(w, U.cone, P.metal, [0.03, -0.90, 0.05], [0.07, 0.18, 0.07], null, metalOpts);
      } else if (id === 'brawler') {
        // большие боевые рукавицы с стальными накладками
        for (const arm of [this.armL, this.armR]) {
          this._box(arm, P.cloth, [0, -0.82, 0.02], [0.32, 0.27, 0.36], null, { specular: 0.08 });
          this._box(arm, [0.92, 0.86, 0.72], [0, -0.70, 0.02], [0.33, 0.07, 0.37], null, { specular: 0.04 });
          this._box(arm, P.metal, [0, -0.80, 0.20], [0.28, 0.07, 0.06], null, metalOpts);
          this._box(arm, P.metal, [0, -0.90, 0.20], [0.28, 0.05, 0.06], null, metalOpts);
        }
      } else if (id === 'javelineer') {
        // метательное копьё
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.42, 0.28, 0.16], [0, -0.42, 0], [0.045, 1.9, 0.045], null, woodOpts);
        this._box(w, P.accent, [0, -0.20, 0], [0.07, 0.20, 0.07], null, metalOpts);
        N.part(w, U.cone, P.metal, [0, -1.48, 0], [0.085, 0.32, 0.085], [Math.PI, 0, 0], metalOpts);
        for (let i = 0; i < 2; i++) this._box(w, P.accent, [0, 0.44, 0], [0.11, 0.16, 0.02], [0, i * Math.PI / 2, 0], { castShadow: false });
      } else if (id === 'priest') {
        // посох света с солнечным диском
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.80, 0.76, 0.66], [0, -0.15, 0], [0.05, 2.1, 0.05], null, woodOpts);
        N.part(w, U.torus, P.accent, [0, 1.0, 0], [0.19, 0.19, 0.13], null, metalOpts);
        N.part(w, U.sphere, [1.0, 0.95, 0.7], [0, 1.0, 0], [0.10, 0.10, 0.10], null, { shader: 'unlit', emissive: [0.85, 0.75, 0.45], castShadow: false });
        this._box(w, P.accent, [0, 0.82, 0], [0.12, 0.10, 0.12], null, metalOpts);
        this._box(w, P.accent, [0, -1.22, 0], [0.08, 0.10, 0.08], null, metalOpts);
      } else if (id === 'pyromancer') {
        // огненный посох
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.34, 0.24, 0.16], [0, -0.20, 0], [0.055, 2.2, 0.055], null, woodOpts);
        this._box(w, P.accent, [0, 0.92, 0], [0.13, 0.14, 0.13], null, metalOpts);
        N.part(w, U.sphere, [1.0, 0.55, 0.16], [0, 1.10, 0], [0.17, 0.22, 0.17], null, { shader: 'unlit', emissive: [0.85, 0.32, 0.06], castShadow: false });
        N.part(w, U.sphere, [1.0, 0.9, 0.45], [0, 1.12, 0], [0.09, 0.12, 0.09], null, { shader: 'unlit', emissive: [0.8, 0.6, 0.2], castShadow: false });
        for (const s of [-1, 1]) this._box(w, P.accent, [s * 0.13, 1.0, 0], [0.05, 0.26, 0.05], [0, 0, s * 0.5], metalOpts);
        this._box(w, P.accent, [0, -1.32, 0], [0.08, 0.10, 0.08], null, metalOpts);
      } else if (id === 'crossbow') {
        // тяжёлый арбалет перед грудью
        const cb = N.part(this.rig, null, null, [0.10, 1.37, 0.46], [1, 1, 1], [0.05, 0, 0]);
        this.weaponRoot = cb;
        this._box(cb, P.accent, [0, 0, 0], [0.10, 0.12, 0.90], null, { specular: 0.08 });
        this._box(cb, P.metal, [0, 0.03, 0.28], [0.96, 0.07, 0.10], null, metalOpts);
        this._box(cb, [0.95, 0.93, 0.84], [0, 0.03, 0.02], [0.02, 0.02, 0.84], null, { castShadow: false });
        this._box(cb, P.metal, [0, -0.10, 0.06], [0.05, 0.16, 0.05], [0.3, 0, 0], metalOpts);
      } else if (id === 'lumberjack') {
        // по топору в каждой руке
        for (const arm of [this.armL, this.armR]) {
          const w = N.part(arm, null, null, [0, -0.84, 0.05]);
          if (arm === this.armR) this.weaponRoot = w;
          N.part(w, U.cylinder, [0.42, 0.28, 0.16], [0, -0.30, 0], [0.05, 0.8, 0.05], null, woodOpts);
          this._box(w, P.metal, [0.17, -0.62, 0], [0.32, 0.30, 0.075], null, metalOpts);
          this._box(w, BRIGHT, [0.34, -0.62, 0], [0.08, 0.32, 0.09], null, metalOpts);
          this._box(w, P.metal, [-0.08, -0.62, 0], [0.12, 0.12, 0.07], null, metalOpts);
        }
      } else if (id === 'breaker') {
        // клевец
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.36, 0.34, 0.30], [0, -0.50, 0], [0.06, 1.55, 0.06], null, woodOpts);
        this._box(w, P.accent, [0, -1.20, 0], [0.16, 0.24, 0.16], null, metalOpts);
        N.part(w, U.cone, P.metal, [0.44, -1.20, 0], [0.08, 0.46, 0.08], [0, 0, -Math.PI / 2], metalOpts);
        this._box(w, P.metal, [-0.16, -1.20, 0], [0.20, 0.22, 0.22], null, metalOpts);
        this._box(w, BRIGHT, [0.62, -1.20, 0], [0.12, 0.06, 0.06], null, metalOpts);
        N.part(w, U.cone, P.metal, [0, -1.62, 0], [0.08, 0.16, 0.08], [Math.PI, 0, 0], metalOpts);
      } else if (id === 'paladin') {
        // двуручный меч
        const w = N.part(this.armR, null, null, [0, -0.84, 0.05]);
        this.weaponRoot = w;
        N.part(w, U.cylinder, [0.22, 0.15, 0.10], [0, -0.08, 0], [0.055, 0.36, 0.055], null, woodOpts);
        N.part(w, U.sphere, P.accent, [0, 0.12, 0], [0.085, 0.085, 0.085], null, metalOpts);
        this._box(w, P.accent, [0, -0.29, 0], [0.56, 0.09, 0.14], null, metalOpts);
        for (const s of [-1, 1]) this._box(w, P.accent, [s * 0.31, -0.29, 0], [0.08, 0.14, 0.15], null, metalOpts);
        this._box(w, P.metal, [0, -0.84, 0], [0.21, 1.04, 0.05], null, metalOpts);
        this._box(w, BRIGHT, [0, -0.84, 0], [0.06, 1.06, 0.07], null, metalOpts);
        this._box(w, P.metal, [0, -1.40, 0], [0.12, 0.16, 0.05], null, metalOpts);
      }
    }

    _applyClassExtras() {
      const P = this.P;
      if (this.cls.id === 'sword') {
        // круглый щит в левой руке
        const sh = N.part(this.rig, null, null, [-0.46, 1.14, 0.24]);
        this.shield = sh;
        this.shieldBase = [-0.46, 1.14, 0.24];
        N.part(sh, this.U.cylinder, P.metal, [0, 0, 0], [0.44, 0.09, 0.44], [Math.PI / 2, 0, 0], { specular: 0.45, shininess: 44 });
        N.part(sh, this.U.cylinder, P.cloth, [0, 0, 0.058], [0.31, 0.05, 0.31], [Math.PI / 2, 0, 0], { specular: 0.2 });
        N.part(sh, this.U.sphere, P.accent, [0, 0, 0.10], [0.13, 0.13, 0.07], null, { specular: 0.5, shininess: 40 });
      } else if (this.cls.id === 'guard') {
        // башенный щит в левой руке
        const sh = N.part(this.rig, null, null, [-0.46, 1.22, 0.28]);
        this.shield = sh;
        this.shieldBase = [-0.46, 1.22, 0.28];
        this._box(sh, P.metal, [0, 0, 0], [0.62, 0.95, 0.08], null, { specular: 0.35, shininess: 36 });
        this._box(sh, P.cloth, [0, 0.02, 0.045], [0.46, 0.74, 0.03], null, { specular: 0.05 });
        this._box(sh, P.accent, [0, 0.20, 0.065], [0.16, 0.16, 0.03], null, { specular: 0.2 });
        this._box(sh, P.accent, [0, 0.20, 0.065], [0.30, 0.05, 0.03], null, { specular: 0.2 });
        this._box(sh, P.accent, [0, 0.10, 0.063], [0.04, 0.42, 0.03], null, { specular: 0.2 });
        for (const s of [-1, 1]) this._box(sh, P.accent, [s * 0.305, 0, 0.0], [0.05, 0.97, 0.09], null, { specular: 0.2 });
      }
    }

    setVisible(v) { this.root.visible = v; }

    update(dt, f) {
      dt = Math.min(dt, 0.05);
      this.time += dt;
      const rest = REST[this.cls.id] || REST.sword;
      const moving = Math.max(0, Math.min(1.25, f.moveAmt || 0));
      this.walkBlend = global.U.damp(this.walkBlend, moving, 12, dt);
      this.blockBlend = global.U.damp(this.blockBlend, f.blocking ? 1 : 0, 16, dt);
      const wb = this.walkBlend;
      const bl = this.blockBlend;
      const phase = f.walkPhase || 0;
      const swing = Math.sin(phase) * 0.72 * wb;

      // базовая стойка + ходьба
      let armRx = rest.r + swing * 0.22;
      let armRz = rest.rz;
      let armLx = rest.l - swing * 0.40;
      let armLz = rest.lz;
      let torsoYaw = 0;
      let rigX = 0.07 * wb;
      let rigYaw = 0;
      let crouch = 0;
      let legL = swing;
      let legR = -swing;
      let bob = Math.sin(this.time * 2.1) * 0.012 + Math.abs(Math.sin(phase)) * 0.05 * wb;

      // атака
      if (f.attackT >= 0 && f.attackDur > 0) {
        const p = Math.max(0, Math.min(1, f.attackT / f.attackDur));
        const h = Math.max(0.05, Math.min(0.95, f.attackHitAt / f.attackDur));
        const pose = attackPose(this.cls.attackStyle, p, h, rest);
        armRx = pose.armRx; armRz = pose.armRz; armLx = pose.armLx; armLz = pose.armLz;
        torsoYaw = pose.torsoYaw; rigX = pose.rigX; crouch = pose.crouch; rigYaw = pose.rigYaw;
        legL = 0.28; legR = -0.22;
      }

      // суперудар
      if (f.specialT >= 0 && f.specialDur > 0) {
        const sp = Math.max(0, Math.min(1, f.specialT / f.specialDur));
        const hh = Math.max(0.05, Math.min(0.95, (f.specialHitAt || 0) / f.specialDur));
        const type = f.specialType || this.cls.special.type;
        let pose;
        if (type === 'whirl') {
          pose = { armRx: -1.25, armRz: 1.25, armLx: -1.25, armLz: -1.25, torsoYaw: 0, rigX: 0.10, crouch: 0.03, rigYaw: smooth(sp) * Math.PI * 4 };
          legL = 0.18; legR = -0.18;
        } else if (type === 'dash') {
          pose = attackPose('stab', sp, 0.32, rest);
          pose.armRx = -1.45; pose.armRz = 0.85; pose.armLx = -1.45; pose.armLz = -0.85;
          pose.rigX = 0.42 * Math.sin(Math.PI * Math.min(1, sp / 0.75));
          pose.rigYaw = 0;
        } else if (type === 'lunge') {
          pose = attackPose('thrust', sp, Math.max(0.15, hh), rest);
          pose.rigX = Math.max(pose.rigX, 0.28 * Math.sin(Math.PI * Math.min(1, sp / 0.85)));
        } else if (type === 'volley') {
          pose = attackPose('shoot', sp, 0.62, rest);
        } else if (type === 'slam') {
          pose = attackPose('slam', sp, hh, rest);
          pose.crouch = Math.max(pose.crouch, 0.12 * sp);
        } else if (type === 'quake') {
          pose = attackPose('slam', sp, hh, rest);
          pose.crouch = Math.max(pose.crouch, 0.16 * Math.max(0, sp - 0.45));
        } else if (type === 'orb') {
          // посох выталкивается вперёд, выпуская огненный шар
          pose = attackPose('thrust', sp, Math.max(0.15, hh), rest);
          pose.rigX = Math.max(pose.rigX, 0.10 * Math.sin(Math.PI * Math.min(1, sp / 0.8)));
        } else if (type === 'heal') {
          // обе руки с посохом подняты к небу
          pose = { armRx: -2.55, armRz: 0.30, armLx: -2.40, armLz: -0.30, torsoYaw: 0, rigX: -0.06, crouch: 0.02, rigYaw: 0 };
          legL = 0.10; legR = -0.10;
        } else {
          pose = attackPose('slash', sp, hh, rest);
        }
        armRx = pose.armRx; armRz = pose.armRz; armLx = pose.armLx; armLz = pose.armLz;
        torsoYaw = pose.torsoYaw; rigX = pose.rigX; crouch = pose.crouch; rigYaw = pose.rigYaw;
      }

      // блок
      if (bl > 0.001) {
        armRx = lerp(armRx, -1.55, bl); armRz = lerp(armRz, -0.35, bl);
        armLx = lerp(armLx, -1.55, bl); armLz = lerp(armLz, 0.30, bl);
        torsoYaw = lerp(torsoYaw, 0.12, bl);
        rigX = lerp(rigX, -0.06, bl);
        crouch = Math.max(crouch, 0.045 * bl);
        legL = lerp(legL, 0.16, bl); legR = lerp(legR, -0.16, bl);
      }

      // урон — откидывание назад
      if (f.hurtT > 0) {
        const k = Math.sin(Math.PI * Math.max(0, Math.min(1, f.hurtT / 0.22)));
        rigX -= 0.30 * k;
        armRx += 0.35 * k; armLx += 0.35 * k;
      }

      // рывок-кувырок
      let rollX = 0;
      if (f.dodgeT >= 0 && f.dodgeDur > 0) {
        const pr = Math.max(0, Math.min(1, f.dodgeT / f.dodgeDur));
        rollX = Math.PI * 2 * smooth(pr);
        armRx = -1.2; armLx = -1.2; armRz = 0.38; armLz = -0.38;
        legL = 0.5; legR = 0.5;
        crouch = 0.06;
      }

      // смерть — падение на спину
      let rootY = 0;
      if (f.dead) {
        const e = smooth(Math.min(1, (f.deadT || 0) / 0.55));
        rollX = -Math.PI * 0.5 * e;
        rootY = -0.20 * e;
        armRx = lerp(armRx, -0.30, e); armLx = lerp(armLx, -0.10, e);
        armRz = lerp(armRz, 0.95, e); armLz = lerp(armLz, -0.95, e);
        rigX = lerp(rigX, -0.05, e);
        bob = 0; crouch = 0;
        legL *= (1 - e); legR *= (1 - e);
      }

      this.roll.rot[0] = rollX;
      this.roll.pos[1] = 0.95;
      this.rig.rot[0] = rigX;
      this.rig.rot[1] = torsoYaw + rigYaw;
      this.rig.pos[1] = this.rigBaseY + bob - crouch;
      this.armR.rot[0] = armRx; this.armR.rot[2] = armRz;
      this.armL.rot[0] = armLx; this.armL.rot[2] = armLz;
      this.legL.rot[0] = legL; this.legR.rot[0] = legR;
      this.head.rot[0] = -rigX * 0.45 + Math.sin(this.time * 1.3) * 0.012;
      this.head.rot[1] = -torsoYaw * 0.35;
      this.root.pos[0] = f.x;
      this.root.pos[1] = rootY;
      this.root.pos[2] = f.z;
      this.root.rot[1] = f.yaw;

      if (this.shield) {
        const s = this.shield;
        s.pos[0] = lerp(-0.46, -0.16, bl);
        s.pos[1] = lerp(1.14, 1.32, bl);
        s.pos[2] = lerp(0.24, 0.52, bl);
        const sc = 1 + 0.06 * bl;
        s.scale[0] = sc; s.scale[1] = sc; s.scale[2] = sc;
      }
    }
  }

  /* Ракушка-валюта */
  function makeShellModel(U) {
    const root = N.create(null, null, { name: 'shell' });
    const spin = N.part(root, null, null, [0, 0.72, 0]);
    N.part(spin, U.sphere, [1.0, 0.87, 0.72], [0, 0, 0], [0.17, 0.22, 0.15], null, { emissive: [0.16, 0.11, 0.04], specular: 0.6, shininess: 50 });
    N.part(spin, U.sphere, [1.0, 0.70, 0.62], [0, 0.17, 0], [0.115, 0.15, 0.10], null, { emissive: [0.14, 0.06, 0.04], specular: 0.6, shininess: 50 });
    N.part(spin, U.cone, [1.0, 0.93, 0.82], [0, 0.31, 0], [0.075, 0.15, 0.075], null, { emissive: [0.12, 0.10, 0.06], specular: 0.5 });
    N.part(spin, U.torusThin, [0.95, 0.62, 0.50], [0, 0.02, 0], [0.18, 0.20, 0.10], [Math.PI / 2, 0, 0.3], { emissive: [0.12, 0.05, 0.03] });
    N.part(spin, U.torusThin, [0.95, 0.62, 0.50], [0, 0.15, 0], [0.13, 0.15, 0.08], [Math.PI / 2, 0, 0.3], { emissive: [0.12, 0.05, 0.03] });
    // светящееся кольцо на земле
    const ring = N.part(root, U.torusThin, [1.0, 0.85, 0.45], [0, 0.06, 0], [0.55, 0.55, 0.25], [Math.PI / 2, 0, 0], {
      shader: 'unlit', blend: 'additive', emissive: [1.0, 0.80, 0.35], alpha: 0.55, castShadow: false
    });
    return { root: root, spin: spin, ring: ring };
  }

  /* Снаряды: стрела, болт, копьё, камень, огненный шар — летят вдоль +Z */
  function makeProjectileModel(U, kind, color) {
    const k = kind || 'arrow';
    const root = N.create(null, null, { name: 'projectile-' + k });
    if (k === 'orb') {
      N.part(root, U.sphere, [1.0, 0.55, 0.16], [0, 0, 0], [0.34, 0.34, 0.34], null, { shader: 'unlit', emissive: [1.0, 0.45, 0.10], castShadow: false });
      N.part(root, U.sphere, [1.0, 0.90, 0.55], [0, 0, 0.02], [0.20, 0.20, 0.22], null, { shader: 'unlit', emissive: [0.9, 0.7, 0.3], castShadow: false });
      return root;
    }
    if (k === 'stone') {
      N.part(root, U.sphere, [0.58, 0.54, 0.48], [0, 0, 0], [0.20, 0.18, 0.20], null, { specular: 0.08 });
      N.part(root, U.sphere, [0.46, 0.42, 0.38], [0.06, 0.05, 0.09], [0.11, 0.10, 0.11], null, { specular: 0.05 });
      return root;
    }
    const c = color || [0.95, 0.88, 0.72];
    if (k === 'javelin') {
      N.part(root, U.box, [0.46, 0.33, 0.19], [0, 0, -0.05], [0.045, 0.045, 1.25], null, { specular: 0.08 });
      N.part(root, U.cone, [0.78, 0.80, 0.84], [0, 0, 0.70], [0.07, 0.26, 0.07], [-Math.PI / 2, 0, 0], { specular: 0.5 });
      N.part(root, U.box, c, [0, 0, -0.58], [0.12, 0.02, 0.18], null, { castShadow: false });
      N.part(root, U.box, c, [0, 0, -0.58], [0.02, 0.12, 0.18], null, { castShadow: false });
      return root;
    }
    if (k === 'bolt') {
      N.part(root, U.box, [0.35, 0.26, 0.15], [0, 0, -0.04], [0.05, 0.05, 0.56], null, { specular: 0.08 });
      N.part(root, U.cone, [0.78, 0.80, 0.84], [0, 0, 0.34], [0.075, 0.18, 0.075], [-Math.PI / 2, 0, 0], { specular: 0.5 });
      for (let i = 0; i < 2; i++) {
        N.part(root, U.box, c, [0, 0, -0.26], [0.16, 0.015, 0.14], [0, 0, i * Math.PI / 2], { castShadow: false });
      }
      return root;
    }
    // стрела
    N.part(root, U.box, [0.45, 0.32, 0.18], [0, 0, 0], [0.035, 0.035, 0.72], null, { specular: 0.1 });
    N.part(root, U.cone, [0.78, 0.80, 0.84], [0, 0, 0.43], [0.055, 0.16, 0.055], [-Math.PI / 2, 0, 0], { specular: 0.5 });
    for (let i = 0; i < 2; i++) {
      N.part(root, U.box, c, [0, 0, -0.30], [0.13, 0.015, 0.15], [0, 0, i * Math.PI / 2], { castShadow: false });
    }
    return root;
  }
  function makeArrowModel(U, color) { return makeProjectileModel(U, 'arrow', color); }

  global.FighterModel = FighterModel;
  global.makeShellModel = makeShellModel;
  global.makeArrowModel = makeArrowModel;
  global.makeProjectileModel = makeProjectileModel;
  global.MODEL_REST = REST;
})(window);
