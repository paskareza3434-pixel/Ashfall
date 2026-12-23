// Ashfall Main Three.js FPS Game Engine — Lobby, 5v5 Match, Weather, FX, Touch Controls & Adaptive FPS
(function (global) {
  'use strict';

  const STORAGE_KEY = 'ashfall_settings_v1';
  const MATCH_DURATION = 180;
  const SCORE_LIMIT = 30;
  const BASE_FOV = 68;

  const defaultSettings = {
    sensitivity: 1.0,
    graphics: 'auto', // auto | low | medium | high | ultra
    weatherMode: 'dynamic', // dynamic | clear | rain
    volume: 0.85,
    primaryWeapon: 'm4'
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return Object.assign({}, defaultSettings);
      return Object.assign({}, defaultSettings, JSON.parse(raw));
    } catch (_) {
      return Object.assign({}, defaultSettings);
    }
  }

  function saveSettings(s) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (_) {}
  }

  class AshfallGame {
    constructor() {
      this.settings = loadSettings();
      this.mode = 'lobby'; // lobby | playing | paused | gameover
      this.clock = new THREE.Clock();
      this.fpsSmoothed = 60;
      this.dynScale = 1.0;
      this.perfTimer = 0;

      // Renderer
      this.canvas = document.getElementById('game-canvas');
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance'
      });
      this.renderer.outputEncoding = THREE.sRGBEncoding;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.08;
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      this.applyQuality(this.settings.graphics);

      // Scene & Sky
      this.scene = new THREE.Scene();
      this.clearSkyColor = new THREE.Color(0xcab699);
      this.rainSkyColor = new THREE.Color(0x5b646d);
      this.scene.background = this.clearSkyColor.clone();
      this.scene.fog = new THREE.FogExp2(0xc4b094, 0.0115);

      // Cameras
      this.camera = new THREE.PerspectiveCamera(BASE_FOV, window.innerWidth / window.innerHeight, 0.06, 260);
      this.scene.add(this.camera);

      // Viewmodel container attached directly to FPS camera
      this.vmAnchor = new THREE.Group();
      this.camera.add(this.vmAnchor);

      // Lighting (cinematic golden-hour dusty sunlight + cool sky fill)
      this.hemiLight = new THREE.HemisphereLight(0xdce3ea, 0x625342, 0.92);
      this.scene.add(this.hemiLight);
      this.sunLight = new THREE.DirectionalLight(0xffe1b0, 1.85);
      this.sunLight.position.set(42, 58, -36);
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 5;
      this.sunLight.shadow.camera.far = 160;
      const sc = 48;
      this.sunLight.shadow.camera.left = -sc;
      this.sunLight.shadow.camera.right = sc;
      this.sunLight.shadow.camera.top = sc;
      this.sunLight.shadow.camera.bottom = -sc;
      this.sunLight.shadow.bias = -0.0005;
      this.scene.add(this.sunLight);
      this.fillLight = new THREE.DirectionalLight(0x88a2bd, 0.42);
      this.fillLight.position.set(-30, 18, 35);
      this.scene.add(this.fillLight);

      // Procedural Textures & War-Torn City Map
      this.tex = global.AshfallTextures.createLibrary();
      this.map = global.AshfallMap.createBattlefield(this.scene, this.tex, this.settings.graphics);

      // FX Pools
      this.smokeParticles = [];
      this.shells = [];
      this.tracers = [];
      this.droppedWeapons = [];
      this.ragdolls = new global.AshfallRagdoll.RagdollSystem(this.scene, this.tex, this.map);
      this.muzzleFlashTimer = 0;
      this.muzzleLight = new THREE.PointLight(0xffb558, 0, 8);
      this.camera.add(this.muzzleLight);
      this.muzzleLight.position.set(0.2, -0.1, -0.9);

      // Rain System (instanced thin falling streaks — rare dynamic storm!)
      this.rainAmount = 0;
      this.targetRain = this.settings.weatherMode === 'rain' ? 1 : 0;
      this.weatherTimer = 65 + Math.random() * 55;
      this.thunderTimer = 12;
      this.rainCount = 650;
      this.initRain();

      // Lobby 3D Character Showcase
      this.lobbyRig = global.AshfallSoldier.createSoldierRig('ally', this.settings.primaryWeapon, this.tex);
      this.lobbyRig.root.position.set(0, 0, 4.5);
      this.scene.add(this.lobbyRig.root);
      this.lobbyOrbitAngle = 0.25;

      // Player State
      this.player = {
        id: 'player',
        name: 'Anda',
        team: 'ally',
        x: 0, y: 0, z: 32,
        vx: 0, vy: 0, vz: 0,
        yaw: 0, pitch: 0,
        hp: 100, maxHp: 100,
        alive: true,
        respawnTimer: 0,
        isCrouch: false,
        isSprint: false,
        isGrounded: true,
        isAds: false,
        invulnTimer: 0,
        healDelay: 0,
        stepAccum: 0,
        bobTime: 0,
        recoilPitch: 0,
        recoilYaw: 0,
        kickBack: 0,
        switchTimer: 0,
        reloadTimer: 0,
        fireCooldown: 0,
        slashTimer: 0,
        spottedTimer: 0,
        kills: 0, deaths: 0, headshots: 0,
        slots: [
          { weaponId: this.settings.primaryWeapon, mag: 30, reserve: 150 },
          { weaponId: 'pistol', mag: 15, reserve: 90 },
          { weaponId: 'knife', mag: 1, reserve: 0 }
        ],
        activeSlot: 0
      };
      this.viewModel = null;

      // Squads & Match State
      this.npcs = [];
      this.scoreAlly = 0;
      this.scoreEnemy = 0;
      this.matchTimer = MATCH_DURATION;
      this.killfeed = [];
      this.hitMarkerTimer = 0;
      this.hitMarkerKill = false;
      this.hurtVignette = 0;
      this.nearPickup = null;

      // Touch / Input State
      this.input = {
        moveX: 0, moveY: 0,
        fireHeld: false,
        firePressed: false,
        sprintHeld: false
      };
      this.joyTouchId = null;
      this.lookTouchId = null;
      this.lookLastX = 0;
      this.lookLastY = 0;
      this.keys = {};
      this.mouseDragging = false;

      // DOM Cache
      this.ui = this.cacheUI();
      this.bindUI();
      this.bindInput();
      this.resize();
      window.addEventListener('resize', () => this.resize());

      // Populate Weapon Selector in Lobby
      this.buildWeaponPickerUI();
      this.updateLobbyWeapon(this.settings.primaryWeapon);

      // Expose Android lifecycle & back hooks
      window.ashfallAppPause = () => {
        if (this.mode === 'playing') this.setPaused(true);
      };
      window.ashfallAppResume = () => {
        this.clock.getDelta();
      };
      window.ashfallHandleBack = () => {
        if (this.mode === 'playing') this.setPaused(true);
        else if (this.mode === 'paused') this.setPaused(false);
        else if (this.mode === 'gameover') this.returnToLobby();
      };

      // Sync Settings Controls
      this.syncSettingsUI();
      this.showScreen('lobby');

      // Start render loop
      this.lastFrame = performance.now();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    cacheUI() {
      const id = (s) => document.getElementById(s);
      return {
        lobby: id('lobby-screen'),
        hud: id('hud-layer'),
        pause: id('pause-screen'),
        gameover: id('gameover-screen'),
        scopeOverlay: id('scope-overlay'),
        crosshair: id('crosshair'),
        hitMarker: id('hit-marker'),
        damageVig: id('damage-vignette'),
        pickupPrompt: id('btn-pickup'),
        pickupLabel: id('pickup-label'),
        weaponGrid: id('weapon-grid'),
        lobbyWeaponName: id('lobby-weapon-name'),
        lobbyWeaponCat: id('lobby-weapon-cat'),
        hpFill: id('hp-bar-fill'),
        hpText: id('hp-text'),
        ammoMag: id('ammo-mag'),
        ammoRes: id('ammo-res'),
        weaponHudName: id('hud-weapon-name'),
        reloadBarWrap: id('reload-bar-wrap'),
        reloadBarFill: id('reload-bar-fill'),
        scoreAlly: id('score-ally'),
        scoreEnemy: id('score-enemy'),
        timerText: id('match-timer'),
        fpsBadge: id('fps-badge'),
        weatherBadge: id('weather-badge'),
        killfeed: id('killfeed'),
        minimap: id('minimap-canvas'),
        respawnBanner: id('respawn-banner'),
        respawnSec: id('respawn-sec'),
        joyBase: id('joy-base'),
        joyKnob: id('joy-knob'),
        lookZone: id('look-zone'),
        endTitle: id('end-title'),
        endScore: id('end-score'),
        endStats: id('end-stats'),
        slotInd: id('slot-ind'),
        btnFire: id('btn-fire'),
        btnAds: id('btn-ads'),
        btnReload: id('btn-reload'),
        btnJump: id('btn-jump'),
        btnCrouch: id('btn-crouch'),
        btnSprint: id('btn-sprint'),
        btnSwitch: id('btn-switch'),
        btnPause: id('btn-pause'),
        btnStart: id('btn-start'),
        btnResume: id('btn-resume'),
        btnRestart: id('btn-restart'),
        btnToLobby: id('btn-to-lobby'),
        btnEndReplay: id('btn-end-replay'),
        btnEndLobby: id('btn-end-lobby'),
        btnSettingsOpen: id('btn-settings-open'),
        btnSettingsClose: id('btn-settings-close'),
        settingsModal: id('settings-modal'),
        optSens: id('opt-sens'),
        optSensVal: id('opt-sens-val'),
        optGraphics: id('opt-graphics'),
        optWeather: id('opt-weather'),
        optVol: id('opt-vol'),
        optVolVal: id('opt-vol-val')
      };
    }

    initRain() {
      const geo = new THREE.BoxGeometry(0.022, 1.35, 0.022);
      const mat = new THREE.MeshBasicMaterial({
        color: 0xc2d0dc, transparent: true, opacity: 0.42, depthWrite: false
      });
      this.rainMesh = new THREE.InstancedMesh(geo, mat, this.rainCount);
      this.rainMesh.visible = false;
      this.rainDrops = [];
      const dummy = new THREE.Object3D();
      for (let i = 0; i < this.rainCount; i++) {
        const d = {
          x: (Math.random() - 0.5) * 44,
          y: Math.random() * 24,
          z: (Math.random() - 0.5) * 44,
          speed: 24 + Math.random() * 12
        };
        this.rainDrops.push(d);
        dummy.position.set(d.x, d.y, d.z);
        dummy.rotation.z = 0.08;
        dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
      this.scene.add(this.rainMesh);
    }

    applyQuality(q) {
      const dpr = window.devicePixelRatio || 1;
      if (q === 'low') {
        this.renderer.setPixelRatio(Math.min(dpr, 0.85));
        this.renderer.shadowMap.enabled = false;
        this.maxSmoke = 16;
      } else if (q === 'medium') {
        this.renderer.setPixelRatio(Math.min(dpr, 1.1));
        this.renderer.shadowMap.enabled = true;
        this.maxSmoke = 28;
      } else if (q === 'high') {
        this.renderer.setPixelRatio(Math.min(dpr, 1.5));
        this.renderer.shadowMap.enabled = true;
        this.maxSmoke = 44;
      } else if (q === 'ultra') {
        this.renderer.setPixelRatio(Math.min(dpr, 2.0));
        this.renderer.shadowMap.enabled = true;
        this.maxSmoke = 60;
      } else {
        // auto
        this.renderer.setPixelRatio(Math.min(dpr, 1.45 * this.dynScale));
        this.renderer.shadowMap.enabled = true;
        this.maxSmoke = 38;
      }
      this.resize();
    }

    resize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.renderer.setSize(w, h, false);
      if (this.camera) {
        this.camera.aspect = w / h;
        this.camera.updateProjectionMatrix();
      }
    }

    buildWeaponPickerUI() {
      const grid = this.ui.weaponGrid;
      grid.innerHTML = '';
      global.AshfallWeapons.LIST.forEach((id) => {
        const def = global.AshfallWeapons.DEFS[id];
        const btn = document.createElement('button');
        btn.className = 'wpn-card' + (id === this.settings.primaryWeapon ? ' active' : '');
        btn.dataset.wid = id;
        btn.innerHTML = `<span class="wpn-cat">${def.cat}</span><span class="wpn-name">${def.name}</span>`;
        btn.addEventListener('click', () => {
          global.AshfallAudio.init();
          global.AshfallAudio.playClick();
          this.settings.primaryWeapon = id;
          saveSettings(this.settings);
          this.updateLobbyWeapon(id);
          grid.querySelectorAll('.wpn-card').forEach((el) => el.classList.remove('active'));
          btn.classList.add('active');
        });
        grid.appendChild(btn);
      });
    }

    updateLobbyWeapon(id) {
      const def = global.AshfallWeapons.DEFS[id];
      this.lobbyRig.setWeapon(id);
      this.ui.lobbyWeaponName.textContent = def.name;
      this.ui.lobbyWeaponCat.textContent = def.cat + (id === 'knife' ? ' • Jarak Dekat' : ` • DMG ${def.damage} • MAG ${def.magSize}`);
    }

    syncSettingsUI() {
      this.ui.optSens.value = this.settings.sensitivity;
      this.ui.optSensVal.textContent = this.settings.sensitivity.toFixed(1) + 'x';
      this.ui.optGraphics.value = this.settings.graphics;
      this.ui.optWeather.value = this.settings.weatherMode;
      this.ui.optVol.value = this.settings.volume;
      this.ui.optVolVal.textContent = Math.round(this.settings.volume * 100) + '%';
    }

    bindUI() {
      const unlockAndClick = (fn) => () => {
        global.AshfallAudio.init();
        global.AshfallAudio.playClick();
        fn();
      };
      this.ui.btnStart.addEventListener('click', unlockAndClick(() => this.startMatch()));
      this.ui.btnResume.addEventListener('click', unlockAndClick(() => this.setPaused(false)));
      this.ui.btnRestart.addEventListener('click', unlockAndClick(() => this.startMatch()));
      this.ui.btnToLobby.addEventListener('click', unlockAndClick(() => this.returnToLobby()));
      this.ui.btnEndReplay.addEventListener('click', unlockAndClick(() => this.startMatch()));
      this.ui.btnEndLobby.addEventListener('click', unlockAndClick(() => this.returnToLobby()));
      this.ui.btnPause.addEventListener('click', unlockAndClick(() => this.setPaused(true)));

      this.ui.btnSettingsOpen.addEventListener('click', unlockAndClick(() => {
        this.ui.settingsModal.classList.remove('hidden');
      }));
      this.ui.btnSettingsClose.addEventListener('click', unlockAndClick(() => {
        this.ui.settingsModal.classList.add('hidden');
      }));

      this.ui.optSens.addEventListener('input', (e) => {
        this.settings.sensitivity = parseFloat(e.target.value);
        this.ui.optSensVal.textContent = this.settings.sensitivity.toFixed(1) + 'x';
        saveSettings(this.settings);
      });
      this.ui.optGraphics.addEventListener('change', (e) => {
        this.settings.graphics = e.target.value;
        this.applyQuality(this.settings.graphics);
        saveSettings(this.settings);
      });
      this.ui.optWeather.addEventListener('change', (e) => {
        this.settings.weatherMode = e.target.value;
        if (this.settings.weatherMode === 'rain') this.targetRain = 1;
        else if (this.settings.weatherMode === 'clear') this.targetRain = 0;
        saveSettings(this.settings);
      });
      this.ui.optVol.addEventListener('input', (e) => {
        this.settings.volume = parseFloat(e.target.value);
        this.ui.optVolVal.textContent = Math.round(this.settings.volume * 100) + '%';
        global.AshfallAudio.setVolume(this.settings.volume);
        saveSettings(this.settings);
      });

      // Action Buttons (touchstart + mousedown for instant low-latency FPS feel)
      const bindBtn = (el, onDown, onUp) => {
        el.addEventListener('touchstart', (e) => {
          e.preventDefault(); e.stopPropagation();
          global.AshfallAudio.init();
          el.classList.add('pressed');
          onDown();
        }, { passive: false });
        el.addEventListener('touchend', (e) => {
          e.preventDefault(); e.stopPropagation();
          el.classList.remove('pressed');
          if (onUp) onUp();
        }, { passive: false });
        el.addEventListener('touchcancel', () => {
          el.classList.remove('pressed');
          if (onUp) onUp();
        });
        el.addEventListener('mousedown', (e) => {
          e.preventDefault(); e.stopPropagation();
          global.AshfallAudio.init();
          el.classList.add('pressed');
          onDown();
        });
        el.addEventListener('mouseup', () => {
          el.classList.remove('pressed');
          if (onUp) onUp();
        });
        el.addEventListener('mouseleave', () => {
          el.classList.remove('pressed');
          if (onUp) onUp();
        });
      };

      bindBtn(
        this.ui.btnFire,
        () => { this.input.fireHeld = true; this.input.firePressed = true; },
        () => { this.input.fireHeld = false; }
      );
      bindBtn(this.ui.btnAds, () => { this.toggleAds(); });
      bindBtn(this.ui.btnReload, () => { this.startReload(); });
      bindBtn(this.ui.btnJump, () => { this.tryJump(); });
      bindBtn(this.ui.btnCrouch, () => { this.player.isCrouch = !this.player.isCrouch; this.ui.btnCrouch.classList.toggle('active', this.player.isCrouch); });
      bindBtn(this.ui.btnSprint, () => {
        this.input.sprintHeld = !this.input.sprintHeld;
        this.ui.btnSprint.classList.toggle('active', this.input.sprintHeld);
        if (this.input.sprintHeld) { this.player.isAds = false; this.player.isCrouch = false; this.ui.btnCrouch.classList.remove('active'); }
      });
      bindBtn(this.ui.btnSwitch, () => { this.cycleWeapon(); });
      bindBtn(this.ui.pickupPrompt, () => { this.pickupNearbyWeapon(); });
    }

    bindInput() {
      // Virtual Joystick (left thumb)
      const joyBase = this.ui.joyBase;
      const joyKnob = this.ui.joyKnob;
      const maxR = 46;

      const handleJoyMove = (cx, cy) => {
        const rect = joyBase.getBoundingClientRect();
        const midX = rect.left + rect.width * 0.5;
        const midY = rect.top + rect.height * 0.5;
        let dx = cx - midX;
        let dy = cy - midY;
        const d = Math.hypot(dx, dy);
        if (d > maxR) { dx = (dx / d) * maxR; dy = (dy / d) * maxR; }
        joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
        this.input.moveX = dx / maxR;
        this.input.moveY = dy / maxR;
      };

      joyBase.addEventListener('touchstart', (e) => {
        e.preventDefault();
        global.AshfallAudio.init();
        if (this.joyTouchId === null && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          this.joyTouchId = t.identifier;
          handleJoyMove(t.clientX, t.clientY);
        }
      }, { passive: false });

      window.addEventListener('touchmove', (e) => {
        if (this.mode !== 'playing') return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.joyTouchId) {
            handleJoyMove(t.clientX, t.clientY);
          } else if (t.identifier === this.lookTouchId) {
            const dx = t.clientX - this.lookLastX;
            const dy = t.clientY - this.lookLastY;
            this.lookLastX = t.clientX;
            this.lookLastY = t.clientY;
            const sens = (this.player.isAds ? 0.0022 : 0.0044) * this.settings.sensitivity;
            this.player.yaw -= dx * sens;
            this.player.pitch = Math.max(-1.25, Math.min(1.25, this.player.pitch - dy * sens));
          }
        }
      }, { passive: true });

      const endTouch = (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.joyTouchId) {
            this.joyTouchId = null;
            this.input.moveX = 0;
            this.input.moveY = 0;
            joyKnob.style.transform = 'translate(0px, 0px)';
          }
          if (t.identifier === this.lookTouchId) {
            this.lookTouchId = null;
          }
        }
      };
      window.addEventListener('touchend', endTouch);
      window.addEventListener('touchcancel', endTouch);

      // Right swipe look zone
      this.ui.lookZone.addEventListener('touchstart', (e) => {
        e.preventDefault();
        global.AshfallAudio.init();
        if (this.lookTouchId === null && e.changedTouches.length > 0) {
          const t = e.changedTouches[0];
          this.lookTouchId = t.identifier;
          this.lookLastX = t.clientX;
          this.lookLastY = t.clientY;
        }
      }, { passive: false });

      // Mouse look fallback for desktop browser preview
      this.ui.lookZone.addEventListener('mousedown', (e) => {
        if (this.mode !== 'playing') return;
        global.AshfallAudio.init();
        this.mouseDragging = true;
        this.lookLastX = e.clientX;
        this.lookLastY = e.clientY;
      });
      window.addEventListener('mousemove', (e) => {
        if (!this.mouseDragging || this.mode !== 'playing') return;
        const dx = e.clientX - this.lookLastX;
        const dy = e.clientY - this.lookLastY;
        this.lookLastX = e.clientX;
        this.lookLastY = e.clientY;
        const sens = (this.player.isAds ? 0.0022 : 0.0044) * this.settings.sensitivity;
        this.player.yaw -= dx * sens;
        this.player.pitch = Math.max(-1.25, Math.min(1.25, this.player.pitch - dy * sens));
      });
      window.addEventListener('mouseup', () => { this.mouseDragging = false; });

      // Keyboard fallback
      window.addEventListener('keydown', (e) => {
        this.keys[e.code] = true;
        if (this.mode !== 'playing') return;
        if (e.code === 'Space') this.tryJump();
        if (e.code === 'KeyR') this.startReload();
        if (e.code === 'KeyC') { this.player.isCrouch = !this.player.isCrouch; }
        if (e.code === 'KeyQ') this.cycleWeapon();
        if (e.code === 'KeyE') this.pickupNearbyWeapon();
        if (e.code === 'KeyF') this.toggleAds();
        if (e.code === 'Escape') this.setPaused(true);
      });
      window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    }

    showScreen(name) {
      this.mode = name;
      this.ui.lobby.classList.toggle('hidden', name !== 'lobby');
      this.ui.hud.classList.toggle('hidden', name !== 'playing');
      this.ui.pause.classList.toggle('hidden', name !== 'paused');
      this.ui.gameover.classList.toggle('hidden', name !== 'gameover');
      this.lobbyRig.root.visible = (name === 'lobby');
      this.vmAnchor.visible = (name === 'playing' && this.player.alive);
      if (name !== 'playing') {
        this.ui.scopeOverlay.classList.add('hidden');
        this.input.fireHeld = false;
        this.input.moveX = 0;
        this.input.moveY = 0;
        this.joyTouchId = null;
        this.lookTouchId = null;
      }
    }

    setPaused(p) {
      if (p && this.mode === 'playing') this.showScreen('paused');
      else if (!p && this.mode === 'paused') this.showScreen('playing');
    }

    returnToLobby() {
      this.clearMatchEntities();
      this.showScreen('lobby');
    }

    clearMatchEntities() {
      this.npcs.forEach((n) => this.scene.remove(n.rig.root));
      this.npcs = [];
      this.droppedWeapons.forEach((d) => this.scene.remove(d.mesh));
      this.droppedWeapons = [];
      this.smokeParticles.forEach((s) => this.scene.remove(s.sprite));
      this.smokeParticles = [];
      this.shells.forEach((s) => this.scene.remove(s.mesh));
      this.shells = [];
      this.tracers.forEach((t) => this.scene.remove(t.line));
      this.tracers = [];
      if (this.ragdolls) this.ragdolls.clear();
      this.killfeed = [];
      this.ui.killfeed.innerHTML = '';
    }

    startMatch() {
      this.clearMatchEntities();
      global.AshfallAudio.init();
      global.AshfallAudio.setVolume(this.settings.volume);

      this.scoreAlly = 0;
      this.scoreEnemy = 0;
      this.matchTimer = MATCH_DURATION;
      this.hurtVignette = 0;
      this.hitMarkerTimer = 0;

      // Setup Player slots (chosen primary + secondary + knife)
      const pId = this.settings.primaryWeapon;
      const pDef = global.AshfallWeapons.DEFS[pId];
      const secId = pId === 'pistol' ? 'revolver' : 'pistol';
      const sDef = global.AshfallWeapons.DEFS[secId];
      this.player.slots = [
        { weaponId: pId, mag: pDef.magSize, reserve: pDef.reserve },
        { weaponId: secId, mag: sDef.magSize, reserve: sDef.reserve },
        { weaponId: 'knife', mag: 1, reserve: 0 }
      ];
      this.player.activeSlot = 0;
      this.player.kills = 0;
      this.player.deaths = 0;
      this.player.headshots = 0;
      this.respawnPlayer();

      // Spawn 4 Allied NPCs + 5 Enemy NPCs (true 5v5!)
      for (let i = 0; i < 4; i++) {
        this.npcs.push(global.AshfallNPC.createNPC(i, 'ally', this.map.allySpawns[i + 1], this.scene, this.tex));
      }
      for (let i = 0; i < 5; i++) {
        this.npcs.push(global.AshfallNPC.createNPC(i, 'enemy', this.map.enemySpawns[i], this.scene, this.tex));
      }

      this.rebuildViewmodel();
      this.showScreen('playing');
      this.updateHUD();
    }

    respawnPlayer() {
      const sp = this.map.allySpawns[0];
      this.player.x = sp.x;
      this.player.z = sp.z;
      this.player.y = 0;
      this.player.vy = 0;
      this.player.yaw = 0;
      this.player.pitch = 0;
      this.player.hp = 100;
      this.player.alive = true;
      this.player.isCrouch = false;
      this.player.isAds = false;
      this.player.invulnTimer = 2.0;
      this.player.reloadTimer = 0;
      this.player.recoilPitch = 0;
      this.player.recoilYaw = 0;
      this.ui.respawnBanner.classList.add('hidden');
      this.ui.btnCrouch.classList.remove('active');
      this.vmAnchor.visible = true;
      // Refill mag on respawn
      this.player.slots.forEach((sl) => {
        const d = global.AshfallWeapons.DEFS[sl.weaponId];
        sl.mag = d.magSize;
        sl.reserve = d.reserve;
      });
    }

    rebuildViewmodel() {
      if (this.viewModel) {
        this.vmAnchor.remove(this.viewModel);
      }
      const slot = this.player.slots[this.player.activeSlot];
      this.viewModel = global.AshfallWeapons.buildViewmodel(slot.weaponId, this.tex);
      this.vmAnchor.add(this.viewModel);
      this.player.switchTimer = 0.28;
      this.player.reloadTimer = 0;
      this.player.isAds = false;
      this.ui.scopeOverlay.classList.add('hidden');
      this.ui.crosshair.classList.remove('hidden');
      this.updateHUD();
    }

    getActiveWeaponDef() {
      return global.AshfallWeapons.DEFS[this.player.slots[this.player.activeSlot].weaponId];
    }

    toggleAds() {
      if (!this.player.alive) return;
      const w = this.getActiveWeaponDef();
      if (w.id === 'knife') return;
      this.player.isAds = !this.player.isAds;
      if (this.player.isAds) {
        this.input.sprintHeld = false;
        this.ui.btnSprint.classList.remove('active');
      }
      this.ui.btnAds.classList.toggle('active', this.player.isAds);
    }

    cycleWeapon() {
      if (!this.player.alive) return;
      global.AshfallAudio.playClick();
      this.player.activeSlot = (this.player.activeSlot + 1) % this.player.slots.length;
      this.rebuildViewmodel();
    }

    tryJump() {
      if (!this.player.alive || !this.player.isGrounded) return;
      this.player.vy = 6.9;
      this.player.isGrounded = false;
      this.player.isCrouch = false;
      this.ui.btnCrouch.classList.remove('active');
    }

    startReload() {
      if (!this.player.alive || this.player.reloadTimer > 0) return;
      const slot = this.player.slots[this.player.activeSlot];
      const def = global.AshfallWeapons.DEFS[slot.weaponId];
      if (def.id === 'knife' || slot.mag >= def.magSize || slot.reserve <= 0) return;
      this.player.reloadTimer = def.reloadTime;
      this.player.isAds = false;
      this.ui.btnAds.classList.remove('active');
      this.ui.scopeOverlay.classList.add('hidden');
      global.AshfallAudio.playReload(def.id);
    }

    spawnDroppedWeapon(weaponId, x, z, ammo, reserve, impulseDir) {
      if (weaponId === 'knife') return;
      const mesh = global.AshfallWeapons.buildWeaponMesh(weaponId, this.tex);
      mesh.position.set(x, 1.05, z);
      mesh.rotation.set(Math.random() * 0.6, Math.random() * Math.PI * 2, Math.PI * 0.25);
      this.scene.add(mesh);
      const ix = impulseDir ? impulseDir.x : (Math.random() - 0.5);
      const iz = impulseDir ? impulseDir.z : (Math.random() - 0.5);
      this.droppedWeapons.push({
        weaponId, mesh, x, y: 1.05, z,
        vx: ix * 2.1 + (Math.random() - 0.5) * 1.4,
        vy: 2.3 + Math.random() * 1.1,
        vz: iz * 2.1 + (Math.random() - 0.5) * 1.4,
        rx: (Math.random() - 0.5) * 8,
        ry: (Math.random() - 0.5) * 6,
        resting: false,
        ammo: Math.max(1, ammo || global.AshfallWeapons.DEFS[weaponId].magSize),
        reserve: reserve !== undefined ? reserve : Math.floor(global.AshfallWeapons.DEFS[weaponId].reserve * 0.5),
        life: 32
      });
      if (this.droppedWeapons.length > 16) {
        const old = this.droppedWeapons.shift();
        this.scene.remove(old.mesh);
      }
    }

    pickupNearbyWeapon() {
      if (!this.nearPickup || !this.player.alive) return;
      const dw = this.nearPickup;
      const def = global.AshfallWeapons.DEFS[dw.weaponId];
      const targetSlot = (dw.weaponId === 'pistol' || dw.weaponId === 'revolver') ? 1 : 0;
      const old = this.player.slots[targetSlot];
      // Drop old weapon back on the ground
      this.spawnDroppedWeapon(old.weaponId, this.player.x, this.player.z, old.mag, old.reserve);
      this.player.slots[targetSlot] = { weaponId: dw.weaponId, mag: dw.ammo, reserve: dw.reserve };
      this.player.activeSlot = targetSlot;
      this.removeDroppedWeapon(dw);
      this.rebuildViewmodel();
      global.AshfallAudio.playPickup();
      this.addKillfeed(`${def.name} diambil`, 'system');
    }

    removeDroppedWeapon(dw) {
      const idx = this.droppedWeapons.indexOf(dw);
      if (idx !== -1) {
        this.scene.remove(dw.mesh);
        this.droppedWeapons.splice(idx, 1);
      }
      if (this.nearPickup === dw) this.nearPickup = null;
    }

    spawnSmoke(x, y, z, scale, dark, count, velY) {
      const n = count || 1;
      for (let i = 0; i < n; i++) {
        if (this.smokeParticles.length >= this.maxSmoke) {
          const oldest = this.smokeParticles.shift();
          this.scene.remove(oldest.sprite);
        }
        const mat = new THREE.SpriteMaterial({
          map: dark ? this.tex.smokeDark : this.tex.smoke,
          transparent: true,
          opacity: dark ? 0.62 : 0.45,
          depthWrite: false,
          color: dark ? 0x6c6864 : 0xd8d6d2
        });
        const sp = new THREE.Sprite(mat);
        sp.position.set(x + (Math.random() - 0.5) * 0.25, y + (Math.random() - 0.5) * 0.2, z + (Math.random() - 0.5) * 0.25);
        const s = (scale || 0.7) * (0.75 + Math.random() * 0.55);
        sp.scale.set(s, s, 1);
        this.scene.add(sp);
        this.smokeParticles.push({
          sprite: sp,
          vx: (Math.random() - 0.5) * 1.1,
          vy: (velY !== undefined ? velY : 0.9) + Math.random() * 0.8,
          vz: (Math.random() - 0.5) * 1.1,
          life: 0,
          maxLife: 0.9 + Math.random() * 0.8,
          startScale: s
        });
      }
    }

    spawnShell(origin, rightVec, colorHex) {
      if (this.shells.length > 26) {
        const old = this.shells.shift();
        this.scene.remove(old.mesh);
      }
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.048, 6),
        new THREE.MeshStandardMaterial({ color: colorHex, metalness: 0.85, roughness: 0.3 })
      );
      m.position.copy(origin);
      this.scene.add(m);
      this.shells.push({
        mesh: m,
        vx: rightVec.x * (2.1 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.4,
        vy: 1.9 + Math.random() * 0.9,
        vz: rightVec.z * (2.1 + Math.random() * 1.1) + (Math.random() - 0.5) * 0.4,
        life: 0,
        bounced: false
      });
    }

    spawnTracer(from, to, colorHex) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(from.x, from.y, from.z),
        new THREE.Vector3(to.x, to.y, to.z)
      ]);
      const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.72 });
      const line = new THREE.Line(geo, mat);
      this.scene.add(line);
      this.tracers.push({ line, life: 0.065 });
    }

    firePlayerWeapon() {
      const slot = this.player.slots[this.player.activeSlot];
      const def = global.AshfallWeapons.DEFS[slot.weaponId];
      if (this.player.fireCooldown > 0 || this.player.reloadTimer > 0 || this.player.switchTimer > 0) return;

      if (def.id !== 'knife' && slot.mag <= 0) {
        global.AshfallAudio.playDryFire();
        this.player.fireCooldown = 0.25;
        this.startReload();
        return;
      }

      if (def.id !== 'knife') slot.mag--;
      this.player.fireCooldown = def.fireRate;
      this.player.recoilPitch += def.recoilPitch * (this.player.isAds ? 0.65 : 1.0);
      this.player.recoilYaw += (Math.random() - 0.5) * def.recoilYaw * 2;
      this.player.kickBack = def.id === 'sniper' || def.id === 'sawedoff' || def.id === 'pump' ? 0.14 : 0.065;
      if (def.id === 'knife') this.player.slashTimer = 0.24;

      global.AshfallAudio.playGunshot(def.id, 0);

      // Camera forward ray basis
      const eyePos = new THREE.Vector3();
      this.camera.getWorldPosition(eyePos);
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion).normalize();
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion).normalize();

      // Muzzle flash & billowy gun smoke
      if (def.id !== 'knife' && this.viewModel) {
        this.muzzleFlashTimer = 0.055;
        this.muzzleLight.intensity = 4.2;
        const mPos = eyePos.clone().addScaledVector(fwd, 0.72).addScaledVector(right, this.player.isAds ? 0 : 0.16).addScaledVector(up, -0.09);
        this.spawnSmoke(mPos.x, mPos.y, mPos.z, def.id === 'pump' || def.id === 'sawedoff' ? 0.62 : 0.34, false, def.id === 'pump' ? 3 : 1, 0.6);
        if (def.shellColor) {
          const ej = eyePos.clone().addScaledVector(fwd, 0.35).addScaledVector(right, 0.18).addScaledVector(up, -0.08);
          this.spawnShell(ej, right, def.shellColor);
        }
      }

      const spread = this.player.isAds ? def.spreadAds : def.spreadHip;
      const aliveEnemies = this.npcs.filter((n) => n.alive && n.team === 'enemy');
      let anyHit = false;
      let anyKill = false;
      let anyHead = false;

      for (let p = 0; p < def.pellets; p++) {
        const sx = (Math.random() - 0.5) * spread;
        const sy = (Math.random() - 0.5) * spread;
        const dir = fwd.clone().addScaledVector(right, sx).addScaledVector(up, sy).normalize();

        const wallHit = this.map.raycastWalls(eyePos.x, eyePos.y, eyePos.z, dir.x, dir.y, dir.z, def.range);
        let bestDist = wallHit.hit ? wallHit.dist : def.range;
        let hitNPC = null;
        let hitZone = 'chest';
        let hitPoint = wallHit.hit ? wallHit.point : {
          x: eyePos.x + dir.x * bestDist, y: eyePos.y + dir.y * bestDist, z: eyePos.z + dir.z * bestDist
        };

        for (let i = 0; i < aliveEnemies.length; i++) {
          const e = aliveEnemies[i];
          if (!e.alive) continue;
          const res = global.AshfallSoldier.hitTestSoldier(
            eyePos.x, eyePos.y, eyePos.z, dir.x, dir.y, dir.z,
            e.x, 0, e.z, e.isCrouch, bestDist
          );
          if (res.hit && res.dist < bestDist) {
            bestDist = res.dist;
            hitNPC = e;
            hitZone = res.zone;
            hitPoint = res.point;
          }
        }

        if (def.id !== 'knife' && Math.random() < 0.85) {
          const startT = eyePos.clone().addScaledVector(fwd, 0.7).addScaledVector(right, this.player.isAds ? 0 : 0.14).addScaledVector(up, -0.09);
          this.spawnTracer(startT, hitPoint, 0xffe096);
        }

        if (hitNPC) {
          anyHit = true;
          let dmg = def.damage;
          if (hitZone === 'head') { dmg *= def.headMult; anyHead = true; }
          else if (hitZone === 'legs') dmg *= 0.75;
          const killed = this.damageEntity(hitNPC, dmg, this.player, hitZone, dir, def.id);
          if (killed) anyKill = true;
          this.spawnSmoke(hitPoint.x, hitPoint.y, hitPoint.z, 0.36, true, 1, 0.4);
        } else if (wallHit.hit && def.id !== 'knife') {
          // Billowy concrete debris/dust smoke puff on wall impact!
          this.spawnSmoke(hitPoint.x, hitPoint.y, hitPoint.z, 0.65, false, 1, 1.1);
        }
      }

      if (anyHit) {
        this.hitMarkerTimer = 0.18;
        this.hitMarkerKill = anyKill;
        global.AshfallAudio.playHitMarker(anyHead || anyKill);
      }

      if (slot.mag <= 0 && slot.reserve > 0 && def.id !== 'knife') {
        this.startReload();
      }
      this.updateHUD();
    }

    handleNPCShoot(npc, target, wDef) {
      const dist = Math.hypot(npc.x - this.player.x, npc.z - this.player.z);
      global.AshfallAudio.playGunshot(wDef.id, dist);

      const ox = npc.x, oy = npc.isCrouch ? 1.12 : 1.48, oz = npc.z;
      const ty = target.isCrouch ? 0.95 : 1.32;
      const dxRaw = target.x - ox, dyRaw = ty - oy, dzRaw = target.z - oz;
      const len = Math.max(0.01, Math.hypot(dxRaw, dyRaw, dzRaw));
      // Reasonable fair spread so fights feel exciting and tactical
      const baseSpread = target.id === 'player' ? 0.088 : 0.072;
      const spread = baseSpread + (wDef.id === 'pump' || wDef.id === 'sawedoff' ? 0.04 : 0);
      const dir = new THREE.Vector3(
        dxRaw / len + (Math.random() - 0.5) * spread,
        dyRaw / len + (Math.random() - 0.5) * spread * 0.6,
        dzRaw / len + (Math.random() - 0.5) * spread
      ).normalize();

      const maxD = Math.min(wDef.range, 90);
      const wallHit = this.map.raycastWalls(ox, oy, oz, dir.x, dir.y, dir.z, maxD);
      let bestDist = wallHit.hit ? wallHit.dist : maxD;
      let hitPoint = wallHit.hit ? wallHit.point : { x: ox + dir.x * bestDist, y: oy + dir.y * bestDist, z: oz + dir.z * bestDist };

      let hitTarget = null;
      let hitZone = 'chest';
      const candidates = npc.team === 'ally'
        ? this.npcs.filter((n) => n.alive && n.team === 'enemy')
        : this.npcs.filter((n) => n.alive && n.team === 'ally').concat(this.player.alive ? [this.player] : []);

      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        const res = global.AshfallSoldier.hitTestSoldier(ox, oy, oz, dir.x, dir.y, dir.z, c.x, c.y || 0, c.z, c.isCrouch, bestDist);
        if (res.hit && res.dist < bestDist) {
          bestDist = res.dist;
          hitTarget = c;
          hitZone = res.zone;
          hitPoint = res.point;
        }
      }

      if (dist < 42) {
        this.spawnTracer({ x: ox, y: oy, z: oz }, hitPoint, npc.team === 'ally' ? 0xffe4a0 : 0xffa67a);
        this.spawnSmoke(ox + dir.x * 0.8, oy, oz + dir.z * 0.8, 0.34, false, 1, 0.7);
      }

      if (hitTarget) {
        let dmg = wDef.damage * 0.56; // Balanced TTK for mobile 5v5
        if (hitZone === 'head') dmg *= 1.45;
        else if (hitZone === 'legs') dmg *= 0.75;
        if (hitTarget.id === 'player') {
          this.damagePlayer(dmg, npc, wDef.id);
        } else {
          this.damageEntity(hitTarget, dmg, npc, hitZone, dir, wDef.id);
        }
      } else if (wallHit.hit && dist < 35) {
        this.spawnSmoke(hitPoint.x, hitPoint.y, hitPoint.z, 0.55, false, 1, 0.8);
      }
    }

    damagePlayer(dmg, attacker, weaponId) {
      if (!this.player.alive || this.player.invulnTimer > 0) return;
      this.player.hp -= dmg;
      this.player.healDelay = 4.2;
      this.hurtVignette = Math.min(1, this.hurtVignette + 0.55);
      this.player.recoilPitch += 0.015;
      global.AshfallAudio.playPlayerHurt();
      if (this.player.hp <= 0) {
        this.player.hp = 0;
        this.player.alive = false;
        this.player.deaths++;
        this.player.respawnTimer = 3.5;
        this.player.isAds = false;
        this.ui.scopeOverlay.classList.add('hidden');
        this.vmAnchor.visible = false;
        this.scoreEnemy++;
        this.addKillfeed(`${attacker.name} → Anda [${global.AshfallWeapons.DEFS[weaponId].name}]`, 'enemy');
        this.ui.respawnBanner.classList.remove('hidden');
        this.checkMatchEnd();
      }
      this.updateHUD();
    }

    damageEntity(victim, dmg, attacker, hitZone, hitDirWorld, weaponId) {
      if (!victim.alive) return false;
      victim.hp -= dmg;
      victim.rig.playFlinch();
      victim.lastKnownEnemy = { x: attacker.x, z: attacker.z };

      if (victim.hp <= 0) {
        victim.hp = 0;
        victim.alive = false;
        victim.deaths++;
        victim.respawnTimer = 4.2;
        if (attacker.id === 'player') {
          this.player.kills++;
          if (hitZone === 'head') this.player.headshots++;
        } else {
          attacker.kills++;
        }

        if (victim.team === 'enemy') this.scoreAlly++;
        else this.scoreEnemy++;

        // Convert world bullet direction into victim's local space for exact directional death animation!
        const cos = Math.cos(-victim.yaw);
        const sin = Math.sin(-victim.yaw);
        const localDir = {
          x: hitDirWorld.x * cos + hitDirWorld.z * sin,
          z: -hitDirWorld.x * sin + hitDirWorld.z * cos
        };
        victim.rig.triggerDeath(hitZone, localDir, true);

        // Spawn real-time articulated Verlet ragdoll receiving exact bullet impulse!
        this.ragdolls.spawn(
          victim.x, victim.z, victim.yaw, victim.isCrouch, victim.team,
          hitZone, hitDirWorld, weaponId,
          (gx, gz) => {
            const dFall = Math.hypot(gx - this.player.x, gz - this.player.z);
            global.AshfallAudio.playBodyFall(dFall);
            this.spawnSmoke(gx, 0.08, gz, 0.42, false, 1, 0.35);
          }
        );

        // Physically eject/drop weapon beside the falling soldier!
        this.spawnDroppedWeapon(victim.weaponId, victim.x, victim.z, Math.max(4, victim.magAmmo), Math.max(12, victim.reserveAmmo), hitDirWorld);

        const tag = hitZone === 'head' ? ' ⌖' : '';
        this.addKillfeed(
          `${attacker.name} → ${victim.name}${tag} [${global.AshfallWeapons.DEFS[weaponId].name}]`,
          attacker.team === 'ally' ? 'ally' : 'enemy'
        );
        this.checkMatchEnd();
        return true;
      }
      return false;
    }

    addKillfeed(text, cls) {
      this.killfeed.push({ text, cls, life: 4.5 });
      if (this.killfeed.length > 4) this.killfeed.shift();
      this.renderKillfeed();
    }

    renderKillfeed() {
      this.ui.killfeed.innerHTML = this.killfeed
        .map((k) => `<div class="kf-item ${k.cls}">${k.text}</div>`)
        .join('');
    }

    checkMatchEnd() {
      if (this.scoreAlly >= SCORE_LIMIT || this.scoreEnemy >= SCORE_LIMIT || this.matchTimer <= 0) {
        this.finishMatch();
      }
    }

    finishMatch() {
      const won = this.scoreAlly >= this.scoreEnemy;
      this.ui.endTitle.textContent = won ? 'MENANG' : 'KALAH';
      this.ui.endTitle.className = 'end-title ' + (won ? 'win' : 'lose');
      this.ui.endScore.textContent = `${this.scoreAlly}  —  ${this.scoreEnemy}`;
      this.ui.endStats.innerHTML = `
        <div class="stat-box"><span>KILLS</span><strong>${this.player.kills}</strong></div>
        <div class="stat-box"><span>DEATHS</span><strong>${this.player.deaths}</strong></div>
        <div class="stat-box"><span>HEADSHOT</span><strong>${this.player.headshots}</strong></div>
      `;
      this.showScreen('gameover');
    }

    updateWeather(dt) {
      if (this.settings.weatherMode === 'dynamic' && this.mode === 'playing') {
        this.weatherTimer -= dt;
        if (this.weatherTimer <= 0) {
          // Rain is RARE (~22% chance when rolling)
          this.targetRain = this.targetRain > 0.5 ? 0 : (Math.random() < 0.28 ? 1 : 0);
          this.weatherTimer = this.targetRain > 0.5 ? 36 + Math.random() * 24 : 75 + Math.random() * 65;
        }
      } else if (this.settings.weatherMode === 'rain') {
        this.targetRain = 1;
      } else {
        this.targetRain = 0;
      }

      this.rainAmount += (this.targetRain - this.rainAmount) * Math.min(1, dt * 0.28);
      const r = this.rainAmount;

      // Blend sky, fog, sun & wet ground
      this.scene.background.lerpColors(this.clearSkyColor, this.rainSkyColor, r);
      this.scene.fog.color.copy(this.scene.background);
      this.scene.fog.density = 0.0115 + r * 0.0085;
      this.sunLight.intensity = 1.85 - r * 1.15;
      this.hemiLight.intensity = 0.92 - r * 0.22;
      this.map.sunMesh.visible = r < 0.55;
      this.map.cloudMat.opacity = 0.68 + r * 0.28;
      this.map.cloudMat.color.setRGB(1 - r * 0.38, 1 - r * 0.36, 1 - r * 0.32);

      // Wet concrete & puddle sheen during rain
      for (let i = 0; i < this.map.wetMaterials.length; i++) {
        const m = this.map.wetMaterials[i];
        m.roughness = (i === 0 ? 0.92 : 0.88) - r * 0.36;
      }
      for (let i = 0; i < this.map.puddleMeshes.length; i++) {
        const pm = this.map.puddleMeshes[i];
        pm.material.opacity = 0.68 + r * 0.25;
        pm.material.roughness = 0.14 - r * 0.1;
      }

      global.AshfallAudio.setRainIntensity(this.mode === 'playing' ? r : r * 0.25);
      this.ui.weatherBadge.textContent = r > 0.4 ? 'HUJAN' : 'CERAH';

      // Thunder occasionally during rain
      if (r > 0.65 && this.mode === 'playing') {
        this.thunderTimer -= dt;
        if (this.thunderTimer <= 0) {
          this.thunderTimer = 14 + Math.random() * 18;
          global.AshfallAudio.playThunder();
          this.hemiLight.intensity = 2.1; // brief lightning flash
        }
      }

      // Falling instanced rain streaks around player/camera
      this.rainMesh.visible = r > 0.04;
      if (this.rainMesh.visible) {
        this.rainMesh.material.opacity = 0.44 * r;
        const cx = this.camera.position.x;
        const cz = this.camera.position.z;
        const dummy = new THREE.Object3D();
        const activeCount = this.settings.graphics === 'low' ? 260 : this.rainCount;
        this.rainMesh.count = activeCount;
        for (let i = 0; i < activeCount; i++) {
          const d = this.rainDrops[i];
          d.y -= d.speed * dt;
          if (d.y < 0) {
            d.y = 20 + Math.random() * 6;
            d.x = cx + (Math.random() - 0.5) * 42;
            d.z = cz + (Math.random() - 0.5) * 42;
          }
          dummy.position.set(d.x, d.y, d.z);
          dummy.rotation.z = 0.08;
          dummy.updateMatrix();
          this.rainMesh.setMatrixAt(i, dummy.matrix);
        }
        this.rainMesh.instanceMatrix.needsUpdate = true;
      }

      // Drift clouds slowly
      for (let i = 0; i < this.map.clouds.length; i++) {
        this.map.clouds[i].mesh.rotation.z += dt * 0.008 * (1 + r * 1.4);
      }
    }

    updatePlayer(dt) {
      const p = this.player;
      if (!p.alive) {
        p.respawnTimer -= dt;
        this.ui.respawnSec.textContent = Math.max(1, Math.ceil(p.respawnTimer));
        // Dramatic slow camera drop & rise
        this.camera.position.set(p.x, 0.55 + Math.min(1.5, (3.5 - p.respawnTimer) * 0.3), p.z + 1.2);
        this.camera.lookAt(p.x, 0.2, p.z);
        if (p.respawnTimer <= 0) this.respawnPlayer();
        return;
      }

      p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      p.fireCooldown = Math.max(0, p.fireCooldown - dt);
      p.switchTimer = Math.max(0, p.switchTimer - dt);
      p.slashTimer = Math.max(0, p.slashTimer - dt);

      // Slow health regen out of combat
      if (p.healDelay > 0) p.healDelay -= dt;
      else if (p.hp < 100) p.hp = Math.min(100, p.hp + dt * 11);

      // Reload completion
      const slot = p.slots[p.activeSlot];
      const def = global.AshfallWeapons.DEFS[slot.weaponId];
      if (p.reloadTimer > 0) {
        p.reloadTimer -= dt;
        const pct = 1 - Math.max(0, p.reloadTimer / def.reloadTime);
        this.ui.reloadBarWrap.classList.remove('hidden');
        this.ui.reloadBarFill.style.width = (pct * 100) + '%';
        if (p.reloadTimer <= 0) {
          this.ui.reloadBarWrap.classList.add('hidden');
          const need = def.magSize - slot.mag;
          const load = Math.min(need, slot.reserve);
          slot.mag += load;
          slot.reserve -= load;
          this.updateHUD();
        }
      } else {
        this.ui.reloadBarWrap.classList.add('hidden');
      }

      // Combine touch joystick + keyboard input
      let ix = this.input.moveX;
      let iy = this.input.moveY;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) iy -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) iy += 1;
      const mLen = Math.hypot(ix, iy);
      if (mLen > 1) { ix /= mLen; iy /= mLen; }

      const isMoving = mLen > 0.1;
      p.isSprint = (this.input.sprintHeld || this.keys['ShiftLeft']) && iy < -0.25 && !p.isAds && !p.isCrouch;
      const speedBase = p.isCrouch ? 3.1 : (p.isSprint ? 7.4 : (p.isAds ? 3.3 : 5.1));
      const moveSpeed = speedBase * def.speedMult;

      // Movement along camera yaw
      const sinY = Math.sin(p.yaw);
      const cosY = Math.cos(p.yaw);
      const wx = (-sinY * -iy + cosY * ix) * moveSpeed;
      const wz = (-cosY * -iy - sinY * ix) * moveSpeed;

      const resolved = this.map.resolveCircleXZ(p.x + wx * dt, p.z + wz * dt, p.y, 0.44, p.isCrouch ? 1.2 : 1.8);
      p.x = resolved.x;
      p.z = resolved.z;

      // Gravity & jump
      p.vy -= 18.5 * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.isGrounded = true;
      }

      // Footsteps
      if (isMoving && p.isGrounded) {
        p.bobTime += dt * (p.isSprint ? 13.5 : (p.isCrouch ? 6.5 : 9.8));
        p.stepAccum += dt * (p.isSprint ? 1.45 : 1.0);
        if (p.stepAccum > 0.42) {
          p.stepAccum = 0;
          const wet = this.rainAmount > 0.4 || this.map.isNearPuddle(p.x, p.z);
          global.AshfallAudio.playFootstep(wet, p.isSprint);
        }
      }

      // Firing
      if (this.input.firePressed || (this.input.fireHeld && def.auto)) {
        this.firePlayerWeapon();
      }
      this.input.firePressed = false;

      // Smooth recoil recovery
      p.recoilPitch *= Math.pow(0.001, dt);
      p.recoilYaw *= Math.pow(0.001, dt);
      p.kickBack *= Math.pow(0.0002, dt);

      // Camera placement & FOV/Scope zoom
      const eyeTarget = p.isCrouch ? 1.12 : 1.66;
      const bobY = (isMoving && p.isGrounded) ? Math.sin(p.bobTime * 2) * (p.isSprint ? 0.05 : 0.025) : 0;
      this.camera.position.set(p.x, p.y + eyeTarget + bobY, p.z);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = p.yaw + p.recoilYaw;
      this.camera.rotation.x = Math.max(-1.35, Math.min(1.35, p.pitch + p.recoilPitch));
      this.camera.rotation.z = 0;

      const targetFov = p.isAds ? def.adsFov : (p.isSprint ? BASE_FOV + 6 : BASE_FOV);
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 13);
      this.camera.updateProjectionMatrix();

      // Sniper black ballistic scope overlay
      const showScope = p.isAds && def.scopeOverlay;
      this.ui.scopeOverlay.classList.toggle('hidden', !showScope);
      this.ui.crosshair.classList.toggle('hidden', showScope || def.id === 'knife' && p.isAds);
      this.vmAnchor.visible = !showScope && p.alive;

      // Viewmodel smooth positioning (hip, ADS, bob, reload, switch, knife slash)
      if (this.viewModel) {
        const tgt = p.isAds ? def.adsPos : def.hipPos;
        const bobX = (isMoving && p.isGrounded) ? Math.cos(p.bobTime) * (p.isAds ? 0.003 : 0.015) : 0;
        const bobVmY = (isMoving && p.isGrounded) ? Math.abs(Math.sin(p.bobTime)) * (p.isAds ? 0.003 : 0.014) : 0;
        const relDip = p.reloadTimer > 0 ? Math.sin((1 - p.reloadTimer / def.reloadTime) * Math.PI) * 0.16 : 0;
        const swDip = p.switchTimer > 0 ? (p.switchTimer / 0.28) * 0.22 : 0;
        const slashPush = p.slashTimer > 0 ? Math.sin((p.slashTimer / 0.24) * Math.PI) * 0.26 : 0;

        this.viewModel.position.set(
          tgt[0] + bobX - slashPush * 0.4,
          tgt[1] - bobVmY - relDip - swDip,
          tgt[2] + p.kickBack - slashPush
        );
        this.viewModel.rotation.set(
          p.kickBack * 0.85 - (p.reloadTimer > 0 ? 0.35 : 0) - (p.switchTimer > 0 ? 0.5 : 0),
          p.isSprint ? 0.28 : (slashPush * 0.8),
          p.reloadTimer > 0 ? 0.32 : (p.isSprint ? -0.18 : 0)
        );

        const vmData = this.viewModel.userData;
        if (this.muzzleFlashTimer > 0) {
          this.muzzleFlashTimer -= dt;
          vmData.flashMat.opacity = 0.95;
          vmData.flash.material.rotation = Math.random() * Math.PI * 2;
        } else {
          vmData.flashMat.opacity = 0;
        }
        if (this.muzzleLight.intensity > 0) {
          this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - dt * 55);
        }
        // Subtle moving bolt/pump/mag animation
        const gunData = vmData.gun.userData;
        if (gunData.pumpMesh && p.fireCooldown > 0.1 && def.id === 'pump') {
          gunData.pumpMesh.position.z = Math.sin(p.fireCooldown * 5.0) * 0.055;
        } else if (gunData.pumpMesh) {
          gunData.pumpMesh.position.z = 0;
        }
        if (gunData.magMesh && p.reloadTimer > 0) {
          gunData.magMesh.position.y = -Math.sin((1 - p.reloadTimer / def.reloadTime) * Math.PI) * 0.18;
        } else if (gunData.magMesh) {
          gunData.magMesh.position.y = 0;
        }
      }

      // Check nearby dropped weapon prompt
      let bestDrop = null;
      let bestDD = 2.6;
      for (let i = 0; i < this.droppedWeapons.length; i++) {
        const dw = this.droppedWeapons[i];
        const d = Math.hypot(dw.x - p.x, dw.z - p.z);
        if (d < bestDD) { bestDD = d; bestDrop = dw; }
      }
      this.nearPickup = bestDrop;
      if (bestDrop) {
        this.ui.pickupPrompt.classList.remove('hidden');
        this.ui.pickupLabel.textContent = global.AshfallWeapons.DEFS[bestDrop.weaponId].name;
      } else {
        this.ui.pickupPrompt.classList.add('hidden');
      }
    }

    updateFX(dt) {
      // Billowy smoke drift/expansion/fade
      for (let i = this.smokeParticles.length - 1; i >= 0; i--) {
        const s = this.smokeParticles[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          this.scene.remove(s.sprite);
          this.smokeParticles.splice(i, 1);
          continue;
        }
        const t = s.life / s.maxLife;
        s.sprite.position.x += s.vx * dt;
        s.sprite.position.y += s.vy * dt;
        s.sprite.position.z += s.vz * dt;
        s.vx *= 0.96; s.vz *= 0.96;
        const sc = s.startScale * (1 + t * 2.4);
        s.sprite.scale.set(sc, sc, 1);
        s.sprite.material.opacity = (1 - t) * (1 - t) * 0.55;
      }

      // Brass/shotgun shells physics
      for (let i = this.shells.length - 1; i >= 0; i--) {
        const sh = this.shells[i];
        sh.life += dt;
        if (sh.life > 3.5) {
          this.scene.remove(sh.mesh);
          this.shells.splice(i, 1);
          continue;
        }
        sh.vy -= 14 * dt;
        sh.mesh.position.x += sh.vx * dt;
        sh.mesh.position.y += sh.vy * dt;
        sh.mesh.position.z += sh.vz * dt;
        sh.mesh.rotation.x += dt * 16;
        sh.mesh.rotation.z += dt * 11;
        if (sh.mesh.position.y < 0.03) {
          sh.mesh.position.y = 0.03;
          sh.vy *= -0.35;
          sh.vx *= 0.55;
          sh.vz *= 0.55;
        }
      }

      // Bullet tracers fade
      for (let i = this.tracers.length - 1; i >= 0; i--) {
        const tr = this.tracers[i];
        tr.life -= dt;
        if (tr.life <= 0) {
          this.scene.remove(tr.line);
          tr.line.geometry.dispose();
          this.tracers.splice(i, 1);
        }
      }

      // Real-time articulated ragdoll physics simulation
      if (this.ragdolls) {
        this.ragdolls.step(dt);
      }

      // Dropped weapons real gravity/bounce/wall physics & expiry
      for (let i = this.droppedWeapons.length - 1; i >= 0; i--) {
        const dw = this.droppedWeapons[i];
        dw.life -= dt;
        if (!dw.resting) {
          dw.vy -= 18.0 * dt;
          dw.x += dw.vx * dt;
          dw.y += dw.vy * dt;
          dw.z += dw.vz * dt;
          const resW = this.map.resolveCircleXZ(dw.x, dw.z, dw.y, 0.25, 0.25);
          if (Math.abs(resW.x - dw.x) > 0.001) dw.vx *= -0.4;
          if (Math.abs(resW.z - dw.z) > 0.001) dw.vz *= -0.4;
          dw.x = resW.x;
          dw.z = resW.z;
          dw.mesh.rotation.x += dw.rx * dt;
          dw.mesh.rotation.y += dw.ry * dt;
          if (dw.y <= 0.09) {
            dw.y = 0.09;
            dw.vy *= -0.32;
            dw.vx *= 0.58;
            dw.vz *= 0.58;
            dw.rx *= 0.45;
            dw.ry *= 0.45;
            if (Math.abs(dw.vy) < 0.35 && Math.hypot(dw.vx, dw.vz) < 0.25) {
              dw.resting = true;
              dw.mesh.rotation.set(0, dw.mesh.rotation.y, Math.PI / 2);
            }
          }
          dw.mesh.position.set(dw.x, dw.y, dw.z);
        }
        if (dw.life <= 0) {
          this.removeDroppedWeapon(dw);
        }
      }

      // Killfeed expiry
      let kfDirty = false;
      for (let i = this.killfeed.length - 1; i >= 0; i--) {
        this.killfeed[i].life -= dt;
        if (this.killfeed[i].life <= 0) {
          this.killfeed.splice(i, 1);
          kfDirty = true;
        }
      }
      if (kfDirty) this.renderKillfeed();

      // Hit marker & damage vignette fade
      if (this.hitMarkerTimer > 0) {
        this.hitMarkerTimer -= dt;
        this.ui.hitMarker.classList.add('show');
        this.ui.hitMarker.classList.toggle('kill', this.hitMarkerKill);
      } else {
        this.ui.hitMarker.classList.remove('show');
      }
      this.hurtVignette = Math.max(0, this.hurtVignette - dt * 1.4);
      this.ui.damageVig.style.opacity = (this.hurtVignette * 0.85).toFixed(2);
    }

    updateNPCs(dt) {
      const allyList = this.npcs.filter((n) => n.team === 'ally').concat(this.player.alive ? [this.player] : []);
      const enemyList = this.npcs.filter((n) => n.team === 'enemy');

      for (let i = 0; i < this.npcs.length; i++) {
        const npc = this.npcs[i];
        if (!npc.alive && npc.respawnTimer <= 0) {
          const spPool = npc.team === 'ally' ? this.map.allySpawns : this.map.enemySpawns;
          const sp = spPool[Math.floor(Math.random() * spPool.length)];
          npc.x = sp.x; npc.z = sp.z; npc.hp = 100; npc.alive = true;
          const wd = global.AshfallWeapons.DEFS[npc.weaponId];
          npc.magAmmo = wd.magSize; npc.reserveAmmo = wd.reserve;
          npc.rig.revive(npc.weaponId);
          npc.aiState = 'ADVANCE';
          npc.stateTimer = 1.0;
        }
        global.AshfallNPC.updateNPC(npc, dt, {
          map: this.map,
          enemies: npc.team === 'ally' ? enemyList : allyList,
          allies: npc.team === 'ally' ? allyList : enemyList,
          droppedWeapons: this.droppedWeapons,
          onShoot: (shooter, target, wDef) => this.handleNPCShoot(shooter, target, wDef),
          onPickupWeapon: (n, dw) => {
            const wd = global.AshfallWeapons.DEFS[dw.weaponId];
            n.weaponId = dw.weaponId;
            n.magAmmo = dw.ammo;
            n.reserveAmmo = dw.reserve;
            n.rig.setWeapon(dw.weaponId);
            this.removeDroppedWeapon(dw);
          },
          sound: global.AshfallAudio
        });
      }
    }

    updateHUD() {
      const p = this.player;
      const slot = p.slots[p.activeSlot];
      const def = global.AshfallWeapons.DEFS[slot.weaponId];
      this.ui.hpFill.style.width = Math.max(0, Math.round(p.hp)) + '%';
      this.ui.hpFill.style.background = p.hp > 50 ? '#67b978' : (p.hp > 25 ? '#d6a84e' : '#c9443a');
      this.ui.hpText.textContent = Math.max(0, Math.round(p.hp));
      this.ui.ammoMag.textContent = def.id === 'knife' ? '∞' : slot.mag;
      this.ui.ammoRes.textContent = def.id === 'knife' ? 'MELEE' : '/ ' + slot.reserve;
      this.ui.weaponHudName.textContent = def.name;
      this.ui.slotInd.textContent = `${p.activeSlot + 1}/3`;
      this.ui.scoreAlly.textContent = this.scoreAlly;
      this.ui.scoreEnemy.textContent = this.scoreEnemy;
      const mm = Math.floor(Math.max(0, this.matchTimer) / 60);
      const ss = Math.floor(Math.max(0, this.matchTimer) % 60);
      this.ui.timerText.textContent = `${mm}:${ss < 10 ? '0' : ''}${ss}`;
    }

    drawMinimap() {
      const c = this.ui.minimap;
      if (!c) return;
      const ctx = c.getContext('2d');
      const w = c.width, h = c.height;
      const half = w * 0.5;
      const scale = w / 118;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(12,16,20,0.82)';
      ctx.beginPath();
      ctx.arc(half, half, half - 1, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(half, half, half - 2, 0, Math.PI * 2);
      ctx.clip();

      // Rotate minimap to player facing so UP = ahead!
      ctx.translate(half, half);
      ctx.rotate(this.player.yaw);

      // Draw building walls
      ctx.fillStyle = 'rgba(130,138,144,0.38)';
      for (let i = 0; i < this.map.colliders.length; i++) {
        const b = this.map.colliders[i];
        if (b.isLow) continue;
        const bx = (b.minX - this.player.x) * scale;
        const bz = (b.minZ - this.player.z) * scale;
        const bw = (b.maxX - b.minX) * scale;
        const bd = (b.maxZ - b.minZ) * scale;
        ctx.fillRect(bx, bz, bw, bd);
      }

      // Dropped weapons (amber dots)
      ctx.fillStyle = '#d6a84e';
      for (let i = 0; i < this.droppedWeapons.length; i++) {
        const dw = this.droppedWeapons[i];
        ctx.fillRect((dw.x - this.player.x) * scale - 1.5, (dw.z - this.player.z) * scale - 1.5, 3, 3);
      }

      // NPCs (allies always shown, enemies shown when spotted/firing nearby)
      for (let i = 0; i < this.npcs.length; i++) {
        const n = this.npcs[i];
        if (!n.alive) continue;
        if (n.team === 'enemy' && n.spottedTimer <= 0 && Math.hypot(n.x - this.player.x, n.z - this.player.z) > 22) continue;
        ctx.fillStyle = n.team === 'ally' ? '#5ab0ea' : '#e05044';
        ctx.beginPath();
        ctx.arc((n.x - this.player.x) * scale, (n.z - this.player.z) * scale, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Player center arrow
      ctx.fillStyle = '#f0f2f4';
      ctx.beginPath();
      ctx.moveTo(half, half - 5);
      ctx.lineTo(half - 4, half + 4);
      ctx.lineTo(half + 4, half + 4);
      ctx.closePath();
      ctx.fill();
    }

    loop(now) {
      requestAnimationFrame(this.loop);
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;

      // Smooth FPS counter + Adaptive Auto Performance Governor (targets 60–120fps)
      const instFps = 1 / rawDt;
      this.fpsSmoothed = this.fpsSmoothed * 0.92 + instFps * 0.08;
      this.perfTimer += rawDt;
      if (this.perfTimer > 0.6) {
        this.perfTimer = 0;
        this.ui.fpsBadge.textContent = Math.round(this.fpsSmoothed) + ' FPS';
        if (this.settings.graphics === 'auto' && this.mode === 'playing') {
          if (this.fpsSmoothed < 48 && this.dynScale > 0.68) {
            this.dynScale = Math.max(0.68, this.dynScale - 0.12);
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4 * this.dynScale));
          } else if (this.fpsSmoothed > 58 && this.dynScale < 1.0) {
            this.dynScale = Math.min(1.0, this.dynScale + 0.05);
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.45 * this.dynScale));
          }
        }
      }

      if (this.mode === 'lobby') {
        this.lobbyOrbitAngle += rawDt * 0.24;
        const r = 3.2;
        this.camera.position.set(
          Math.sin(this.lobbyOrbitAngle) * r + 0.55,
          1.45,
          4.5 + Math.cos(this.lobbyOrbitAngle) * r
        );
        this.camera.lookAt(0.35, 1.15, 4.5);
        this.lobbyRig.updateAnimation(rawDt, 0, false, false, false, 0);
        this.updateWeather(rawDt);
        this.renderer.render(this.scene, this.camera);
        return;
      }

      if (this.mode === 'playing') {
        this.matchTimer -= rawDt;
        if (this.matchTimer <= 0) this.checkMatchEnd();
        this.updateWeather(rawDt);
        this.updatePlayer(rawDt);
        this.updateNPCs(rawDt);
        this.updateFX(rawDt);
        this.updateHUD();
        this.drawMinimap();
      }

      this.renderer.render(this.scene, this.camera);
    }
  }

  global.AshfallGame = AshfallGame;
})(window);
