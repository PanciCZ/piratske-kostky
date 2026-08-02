/* Pirátské kostky — lodní účty (v0.13)
   Počítadlo s historií kol. Každý hráč má svůj sloupec a v něm
   seznam zapsaných kol (nejnovější nahoře) + celkový součet.
   Vše se ukládá lokálně v prohlížeči (localStorage).
   Fotky a počítání z fotky přijdou později. */

const STORAGE_KEY = 'piratske-kostky/v1';
const GOAL_KEY = 'piratske-kostky/goal';
const ADV_KEY = 'piratske-kostky/advanced';
const CARDS_KEY = 'piratske-kostky/cards';
const SHIPMODE_KEY = 'piratske-kostky/shipmode';
const SYMBOLS = [
  { key: 'coin',    name: 'Zlatá mince' },
  { key: 'diamond', name: 'Diamant' },
  { key: 'monkey',  name: 'Opice' },
  { key: 'parrot',  name: 'Papoušek' },
  { key: 'sabre',   name: 'Šavle' },
  { key: 'skull',   name: 'Lebka' },
];
const CARDS = [
  { id: 'pirat',   name: 'Pirát' },
  { id: 'coin',    name: '+1 mince' },
  { id: 'diamond', name: '+1 diamant' },
  { id: 'zoo',     name: 'Zoo (zvířata)' },
  { id: 'ship2',   name: 'Loď 2 meče' },
  { id: 'ship3',   name: 'Loď 3 meče' },
  { id: 'ship4',   name: 'Loď 4 meče' },
  { id: 'skull1',  name: '+1 lebka' },
  { id: 'skull2',  name: '+2 lebky' },
];
const SHIPS = {
  ship2: { req: 2, bonus: 300 },
  ship3: { req: 3, bonus: 500 },
  ship4: { req: 4, bonus: 1000 },
};

// ---- stav ----
let crew = load();
let activeId = null; // hráč, ke kterému právě připisujeme
let sign = 1;        // znaménko připisovaného kola (+1 nebo -1)
let target = 'self'; // 'self' = tomuto hráči, 'others' = všem ostatním (Ostrov lebek)
let goal = loadGoal(); // počet bodů potřebných k výhře
let ended = false;     // konec hry (po rozhodujícím kole) vyhlášen?
let advanced = loadAdvanced(); // pokročilý režim (kalkulačka z kostek)
let cardsPerRound = loadCards(); // kolik karet se hraje na kolo
let shipMode = loadShipMode();   // 'void' = nepovedená loď ruší kolo, 'penalty' = jen odečte bonus
let counts = { coin: 0, diamond: 0, monkey: 0, parrot: 0, sabre: 0, skull: 0 };
let selectedCards = []; // karty vybrané pro aktuální kolo (id se může opakovat)

// ---- prvky ----
const crewEl  = document.getElementById('crew');
const emptyEl = document.getElementById('empty');
const addBtn  = document.getElementById('addPirate');
const newBtn  = document.getElementById('newVoyage');
const banner = document.getElementById('banner');
const basicEntry = document.getElementById('basicEntry');
const calc        = document.getElementById('calc');
const calcRows    = document.getElementById('calcRows');
const calcTotal   = document.getElementById('calcTotal');
const calcCards   = document.getElementById('calcCards');
const islandRow   = document.getElementById('islandRow');
const islandCheck = document.getElementById('islandCheck');

const sheet        = document.getElementById('sheet');
const backdrop     = document.getElementById('sheetBackdrop');
const sheetTitle   = document.getElementById('sheetTitle');
const roundInput   = document.getElementById('roundPoints');
const sheetConfirm = document.getElementById('sheetConfirm');
const sheetCancel  = document.getElementById('sheetCancel');
const signToggle   = document.getElementById('signToggle');
const sheetLabel   = document.getElementById('sheetLabel');
const sheetHint    = document.getElementById('sheetHint');
const targetSelf   = document.getElementById('targetSelf');
const targetOthers = document.getElementById('targetOthers');

