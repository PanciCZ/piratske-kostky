/* Pirátské kostky — lodní účty (v0.2)
   Počítadlo s historií kol. Každý hráč má svůj sloupec a v něm
   seznam zapsaných kol (nejnovější nahoře) + celkový součet.
   Vše se ukládá lokálně v prohlížeči (localStorage).
   Fotky a počítání z fotky přijdou později. */

const STORAGE_KEY = 'piratske-kostky/v1';

// ---- stav ----
let crew = load();
let activeId = null; // hráč, ke kterému právě připisujeme

// ---- prvky ----
const crewEl  = document.getElementById('crew');
const emptyEl = document.getElementById('empty');
const addBtn  = document.getElementById('addPirate');
const newBtn  = document.getElementById('newVoyage');

const sheet        = document.getElementById('sheet');
const backdrop     = document.getElementById('sheetBackdrop');
const sheetTitle   = document.getElementById('sheetTitle');
const roundInput   = document.getElementById('roundPoints');
const sheetConfirm = document.getElementById('sheetConfirm');
const sheetCancel  = document.getElementById('sheetCancel');

// ---- ukládání + migrace starých dat ----
function load() {
  let data = [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) data = JSON.parse(raw);
  } catch (e) {
    // poškozená nebo nedostupná data prostě ignorujeme
  }

  // migrace: starý formát měl { total } místo { entries }
  return (Array.isArray(data) ? data : []).map(p => {
    if (Array.isArray(p.entries)) return p;
    const entries = (typeof p.total === 'number' && p.total !== 0)
      ? [{ id: uid(), pts: p.total }]
      : [];
    return { id: p.id || uid(), name: p.name || 'Pirát', entries };
  });
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(crew));
  } catch (e) {
    console.warn('Nepodařilo se uložit stav:', e);
  }
}

// ---- výpočty ----
function totalOf(p) {
  return p.entries.reduce((sum, e) => sum + e.pts, 0);
}
function fmt(n) {
  return (n > 0 ? '+' : '') + n;
}

// ---- vykreslení ----
function render() {
  crewEl.innerHTML = '';
  emptyEl.hidden = crew.length > 0;

  crew.forEach(p => {
    const li = document.createElement('li');
    li.className = 'pirate';
    li.dataset.id = p.id;
    li.tabIndex = 0;
    li.setAttribute('role', 'button');
    li.setAttribute('aria-label', `Připsat body: ${p.name}`);

    const rows = p.entries.length
      ? [...p.entries].reverse().map(e =>
          `<li><button class="log-entry" type="button" data-entry="${e.id}">${fmt(e.pts)}</button></li>`
        ).join('')
      : `<li class="log-empty">zatím žádné kolo</li>`;

    li.innerHTML = `
      <button class="remove" type="button" aria-label="Odebrat hráče">×</button>
      <p class="name">${escapeHtml(p.name)}</p>
      <div class="rule"></div>
      <ul class="log">${rows}</ul>
      <div class="score" data-score>${totalOf(p)}</div>
      <div class="score-label">body celkem</div>
    `;

    // klik na kartu = připsat kolo (mimo křížek a mimo zápisy v historii)
    li.addEventListener('click', (ev) => {
      if (ev.target.closest('.remove') || ev.target.closest('.log-entry')) return;
      openSheet(p.id);
    });
    li.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        openSheet(p.id);
      }
    });

    // křížek = odebrat hráče
    li.querySelector('.remove').addEventListener('click', (ev) => {
      ev.stopPropagation();
      removePirate(p.id);
    });

    // klik na zápis v historii = smazat ten zápis
    li.querySelectorAll('.log-entry').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        removeEntry(p.id, btn.dataset.entry);
      });
    });

    crewEl.appendChild(li);
  });
}

// ---- akce s hráči ----
function addPirate() {
  const name = prompt('Jméno hráče:');
  if (name === null) return;
  const clean = name.trim();
  if (!clean) return;
  crew.push({ id: uid(), name: clean, entries: [] });
  save();
  render();
}

function removePirate(id) {
  const p = crew.find(x => x.id === id);
  if (!p) return;
  if (!confirm(`Odebrat hráče „${p.name}“ i s celou historií?`)) return;
  crew = crew.filter(x => x.id !== id);
  save();
  render();
}

function newVoyage() {
  if (crew.length === 0) return;
  if (!confirm('Nová hra: všem hráčům se smaže historie i body, posádka zůstane. Pokračovat?')) return;
  crew.forEach(p => { p.entries = []; });
  save();
  render();
}

// ---- historie ----
function removeEntry(playerId, entryId) {
  const p = crew.find(x => x.id === playerId);
  if (!p) return;
  const e = p.entries.find(x => x.id === entryId);
  if (!e) return;
  if (!confirm(`Smazat zápis ${fmt(e.pts)} b.?`)) return;
  p.entries = p.entries.filter(x => x.id !== entryId);
  save();
  render();
}

// ---- panel pro připsání bodů ----
function openSheet(id) {
  const p = crew.find(x => x.id === id);
  if (!p) return;
  activeId = id;
  sheetTitle.textContent = p.name;
  roundInput.value = '0';
  backdrop.hidden = false;
  sheet.hidden = false;
  setTimeout(() => { roundInput.focus(); roundInput.select(); }, 60);
}

function closeSheet() {
  sheet.hidden = true;
  backdrop.hidden = true;
  activeId = null;
}

function confirmRound() {
  const p = crew.find(x => x.id === activeId);
  const pts = parseInt(roundInput.value, 10);
  closeSheet();
  if (!p || Number.isNaN(pts) || pts === 0) return;

  p.entries.push({ id: uid(), pts });
  save();
  render();

  // krátký pulz na správné kartě
  const scoreEl = crewEl.querySelector(`[data-id="${p.id}"] [data-score]`);
  if (scoreEl) {
    void scoreEl.offsetWidth; // restart animace
    scoreEl.classList.add('bump');
  }
}

// ---- pomocné ----
function uid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

// ---- propojení ovládání ----
addBtn.addEventListener('click', addPirate);
newBtn.addEventListener('click', newVoyage);
sheetConfirm.addEventListener('click', confirmRound);
sheetCancel.addEventListener('click', closeSheet);
backdrop.addEventListener('click', closeSheet);
roundInput.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') confirmRound(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !sheet.hidden) closeSheet(); });

render();
