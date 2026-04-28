/* ── Constants ─────────────────────────────────────────── */
const API      = 'http://localhost:8001';
const SLOTS    = buildSlots();        // ["09:00","09:30", … "17:30"]
const USERNAME = localStorage.getItem('username') || '';
const IS_ADMIN = localStorage.getItem('is_admin') === '1';
const LOGOS    = { light: 'assets/Logo_Color.png', dark: 'assets/Logo_Text_White.png' };

let currentDate = todayStr();
let rooms       = [];
let bookings    = [];
let dragPayload = null;   // {bookingId, roomId, startDt, endDt}

/* ── Boot ──────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
  if (!localStorage.getItem('token')) { window.location.replace('login.html'); return; }
  initTheme();
  initNav();
  await loadRooms();
  await loadAndRender();
});

/* ── Auth helpers ─────────────────────────────────────── */
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('token')}` };
}

async function apiFetch(path, opts = {}) {
  const res = await fetch(API + path, { headers: authHeaders(), ...opts });
  if (res.status === 401) { logout(); return null; }
  return res;
}

function logout() {
  ['token', 'username', 'is_admin'].forEach(k => localStorage.removeItem(k));
  window.location.replace('login.html');
}

/* ── Theme ─────────────────────────────────────────────── */
function initTheme() {
  applyTheme(localStorage.getItem('theme') || 'light');
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  });
}

function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const logo = document.getElementById('site-logo');
  if (logo) logo.src = LOGOS[t];
  const lbl = document.getElementById('theme-label');
  if (lbl) lbl.textContent = t === 'dark' ? 'Dark' : 'Light';
  localStorage.setItem('theme', t);
}

/* ── Nav ───────────────────────────────────────────────── */
function initNav() {
  document.getElementById('nav-user').textContent = USERNAME;
  document.getElementById('logout-btn').addEventListener('click', logout);
  if (IS_ADMIN) {
    const a = document.getElementById('admin-link');
    if (a) a.style.display = 'inline-flex';
  }
}

/* ── Date helpers ───────────────────────────────────────── */
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function buildSlots() {
  const slots = [];
  for (let h = 9; h < 18; h++) {
    slots.push(`${String(h).padStart(2,'0')}:00`);
    if (h < 17) slots.push(`${String(h).padStart(2,'0')}:30`);
  }
  // 9:00 … 17:30 → 18 slots
  return slots;
}

function fmtDate(str) {
  const d = new Date(str + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

function slotDt(date, time) { return `${date}T${time}`; }

function slotIndex(time) { return SLOTS.indexOf(time); }

function dtToTime(dt) { return dt.slice(11, 16); }

function prevDay() { currentDate = offsetDate(currentDate, -1); loadAndRender(); }
function nextDay() { currentDate = offsetDate(currentDate,  1); loadAndRender(); }
function goToday() { currentDate = todayStr(); loadAndRender(); }

function offsetDate(str, days) {
  const d = new Date(str + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/* ── Data loading ───────────────────────────────────────── */
async function loadRooms() {
  const res = await apiFetch('/rooms');
  if (!res || !res.ok) return;
  rooms = await res.json();
}

async function loadAndRender() {
  document.getElementById('date-label').textContent = fmtDate(currentDate);
  const res = await apiFetch(`/bookings?date=${currentDate}`);
  if (!res || !res.ok) return;
  bookings = await res.json();
  renderGantt();
}

/* ── Gantt render ───────────────────────────────────────── */
function renderGantt() {
  const container = document.getElementById('gantt-container');

  // header row
  let html = `<div class="gantt-wrap"><table class="gantt-table"><thead><tr>
    <th class="room-col">Room</th>`;
  SLOTS.forEach(s => { html += `<th>${s}</th>`; });
  html += `</tr></thead><tbody>`;

  rooms.forEach(room => {
    html += `<tr>
      <th>
        <div class="room-cell">
          <img class="room-thumb" src="${room.image_url}" alt="${room.name}"
               onerror="this.src='assets/river-placeholder.svg'">
          <div class="room-info">
            <div class="room-name">${room.name}</div>
            <div class="room-cap">👥 ${room.capacity} people</div>
          </div>
        </div>
      </th>`;

    // build a map: slotIndex → booking for this room
    const slotMap = buildSlotMap(room.id);

    SLOTS.forEach((slot, si) => {
      const bk = slotMap[si];
      if (bk && bk._spanStart === si) {
        // render booking block spanning bk._spanCount columns
        const isMine = bk.username === USERNAME;
        const cls = isMine ? 'mine' : 'other';
        const dur = bk._spanCount > 1 ? `${dtToTime(bk.start_dt)}–${dtToTime(bk.end_dt)}` : '';
        html += `<td class="slot" colspan="${bk._spanCount}"
          data-slot="${slot}" data-room="${room.id}"
          ondragover="onDragOver(event)" ondrop="onDrop(event)" ondragleave="onDragLeave(event)">
          <div class="booking-block ${cls}"
            draggable="true"
            data-id="${bk.id}"
            data-room="${room.id}"
            data-start="${bk.start_dt}"
            data-end="${bk.end_dt}"
            ondragstart="onDragStart(event)"
            onclick="onBlockClick(event, ${bk.id}, '${isMine || IS_ADMIN}')">
            <div class="bk-title">${escHtml(bk.title)}</div>
            <div class="bk-user">${bk.username}${dur ? ' · ' + dur : ''}</div>
          </div>
        </td>`;
      } else if (!bk) {
        html += `<td class="slot" data-slot="${slot}" data-room="${room.id}"
          ondragover="onDragOver(event)" ondrop="onDrop(event)" ondragleave="onDragLeave(event)"
          onclick="onSlotClick('${room.id}', '${room.name}', '${slot}')"></td>`;
      }
      // if bk exists but _spanStart != si → already rendered as part of colspan, skip
    });

    html += `</tr>`;
  });

  html += `</tbody></table></div>`;
  container.innerHTML = html;
}

function buildSlotMap(roomId) {
  const map = {};
  const roomBks = bookings.filter(b => b.room_id === roomId);
  roomBks.forEach(bk => {
    const startTime = dtToTime(bk.start_dt);
    const endTime   = dtToTime(bk.end_dt);
    const si = slotIndex(startTime);
    const ei = slotIndex(endTime);
    const span = ei > si ? ei - si : 1;
    for (let i = si; i < si + span; i++) {
      map[i] = { ...bk, _spanStart: si, _spanCount: span };
    }
  });
  return map;
}

/* ── Slot click → open booking modal ─────────────────── */
function onSlotClick(roomId, roomName, slot) {
  const modal = document.getElementById('modal');
  document.getElementById('m-room-label').textContent = roomName;
  document.getElementById('m-room-id').value = roomId;
  document.getElementById('m-date').value = currentDate;
  document.getElementById('m-start').value = slot;
  // default end = slot + 30 min
  const endIdx = SLOTS.indexOf(slot) + 1;
  document.getElementById('m-end').value = endIdx < SLOTS.length ? SLOTS[endIdx] : slot;
  document.getElementById('m-title').value = '';
  document.getElementById('m-recurrence').value = 'none';
  document.getElementById('recurrence-end-section').classList.add('hidden');
  document.getElementById('m-end-date').value = '';
  document.getElementById('m-count').value = '';
  modal.classList.remove('hidden');
}

function closeModal() {
  document.getElementById('modal').classList.add('hidden');
}

/* ── Block click → cancel ─────────────────────────────── */
function onBlockClick(e, bookingId, canCancel) {
  e.stopPropagation();
  if (canCancel === 'false') {
    showToast("You can only cancel your own bookings.", 'warn');
    return;
  }
  if (!confirm('Cancel this booking?')) return;
  cancelBooking(bookingId);
}

async function cancelBooking(id) {
  const res = await apiFetch(`/bookings/${id}`, { method: 'DELETE' });
  if (!res) return;
  if (res.status === 204 || res.ok) {
    showToast('Booking cancelled.', 'success');
    loadAndRender();
  } else {
    const e = await res.json();
    showToast(e.detail || 'Could not cancel.', 'error');
  }
}

/* ── Booking form submit ──────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('m-recurrence')?.addEventListener('change', function () {
    const show = this.value !== 'none';
    document.getElementById('recurrence-end-section').classList.toggle('hidden', !show);
  });

  document.getElementById('book-btn')?.addEventListener('click', submitBooking);
  document.getElementById('cancel-modal-btn')?.addEventListener('click', closeModal);
  document.getElementById('date-prev')?.addEventListener('click', prevDay);
  document.getElementById('date-next')?.addEventListener('click', nextDay);
  document.getElementById('date-today')?.addEventListener('click', goToday);
});

async function submitBooking() {
  const roomId   = parseInt(document.getElementById('m-room-id').value);
  const date     = document.getElementById('m-date').value;
  const start    = document.getElementById('m-start').value;
  const end      = document.getElementById('m-end').value;
  const title    = document.getElementById('m-title').value.trim();
  const recType  = document.getElementById('m-recurrence').value;
  const endDate  = document.getElementById('m-end-date').value;
  const count    = parseInt(document.getElementById('m-count').value) || null;

  if (!title) { showToast('Please enter a meeting title.', 'warn'); return; }
  if (start >= end) { showToast('End time must be after start time.', 'warn'); return; }

  const body = {
    room_id: roomId,
    title,
    start_dt: `${date}T${start}`,
    end_dt:   `${date}T${end}`,
    recurrence_type:     recType !== 'none' ? recType : null,
    recurrence_end_date: endDate || null,
    recurrence_count:    count,
  };

  const res = await apiFetch('/bookings', { method: 'POST', body: JSON.stringify(body) });
  if (!res) return;
  if (res.ok) {
    const data = await res.json();
    const msg = data.occurrences > 1
      ? `Booked! ${data.occurrences} recurring slots created.`
      : 'Room booked successfully!';
    showToast(msg, 'success');
    closeModal();
    loadAndRender();
  } else {
    const e = await res.json();
    showToast(e.detail || 'Booking failed.', 'error');
  }
}

/* ── Drag & Drop ──────────────────────────────────────── */
function onDragStart(e) {
  const el = e.currentTarget;
  dragPayload = {
    bookingId: parseInt(el.dataset.id),
    roomId:    parseInt(el.dataset.room),
    startDt:   el.dataset.start,
    endDt:     el.dataset.end,
  };
  e.dataTransfer.effectAllowed = 'move';
}

function onDragOver(e) {
  e.preventDefault();
  e.currentTarget.classList.add('drag-over');
}

function onDragLeave(e) {
  e.currentTarget.classList.remove('drag-over');
}

async function onDrop(e) {
  e.preventDefault();
  const cell = e.currentTarget;
  cell.classList.remove('drag-over');
  if (!dragPayload) return;

  const targetSlot = cell.dataset.slot;
  const targetRoom = parseInt(cell.dataset.room);
  if (!targetSlot) return;

  // calc new start/end preserving duration
  const origStart = dragPayload.startDt.slice(11, 16);
  const origEnd   = dragPayload.endDt.slice(11, 16);
  const origSi    = slotIndex(origStart);
  const origEi    = slotIndex(origEnd);
  const duration  = origEi - origSi;

  const newSi  = slotIndex(targetSlot);
  const newEi  = newSi + duration;
  if (newEi > SLOTS.length) { showToast('Booking would exceed 6pm.', 'warn'); return; }

  const newStart = slotDt(currentDate, SLOTS[newSi]);
  const newEnd   = slotDt(currentDate, newEi < SLOTS.length ? SLOTS[newEi] : '18:00');

  const res = await apiFetch(`/bookings/${dragPayload.bookingId}`, {
    method: 'PATCH',
    body: JSON.stringify({ room_id: targetRoom, start_dt: newStart, end_dt: newEnd }),
  });
  if (!res) return;
  if (res.ok) {
    showToast('Booking moved.', 'success');
    loadAndRender();
  } else {
    const err = await res.json();
    showToast(err.detail || 'Could not move booking.', 'error');
  }
  dragPayload = null;
}

/* ── Toast ────────────────────────────────────────────── */
function showToast(msg, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = msg;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

/* ── Util ─────────────────────────────────────────────── */
function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