const settingsBtn  = document.getElementById('settingsBtn');
const settings     = document.getElementById('settings');
const goalInput    = document.getElementById('goalInput');
const modeBasic    = document.getElementById('modeBasic');
const modeAdvanced = document.getElementById('modeAdvanced');
const cardsSeg     = document.getElementById('cardsSeg');
const shipSeg      = document.getElementById('shipSeg');
const settingsDone = document.getElementById('settingsDone');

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

// ---- cíl hry (počet bodů k výhře) ----
function loadGoal() {
  try {
    const n = parseInt(localStorage.getItem(GOAL_KEY), 10);
    if (!Number.isNaN(n) && n > 0) return n;
  } catch (e) {}
  return 6000;
}
function saveGoal() {
  try { localStorage.setItem(GOAL_KEY, String(goal)); } catch (e) {}
}
// ---- počet karet na kolo ----
function loadCards() {
  try {
    const n = parseInt(localStorage.getItem(CARDS_KEY), 10);
    if (n === 1 || n === 2 || n === 3) return n;
  } catch (e) {}
  return 1;
}
function saveCards() {
  try { localStorage.setItem(CARDS_KEY, String(cardsPerRound)); } catch (e) {}
}

// ---- chování nepovedené lodi ----
function loadShipMode() {
  try {
    const v = localStorage.getItem(SHIPMODE_KEY);
    if (v === 'void' || v === 'penalty') return v;
  } catch (e) {}
  return 'void';
}
function saveShipMode() {
  try { localStorage.setItem(SHIPMODE_KEY, shipMode); } catch (e) {}
}

// ---- rozhodující kolo / konec hry ----
function renderBanner(reached, maxTotal) {
  if (ended) {
    const winners = crew
      .filter(p => totalOf(p) === maxTotal && maxTotal > 0)
      .map(w => escapeHtml(w.name))
      .join(', ');
    banner.hidden = false;
    banner.className = 'banner is-final';
    banner.innerHTML = `<span class="banner-text">Konec hry — vyhrává ${winners || '?'} s ${maxTotal} b.</span>`;
  } else if (reached) {
    banner.hidden = false;
    banner.className = 'banner';
    banner.innerHTML =
      `<span class="banner-text">Rozhodující kolo! Každý další hráč má ještě jeden tah, pak vyhrává nejvyšší skóre.</span>` +
      `<button class="banner-btn" id="endGame" type="button">Ukončit hru</button>`;
    banner.querySelector('#endGame').addEventListener('click', endGame);
  } else {
    banner.hidden = true;
    banner.innerHTML = '';
  }
}

function endGame() {
  ended = true;
  render();
}

// ---- pokročilý režim (kalkulačka z kostek) ----
function loadAdvanced() {
  try { return localStorage.getItem(ADV_KEY) === '1'; } catch (e) { return false; }
}
function saveAdvanced() {
  try { localStorage.setItem(ADV_KEY, advanced ? '1' : '0'); } catch (e) {}
}
function setMode(isAdvanced) {
  advanced = isAdvanced;
  saveAdvanced();
  updateModeSeg();
}
function updateModeSeg() {
  modeBasic.classList.toggle('is-on', !advanced);
  modeAdvanced.classList.toggle('is-on', advanced);
}

function buildCalc() {
  calcRows.innerHTML = SYMBOLS.map(s => `
    <div class="calc-row">
      <span class="calc-name">${s.name}</span>
      <div class="stepper">
        <button class="step-btn" type="button" data-dec="${s.key}" aria-label="Ubrat ${s.name}">−</button>
        <span class="step-n" data-n="${s.key}">0</span>
        <button class="step-btn" type="button" data-inc="${s.key}" aria-label="Přidat ${s.name}">+</button>
      </div>
    </div>
  `).join('');
  calcRows.addEventListener('click', (ev) => {
    const inc = ev.target.getAttribute('data-inc');
    const dec = ev.target.getAttribute('data-dec');
    if (inc) changeCount(inc, 1);
    else if (dec) changeCount(dec, -1);
  });
}

function changeCount(key, delta) {
  const totalDice = SYMBOLS.reduce((sum, s) => sum + counts[s.key], 0);
  if (delta > 0 && totalDice >= 8) return; // nejvýš 8 kostek
  counts[key] = Math.max(0, counts[key] + delta);
  updateCalc();
}

