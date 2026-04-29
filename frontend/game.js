/**
 * game.js — Snake game engine
 * Cognixia Meeting Room Booking App
 * Canvas: 600×400, cell size 20px → 30×20 grid
 * Controls: Arrow keys / WASD | Space = pause | R = restart
 */

(function () {
  'use strict';

  const CELL   = 20;
  const COLS   = 30;
  const ROWS   = 20;
  const TICK_BASE = 150;   // ms per frame (initial speed)
  const SCORE_PER_FOOD = 10;
  const SPEED_UP_EVERY  = 5; // foods eaten before speed increases

  // Colours pulled from CSS vars (read at runtime so theme-aware)
  function getColor(varName) {
    return getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  }

  let canvas, ctx;
  let snake, dir, nextDir, food, score, highScore, foods, paused, gameOver, tickMs, rafId, lastTick;

  function init() {
    canvas    = document.getElementById('snake-canvas');
    ctx       = canvas.getContext('2d');
    highScore = parseInt(localStorage.getItem('mrb_snakeHi') || '0');
    reset();
    bindKeys();
    requestAnimationFrame(loop);
  }

  function reset() {
    snake   = [{ x: 10, y: 10 }, { x: 9, y: 10 }, { x: 8, y: 10 }];
    dir     = { x: 1, y: 0 };
    nextDir = { x: 1, y: 0 };
    score   = 0;
    foods   = 0;
    tickMs  = TICK_BASE;
    paused  = false;
    gameOver = false;
    spawnFood();
    updateUI();
    if (rafId) cancelAnimationFrame(rafId);
    lastTick = performance.now();
    rafId = requestAnimationFrame(loop);
  }

  function spawnFood() {
    const occupied = new Set(snake.map(s => `${s.x},${s.y}`));
    let fx, fy;
    do {
      fx = Math.floor(Math.random() * COLS);
      fy = Math.floor(Math.random() * ROWS);
    } while (occupied.has(`${fx},${fy}`));
    food = { x: fx, y: fy };
  }

  function updateUI() {
    const el = document.getElementById('snake-score');
    const hi = document.getElementById('snake-hi');
    if (el) el.textContent = score;
    if (hi) hi.textContent = highScore;
  }

  // ── Game loop ────────────────────────────────────────────────
  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (gameOver || paused) { draw(); return; }
    if (ts - lastTick < tickMs) return;
    lastTick = ts;
    update();
    draw();
  }

  function update() {
    dir = { ...nextDir };
    const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };

    // Wall collision
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) { end(); return; }
    // Self collision
    if (snake.some(s => s.x === head.x && s.y === head.y)) { end(); return; }

    snake.unshift(head);

    if (head.x === food.x && head.y === food.y) {
      score += SCORE_PER_FOOD;
      foods++;
      if (score > highScore) { highScore = score; localStorage.setItem('mrb_snakeHi', highScore); }
      if (foods % SPEED_UP_EVERY === 0) tickMs = Math.max(60, tickMs - 10);
      spawnFood();
      updateUI();
    } else {
      snake.pop();
    }
  }

  function end() {
    gameOver = true;
    draw();
  }

  // ── Draw ─────────────────────────────────────────────────────
  function draw() {
    const bg      = getColor('--bg')      || '#F0F7F7';
    const surface = getColor('--surface') || '#FFFFFF';
    const accent  = getColor('--accent')  || '#2AACAC';
    const border  = getColor('--border')  || '#C8DEDE';
    const danger  = '#E74C3C';
    const text    = getColor('--text')    || '#1C2B2B';

    // Background
    ctx.fillStyle = surface;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid
    ctx.strokeStyle = border;
    ctx.lineWidth   = 0.3;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath(); ctx.moveTo(x * CELL, 0); ctx.lineTo(x * CELL, canvas.height); ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath(); ctx.moveTo(0, y * CELL); ctx.lineTo(canvas.width, y * CELL); ctx.stroke();
    }

    // Food
    ctx.fillStyle = danger;
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL / 2 - 2, 0, Math.PI * 2);
    ctx.fill();

    // Snake
    snake.forEach((seg, i) => {
      ctx.fillStyle = i === 0 ? accent : (i % 2 === 0 ? '#1E8080' : '#2AACAC');
      const r = i === 0 ? 6 : 4;
      const x = seg.x * CELL + 1;
      const y = seg.y * CELL + 1;
      const w = CELL - 2;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, w, w, r);
      } else {
        ctx.rect(x, y, w, w); // fallback for browsers without roundRect
      }
      ctx.fill();
    });

    // Overlays
    if (paused && !gameOver) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 28px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⏸ PAUSED', canvas.width / 2, canvas.height / 2);
      ctx.font = '14px Inter, sans-serif';
      ctx.fillText('Press Space to resume', canvas.width / 2, canvas.height / 2 + 32);
    }

    if (gameOver) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 32px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GAME OVER', canvas.width / 2, canvas.height / 2 - 20);
      ctx.font = '18px Inter, sans-serif';
      ctx.fillText('Score: ' + score + '   Best: ' + highScore, canvas.width / 2, canvas.height / 2 + 16);
      ctx.font = '13px Inter, sans-serif';
      ctx.fillStyle = accent;
      ctx.fillText('Press R to restart', canvas.width / 2, canvas.height / 2 + 48);
    }
  }

  // ── Controls ─────────────────────────────────────────────────
  const DIR_MAP = {
    ArrowUp:    { x: 0, y: -1 }, w: { x: 0, y: -1 },
    ArrowDown:  { x: 0, y:  1 }, s: { x: 0, y:  1 },
    ArrowLeft:  { x: -1, y: 0 }, a: { x: -1, y: 0 },
    ArrowRight: { x:  1, y: 0 }, d: { x:  1, y: 0 },
  };

  function bindKeys() {
    document.addEventListener('keydown', e => {
      if (e.key === 'r' || e.key === 'R') { if (gameOver) reset(); return; }
      if (e.key === ' ') {
        e.preventDefault();
        if (!gameOver) paused = !paused;
        return;
      }
      const d = DIR_MAP[e.key] || DIR_MAP[e.key.toLowerCase()];
      if (!d) return;
      // Prevent reversing
      if (d.x !== -dir.x || d.y !== -dir.y) nextDir = d;
      e.preventDefault();
    });
  }

  // ── Boot ─────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', init);
})();
