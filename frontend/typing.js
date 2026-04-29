/**
 * typing.js — Typing Speed / Word Rush (office jargon edition)
 * 60-second round, live WPM + accuracy, best WPM stored in localStorage
 */
(function () {
  'use strict';

  const WORDS = [
    'synergy','bandwidth','standup','retrospective','deliverable',
    'stakeholder','milestone','agile','scrum','sprint','backlog',
    'iteration','deployment','pipeline','onboarding','alignment',
    'leverage','scalable','proactive','paradigm','ecosystem','roadmap',
    'okr','kpi','pivot','disruptive','cadence','kanban','velocity',
    'blocker','facilitator','action-item','deep-dive','circle-back',
    'touch-base','low-hanging-fruit','bandwidth','boil-the-ocean',
    'move-the-needle','helicopter-view','ideation','empowerment',
  ];

  const DURATION = 60;

  let words = [], currentIdx = 0, typed = '', correct = 0, incorrect = 0;
  let timeLeft = DURATION, timer = null, running = false, finished = false;

  function $(id) { return document.getElementById(id); }

  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function init() {
    $('typing-input').addEventListener('input', onInput);
    $('typing-start').addEventListener('click', startGame);
    $('typing-input').setAttribute('disabled', 'true');
    renderResult('');
  }

  function startGame() {
    words      = [...shuffle(WORDS), ...shuffle(WORDS)]; // 80 words pool
    currentIdx = 0; typed = ''; correct = 0; incorrect = 0;
    timeLeft   = DURATION; running = true; finished = false;
    $('typing-input').value = '';
    $('typing-input').removeAttribute('disabled');
    $('typing-input').focus();
    $('typing-start').disabled = true;
    $('typing-result').textContent = '';
    renderWords();
    updateStats();
    timer = setInterval(() => {
      timeLeft--;
      $('typing-time').textContent = timeLeft;
      if (timeLeft <= 0) endGame();
    }, 1000);
  }

  function renderWords() {
    const box = $('typing-display');
    box.innerHTML = words.slice(0, 40).map((w, i) => {
      if (i < currentIdx) return `<span class="correct">${w}</span>`;
      if (i === currentIdx) return `<span class="current">${w}</span>`;
      return `<span>${w}</span>`;
    }).join(' ');
    // Scroll current word into view
    const cur = box.querySelector('.current');
    if (cur) cur.scrollIntoView({ block: 'nearest' });
  }

  function onInput(e) {
    if (!running) return;
    typed = e.target.value;
    if (typed.endsWith(' ')) {
      const attempt = typed.trim();
      if (attempt === words[currentIdx]) correct++;
      else incorrect++;
      currentIdx++;
      typed = '';
      $('typing-input').value = '';
      if (currentIdx >= words.length) endGame();
      else { renderWords(); updateStats(); }
    }
  }

  function wpm() {
    const elapsed = DURATION - timeLeft; // seconds elapsed
    if (elapsed < 1) return 0;           // avoid divide-by-zero / inflated WPM at game start
    return Math.round(correct / (elapsed / 60));
  }

  function accuracy() {
    const total = correct + incorrect;
    return total === 0 ? 100 : Math.round((correct / total) * 100);
  }

  function updateStats() {
    $('typing-wpm').textContent = running ? wpm() : 0;
    $('typing-acc').textContent = accuracy() + '%';
    $('typing-time').textContent = timeLeft;
  }

  function endGame() {
    running = false; finished = true;
    clearInterval(timer);
    $('typing-input').setAttribute('disabled', 'true');
    $('typing-start').disabled = false;
    const w = wpm();
    const hi = Math.max(w, parseInt(localStorage.getItem('mrb_typingHi') || '0'));
    localStorage.setItem('mrb_typingHi', hi);
    renderResult(`WPM: ${w} · Accuracy: ${accuracy()}% · Best WPM: ${hi}`);
    updateStats();
  }

  function renderResult(msg) {
    const el = $('typing-result');
    if (el) el.textContent = msg;
  }

  document.addEventListener('DOMContentLoaded', init);
})();
