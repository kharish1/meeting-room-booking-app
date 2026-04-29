/**
 * whack.js — Whack-a-Mole (office edition)
 * 3×3 grid, 30-second round, office emoji targets
 */
(function () {
  'use strict';

  const TARGETS  = ['📧','⚠️','📋','🐛','📞','🗓️','🔔','📌','💬'];
  const DURATION = 30;      // seconds
  const SHOW_MS  = 850;     // how long each target is visible

  let score = 0, hiScore = 0, timeLeft = DURATION;
  let activeHole = -1, showTimer = null, countdown = null, running = false;

  function $(id) { return document.getElementById(id); }

  function init() {
    hiScore = parseInt(localStorage.getItem('mrb_whackHi') || '0');
    updateUI();
    $('whack-start').addEventListener('click', startGame);
    document.querySelectorAll('.mole-hole').forEach((hole, i) => {
      hole.addEventListener('click', () => whack(i));
    });
  }

  function startGame() {
    score   = 0; timeLeft = DURATION; running = true;
    $('whack-start').disabled = true;
    $('whack-result').textContent = '';
    updateUI();
    nextMole();
    countdown = setInterval(() => {
      timeLeft--;
      $('whack-time').textContent = timeLeft;
      if (timeLeft <= 0) endGame();
    }, 1000);
  }

  function nextMole() {
    if (!running) return;
    clearHole();
    // pick random hole
    let next;
    do { next = Math.floor(Math.random() * 9); } while (next === activeHole);
    activeHole = next;
    const hole = document.querySelectorAll('.mole-hole')[activeHole];
    if (!hole) return; // guard: DOM not ready or index out of range
    hole.textContent = TARGETS[activeHole];
    hole.classList.add('active');
    showTimer = setTimeout(() => {
      clearHole();
      if (running) nextMole();
    }, SHOW_MS);
  }

  function clearHole() {
    if (activeHole < 0) return;
    const hole = document.querySelectorAll('.mole-hole')[activeHole];
    hole.textContent = '';
    hole.classList.remove('active', 'whacked');
    activeHole = -1;
  }

  function whack(i) {
    if (!running || i !== activeHole) return;
    clearTimeout(showTimer);
    const hole = document.querySelectorAll('.mole-hole')[i];
    hole.classList.remove('active');
    hole.classList.add('whacked');
    hole.textContent = '💥';
    score++;
    if (score > hiScore) { hiScore = score; localStorage.setItem('mrb_whackHi', hiScore); }
    updateUI();
    setTimeout(() => {
      hole.textContent = '';
      hole.classList.remove('whacked');
      activeHole = -1;
      if (running) nextMole();
    }, 300);
  }

  function endGame() {
    running = false;
    clearInterval(countdown);
    clearTimeout(showTimer);
    clearHole();
    $('whack-start').disabled = false;
    $('whack-result').textContent = `Round over! You whacked ${score} — Best: ${hiScore}`;
  }

  function updateUI() {
    $('whack-score').textContent = score;
    $('whack-hi').textContent    = hiScore;
    $('whack-time').textContent  = timeLeft;
  }

  document.addEventListener('DOMContentLoaded', init);
})();