function buildCards() {
  calcCards.innerHTML = CARDS.map(c =>
    `<button class="card-chip" type="button" data-card="${c.id}">${c.name}<span class="chip-count" data-count="${c.id}" hidden></span></button>`
  ).join('');
  calcCards.addEventListener('click', (ev) => {
    const b = ev.target.closest('.card-chip');
    if (b) tapCard(b.dataset.card);
  });
}

function tapCard(id) {
  const otherCount = selectedCards.filter(x => x !== id).length;
  const maxForCard = cardsPerRound - otherCount;
  let k = selectedCards.filter(x => x === id).length + 1;
  if (k > maxForCard) k = 0; // za maximem se přetočí zpátky na nulu
  selectedCards = selectedCards.filter(x => x !== id);
  for (let n = 0; n < k; n++) selectedCards.push(id);
  updateCalc();
}

function updateCalc() {
  SYMBOLS.forEach(s => {
    const el = calcRows.querySelector(`[data-n="${s.key}"]`);
    if (el) el.textContent = counts[s.key];
  });

  // zvýraznění vybraných karet a jejich počet
  calcCards.querySelectorAll('.card-chip').forEach(b => {
    const k = selectedCards.filter(x => x === b.dataset.card).length;
    b.classList.toggle('is-on', k > 0);
    const badge = b.querySelector('.chip-count');
    if (badge) {
      badge.hidden = k < 2;
      badge.textContent = k;
    }
  });

  // Ostrov lebek nabídneme jen při 4+ lebkách a bez karty lodi
  const hasShip = selectedCards.some(id => SHIPS[id]);
  if (effectiveSkulls() >= 4 && !hasShip) {
    islandRow.hidden = false;
  } else {
    islandRow.hidden = true;
    islandCheck.checked = false;
  }

  calcTotal.textContent = computeRound(counts, selectedCards);
}

// Bodování kostek podle pravidel (bez truhly).
function calcScore(c, mergeAnimals) {
  if (c.skull >= 3) return 0; // tři a více lebek = nic

  let score = (c.coin + c.diamond) * 100; // každá mince i diamant +100

  const combo = { 3: 100, 4: 200, 5: 500, 6: 1000, 7: 2000, 8: 4000 };
  const groups = mergeAnimals
    ? [c.coin, c.diamond, c.monkey + c.parrot, c.sabre]
    : [c.coin, c.diamond, c.monkey, c.parrot, c.sabre];
  groups.forEach(n => { if (n >= 3) score += combo[Math.min(n, 8)]; });

  return score;
}

// Truhla plná pokladů: 500 bodů, když boduje všech 8 FYZICKÝCH kostek.
// Počítá se jen z hodů, ne ze symbolů přidaných kartou.
function fullChestBonus(c, mergeAnimals) {
  const total = c.coin + c.diamond + c.monkey + c.parrot + c.sabre + c.skull;
  if (total !== 8 || c.skull > 0) return 0; // musí být 8 kostek a žádná lebka

  let productive = c.coin + c.diamond; // mince a diamanty bodují vždy
  if (mergeAnimals) {
    const animals = c.monkey + c.parrot;
    if (animals >= 3) productive += animals;
  } else {
    if (c.monkey >= 3) productive += c.monkey;
    if (c.parrot >= 3) productive += c.parrot;
  }
  if (c.sabre >= 3) productive += c.sabre;

  return productive === 8 ? 500 : 0;
}

// Kolik lebek platí (kostky + lebkové karty).
function effectiveSkulls() {
  let s = counts.skull;
  s += selectedCards.filter(x => x === 'skull1').length;
  s += selectedCards.filter(x => x === 'skull2').length * 2;
  return s;
}

