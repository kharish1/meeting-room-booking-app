/**
 * calculator.js — Scientific Calculator floating widget
 * Cognixia Meeting Room Booking App
 *
 * FAB (bottom-right) toggles a slide-up panel.
 * Keyboard supported: digits, operators, Enter=eval, Escape=clear.
 * Theme-aware via CSS custom properties.
 */

(function () {
  'use strict';

  // ── State ────────────────────────────────────────────────────
  let expression = '';
  let justEvaluated = false;

  // ── DOM refs (set after DOMContentLoaded) ───────────────────
  let exprEl, resultEl;

  // ── Math helpers ─────────────────────────────────────────────
  const RAD = Math.PI / 180;

  function safeEval(expr) {
    try {
      // Replace display tokens with JS equivalents
      const sanitized = expr
        .replace(/×/g, '*')
        .replace(/÷/g, '/')
        .replace(/π/g, String(Math.PI))
        .replace(/e(?![0-9+\-])/g, String(Math.E))
        .replace(/sin\(/g, `Math.sin(${RAD}*`)
        .replace(/cos\(/g, `Math.cos(${RAD}*`)
        .replace(/tan\(/g, `Math.tan(${RAD}*`)
        .replace(/√\(/g, 'Math.sqrt(')
        .replace(/log\(/g, 'Math.log10(')
        .replace(/ln\(/g, 'Math.log(')
        .replace(/\^/g, '**');
      // Only allow characters that appear after sanitization:
      // digits, arithmetic operators, parens, decimal, whitespace,
      // and letters from Math.sin/cos/tan/sqrt/log function names
      if (!/^[0-9+\-*/.() Mathsincogqrl\s]+$/.test(sanitized)) return 'Error';
      // eslint-disable-next-line no-new-func
      const result = Function('"use strict"; return (' + sanitized + ')')();
      if (!isFinite(result)) return 'Error';
      // Trim floating-point noise
      return parseFloat(result.toPrecision(12)).toString();
    } catch {
      return 'Error';
    }
  }

  // ── Display update ────────────────────────────────────────────
  function updateDisplay() {
    exprEl.textContent   = expression || '0';
    try {
      if (expression) {
        const preview = safeEval(expression);
        resultEl.textContent = preview === 'Error' ? '' : '= ' + preview;
      } else {
        resultEl.textContent = '';
      }
    } catch {
      resultEl.textContent = '';
    }
  }

  // ── Button actions ────────────────────────────────────────────
  function handleInput(val) {
    if (val === 'C') {
      expression = '';
      justEvaluated = false;

    } else if (val === '⌫') {
      expression = expression.slice(0, -1);
      justEvaluated = false;

    } else if (val === '=') {
      if (!expression) return;
      const result = safeEval(expression);
      expression = result === 'Error' ? '' : result;
      justEvaluated = true;

    } else if (val === '±') {
      if (expression.startsWith('-')) expression = expression.slice(1);
      else if (expression) expression = '-' + expression;

    } else if (val === '%') {
      const result = safeEval(expression);
      if (result !== 'Error') expression = String(parseFloat(result) / 100);

    } else if (['sin(', 'cos(', 'tan(', '√(', 'log(', 'ln('].includes(val)) {
      if (justEvaluated) { expression = val + expression + ')'; justEvaluated = false; }
      else expression += val;

    } else if (val === 'x²') {
      if (expression) expression = '(' + expression + ')^2';

    } else if (val === 'π') {
      if (justEvaluated) expression = 'π';
      else expression += 'π';
      justEvaluated = false;

    } else if (val === 'e') {
      if (justEvaluated) expression = 'e';
      else expression += 'e';
      justEvaluated = false;

    } else {
      // digit, operator, dot, parenthesis
      if (justEvaluated && /[0-9.]/.test(val)) expression = '';
      justEvaluated = false;
      expression += val;
    }
    updateDisplay();
  }

  // ── Keyboard handler ─────────────────────────────────────────
  function onKey(e) {
    const panel = document.getElementById('calc-panel');
    if (!panel || panel.getAttribute('aria-hidden') === 'true') return;
    const map = {
      Enter: '=', Backspace: '⌫', Escape: 'C',
      '+': '+', '-': '-', '*': '×', '/': '÷',
      '.': '.', '(': '(', ')': ')',
    };
    if (map[e.key]) { e.preventDefault(); handleInput(map[e.key]); }
    else if (/^[0-9]$/.test(e.key)) { e.preventDefault(); handleInput(e.key); }
  }

  // ── Build panel HTML ──────────────────────────────────────────
  const BUTTONS = [
    ['C', '±', '%', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '-'],
    ['1', '2', '3', '+'],
    ['0', '.', '⌫', '='],
    ['sin(', 'cos(', 'tan(', '√('],
    ['x²', 'log(', 'ln(', ')'],
    ['π', 'e', '(', ''],
  ];

  function buildPanel() {
    const panel = document.createElement('div');
    panel.id = 'calc-panel';
    panel.setAttribute('aria-hidden', 'true');
    panel.innerHTML = `
      <div class="calc-header">
        <span class="calc-title">🧮 Calculator</span>
        <button class="calc-close" id="calc-close" aria-label="Close">✕</button>
      </div>
      <div class="calc-display">
        <div class="calc-expr" id="calc-expr">0</div>
        <div class="calc-result" id="calc-result"></div>
      </div>
      <div class="calc-grid">
        ${BUTTONS.flat().map(btn => btn
          ? `<button class="calc-btn${btn === '=' ? ' calc-eq' : ''}${['C','±','%'].includes(btn) ? ' calc-fn' : ''}${['÷','×','-','+'].includes(btn) ? ' calc-op' : ''}${['sin(','cos(','tan(','√(','x²','log(','ln(',')',].includes(btn) ? ' calc-sci' : ''}${['π','e'].includes(btn) ? ' calc-sci' : ''}" data-val="${btn}">${btn}</button>`
          : '<span></span>'
        ).join('')}
      </div>`;
    return panel;
  }

  function buildFab() {
    const fab = document.createElement('button');
    fab.id = 'calc-fab';
    fab.title = 'Scientific Calculator';
    fab.setAttribute('aria-label', 'Open calculator');
    fab.textContent = '🧮';
    return fab;
  }

  // ── Toggle ────────────────────────────────────────────────────
  function togglePanel() {
    const panel = document.getElementById('calc-panel');
    const hidden = panel.getAttribute('aria-hidden') === 'true';
    panel.setAttribute('aria-hidden', String(!hidden));
    panel.classList.toggle('open', hidden);
  }

  // ── Init ──────────────────────────────────────────────────────
  document.addEventListener('DOMContentLoaded', () => {
    const fab   = buildFab();
    const panel = buildPanel();
    document.body.appendChild(fab);
    document.body.appendChild(panel);

    exprEl   = document.getElementById('calc-expr');
    resultEl = document.getElementById('calc-result');

    fab.addEventListener('click', togglePanel);
    document.getElementById('calc-close').addEventListener('click', togglePanel);

    panel.addEventListener('click', e => {
      const btn = e.target.closest('.calc-btn');
      if (btn) handleInput(btn.dataset.val);
    });

    document.addEventListener('keydown', onKey);
  });
})();
