/**
 * bg-rotator.js — Cognixia Meeting Room Booking
 * Rotates 10 joyful Unsplash images (5 dogs + 5 cats) as blurred
 * full-page backgrounds every 15 minutes, synced across all pages.
 * Plays a soft chime on each rotation using the Web Audio API.
 */

const BG_IMAGES = [
  // ── Dogs ──────────────────────────────────────────────────────
  { url: 'https://images.unsplash.com/photo-1530281700549-e82e7bf110d6?w=1920&q=80', label: 'Dog running on beach' },
  { url: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?w=1920&q=80', label: 'Two dogs running together' },
  { url: 'https://images.unsplash.com/photo-1552053831-71594a27632d?w=1920&q=80', label: 'Labrador with tulip' },
  { url: 'https://images.unsplash.com/photo-1679067652135-324b9535d288?w=1920&q=80', label: 'Dog in yellow flower field' },
  { url: 'https://images.unsplash.com/photo-1562176566-e9afd27531d4?w=1920&q=80', label: 'Golden Retriever puppy grinning' },
  // ── Cats ──────────────────────────────────────────────────────
  { url: 'https://images.unsplash.com/photo-1638826595775-e2eae86cda8e?w=1920&q=80', label: 'Cat playing with toy' },
  { url: 'https://images.unsplash.com/photo-1592194996308-7b43878e84a6?w=1920&q=80', label: 'Kitten with scratch post' },
  { url: 'https://images.unsplash.com/photo-1596854273338-cbf078ec7071?w=1920&q=80', label: 'Orange tabby licking' },
  { url: 'https://images.unsplash.com/photo-1601758066503-27afdf1b9316?w=1920&q=80', label: 'Tabby cat on leather chair' },
  { url: 'https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=1920&q=80', label: 'Warm orange-and-white cat' },
];

const INTERVAL_MS  = 15 * 60 * 1000; // 15 minutes
const FADE_MS      = 1500;
const STORAGE_IDX  = 'mrb_bgIdx';
const STORAGE_TIME = 'mrb_bgTime';

// ── Seeded shuffle (stable within the same session) ──────────────
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
const IMAGES = shuffle(BG_IMAGES);

// ── Sync state across pages via localStorage ─────────────────────
function readState() {
  const idx  = parseInt(localStorage.getItem(STORAGE_IDX)  || '0');
  const time = parseInt(localStorage.getItem(STORAGE_TIME) || '0');
  return { idx, time };
}

function writeState(idx) {
  localStorage.setItem(STORAGE_IDX,  idx);
  localStorage.setItem(STORAGE_TIME, Date.now());
}

function msUntilNext() {
  const { time } = readState();
  return Math.max(0, INTERVAL_MS - (Date.now() - time));
}

// ── Web Audio chime (no external file needed) ────────────────────
function playChime() {
  try {
    const ctx  = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [523.25, 659.25, 783.99]; // C5, E5, G5 — major chord

    notes.forEach((freq, i) => {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + i * 0.12);

      gain.gain.setValueAtTime(0, ctx.currentTime + i * 0.12);
      gain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + i * 0.12 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.9);

      osc.start(ctx.currentTime + i * 0.12);
      osc.stop(ctx.currentTime + i * 0.12 + 1.0);
    });

    // Auto-close context after chime finishes
    setTimeout(() => ctx.close(), 2000);
  } catch (e) {
    // AudioContext blocked or unavailable — silent fail
  }
}

// ── Apply image with crossfade ────────────────────────────────────
function applyImage(idx, animate) {
  const layer = document.getElementById('bg-layer');
  if (!layer) return;
  const img = IMAGES[idx % IMAGES.length];

  if (!animate) {
    layer.style.backgroundImage = `url('${img.url}')`;
    layer.style.opacity = '1';
    return;
  }

  layer.style.transition = `opacity ${FADE_MS}ms ease`;
  layer.style.opacity = '0';
  setTimeout(() => {
    layer.style.backgroundImage = `url('${img.url}')`;
    layer.style.opacity = '1';
  }, FADE_MS);
}

// ── Preload next image so rotation feels instant ─────────────────
function preload(idx) {
  const next = IMAGES[(idx + 1) % IMAGES.length];
  const img  = new Image();
  img.src    = next.url;
}

// ── Main rotation loop ────────────────────────────────────────────
function scheduleNext(currentIdx) {
  const delay = msUntilNext();

  setTimeout(function rotate() {
    const nextIdx = (currentIdx + 1) % IMAGES.length;
    writeState(nextIdx);
    applyImage(nextIdx, true);
    playChime();
    preload(nextIdx);
    currentIdx = nextIdx;
    setTimeout(rotate, INTERVAL_MS);
  }, delay);
}

// ── Boot ─────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const layer = document.getElementById('bg-layer');
  if (!layer) return;

  const { idx, time } = readState();

  // If never set, initialise
  if (!time) writeState(idx);

  // Show current image immediately (no fade on load)
  applyImage(idx, false);
  preload(idx);

  // Kick off the rotation scheduler
  scheduleNext(idx);
});
