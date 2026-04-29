/**
 * memory.js — Memory Card Match (office edition)
 * 4×4 grid, 8 pairs of office + room emoji, CSS 3D flip animation
 * Tracks flips, time, and best score in localStorage
 */
(function () {
  'use strict';

  const PAIRS = ['🗓️','📋','🖥️','☕','🏢','🔑','📡','🎯']; // 8 pairs → 16 cards

  let cards = [], flipped = [], matched = 0, flips = 0;
  let startTime = null, timerEl, running = false, lockBoard = false;

  function $(id) { return document.getElementById(id); }

  function shuffle(arr) {
    const a = [...arr, ...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function init() {
    $('mem-start').addEventListener('click', startGame);
    buildGrid();
  }

  function buildGrid() {
    const grid = $('memory-grid');
    grid.innerHTML = '';
    cards = shuffle(PAIRS);
    cards.forEach((emoji, i) => {
      const card = document.createElement('div');
      card.className = 'mem-card';
      card.dataset.idx   = i;
      card.dataset.emoji = emoji;
      card.innerHTML = `
        <div class="mem-card-inner">
          <div class="mem-card-front">?</div>
          <div class="mem-card-back">${emoji}</div>
        </div>`;
      card.addEventListener('click', () => flipCard(card));
      grid.appendChild(card);
    });
  }

  function startGame() {
    flipped = []; matched = 0; flips = 0; running = true; lockBoard = false;
    $('mem-start').disabled = true;
    $('mem-result').textContent = '';
    $('mem-flips').textContent  = 0;
    $('mem-time').textContent   = '0s';
    buildGrid();
    startTime = Date.now();
    timerEl = setInterval(() => {
      $('mem-time').textContent = Math.floor((Date.now() - startTime) / 1000) + 's';
    }, 500);
  }

  function flipCard(card) {
    if (!running || lockBoard) return;
    if (card.classList.contains('flipped') || card.classList.contains('matched')) return;

    card.classList.add('flipped');
    flipped.push(card);
    flips++;
    $('mem-flips').textContent = flips;

    if (flipped.length === 2) {
      lockBoard = true;
      const [a, b] = flipped;
      if (a.dataset.emoji === b.dataset.emoji) {
        a.classList.add('matched');
        b.classList.add('matched');
        flipped = [];
        lockBoard = false;
        matched++;
        if (matched === PAIRS.length) endGame();
      } else {
        setTimeout(() => {
          a.classList.remove('flipped');
          b.classList.remove('flipped');
          flipped = [];
          lockBoard = false;
        }, 900);
      }
    }
  }

  function endGame() {
    running = false;
    clearInterval(timerEl);
    $('mem-start').disabled = false;
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    const prev    = JSON.parse(localStorage.getItem('mrb_memBest') || 'null');
    const isBest  = !prev || flips < prev.flips || (flips === prev.flips && elapsed < prev.time);
    if (isBest) localStorage.setItem('mrb_memBest', JSON.stringify({ flips, time: elapsed }));
    // Use in-memory values instead of re-parsing localStorage to avoid null crash
    const best = isBest ? { flips, time: elapsed } : (prev || { flips, time: elapsed });
    $('mem-result').textContent =
      `🎉 Solved in ${flips} flips & ${elapsed}s!  Best: ${best.flips} flips / ${best.time}s`;
  }

  document.addEventListener('DOMContentLoaded', init);
})();
