(() => {
  "use strict";

  const GRID_SIZE = 8;
  const TILE_TYPES = [
    { id: "leaf", color: "#58d68d", accent: "#239b56", label: "Leaf" },
    { id: "acorn", color: "#d49b54", accent: "#8d5b24", label: "Acorn" },
    { id: "mushroom", color: "#ec7063", accent: "#fdf2e9", label: "Mushroom" },
    { id: "berry", color: "#a569bd", accent: "#d2b4de", label: "Berry" },
    { id: "pine", color: "#5dade2", accent: "#21618c", label: "Dewdrop" },
    { id: "sun", color: "#f7dc6f", accent: "#d4ac0d", label: "Sunpetal" }
  ];

  const SWAP_DURATION = 160;
  const FALL_DURATION = 220;
  const POP_DURATION = 200;

  class SoundEngine {
    constructor() {
      this.enabled = true;
      this.musicEnabled = true;
      this.ctx = null;
      this.musicTimer = null;
      this.noteIndex = 0;
    }

    startMusic() {
      if (!this.musicEnabled || this.musicTimer) return;
      const notes = [261.63, 293.66, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66];
      this.musicTimer = setInterval(() => {
        if (!this.musicEnabled) return;
        const ctx = this.ensureContext(true);
        if (!ctx) return;
        const freq = notes[this.noteIndex % notes.length];
        this.noteIndex += 1;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.025, now + 0.35);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.45);
      }, 1600);
    }

    stopMusic() {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    ensureContext(forMusic = false) {
      if (!forMusic && !this.enabled) return null;
      if (forMusic && !this.musicEnabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    playTone(freq, duration, type = "sine", volume = 0.08, delay = 0) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    swap() {
      this.playTone(360, 0.08, "triangle", 0.06);
    }

    invalid() {
      this.playTone(190, 0.12, "sawtooth", 0.04);
    }

    match(combo = 1) {
      const base = 440 + Math.min(combo, 5) * 65;
      this.playTone(base, 0.12, "sine", 0.08, 0);
      this.playTone(base * 1.25, 0.14, "sine", 0.07, 0.05);
    }

    levelUp() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        this.playTone(f, 0.18, "triangle", 0.08, i * 0.07);
      });
    }
  }

  class ForestPuzzleGame {
    constructor() {
      this.canvas = document.getElementById("game-canvas");
      this.ctx = this.canvas.getContext("2d");
      this.container = document.getElementById("canvas-container");

      this.levelEl = document.getElementById("level-value");
      this.linksEl = document.getElementById("links-value");
      this.resourcesEl = document.getElementById("resources-value");
      this.scoreEl = document.getElementById("score-value");
      this.movesEl = document.getElementById("moves-value");

      this.soundBtn = document.getElementById("sound-btn");
      this.musicBtn = document.getElementById("music-btn");
      this.restartBtn = document.getElementById("restart-btn");
      this.pauseBtn = document.getElementById("pause-btn");
      this.pauseOverlay = document.getElementById("pause-overlay");
      this.resumeBtn = document.getElementById("resume-btn");
      this.pauseRestartBtn = document.getElementById("pause-restart-btn");
      this.pauseMenuBtn = document.getElementById("pause-menu-btn");
      this.overlay = document.getElementById("overlay");
      this.overlayEmoji = document.getElementById("overlay-emoji");
      this.overlayTitle = document.getElementById("overlay-title");
      this.overlayMessage = document.getElementById("overlay-message");
      this.overlayAction = document.getElementById("overlay-action");
      this.tutorialOverlay = document.getElementById("tutorial-overlay");
      this.tutorialStartBtn = document.getElementById("tutorial-start");
      this.tutorialSkipBtn = document.getElementById("tutorial-skip");
      this.mainMenuOverlay = document.getElementById("main-menu-overlay");
      this.levelSelectOverlay = document.getElementById("level-select-overlay");
      this.settingsOverlay = document.getElementById("settings-overlay");
      this.menuBtn = document.getElementById("menu-btn");
      this.menuPlayBtn = document.getElementById("menu-play-btn");
      this.menuLevelsBtn = document.getElementById("menu-levels-btn");
      this.menuHowToBtn = document.getElementById("menu-howto-btn");
      this.menuSettingsBtn = document.getElementById("menu-settings-btn");
      this.levelsBackBtn = document.getElementById("levels-back-btn");
      this.settingsBackBtn = document.getElementById("settings-back-btn");
      this.settingsSoundToggle = document.getElementById("settings-sound-toggle");
      this.settingsMusicToggle = document.getElementById("settings-music-toggle");

      this.sound = new SoundEngine();

      this.boardSizePx = 480;
      this.padding = 14;
      this.cellSize = 56;

      this.grid = [];
      this.selected = null;
      this.dragStart = null;
      this.busy = false;

      this.level = 1;
      this.unlockedLevel = Number(localStorage.getItem("g0497_unlocked") || 1);
      this.levelStars = JSON.parse(localStorage.getItem("g0497_stars") || "{}");
      this.levelName = "1: Forest Beginning";
      this.unlimitedResources = true;
      this.score = 0;
      this.targetConnections = 3;
      this.pathResources = Infinity;
      this.moves = 20;
      this.combo = 0;

      this.particles = [];
      this.floatingTexts = [];
      this.fireflies = Array.from({ length: 18 }, () => this.createFirefly());
      this.forestProps = [];
      this.habitats = [
        { id: "deer", nx: 0.14, ny: 0.055 },
        { id: "bird", nx: 0.86, ny: 0.055 },
        { id: "rabbit", nx: 0.14, ny: 0.945 },
        { id: "fox", nx: 0.86, ny: 0.945 }
      ];
      this.habitatConnections = [];
      this.habitatDrag = null;
      this.busy = false;
      this.selected = null;
      this.dragStart = null;
      this.obstacles = [];
      this.switches = [];
      this.river = null;
      this.bridges = [];

      this.swapAnim = null;
      this.fallAnims = [];
      this.popAnims = [];

      this.bindEvents();
      this.resizeCanvas();
      this.generateForestProps();
      this.startNewGame();
      this.lastTime = performance.now();
      requestAnimationFrame((t) => this.loop(t));
    }

    createFirefly() {
      return {
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.025,
        vy: (Math.random() - 0.5) * 0.025,
        phase: Math.random() * Math.PI * 2,
        radius: 1.5 + Math.random() * 2.2
      };
    }

    bindEvents() {
      const resizeObserver = new ResizeObserver(() => this.resizeCanvas());
      resizeObserver.observe(this.container);
      window.addEventListener("resize", () => this.resizeCanvas());

      this.canvas.addEventListener("pointerdown", (e) => this.onPointerDown(e));
      window.addEventListener("pointermove", (e) => this.onPointerMove(e));
      window.addEventListener("pointerup", (e) => this.onPointerUp(e));

      this.soundBtn.addEventListener("click", () => {
        this.sound.enabled = !this.sound.enabled;
        this.soundBtn.textContent = this.sound.enabled ? "🔊" : "🔇";
        this.settingsSoundToggle.textContent = this.sound.enabled ? "ON" : "OFF";
      });

      const toggleMusic = () => {
        this.sound.musicEnabled = !this.sound.musicEnabled;
        this.musicBtn.textContent = this.sound.musicEnabled ? "🎵" : "🚫";
        this.settingsMusicToggle.textContent = this.sound.musicEnabled ? "ON" : "OFF";
        if (this.sound.musicEnabled) this.sound.startMusic();
        else this.sound.stopMusic();
      };
      this.musicBtn.addEventListener("click", toggleMusic);
      this.settingsMusicToggle.addEventListener("click", toggleMusic);

      this.restartBtn.addEventListener("click", () => this.startNewGame());
      this.pauseBtn.addEventListener("click", () => this.pauseOverlay.classList.remove("hidden"));
      this.resumeBtn.addEventListener("click", () => this.pauseOverlay.classList.add("hidden"));
      this.pauseRestartBtn.addEventListener("click", () => {
        this.pauseOverlay.classList.add("hidden");
        this.applyLevelConfig(this.level);
        this.initBoard();
        this.updateHUD();
      });
      this.pauseMenuBtn.addEventListener("click", () => {
        this.pauseOverlay.classList.add("hidden");
        this.mainMenuOverlay.classList.remove("hidden");
      });
      this.overlayAction.addEventListener("click", () => this.handleOverlayAction());
      this.tutorialStartBtn.addEventListener("click", () => this.closeTutorial());
      this.tutorialSkipBtn.addEventListener("click", () => this.closeTutorial());

      this.menuBtn.addEventListener("click", () => this.mainMenuOverlay.classList.remove("hidden"));
      this.menuPlayBtn.addEventListener("click", () => {
        this.mainMenuOverlay.classList.add("hidden");
        this.sound.startMusic();
        this.startNewGame();
      });
      this.menuLevelsBtn.addEventListener("click", () => {
        this.renderLevelSelect();
        this.mainMenuOverlay.classList.add("hidden");
        this.levelSelectOverlay.classList.remove("hidden");
      });
      this.menuHowToBtn.addEventListener("click", () => {
        this.mainMenuOverlay.classList.add("hidden");
        this.tutorialOverlay.classList.remove("hidden");
      });
      this.menuSettingsBtn.addEventListener("click", () => {
        this.mainMenuOverlay.classList.add("hidden");
        this.settingsOverlay.classList.remove("hidden");
      });
      this.levelsBackBtn.addEventListener("click", () => {
        this.levelSelectOverlay.classList.add("hidden");
        this.mainMenuOverlay.classList.remove("hidden");
      });
      this.settingsBackBtn.addEventListener("click", () => {
        this.settingsOverlay.classList.add("hidden");
        this.mainMenuOverlay.classList.remove("hidden");
      });
      this.settingsSoundToggle.addEventListener("click", () => {
        this.sound.enabled = !this.sound.enabled;
        this.soundBtn.textContent = this.sound.enabled ? "🔊" : "🔇";
        this.settingsSoundToggle.textContent = this.sound.enabled ? "ON" : "OFF";
      });
      document.querySelectorAll(".level-pick-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const lvl = Number(btn.dataset.level) || 1;
          if (lvl > this.unlockedLevel) return;
          this.levelSelectOverlay.classList.add("hidden");
          this.score = 0;
          this.applyLevelConfig(lvl);
          this.initBoard();
          this.updateHUD();
        });
      });
      this.renderLevelSelect();
    }

    renderLevelSelect() {
      const meta = {
        1: { icon: "🌿", name: "1. Forest Beginning" },
        2: { icon: "🧭", name: "2. Forest Explorer" },
        3: { icon: "🌊", name: "3. River Challenge" },
        4: { icon: "⚡", name: "4. Nature Switches" },
        5: { icon: "🏆", name: "5. Ultimate Forest" }
      };
      document.querySelectorAll(".level-pick-btn").forEach((btn) => {
        const lvl = Number(btn.dataset.level) || 1;
        const info = meta[lvl];
        const unlocked = lvl <= this.unlockedLevel;
        const stars = this.levelStars[lvl] || 0;
        const starStr = unlocked ? "⭐".repeat(stars) + "☆".repeat(3 - stars) : "🔒";
        btn.disabled = !unlocked;
        btn.innerHTML = `<span>${info.icon} ${info.name}</span><span>${starStr}</span>`;
      });
    }

    closeTutorial() {
      this.tutorialOverlay.classList.add("hidden");
    }

    resizeCanvas() {
      const rect = this.container.getBoundingClientRect();
      const size = Math.max(260, Math.floor(Math.min(rect.width, rect.height)));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      this.boardSizePx = size;
      this.padding = Math.max(38, Math.floor(size * 0.11));
      this.cellSize = (size - this.padding * 2) / GRID_SIZE;

      this.canvas.style.width = `${size}px`;
      this.canvas.style.height = `${size}px`;
      this.canvas.width = Math.floor(size * dpr);
      this.canvas.height = Math.floor(size * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    applyLevelConfig(level) {
      this.level = level;
      if (level === 1) {
        this.levelName = "1: Forest Beginning";
        this.unlimitedResources = true;
        this.pathResources = Infinity;
        this.targetConnections = 3;
        this.moves = 25;
        this.obstacles = [];
        this.river = null;
        this.bridges = [];
        this.habitats = [
          { id: "deer", nx: 0.16, ny: 0.055 },
          { id: "bird", nx: 0.84, ny: 0.055 },
          { id: "rabbit", nx: 0.5, ny: 0.945 }
        ];
      } else if (level === 2) {
        this.levelName = "2: Forest Explorer";
        this.unlimitedResources = false;
        this.pathResources = 2;
        this.targetConnections = 4;
        this.moves = 18;
        this.river = null;
        this.bridges = [];
        this.obstacles = [
          { kind: "rock", nx: 0.5, ny: 0.055 },
          { kind: "tree", nx: 0.5, ny: 0.945 }
        ];
        this.habitats = [
          { id: "deer", nx: 0.12, ny: 0.055 },
          { id: "bird", nx: 0.88, ny: 0.055 },
          { id: "rabbit", nx: 0.12, ny: 0.945 },
          { id: "fox", nx: 0.88, ny: 0.945 }
        ];
      } else if (level === 3) {
        this.levelName = "3: River Challenge";
        this.unlimitedResources = false;
        this.pathResources = 3;
        this.targetConnections = 5;
        this.moves = 20;
        this.obstacles = [];
        this.switches = [];
        this.river = { ny: 0.5 };
        this.bridges = [
          { nx: 0.28, ny: 0.5, createdAt: performance.now() },
          { nx: 0.72, ny: 0.5, createdAt: performance.now() }
        ];
        this.habitats = [
          { id: "deer", nx: 0.14, ny: 0.055 },
          { id: "bird", nx: 0.5, ny: 0.055 },
          { id: "owl", nx: 0.86, ny: 0.055 },
          { id: "rabbit", nx: 0.22, ny: 0.945 },
          { id: "fox", nx: 0.78, ny: 0.945 }
        ];
      } else if (level === 4) {
        this.levelName = "4: Nature Switches";
        this.unlimitedResources = false;
        this.pathResources = 3;
        this.targetConnections = 6;
        this.moves = 22;
        this.river = null;
        this.bridges = [];
        this.switches = [
          { id: "sw1", nx: 0.26, ny: 0.5, active: false },
          { id: "sw2", nx: 0.74, ny: 0.5, active: false }
        ];
        this.obstacles = [
          { kind: "rock", nx: 0.5, ny: 0.055, switchId: "sw1" },
          { kind: "tree", nx: 0.5, ny: 0.945, switchId: "sw2" }
        ];
        this.habitats = [
          { id: "deer", nx: 0.14, ny: 0.055 },
          { id: "bird", nx: 0.86, ny: 0.055 },
          { id: "owl", nx: 0.045, ny: 0.5 },
          { id: "bear", nx: 0.955, ny: 0.5 },
          { id: "rabbit", nx: 0.14, ny: 0.945 },
          { id: "fox", nx: 0.86, ny: 0.945 }
        ];
      } else {
        this.levelName = level === 5 ? "5: Ultimate Forest" : String(level);
        this.unlimitedResources = false;
        this.pathResources = 2;
        this.targetConnections = 7;
        this.moves = 20;
        this.river = { ny: 0.5 };
        this.bridges = [
          { nx: 0.28, ny: 0.5, createdAt: performance.now() },
          { nx: 0.72, ny: 0.5, createdAt: performance.now() }
        ];
        this.switches = [
          { id: "sw1", nx: 0.18, ny: 0.32, active: false },
          { id: "sw2", nx: 0.82, ny: 0.68, active: false }
        ];
        this.obstacles = [
          { kind: "rock", nx: 0.32, ny: 0.055, switchId: "sw1" },
          { kind: "tree", nx: 0.68, ny: 0.945, switchId: "sw2" }
        ];
        this.habitats = [
          { id: "deer", nx: 0.12, ny: 0.055 },
          { id: "bird", nx: 0.5, ny: 0.055 },
          { id: "owl", nx: 0.88, ny: 0.055 },
          { id: "bear", nx: 0.955, ny: 0.32 },
          { id: "rabbit", nx: 0.12, ny: 0.945 },
          { id: "turtle", nx: 0.5, ny: 0.945 },
          { id: "fox", nx: 0.88, ny: 0.945 }
        ];
      }
      this.habitatConnections = [];
      this.habitatDrag = null;
      this.busy = false;
      this.selected = null;
      this.dragStart = null;

      const tips = {
        2: "Plan around rocks & trees! Match tiles for Trail Wood.",
        3: "Cross at bridges, or click the river to build one!",
        4: "Click switches (ON/OFF) to open blocked forest routes!",
        5: "Ultimate Forest: Combine bridges, switches & Trail Wood!"
      };
      if (tips[level]) {
        this.floatingTexts.push({
          x: this.boardSizePx * 0.5,
          y: this.boardSizePx * 0.14,
          text: tips[level],
          start: performance.now(),
          duration: 3200
        });
      }
    }

    startNewGame() {
      this.score = 0;
      this.applyLevelConfig(1);
      this.overlay.classList.add("hidden");
      this.initBoard();
      this.updateHUD();
    }

    startNextLevel() {
      this.applyLevelConfig(this.level + 1);
      this.overlay.classList.add("hidden");
      this.initBoard();
      this.updateHUD();
    }

    initBoard() {
      this.grid = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          let type;
          do {
            type = Math.floor(Math.random() * TILE_TYPES.length);
          } while (
            (c >= 2 && this.grid[r][c - 1] === type && this.grid[r][c - 2] === type) ||
            (r >= 2 && this.grid[r - 1][c] === type && this.grid[r - 2][c] === type)
          );
          this.grid[r][c] = type;
        }
      }
      this.selected = null;
      this.busy = false;
    }

    updateHUD() {
      this.levelEl.textContent = this.levelName;
      this.linksEl.textContent = `${this.habitatConnections.length}/${this.targetConnections}`;
      this.resourcesEl.textContent = this.unlimitedResources ? "∞" : String(this.pathResources);
      this.scoreEl.textContent = String(this.score);
      this.movesEl.textContent = String(this.moves);
    }

    getCellFromPointer(e) {
      const rect = this.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left - this.padding;
      const y = e.clientY - rect.top - this.padding;
      const col = Math.floor(x / this.cellSize);
      const row = Math.floor(y / this.cellSize);
      if (row < 0 || row >= GRID_SIZE || col < 0 || col >= GRID_SIZE) return null;
      return { row, col };
    }

    getHabitatAtPointer(e) {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const hitRadius = Math.max(24, this.padding * 0.65);

      for (const h of this.habitats) {
        const hx = h.nx * this.boardSizePx;
        const hy = h.ny * this.boardSizePx;
        if (Math.hypot(px - hx, py - hy) <= hitRadius) {
          return { ...h, x: hx, y: hy };
        }
      }
      return null;
    }

    isAnyModalOpen() {
      return [
        this.overlay,
        this.pauseOverlay,
        this.mainMenuOverlay,
        this.levelSelectOverlay,
        this.settingsOverlay,
        this.tutorialOverlay
      ].some((el) => el && !el.classList.contains("hidden"));
    }

    onPointerDown(e) {
      if (this.busy || this.isAnyModalOpen()) return;

      const habitat = this.getHabitatAtPointer(e);
      if (habitat) {
        const rect = this.canvas.getBoundingClientRect();
        this.habitatDrag = {
          fromId: habitat.id,
          x: e.clientX - rect.left,
          y: e.clientY - rect.top
        };
        this.selected = null;
        this.dragStart = null;
        return;
      }

      // Interactive nature switches (Level 4+)
      if (this.switches.length > 0) {
        const rect = this.canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        for (const sw of this.switches) {
          const sx = sw.nx * this.boardSizePx;
          const sy = sw.ny * this.boardSizePx;
          if (Math.hypot(px - sx, py - sy) <= Math.max(20, this.padding * 0.45)) {
            sw.active = !sw.active;
            this.sound.swap();
            this.floatingTexts.push({
              x: sx,
              y: sy,
              text: sw.active ? "Route Opened!" : "Route Closed",
              start: performance.now(),
              duration: 800
            });
            return;
          }
        }
      }

      // Interactive bridge placement on the river
      if (this.river) {
        const rect = this.canvas.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const ry = this.river.ny * this.boardSizePx;
        const riverH = Math.max(24, this.boardSizePx * 0.06);
        if (Math.abs(py - ry) <= riverH) {
          const nx = px / this.boardSizePx;
          const tooClose = this.bridges.some((b) => Math.abs(b.nx - nx) < 0.12);
          if (!tooClose && (this.unlimitedResources || this.pathResources >= 1)) {
            if (!this.unlimitedResources) this.pathResources -= 1;
            this.bridges.push({ nx, ny: this.river.ny, createdAt: performance.now() });
            this.updateHUD();
            this.sound.swap();
            this.floatingTexts.push({
              x: px,
              y: py,
              text: "Bridge Built!",
              start: performance.now(),
              duration: 800
            });
            return;
          }
        }
      }

      const cell = this.getCellFromPointer(e);
      if (!cell) return;

      this.dragStart = { x: e.clientX, y: e.clientY, cell };

      if (!this.selected) {
        this.selected = cell;
        return;
      }

      if (this.selected.row === cell.row && this.selected.col === cell.col) {
        this.selected = null;
        return;
      }

      if (this.isAdjacent(this.selected, cell)) {
        const first = this.selected;
        this.selected = null;
        this.dragStart = null;
        this.attemptSwap(first, cell);
      } else {
        this.selected = cell;
      }
    }

    onPointerMove(e) {
      if (this.habitatDrag) {
        const rect = this.canvas.getBoundingClientRect();
        this.habitatDrag.x = e.clientX - rect.left;
        this.habitatDrag.y = e.clientY - rect.top;
        return;
      }

      if (!this.dragStart || this.busy) return;
      const dx = e.clientX - this.dragStart.x;
      const dy = e.clientY - this.dragStart.y;
      const threshold = this.cellSize * 0.38;
      if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

      const { row, col } = this.dragStart.cell;
      let target = null;
      if (Math.abs(dx) > Math.abs(dy)) {
        target = { row, col: col + (dx > 0 ? 1 : -1) };
      } else {
        target = { row: row + (dy > 0 ? 1 : -1), col };
      }

      this.dragStart = null;
      this.selected = null;
      if (target.row >= 0 && target.row < GRID_SIZE && target.col >= 0 && target.col < GRID_SIZE) {
        this.attemptSwap({ row, col }, target);
      }
    }

    onPointerUp(e) {
      this.dragStart = null;
      if (!this.habitatDrag) return;

      const fromId = this.habitatDrag.fromId;
      this.habitatDrag = null;

      const target = this.getHabitatAtPointer(e);
      if (!target || target.id === fromId) {
        this.sound.invalid();
        return;
      }

      const alreadyConnected = this.habitatConnections.some(
        (c) =>
          (c.from === fromId && c.to === target.id) ||
          (c.from === target.id && c.to === fromId)
      );
      if (alreadyConnected || (!this.unlimitedResources && this.pathResources < 1)) {
        this.sound.invalid();
        if (!this.unlimitedResources && this.pathResources < 1) {
          this.floatingTexts.push({
            x: target.x,
            y: target.y,
            text: "Need Trail Wood!",
            start: performance.now(),
            duration: 900
          });
        }
        return;
      }

      const fromHabitat = this.habitats.find((h) => h.id === fromId);
      if (fromHabitat) {
        const x1 = fromHabitat.nx * this.boardSizePx;
        const y1 = fromHabitat.ny * this.boardSizePx;
        if (this.lineHitsObstacle(x1, y1, target.x, target.y)) {
          this.sound.invalid();
          this.floatingTexts.push({
            x: target.x,
            y: target.y,
            text: "Blocked by Obstacle!",
            start: performance.now(),
            duration: 900
          });
          return;
        }
        if (this.lineCrossesRiverWithoutBridge(x1, y1, target.x, target.y)) {
          this.sound.invalid();
          this.floatingTexts.push({
            x: target.x,
            y: target.y,
            text: "Cross at a Bridge!",
            start: performance.now(),
            duration: 900
          });
          return;
        }
      }

      // Valid habitat connection: spend 1 Trail Wood (unless unlimited), animate path, highlight habitats
      if (!this.unlimitedResources) {
        this.pathResources -= 1;
      }
      this.habitatConnections.push({
        from: fromId,
        to: target.id,
        createdAt: performance.now()
      });
      this.score += 100;
      this.updateHUD();
      this.sound.match(2);

      this.floatingTexts.push({
        x: target.x,
        y: target.y,
        text: "+100 Habitat Linked!",
        start: performance.now(),
        duration: 900
      });
      this.checkEndState();
    }

    lineCrossesRiverWithoutBridge(x1, y1, x2, y2) {
      if (!this.river) return false;
      const ry = this.river.ny * this.boardSizePx;
      const crosses = (y1 < ry && y2 > ry) || (y1 > ry && y2 < ry);
      if (!crosses) return false;

      const t = (ry - y1) / (y2 - y1);
      const crossX = x1 + t * (x2 - x1);
      const bridgeHalfW = Math.max(28, this.boardSizePx * 0.08);
      return !this.bridges.some((b) => Math.abs(crossX - b.nx * this.boardSizePx) <= bridgeHalfW);
    }

    lineHitsObstacle(x1, y1, x2, y2) {
      const hitR = Math.max(18, this.padding * 0.45);
      for (const obs of this.obstacles) {
        if (obs.switchId) {
          const sw = this.switches.find((s) => s.id === obs.switchId);
          if (sw && sw.active) continue;
        }
        const ox = obs.nx * this.boardSizePx;
        const oy = obs.ny * this.boardSizePx;
        const dx = x2 - x1;
        const dy = y2 - y1;
        const lenSq = dx * dx + dy * dy;
        if (lenSq === 0) continue;
        const t = Math.max(0, Math.min(1, ((ox - x1) * dx + (oy - y1) * dy) / lenSq));
        const px = x1 + t * dx;
        const py = y1 + t * dy;
        if (Math.hypot(ox - px, oy - py) <= hitR) {
          return true;
        }
      }
      return false;
    }

    isAdjacent(a, b) {
      return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
    }

    swapCells(a, b) {
      const temp = this.grid[a.row][a.col];
      this.grid[a.row][a.col] = this.grid[b.row][b.col];
      this.grid[b.row][b.col] = temp;
    }

    attemptSwap(a, b) {
      this.busy = true;
      this.sound.swap();
      this.swapCells(a, b);

      this.swapAnim = {
        a,
        b,
        start: performance.now(),
        duration: SWAP_DURATION,
        onComplete: () => {
          const matches = this.findMatches();
          if (matches.length === 0) {
            this.sound.invalid();
            this.swapCells(a, b);
            this.swapAnim = {
              a: b,
              b: a,
              start: performance.now(),
              duration: SWAP_DURATION,
              onComplete: () => {
                this.busy = false;
              }
            };
          } else {
            this.moves -= 1;
            this.combo = 0;
            this.updateHUD();
            this.resolveMatches(matches);
          }
        }
      };
    }

    findMatches() {
      const matched = new Set();

      for (let r = 0; r < GRID_SIZE; r++) {
        let run = 1;
        for (let c = 1; c <= GRID_SIZE; c++) {
          if (c < GRID_SIZE && this.grid[r][c] !== null && this.grid[r][c] === this.grid[r][c - 1]) {
            run++;
          } else {
            if (run >= 3) {
              for (let k = c - run; k < c; k++) matched.add(`${r},${k}`);
            }
            run = 1;
          }
        }
      }

      for (let c = 0; c < GRID_SIZE; c++) {
        let run = 1;
        for (let r = 1; r <= GRID_SIZE; r++) {
          if (r < GRID_SIZE && this.grid[r][c] !== null && this.grid[r][c] === this.grid[r - 1][c]) {
            run++;
          } else {
            if (run >= 3) {
              for (let k = r - run; k < r; k++) matched.add(`${k},${c}`);
            }
            run = 1;
          }
        }
      }

      return Array.from(matched).map((key) => {
        const [r, c] = key.split(",").map(Number);
        return { row: r, col: c };
      });
    }

    resolveMatches(matches) {
      this.combo += 1;
      const gained = matches.length * 25 * this.combo;
      this.score += gained;
      this.pathResources += 1;
      this.updateHUD();
      this.sound.match(this.combo);

      const now = performance.now();
      this.popAnims = matches.map(({ row, col }) => {
        const type = this.grid[row][col];
        this.spawnParticles(row, col, TILE_TYPES[type].color);
        return { row, col, type, start: now, duration: POP_DURATION };
      });

      const center = matches[Math.floor(matches.length / 2)];
      this.floatingTexts.push({
        x: this.padding + (center.col + 0.5) * this.cellSize,
        y: this.padding + (center.row + 0.5) * this.cellSize,
        text: this.combo > 1 ? `+${gained} x${this.combo}!` : `+${gained}`,
        start: now,
        duration: 750
      });

      matches.forEach(({ row, col }) => {
        this.grid[row][col] = null;
      });

      setTimeout(() => {
        this.popAnims = [];
        this.applyGravity();
      }, POP_DURATION);
    }

    applyGravity() {
      const now = performance.now();
      this.fallAnims = [];

      for (let c = 0; c < GRID_SIZE; c++) {
        let writeRow = GRID_SIZE - 1;
        for (let r = GRID_SIZE - 1; r >= 0; r--) {
          if (this.grid[r][c] !== null) {
            if (writeRow !== r) {
              this.grid[writeRow][c] = this.grid[r][c];
              this.grid[r][c] = null;
              this.fallAnims.push({
                row: writeRow,
                col: c,
                fromRow: r,
                start: now,
                duration: FALL_DURATION
              });
            }
            writeRow--;
          }
        }

        let spawnOffset = 1;
        for (let r = writeRow; r >= 0; r--) {
          this.grid[r][c] = Math.floor(Math.random() * TILE_TYPES.length);
          this.fallAnims.push({
            row: r,
            col: c,
            fromRow: -spawnOffset,
            start: now,
            duration: FALL_DURATION
          });
          spawnOffset++;
        }
      }

      setTimeout(() => {
        this.fallAnims = [];
        const nextMatches = this.findMatches();
        if (nextMatches.length > 0) {
          this.resolveMatches(nextMatches);
        } else {
          this.busy = false;
          this.checkEndState();
        }
      }, FALL_DURATION + 20);
    }

    checkEndState() {
      const remainingLinks = this.targetConnections - this.habitatConnections.length;
      if (remainingLinks <= 0) {
        const earnedStars = this.moves >= 10 ? 3 : this.moves >= 5 ? 2 : 1;
        this.levelStars[this.level] = Math.max(this.levelStars[this.level] || 0, earnedStars);
        if (this.level < 5 && this.unlockedLevel < this.level + 1) {
          this.unlockedLevel = this.level + 1;
        }
        localStorage.setItem("g0497_unlocked", String(this.unlockedLevel));
        localStorage.setItem("g0497_stars", JSON.stringify(this.levelStars));
        this.renderLevelSelect();

        if (this.level === 5) {
          const efficiencyBonus = 500 + this.moves * 15;
          const spareWoodBonus = this.pathResources >= 1 ? 150 : 0;
          this.score += efficiencyBonus + spareWoodBonus;
          this.updateHUD();
          this.sound.levelUp();
          this.spawnCelebration();
          this.spawnCelebration();
          this.showOverlay(
            "🏆",
            "Ultimate Forest Master!",
            `You connected all ${this.targetConnections} habitats! Efficiency Bonus: +${efficiencyBonus + spareWoodBonus}. Final Score: ${this.score}.`,
            "Play Again",
            () => this.startNewGame()
          );
          return;
        }

        const completionBonus = 250 + this.moves * 10;
        const spareWoodBonus = !this.unlimitedResources && this.pathResources >= 1 ? 150 : 0;
        this.score += completionBonus + spareWoodBonus;
        this.updateHUD();
        this.sound.levelUp();
        this.spawnCelebration();
        const title = this.level === 1 ? "Forest Beginning Victory!" : `Level ${this.level} Complete!`;
        const nextBtn = `Continue to Level ${this.level + 1}`;
        const bonusText = spareWoodBonus > 0 ? ` +${spareWoodBonus} Spare Wood Bonus!` : "";
        this.showOverlay(
          "🌟",
          title,
          `All ${this.targetConnections} habitats connected! Bonus: +${completionBonus}.${bonusText} Final Score: ${this.score}.`,
          nextBtn,
          () => this.startNextLevel()
        );
      } else if (this.moves <= 0 && !this.unlimitedResources && this.pathResources < remainingLinks) {
        this.showOverlay(
          "🍂",
          "Out of Moves & Trail Wood",
          `Connected ${this.habitatConnections.length}/${this.targetConnections} habitats. Final Score: ${this.score}.`,
          "Play Again",
          () => this.startNewGame()
        );
      }
    }

    showOverlay(emoji, title, message, actionText, handler) {
      this.overlayEmoji.textContent = emoji;
      this.overlayTitle.textContent = title;
      this.overlayMessage.textContent = message;
      this.overlayAction.textContent = actionText;
      this.pendingOverlayHandler = handler;
      this.overlay.classList.remove("hidden");
    }

    handleOverlayAction() {
      if (this.pendingOverlayHandler) {
        this.pendingOverlayHandler();
      }
    }

    spawnCelebration() {
      const colors = ["#7be495", "#ffd859", "#ff7eb6", "#74d4ff", "#ffffff"];
      const size = this.boardSizePx;
      for (let i = 0; i < 48; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.5 + Math.random() * 3.8;
        this.particles.push({
          x: size * (0.2 + Math.random() * 0.6),
          y: size * (0.2 + Math.random() * 0.5),
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          life: 1.6,
          color: colors[i % colors.length],
          size: 4 + Math.random() * 4
        });
      }
    }

    spawnParticles(row, col, color) {
      const cx = this.padding + (col + 0.5) * this.cellSize;
      const cy = this.padding + (row + 0.5) * this.cellSize;
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
        const speed = 1.2 + Math.random() * 2.2;
        this.particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          color,
          size: 3 + Math.random() * 3
        });
      }
    }

    loop(now) {
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;

      this.update(now, dt);
      this.render(now);

      requestAnimationFrame((t) => this.loop(t));
    }

    update(now, dt) {
      if (this.swapAnim) {
        const elapsed = now - this.swapAnim.start;
        if (elapsed >= this.swapAnim.duration) {
          const cb = this.swapAnim.onComplete;
          this.swapAnim = null;
          if (cb) cb();
        }
      }

      this.particles = this.particles.filter((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.06;
        p.life -= dt * 2.4;
        return p.life > 0;
      });

      this.floatingTexts = this.floatingTexts.filter((ft) => now - ft.start < ft.duration);

      for (const f of this.fireflies) {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.phase += dt * 2.2;
        if (f.x < 0) f.x = 1;
        if (f.x > 1) f.x = 0;
        if (f.y < 0) f.y = 1;
        if (f.y > 1) f.y = 0;
      }
    }

    render(now) {
      const ctx = this.ctx;
      const size = this.boardSizePx;
      const pad = this.padding;
      const boardPx = size - pad * 2;

      // Level-unique top-down cartoon meadow grass base
      const palettes = {
        1: ["#74d652", "#4fb844", "#359436"],
        2: ["#62c956", "#3fa340", "#277a2e"],
        3: ["#58c78a", "#359c6c", "#1e6e4c"],
        4: ["#9ed14b", "#75a832", "#4f7a20"],
        5: ["#56b870", "#2f8054", "#184d38"]
      };
      const [c0, c1, c2] = palettes[this.level] || palettes[1];
      const grassGrad = ctx.createRadialGradient(
        size * 0.5,
        size * 0.45,
        size * 0.1,
        size * 0.5,
        size * 0.5,
        size * 0.72
      );
      grassGrad.addColorStop(0, c0);
      grassGrad.addColorStop(0.65, c1);
      grassGrad.addColorStop(1, c2);
      ctx.fillStyle = grassGrad;
      ctx.fillRect(0, 0, size, size);

      // Decorative grass tufts & clover patches
      this.drawGrassDetails(ctx, size);

      // Warm wooden & mossy clearing frame around the puzzle board
      ctx.fillStyle = "rgba(25, 58, 22, 0.32)";
      this.roundRect(ctx, pad - 10, pad - 6, boardPx + 20, boardPx + 20, 18);
      ctx.fill();

      ctx.fillStyle = "#8a5a32";
      ctx.strokeStyle = "#5c391c";
      ctx.lineWidth = 3;
      this.roundRect(ctx, pad - 8, pad - 8, boardPx + 16, boardPx + 16, 16);
      ctx.fill();
      ctx.stroke();

      // Inner sunlit moss clearing
      ctx.fillStyle = "#295c30";
      this.roundRect(ctx, pad - 2, pad - 2, boardPx + 4, boardPx + 4, 12);
      ctx.fill();

      // Mossy grid cells
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const x = pad + c * this.cellSize;
          const y = pad + r * this.cellSize;
          const isLight = (r + c) % 2 === 0;
          ctx.fillStyle = isLight ? "rgba(130, 219, 108, 0.18)" : "rgba(22, 61, 28, 0.28)";
          this.roundRect(ctx, x + 2, y + 2, this.cellSize - 4, this.cellSize - 4, 9);
          ctx.fill();
        }
      }

      // Selection highlight
      if (this.selected) {
        const x = this.padding + this.selected.col * this.cellSize;
        const y = this.padding + this.selected.row * this.cellSize;
        ctx.strokeStyle = "#7be495";
        ctx.lineWidth = 3;
        this.roundRect(ctx, x + 3, y + 3, this.cellSize - 6, this.cellSize - 6, 10);
        ctx.stroke();
      }

      // Draw tiles
      for (let r = 0; r < GRID_SIZE; r++) {
        for (let c = 0; c < GRID_SIZE; c++) {
          const type = this.grid[r][c];
          if (type === null) continue;

          let drawRow = r;
          let drawCol = c;

          if (this.swapAnim) {
            const t = Math.min(1, (now - this.swapAnim.start) / this.swapAnim.duration);
            const ease = 1 - Math.pow(1 - t, 3);
            const { a, b } = this.swapAnim;
            if (r === a.row && c === a.col) {
              drawRow = b.row + (a.row - b.row) * ease;
              drawCol = b.col + (a.col - b.col) * ease;
            } else if (r === b.row && c === b.col) {
              drawRow = a.row + (b.row - a.row) * ease;
              drawCol = a.col + (b.col - a.col) * ease;
            }
          }

          const fall = this.fallAnims.find((f) => f.row === r && f.col === c);
          if (fall) {
            const t = Math.min(1, (now - fall.start) / fall.duration);
            const ease = 1 - Math.pow(1 - t, 3);
            drawRow = fall.fromRow + (fall.row - fall.fromRow) * ease;
          }

          const cx = this.padding + (drawCol + 0.5) * this.cellSize;
          const cy = this.padding + (drawRow + 0.5) * this.cellSize;
          this.drawTile(ctx, type, cx, cy, this.cellSize * 0.36, 1);
        }
      }

      // Popping tiles
      for (const pop of this.popAnims) {
        const t = Math.min(1, (now - pop.start) / pop.duration);
        const cx = this.padding + (pop.col + 0.5) * this.cellSize;
        const cy = this.padding + (pop.row + 0.5) * this.cellSize;
        this.drawTile(ctx, pop.type, cx, cy, this.cellSize * 0.36 * (1 - t * 0.5), 1 - t);
      }

      // Particles
      for (const p of this.particles) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating score text
      for (const ft of this.floatingTexts) {
        const t = (now - ft.start) / ft.duration;
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.font = `700 ${Math.max(14, Math.floor(this.cellSize * 0.32))}px "Segoe UI", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = "#f7dc6f";
        ctx.fillText(ft.text, ft.x, ft.y - t * 28);
        ctx.restore();
      }

      // Top-down 2D cartoon forest perimeter (trees, bushes, rocks, flowers)
      this.drawForestPerimeter(ctx, size);

      // Distinct animal habitats in separate forest areas
      this.drawAnimalHabitats(ctx, size, now);

      // Ambient golden sun-motes / fireflies
      for (const f of this.fireflies) {
        const alpha = 0.35 + 0.45 * Math.sin(f.phase);
        ctx.fillStyle = `rgba(255, 244, 148, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(f.x * size, f.y * size, f.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    generateForestProps() {
      const props = [];
      const flowerColors = ["#ff7eb6", "#ffd859", "#74d4ff", "#ffffff", "#ff9f68"];
      const ringCount = 26;

      for (let i = 0; i < ringCount; i++) {
        const side = i % 4;
        const t = (Math.floor(i / 4) + 0.5) / Math.ceil(ringCount / 4);
        let nx = 0.5;
        let ny = 0.5;
        if (side === 0) {
          nx = 0.06 + t * 0.88;
          ny = 0.045;
        } else if (side === 1) {
          nx = 0.955;
          ny = 0.06 + t * 0.88;
        } else if (side === 2) {
          nx = 0.06 + t * 0.88;
          ny = 0.955;
        } else {
          nx = 0.045;
          ny = 0.06 + t * 0.88;
        }

        const kindRoll = i % 5;
        if (kindRoll === 0 || kindRoll === 3) {
          props.push({
            kind: "tree",
            nx,
            ny,
            scale: 0.85 + (i % 3) * 0.16,
            hueShift: i % 2
          });
        } else if (kindRoll === 1) {
          props.push({
            kind: "bush",
            nx,
            ny,
            scale: 0.8 + (i % 3) * 0.15,
            hasBerries: i % 2 === 0
          });
        } else if (kindRoll === 2) {
          props.push({
            kind: "rock",
            nx,
            ny,
            scale: 0.75 + (i % 3) * 0.18,
            angle: (i * 0.7) % Math.PI
          });
        } else {
          props.push({
            kind: "flower",
            nx,
            ny,
            color: flowerColors[i % flowerColors.length],
            scale: 0.9 + (i % 2) * 0.25
          });
        }
      }

      // Extra corner trees for a lush, framed clearing
      [
        [0.04, 0.04],
        [0.96, 0.04],
        [0.04, 0.96],
        [0.96, 0.96]
      ].forEach(([nx, ny], idx) => {
        props.push({ kind: "tree", nx, ny, scale: 1.15, hueShift: idx % 2 });
      });

      this.forestProps = props;
    }

    drawGrassDetails(ctx, size) {
      ctx.save();
      ctx.strokeStyle = "rgba(38, 118, 36, 0.45)";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      for (let i = 0; i < 24; i++) {
        const gx = ((i * 137) % 100) / 100 * size;
        const gy = ((i * 251) % 100) / 100 * size;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx - 3, gy - 6);
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + 3, gy - 5);
        ctx.stroke();
      }
      ctx.restore();
    }

    drawForestPerimeter(ctx, size) {
      const unit = Math.max(14, this.padding * 0.42);
      for (const prop of this.forestProps) {
        const x = prop.nx * size;
        const y = prop.ny * size;
        const r = unit * prop.scale;

        if (prop.kind === "rock") {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(prop.angle);
          ctx.fillStyle = "rgba(20, 48, 20, 0.28)";
          ctx.beginPath();
          ctx.ellipse(2, 4, r * 0.95, r * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#8d99a6";
          ctx.strokeStyle = "#525d69";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, r * 0.9, r * 0.68, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#b5c0cc";
          ctx.beginPath();
          ctx.ellipse(-r * 0.22, -r * 0.18, r * 0.36, r * 0.2, -0.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (prop.kind === "flower") {
          ctx.save();
          ctx.translate(x, y);
          ctx.fillStyle = prop.color;
          for (let p = 0; p < 5; p++) {
            const ang = (Math.PI * 2 * p) / 5;
            ctx.beginPath();
            ctx.arc(Math.cos(ang) * r * 0.36, Math.sin(ang) * r * 0.36, r * 0.26, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#ffcf40";
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (prop.kind === "bush") {
          ctx.save();
          ctx.translate(x, y);
          ctx.fillStyle = "rgba(18, 48, 18, 0.28)";
          ctx.beginPath();
          ctx.arc(2, 4, r * 0.95, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#2f8f3b";
          ctx.strokeStyle = "#1d5e26";
          ctx.lineWidth = 2;
          const puffs = [
            [-0.35, 0.1, 0.58],
            [0.35, 0.1, 0.56],
            [0, -0.25, 0.65]
          ];
          for (const [ox, oy, pr] of puffs) {
            ctx.beginPath();
            ctx.arc(ox * r, oy * r, pr * r, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
          ctx.fillStyle = "#69d158";
          ctx.beginPath();
          ctx.arc(-r * 0.12, -r * 0.28, r * 0.34, 0, Math.PI * 2);
          ctx.fill();

          if (prop.hasBerries) {
            ctx.fillStyle = "#ff6b8b";
            [
              [-0.25, 0.1],
              [0.2, -0.05],
              [0.05, 0.25]
            ].forEach(([bx, by]) => {
              ctx.beginPath();
              ctx.arc(bx * r, by * r, r * 0.12, 0, Math.PI * 2);
              ctx.fill();
            });
          }
          ctx.restore();
        } else if (prop.kind === "tree") {
          ctx.save();
          ctx.translate(x, y);
          // Soft top-down shadow
          ctx.fillStyle = "rgba(16, 46, 18, 0.32)";
          ctx.beginPath();
          ctx.arc(4, 6, r * 1.12, 0, Math.PI * 2);
          ctx.fill();

          // Outer canopy
          ctx.fillStyle = prop.hueShift ? "#2a8538" : "#227532";
          ctx.strokeStyle = "#164f21";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, r * 1.08, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          // Mid canopy
          ctx.fillStyle = prop.hueShift ? "#48b849" : "#3da843";
          ctx.beginPath();
          ctx.arc(-r * 0.1, -r * 0.1, r * 0.78, 0, Math.PI * 2);
          ctx.fill();

          // Sunlit crown highlight
          ctx.fillStyle = "#7be362";
          ctx.beginPath();
          ctx.arc(-r * 0.22, -r * 0.22, r * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    drawAnimalHabitats(ctx, size, now) {
      const unit = Math.max(12, this.padding * 0.36);
      const t = now / 1000;

      // Draw smoothly animated connected habitat paths
      for (const conn of this.habitatConnections) {
        const a = this.habitats.find((h) => h.id === conn.from);
        const b = this.habitats.find((h) => h.id === conn.to);
        if (!a || !b) continue;
        const progress = Math.min(1, (now - conn.createdAt) / 450);
        const ease = 1 - Math.pow(1 - progress, 3);
        const x1 = a.nx * size;
        const y1 = a.ny * size;
        const x2 = x1 + (b.nx * size - x1) * ease;
        const y2 = y1 + (b.ny * size - y1) * ease;

        ctx.save();
        // Woodland dirt/pebble trail base
        ctx.strokeStyle = "rgba(138, 90, 50, 0.55)";
        ctx.lineWidth = 14;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = "rgba(255, 224, 102, 0.35)";
        ctx.lineWidth = 10;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = "#ffd859";
        ctx.lineWidth = 4;
        ctx.setLineDash([10, 8]);
        ctx.lineDashOffset = -t * 28;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
      }

      // Draw live drag preview path (red if blocked by river/obstacle, green if valid)
      if (this.habitatDrag) {
        const from = this.habitats.find((h) => h.id === this.habitatDrag.fromId);
        if (from) {
          const x1 = from.nx * size;
          const y1 = from.ny * size;
          const x2 = this.habitatDrag.x;
          const y2 = this.habitatDrag.y;
          const blocked =
            this.lineHitsObstacle(x1, y1, x2, y2) ||
            this.lineCrossesRiverWithoutBridge(x1, y1, x2, y2);

          ctx.save();
          ctx.strokeStyle = blocked ? "rgba(236, 112, 99, 0.9)" : "rgba(140, 240, 108, 0.85)";
          ctx.lineWidth = 4;
          ctx.setLineDash([8, 8]);
          ctx.lineDashOffset = -t * 24;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Highlight connected or active habitats
      const connectedIds = new Set();
      for (const c of this.habitatConnections) {
        connectedIds.add(c.from);
        connectedIds.add(c.to);
      }
      if (this.habitatDrag) connectedIds.add(this.habitatDrag.fromId);

      for (const h of this.habitats) {
        if (!connectedIds.has(h.id)) continue;
        const pulse = 1 + Math.sin(t * 4) * 0.08;
        ctx.save();
        ctx.strokeStyle = "#ffd859";
        ctx.lineWidth = 3;
        ctx.fillStyle = "rgba(255, 216, 89, 0.16)";
        ctx.beginPath();
        ctx.arc(h.nx * size, h.ny * size, unit * 1.45 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Render flowing river & wooden bridges (Level 3+)
      if (this.river) {
        const ry = this.river.ny * size;
        const riverH = Math.max(22, size * 0.055);
        ctx.save();
        ctx.fillStyle = "#3498db";
        ctx.fillRect(0, ry - riverH / 2, size, riverH);
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
        ctx.lineWidth = 2;
        ctx.setLineDash([14, 14]);
        ctx.lineDashOffset = -t * 36;
        ctx.beginPath();
        ctx.moveTo(0, ry);
        ctx.lineTo(size, ry);
        ctx.stroke();
        ctx.restore();

        for (const b of this.bridges) {
          const bx = b.nx * size;
          const bw = Math.max(36, size * 0.09);
          const age = b.createdAt ? Math.min(1, (now - b.createdAt) / 300) : 1;
          const scale = 0.5 + 0.5 * (1 - Math.pow(1 - age, 3));
          ctx.save();
          ctx.translate(bx, ry);
          ctx.scale(scale, scale);
          ctx.fillStyle = "#a06635";
          ctx.strokeStyle = "#5c391c";
          ctx.lineWidth = 2;
          this.roundRect(ctx, -bw / 2, -riverH * 0.7, bw, riverH * 1.4, 6);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Render active habitats for the current level
      for (const h of this.habitats) {
        const hx = h.nx * size;
        const hy = h.ny * size;
        if (h.id === "deer") this.drawDeerHabitat(ctx, hx, hy, unit, t);
        else if (h.id === "bird") this.drawBirdHabitat(ctx, hx, hy, unit, t);
        else if (h.id === "rabbit") this.drawRabbitHabitat(ctx, hx, hy, unit, t);
        else if (h.id === "fox") this.drawFoxSquirrelHabitat(ctx, hx, hy, unit, t);
        else if (h.id === "owl") this.drawOwlHabitat(ctx, hx, hy, unit, t);
        else if (h.id === "bear") this.drawBearHabitat(ctx, hx, hy, unit, t);
        else if (h.id === "turtle") this.drawTurtleHabitat(ctx, hx, hy, unit, t);
      }

      // Render interactive nature switches with glowing effects & status
      for (const sw of this.switches) {
        const sx = sw.nx * size;
        const sy = sw.ny * size;
        ctx.save();
        ctx.translate(sx, sy);

        if (sw.active) {
          const glowPulse = 1 + Math.sin(t * 5) * 0.14;
          ctx.fillStyle = "rgba(123, 228, 149, 0.32)";
          ctx.beginPath();
          ctx.arc(0, 0, unit * 1.15 * glowPulse, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = sw.active ? "#7be495" : "#f39c12";
        ctx.strokeStyle = sw.active ? "#2ecc71" : "#1d4e27";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, unit * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(0, 0, unit * 0.28, 0, Math.PI * 2);
        ctx.fill();

        // Switch status label (ON / OFF)
        ctx.font = `700 ${Math.max(9, Math.floor(unit * 0.45))}px "Segoe UI", sans-serif`;
        ctx.textAlign = "center";
        ctx.fillStyle = sw.active ? "#aef5c0" : "#fde3a7";
        ctx.fillText(sw.active ? "ON" : "OFF", 0, unit * 1.25);

        ctx.restore();
      }

      // Render level obstacles (small rocks & trees; fade when switch is active)
      for (const obs of this.obstacles) {
        const sw = obs.switchId ? this.switches.find((s) => s.id === obs.switchId) : null;
        if (sw && sw.active) continue;
        const ox = obs.nx * size;
        const oy = obs.ny * size;
        ctx.save();
        ctx.translate(ox, oy);
        if (obs.kind === "rock") {
          ctx.fillStyle = "#7f8c8d";
          ctx.strokeStyle = "#4d5656";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, unit * 0.95, unit * 0.7, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.fillStyle = "#1e6b2d";
          ctx.strokeStyle = "#11421b";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, unit * 0.95, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#48b849";
          ctx.beginPath();
          ctx.arc(-unit * 0.15, -unit * 0.15, unit * 0.55, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    drawDeerHabitat(ctx, x, y, u, t) {
      ctx.save();
      ctx.translate(x, y);

      // Soft fern/moss glade base
      ctx.fillStyle = "rgba(154, 230, 110, 0.42)";
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 1.9, u * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();

      // Top-down cartoon deer
      const bob = Math.sin(t * 2.2) * 1.2;
      ctx.translate(-u * 0.35, bob * 0.4);
      ctx.fillStyle = "#c98549";
      ctx.strokeStyle = "#7a4920";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 0.58, u * 0.36, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // White spots
      ctx.fillStyle = "#fff5e1";
      ctx.beginPath();
      ctx.arc(-u * 0.15, -u * 0.08, u * 0.07, 0, Math.PI * 2);
      ctx.arc(u * 0.05, u * 0.1, u * 0.06, 0, Math.PI * 2);
      ctx.fill();

      // Deer head & antlers
      ctx.fillStyle = "#d99559";
      ctx.beginPath();
      ctx.arc(u * 0.52, -u * 0.1, u * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = "#5e3818";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(u * 0.5, -u * 0.28);
      ctx.lineTo(u * 0.45, -u * 0.52);
      ctx.moveTo(u * 0.58, -u * 0.26);
      ctx.lineTo(u * 0.72, -u * 0.48);
      ctx.stroke();

      ctx.restore();
    }

    drawBirdHabitat(ctx, x, y, u, t) {
      ctx.save();
      ctx.translate(x, y);

      // Twig nest
      ctx.fillStyle = "#9c6b3b";
      ctx.strokeStyle = "#5e3d1e";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 0.9, u * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#6e4723";
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 0.55, u * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      // Two colorful birds (bluebird & robin)
      const hop = Math.abs(Math.sin(t * 3.5)) * 2;
      [
        { ox: -u * 0.42, oy: -hop, body: "#5dade2", wing: "#2e86c1" },
        { ox: u * 0.48, oy: -u * 0.1, body: "#ec7063", wing: "#b03a2e" }
      ].forEach((b) => {
        ctx.save();
        ctx.translate(b.ox, b.oy);
        ctx.fillStyle = b.body;
        ctx.beginPath();
        ctx.ellipse(0, 0, u * 0.32, u * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = b.wing;
        ctx.beginPath();
        ctx.ellipse(-u * 0.05, 0, u * 0.18, u * 0.12, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f7dc6f";
        ctx.beginPath();
        ctx.moveTo(u * 0.3, -u * 0.05);
        ctx.lineTo(u * 0.44, 0);
        ctx.lineTo(u * 0.3, u * 0.05);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });

      ctx.restore();
    }

    drawRabbitHabitat(ctx, x, y, u, t) {
      ctx.save();
      ctx.translate(x, y);

      // Sandy warren mound & burrow hole
      ctx.fillStyle = "#c9a66b";
      ctx.strokeStyle = "#87693a";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 1.4, u * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#3b2a18";
      ctx.beginPath();
      ctx.ellipse(-u * 0.4, 0, u * 0.42, u * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Fluffy white rabbit
      const twitch = Math.sin(t * 4.2) * 1.5;
      ctx.translate(u * 0.42, -Math.abs(twitch) * 0.5);
      ctx.fillStyle = "#fdfefe";
      ctx.strokeStyle = "#aeb6bf";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 0.38, u * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Long ears
      ctx.beginPath();
      ctx.ellipse(-u * 0.12, -u * 0.32, u * 0.1, u * 0.26, -0.2, 0, Math.PI * 2);
      ctx.ellipse(u * 0.08, -u * 0.32, u * 0.1, u * 0.26, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();
    }

    drawFoxSquirrelHabitat(ctx, x, y, u, t) {
      ctx.save();
      ctx.translate(x, y);

      // Hollow log
      ctx.fillStyle = "#7d4e29";
      ctx.strokeStyle = "#4a2c13";
      ctx.lineWidth = 1.8;
      this.roundRect(ctx, -u * 1.1, -u * 0.45, u * 1.4, u * 0.72, 8);
      ctx.fill();
      ctx.stroke();

      // Fox curled nearby
      const sway = Math.sin(t * 2.5) * 0.08;
      ctx.save();
      ctx.translate(u * 0.55, 0);
      ctx.rotate(sway);
      ctx.fillStyle = "#e67e22";
      ctx.strokeStyle = "#a04000";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 0.44, u * 0.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bushy white-tipped tail
      ctx.fillStyle = "#e67e22";
      ctx.beginPath();
      ctx.ellipse(-u * 0.48, u * 0.12, u * 0.32, u * 0.16, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(-u * 0.68, u * 0.2, u * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Little squirrel on the log
      ctx.fillStyle = "#a0522d";
      ctx.beginPath();
      ctx.arc(-u * 0.45, -u * 0.12, u * 0.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawOwlHabitat(ctx, x, y, u, t) {
      ctx.save();
      ctx.translate(x, y);

      // Tree stump perch
      ctx.fillStyle = "#8d6e63";
      ctx.strokeStyle = "#4e342e";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, u * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Owl body
      const tilt = Math.sin(t * 2.8) * 0.1;
      ctx.rotate(tilt);
      ctx.fillStyle = "#a1887f";
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 0.36, u * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      // Big owl eyes
      ctx.fillStyle = "#fff9c4";
      ctx.beginPath();
      ctx.arc(-u * 0.13, -u * 0.1, u * 0.11, 0, Math.PI * 2);
      ctx.arc(u * 0.13, -u * 0.1, u * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#212121";
      ctx.beginPath();
      ctx.arc(-u * 0.13, -u * 0.1, u * 0.05, 0, Math.PI * 2);
      ctx.arc(u * 0.13, -u * 0.1, u * 0.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawBearHabitat(ctx, x, y, u, t) {
      ctx.save();
      ctx.translate(x, y);

      // Rocky cave den
      ctx.fillStyle = "#616a6b";
      ctx.strokeStyle = "#2c3e50";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, u * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Bear resting
      const breathe = 1 + Math.sin(t * 2) * 0.04;
      ctx.scale(breathe, breathe);
      ctx.fillStyle = "#6e472b";
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 0.48, u * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();

      // Bear ears
      ctx.beginPath();
      ctx.arc(-u * 0.25, -u * 0.28, u * 0.14, 0, Math.PI * 2);
      ctx.arc(u * 0.25, -u * 0.28, u * 0.14, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawTurtleHabitat(ctx, x, y, u, t) {
      ctx.save();
      ctx.translate(x, y);

      // Lilypad pond
      ctx.fillStyle = "#5dade2";
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 0.9, u * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();

      // Turtle shell
      const bob = Math.sin(t * 2.4) * 1.2;
      ctx.translate(0, bob * 0.4);
      ctx.fillStyle = "#27ae60";
      ctx.strokeStyle = "#145a32";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, u * 0.42, u * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Turtle head
      ctx.fillStyle = "#58d68d";
      ctx.beginPath();
      ctx.arc(u * 0.46, 0, u * 0.16, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    drawTile(ctx, typeIndex, cx, cy, r, alpha) {
      const tile = TILE_TYPES[typeIndex];
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);

      // Soft glow
      ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
      ctx.beginPath();
      ctx.arc(0, r * 0.14, r * 0.95, 0, Math.PI * 2);
      ctx.fill();

      switch (tile.id) {
        case "leaf": {
          ctx.fillStyle = tile.color;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.quadraticCurveTo(r, -r * 0.2, 0, r);
          ctx.quadraticCurveTo(-r, -r * 0.2, 0, -r);
          ctx.fill();
          ctx.strokeStyle = tile.accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.65);
          ctx.lineTo(0, r * 0.75);
          ctx.stroke();
          break;
        }
        case "acorn": {
          ctx.fillStyle = tile.color;
          ctx.beginPath();
          ctx.ellipse(0, r * 0.18, r * 0.62, r * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = tile.accent;
          ctx.beginPath();
          ctx.arc(0, -r * 0.18, r * 0.72, Math.PI, 0);
          ctx.fill();
          ctx.strokeStyle = tile.accent;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.85);
          ctx.lineTo(r * 0.15, -r * 1.05);
          ctx.stroke();
          break;
        }
        case "mushroom": {
          ctx.fillStyle = tile.accent;
          this.roundRect(ctx, -r * 0.28, -r * 0.05, r * 0.56, r * 0.85, 6);
          ctx.fill();
          ctx.fillStyle = tile.color;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.88, Math.PI, 0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = tile.accent;
          ctx.beginPath();
          ctx.arc(-r * 0.32, -r * 0.35, r * 0.15, 0, Math.PI * 2);
          ctx.arc(r * 0.28, -r * 0.42, r * 0.12, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "berry": {
          ctx.fillStyle = tile.color;
          const offsets = [
            [-0.28, 0.1],
            [0.28, 0.1],
            [0, -0.25],
            [0, 0.32]
          ];
          for (const [ox, oy] of offsets) {
            ctx.beginPath();
            ctx.arc(ox * r, oy * r, r * 0.42, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.fillStyle = "#58d68d";
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.72, r * 0.35, r * 0.16, -0.3, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "pine": {
          ctx.fillStyle = tile.color;
          ctx.beginPath();
          ctx.moveTo(0, -r);
          ctx.quadraticCurveTo(r * 0.9, r * 0.2, 0, r);
          ctx.quadraticCurveTo(-r * 0.9, r * 0.2, 0, -r);
          ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,0.45)";
          ctx.beginPath();
          ctx.arc(-r * 0.2, r * 0.15, r * 0.18, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case "sun": {
          ctx.fillStyle = tile.color;
          for (let i = 0; i < 6; i++) {
            ctx.save();
            ctx.rotate((Math.PI * 2 * i) / 6);
            ctx.beginPath();
            ctx.ellipse(0, -r * 0.48, r * 0.24, r * 0.42, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          ctx.fillStyle = tile.accent;
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
      }

      ctx.restore();
    }

    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    new ForestPuzzleGame();
  });
})();