// Výpočet celého kola včetně vybraných karet.
function computeRound(c, cards) {
  const count = id => cards.filter(x => x === id).length;

  const eff = { ...c }; // efektivní počty = kostky + symboly z karet
  eff.coin += count('coin');
  eff.diamond += count('diamond');
  eff.skull += count('skull1');
  eff.skull += count('skull2') * 2;

  const mergeAnimals = cards.includes('zoo');
  const busted = eff.skull >= 3; // tři a více lebek = konec výpravy

  // základ z kostek: kombinace + mince/diamanty + truhla (truhla jen z hozených kostek)
  const base = busted ? 0 : calcScore(eff, mergeAnimals) + fullChestBonus(c, mergeAnimals);

  // flotila: meče se rozdělují mezi lodě, na každou zvlášť; bráníme nejdřív ty největší
  const ships = cards.filter(id => SHIPS[id]).map(id => SHIPS[id]).sort((a, b) => b.req - a.req);
  let remaining = busted ? 0 : eff.sabre;
  let repelled = 0; // bonus za odražené lodě
  let failed = 0;   // bonus za neubráněné lodě
  ships.forEach(ship => {
    if (remaining >= ship.req) {
      remaining -= ship.req;
      repelled += ship.bonus;
    } else {
      failed += ship.bonus;
    }
  });

  let pts;
  if (ships.length === 0) {
    pts = base;
  } else if (failed > 0) {
    // aspoň jedna loď neubráněna
    pts = (shipMode === 'penalty')
      ? base + repelled - failed // domácí: kostky i odražené lodě zůstanou, pokuty se odečtou
      : -failed;                 // oficiální: nuluje kostky i odražené bonusy, zůstane jen pokuta
  } else {
    pts = base + repelled;       // všechny lodě odraženy
  }

  for (let i = count('pirat'); i > 0; i--) pts *= 2; // víc Pirátů = víc zdvojnásobení
  return pts;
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

  const maxTotal = crew.length ? Math.max(...crew.map(totalOf)) : 0;
  const reached = crew.some(p => totalOf(p) >= goal);
  renderBanner(reached, maxTotal);

  crew.forEach(p => {
    const total = totalOf(p);

    // dokud hra neskončí, dosažení cíle značíme jako "V cíli", ne vítěze
    let badge = '';
    let winCls = '';
    if (ended) {
      if (total === maxTotal && maxTotal > 0) { badge = 'Vítěz'; winCls = ' is-winner'; }
    } else if (total >= goal) {
      badge = 'V cíli'; winCls = ' is-winner';
    }

    const li = document.createElement('li');
    li.className = 'pirate' + winCls;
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
      <div class="score" data-score>${total}</div>
      <div class="score-label">body celkem</div>
      ${badge ? `<div class="winner-badge">${badge}</div>` : ''}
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
  ended = false;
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

  if (advanced) {
    SYMBOLS.forEach(s => { counts[s.key] = 0; });
    selectedCards = [];
    islandCheck.checked = false;
    updateCalc();
    basicEntry.hidden = true;
    calc.hidden = false;
    sheetConfirm.textContent = 'Zapsat kolo';
  } else {
    sign = 1;
    target = 'self';
    updateSignBtn();
    updateSheetMode();
    roundInput.value = '';
    basicEntry.hidden = false;
    calc.hidden = true;
  }

  backdrop.hidden = false;
  sheet.hidden = false;
  void sheet.offsetHeight; // vynutí přepočet layoutu
  if (!advanced) roundInput.focus(); // klávesnice jen v základním režimu
}

function updateSignBtn() {
  signToggle.textContent = sign < 0 ? '−' : '+';
  signToggle.classList.toggle('minus', sign < 0);
}

function toggleSign() {
  sign = -sign;
  updateSignBtn();
  roundInput.focus(); // ať klávesnice zůstane nahoře
}

function setTarget(t) {
  target = t;
  updateSheetMode();
  roundInput.focus();
}

function updateSheetMode() {
  const others = target === 'others';
  targetSelf.classList.toggle('is-on', !others);
  targetOthers.classList.toggle('is-on', others);
  signToggle.hidden = others; // trest ostatním je vždycky mínus
  sheetLabel.textContent = others ? 'O kolik přijdou ostatní?' : 'Kolik bodů padlo?';
  sheetHint.textContent = others
    ? 'Odečte se každému kromě tohoto hráče (Ostrov lebek).'
    : 'Přepni na − pro odečet bodů (třeba za lebky u soupeřů).';
  sheetConfirm.textContent = others ? 'Odečíst ostatním' : 'Přičíst kořist';
}

function closeSheet() {
  sheet.hidden = true;
  backdrop.hidden = true;
  activeId = null;
}

// ---- nastavení ----
function openSettings() {
  goalInput.value = goal;
  updateModeSeg();
  updateCardsSeg();
  updateShipSeg();
  backdrop.hidden = false;
  settings.hidden = false;
}
function closeSettings() {
  if (settings.hidden) return;
  applyGoal();
  settings.hidden = true;
  backdrop.hidden = true;
  render();
}
function applyGoal() {
  const n = parseInt(goalInput.value, 10);
  if (!Number.isNaN(n) && n > 0 && n !== goal) {
    goal = n;
    ended = false;
    saveGoal();
  }
}
function setCards(n) {
  cardsPerRound = n;
  saveCards();
  updateCardsSeg();
}
function updateCardsSeg() {
  cardsSeg.querySelectorAll('.target-btn').forEach(b => {
    b.classList.toggle('is-on', parseInt(b.dataset.cards, 10) === cardsPerRound);
  });
}
function setShip(mode) {
  shipMode = mode;
  saveShipMode();
  updateShipSeg();
}
function updateShipSeg() {
  shipSeg.querySelectorAll('.target-btn').forEach(b => {
    b.classList.toggle('is-on', b.dataset.ship === shipMode);
  });
}

function confirmRound() {
  const p = crew.find(x => x.id === activeId);

  if (advanced) {
    // Ostrov lebek: hráč získá 0 a všem ostatním se odečtou body
    if (!islandRow.hidden && islandCheck.checked) {
      const perSkull = selectedCards.includes('pirat') ? 200 : 100;
      const penalty = perSkull * effectiveSkulls();
      closeSheet();
      if (!p) return;
      crew.forEach(o => {
        if (o.id !== p.id) o.entries.push({ id: uid(), pts: -penalty });
      });
      save();
      render();
      return;
    }

    const pts = computeRound(counts, selectedCards);
    closeSheet();
    if (!p || pts === 0) return;
    p.entries.push({ id: uid(), pts });
    save();
    render();
    const el = crewEl.querySelector(`[data-id="${p.id}"] [data-score]`);
    if (el) { void el.offsetWidth; el.classList.add('bump'); }
    return;
  }

  const mag = parseInt(roundInput.value, 10);
  const mode = target;
  closeSheet();
  if (!p || Number.isNaN(mag) || mag === 0) return;

  // Ostrov lebek: jednou částkou sundáme body všem kromě toho, kdo házel.
  if (mode === 'others') {
    const penalty = Math.abs(mag);
    crew.forEach(other => {
      if (other.id === p.id) return;
      other.entries.push({ id: uid(), pts: -penalty });
    });
    save();
    render();
    return;
  }

  const pts = sign * Math.abs(mag);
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
settingsBtn.addEventListener('click', openSettings);
settingsDone.addEventListener('click', closeSettings);
modeBasic.addEventListener('click', () => setMode(false));
modeAdvanced.addEventListener('click', () => setMode(true));
cardsSeg.addEventListener('click', (ev) => {
  const b = ev.target.closest('.target-btn');
  if (b) setCards(parseInt(b.dataset.cards, 10));
});
shipSeg.addEventListener('click', (ev) => {
  const b = ev.target.closest('.target-btn');
  if (b) setShip(b.dataset.ship);
});
sheetConfirm.addEventListener('click', confirmRound);
sheetCancel.addEventListener('click', closeSheet);
signToggle.addEventListener('click', toggleSign);
targetSelf.addEventListener('click', () => setTarget('self'));
targetOthers.addEventListener('click', () => setTarget('others'));
backdrop.addEventListener('click', () => { closeSheet(); closeSettings(); });
roundInput.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') confirmRound(); });
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  if (!sheet.hidden) closeSheet();
  if (!settings.hidden) closeSettings();
});
buildCalc();
buildCards();
render();
