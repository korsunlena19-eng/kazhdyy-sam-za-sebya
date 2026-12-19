/* Каждый сам за себя — игровая логика: бой, ИИ, ракушки, магазин классов, интерфейс */
(function (global) {
  'use strict';

  const UT = global.U;
  const TAU = Math.PI * 2;
  const PLAY_RADIUS = 12.8;
  const ROUND_TIME = 90;
  const SHELL_MAX = 4;
  const SHELL_INTERVAL = 3.2;
  const WIN_BONUS = 5; // награда ракушками за победу в раунде
  const CAM_RADIUS = 15.9;

  const $id = function (id) { return document.getElementById(id); };
  const fmtTime = function (sec) {
    sec = Math.max(0, Math.ceil(sec));
    const m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  };

  class Game {
    constructor() {
      this.canvas = null;
      this.renderer = null;
      this.sfx = new global.Sfx();
      this.wallet = 0;
      this.unlocked = [];
      this.selected = 'sword';
      this.state = 'loading';
      this.keys = Object.create(null);
      this.mouseAttack = false;
      this.mouseBlock = false;
      this.touchAttack = false;
      this.touchBlock = false;
      this.touchMode = false;
      this.joyActive = false;
      this.joyX = 0;
      this.joyY = 0;
      this.joyId = null;
      this.input = { dodge: false, special: false };
      this.roots = [];
      this.shells = [];
      this.projectiles = [];
      this.player = null;
      this.bot = null;
      this.playerModel = null;
      this.botModel = null;
      this.preview = null;
      this.previewRoot = null;
      this.round = null;
      this.winner = null;
      this.endReason = 'ko';
      this.roundOverT = 0;
      this.camPos = [0, 3, 8];
      this.camTarget = [0, 1.2, 0];
      this.shake = 0;
      this.announceT = 0;
      this.countdownT = 0;
      this._countLabel = '';
      this.time = 0;
      this.lastNow = 0;
      this.helpOpen = false;
      this.pausedFrom = 'fighting';
      this.hudCache = {};
      this.moteAcc = 0;
      this.torches = [];
      this.menuSpin = 0;
      this.botClassId = 'axe';
      this.lastFrameTime = 0;
      this.slowFrames = 0;
      this.graceT = 0;
      this._qSec = 0; this._qFrames = 0; this._qSlow = 0;
      global.__errors = [];
    }

    /* ============================ запуск ============================ */

    init() {
      this.canvas = $id('game-canvas');
      this.loadProgress();
      this.hud = {
        pFill: $id('p-hp-fill'), bFill: $id('b-hp-fill'),
        pBlock: $id('p-hp-block'), bBlock: $id('b-hp-block'),
        pName: $id('p-name'), bName: $id('b-name'), pIcon: $id('p-icon'), bIcon: $id('b-icon')
      };
      const params = new URLSearchParams(global.location.search);
      this.lowFx = params.get('fx') === 'low';
      let renderer;
      try {
        const coarse = !!(global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
        renderer = new global.Renderer(this.canvas, { shadowSize: (coarse || this.lowFx || params.get('touch') === '1') ? 1024 : 2048 });
        if (this.lowFx) renderer.maxDpr = Math.min(renderer.maxDpr, 0.85);
        else if (coarse || params.get('touch') === '1') renderer.maxDpr = Math.min(renderer.maxDpr, 1.6);
      } catch (err) {
        const f = $id('fatal');
        if (f) { f.classList.remove('hidden'); const t = $id('fatal-text'); if (t) t.textContent = String(err && err.message || err); }
        const l = $id('loading'); if (l) l.classList.add('hidden');
        throw err;
      }
      this.renderer = renderer;
      this.gl = renderer.gl;
      global.addEventListener('error', (ev) => {
        if (global.__errors.length < 30) global.__errors.push(String(ev.message || ev.error || ev));
      });

      this.mesh = GLX.buildUnitMeshes(this.gl);
      const arena = global.buildArena(this.gl, this.mesh);
      this.arena = arena;
      this.torches = arena.torches.map((t) => ({ x: t.x, y: t.y, z: t.z, acc: Math.random() }));

      const sun = [-0.42, 0.78, 0.46];
      const sl = Math.hypot(sun[0], sun[1], sun[2]);
      this.env = {
        sunDir: [sun[0] / sl, sun[1] / sl, sun[2] / sl],
        sunColor: [0.82, 0.72, 0.55],
        skyAmbient: [0.40, 0.43, 0.52],
        groundAmbient: [0.42, 0.36, 0.30],
        fogColor: [0.82, 0.70, 0.52],
        fogNear: 62,
        fogFar: 170
      };
      this.sky = {
        top: [0.21, 0.42, 0.76], horizon: [0.96, 0.72, 0.45], bottom: [0.56, 0.46, 0.36],
        sun: [1.0, 0.83, 0.55], cloud: [1.0, 0.90, 0.78]
      };
      this.camera = { pos: [0, 3.2, 8], target: [0, 1.22, 0], fov: 1.0, near: 0.1, far: 260 };
      this.spark = new global.ParticleSystem(this.gl, { max: 800, blend: 'additive', gravity: 0, drag: 0.8 });
      this.dust = new global.ParticleSystem(this.gl, { max: 450, blend: 'alpha', gravity: 0, drag: 1.3 });
      this.scene = {
        camera: this.camera,
        env: this.env,
        sky: this.sky,
        shadow: { center: [0, 0, 0], half: 21 },
        roots: this.roots,
        staticMeshes: [
          { mesh: arena.mainMesh, castShadow: true, specular: 0.04, shininess: 16 },
          { mesh: arena.glowMesh, shader: 'unlit', castShadow: false }
        ],
        particles: [this.spark, this.dust],
        time: 0
      };

      this.bindUi();
      this.bindInput();
      this.resize();
      global.addEventListener('resize', () => this.resize());
      global.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));

      this.rebuildPreview();
      this.renderClassCards();
      this.updateClassInfo();
      this.updateWalletUi();

      const coarse = !!(global.matchMedia && global.matchMedia('(pointer: coarse)').matches);
      if (coarse || params.get('touch') === '1') this.enableTouch(true);
      else if (params.get('notouch') === '1') this.enableTouch(false);

      this.showMenu(true);
      $id('loading').classList.add('hidden');
      this.state = 'menu';
      this.lastNow = performance.now();
      this.sfx.setMode('menu');
      global.__game = this;
      this._raf = (now) => this.frame(now);
      global.requestAnimationFrame(this._raf);
    }

    resize() {
      if (!this.renderer) return;
      this.renderer.resize();
    }

    loadProgress() {
      try {
        this.wallet = Math.max(0, parseInt(global.localStorage.getItem('ksz_wallet') || '0', 10) || 0);
        const u = JSON.parse(global.localStorage.getItem('ksz_unlocked') || '[]');
        if (Array.isArray(u)) this.unlocked = u.filter((id) => global.CLASS_BY_ID[id]);
        const sel = global.localStorage.getItem('ksz_selected');
        if (sel && global.CLASS_BY_ID[sel] && this.isUnlocked(sel)) this.selected = sel;
      } catch (e) { /* хранилище недоступно — играем без сохранения */ }
    }

    saveProgress() {
      try {
        global.localStorage.setItem('ksz_wallet', String(this.wallet));
        global.localStorage.setItem('ksz_unlocked', JSON.stringify(this.unlocked));
        global.localStorage.setItem('ksz_selected', this.selected);
      } catch (e) { /* ignore */ }
    }

    isUnlocked(id) {
      const c = global.CLASS_BY_ID[id];
      if (!c) return false;
      return c.cost === 0 || this.unlocked.indexOf(id) >= 0;
    }

    /* ============================ интерфейс ============================ */

    bindUi() {
      const click = (id, fn) => {
        const el = $id(id);
        if (el) el.addEventListener('click', (e) => { this.sfx.unlock(); e.preventDefault(); fn(e); });
      };
      click('btn-play', () => {
        if (this.isUnlocked(this.selected)) { this.sfx.click(); this.startRound(); }
        else { this.sfx.deny(); this.shakeEl($id('btn-play')); }
      });
      click('btn-buy', () => this.buySelected());
      click('btn-help', () => this.openHelp());
      click('btn-help-close', () => this.closeHelp());
      click('btn-sound-menu', () => this.toggleSound());
      click('btn-again', () => { this.sfx.click(); this.startRound(); });
      click('btn-menu', () => { this.sfx.click(); this.goMenu(); });
      click('btn-resume', () => { this.sfx.click(); this.resume(); });
      click('btn-restart', () => { this.sfx.click(); this.hidePause(); this.startRound(); });
      click('btn-pause-menu', () => { this.sfx.click(); this.hidePause(); this.goMenu(); });
      click('btn-sound-pause', () => this.toggleSound());
      click('btn-pause', () => { this.sfx.unlock(); if (this.state === 'fighting' || this.state === 'countdown') this.pause(); });
    }

    toggleSound() {
      const muted = this.sfx.toggleMute();
      this.refreshSoundButtons();
      this.sfx.click();
      return muted;
    }

    refreshSoundButtons() {
      const m = this.sfx.muted;
      const a = $id('btn-sound-menu'); if (a) a.textContent = m ? '🔇 Звук выключен' : '🔊 Звук включён';
      const b = $id('btn-sound-pause'); if (b) b.textContent = m ? '🔇 Звук выключен' : '🔊 Звук включён';
    }

    shakeEl(el) {
      if (!el) return;
      el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
    }

    enableTouch(on) {
      this.touchMode = !!on;
      document.body.classList.toggle('touch', this.touchMode);
    }

    get soundOn() { return !this.sfx.muted; }

    renderClassCards() {
      const wrap = $id('class-cards');
      if (!wrap) return;
      wrap.innerHTML = '';
      for (const c of this.classes) {
        const unlocked = this.isUnlocked(c.id);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'class-card' + (this.selected === c.id ? ' selected' : '') + (unlocked ? '' : ' locked');
        btn.dataset.id = c.id;
        const st = unlocked ? (c.cost === 0 ? 'бесплатно' : 'открыт') : ('🔒 ' + c.cost + ' 🐚');
        btn.innerHTML = '<span class="cc-icon">' + c.icon + '</span>' +
          '<span class="cc-text"><span class="cc-name">' + c.name + '</span><span class="cc-status">' + st + '</span></span>';
        btn.addEventListener('click', () => { this.sfx.unlock(); this.selectClass(c.id); });
        wrap.appendChild(btn);
      }
    }

    selectClass(id) {
      if (!global.CLASS_BY_ID[id]) return;
      if (this.selected === id) { this.sfx.hover(); return; }
      this.selected = id;
      this.saveProgress();
      this.sfx.hover();
      this.rebuildPreview();
      this.renderClassCards();
      this.updateClassInfo();
    }

    buySelected() {
      const c = global.CLASS_BY_ID[this.selected];
      if (!c || this.isUnlocked(c.id)) return;
      if (this.wallet < c.cost) {
        this.sfx.deny();
        this.shakeEl($id('btn-buy'));
        const row = $id('buy-hint');
        if (row) row.textContent = 'Не хватает ' + (c.cost - this.wallet) + ' 🐚 — собирай ракушки на арене!';
        return;
      }
      this.wallet -= c.cost;
      this.unlocked.push(c.id);
      this.saveProgress();
      this.sfx.buy();
      this.renderClassCards();
      this.updateClassInfo();
      this.updateWalletUi();
      const row = $id('buy-hint');
      if (row) row.textContent = 'Боец открыт! Теперь он твой.';
    }

    updateWalletUi() {
      const w = $id('wallet-count');
      if (w) w.textContent = String(this.wallet);
    }

    updateClassInfo() {
      const c = global.CLASS_BY_ID[this.selected];
      if (!c) return;
      const unlocked = this.isUnlocked(c.id);
      const set = (id, text) => { const el = $id(id); if (el) el.textContent = text; };
      set('sel-name', c.name);
      set('sel-role', c.role);
      set('sel-icon', c.icon);
      set('sel-desc', c.desc);
      set('sel-weapon', c.weapon);
      set('sel-special', c.special.name);
      set('sel-special-desc', c.special.desc);
      const bars = { hp: c.bars.hp, dmg: c.bars.dmg, spd: c.bars.spd, rng: c.bars.rng };
      for (const k in bars) {
        const el = $id('bar-' + k);
        if (el) el.style.width = Math.round(bars[k] / 5 * 100) + '%';
      }
      set('sel-health', c.hp + ' HP');
      set('sel-speed', String(c.speed).replace('.', ',') + ' м/с');
      set('sel-cooldown', c.special.cooldown + ' с');
      const buy = $id('btn-buy');
      const play = $id('btn-play');
      const hint = $id('buy-hint');
      if (unlocked) {
        if (buy) buy.classList.add('hidden');
        if (hint) hint.textContent = c.cost === 0 ? '' : 'Боец уже открыт';
        if (play) { play.disabled = false; play.innerHTML = 'В бой!'; }
      } else {
        const can = this.wallet >= c.cost;
        if (buy) {
          buy.classList.remove('hidden');
          buy.classList.toggle('cant', !can);
          buy.innerHTML = can ? ('Купить за ' + c.cost + ' 🐚') : ('Нужно ещё ' + (c.cost - this.wallet) + ' 🐚');
        }
        if (hint) hint.textContent = can ? 'Хватает ракушек — открывай бойца!' : 'Ракушки собираются на арене во время боя.';
        if (play) { play.disabled = true; play.innerHTML = '🔒 Сначала открой бойца'; }
      }
      this.refreshSoundButtons();
    }

    rebuildPreview() {
      if (this.previewRoot) {
        this.previewRoot.visible = false;
        const i = this.roots.indexOf(this.previewRoot);
        if (i >= 0) this.roots.splice(i, 1);
      }
      const cls = global.CLASS_BY_ID[this.selected] || this.classes[0];
      const model = new global.FighterModel(this.mesh, cls);
      this.preview = model;
      this.previewRoot = model.root;
      model.root.visible = this.state === 'menu';
      this.roots.push(model.root);
    }

    openHelp() {
      this.helpOpen = true;
      const h = $id('help-screen'); if (h) h.classList.remove('hidden');
      this.sfx.click();
    }

    closeHelp() {
      this.helpOpen = false;
      const h = $id('help-screen'); if (h) h.classList.add('hidden');
    }

    /* ============================ экраны ============================ */

    showMenu(first) {
      $id('menu').classList.remove('hidden');
      $id('hud').classList.add('hidden');
      $id('results').classList.add('hidden');
      $id('pause-screen').classList.add('hidden');
      $id('help-screen').classList.add('hidden');
      this.helpOpen = false;
      this.state = 'menu';
      this.clearAnnounce();
      // сначала убираем модели бойцов с арены, потом обнуляем ссылки
      this.removeFightModels();
      this.player = null; this.bot = null;
      this.clearShells();
      this.clearProjectiles();
      if (this.previewRoot) this.previewRoot.visible = true;
      this.menuSpin = 0.3;
      this.renderClassCards();
      this.updateClassInfo();
      this.updateWalletUi();
      this.sfx.setMode('menu');
      this.sfx.paused = false;
      if (!first && global.document.activeElement && global.document.activeElement.blur) global.document.activeElement.blur();
    }

    goMenu() {
      this.bankShells();
      this.sfx.click();
      this.showMenu(false);
    }

    hidePause() {
      const p = $id('pause-screen'); if (p) p.classList.add('hidden');
      this.sfx.paused = false;
    }

    pause() {
      if (this.state !== 'fighting' && this.state !== 'countdown') return;
      this.pausedFrom = this.state;
      this.state = 'paused';
      this.clearHeld();
      this.sfx.paused = true;
      $id('pause-screen').classList.remove('hidden');
      this.refreshSoundButtons();
      this.sfx.click();
    }

    resume() {
      if (this.state !== 'paused') return;
      $id('pause-screen').classList.add('hidden');
      this.state = this.pausedFrom || 'fighting';
      this.sfx.paused = false;
      this.lastNow = performance.now();
    }

    clearHeld() {
      this.keys = Object.create(null);
      this.mouseAttack = false; this.mouseBlock = false;
      this.touchAttack = false; this.touchBlock = false;
      this.input.dodge = false; this.input.special = false;
      this.joyActive = false; this.joyX = 0; this.joyY = 0;
      const knob = $id('joy-knob'); if (knob) knob.style.transform = '';
      const joy = $id('joy'); if (joy) joy.classList.remove('active');
      const btns = document.querySelectorAll('.tbtn.down');
      for (let i = 0; i < btns.length; i++) btns[i].classList.remove('down');
    }

    setAnnounce(text, kind, dur) {
      const el = $id('announce');
      if (!el) return;
      el.textContent = text;
      el.className = 'announce';
      void el.offsetWidth;
      el.className = 'announce show' + (kind ? ' ' + kind : '');
      this.announceT = dur || 1.0;
    }

    clearAnnounce() {
      const el = $id('announce');
      if (el) el.className = 'announce';
      this.announceT = 0;
    }

    /* ============================ ввод ============================ */

    bindInput() {
      global.addEventListener('keydown', (e) => this.onKey(e, true));
      global.addEventListener('keyup', (e) => this.onKey(e, false));
      global.addEventListener('blur', () => { if (this.state === 'fighting') this.clearHeld(); });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && (this.state === 'fighting' || this.state === 'countdown')) this.pause();
      });
      const c = this.canvas;
      c.addEventListener('contextmenu', (e) => e.preventDefault());
      c.addEventListener('pointerdown', (e) => {
        this.sfx.unlock();
        if (e.pointerType !== 'mouse') return;
        if (e.button === 0) this.mouseAttack = true;
        else if (e.button === 2) this.mouseBlock = true;
        if (this.state === 'fighting') e.preventDefault();
      });
      const upMouse = (e) => {
        if (e.pointerType !== 'mouse') return;
        if (e.button === 0) this.mouseAttack = false;
        else if (e.button === 2) this.mouseBlock = false;
      };
      global.addEventListener('pointerup', upMouse);
      global.addEventListener('pointercancel', upMouse);

      // сенсорный джойстик
      const joy = $id('joy'), knob = $id('joy-knob');
      if (joy) {
        const setJoy = (e) => {
          if (e.pointerId !== this.joyId) return;
          const r = joy.getBoundingClientRect();
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          let dx = e.clientX - cx, dy = e.clientY - cy;
          const max = r.width * 0.34;
          const len = Math.hypot(dx, dy);
          if (len > max) { dx = dx / len * max; dy = dy / len * max; }
          this.joyX = dx / max;
          this.joyY = -dy / max;
          this.joyActive = true;
          if (knob) knob.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
        };
        joy.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.sfx.unlock();
          this.enableTouch(true);
          this.joyId = e.pointerId;
          joy.classList.add('active');
          try { joy.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
          setJoy(e);
        });
        joy.addEventListener('pointermove', (e) => { if (this.joyId === e.pointerId) { e.preventDefault(); setJoy(e); } });
        const endJoy = (e) => {
          if (this.joyId !== e.pointerId) return;
          this.joyId = null;
          this.joyActive = false; this.joyX = 0; this.joyY = 0;
          joy.classList.remove('active');
          if (knob) knob.style.transform = '';
        };
        joy.addEventListener('pointerup', endJoy);
        joy.addEventListener('pointercancel', endJoy);
        joy.addEventListener('lostpointercapture', endJoy);
      }

      // кнопки действий
      const btns = document.querySelectorAll('.tbtn');
      for (let i = 0; i < btns.length; i++) {
        const b = btns[i];
        const act = b.dataset.act;
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          this.sfx.unlock();
          this.enableTouch(true);
          b.classList.add('down');
          try { b.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
          if (act === 'attack') this.touchAttack = true;
          else if (act === 'block') this.touchBlock = true;
          else if (act === 'dodge') this.input.dodge = true;
          else if (act === 'special') this.input.special = true;
        });
        const end = (e) => {
          b.classList.remove('down');
          if (act === 'attack') this.touchAttack = false;
          else if (act === 'block') this.touchBlock = false;
        };
        b.addEventListener('pointerup', end);
        b.addEventListener('pointercancel', end);
        b.addEventListener('lostpointercapture', end);
      }
      global.addEventListener('touchstart', () => {
        if (!this.touchMode && this.state !== 'menu') this.enableTouch(true);
      }, { passive: true });
    }

    onKey(e, down) {
      const code = e.code;
      if (!down) { this.keys[code] = false; return; }
      this.sfx.unlock();
      const inGame = this.state === 'fighting' || this.state === 'countdown';
      if (code === 'Escape') {
        e.preventDefault();
        if (this.helpOpen) { this.closeHelp(); return; }
        if (this.state === 'paused') { this.resume(); return; }
        if (inGame) { this.pause(); return; }
        return;
      }
      if (code === 'KeyP') {
        if (inGame) this.pause();
        else if (this.state === 'paused') this.resume();
        return;
      }
      if (code === 'Enter' || code === 'NumpadEnter') {
        if (this.helpOpen) { this.closeHelp(); return; }
        if (this.state === 'menu') {
          if (this.isUnlocked(this.selected)) { this.sfx.click(); this.startRound(); }
        } else if (this.state === 'results') {
          this.sfx.click(); this.startRound();
        } else if (this.state === 'paused') {
          this.resume();
        }
        return;
      }
      if (code === 'Space' || code.indexOf('Arrow') === 0) {
        if (inGame) e.preventDefault();
      }
      if (!inGame) return;
      this.keys[code] = true;
      if (e.repeat) return;
      if (code === 'Space' || code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyL') this.input.dodge = true;
      if (code === 'KeyE' || code === 'KeyQ' || code === 'KeyU') this.input.special = true;
    }

    readPlayerInput() {
      const k = this.keys;
      let ix = 0, iy = 0;
      if (k.KeyD || k.ArrowRight) ix += 1;
      if (k.KeyA || k.ArrowLeft) ix -= 1;
      if (k.KeyW || k.ArrowUp) iy += 1;
      if (k.KeyS || k.ArrowDown) iy -= 1;
      if (this.joyActive) { ix += this.joyX; iy += this.joyY; }
      const l = Math.hypot(ix, iy);
      if (l > 1) { ix /= l; iy /= l; }
      return {
        ix: ix, iy: iy,
        attack: !!(k.KeyJ || k.KeyF || this.mouseAttack || this.touchAttack),
        block: !!(k.KeyK || this.mouseBlock || this.touchBlock),
        dodge: this.input.dodge,
        special: this.input.special
      };
    }

    /* ============================ бойцы ============================ */

    makeFighter(kind, cls) {
      const isBot = kind === 'bot';
      const hp = Math.round(cls.hp * (isBot ? 0.86 : 1));
      return {
        kind: kind, isBot: isBot, cls: cls,
        maxHp: hp, hp: hp,
        dmgScale: isBot ? 0.82 : 1,
        speedScale: isBot ? (cls.attackType === 'ranged' ? 0.86 : 0.93) : 1,
        x: 0, z: 0, yaw: 0,
        attackT: -1, attackDur: 0, attackHitAt: 0, attackHitDone: false, attackBuffer: 0, attackCount: 0,
        specialT: -1, specialDur: 0, specialHitAt: 0, specialHitDone: false, specialType: null,
        specialCd: 0, specialCdMax: cls.special.cooldown, specialCounter: 0, specDirX: 0, specDirZ: 1,
        dodgeT: -1, dodgeDur: 0.34, dodgeCd: 0, dodgeDirX: 0, dodgeDirZ: 1,
        blocking: false, blockHeld: false,
        hurtT: 0, iframes: 0, dead: false, deadT: 0,
        kvx: 0, kvz: 0,
        walkPhase: Math.random() * 6, moveAmt: 0,
        dmgDealt: 0, hits: 0,
        stepAcc: 0,
        ai: isBot ? {
          thinkT: 0.3, strafeDir: Math.random() < 0.5 ? -1 : 1, strafeT: 1.2, holdT: 0,
          attackDelay: 0.45, blockT: 0, blockCd: 0.6, reactT: -1, reactType: null,
          lastSeenAttack: -1, wantDodge: null, specialThink: 0.8
        } : null
      };
    }

    removeFightModels() {
      const rm = (m) => {
        if (!m) return;
        m.root.visible = false;
        const i = this.roots.indexOf(m.root);
        if (i >= 0) this.roots.splice(i, 1);
      };
      rm(this.playerModel);
      rm(this.botModel);
      // страховка: в сцене не должно оставаться ни одного корня бойца, кроме превью в меню
      for (let i = this.roots.length - 1; i >= 0; i--) {
        const n = this.roots[i];
        if (n !== this.previewRoot && typeof n.name === 'string' && n.name.indexOf('fighter-') === 0) {
          n.visible = false;
          this.roots.splice(i, 1);
        }
      }
      this.playerModel = null; this.botModel = null;
    }

    /* ============================ старт раунда ============================ */

    startRound(botIdOverride) {
      this.sfx.unlock();
      if (!this.isUnlocked(this.selected)) { this.sfx.deny(); return; }
      this.bankShells();
      this.hidePause();
      const pCls = global.CLASS_BY_ID[this.selected];
      const pool = this.classes.filter((c) => c.id !== pCls.id);
      const forced = botIdOverride && global.CLASS_BY_ID[botIdOverride];
      const bCls = forced || pool[Math.floor(Math.random() * pool.length)] || this.classes[0];
      this.botClassId = bCls.id;
      this.removeFightModels();
      this.clearShells();
      this.clearProjectiles();
      this.clearAnnounce();
      this.clearHeld();
      this.hudCache = {};

      this.player = this.makeFighter('player', pCls);
      this.bot = this.makeFighter('bot', bCls);
      this.player.x = 0; this.player.z = 6.2; this.player.yaw = Math.PI;
      this.bot.x = 0; this.bot.z = -6.2; this.bot.yaw = 0;
      this.playerModel = new global.FighterModel(this.mesh, pCls);
      this.botModel = new global.FighterModel(this.mesh, bCls, { bot: true });
      this.roots.push(this.playerModel.root, this.botModel.root);
      if (this.previewRoot) this.previewRoot.visible = false;

      this.round = { time: 0, timeLeft: ROUND_TIME, shells: 0, shellsBanked: 0, banked: false, shellTimer: 1.6, shellCount: 0 };
      this.winner = null;
      this.endReason = 'ko';
      this.roundOverT = 0;
      this.shake = 0;
      this.state = 'countdown';
      this.countdownT = 3.2;
      this._countLabel = '';

      // HUD
      this.hud.pName.textContent = pCls.name;
      this.hud.bName.textContent = 'Бот · ' + bCls.name;
      this.hud.pIcon.textContent = pCls.icon;
      this.hud.bIcon.textContent = bCls.icon;
      $id('menu').classList.add('hidden');
      $id('results').classList.add('hidden');
      $id('hud').classList.remove('hidden');
      $id('special-name').textContent = 'E · ' + pCls.special.name;
      this.updateTouchLabels();
      this.updateHud(true);

      this.sfx.setMode('battle');
      this.sfx.paused = false;
      this.snapCamera();
      this.updateFightCamera(0, true);
      this.setAnnounce('3', 'count', 1.0);
      this._countLabel = '3';
      this.sfx.countTick();
      this.lastNow = performance.now();
    }

    bankShells() {
      if (this.round && !this.round.banked) {
        this.round.banked = true;
        this.round.shellsBanked = this.round.shells;
        // победа в раунде приносит дополнительную награду ракушками
        const bonus = this.winner === 'player' ? WIN_BONUS : 0;
        this.round.bonus = bonus;
        this.round.shellsTotal = this.round.shells + bonus;
        if (this.round.shellsTotal > 0) {
          this.wallet += this.round.shellsTotal;
          this.saveProgress();
          this.updateWalletUi();
        }
      }
    }

    /* ============================ основной цикл ============================ */

    frame(now) {
      let dt = (now - this.lastNow) / 1000;
      this.lastNow = now;
      if (!(dt > 0)) dt = 0.016;
      if (dt > 0.05) dt = 0.05;
      this.time += dt;
      this.sfx.update();
      this.update(dt);
      this.scene.time = this.time;
      this.renderer.render(this.scene);
      this.adaptQuality(dt);
      global.requestAnimationFrame(this._raf);
    }

    /* один шаг логики без отрисовки (используется игровым циклом и автотестами) */
    update(dt) {
      if (this.state === 'paused') return;
      this.updateAmbient(dt);
      if (this.announceT > 0) {
        this.announceT -= dt;
        if (this.announceT <= 0) this.clearAnnounce();
      }
      switch (this.state) {
        case 'menu': this.updateMenu(dt); break;
        case 'countdown': this.updateCountdown(dt); break;
        case 'fighting': this.updateFight(dt); break;
        case 'roundover': this.updateRoundOver(dt); break;
        case 'results': this.updateResults(dt); break;
        default: break;
      }
    }

    /* детерминированное продвижение игры на seconds секунд (для тестов) */
    simulate(seconds) {
      const dt = 1 / 60;
      const n = Math.max(0, Math.round(seconds / dt));
      for (let i = 0; i < n; i++) { this.time += dt; this.update(dt); }
      this.scene.time = this.time;
      return this.state;
    }

    adaptQuality(dt) {
      if (this.state === 'paused') return;
      this._qSec += dt; this._qFrames++;
      if (dt > 0.034) this._qSlow++;
      if (this._qSec >= 1.5) {
        const ratio = this._qFrames > 0 ? this._qSlow / this._qFrames : 0;
        if (ratio > 0.6 && this.renderer.maxDpr > 0.78) {
          this.renderer.maxDpr = Math.max(0.75, this.renderer.maxDpr - 0.25);
          this.renderer.resize();
        }
        this._qSec = 0; this._qFrames = 0; this._qSlow = 0;
      }
    }

    /* ============================ окружение ============================ */

    updateAmbient(dt) {
      // факелы
      for (let i = 0; i < this.torches.length; i++) {
        const t = this.torches[i];
        t.acc += dt * 6.5;
        while (t.acc >= 1) {
          t.acc -= 1;
          const c = Math.random();
          this.spark.spawn({
            x: t.x + (Math.random() - 0.5) * 0.16, y: t.y + Math.random() * 0.15, z: t.z + (Math.random() - 0.5) * 0.16,
            vx: (Math.random() - 0.5) * 0.35, vy: 0.7 + Math.random() * 0.9, vz: (Math.random() - 0.5) * 0.35,
            size: 0.22 + Math.random() * 0.16, endSize: 0.03,
            color: [1.0, 0.5 + c * 0.35, 0.14], life: 0.4 + Math.random() * 0.5, gravity: 0.5, drag: 0.5
          });
        }
      }
      // пылинки в воздухе
      this.moteAcc += dt * 3.0;
      while (this.moteAcc >= 1) {
        this.moteAcc -= 1;
        const a = Math.random() * TAU, r = 1 + Math.random() * 12;
        this.spark.spawn({
          x: Math.sin(a) * r, y: 0.5 + Math.random() * 5, z: Math.cos(a) * r,
          vx: (Math.random() - 0.5) * 0.25, vy: 0.05 + Math.random() * 0.12, vz: (Math.random() - 0.5) * 0.25,
          size: 0.05 + Math.random() * 0.05, endSize: 0.04,
          color: [1.0, 0.86, 0.6, 0.45], life: 2.5 + Math.random() * 2.5, gravity: 0, drag: 0.2
        });
      }
      this.spark.update(dt);
      this.dust.update(dt);
    }

    burst(x, y, z, color, count, speed, size, life, gravity, sys) {
      const ps = sys || this.spark;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * TAU, e = (Math.random() - 0.5) * Math.PI;
        const s = speed * (0.35 + Math.random() * 0.7);
        ps.spawn({
          x: x + (Math.random() - 0.5) * 0.2, y: y + (Math.random() - 0.5) * 0.3, z: z + (Math.random() - 0.5) * 0.2,
          vx: Math.cos(a) * Math.cos(e) * s, vy: Math.sin(e) * s + speed * 0.25, vz: Math.sin(a) * Math.cos(e) * s,
          size: size * (0.6 + Math.random() * 0.7), endSize: size * 0.15,
          color: color, life: life * (0.55 + Math.random() * 0.65), gravity: gravity, drag: 1.1
        });
      }
    }

    dustRing(x, z, radius, count, color, speed) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU + Math.random() * 0.3;
        const r = radius * (0.25 + Math.random() * 0.45);
        const s = (speed || 3.2) * (0.6 + Math.random() * 0.6);
        this.dust.spawn({
          x: x + Math.cos(a) * r, y: 0.12 + Math.random() * 0.15, z: z + Math.sin(a) * r,
          vx: Math.cos(a) * s, vy: 0.5 + Math.random() * 0.7, vz: Math.sin(a) * s,
          size: 0.55 + Math.random() * 0.45, endSize: 0.9, color: color || [0.86, 0.75, 0.55, 0.55],
          life: 0.55 + Math.random() * 0.35, gravity: 0.15, drag: 1.8
        });
      }
    }

    /* ============================ меню ============================ */

    updateMenu(dt) {
      this.menuSpin = 0.30 + Math.sin(this.time * 0.42) * 0.85;
      if (this.preview) {
        this.preview.update(dt, {
          x: 0, z: 0, yaw: this.menuSpin, moveAmt: 0, walkPhase: 0, blocking: false,
          attackT: -1, specialT: -1, dodgeT: -1, dead: false, deadT: 0
        });
      }
      const a = Math.sin(this.time * 0.12) * 0.17;
      const portrait = global.innerHeight > global.innerWidth;
      if (portrait) this.setCamera([Math.sin(a) * 12.5, 2.9, Math.cos(a) * 12.5], [0, -2.0, 0], 1.0);
      else this.setCamera([Math.sin(a) * 7.4, 3.05, Math.cos(a) * 7.4], [0, 1.20, 0], 1.0);
      this.scene.shadow.center[0] = 0; this.scene.shadow.center[1] = 0; this.scene.shadow.center[2] = 0;
    }

    /* ============================ камера ============================ */

    setCamera(pos, target, fov) {
      this.camera.pos[0] = pos[0]; this.camera.pos[1] = pos[1]; this.camera.pos[2] = pos[2];
      this.camera.target[0] = target[0]; this.camera.target[1] = target[1]; this.camera.target[2] = target[2];
      this.camera.fov = fov || 1.0;
    }

    snapCamera() {
      this.updateFightCamera(0, true);
    }

    updateFightCamera(dt, snap) {
      const p = this.player, b = this.bot;
      if (!p || !b) return;
      let dx = b.x - p.x, dz = b.z - p.z;
      const sep = Math.max(0.001, Math.hypot(dx, dz));
      const fx = dx / sep, fz = dz / sep;
      const D0 = UT.clamp(5.6 + sep * 0.34, 6.4, 10.8);
      let D = D0;
      let H = 3.25 + sep * 0.105;
      // Камера сбоку-сзади (около 34°): игрок слева, соперник правее — бойцы не прячутся друг за другом
      const ANG = 0.60, cs = Math.cos(ANG), sn = Math.sin(ANG);
      const rxv = -fz, rzv = fx;
      const ox = -fx * cs + rxv * sn, oz = -fz * cs + rzv * sn;
      const bx = p.x + ox * D, bz = p.z + oz * D;
      if (Math.hypot(bx, bz) > CAM_RADIUS) {
        // подтягиваем камеру к игроку, пока она не окажется внутри арены
        let lo = 0, hi = 1;
        for (let i = 0; i < 14; i++) {
          const mid = (lo + hi) / 2;
          const tx = p.x + ox * D * mid, tz = p.z + oz * D * mid;
          if (Math.hypot(tx, tz) > CAM_RADIUS) hi = mid; else lo = mid;
        }
        const k = Math.max(0.2, lo);
        D *= k;
        H += (1 - D / D0) * 2.2;
      }
      H = Math.min(H, 6.4);
      const desiredPos = [p.x + ox * D, H, p.z + oz * D];
      const desiredTarget = [p.x + dx * 0.5, 1.25, p.z + dz * 0.5];
      this.applyCameraDesired(desiredPos, desiredTarget, snap, dt);
    }

    applyCameraDesired(desiredPos, desiredTarget, snap, dt) {
      if (snap) {
        this.camPos[0] = desiredPos[0]; this.camPos[1] = desiredPos[1]; this.camPos[2] = desiredPos[2];
        this.camTarget[0] = desiredTarget[0]; this.camTarget[1] = desiredTarget[1]; this.camTarget[2] = desiredTarget[2];
      } else {
        const k = 1 - Math.exp(-7.0 * dt);
        for (let i = 0; i < 3; i++) {
          this.camPos[i] += (desiredPos[i] - this.camPos[i]) * k;
          this.camTarget[i] += (desiredTarget[i] - this.camTarget[i]) * k;
        }
      }
      if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 2.4);
      const sa = this.shake * 0.22;
      const sx = Math.sin(this.time * 63) * sa, sy = Math.sin(this.time * 79 + 1.3) * sa * 0.7;
      this.setCamera([this.camPos[0] + sx, this.camPos[1] + sy, this.camPos[2]], [this.camTarget[0] + sx * 0.3, this.camTarget[1] + sy * 0.4, this.camTarget[2]], 1.0);
    }

    /* ============================ отсчёт ============================ */

    updateCountdown(dt) {
      this.countdownT -= dt;
      let label = '';
      if (this.countdownT > 2.4) label = '3';
      else if (this.countdownT > 1.6) label = '2';
      else if (this.countdownT > 0.8) label = '1';
      else if (this.countdownT > 0) label = 'БОЙ!';
      if (label && label !== this._countLabel) {
        this._countLabel = label;
        this.setAnnounce(label, label === 'БОЙ!' ? 'go' : 'count', label === 'БОЙ!' ? 0.8 : 0.95);
        if (label === 'БОЙ!') { this.sfx.countGo(); this.shake = 0.12; }
        else this.sfx.countTick();
      }
      this.updateFighterVisual(this.player, this.playerModel, dt, true);
      this.updateFighterVisual(this.bot, this.botModel, dt, true);
      this.updateFightCamera(dt, false);
      this.updateHud(false);
      if (this.countdownT <= 0) {
        this.state = 'fighting';
        this.input.dodge = false; this.input.special = false;
        this.round.time = 0;
        this.round.timeLeft = ROUND_TIME;
      }
    }

    /* ============================ визуал бойца без логики ============================ */

    updateFighterVisual(f, model, dt, idle) {
      if (!f || !model) return;
      if (idle) { f.moveAmt = UT.damp(f.moveAmt || 0, 0, 12, dt); }
      model.update(dt, f);
    }

    /* ============================ бой ============================ */

    updateFight(dt) {
      this.round.time += dt;
      this.round.timeLeft -= dt;
      const p = this.player, b = this.bot;
      this.updateFighter(p, b, dt);
      this.updateFighter(b, p, dt);
      this.resolveBodies();
      this.updateShells(dt);
      this.updateProjectiles(dt);
      this.playerModel.update(dt, p);
      this.botModel.update(dt, b);
      this.updateFightCamera(dt, false);
      this.updateHud(false);
      if (this.state !== 'fighting') return;
      if (p.dead || b.dead) return;
      if (this.round.timeLeft <= 0) {
        const pr = p.hp / p.maxHp, br = b.hp / b.maxHp;
        const w = Math.abs(pr - br) < 0.001 ? 'draw' : (pr > br ? 'player' : 'bot');
        this.endRound(w, 'time');
      }
    }

    updateFighter(f, e, dt) {
      if (f.iframes > 0) f.iframes -= dt;
      if (f.hurtT > 0) f.hurtT -= dt;
      if (f.dodgeCd > 0) f.dodgeCd -= dt;
      if (f.specialCd > 0) f.specialCd -= dt;
      if (f.attackBuffer > 0) f.attackBuffer -= dt;

      let mx = 0, mz = 0;
      if (!f.dead) {
        if (f.kind === 'player') {
          const inp = this.readPlayerInput();
          const basis = this.axisBasis(e);
          mx = basis.fx * inp.iy + basis.rx * inp.ix;
          mz = basis.fz * inp.iy + basis.rz * inp.ix;
          const l = Math.hypot(mx, mz);
          if (l > 1) { mx /= l; mz /= l; }
          f.blockHeld = inp.block;
          if (inp.attack) this.tryAttack(f, e);
          if (inp.dodge) { this.input.dodge = false; this.tryDodge(f, e, mx, mz); }
          if (inp.special) { this.input.special = false; this.trySpecial(f, e); }
        } else {
          this.botThink(f, e, dt);
          mx = f.aiMoveX || 0; mz = f.aiMoveZ || 0;
          f.blockHeld = !!f.aiBlock;
        }
      } else {
        f.blockHeld = false;
      }

      // блокировка доступна, только когда боец не занят другим действием
      f.blocking = !!(f.blockHeld && !f.dead && f.hurtT <= 0 && f.attackT < 0 && f.specialT < 0 && f.dodgeT < 0);

      let speedFactor = 1;
      if (f.blocking) speedFactor = 0.45;
      if (f.hurtT > 0) speedFactor = 0;
      if (f.attackT >= 0) speedFactor = (f.attackT > f.attackHitAt + 0.05) ? 0.45 : 0.15;
      if (f.dodgeT >= 0 || f.specialT >= 0) speedFactor = 0;

      const spd = f.cls.speed * f.speedScale;
      let vx = mx * spd * speedFactor;
      let vz = mz * spd * speedFactor;

      // рывок-кувырок
      if (f.dodgeT >= 0) {
        f.dodgeT += dt;
        const pr = Math.min(1, f.dodgeT / f.dodgeDur);
        const ds = 10.6 * (1 - 0.4 * pr);
        vx = f.dodgeDirX * ds; vz = f.dodgeDirZ * ds;
        if (Math.random() < dt * 40) {
          this.dust.spawn({
            x: f.x, y: 0.2, z: f.z, vx: (Math.random() - 0.5) * 0.6, vy: 0.35 + Math.random() * 0.3, vz: (Math.random() - 0.5) * 0.6,
            size: 0.42, endSize: 0.7, color: [0.86, 0.75, 0.55, 0.45], life: 0.4, gravity: 0.1, drag: 1.6
          });
        }
        if (f.dodgeT >= f.dodgeDur) f.dodgeT = -1;
      }

      // суперудар
      if (f.specialT >= 0) {
        const sp = f.cls.special;
        const type = f.specialType;
        f.specialT += dt;
        const st = f.specialT;
        if (type === 'lunge' || type === 'dash') {
          const ds = sp.dist / sp.dur;
          vx = f.specDirX * ds; vz = f.specDirZ * ds;
          // след рывка
          if (Math.random() < dt * 55) {
            const col = type === 'dash' ? [0.25, 0.85, 0.85] : [1.0, 0.8, 0.4];
            this.spark.spawn({
              x: f.x + (Math.random() - 0.5) * 0.4, y: 0.7 + Math.random() * 0.9, z: f.z + (Math.random() - 0.5) * 0.4,
              vx: -f.specDirX * 1.2 + (Math.random() - 0.5), vy: 0.3 + Math.random() * 0.5, vz: -f.specDirZ * 1.2 + (Math.random() - 0.5),
              size: 0.32, endSize: 0.03, color: col, life: 0.3 + Math.random() * 0.2, gravity: 0, drag: 1.5
            });
          }
          if (!f.specialHitDone && st >= 0.03) {
            const d = Math.hypot(e.x - f.x, e.z - f.z);
            if (d <= (sp.hitRadius || 1.5)) {
              f.specialHitDone = true;
              this.applyDamage(e, sp.damage * f.dmgScale, f, { special: true, knock: sp.knock || 5, pierce: !!sp.pierce, srcX: f.x - f.specDirX * 0.5, srcZ: f.z - f.specDirZ * 0.5 });
            }
          }
        } else if (type === 'volley') {
          while (f.specialCounter < sp.count && st >= sp.hitAt + f.specialCounter * sp.gap) {
            const idx = f.specialCounter;
            const off = (idx - (sp.count - 1) / 2) * sp.spread;
            this.spawnArrow(f, e, sp.damage * f.dmgScale, true, off, sp.speed);
            f.specialCounter++;
            this.sfx.arrow();
          }
        } else if (type === 'whirl') {
          if (!f.specialHitDone && st >= sp.hitAt) {
            f.specialHitDone = true;
            const d = Math.hypot(e.x - f.x, e.z - f.z);
            if (d <= sp.radius) this.applyDamage(e, sp.damage * f.dmgScale, f, { special: true, knock: sp.knock || 5, pierce: !!sp.pierce, srcX: f.x, srcZ: f.z });
            this.dustRing(f.x, f.z, sp.radius, 26, [0.86, 0.75, 0.55, 0.5], 3.4);
            this.dustRing(f.x, f.z, sp.radius * 0.7, 14, [1.0, 0.8, 0.4, 0.8], 2.2);
          }
          if (Math.random() < dt * 45) {
            const a = Math.random() * TAU, r = 1.0 + Math.random() * sp.radius * 0.7;
            this.spark.spawn({
              x: f.x + Math.cos(a) * r, y: 0.7 + Math.random() * 0.9, z: f.z + Math.sin(a) * r,
              vx: -Math.sin(a) * 2.2, vy: 0.5, vz: Math.cos(a) * 2.2,
              size: 0.3, endSize: 0.05, color: [1.0, 0.82, 0.42], life: 0.35, gravity: 0, drag: 1.2
            });
          }
        } else if (type === 'slam' || type === 'quake') {
          if (!f.specialHitDone && st >= sp.hitAt) {
            f.specialHitDone = true;
            const isQuake = type === 'quake';
            const cx = isQuake ? f.x : f.x + Math.sin(f.yaw) * (sp.reach || 0);
            const cz = isQuake ? f.z : f.z + Math.cos(f.yaw) * (sp.reach || 0);
            const d = Math.hypot(e.x - cx, e.z - cz);
            if (d <= sp.radius + 0.2) this.applyDamage(e, sp.damage * f.dmgScale, f, { special: true, heavy: true, knock: sp.knock || 6, pierce: !!sp.pierce, srcX: cx, srcZ: cz });
            this.dustRing(cx, cz, sp.radius, isQuake ? 40 : 28, [0.88, 0.78, 0.58, 0.6], isQuake ? 5.0 : 3.8);
            this.burst(cx, 0.35, cz, [1.0, 0.72, 0.35], isQuake ? 24 : 16, 3.6, 0.34, 0.55, -4.5);
            if (isQuake) this.sfx.quake(); else this.sfx.slam();
            this.shake = Math.max(this.shake, isQuake ? 0.7 : 0.55);
          }
        } else if (type === 'orb') {
          if (!f.specialHitDone && st >= sp.hitAt) {
            f.specialHitDone = true;
            this.spawnOrb(f, e, sp);
          }
        } else if (type === 'heal') {
          if (!f.specialHitDone && st >= sp.hitAt) {
            f.specialHitDone = true;
            this.healFighter(f, sp);
          }
        }
        if (f.specialT >= sp.dur) f.specialT = -1;
      }

      // обычная атака
      if (f.attackT >= 0) {
        f.attackT += dt;
        if (!f.attackHitDone && f.attackT >= f.attackHitAt) {
          f.attackHitDone = true;
          this.performAttackHit(f, e);
        }
        if (f.attackT >= f.attackDur) {
          f.attackT = -1;
          if (f.attackBuffer > 0 && !f.dead) {
            f.attackBuffer = 0;
            this.tryAttack(f, e);
          }
        }
      }

      // отбрасывание
      vx += f.kvx; vz += f.kvz;
      const kd = Math.exp(-8.0 * dt);
      f.kvx *= kd; f.kvz *= kd;

      // перемещение
      f.x += vx * dt; f.z += vz * dt;
      const r = Math.hypot(f.x, f.z);
      if (r > PLAY_RADIUS) { f.x *= PLAY_RADIUS / r; f.z *= PLAY_RADIUS / r; }

      // анимация ходьбы
      const moveSpeed = Math.hypot(vx, vz);
      const targetAmt = (f.dead || f.hurtT > 0) ? 0 : Math.min(1.15, moveSpeed / f.cls.speed);
      f.moveAmt = UT.damp(f.moveAmt, targetAmt, 12, dt);
      if (targetAmt > 0.05) f.walkPhase += dt * (5.5 + 6.0 * targetAmt);

      // пыль из-под ног
      if (!f.dead && targetAmt > 0.35 && f.dodgeT < 0) {
        f.stepAcc += dt * moveSpeed;
        if (f.stepAcc > 1.7) {
          f.stepAcc = 0;
          this.dust.spawn({
            x: f.x + (Math.random() - 0.5) * 0.25, y: 0.08, z: f.z + (Math.random() - 0.5) * 0.25,
            vx: (Math.random() - 0.5) * 0.5, vy: 0.25 + Math.random() * 0.25, vz: (Math.random() - 0.5) * 0.5,
            size: 0.3, endSize: 0.55, color: [0.86, 0.75, 0.55, 0.32], life: 0.35, gravity: 0.05, drag: 1.8
          });
        }
      }

      // поворот
      let targetYaw = f.yaw;
      const ddx = e.x - f.x, ddz = e.z - f.z;
      const ed = Math.hypot(ddx, ddz);
      if (f.dead) targetYaw = f.yaw;
      else if (f.attackT >= 0 || f.specialT >= 0 || f.blocking || ed < 4.0) targetYaw = Math.atan2(ddx, ddz);
      else if (f.dodgeT >= 0) targetYaw = Math.atan2(f.dodgeDirX, f.dodgeDirZ);
      else if (moveSpeed > 0.4) targetYaw = Math.atan2(vx, vz);
      f.yaw = UT.dampAngle(f.yaw, targetYaw, 15, dt);

      if (f.dead) f.deadT += dt;
    }

    /* оси управления — относительно соперника: W всегда ведёт к нему, S — от него, A/D — по кругу.
       Камера при этом стоит сбоку-сзади, поэтому боец движется «вверх-вправо» к врагу, как он его и видит. */
    axisBasis(e) {
      const p = this.player;
      let dx = e.x - p.x, dz = e.z - p.z;
      const l = Math.hypot(dx, dz) || 1;
      const fx = dx / l, fz = dz / l;
      return { fx: fx, fz: fz, rx: -fz, rz: fx };
    }

    tryAttack(f, e) {
      if (f.dead || f.hurtT > 0 || f.dodgeT >= 0 || f.specialT >= 0) return false;
      if (f.attackT >= 0) {
        if (f.attackT > f.attackDur * 0.55) f.attackBuffer = 0.28;
        return false;
      }
      const c = f.cls;
      f.blocking = false;
      f.attackT = 0;
      f.attackDur = c.attackDur;
      f.attackHitAt = c.hitAt;
      f.attackHitDone = false;
      f.attackBuffer = 0;
      f.attackCount++;
      f.yaw = Math.atan2(e.x - f.x, e.z - f.z);
      this.sfx.swing(c.attackDur > 0.6);
      if (c.attackType === 'ranged') this.sfx.swing(false);
      return true;
    }

    trySpecial(f, e) {
      const sp = f.cls.special;
      if (f.dead || f.hurtT > 0 || f.specialCd > 0 || f.specialT >= 0 || f.dodgeT >= 0 || f.attackT >= 0) return false;
      const dx = e.x - f.x, dz = e.z - f.z;
      const d = Math.hypot(dx, dz) || 1;
      f.blocking = false;
      f.specialT = 0;
      f.specialDur = sp.dur;
      f.specialHitAt = sp.hitAt || 0;
      f.specialHitDone = false;
      f.specialType = sp.type;
      f.specialCounter = 0;
      f.specialCd = sp.cooldown;
      f.specialCdMax = sp.cooldown;
      f.specDirX = dx / d; f.specDirZ = dz / d;
      f.yaw = Math.atan2(dx, dz);
      f.attackT = -1; f.attackBuffer = 0;
      if (sp.type === 'dash') f.iframes = Math.max(f.iframes, sp.invuln ? sp.dur * 0.85 : 0.15);
      if (sp.type === 'lunge') f.iframes = Math.max(f.iframes, 0.14);
      this.sfx.special();
      return true;
    }

    tryDodge(f, e, mx, mz) {
      if (f.dead || f.hurtT > 0 || f.dodgeCd > 0 || f.dodgeT >= 0 || f.specialT >= 0) return false;
      if (f.attackT >= 0 && f.attackT < f.attackHitAt + 0.04) return false;
      let dx = mx || 0, dz = mz || 0;
      const len = Math.hypot(dx, dz);
      if (len < 0.25) {
        const ex = f.x - e.x, ez = f.z - e.z;
        const ed = Math.hypot(ex, ez) || 1;
        dx = ex / ed; dz = ez / ed;
      } else { dx /= len; dz /= len; }
      f.dodgeT = 0; f.dodgeDur = 0.34; f.dodgeCd = 0.95;
      f.dodgeDirX = dx; f.dodgeDirZ = dz;
      f.iframes = Math.max(f.iframes, 0.29);
      f.attackT = -1; f.attackBuffer = 0; f.blocking = false;
      this.sfx.dodge();
      return true;
    }

    performAttackHit(f, e) {
      const c = f.cls;
      if (c.attackType === 'ranged') {
        this.spawnArrow(f, e, c.damage * f.dmgScale, false, 0, c.projectileSpeed);
        this.sfx.arrow();
        return;
      }
      const dx = e.x - f.x, dz = e.z - f.z;
      const d = Math.hypot(dx, dz);
      const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw);
      const dot = d > 0.001 ? (dx * fx + dz * fz) / d : 1;
      if (d <= c.range && dot >= Math.cos(c.arc)) {
        const heavy = c.damage >= 20;
        this.applyDamage(e, c.damage * f.dmgScale, f, {
          special: false, heavy: heavy,
          knock: heavy ? 5 : (c.attackStyle === 'stab' ? 1.2 : 2.6),
          srcX: f.x, srcZ: f.z
        });
      }
    }

    applyDamage(target, amount, attacker, opts) {
      if (!target || target.dead) return false;
      opts = opts || {};
      if (target.iframes > 0) return false;
      const sx = opts.srcX !== undefined ? opts.srcX : attacker.x;
      const sz = opts.srcZ !== undefined ? opts.srcZ : attacker.z;
      let dxs = sx - target.x, dzs = sz - target.z;
      let sd = Math.hypot(dxs, dzs);
      if (sd < 0.001) { dxs = 0; dzs = 1; sd = 1; }
      const nx = dxs / sd, nz = dzs / sd;
      const fx = Math.sin(target.yaw), fz = Math.cos(target.yaw);
      const facing = nx * fx + nz * fz;
      const blocked = !!target.blocking && facing > 0.05 && !opts.pierce;
      let dmg = amount;
      if (blocked) dmg *= opts.special ? 0.55 : 0.25;
      if (!opts.special) dmg *= 0.92 + Math.random() * 0.16;
      dmg = Math.max(1, Math.round(dmg));
      const armored = target.specialT >= 0 && target.cls.special.armor;
      target.hp = Math.max(0, target.hp - dmg);
      target.iframes = Math.max(target.iframes, 0.13);
      attacker.dmgDealt += dmg;
      attacker.hits++;

      if (blocked) {
        target.kvx += nx * 1.7; target.kvz += nz * 1.7;
        this.blockFx(target, nx, nz);
        this.sfx.block();
      } else {
        const knock = opts.knock !== undefined ? opts.knock : 2.6;
        target.kvx += nx * knock; target.kvz += nz * knock;
        target.hurtT = Math.max(target.hurtT, opts.special ? 0.30 : (opts.heavy ? 0.24 : 0.19));
        if (!armored) {
          target.attackT = -1; target.attackBuffer = 0;
          if (target.specialT >= 0) target.specialT = -1;
        }
        this.hitFx(target, opts.special || opts.heavy);
        this.sfx.hit(!!(opts.special || opts.heavy));
        this.sfx.hurt();
        this.shake = Math.max(this.shake, opts.special ? 0.4 : (opts.heavy ? 0.28 : 0.16));
        if (target.kind === 'player') this.playerHurtFx();
      }

      if (target.hp <= 0) {
        target.dead = true; target.deadT = 0;
        target.blocking = false; target.blockHeld = false;
        target.attackT = -1; target.specialT = -1; target.dodgeT = -1; target.hurtT = 0;
        target.kvx = 0; target.kvz = 0;
        this.endRound(attacker.kind, 'ko');
      }
      return true;
    }

    hitFx(target, heavy) {
      this.burst(target.x, 1.3, target.z, [1.0, 0.86, 0.45], heavy ? 16 : 10, heavy ? 4.6 : 3.4, heavy ? 0.32 : 0.25, 0.4, -9.0);
      this.burst(target.x, 1.25, target.z, [1.0, 0.55, 0.22], heavy ? 8 : 5, 3.2, 0.24, 0.35, -7.0);
      for (let i = 0; i < (heavy ? 5 : 3); i++) {
        this.dust.spawn({
          x: target.x + (Math.random() - 0.5) * 0.4, y: 1.1 + Math.random() * 0.4, z: target.z + (Math.random() - 0.5) * 0.4,
          vx: (Math.random() - 0.5) * 1.5, vy: 0.3 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 1.5,
          size: 0.35, endSize: 0.65, color: [0.9, 0.82, 0.68, 0.35], life: 0.4, gravity: 0.1, drag: 1.8
        });
      }
    }

    blockFx(target, nx, nz) {
      this.burst(target.x - nx * 0.4, 1.35, target.z - nz * 0.4, [0.75, 0.9, 1.0], 12, 4.2, 0.26, 0.32, -6.0);
      this.burst(target.x - nx * 0.4, 1.35, target.z - nz * 0.4, [1.0, 0.95, 0.7], 5, 2.6, 0.2, 0.28, -5.0);
    }

    playerHurtFx() {
      const el = $id('hurt-flash');
      if (el) { el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
      this.hudCache.pLow = null;
    }

    /* ============================ ИИ бота ============================ */

    botThink(f, e, dt) {
      const ai = f.ai;
      f.aiMoveX = 0; f.aiMoveZ = 0;
      if (f.dead || e.dead) { f.aiBlock = false; return; }
      const dx = e.x - f.x, dz = e.z - f.z;
      const d = Math.hypot(dx, dz) || 1;
      const tx = dx / d, tz = dz / d;
      const px = -tz, pz = tx;
      const c = f.cls, sp = c.special;
      const isRanged = c.attackType === 'ranged';

      ai.attackDelay -= dt; ai.blockCd -= dt; ai.strafeT -= dt; ai.specialThink -= dt;
      if (ai.holdT > 0) ai.holdT -= dt;
      if (ai.blockT > 0) ai.blockT -= dt;

      // --- реакция на новую атаку игрока
      if (e.attackT >= 0 && e.attackCount !== ai.lastSeenAttack && e.attackT < (isRanged ? 0.3 : e.attackHitAt + 0.02)) {
        ai.lastSeenAttack = e.attackCount;
        const danger = isRanged ? (d < 13) : (d < e.cls.range + 1.5);
        if (danger && f.attackT < 0 && f.specialT < 0 && f.dodgeT < 0 && f.hurtT <= 0) {
          let r = Math.random();
          const inMelee = d < e.cls.range + 1.2;
          if (ai.blockCd <= 0 && inMelee && r < 0.36) {
            ai.blockT = 0.5 + Math.random() * 0.4;
            ai.blockCd = 0.95;
            ai.reactT = 0.10 + Math.random() * 0.10;
            ai.reactType = 'block';
          } else if (f.dodgeCd <= 0 && r < 0.6) {
            ai.blockT = 0;
            ai.wantDodge = { t: 0.10 + Math.random() * 0.12, dir: Math.random() < 0.5 ? -1 : 1 };
          }
        }
      }
      // --- реакция на суперудар игрока
      if (e.specialT >= 0 && e.specialT < 0.1 && e.attackCount !== ai.lastSeenAttack) {
        ai.lastSeenAttack = e.attackCount;
        if (d < 4.5 && f.dodgeCd <= 0 && f.dodgeT < 0 && f.specialT < 0 && Math.random() < 0.35) {
          ai.wantDodge = { t: 0.08, dir: Math.random() < 0.5 ? -1 : 1 };
        }
      }
      // --- отложенный рывок
      if (ai.wantDodge) {
        ai.wantDodge.t -= dt;
        if (ai.wantDodge.t <= 0) {
          const wd = ai.wantDodge; ai.wantDodge = null;
          const ddx = px * wd.dir * 0.9 - tx * 0.35, ddz = pz * wd.dir * 0.9 - tz * 0.35;
          this.tryDodge(f, e, ddx, ddz);
          ai.attackDelay = Math.max(ai.attackDelay, 0.15);
        }
      }
      // --- блок
      f.aiBlock = ai.blockT > 0;

      // --- суперудар
      if (f.specialCd <= 0 && f.attackT < 0 && f.specialT < 0 && f.dodgeT < 0 && f.hurtT <= 0 && !f.aiBlock && ai.specialThink <= 0) {
        let use = false;
        if (sp.type === 'whirl' || sp.type === 'dash') use = d < 3.4;
        else if (sp.type === 'slam') use = d < 3.6;
        else if (sp.type === 'quake') use = d < 3.8;
        else if (sp.type === 'lunge') use = d > 2.2 && d < 7.5;
        else if (sp.type === 'volley') use = d > 3.5 && d < 13;
        else if (sp.type === 'orb') use = d > 2.6 && d < 12.5;
        else if (sp.type === 'heal') use = f.hp < f.maxHp * 0.55;
        if (use && Math.random() < 0.75) {
          if (this.trySpecial(f, e)) {
            ai.specialThink = 1.0;
            ai.attackDelay = Math.max(ai.attackDelay, 0.35);
            f.aiMoveX = 0; f.aiMoveZ = 0;
            return;
          }
        } else if (ai.specialThink <= 0) {
          ai.specialThink = 0.25; // пробуем пореже
        }
      }

      // --- обычная атака
      if (f.attackT < 0 && f.specialT < 0 && f.dodgeT < 0 && f.hurtT <= 0 && !f.aiBlock && ai.attackDelay <= 0) {
        const inRange = isRanged ? (d < 15 && d > 2.4) : (d <= c.range - 0.12);
        if (inRange) {
          if (this.tryAttack(f, e)) {
            ai.attackDelay = isRanged ? (0.35 + Math.random() * 0.3) : (0.22 + Math.random() * 0.3);
            f.aiMoveX = 0; f.aiMoveZ = 0;
            return;
          }
        }
      }

      // --- перемещение
      let mvx = 0, mvz = 0;
      if (ai.blockT > 0) {
        mvx = -tx * 0.2; mvz = -tz * 0.2;
      } else if (isRanged) {
        if (d < 3.4) { mvx = -tx + px * ai.strafeDir * 0.45; mvz = -tz + pz * ai.strafeDir * 0.45; }
        else if (d > 10.0) { mvx = tx + px * ai.strafeDir * 0.35; mvz = tz + pz * ai.strafeDir * 0.35; }
        else { mvx = px * ai.strafeDir * 0.85 - tx * 0.22; mvz = pz * ai.strafeDir * 0.85 - tz * 0.22; }
      } else {
        const pref = Math.max(1.6, c.range - 0.35);
        if (d > pref + 0.35) {
          const st = d > 4 ? 0.3 : 0.12;
          mvx = tx + px * ai.strafeDir * st; mvz = tz + pz * ai.strafeDir * st;
        } else if (d < 1.4 && ai.attackDelay > 0) {
          mvx = -tx * 0.8 + px * ai.strafeDir * 0.55; mvz = -tz * 0.8 + pz * ai.strafeDir * 0.55;
        } else {
          mvx = px * ai.strafeDir * 0.6 + tx * 0.08; mvz = pz * ai.strafeDir * 0.6 + tz * 0.08;
        }
      }
      if (ai.strafeT <= 0) {
        ai.strafeDir = Math.random() < 0.5 ? -1 : 1;
        ai.strafeT = 1.1 + Math.random() * 1.7;
        if (Math.random() < 0.3) ai.holdT = 0.35;
      }
      if (ai.holdT > 0) { mvx *= 0.12; mvz *= 0.12; }
      // не выходим за арену
      const rr = Math.hypot(f.x, f.z);
      if (rr > PLAY_RADIUS - 1.2) { mvx -= (f.x / rr) * 0.9; mvz -= (f.z / rr) * 0.9; }
      const ml = Math.hypot(mvx, mvz);
      if (ml > 1) { mvx /= ml; mvz /= ml; }
      f.aiMoveX = mvx; f.aiMoveZ = mvz;
    }

    resolveBodies() {
      const a = this.player, b = this.bot;
      if (!a || !b || a.dead || b.dead) return;
      if (a.dodgeT >= 0 || b.dodgeT >= 0) return;
      if (a.specialT >= 0 && (a.specialType === 'dash' || a.specialType === 'lunge')) return;
      if (b.specialT >= 0 && (b.specialType === 'dash' || b.specialType === 'lunge')) return;
      let dx = b.x - a.x, dz = b.z - a.z;
      let d = Math.hypot(dx, dz);
      const minD = 0.95;
      if (d < minD) {
        if (d < 1e-4) { dx = 1; dz = 0; d = 1; }
        const push = (minD - d) * 0.5;
        const nx = dx / d, nz = dz / d;
        a.x -= nx * push; a.z -= nz * push;
        b.x += nx * push; b.z += nz * push;
        for (const f of [a, b]) {
          const r = Math.hypot(f.x, f.z);
          if (r > PLAY_RADIUS) { f.x *= PLAY_RADIUS / r; f.z *= PLAY_RADIUS / r; }
        }
      }
    }

    /* ============================ снаряды ============================ */

    /* стрела, болт, копьё или камень (в зависимости от класса) */
    spawnArrow(f, e, damage, special, angleOffset, speed) {
      const sp = f.cls.special;
      const kind = (special && sp.projectile) || f.cls.projectile || 'arrow';
      const pierce = special ? !!sp.pierce : false;
      const knock = special ? (sp.knock !== undefined ? sp.knock : 2.2) : 2.2;
      const ang = Math.atan2(e.x - f.x, e.z - f.z) + (angleOffset || 0);
      const vx = Math.sin(ang) * speed, vz = Math.cos(ang) * speed;
      const node = global.makeProjectileModel(this.mesh, kind, f.kind === 'player' ? [0.35, 0.8, 1.0] : [1.0, 0.5, 0.35]);
      const x = f.x + Math.sin(ang) * 0.75, z = f.z + Math.cos(ang) * 0.75;
      node.pos[0] = x; node.pos[1] = 1.35; node.pos[2] = z;
      node.rot[1] = ang;
      this.roots.push(node);
      this.projectiles.push({
        x: x, z: z, vx: vx, vz: vz, damage: damage, owner: f, special: !!special, kind: kind,
        pierce: pierce, knock: knock, life: 1.5, node: node, trailT: 0, ang: ang
      });
      // небольшой выброс искр при выстреле
      const col = kind === 'stone' ? [0.82, 0.76, 0.64] : kind === 'bolt' ? [0.8, 0.9, 1.0] : [1.0, 0.9, 0.65];
      this.burst(x, 1.35, z, col, 3, 1.4, 0.16, 0.2, 0);
    }

    /* огненный шар пироманта */
    spawnOrb(f, e, sp) {
      const dx = e.x - f.x, dz = e.z - f.z;
      const d = Math.hypot(dx, dz) || 1;
      const ang = Math.atan2(dx, dz);
      const vx = dx / d * sp.speed, vz = dz / d * sp.speed;
      const node = global.makeProjectileModel(this.mesh, 'orb');
      const x = f.x + dx / d * 0.85, z = f.z + dz / d * 0.85;
      node.pos[0] = x; node.pos[1] = 1.35; node.pos[2] = z;
      node.rot[1] = ang;
      this.roots.push(node);
      this.projectiles.push({
        x: x, z: z, vx: vx, vz: vz, damage: sp.damage * f.dmgScale, owner: f, special: true, kind: 'orb',
        explodeRadius: sp.explosionRadius || 2.6, knock: sp.knock || 6, life: 1.15, node: node, trailT: 0, ang: ang, pierce: false
      });
      this.burst(x, 1.35, z, [1.0, 0.6, 0.2], 10, 2.4, 0.3, 0.35, 0);
      this.sfx.fireball();
    }

    updateProjectiles(dt) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.life -= dt;
        const target = p.owner === this.player ? this.bot : this.player;
        const orb = p.kind === 'orb';
        const steps = 4;
        const sx = p.vx * dt / steps, sz = p.vz * dt / steps;
        let explode = false, dead = false;
        for (let s = 0; s < steps && !explode && !dead; s++) {
          p.x += sx; p.z += sz;
          if (orb) {
            if (!target.dead && Math.hypot(target.x - p.x, target.z - p.z) <= 0.72) { explode = true; break; }
          } else if (!target.dead && Math.hypot(target.x - p.x, target.z - p.z) <= 0.66) {
            this.applyDamage(target, p.damage, p.owner, {
              special: p.special, heavy: false, knock: p.knock || 2.2, pierce: !!p.pierce,
              srcX: p.x - Math.sin(p.ang) * 0.6, srcZ: p.z - Math.cos(p.ang) * 0.6, projectile: true
            });
            dead = true;
          }
          if (!dead && Math.hypot(p.x, p.z) > PLAY_RADIUS + 2.2) { if (orb) explode = true; dead = true; break; }
        }
        if (p.life <= 0) { if (orb) explode = true; dead = true; }
        if (orb && explode) {
          const rad = p.explodeRadius || 2.6;
          if (!target.dead && Math.hypot(target.x - p.x, target.z - p.z) <= rad) {
            this.applyDamage(target, p.damage, p.owner, {
              special: true, heavy: true, knock: p.knock || 6,
              srcX: p.x - Math.sin(p.ang) * 0.4, srcZ: p.z - Math.cos(p.ang) * 0.4
            });
          }
          // огненный взрыв
          this.burst(p.x, 1.15, p.z, [1.0, 0.62, 0.20], 26, 5.0, 0.5, 0.55, -2.0);
          this.burst(p.x, 1.15, p.z, [1.0, 0.85, 0.45], 14, 3.2, 0.34, 0.45, 1.2);
          this.dustRing(p.x, p.z, rad, 22, [0.42, 0.36, 0.32, 0.5], 3.6);
          this.sfx.fireballBoom();
          this.shake = Math.max(this.shake, 0.5);
          dead = true;
        }
        p.trailT -= dt;
        if (dead) {
          const fxCol = p.kind === 'stone' ? [0.82, 0.76, 0.64] : p.kind === 'bolt' ? [0.8, 0.9, 1.0] : [0.9, 0.85, 0.7];
          if (!orb) this.burst(p.x, 1.35, p.z, fxCol, 5, 2.0, 0.18, 0.25, -4);
          this.removeRoot(p.node);
          this.projectiles.splice(i, 1);
          continue;
        }
        if (p.trailT <= 0) {
          p.trailT = orb ? 0.02 : 0.028;
          if (orb) {
            this.spark.spawn({
              x: p.x + (Math.random() - 0.5) * 0.2, y: 1.35 + (Math.random() - 0.5) * 0.2, z: p.z + (Math.random() - 0.5) * 0.2,
              vx: (Math.random() - 0.5) * 0.6, vy: 0.3 + Math.random() * 0.4, vz: (Math.random() - 0.5) * 0.6,
              size: 0.42, endSize: 0.05, color: [1.0, 0.5 + Math.random() * 0.25, 0.14], life: 0.35, gravity: 0.4, drag: 1.2
            });
          } else {
            const tc = p.kind === 'stone' ? [0.85, 0.8, 0.7, 0.6] : p.kind === 'bolt' ? [0.75, 0.88, 1.0, 0.75] : [1.0, 0.9, 0.7, 0.75];
            this.spark.spawn({
              x: p.x, y: 1.35 + (Math.random() - 0.5) * 0.08, z: p.z, vx: 0, vy: 0.05, vz: 0,
              size: p.kind === 'javelin' ? 0.22 : 0.17, endSize: 0.02, color: tc, life: 0.22, gravity: 0, drag: 1.5
            });
          }
        }
        p.node.pos[0] = p.x; p.node.pos[1] = 1.35; p.node.pos[2] = p.z;
        p.node.rot[1] = p.ang;
        if (p.kind === 'stone') { p.node.rot[0] += dt * 9; p.node.rot[2] += dt * 7; }
      }
    }

    clearProjectiles() {
      for (let i = 0; i < this.projectiles.length; i++) this.removeRoot(this.projectiles[i].node);
      this.projectiles.length = 0;
    }

    removeRoot(node) {
      if (!node) return;
      node.visible = false;
      const i = this.roots.indexOf(node);
      if (i >= 0) this.roots.splice(i, 1);
    }

    /* ============================ ракушки ============================ */

    spawnShell() {
      for (let tries = 0; tries < 24; tries++) {
        const a = Math.random() * TAU;
        const r = 3.0 + Math.random() * 8.6;
        const x = Math.sin(a) * r, z = Math.cos(a) * r;
        if (Math.hypot(x - this.player.x, z - this.player.z) < 3.0) continue;
        if (Math.hypot(x - this.bot.x, z - this.bot.z) < 2.4) continue;
        let ok = true;
        for (const s of this.shells) if (Math.hypot(x - s.x, z - s.z) < 2.2) { ok = false; break; }
        if (!ok) continue;
        const sm = global.makeShellModel(this.mesh);
        sm.root.pos[0] = x; sm.root.pos[2] = z;
        this.roots.push(sm.root);
        this.shells.push({ x: x, z: z, node: sm.root, spin: sm.spin, ring: sm.ring, age: 0, phase: Math.random() * TAU });
        this.round.shellCount++;
        return true;
      }
      return false;
    }

    updateShells(dt) {
      const p = this.player;
      this.round.shellTimer -= dt;
      if (this.round.shellTimer <= 0) {
        if (this.shells.length < SHELL_MAX) this.spawnShell();
        this.round.shellTimer = SHELL_INTERVAL;
      }
      for (let i = this.shells.length - 1; i >= 0; i--) {
        const s = this.shells[i];
        s.age += dt;
        s.spin.rot[1] = s.age * 1.8 + s.phase;
        s.spin.pos[1] = 0.74 + Math.sin(s.age * 2.6 + s.phase) * 0.12;
        const pulse = 1 + 0.12 * Math.sin(s.age * 4.2 + s.phase);
        s.ring.scale[0] = 0.55 * pulse; s.ring.scale[1] = 0.55 * pulse; s.ring.scale[2] = 0.25;
        if (Math.random() < dt * 7) {
          this.spark.spawn({
            x: s.x + (Math.random() - 0.5) * 0.5, y: 0.5 + Math.random() * 0.7, z: s.z + (Math.random() - 0.5) * 0.5,
            vx: (Math.random() - 0.5) * 0.3, vy: 0.45 + Math.random() * 0.35, vz: (Math.random() - 0.5) * 0.3,
            size: 0.2, endSize: 0.03, color: [1.0, 0.86, 0.5], life: 0.55, gravity: 0.1, drag: 0.9
          });
        }
        if (!p.dead && Math.hypot(p.x - s.x, p.z - s.z) < 1.25) {
          this.round.shells++;
          this.sfx.shell();
          this.burst(s.x, 0.95, s.z, [1.0, 0.88, 0.55], 18, 3.2, 0.3, 0.6, -3.0);
          this.burst(s.x, 0.95, s.z, [1.0, 0.75, 0.65], 8, 2.4, 0.24, 0.5, -2.0);
          this.removeRoot(s.node);
          this.shells.splice(i, 1);
          this.pulseEl($id('shells-pill'));
          // маленькая всплывающая подпись
          this.showPickup(s.x, s.z);
        }
      }
    }

    showPickup(x, z) {
      this.showToast('+1 🐚');
    }

    showToast(text) {
      const el = $id('pickup-toast');
      if (!el) return;
      el.textContent = text;
      el.classList.remove('show'); void el.offsetWidth;
      el.classList.add('show');
    }

    /* лечение (суперудар жреца) */
    healFighter(f, sp) {
      const before = f.hp;
      const amount = Math.max(1, Math.round(f.maxHp * (sp.healFrac || 0.3)));
      f.hp = Math.min(f.maxHp, f.hp + amount);
      const healed = f.hp - before;
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * TAU, r = 0.4 + Math.random() * 0.7;
        this.spark.spawn({
          x: f.x + Math.cos(a) * r, y: 0.3 + Math.random() * 1.8, z: f.z + Math.sin(a) * r,
          vx: 0, vy: 0.9 + Math.random() * 0.8, vz: 0, size: 0.3, endSize: 0.04,
          color: [0.6 + Math.random() * 0.3, 1.0, 0.55], life: 0.5 + Math.random() * 0.4, gravity: 0.3, drag: 0.8
        });
      }
      this.dustRing(f.x, f.z, 1.4, 12, [0.75, 0.95, 0.6, 0.45], 1.8);
      this.sfx.heal();
      if (f.kind === 'player') {
        this.hudCache.pp = -1;
        this.showToast('+' + healed + ' HP');
      }
    }

    pulseEl(el) {
      if (!el) return;
      el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
    }

    clearShells() {
      for (let i = 0; i < this.shells.length; i++) this.removeRoot(this.shells[i].node);
      this.shells.length = 0;
    }

    /* ============================ конец раунда ============================ */

    endRound(winnerKind, reason) {
      if (this.state !== 'fighting') return;
      this.winner = winnerKind;
      this.endReason = reason;
      this.state = 'roundover';
      this.roundOverT = 0;
      this.bankShells();
      this.clearHeld();
      const won = winnerKind === 'player';
      const draw = winnerKind === 'draw';
      this.setAnnounce(draw ? 'НИЧЬЯ' : (won ? 'ПОБЕДА!' : 'ПОРАЖЕНИЕ'), draw ? 'draw' : (won ? 'win' : 'lose'), 3.2);
      if (won) this.sfx.victory();
      else if (draw) this.sfx.cheer(0.08);
      else this.sfx.defeat();
      this.updateHud(true);
    }

    updateRoundOver(dt) {
      this.roundOverT += dt;
      const p = this.player, b = this.bot;
      if (p.dead) p.deadT += dt;
      if (b.dead) b.deadT += dt;
      this.playerModel.update(dt, p);
      this.botModel.update(dt, b);
      this.updateFightCamera(dt, false);
      this.updateHud(false);
      if (this.roundOverT >= 1.9) this.showResults();
    }

    showResults() {
      this.state = 'results';
      this.clearAnnounce();
      const won = this.winner === 'player';
      const draw = this.winner === 'draw';
      const timeOut = this.endReason === 'time';
      $id('res-kicker').textContent = timeOut ? 'Время вышло' : 'Раунд окончен';
      const title = $id('res-title');
      title.textContent = draw ? 'Ничья!' : (won ? 'Победа!' : 'Поражение');
      title.className = 'res-title ' + (draw ? 'draw' : (won ? 'win' : 'lose'));
      let sub = '';
      if (draw) sub = 'Никто не уступил — попробуй ещё раз!';
      else if (won) sub = (timeOut ? 'Ты оказался стойче к концу времени!' : 'Соперник повержен! Ты — лучший на арене!') + ' Награда за победу: +' + WIN_BONUS + ' 🐚!';
      else sub = timeOut ? 'Время вышло, а соперник оказался крепче. Реванш?' : 'Соперник оказался сильнее. Попробуй другого бойца или реванш!';
      $id('res-sub').textContent = sub;
      $id('res-time').textContent = fmtTime(this.round.time);
      $id('res-dmg').textContent = String(Math.round(this.player.dmgDealt));
      $id('res-shells').textContent = '+' + this.round.shellsBanked;
      const bonus = this.round.bonus || 0;
      const total = this.round.shellsTotal === undefined ? this.round.shellsBanked : this.round.shellsTotal;
      $id('res-bonus').textContent = '+' + bonus;
      $id('res-earned').textContent = '+' + total;
      $id('res-wallet').textContent = String(this.wallet);
      $id('results').classList.remove('hidden');
      this.sfx.setMode('menu');
    }

    updateResults(dt) {
      const p = this.player, b = this.bot;
      if (!p || !b) return;
      if (p.dead) p.deadT += dt;
      if (b.dead) b.deadT += dt;
      this.playerModel.update(dt, p);
      this.botModel.update(dt, b);
      this.updateFightCamera(dt, false);
    }

    /* ============================ HUD ============================ */

    updateTouchLabels() {
      const sp = $id('tbtn-special');
      if (sp) sp.innerHTML = 'Супер<span class="tcd" id="tcd-special"></span>';
    }

    updateHud(force) {
      const p = this.player, b = this.bot;
      if (!p || !b || !this.round) return;
      const hc = this.hudCache;
      const pp = Math.max(0, Math.min(100, p.hp / p.maxHp * 100));
      const bp = Math.max(0, Math.min(100, b.hp / b.maxHp * 100));
      if (force || hc.pp !== pp) { hc.pp = pp; this.hud.pFill.style.width = pp + '%'; this.hud.pBlock.classList.toggle('low', pp <= 30); }
      if (force || hc.bp !== bp) { hc.bp = bp; this.hud.bFill.style.width = bp + '%'; this.hud.bBlock.classList.toggle('low', bp <= 30); }
      const tl = Math.max(0, Math.ceil(this.round.timeLeft));
      if (force || hc.tl !== tl) {
        hc.tl = tl;
        const el = $id('round-timer');
        el.textContent = fmtTime(tl);
        el.classList.toggle('hurry', tl <= 10 && this.state === 'fighting');
      }
      if (force || hc.shells !== this.round.shells) {
        hc.shells = this.round.shells;
        $id('round-shells').textContent = String(this.round.shells);
      }
      // суперудар
      const cd = Math.max(0, p.specialCd);
      const ready = cd <= 0.001;
      const cp = ready ? 100 : Math.max(0, Math.min(100, (1 - cd / p.specialCdMax) * 100));
      if (force || hc.cp !== cp) {
        hc.cp = cp;
        const fill = $id('special-fill');
        if (fill) fill.style.width = cp + '%';
        const box = $id('special-box');
        if (box) box.classList.toggle('ready', ready);
      }
      const cdTxt = ready ? '' : String(Math.ceil(cd));
      if (force || hc.cdTxt !== cdTxt) {
        hc.cdTxt = cdTxt;
        const t = $id('tcd-special');
        if (t) t.textContent = cdTxt;
        const sb = $id('tbtn-special');
        if (sb) sb.classList.toggle('cool', !ready);
        const sh = $id('special-state');
        if (sh) sh.textContent = ready ? 'готов' : 'перезарядка ' + cdTxt + ' с';
      }
    }
  }

  /* создаём игру после загрузки страницы */
  function boot() {
    try {
      const game = new Game();
      game.classes = global.GAME_CLASSES;
      game.init();
    } catch (err) {
      console.error('Ошибка запуска игры:', err);
      const l = $id('loading'); if (l) l.classList.add('hidden');
      const f = $id('fatal');
      if (f) f.classList.remove('hidden');
      const t = $id('fatal-text');
      if (t) t.textContent = String(err && err.message || err);
    }
  }

  if (document.readyState === 'loading') global.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
