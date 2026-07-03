/* =========================================================
   Build the Blocks to a Stronger Community
   Pure HTML5 Canvas + vanilla JS game engine.
   ========================================================= */

(() => {
  'use strict';

  // ----------------------------------------------------------------
  // Config
  // ----------------------------------------------------------------
  const GAME_DURATION = 30;       // seconds
  const MAX_BLOCKS = 5;           // max blocks on screen at once
  const SPAWN_MIN_MS = 500;
  const SPAWN_MAX_MS = 1000;
  const PLAYER_HEIGHT_RATIO = 0.30; // fraction of canvas height
  const PLAYER_ASPECT = 1414 / 2000; // player.png natural aspect ratio (w/h)
  const PLAYER_SPEED_RATIO = 0.85;   // canvas widths per second
  const BLOCK_MIN_WIDTH = 92;
  const BLOCK_MAX_TEXT_WIDTH_RATIO = 0.30; // fraction of canvas width
  const BLOCK_BASE_FONT = 17;
  const BLOCK_MIN_FONT = 10;
  const BLOCK_HEIGHT = 62;

  const POSITIVE_WORDS = [
    'Resilience', 'Reciprocity', 'Respect', 'Trust', 'Active citizenry',
    'Co-creation', 'Inclusivity', 'Integrity', 'Openness', 'Boldness',
    'Considerate', 'Social cohesion', 'Diversity', 'Empathy', 'Racial harmony',
    'Neighbourliness', 'United', 'Sense of belonging', 'Collective responsibility',
    'Community ownership', 'Community participation', 'Embrace diversity',
    'Multiculturalism'
  ];

  const NEGATIVE_WORDS = [
    'Bullying', 'Conflict', 'Hatred', 'Division', 'Discrimination',
    'Violence', 'Selfishness', 'Isolation', 'Racism', 'Rumours',
    'Judgement', 'Cruel', 'Myopic'
  ];

  const POSITIVE_COLORS = [
    { light: '#3FBF9E', dark: '#1E8E77' }, // teal
    { light: '#FF9E63', dark: '#E0651F' }, // orange
    { light: '#FCD26B', dark: '#E0A61F' }, // gold
    { light: '#8AA6E0', dark: '#5D7FC4' }, // blue
    { light: '#EBA9DE', dark: '#C767B4' }, // pink
    { light: '#9FDCF0', dark: '#5FB6D9' }, // sky
    { light: '#8FD98F', dark: '#4CAE4C' }  // green
  ];

  const NEGATIVE_COLORS = [
    { light: '#F27C6E', dark: '#C33B2C' }, // red
    { light: '#D97A9C', dark: '#A8365C' }, // maroon-pink
    { light: '#8C7E8F', dark: '#5A4E5C' }, // charcoal-plum
    { light: '#E0955A', dark: '#B05A1C' }, // rust
    { light: '#A98CD8', dark: '#6E4AA6' }  // deep purple
  ];

  // ----------------------------------------------------------------
  // DOM references
  // ----------------------------------------------------------------
  const startScreen = document.getElementById('start-screen');
  const gameScreen = document.getElementById('game-screen');
  const endScreen = document.getElementById('end-screen');

  const startBtn = document.getElementById('start-btn');
  const playAgainBtn = document.getElementById('play-again-btn');

  const leftBtn = document.getElementById('left-btn');
  const rightBtn = document.getElementById('right-btn');

  const timerValueEl = document.getElementById('timer-value');
  const scoreValueEl = document.getElementById('score-value');
  const finalScoreEl = document.getElementById('final-score');

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');

  // ----------------------------------------------------------------
  // Asset loading
  // ----------------------------------------------------------------
  const playerImg = new Image();
  playerImg.src = 'assets/player.png';

  // ----------------------------------------------------------------
  // Audio (synthesized, no external files)
  // ----------------------------------------------------------------
  let audioCtx = null;
  function ensureAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    } else if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playTone(freqStart, freqEnd, duration, type, gainPeak) {
    if (!audioCtx) return;
    const t0 = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), t0 + duration);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainPeak, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  function playPositiveSound() {
    playTone(700, 1150, 0.16, 'sine', 0.22);
    setTimeout(() => playTone(1000, 1400, 0.12, 'sine', 0.14), 40);
  }

  function playNegativeSound() {
    playTone(260, 110, 0.24, 'sawtooth', 0.18);
  }

  // ----------------------------------------------------------------
  // Utility
  // ----------------------------------------------------------------
  function rand(min, max) { return min + Math.random() * (max - min); }
  function choice(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  function roundRectPath(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  // ----------------------------------------------------------------
  // Game state
  // ----------------------------------------------------------------
  const state = {
    width: 0,
    height: 0,
    dpr: 1,
    running: false,
    score: 0,
    timeLeft: GAME_DURATION,
    lastDisplayedSecond: -1,
    spawnTimer: 0,
    shake: { time: 0, duration: 0, intensity: 0 },
    player: {
      x: 0, y: 0, w: 0, h: 0,
      vx: 0,
      dir: 1,
      moving: false,
      bouncePhase: 0
    },
    keys: { left: false, right: false },
    blocks: [],
    particles: [],
    floaters: [],
    lastTime: 0,
    rafId: null
  };

  // ----------------------------------------------------------------
  // Canvas sizing
  // ----------------------------------------------------------------
  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    state.width = rect.width;
    state.height = rect.height;
    state.dpr = dpr;
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // recompute player size, keep it grounded
    const p = state.player;
    p.h = clamp(state.height * PLAYER_HEIGHT_RATIO, 90, 260);
    p.w = p.h * PLAYER_ASPECT;
    p.y = state.height - p.h - state.height * 0.02;
    p.x = clamp(p.x, 0, Math.max(0, state.width - p.w));
    if (!state.running) {
      p.x = (state.width - p.w) / 2;
    }
  }

  let resizeRaf = null;
  window.addEventListener('resize', () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(resizeCanvas);
  });
  window.addEventListener('orientationchange', () => {
    setTimeout(resizeCanvas, 200);
  });

  // ----------------------------------------------------------------
  // Input
  // ----------------------------------------------------------------
  window.addEventListener('keydown', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') { state.keys.left = true; e.preventDefault(); }
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { state.keys.right = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') state.keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') state.keys.right = false;
  });

  function bindHoldButton(el, onDown, onUp) {
    const down = (e) => { e.preventDefault(); onDown(); };
    const up = (e) => { e.preventDefault(); onUp(); };
    el.addEventListener('touchstart', down, { passive: false });
    el.addEventListener('touchend', up, { passive: false });
    el.addEventListener('touchcancel', up, { passive: false });
    el.addEventListener('mousedown', down);
    el.addEventListener('mouseup', up);
    el.addEventListener('mouseleave', up);
  }

  bindHoldButton(leftBtn,
    () => { state.keys.left = true; },
    () => { state.keys.left = false; });
  bindHoldButton(rightBtn,
    () => { state.keys.right = true; },
    () => { state.keys.right = false; });

  // ----------------------------------------------------------------
  // Block spawning
  // ----------------------------------------------------------------
  function layoutBlockText(word) {
    const words = word.split(' ');
    let lines = words.length > 1
      ? [words.slice(0, Math.ceil(words.length / 2)).join(' '),
         words.slice(Math.ceil(words.length / 2)).join(' ')]
      : [word];

    let fontSize = BLOCK_BASE_FONT;
    const maxTextWidth = Math.max(120, state.width * BLOCK_MAX_TEXT_WIDTH_RATIO) - 28;

    ctx.font = `700 ${fontSize}px ${getComputedStyle(document.body).fontFamily}`;
    let widest = Math.max(...lines.map(l => ctx.measureText(l).width));

    while (widest > maxTextWidth && fontSize > BLOCK_MIN_FONT) {
      fontSize -= 1;
      ctx.font = `700 ${fontSize}px ${getComputedStyle(document.body).fontFamily}`;
      widest = Math.max(...lines.map(l => ctx.measureText(l).width));
    }

    const width = Math.max(BLOCK_MIN_WIDTH, widest + 28);
    const height = lines.length > 1 ? BLOCK_HEIGHT + fontSize * 0.9 : BLOCK_HEIGHT;

    return { lines, fontSize, width, height };
  }

  function spawnBlock() {
    const positive = Math.random() < 0.55;
    const word = positive ? choice(POSITIVE_WORDS) : choice(NEGATIVE_WORDS);
    const { lines, fontSize, width, height } = layoutBlockText(word);
    const colorSet = positive ? POSITIVE_COLORS : NEGATIVE_COLORS;

    const speed = state.height * rand(0.20, 0.24); // px/sec, constant range (no ramp-up)

    state.blocks.push({
      x: rand(0, Math.max(0, state.width - width)),
      y: -height,
      w: width,
      h: height,
      lines,
      fontSize,
      positive,
      color: choice(colorSet),
      speed,
      wobble: rand(-0.05, 0.05),
      wobbleDir: Math.random() < 0.5 ? -1 : 1,
      collected: false
    });
  }

  // ----------------------------------------------------------------
  // Particles & floating text
  // ----------------------------------------------------------------
  function spawnParticles(x, y, positive) {
    const count = positive ? 16 : 12;
    const palette = positive
      ? ['#3FBF9E', '#FCD26B', '#8AA6E0', '#EBA9DE', '#9FDCF0']
      : ['#E3473A', '#C33B2C', '#8C7E8F'];

    for (let i = 0; i < count; i++) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(60, positive ? 220 : 160);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (positive ? 60 : 20),
        life: 0,
        maxLife: rand(0.4, 0.8),
        size: rand(3, positive ? 7 : 6),
        color: choice(palette),
        gravity: positive ? 220 : 380
      });
    }
  }

  function spawnFloater(x, y, text, color) {
    state.floaters.push({
      x, y, text, color,
      life: 0,
      maxLife: 0.9
    });
  }

  function triggerShake(intensity, duration) {
    state.shake.intensity = intensity;
    state.shake.duration = duration;
    state.shake.time = 0;
  }

  // ----------------------------------------------------------------
  // Update
  // ----------------------------------------------------------------
  function updatePlayer(dt) {
    const p = state.player;
    const speed = state.width * PLAYER_SPEED_RATIO;
    let vx = 0;
    if (state.keys.left) vx -= speed;
    if (state.keys.right) vx += speed;

    p.moving = vx !== 0;
    if (vx < 0) p.dir = -1;
    else if (vx > 0) p.dir = 1;

    p.x += vx * dt;
    p.x = clamp(p.x, 0, Math.max(0, state.width - p.w));

    if (p.moving) {
      p.bouncePhase += dt * 11;
    } else {
      // settle bounce smoothly
      p.bouncePhase += dt * 11;
      if (Math.sin(p.bouncePhase) > 0 && Math.sin(p.bouncePhase + 0.2) < Math.sin(p.bouncePhase)) {
        p.bouncePhase = 0;
      }
    }
  }

  function getPlayerHitbox() {
    const p = state.player;
    const insetX = p.w * 0.18;
    const insetTop = p.h * 0.08;
    const insetBottom = p.h * 0.04;
    return {
      x: p.x + insetX,
      y: p.y + insetTop,
      w: p.w - insetX * 2,
      h: p.h - insetTop - insetBottom
    };
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x &&
           a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function updateBlocks(dt) {
    const hitbox = getPlayerHitbox();

    for (let i = state.blocks.length - 1; i >= 0; i--) {
      const b = state.blocks[i];
      b.y += b.speed * dt;
      b.wobble += b.wobbleDir * dt * 0.6;
      if (b.wobble > 0.06 || b.wobble < -0.06) b.wobbleDir *= -1;

      const blockRect = { x: b.x, y: b.y, w: b.w, h: b.h };

      if (!b.collected && rectsOverlap(blockRect, hitbox)) {
        b.collected = true;
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;

        if (b.positive) {
          state.score += 1;
          spawnParticles(cx, cy, true);
          spawnFloater(cx, cy, '+1', '#1E8E77');
          playPositiveSound();
        } else {
          state.score -= 1;
          spawnParticles(cx, cy, false);
          spawnFloater(cx, cy, '\u22121', '#E3473A');
          playNegativeSound();
          triggerShake(6, 0.22);
        }
        updateScoreDisplay();
        state.blocks.splice(i, 1);
        continue;
      }

      if (b.y > state.height + 10) {
        state.blocks.splice(i, 1);
      }
    }
  }

  function updateSpawning(dt) {
    state.spawnTimer -= dt * 1000;
    if (state.spawnTimer <= 0 && state.blocks.length < MAX_BLOCKS) {
      spawnBlock();
      state.spawnTimer = rand(SPAWN_MIN_MS, SPAWN_MAX_MS);
    }
  }

  function updateParticles(dt) {
    for (let i = state.particles.length - 1; i >= 0; i--) {
      const p = state.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { state.particles.splice(i, 1); continue; }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }

  function updateFloaters(dt) {
    for (let i = state.floaters.length - 1; i >= 0; i--) {
      const f = state.floaters[i];
      f.life += dt;
      if (f.life >= f.maxLife) { state.floaters.splice(i, 1); continue; }
      f.y -= dt * 45;
    }
  }

  function updateShake(dt) {
    if (state.shake.duration > 0) {
      state.shake.time += dt;
      if (state.shake.time >= state.shake.duration) {
        state.shake.duration = 0;
        state.shake.intensity = 0;
      }
    }
  }

  function updateTimer(dt) {
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endGame();
    }
    const sec = Math.ceil(state.timeLeft);
    if (sec !== state.lastDisplayedSecond) {
      state.lastDisplayedSecond = sec;
      timerValueEl.textContent = sec;
    }
  }

  function updateScoreDisplay() {
    scoreValueEl.textContent = state.score;
  }

  function update(dt) {
    updatePlayer(dt);
    updateSpawning(dt);
    updateBlocks(dt);
    updateParticles(dt);
    updateFloaters(dt);
    updateShake(dt);
    updateTimer(dt);
  }

  // ----------------------------------------------------------------
  // Render
  // ----------------------------------------------------------------
  function drawBlock(b) {
    ctx.save();
    ctx.translate(b.x + b.w / 2, b.y + b.h / 2);
    ctx.rotate(b.wobble);

    ctx.shadowColor = 'rgba(20, 20, 20, 0.28)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 7;

    const grad = ctx.createLinearGradient(-b.w / 2, -b.h / 2, b.w / 2, b.h / 2);
    grad.addColorStop(0, b.color.light);
    grad.addColorStop(1, b.color.dark);

    roundRectPath(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 12);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.shadowColor = 'transparent';

    // top bevel highlight
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-b.w / 2 + 10, -b.h / 2 + 5);
    ctx.lineTo(b.w / 2 - 10, -b.h / 2 + 5);
    ctx.stroke();

    // outline
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 1.5;
    roundRectPath(ctx, -b.w / 2, -b.h / 2, b.w, b.h, 12);
    ctx.stroke();

    // text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${b.fontSize}px ${getComputedStyle(document.body).fontFamily}`;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1;

    const lineHeight = b.fontSize + 3;
    const startY = -((b.lines.length - 1) * lineHeight) / 2;
    b.lines.forEach((line, i) => {
      ctx.fillText(line, 0, startY + i * lineHeight);
    });

    ctx.restore();
  }

  function drawPlayer() {
    if (!playerImg.complete || playerImg.naturalWidth === 0) return;
    const p = state.player;

    const bounceAmp = p.h * 0.035;
    const bounceOffset = p.moving ? Math.abs(Math.sin(p.bouncePhase)) * -bounceAmp : 0;
    const squash = p.moving ? 1 - Math.abs(Math.sin(p.bouncePhase)) * 0.02 : 1;

    ctx.save();
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h + bounceOffset;
    ctx.translate(cx, cy);
    ctx.scale(p.dir * squash, squash);
    ctx.drawImage(playerImg, -p.w / 2, -p.h, p.w, p.h);
    ctx.restore();
  }

  function drawParticles() {
    for (const p of state.particles) {
      const t = p.life / p.maxLife;
      ctx.globalAlpha = clamp(1 - t, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters() {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of state.floaters) {
      const t = f.life / f.maxLife;
      ctx.globalAlpha = clamp(1 - t, 0, 1);
      ctx.font = `800 22px ${getComputedStyle(document.body).fontFamily}`;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
  }

  function render() {
    ctx.clearRect(0, 0, state.width, state.height);

    ctx.save();
    if (state.shake.duration > 0) {
      const remaining = 1 - state.shake.time / state.shake.duration;
      const mag = state.shake.intensity * remaining;
      ctx.translate(rand(-mag, mag), rand(-mag, mag));
    }

    for (const b of state.blocks) drawBlock(b);
    drawPlayer();
    drawParticles();
    drawFloaters();

    ctx.restore();
  }

  // ----------------------------------------------------------------
  // Game loop
  // ----------------------------------------------------------------
  function loop(timestamp) {
    if (!state.running) return;
    if (!state.lastTime) state.lastTime = timestamp;
    let dt = (timestamp - state.lastTime) / 1000;
    dt = Math.min(dt, 0.05); // clamp to avoid huge jumps on tab-switch
    state.lastTime = timestamp;

    update(dt);
    render();

    state.rafId = requestAnimationFrame(loop);
  }

  // ----------------------------------------------------------------
  // Screen control
  // ----------------------------------------------------------------
  function showScreen(el) {
    [startScreen, gameScreen, endScreen].forEach(s => s.classList.add('hidden'));
    el.classList.remove('hidden');
  }

  function resetState() {
    state.score = 0;
    state.timeLeft = GAME_DURATION;
    state.lastDisplayedSecond = -1;
    state.spawnTimer = 0;
    state.blocks = [];
    state.particles = [];
    state.floaters = [];
    state.shake = { time: 0, duration: 0, intensity: 0 };
    state.keys = { left: false, right: false };
    state.lastTime = 0;
    state.player.dir = 1;
    state.player.bouncePhase = 0;

    updateScoreDisplay();
    timerValueEl.textContent = GAME_DURATION;
  }

  function startGame() {
    ensureAudio();
    showScreen(gameScreen);
    resizeCanvas();
    resetState();
    state.player.x = (state.width - state.player.w) / 2;

    state.running = true;
    if (state.rafId) cancelAnimationFrame(state.rafId);
    state.rafId = requestAnimationFrame(loop);
  }

  function endGame() {
    state.running = false;
    if (state.rafId) cancelAnimationFrame(state.rafId);
    finalScoreEl.textContent = Math.max(0, state.score);
    showScreen(endScreen);
  }

  startBtn.addEventListener('click', startGame);
  playAgainBtn.addEventListener('click', startGame);

  // ----------------------------------------------------------------
  // Init
  // ----------------------------------------------------------------
  function init() {
    resizeCanvas();
    showScreen(startScreen);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
