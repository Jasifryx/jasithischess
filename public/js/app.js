/* Chess Trainer app: modes for home, games (import/review/fix), puzzles, play, openings, endgames, notation, analysis. */
{
const C = window.CT, D = window.TRAINER_DATA, $ = C.$, esc = C.esc, store = C.store;
const board = new C.Board($('board'), $('ghost'));
const eng = new C.Engine('main');   // analysis, reviews, hints, checks
const opp = new C.Engine('opp');    // the opponent in play and endgames
const inClaude = (() => { try { return window.top !== window || /claude\.ai|claudeusercontent/.test(location.hostname); } catch (e) { return true; } })();
const why = e => !e ? '' : e.status === 429 ? ' (chess.com says too many requests — wait a minute and try again)' : e.status ? ` (server answered ${e.status})` : e.name === 'AbortError' ? ' (timed out)' : ` (${String(e.message || e).slice(0, 80)})`;
const NET_HINT_FULL = ' You’re in the claude.ai preview, which blocks outside connections — open your Cloudflare site instead. You can paste a PGN here meanwhile.';
const NET_HINT = inClaude ? NET_HINT_FULL : '';
const pick = a => a[Math.floor(Math.random() * a.length)];
const rint = n => Math.floor(Math.random() * n);
const sideName = c => c === 'w' ? 'White' : 'Black';
const settings = { coords: store.get('coords', true) };
let toastT = 0;
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('on'), 2600); }
async function fetchJSON(url, opt) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  for (let attempt = 0; ; attempt++) {
    try { const r = await fetch(url, Object.assign({}, opt, { signal: ctl.signal })); if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; if (r.status === 429 && attempt === 0) { await C.sleep(2000); continue; } throw e; } clearTimeout(t); return await r.json(); }
    catch (e) { if (e.status == null && e.name !== 'AbortError' && attempt === 0) { await C.sleep(1200); continue; } clearTimeout(t); throw e; }
  }
}
function pvSan(fen, pv, max) {
  const fp = fen.split(' '); let n = +fp[5] || 1, w = fp[1] === 'w', f = fen; const out = [];
  for (let i = 0; i < pv.length && i < (max || 10); i++) { const r = C.playUci(f, pv[i]); if (!r) break; f = r.fen; out.push((w ? n + '. ' : i === 0 ? n + '… ' : '') + (i === 0 ? '<i>' + esc(r.san) + '</i>' : esc(r.san))); if (!w) n++; w = !w; }
  return out.join(' ');
}
function moveNo(fen) { const p = fen.split(' '); return (+p[5] || 1) + (p[1] === 'w' ? '.' : '…'); }
function sanOf(fen, uci) { const r = C.playUci(fen, uci); return r ? r.san : uci; }

/* keep the current move visible inside its list without moving the page */
function showMove(box) {
  if (!box) return; const on = box.querySelector('a.on');
  if (!on) { box.scrollTop = box.scrollHeight; box.scrollLeft = box.scrollWidth; return; }
  const b = box.getBoundingClientRect(), r = on.getBoundingClientRect();
  if (r.top < b.top || r.bottom > b.bottom) box.scrollTop += (r.top - b.top) - b.height / 2 + r.height / 2;
  if (r.left < b.left || r.right > b.right) box.scrollLeft += (r.left - b.left) - b.width / 2 + r.width / 2;
}
/* ---------------- shell: modes, board chrome ---------------- */
const modes = {}; let cur = null;
let navH = null;
function setNav(h) { navH = h; $('boardbar').classList.toggle('hidden', !h); if (h) for (const b of $('boardbar').querySelectorAll('[data-nav]')) b.classList.toggle('hidden', !h[b.dataset.nav]); }
$('boardbar').addEventListener('click', e => { const b = e.target.closest('[data-nav]'); if (b && navH && navH[b.dataset.nav]) navH[b.dataset.nav](); });
document.addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || !navH) return;
  const k = { ArrowLeft: 'back', ArrowRight: 'fwd', Home: 'first', End: 'last', f: 'flip', F: 'flip' }[e.key];
  if (k && navH[k]) { navH[k](); e.preventDefault(); }
});
function showEval(on) { $('bwrap').classList.toggle('noeval', !on); for (const id of ['plrTop', 'plrBot']) $(id).classList.toggle('noindent', !on); }
function setBar(ws) {
  if (!ws) { $('evalw').style.height = '50%'; $('evaltxt').textContent = ''; return; }
  const flip = board.orient === 'b';
  const pct = ws.mate != null ? (ws.mate > 0 ? 100 : ws.mate < 0 ? 0 : 50) : 50 + 50 * (2 / (1 + Math.exp(-0.004 * ws.cp)) - 1);
  $('evalw').style.height = pct + '%'; const t = $('evaltxt');
  t.textContent = ws.mate != null ? 'M' + Math.abs(ws.mate) : Math.abs(ws.cp / 100).toFixed(1);
  const whiteAhead = ws.mate != null ? ws.mate > 0 : ws.cp >= 0;
  t.className = (whiteAhead !== flip) ? '' : 'top'; t.style.color = whiteAhead ? '#333' : '#eee';
  $('evalbar').classList.toggle('flip', flip);
}
function players(top, bot) { $('plrTop').innerHTML = top || ''; $('plrBot').innerHTML = bot || ''; }
function go(m, arg) {
  if (/^friend-[a-z0-9]+$/.test(m)) { arg = { room: m.slice(7) }; m = 'friend'; }
  if (!modes[m]) m = 'home';
  if (cur && modes[cur].leave) modes[cur].leave();
  cur = m;
  for (const p of document.querySelectorAll('.panel')) p.classList.toggle('on', p.id === 'p-' + m);
  for (const b of $('nav').children) { b.classList.toggle('on', b.dataset.m === m); if (b.dataset.m === m) { const n = $('nav'); n.scrollLeft = b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2; } }
  $('main').classList.toggle('noboard', m === 'home' || m === 'progress');
  board.set({ movable: null, marks: {}, arrowList: [], onSquare: null, editing: null, onMove: null, premoveColor: null, onPremove: null, badge: null, coords: settings.coords, last: null });
  C.R.v960 = false; showEval(false); setBar(null); setNav(null); players('', '');
  if (location.hash.slice(1) !== m && !(m === 'friend' && arg && arg.room)) history.replaceState(null, '', '#' + m);
  modes[m].enter(arg);
  window.scrollTo({ top: 0 });
}
$('nav').addEventListener('click', e => { const b = e.target.closest('button'); if (b) go(b.dataset.m); });
window.addEventListener('hashchange', () => { const m = location.hash.slice(1); if (/^friend-[a-z0-9]+$/.test(m) && FR.room !== m.slice(7)) return go(m); if (m !== cur && modes[m]) go(m); });
document.addEventListener('engineready', () => { const i = C.ENGINE_INFO; $('engstat').textContent = `${i.name} · ${i.flavour}`; $('engInfo').textContent = `Engine: ${i.name} (${i.flavour}${i.threads > 1 ? ', ' + i.threads + ' threads' : ''}), running in your browser.`; });
document.addEventListener('enginefail', () => { $('engstat').textContent = 'Stockfish failed to load'; toast('Stockfish couldn’t start — check your connection and reload.'); });

/* ---------------- persistent data ---------------- */
let games = store.get('games', []);
let deck = store.get('deck', []);
const pz = store.get('pz', { rating: 1000, n: 0, solved: 0, streak: 0, best: 0, hist: [], starterDone: [] });
const op = store.get('op', {});
const eg = store.get('eg', {});
D.OPENINGS.push({ id: 'mine', name: 'My repertoire', side: 'w', tag: 'Lines you saved', blurb: 'Lines you saved from Analysis or a game review. Drill them like any other course.', lines: store.get('myLines', []) });
const nt = store.get('nt', {});
const tac = store.get('tac', {});
const saveGames = () => store.set('games', games.slice(0, 80));
const saveDeck = () => store.set('deck', deck.slice(-300));
const BOX = [0, 1, 3, 7, 14, 30, 60];
const dueItems = () => deck.filter(d => d.due <= C.dayNum()).sort((a, b) => a.due - b.due);

/* ======================================================================
   HOME
   ====================================================================== */
modes.home = {
  enter() {
    $('uCom').value = store.get('uCom', ''); $('uLi').value = store.get('uLi', ''); $('uAuto').checked = store.get('auto', true);
    $('sSound').checked = store.get('sound', true); $('sCoords').checked = settings.coords;
    const h = new Date().getHours(); $('hGreet').textContent = (h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening') + (store.get('uCom', '') || store.get('uLi', '') ? ', ' + (store.get('uCom', '') || store.get('uLi', '')) : '') + '.';
    this.plan(); this.stats(); renderWeak($('hWeak'));
  },
  plan() {
    const items = [];
    const due = dueItems().length;
    if (due) items.push({ t: `Fix ${due} mistake${due > 1 ? 's' : ''} from your own games`, s: 'The positions where you went wrong — the most useful training there is.', m: 'puzzles', a: { src: 'mine' }, tag: 'Top priority' });
    const unrev = games.filter(g => !g.review && g.src !== 'local');
    if (unrev.length) items.push({ t: `Review your game vs ${unrev[0].userColor === 'w' ? unrev[0].black : unrev[0].white}`, s: `${unrev.length} imported game${unrev.length > 1 ? 's' : ''} not reviewed yet.`, m: 'games', a: { review: unrev[0].id } });
    else if (!games.length) items.push({ t: 'Import your games', s: 'Add your chess.com or Lichess username below and your games come in automatically.', m: 'games' });
    items.push({ t: 'Solve 10 puzzles', s: `Your puzzle rating: ${Math.round(pz.rating)} · streak ${pz.streak}`, m: 'puzzles', a: { src: 'lichess' } });
    const od = openingsDue();
    if (od.length) items.push({ t: `Drill ${od.length} opening line${od.length > 1 ? 's' : ''}`, s: 'Spaced repetition: these are due today.', m: 'openings', a: { due: true } });
    else { const nl = nextNewLine(); if (nl) items.push({ t: `Learn: ${nl.course.name} — ${nl.line.name}`, s: nl.course.tag, m: 'openings', a: { learn: nl.line.id } }); }
    const wk = weakReport(); if (wk.themes.length) { const top = wk.themes[0], inf = C.THEME_INFO[top.k]; items.splice(due ? 1 : 0, 0, { t: `Train your weak spot: ${inf.label.toLowerCase()}`, s: `${top.n} time${top.n > 1 ? 's' : ''} in your reviewed games. ${inf.tip}`, m: 'puzzles', a: { src: 'lichess', theme: inf.angle } }); }
    const ne = D.ENDGAMES.find(e => !(eg[e.id] && eg[e.id].done));
    if (ne) items.push({ t: `Endgame: ${ne.name}`, s: 'Short lesson, then do it against Stockfish.', m: 'endgames', a: { id: ne.id } });
    if ((nt.find || 0) < 20) items.push({ t: 'Notation warm-up: find the square', s: `Best score ${nt.find || 0} in 30 seconds. Aim for 20+.`, m: 'notation', a: { mode: 'find' } });
    items.push({ t: `Play Stockfish at level ${store.get('lvl', 4)}`, s: 'Then review the game to see what to fix.', m: 'play' });
    $('hPlan').innerHTML = items.map((it, i) => `<button class="item" data-i="${i}"><div class="t"><b>${esc(it.t)}</b><span>${esc(it.s)}</span></div>${it.tag ? `<span class="pill r">${esc(it.tag)}</span>` : ''}<span aria-hidden="true">→</span></button>`).join('');
    $('hPlan').onclick = e => { const b = e.target.closest('[data-i]'); if (b) { const it = items[+b.dataset.i]; go(it.m, it.a); } };
  },
  stats() {
    const rev = games.filter(g => g.review); const accs = rev.map(g => g.review.acc[g.userColor]).filter(x => x != null);
    const avg = accs.length ? Math.round(accs.slice(0, 10).reduce((a, b) => a + b, 0) / Math.min(10, accs.length)) : null;
    const lines = D.OPENINGS.reduce((n, c) => n + c.lines.length, 0), learned = Object.values(op).filter(x => x.box >= 1).length;
    const eDone = D.ENDGAMES.filter(e => eg[e.id] && eg[e.id].done).length;
    const st = [
      [Math.round(pz.rating), 'Puzzle rating'], [pz.solved, 'Puzzles solved'], [deck.length, 'Mistakes saved'],
      [rev.length, 'Games reviewed'], [avg == null ? '–' : avg + '%', 'Avg accuracy (last 10)'],
      [`${learned}/${lines}`, 'Opening lines learned'], [`${eDone}/${D.ENDGAMES.length}`, 'Endgames done'], [nt.find || 0, 'Find-the-square best']
    ];
    $('hStats').innerHTML = st.map(s => `<div class="stat"><b>${esc(s[0])}</b><span>${esc(s[1])}</span></div>`).join('');
  }
};
$('uSave').onclick = async () => {
  store.set('uCom', $('uCom').value.trim()); store.set('uLi', $('uLi').value.trim()); store.set('auto', $('uAuto').checked);
  $('uMsg').textContent = 'Fetching…'; $('uMsg').className = 'msg';
  const r = await importAll(true); $('uMsg').textContent = r.msg; $('uMsg').className = 'msg ' + (r.err ? 'err' : 'ok');
  modes.home.enter();
};
$('sSound').onchange = e => store.set('sound', e.target.checked);
$('sVol').value = Math.round(store.get('vol', 0.35) * 100); $('sVol').oninput = e => C.setVolume(+e.target.value / 100); $('sVol').onchange = () => C.sound('move');
function applyBoard() { const v = store.get('boardTheme', 'walnut'); document.documentElement.dataset.board = v; $('board').classList.toggle('textured', TEXTURED.has(v)); }
const BOARD_THEMES = [["walnut", "Walnut", "#f0d9b5", "#b58863"], ["green", "Tournament", "#eeeed2", "#769656"], ["blue", "Ice blue", "#dee3e6", "#8ca2ad"], ["slate", "Slate", "#d9d9d9", "#8b8f94"], ["ocean", "Ocean", "#e1ecf4", "#5a8bb8"], ["purple", "Purple", "#efe6f7", "#8877b7"], ["coral", "Coral", "#f6e7d8", "#d98a6c"], ["pink", "Bubblegum", "#fbe4ec", "#e490b1"], ["olive", "Olive", "#ecebd1", "#9da36b"], ["sand", "Sandcastle", "#f2e3c4", "#c99b5f"], ["night", "Night", "#9aa4b6", "#4c566a"], ["dusk", "Dusk", "#c8b8d8", "#6c5a8a"], ["tan", "Tan", "#ebd7b3", "#a9784f"], ["cherry", "Cherry", "#f3dcd2", "#a8584e"], ["mint", "Mint", "#e6f2e9", "#6fae8f"], ["newsprint", "Newsprint", "#ffffff", "#9b9b9b"], ["wood", "Lichess wood", "#d8a15b", "#9a5824"], ["wood2", "Dark wood", "#977c4e", "#775d2f"], ["wood3", "Light wood", "#baae9e", "#845f38"], ["wood4", "Rich wood", "#bc9962", "#845935"], ["maple", "Maple", "#dfbe92", "#b56f3b"], ["maple2", "Maple 2", "#dec197", "#ae7a5c"], ["horsey", "Horsey", "#f7ebd7", "#8f6648"], ["leather", "Leather", "#cdcdc5", "#c18d12"], ["marble", "Marble", "#e7e1d5", "#959fae"], ["gmarble", "Green marble", "#7e957f", "#627962"], ["canvas", "Canvas", "#cccfe0", "#73839d"], ["metal", "Metal", "#b0b0b0", "#7a7a7a"], ["grey", "Grey", "#a9a9a9", "#888888"], ["olivetex", "Olive felt", "#aea795", "#847c6a"], ["blue2", "Steel blue", "#8297ad", "#5f768a"], ["blue3", "Sky marble", "#c3cdd7", "#4676aa"], ["plastic", "Green plastic", "#f1f6b2", "#59935d"], ["pyramid", "Pink pyramid", "#edeebf", "#f27575"], ["pdiag", "Purple diagonal", "#e3d8ee", "#977cb3"], ["ncf", "NCF", "#bbcfff", "#5477ca"], ["lpurple", "Lichess purple", "#9f90b0", "#7d4a8d"], ["icboard", "IC", "#ececec", "#c1c18e"]];
const TEXTURED = new Set(["wood", "wood2", "wood3", "wood4", "maple", "maple2", "horsey", "leather", "marble", "gmarble", "canvas", "metal", "grey", "olivetex", "blue2", "blue3", "plastic", "pyramid", "pdiag", "ncf", "lpurple", "icboard"]);
applyBoard();
(() => { const im = new Image(); im.onload = () => { document.documentElement.classList.add('tex'); applyBoard(); if (typeof renderThemes === 'function') renderThemes(); }; im.src = 'boards/thumb/wood.jpg'; })();
const PIECE_SETS = [["cburnett", "Classic"], ["merida", "Merida"], ["alpha", "Alpha"], ["california", "California"], ["cardinal", "Cardinal"], ["staunty", "Staunty"], ["maestro", "Maestro"], ["chessnut", "Chessnut"], ["companion", "Companion"], ["leipzig", "Leipzig"], ["fantasy", "Fantasy"], ["celtic", "Celtic"], ["spatial", "Spatial"], ["papercut", "Papercut"], ["pixel", "Pixel"], ["rhosgfx", "Retro"], ["shapes", "Shapes"], ["letter", "Letters"]];
function applyPieces() { const v = store.get('pieceSet', 'cburnett'); if (v === 'cburnett') delete document.documentElement.dataset.pieces; else document.documentElement.dataset.pieces = v; }
applyPieces();
function swatch(lt, dk, k) { if (k && TEXTURED.has(k) && document.documentElement.classList.contains('tex')) return `<i class="tx" style="background-image:url('boards/thumb/${k}.jpg')"></i>`; return `<i><b style="background:${lt}"></b><b style="background:${dk}"></b><b style="background:${dk}"></b><b style="background:${lt}"></b></i>`; }
function renderThemes() {
  const cur = store.get('boardTheme', 'walnut'), t = BOARD_THEMES.find(x => x[0] === cur) || BOARD_THEMES[0];
  $('sBoardCur').innerHTML = swatch(t[2], t[3], t[0]) + esc(t[1]);
  $('sBoards').innerHTML = BOARD_THEMES.filter(([k]) => !TEXTURED.has(k) || document.documentElement.classList.contains('tex')).map(([k, n, lt, dk]) => `<button data-b="${k}" class="${k === cur ? 'on' : ''}" aria-pressed="${k === cur}">${swatch(lt, dk, k)}${esc(n)}</button>`).join('');
  const pc = store.get('pieceSet', 'cburnett'), ps = PIECE_SETS.find(x => x[0] === pc) || PIECE_SETS[0];
  const prev = k => `<span class="pprev" data-pieces-preview="${k}"><i class="pc wn" style="${k === 'cburnett' ? '' : `background-image:url('pieces/${k}/wN.svg')`}"></i><i class="pc bq" style="${k === 'cburnett' ? '' : `background-image:url('pieces/${k}/bQ.svg')`}"></i></span>`;
  $('sPieceCur').innerHTML = prev(ps[0]) + esc(ps[1]);
  $('sPieces').innerHTML = PIECE_SETS.map(([k, n]) => `<button data-p="${k}" class="${k === pc ? 'on' : ''}" aria-pressed="${k === pc}">${prev(k)}${esc(n)}</button>`).join('');
}
renderThemes();
// extra piece sets are separate files: hide the picker where they aren't available
(() => { const im = new Image(); im.onerror = () => { $('pkPieces').classList.add('hidden'); if (store.get('pieceSet', 'cburnett') !== 'cburnett') { store.set('pieceSet', 'cburnett'); applyPieces(); } }; im.src = 'pieces/merida/wN.svg'; })();
$('sPieces').onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; store.set('pieceSet', b.dataset.p); applyPieces(); renderThemes(); };
$('sBoards').onclick = e => { const b = e.target.closest('[data-b]'); if (!b) return; store.set('boardTheme', b.dataset.b); applyBoard(); renderThemes(); };
$('sPremove').checked = store.get('premove', true); $('sPremove').onchange = e => store.set('premove', e.target.checked);
function backupData() { const data = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('ct_')) data[k] = localStorage.getItem(k); } } catch (e) {} return { app: 'jasithis-chess', v: 1, saved: new Date().toString(), data }; }
function bMsg(t, err) { $('bMsg').textContent = t; $('bMsg').className = 'msg ' + (err ? 'err' : 'ok'); }
$('bExport').onclick = () => {
  const txt = JSON.stringify(backupData()); const d = new Date(), name = `jasithis-chess-backup-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); bMsg(`Saved ${name} to your downloads.`); } catch (e) { bMsg('Couldn’t download here.', true); }
  if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
};
let pendingImport = null;
$('bImportBtn').onclick = () => $('bImport').click();
$('bImport').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try { const j = JSON.parse(await f.text()); if (j.app !== 'jasithis-chess' || !j.data) throw new Error('x'); pendingImport = j;
    const g = (() => { try { return JSON.parse(j.data.ct_games || '[]').length; } catch (_) { return 0; } })();
    $('bConfirmTxt').textContent = `Backup from ${j.saved || 'unknown date'} with ${g} game${g === 1 ? '' : 's'}. This replaces everything on this device.`; $('bConfirm').classList.remove('hidden'); bMsg('');
  } catch (err) { bMsg('That file isn’t a Jasithis Chess backup.', true); }
};
$('bNo').onclick = () => { pendingImport = null; $('bConfirm').classList.add('hidden'); };
$('bYes').onclick = () => {
  if (!pendingImport) return;
  try { const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('ct_')) ks.push(k); } ks.forEach(k => localStorage.removeItem(k)); for (const [k, v] of Object.entries(pendingImport.data)) if (k.startsWith('ct_')) localStorage.setItem(k, v); location.reload(); }
  catch (e) { bMsg('Couldn’t write to this browser’s storage.', true); }
};
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; $('bInstall').classList.remove('hidden'); $('bInstallHint').textContent = ''; });
$('bInstall').onclick = async () => { if (!installEvt) return; installEvt.prompt(); try { await installEvt.userChoice; } catch (e) {} installEvt = null; $('bInstall').classList.add('hidden'); };
if (/iPhone|iPad|iPod/.test(navigator.userAgent)) $('bInstallHint').textContent = 'On iPhone/iPad: tap Share, then “Add to Home Screen”.';
else if (window.matchMedia && matchMedia('(display-mode: standalone)').matches) $('bInstallHint').textContent = 'Running as an installed app — it works offline too.';
else $('bInstallHint').textContent = 'To install: use your browser’s “Install app” option (address bar icon or menu) on your hosted copy.';
try { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost') && window.top === window) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
$('sCoords').onchange = e => { settings.coords = e.target.checked; store.set('coords', settings.coords); board.set({ coords: settings.coords }); };

/* ======================================================================
   GAMES: import, review, fix
   ====================================================================== */
function resultFor(g) { if (g.result === '1/2-1/2' || g.result === '½-½') return 'draw'; if (g.result === '1-0') return g.userColor === 'w' ? 'win' : 'loss'; if (g.result === '0-1') return g.userColor === 'b' ? 'win' : 'loss'; return ''; }
function mergeGames(list) {
  let added = 0;
  for (const g of list) { const ex = games.find(x => x.id === g.id); if (ex) continue; games.push(g); added++; }
  games.sort((a, b) => (b.date || 0) - (a.date || 0));
  const keep = []; let un = 0; for (const g of games) { if (g.review || un < 60) { keep.push(g); if (!g.review) un++; } }
  games = keep.slice(0, 120); saveGames(); return added;
}
async function fetchCom(u) {
  const a = await fetchJSON(`https://api.chess.com/pub/player/${encodeURIComponent(u.toLowerCase())}/games/archives`);
  const arcs = a.archives || []; let list = [];
  for (let i = arcs.length - 1; i >= 0 && i >= arcs.length - 3 && list.length < 30; i--) { const m = await fetchJSON(arcs[i]); list = list.concat((m.games || []).slice().reverse()); }
  return list.filter(g => (g.rules === 'chess' || g.rules === 'chess960') && g.pgn).slice(0, 30).map(g => {
    const hdr = {}; g.pgn.replace(/\[(\w+)\s+"([^"]*)"\]/g, (_, k, v) => { hdr[k] = v; return ''; });
    const op = hdr.ECOUrl ? decodeURIComponent(hdr.ECOUrl.split('/').pop()).replace(/-/g, ' ').replace(/\s\d.*$/, '') : '';
    return { id: 'com:' + (g.uuid || g.url), src: 'chess.com', url: g.url, pgn: g.pgn, white: g.white.username, black: g.black.username, wElo: g.white.rating, bElo: g.black.rating,
      result: hdr.Result || '*', date: (g.end_time || 0) * 1000, tc: g.time_class, opening: op, userColor: g.white.username.toLowerCase() === u.toLowerCase() ? 'w' : 'b' };
  });
}
async function fetchLi(u) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 20000);
  let txt; try { const r = await fetch(`https://lichess.org/api/games/user/${encodeURIComponent(u)}?max=30&pgnInJson=true&opening=true`, { headers: { Accept: 'application/x-ndjson' }, signal: ctl.signal }); if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; } txt = await r.text(); } finally { clearTimeout(t); }
  return txt.split('\n').filter(Boolean).map(l => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(g => g && g.pgn && ['standard', 'chess960', 'fromPosition'].includes(g.variant)).map(g => {
    const wn = (g.players.white.user && g.players.white.user.name) || (g.players.white.aiLevel ? 'Stockfish ' + g.players.white.aiLevel : 'Anonymous');
    const bn = (g.players.black.user && g.players.black.user.name) || (g.players.black.aiLevel ? 'Stockfish ' + g.players.black.aiLevel : 'Anonymous');
    return { id: 'li:' + g.id, src: 'lichess', url: 'https://lichess.org/' + g.id, pgn: g.pgn, white: wn, black: bn, wElo: g.players.white.rating, bElo: g.players.black.rating,
      result: g.winner === 'white' ? '1-0' : g.winner === 'black' ? '0-1' : (['draw', 'stalemate'].includes(g.status) ? '1/2-1/2' : '*'), date: g.createdAt, tc: g.speed, opening: g.opening ? g.opening.name : '', userColor: wn.toLowerCase() === u.toLowerCase() ? 'w' : 'b' };
  });
}
async function importAll(loud) {
  const uc = store.get('uCom', ''), ul = store.get('uLi', ''); if (!uc && !ul) return { msg: 'Add a username first.', err: true };
  let added = 0; const errs = [];
  if (uc) try { added += mergeGames(await fetchCom(uc)); } catch (e) { console.error('chess.com import', e); errs.push(e.status === 404 ? `chess.com: no player “${uc}”.` : 'Couldn’t reach chess.com' + why(e) + '.'); }
  if (ul) try { added += mergeGames(await fetchLi(ul)); } catch (e) { console.error('lichess import', e); errs.push(e.status === 404 ? `Lichess: no player “${ul}”.` : 'Couldn’t reach Lichess' + why(e) + '.'); }
  store.set('lastImport', Date.now());
  if (errs.length && !added) return { msg: errs.join(' ') + (errs.some(x => x.startsWith('Couldn')) ? NET_HINT : ''), err: true };
  return { msg: `${added ? added + ' new game' + (added > 1 ? 's' : '') + ' imported.' : 'No new games.'}${errs.length ? ' ' + errs.join(' ') : ''}`, err: false, added };
}

const G = { view: 'list', g: null, pos: [], moves: [], evals: [], cls: [], cur: 0, token: 0, depth: 13 };
modes.games = {
  enter(arg) {
    $('gDepth').value = store.get('gDepth', '14');
    if (arg && arg.review) { const g = games.find(x => x.id === arg.review); if (g) return openReview(g); }
    if (arg && arg.fixGame) { const g = games.find(x => x.id === arg.fixGame); if (g) return openReview(g); }
    showList();
  },
  leave() { G.token++; eng.stop(); }
};
function view(v) { G.view = v; $('gList').classList.toggle('hidden', v !== 'list'); $('gReview').classList.toggle('hidden', v !== 'review'); $('gFix').classList.toggle('hidden', v !== 'fix'); }
function showList() {
  view('list'); G.token++; eng.stop();
  board.set({ fen: C.START, orient: 'w', movable: null, last: null, arrowList: [], marks: {} }); showEval(false); setNav(null); players('', '');
  const uc = store.get('uCom', ''), ul = store.get('uLi', '');
  $('gWho').textContent = uc || ul ? [uc && 'chess.com: ' + uc, ul && 'Lichess: ' + ul].filter(Boolean).join(' · ') : 'Set your usernames on Home.';
  renderGameList(); renderWeak($('gWeak'));
}
function renderGameList() {
  if (!games.length) { $('gItems').innerHTML = '<p class="note">No games yet. Import from chess.com or Lichess, or paste a PGN.</p>'; return; }
  $('gItems').innerHTML = games.map(g => {
    const oppN = g.userColor === 'w' ? g.black : g.white, oppE = g.userColor === 'w' ? g.bElo : g.wElo, res = resultFor(g);
    const d = g.date ? new Date(g.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    const acc = g.review ? `<span class="pill ${g.review.acc[g.userColor] >= 80 ? 'g' : g.review.acc[g.userColor] >= 65 ? 'y' : 'r'}">${g.review.acc[g.userColor]}%</span>` : '<span class="pill">Review</span>';
    return `<button class="item" data-id="${esc(g.id)}"><span class="pill ${res === 'win' ? 'g' : res === 'loss' ? 'r' : ''}">${res ? res[0].toUpperCase() + res.slice(1) : '–'}</span><div class="t"><b>vs ${esc(oppN)}${oppE ? ' (' + esc(oppE) + ')' : ''}</b><span>${esc([sideName(g.userColor), g.tc, g.opening, d, g.src].filter(Boolean).join(' · '))}</span></div>${acc}</button>`;
  }).join('');
}
$('gItems').onclick = e => { const b = e.target.closest('[data-id]'); if (b) { const g = games.find(x => x.id === b.dataset.id); if (g) openReview(g); } };
$('gCom').onclick = () => importOne('com');
$('gLi').onclick = () => importOne('li');
$('gDepth').onchange = e => store.set('gDepth', e.target.value);
async function importOne(which) {
  const u = store.get(which === 'com' ? 'uCom' : 'uLi', '') || prompt2(which); if (!u) return;
  $('gMsg').textContent = 'Fetching your games…'; $('gMsg').className = 'msg';
  try { const n = mergeGames(which === 'com' ? await fetchCom(u) : await fetchLi(u)); $('gMsg').textContent = n ? `${n} new game${n > 1 ? 's' : ''} imported.` : 'You’re up to date — no new games.'; $('gMsg').className = 'msg ok'; renderGameList(); }
  catch (e) { console.error('import', e); $('gMsg').textContent = (e.status === 404 ? `No player called “${u}”.` : `Couldn’t reach ${which === 'com' ? 'chess.com' : 'Lichess'}${why(e)}.` + NET_HINT); $('gMsg').className = 'msg err'; }
}
function prompt2(which) { go('home'); $(which === 'com' ? 'uCom' : 'uLi').focus(); toast('Add your username, then press Save.'); return null; }
$('gPaste').onclick = () => {
  const txt = $('gPgn').value.trim(); if (!txt) return; let n = 0, err = '';
  for (const part of C.splitPgns(txt)) {
    const p = C.parsePgn(part); if (!p.moves.length) { err = p.error || 'Couldn’t read that PGN.'; continue; }
    const h = p.headers; n += mergeGames([{ id: 'pgn:' + Date.now() + ':' + n, src: 'pasted', pgn: part, white: h.White || 'White', black: h.Black || 'Black', wElo: h.WhiteElo, bElo: h.BlackElo, result: h.Result || '*', date: Date.now() - n, tc: h.TimeControl ? '' : '', opening: h.Opening || '', userColor: $('gSide').value }]);
  }
  $('gMsg').textContent = n ? `Added ${n} game${n > 1 ? 's' : ''}.` : err; $('gMsg').className = 'msg ' + (n ? 'ok' : 'err'); $('gPgn').value = ''; renderGameList();
};

const termOf = fen => { const s = C.stateOf(fen); return s === 'mate' ? 'mate' : s ? 'draw' : null; };
const wpStm = ev => !ev ? 50 : ev.term === 'mate' ? 0 : ev.term === 'draw' ? 50 : C.winPct(ev);
function classify() {
  G.cls = [null]; const acc = { w: [], b: [] }, cnt = { w: { inacc: 0, mist: 0, blun: 0 }, b: { inacc: 0, mist: 0, blun: 0 } };
  for (let i = 1; i < G.pos.length; i++) {
    const a = G.evals[i - 1], b = G.evals[i]; if (!a || !b) { G.cls.push(null); continue; }
    const mover = G.pos[i - 1].split(' ')[1];
    const before = wpStm(a), after = 100 - wpStm(b), loss = Math.max(0, before - after);
    let c = G.moves[i - 1].uci === a.best ? 'best' : loss >= 30 ? 'blun' : loss >= 20 ? 'mist' : loss >= 10 ? 'inacc' : 'good';
    if (c !== 'best' && c !== 'good' && before < 3) c = 'good';
    if (cnt[mover][c] != null) cnt[mover][c]++;
    acc[mover].push(Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669)));
    const prv = G.cls[i - 1], miss = !!(prv && prv.mover !== mover && ['mist', 'blun'].includes(prv.c) && ['inacc', 'mist', 'blun'].includes(c) && before >= 60);
    G.cls.push({ c, loss, before, after, mover, miss });
  }
  const mean = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null;
  return { acc: { w: mean(acc.w), b: mean(acc.b) }, cnt };
}
async function openReview(g) {
  view('review'); G.g = g; const tok = ++G.token;
  const p = C.parsePgn(g.pgn); if (!p.moves.length) { $('rCoach').textContent = p.error || 'Couldn’t read this game.'; return; }
  C.R.v960 = p.v960; G.v960 = p.v960;
  G.moves = p.moves; G.pos = [p.start].concat(p.moves.map(m => m.fen)); G.cur = 0;
  G.depth = +$('gDepth').value;
  $('rTitle').textContent = `${g.white}${g.wElo ? ' (' + g.wElo + ')' : ''} vs ${g.black}${g.bElo ? ' (' + g.bElo + ')' : ''} · ${g.result === '1/2-1/2' ? '½–½' : g.result}`;
  $('rSub').textContent = [g.opening, g.tc, g.date ? new Date(g.date).toLocaleDateString() : '', `You: ${sideName(g.userColor)}`].filter(Boolean).join(' · ');
  if (g.url) { $('rLink').href = g.url; $('rLink').textContent = 'Open on ' + g.src + ' ↗'; } else { $('rLink').removeAttribute('href'); $('rLink').textContent = ''; }
  $('rWName').textContent = g.white + (g.userColor === 'w' ? ' (you)' : ''); $('rBName').textContent = g.black + (g.userColor === 'b' ? ' (you)' : '');
  board.set({ fen: G.pos[0], orient: g.userColor, movable: null, last: null, arrowList: [], marks: {} }); showEval(true);
  players(`<b>${esc(g.userColor === 'w' ? g.black : g.white)}</b>`, `<b>${esc(g.userColor === 'w' ? g.white : g.black)}</b>`);
  setNav({ first: () => rGo(0), back: () => rGo(G.cur - 1), fwd: () => rGo(G.cur + 1), last: () => rGo(G.pos.length - 1), flip: () => { board.set({ orient: board.orient === 'w' ? 'b' : 'w' }); rGo(G.cur); } });
  if (g.review && g.review.v === 2 && g.review.depth >= G.depth && g.review.evals.length === G.pos.length) {
    G.evals = g.review.evals.map(e => ({ cp: e[0], mate: e[1], best: e[2], term: e[3], pv: e[4] || null }));
    $('rProg').classList.add('hidden'); finishReview(false); return;
  }
  G.evals = []; G.cls = []; $('rProg').classList.remove('hidden'); $('rSummary').classList.add('hidden');
  renderReviewMoves(); $('rCoach').textContent = 'Stockfish is going through your game…';
  for (let i = 0; i < G.pos.length; i++) {
    if (tok !== G.token) return;
    const f = G.pos[i], t = termOf(f);
    if (t) G.evals[i] = { term: t, cp: t === 'draw' ? 0 : null, mate: null, best: null };
    else { const r = await eng.search(f, { depth: G.depth, chess960: G.v960 }); if (tok !== G.token) return; const l = r.lines[0]; G.evals[i] = l ? { cp: l.cp, mate: l.mate, best: r.best } : { cp: 0, mate: null, best: r.best }; }
    $('rBar').style.width = Math.round((i + 1) / G.pos.length * 100) + '%';
    $('rProgTxt').textContent = `Analysing move ${Math.ceil((i + 1) / 2)} of ${Math.ceil(G.pos.length / 2)} (depth ${G.depth})`;
  }
  // double-check every flagged move with a deeper search before labelling it
  classify(); const vd = Math.min(G.depth + 6, 24), flag = [];
  for (let i = 1; i < G.pos.length; i++) { const c = G.cls[i]; if (c && ['inacc', 'mist', 'blun'].includes(c.c)) flag.push(i); }
  const todo = [...new Set(flag.flatMap(i => [i - 1, i]))].filter(k => !G.evals[k].term);
  for (let n = 0; n < todo.length; n++) {
    if (tok !== G.token) return; const k = todo[n];
    const r = await eng.search(G.pos[k], { depth: vd, chess960: G.v960 }); if (tok !== G.token) return;
    const l = r.lines[0]; if (l && !r.error) G.evals[k] = { cp: l.cp, mate: l.mate, best: r.best || G.evals[k].best, pv: l.pv.slice(0, 10) };
    $('rBar').style.width = Math.round((n + 1) / todo.length * 100) + '%'; $('rProgTxt').textContent = `Double-checking ${flag.length} key moment${flag.length > 1 ? 's' : ''} (depth ${vd})`;
  }
  $('rProg').classList.add('hidden');
  finishReview(true);
}
function finishReview(fresh) {
  const g = G.g, s = classify();
  G.why = []; const tags = [];
  for (let i = 1; i < G.pos.length; i++) {
    const c = G.cls[i]; if (!c || !['inacc', 'mist', 'blun'].includes(c.c) || G.v960) continue;
    try {
      const a = G.evals[i - 1], b = G.evals[i];
      const x = C.explain({ fen: G.pos[i - 1], played: G.moves[i - 1].uci, best: a.best, pvBest: a.pv, pvAfter: b.pv || (b.best ? [b.best] : []), evalAfter: b.term ? {} : { cp: b.cp, mate: b.mate }, evalBefore: { cp: a.cp, mate: a.mate } });
      G.why[i] = x.why; tags.push({ i, themes: x.themes, phase: x.phase, mover: c.mover, cls: c.c });
    } catch (e) {}
  }
  G.book = bookCheck(G.moves, g.userColor, G.pos[0]);
  g.review = { v: 2, depth: G.depth, evals: G.evals.map(e => [e.cp, e.mate, e.best, e.term || null, e.pv || null]), acc: s.acc, cnt: s.cnt, tags, book: G.book };
  saveGames();
  if (fresh) { // save the user's mistakes for later practice
    for (let i = 1; i < G.pos.length; i++) {
      const c = G.cls[i]; if (!c || c.mover !== g.userColor || !['mist', 'blun', 'inacc'].includes(c.c)) continue;
      const id = g.id + '#' + i; if (deck.find(d => d.id === id)) continue;
      const best = G.evals[i - 1].best; if (!best) continue;
      deck.push({ id, fen: G.pos[i - 1], best, bestSan: sanOf(G.pos[i - 1], best), played: G.moves[i - 1].uci, playedSan: G.moves[i - 1].san, cls: c.c, before: c.before, v960: !!G.v960, why: G.why[i] || '', themes: (tags.find(t => t.i === i) || {}).themes || [], label: `vs ${g.userColor === 'w' ? g.black : g.white}, move ${moveNo(G.pos[i - 1])}`, box: 0, due: C.dayNum() });
    }
    saveDeck();
  }
  $('rSummary').classList.remove('hidden');
  const lab = { inacc: ['Inaccuracy', 'y', '?!'], mist: ['Mistake', 'y', '?'], blun: ['Blunder', 'r', '??'] };
  for (const side of ['w', 'b']) {
    $(side === 'w' ? 'rWAcc' : 'rBAcc').textContent = s.acc[side] == null ? '–' : s.acc[side] + '%';
    $(side === 'w' ? 'rWCnt' : 'rBCnt').innerHTML = ['inacc', 'mist', 'blun'].map(k => `<span class="pill ${lab[k][1]}">${s.cnt[side][k]} ${lab[k][2]}</span>`).join('');
  }
  rKeys();
  const mine = G.cls.filter(c => c && c.mover === g.userColor && ['mist', 'blun', 'inacc'].includes(c.c)).length;
  $('rFix').textContent = mine ? `Fix my ${mine} mistake${mine > 1 ? 's' : ''}` : 'No mistakes to fix'; $('rFix').disabled = !mine; $('rNext').disabled = !mine;
  renderBook(); drawGraph(); renderReviewMoves(); rGo(0);
}
function renderBook() {
  const b = G.book, el = $('rBook');
  if (!b) { el.innerHTML = '<span class="note">This game didn’t start with one of the openings in your course.</span>'; return; }
  let t = `<span class="k">${esc(b.name)}</span>: you were in book for ${Math.ceil(b.depth / 2)} move${b.depth > 2 ? 's' : ''}. `;
  if (b.who === 'you') t += `At move ${b.devMove} you played <span class="k">${esc(b.played)}</span> — the book move is <span class="k">${esc(b.book.join(' or '))}</span>.`;
  else if (b.who === 'opp') t += `Then your opponent left your prep with <span class="k">${esc(b.played)}</span> at move ${b.devMove} — from here it’s about principles.`;
  else t += 'You played the whole line. 👍'.replace(' 👍', '');
  el.innerHTML = t + (b.lineId ? ` <button id="rDrill" data-l="${esc(b.lineId)}">Drill this line</button>` : '');
}
$('rBook').onclick = e => { const b = e.target.closest('#rDrill'); if (b) go('openings', { drill: b.dataset.l }); };
function drawGraph() {
  const s = $('rGraphSvg'), box = $('rGraph'); const W = box.clientWidth || 400, H = box.clientHeight || 110, n = G.pos.length;
  if (n < 2) { s.innerHTML = ''; return; }
  const x = i => i / (n - 1) * W, y = i => { const e = G.evals[i]; const sc = e.term === 'mate' ? { mate: G.pos[i].split(' ')[1] === 'w' ? -1 : 1 } : e.term === 'draw' ? { cp: 0 } : C.whitePov(e, G.pos[i]); return H - C.winPct(sc) / 100 * H; };
  let d = `M0,${H} `; for (let i = 0; i < n; i++) d += `L${x(i).toFixed(1)},${y(i).toFixed(1)} `; d += `L${W},${H} Z`;
  let dots = ''; for (let i = 1; i < n; i++) { const c = G.cls[i]; if (c && (c.c === 'mist' || c.c === 'blun')) dots += `<circle cx="${x(i)}" cy="${y(i)}" r="4" fill="${c.c === 'blun' ? '#d0453a' : '#e06a1b'}"/>`; }
  s.setAttribute('viewBox', `0 0 ${W} ${H}`);
  s.innerHTML = `<path d="${d}" fill="#f4f1ea" stroke="#999" stroke-width="1"/><line x1="0" x2="${W}" y1="${H / 2}" y2="${H / 2}" stroke="#888" stroke-dasharray="3 3" opacity=".6"/>${dots}<line id="rCursor" x1="${x(G.cur)}" x2="${x(G.cur)}" y1="0" y2="${H}" stroke="#3a7bd5" stroke-width="2"/>`;
  box.style.background = '#3a3633';
}
$('rGraph').onclick = e => { const r = $('rGraph').getBoundingClientRect(); rGo(Math.round((e.clientX - r.left) / r.width * (G.pos.length - 1))); };
new ResizeObserver(() => { if (G.view === 'review' && G.evals.length === G.pos.length && G.pos.length) drawGraph(); }).observe($('rGraph'));
function renderReviewMoves() {
  const fp = G.pos[0].split(' '); let n = +fp[5] || 1, w = fp[1] === 'w', h = '';
  for (let i = 1; i < G.pos.length; i++) {
    if (w) h += `<span class="n">${n}.</span>`; else if (i === 1) h += `<span class="n">${n}…</span>`;
    const c = G.cls[i], cc = c && ['inacc', 'mist', 'blun'].includes(c.c) ? ' c-' + c.c : '', sym = c ? { inacc: '?!', mist: '?', blun: '??' }[c.c] || '' : '';
    h += `<a data-i="${i}" class="${i === G.cur ? 'on' : ''}${cc}">${esc(G.moves[i - 1].san)}${sym}</a> `; if (!w) n++; w = !w;
  }
  $('rMoves').innerHTML = h; showMove($('rMoves'));
}
$('rMoves').onclick = e => { const a = e.target.closest('a'); if (a) rGo(+a.dataset.i); };
function rGo(i) {
  if (!G.pos.length) return; i = Math.max(0, Math.min(G.pos.length - 1, i)); if (i === G.cur + 1 && G.moves[i - 1]) C.moveSound(G.moves[i - 1], G.pos[i - 1].split(' ')[1] !== G.g.userColor); G.cur = i;
  const mv = i ? G.moves[i - 1] : null; const arrows = [];
  const e = G.evals[i];
  if (e) setBar(e.term === 'mate' ? { mate: G.pos[i].split(' ')[1] === 'w' ? -1 : 1 } : e.term === 'draw' ? { cp: 0 } : C.whitePov(e, G.pos[i]));
  let txt = i ? '' : 'Starting position. Step forward with ▶ or the arrow keys.';
  if (i && G.cls[i]) {
    const c = G.cls[i], pe = G.evals[i - 1], name = { best: 'Best move', good: 'Good move', inacc: 'Inaccuracy', mist: 'Mistake', blun: 'Blunder' }[c.c];
    const who = c.mover === G.g.userColor ? 'You' : (c.mover === 'w' ? G.g.white : G.g.black);
    txt = `<span class="k">${moveNo(G.pos[i - 1])} ${esc(mv.san)}</span> — ${c.miss ? 'Missed chance' : name}. <span class="note">${esc(who)} · win chance ${Math.round(c.before)}% → ${Math.round(c.after)}%</span>`;
    if (c.miss) txt += '<br><span class="note">Your opponent had just made a mistake, and this move let them off the hook.</span>';
    if (pe.best && c.c !== 'best') {
      const bm = C.uciMove(G.pos[i - 1], pe.best); txt += `<br>Best was <span class="k">${esc(sanOf(G.pos[i - 1], pe.best))}</span>.`;
      if (bm) arrows.push({ from: bm.from, to: bm.castle ? bm.kdest : bm.to, color: '#2f9e55', w: 16, op: .85 });
    }
    if (G.evals[i].best && i < G.pos.length) { const nb = C.uciMove(G.pos[i], G.evals[i].best); if (nb && ['mist', 'blun'].includes(c.c)) { arrows.push({ from: nb.from, to: nb.castle ? nb.kdest : nb.to, color: '#d0453a', w: 12, op: .6 }); txt += ` <span class="note">Red arrow: the reply that punishes it.</span>`; } }
  } else if (i && !G.cls[i]) txt = `<span class="k">${moveNo(G.pos[i - 1])} ${esc(mv.san)}</span>`;
  if (i && G.why && G.why[i]) txt += `<div class="why">${esc(G.why[i])}</div>`;
  const t = termOf(G.pos[i]); if (t) txt += `<br>${t === 'mate' ? 'Checkmate.' : 'Draw.'}`;
  $('rCoach').innerHTML = txt;
  board.set({ fen: G.pos[i], last: mv ? [mv.from, mv.to] : null }); board.arrows(arrows);
  { const top = board.orient === 'w' ? 'b' : 'w', nm = c => c === 'w' ? G.g.white : G.g.black; players(`<span><b>${esc(nm(top))}</b>${C.materialHtml(G.pos[i], top)}</span>`, `<span><b>${esc(nm(board.orient))}</b>${C.materialHtml(G.pos[i], board.orient)}</span>`); }
  const cs = $('rCursor'); if (cs) { const W = $('rGraph').clientWidth; const x = i / Math.max(1, G.pos.length - 1) * W; cs.setAttribute('x1', x); cs.setAttribute('x2', x); }
  for (const a of $('rMoves').querySelectorAll('a')) a.classList.toggle('on', +a.dataset.i === i);
  showMove($('rMoves'));
}
$('rBack').onclick = () => showList();
function rKeys() {
  const ks = []; for (let i = 1; i < G.cls.length; i++) { const c = G.cls[i]; if (c && c.loss >= 15) ks.push({ i, c }); }
  ks.sort((a, b) => b.c.loss - a.c.loss); const top = ks.slice(0, 4).sort((a, b) => a.i - b.i);
  const missed = G.cls.filter(c => c && c.miss && c.mover === G.g.userColor).length;
  $('rKeys').innerHTML = top.length ? '<span class="note">Turning points:</span> ' + top.map(k => `<button data-k="${k.i}" class="${k.c.mover === G.g.userColor ? 'warnb' : ''}">${moveNo(G.pos[k.i - 1])} ${esc(G.moves[k.i - 1].san)}${k.c.miss ? ' (missed chance)' : ''} <span class="note">${Math.round(k.c.before)}→${Math.round(k.c.after)}%</span></button>`).join('') + (missed ? ` <span class="pill r">${missed} missed chance${missed > 1 ? 's' : ''}</span>` : '') : '';
}
$('rKeys').onclick = e => { const b = e.target.closest('[data-k]'); if (b) rGo(+b.dataset.k); };
$('rPlayHere').onclick = () => { if (G.v960) return toast('Play from here is for standard chess only.'); const f = G.pos[G.cur]; if (C.stateOf(f)) return toast('The game is already over at this move.'); go('play', { fen: f, me: G.g.userColor }); };
$('rSaveLine').onclick = () => { if (G.v960 || G.pos[0] !== C.START) return toast('Only games from the normal starting position can be saved.'); const n = Math.max(2, Math.min(G.cur || 16, 24)); const sans = G.moves.slice(0, n).map(m => m.san.replace(/[+#]/g, '')); const l = addMyLine(`${G.g.opening || 'My line'} (vs ${G.g.userColor === 'w' ? G.g.black : G.g.white})`, G.g.userColor, sans); toast(`Saved the first ${n} half-moves to My repertoire.`); };
$('rNext').onclick = () => { for (let k = 1; k <= G.pos.length; k++) { const i = (G.cur + k) % G.pos.length; const c = G.cls[i]; if (c && c.mover === G.g.userColor && ['inacc', 'mist', 'blun'].includes(c.c)) { rGo(i); return; } } };
$('rAnalyze').onclick = () => go('analyze', { pgn: G.g.pgn, cur: G.cur, flip: G.g.userColor === 'b' });
$('rFix').onclick = () => startFix();

/* ---- fix my mistakes ---- */
const F = { items: [], i: 0, tries: 0, done: false, busy: false };
function startFix() {
  F.items = []; for (let i = 1; i < G.pos.length; i++) { const c = G.cls[i]; if (c && c.mover === G.g.userColor && ['inacc', 'mist', 'blun'].includes(c.c)) F.items.push(i); }
  if (!F.items.length) return; F.i = 0; view('fix'); setNav(null); fixShow();
}
function fixShow() {
  const ply = F.items[F.i], fen = G.pos[ply - 1], c = G.cls[ply], prev = ply > 1 ? G.moves[ply - 2] : null;
  F.tries = 0; F.done = false; F.busy = false;
  $('fCount').textContent = `${F.i + 1} / ${F.items.length}`;
  $('fTitle').textContent = `Move ${moveNo(fen)} — find a better move`;
  $('fCoach').innerHTML = `In the game you played <span class="k">${esc(G.moves[ply - 1].san)}</span> (${{ inacc: 'inaccuracy', mist: 'mistake', blun: 'blunder' }[c.c]}, win chance ${Math.round(c.before)}% → ${Math.round(c.after)}%). What’s stronger?`;
  $('fNext').classList.add('hidden'); for (const id of ['fHint', 'fShow', 'fSkip']) $(id).disabled = false;
  board.set({ fen, last: prev ? [prev.from, prev.to] : null, movable: G.g.userColor, marks: {}, arrowList: [], onMove: mv => fixMove(mv) });
  setBar(C.whitePov(G.evals[ply - 1], fen));
}
/* shared: is this move good enough? returns {ok, alt, msg} */
async function judge(fen, r, best, bestWin, v960) {
  if (r.uci === best || (best && r.uci === best.slice(0, 4) && !best[4])) return { ok: true };
  if (C.stateOf(r.fen) === 'mate') return { ok: true, alt: true };
  const res = await eng.search(r.fen, { depth: 14, chess960: v960 });
  if (res.cancelled || res.error || !res.lines[0]) return { ok: false, unknown: true };
  const userWin = 100 - C.winPct(res.lines[0]);
  if (bestWin == null) { const rb = await eng.search(fen, { depth: 14, chess960: v960 }); bestWin = rb.lines[0] ? C.winPct(rb.lines[0]) : 50; }
  if (bestWin - userWin <= 6 || (userWin >= 90 && bestWin >= 90)) return { ok: true, alt: true, userWin };
  return { ok: false, userWin, reply: res.best };
}
async function fixMove(mv) {
  if (F.done || F.busy) return;
  const ply = F.items[F.i], fen = G.pos[ply - 1], best = G.evals[ply - 1].best, r = C.applyMove(fen, mv); if (!r) return;
  board.set({ fen: r.fen, last: [r.from, r.to], movable: null });
  if (r.uci === G.moves[ply - 1].uci) { $('fCoach').innerHTML = 'That’s the move from the game — look for something better.'; return fixRetry(fen); }
  F.busy = true; $('fCoach').innerHTML = 'Checking…';
  const j = await judge(fen, r, best, wpStm(G.evals[ply - 1]), G.v960); F.busy = false;
  if (cur !== 'games' || G.view !== 'fix') return;
  if (j.ok) {
    F.done = true; C.sound('good'); board.flash(r.to, 'good', 900);
    $('fCoach').innerHTML = (j.alt ? `<span class="k">${esc(r.san)}</span> works too — nice. ` : `<span class="k">${esc(r.san)}</span> — exactly right! `) + (j.alt ? `Stockfish’s top choice was <span class="k">${esc(sanOf(fen, best))}</span>.` : '');
    if (G.why && G.why[ply]) $('fCoach').innerHTML += `<div class="why">Your game move: ${esc(G.why[ply])}</div>`;
    deckResult(G.g.id + '#' + ply, F.tries === 0); fixDone();
  } else {
    C.sound('bad'); board.flash(r.to, 'bad', 900); F.tries++;
    const reply = j.reply ? ` Stockfish answers with <span class="k">${esc(sanOf(r.fen, j.reply))}</span>.` : '';
    if (F.tries >= 3) { revealFix(); return; }
    $('fCoach').innerHTML = (j.unknown ? 'Couldn’t check that one.' : `<span class="k">${esc(r.san)}</span> isn’t better (win chance ${Math.round(j.userWin)}%).${reply}`) + ' Try again.';
    fixRetry(fen);
  }
}
function fixRetry(fen) { setTimeout(() => { if (!F.done && G.view === 'fix') board.set({ fen, movable: G.g.userColor }); }, 1100); }
function revealFix() {
  const ply = F.items[F.i], fen = G.pos[ply - 1], best = G.evals[ply - 1].best; if (!best) return;
  F.done = true; const r = C.playUci(fen, best);
  board.set({ fen: r.fen, last: [r.from, r.to], movable: null }); board.flash(r.to, 'hint', 1200);
  $('fCoach').innerHTML = `The move was <span class="k">${esc(r.san)}</span>. It’s saved in <b>My mistakes</b> — it’ll come back for another try.` + (G.why && G.why[ply] ? `<div class="why">Your game move: ${esc(G.why[ply])}</div>` : '');
  deckResult(G.g.id + '#' + ply, false); fixDone();
}
function fixDone() { for (const id of ['fHint', 'fShow', 'fSkip']) $(id).disabled = true; $('fNext').classList.remove('hidden'); $('fNext').textContent = F.i + 1 < F.items.length ? 'Next ▶' : 'Finish'; }
$('fHint').onclick = () => { const ply = F.items[F.i], m = C.uciMove(G.pos[ply - 1], G.evals[ply - 1].best); if (m) { board.marks = { [m.from]: 'hint' }; board.render(); F.tries = Math.max(F.tries, 1); $('fCoach').innerHTML += '<br><span class="note">Hint: move the highlighted piece.</span>'; } };
$('fShow').onclick = () => revealFix();
$('fSkip').onclick = () => { F.i++; if (F.i >= F.items.length) { view('review'); setNav({ first: () => rGo(0), back: () => rGo(G.cur - 1), fwd: () => rGo(G.cur + 1), last: () => rGo(G.pos.length - 1), flip: () => { board.set({ orient: board.orient === 'w' ? 'b' : 'w' }); } }); board.set({ movable: null, onMove: null, marks: {} }); rGo(G.cur); } else fixShow(); };
$('fNext').onclick = () => $('fSkip').onclick();
$('fBack').onclick = () => { F.i = F.items.length; $('fSkip').onclick(); };
function deckResult(id, ok) {
  const d = deck.find(x => x.id === id); if (!d) return;
  d.box = ok ? Math.min(BOX.length - 1, d.box + 1) : 0; d.due = C.dayNum() + (ok ? BOX[d.box] : 1); d.seen = (d.seen || 0) + 1; saveDeck();
}

/* ---- weakness report ---- */
function weakReport() {
  const counts = {}, phases = { opening: 0, middlegame: 0, endgame: 0 }; let games = 0, dev = 0, mistakes = 0;
  for (const g of games_()) {
    const r = g.review; if (!r || r.v !== 2) continue; games++;
    if (r.book && r.book.who === 'you') dev++;
    for (const t of r.tags || []) { if (t.mover !== g.userColor) continue; mistakes++; phases[t.phase] = (phases[t.phase] || 0) + 1; for (const k of t.themes) if (C.THEME_INFO[k]) counts[k] = (counts[k] || 0) + (t.cls === 'blun' ? 2 : 1); }
  }
  const themes = Object.entries(counts).map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n);
  return { themes, phases, games, dev, mistakes };
}
function games_() { return games; }
function renderWeak(el) {
  if (!el) return; const w = weakReport();
  if (!w.games) { el.innerHTML = '<h2><span>Your weak spots</span></h2><p class="note" style="margin:0">Review a few of your games and this fills in with the patterns behind your mistakes — and puzzles to fix them.</p>'; return; }
  const max = Math.max(1, ...w.themes.map(t => t.n));
  const rows = w.themes.slice(0, 6).map(t => { const inf = C.THEME_INFO[t.k]; return `<div class="wk"><div class="wkh"><b>${esc(inf.label)}</b><button data-a="${inf.angle}">Train</button></div><div class="bar"><i style="width:${Math.round(t.n / max * 100)}%"></i></div><span class="note">${esc(inf.tip)}</span></div>`; }).join('');
  const ph = w.phases, tot = Math.max(1, ph.opening + ph.middlegame + ph.endgame);
  el.innerHTML = `<h2><span>Your weak spots</span><span class="note">${w.games} game${w.games > 1 ? 's' : ''} · ${w.mistakes} mistake${w.mistakes === 1 ? '' : 's'}</span></h2>${rows || '<p class="note">No mistakes found yet — nice.</p>'}
    <div class="note" style="margin-top:8px">Where they happen: opening ${Math.round(ph.opening / tot * 100)}% · middlegame ${Math.round(ph.middlegame / tot * 100)}% · endgame ${Math.round(ph.endgame / tot * 100)}%${w.dev ? ` · you left your opening book early in ${w.dev} game${w.dev > 1 ? 's' : ''}` : ''}</div>`;
  el.onclick = e => { const b = e.target.closest('[data-a]'); if (b) go('puzzles', { src: 'lichess', theme: b.dataset.a }); };
}

/* ---- opening book check ---- */
const TRIE = { w: { c: {}, ids: [] }, b: { c: {}, ids: [] } };
for (const x of LINES_()) { let n = TRIE[x.side]; for (const m of x.moves) { n = n.c[m] = n.c[m] || { c: {}, ids: [] }; n.ids.push(x.line.id); } }
function LINES_() { const out = []; for (const c of D.OPENINGS) for (const l of c.lines) { const moves = []; l.moves.replace(/\{[^}]*\}/g, ' ').split(/\s+/).forEach(t => { t = t.replace(/^\d+\.(\.\.)?/, ''); if (t) moves.push(t); }); out.push({ course: c, line: l, side: l.side || c.side, moves }); } return out; }
function bookCheck(moves, me, start) {
  if (start !== C.START) return null;
  const clean = s => s.replace(/[+#!?]/g, '');
  let n = TRIE[me], k = 0, last = null;
  for (; k < moves.length; k++) {
    const san = moves[k].san, key = Object.keys(n.c).find(m => clean(m) === clean(san));
    if (!key) break; n = n.c[key]; last = n;
  }
  if (!last || k < 1) return null;
  const id = last.ids[0], x = LINES_().find(l => l.line.id === id);
  const mover = k % 2 === 0 ? 'w' : 'b';
  const multi = new Set(last.ids.map(id => (LINES_().find(l => l.line.id === id) || { course: {} }).course.id)).size > 1;
  const r = { name: multi ? 'Your opening book' : `${x.course.name} — ${x.line.name}`, lineId: id, depth: k, devMove: Math.floor(k / 2) + 1 + (mover === 'b' ? '…' : '.'), played: k < moves.length ? moves[k].san : '', book: Object.keys(n.c), who: '' };
  if (k >= moves.length || !Object.keys(n.c).length) r.who = 'done';
  else r.who = mover === me ? 'you' : 'opp';
  return r;
}

/* ======================================================================
   PUZZLES
   ====================================================================== */
const THEMES = [['mix', 'Mix'], ['mateIn1', 'Mate in 1'], ['mateIn2', 'Mate in 2'], ['mateIn3', 'Mate in 3'], ['fork', 'Fork'], ['pin', 'Pin'], ['skewer', 'Skewer'], ['discoveredAttack', 'Discovered attack'], ['hangingPiece', 'Hanging piece'], ['backRankMate', 'Back-rank mate'], ['sacrifice', 'Sacrifice'], ['deflection', 'Deflection'], ['attraction', 'Attraction'], ['trappedPiece', 'Trapped piece'], ['promotion', 'Promotion'], ['defensiveMove', 'Defensive move'], ['quietMove', 'Quiet move'], ['kingsideAttack', 'Kingside attack'], ['opening', 'Opening'], ['middlegame', 'Middlegame'], ['endgame', 'Endgame'], ['rookEndgame', 'Rook endgame'], ['short', 'Short (2 moves)'], ['long', 'Long (3+ moves)']];
$('zTheme').innerHTML = THEMES.map(t => `<option value="${t[0]}">${t[1]}</option>`).join('');
const Z = { src: store.get('zsrc', 'lichess'), p: null, step: 0, fen: '', failed: false, done: false, hinted: false, next: null, busy: false, tok: 0 };
modes.puzzles = {
  enter(arg) { Z.lesson = arg && arg.lesson ? arg.lesson : null; if (arg && arg.src) Z.src = arg.src; if (arg && arg.theme) { store.set('ztheme', arg.theme); Z.next = null; } $('zTheme').value = store.get('ztheme', 'mix'); $('zDiff').value = store.get('zdiff', 'normal'); zTabs(); zLoad(); },
  leave() { Z.tok++; eng.stop(); stormStop(); }
};
function zTabs() { for (const b of $('zSrc').children) b.classList.toggle('on', b.dataset.s === Z.src); $('zOpts').classList.toggle('hidden', Z.src !== 'lichess'); for (const id of ['zHint', 'zSol', 'zAn']) $(id).classList.toggle('hidden', Z.src === 'storm'); store.set('zsrc', Z.src); zStats(); }
$('zSrc').onclick = e => { const b = e.target.closest('button'); if (b) { stormStop(); Z.lesson = null; Z.src = b.dataset.s; Z.next = null; zTabs(); zLoad(); } };
$('zTheme').onchange = e => { store.set('ztheme', e.target.value); Z.next = null; zLoad(); };
$('zDiff').onchange = e => { store.set('zdiff', e.target.value); Z.next = null; zLoad(); };
function zStats() {
  $('zRating').textContent = 'Your rating ' + Math.round(pz.rating); $('zStreak').textContent = 'Streak ' + pz.streak;
  $('zHist').innerHTML = pz.hist.slice(-16).map(h => `<span class="pill ${h.ok ? 'g' : 'r'}">${h.ok ? '✓' : '✗'} ${h.r || ''}</span>`).join('') || '<span class="note">Nothing yet.</span>';
}
async function fetchLiPuzzle(dfo, tho) {
  const th = tho || $('zTheme').value, df = dfo || $('zDiff').value;
  let j; try { j = await fetchJSON(`https://lichess.org/api/puzzle/next?difficulty=${df}${th !== 'mix' ? '&angle=' + th : ''}`); }
  catch (e) { if (e.name === 'AbortError' || e.status == null) throw e; j = await fetchJSON('https://lichess.org/api/puzzle/daily'); }
  const p = C.parsePgn(j.game.pgn); const pos = [p.start].concat(p.moves.map(m => m.fen)); const sol = j.puzzle.solution;
  let k = -1; const pref = (j.puzzle.initialPly != null) ? j.puzzle.initialPly + 1 : pos.length - 1;
  for (const cand of [pref, pos.length - 1, pos.length - 2]) if (cand >= 0 && cand < pos.length && C.uciMove(pos[cand], sol[0])) { k = cand; break; }
  if (k < 0) throw new Error('bad puzzle');
  return { src: 'lichess', id: j.puzzle.id, fen: pos[k], setup: k > 0 ? { fen: pos[k - 1], mv: p.moves[k - 1] } : null, moves: sol, rating: j.puzzle.rating, themes: j.puzzle.themes || [], url: 'https://lichess.org/training/' + j.puzzle.id };
}
async function zLoad() {
  const tok = ++Z.tok; Z.p = null; $('zRetry').classList.add('hidden');
  $('zTitle').textContent = 'Loading puzzle…'; $('zCoach').textContent = ''; $('zThemes').textContent = ''; $('zPRating').textContent = '';
  board.set({ movable: null, marks: {}, arrowList: [], onMove: mv => zMove(mv) });
  let p = null;
  if (Z.src === 'storm') {
    $('zNext').textContent = S.on ? 'Skip' : 'Start storm';
    if (!S.on) { $('zTitle').textContent = 'Puzzle Storm'; $('zCoach').innerHTML = `Solve as many puzzles as you can in 3 minutes. They start easy and get harder. A wrong move costs 10 seconds and skips the puzzle.<br><span class="note">Best score: ${S.best}</span>`; board.set({ fen: C.START, last: null, orient: 'w' }); stormPills(); return; }
    for (let w = 0; !S.queue.length && w < 80 && S.on; w++) { stormFill(); await C.sleep(100); if (tok !== Z.tok) return; }
    p = S.queue.shift(); stormFill(); if (!p) { stormEnd('Couldn’t load puzzles.'); return; }
  } else if (Z.src === 'lichess') {
    try { p = Z.next || await fetchLiPuzzle(); Z.next = null; }
    catch (e) { if (tok !== Z.tok) return; $('zTitle').textContent = 'Couldn’t load a Lichess puzzle'; $('zCoach').innerHTML = esc('Lichess didn’t answer.' + NET_HINT.replace(' You can paste a PGN instead.', '')) + ' Meanwhile, try the <b>Starter set</b> or <b>My mistakes</b>.'; return; }
  } else if (Z.src === 'mine') {
    const due = dueItems(); const d = due[0];
    if (!d) { $('zTitle').textContent = deck.length ? 'All caught up!' : 'No mistakes saved yet'; $('zCoach').innerHTML = deck.length ? `You’ve fixed everything that’s due. ${deck.length} position${deck.length > 1 ? 's' : ''} saved; they come back on a schedule.` : 'Review a game in <b>My games</b> — every mistake you make becomes a puzzle here.'; board.set({ fen: C.START, movable: null }); return; }
    p = { src: 'mine', id: d.id, fen: d.fen, moves: [d.best], rating: null, themes: [], deck: d, v960: d.v960 };
  } else {
    const order = D.PUZZLES.filter(x => !pz.starterDone.includes(x.id)); const s = order[0] || pick(D.PUZZLES);
    p = { src: 'starter', id: s.id, fen: s.fen, moves: s.moves.split(' '), rating: s.rating, themes: s.themes };
  }
  if (tok !== Z.tok) return;
  Z.p = p; Z.step = 0; Z.failed = false; Z.done = false; Z.hinted = false; Z.busy = false; C.R.v960 = !!p.v960;
  const me = p.fen.split(' ')[1];
  $('zTitle').textContent = (me === 'w' ? 'White' : 'Black') + ' to play — find the best move';
  $('zPRating').textContent = p.rating ? 'Puzzle ' + p.rating : (p.deck ? p.deck.label : '');
  if (Z.lesson) { const L = D.TACTICS.find(x => x.id === Z.lesson); $('zPRating').textContent = `${L ? L.name : 'Lesson'}: ${Math.min((tac[Z.lesson] || {}).n || 0, 5)}/5`; }
  $('zCoach').innerHTML = p.deck ? `In your game you played <span class="k">${esc(p.deck.playedSan)}</span>. Find something better.` : '';
  $('zThemes').innerHTML = p.themes.length ? `<a href="#" id="zShowThemes">Show themes</a>` : '';
  board.set({ orient: me, marks: {}, arrowList: [] });
  if (p.setup) { board.set({ fen: p.setup.fen, last: null, movable: null }); await C.sleep(Z.src === 'storm' ? 250 : 500); if (tok !== Z.tok) return; board.set({ fen: p.fen, last: [p.setup.mv.from, p.setup.mv.to] }); C.moveSound(p.setup.mv, true); }
  else board.set({ fen: p.fen, last: null });
  Z.fen = p.fen; board.set({ movable: me });
  if (Z.src === 'lichess') fetchLiPuzzle().then(n => { if (Z.src === 'lichess') Z.next = n; }).catch(() => {});
}
$('zThemes').onclick = e => { if (e.target.id === 'zShowThemes') { e.preventDefault(); $('zThemes').textContent = Z.p.themes.map(t => (THEMES.find(x => x[0] === t) || [t, t.replace(/([A-Z])/g, ' $1').toLowerCase()])[1]).join(' · '); } };
async function zMove(mv) {
  const p = Z.p; if (!p || Z.done || Z.busy) return;
  const r = C.applyMove(Z.fen, mv); if (!r) return; const exp = p.moves[Z.step];
  const okExact = r.uci === exp || (exp && exp.length === 5 && r.uci === exp) || (exp && r.uci === exp.slice(0, 4) && !exp[4]);
  const mate = C.stateOf(r.fen) === 'mate';
  board.set({ fen: r.fen, last: [r.from, r.to], movable: null }); C.moveSound(r);
  if (okExact || mate) { Z.fen = r.fen; Z.step++; if (mate || Z.step >= p.moves.length) return zSolved(); return zReply(); }
  if (p.src !== 'lichess') {
    Z.busy = true; $('zCoach').innerHTML = 'Checking…';
    const before = Z.fen, j = await judge(before, r, exp, null, !!p.v960); Z.busy = false;
    if (cur !== 'puzzles' || Z.p !== p) return;
    if (j.ok) { Z.fen = r.fen; $('zCoach').innerHTML = `That works too! Stockfish’s choice was <span class="k">${esc(sanOf(before, exp))}</span>.`; return zSolved(true); }
  }
  zWrong(r);
}
function zWrong(r) {
  C.sound('pwrong'); board.flash(r.to, 'bad', 800);
  if (Z.src === 'storm') { S.end -= 10000; S.combo = 0; Z.done = true; stormPills(); $('zCoach').innerHTML = '−10 seconds'; setTimeout(() => { if (S.on) zLoad(); }, 450); return; }
  if (!Z.failed) { Z.failed = true; zRate(false); pz.streak = 0; store.set('pz', pz); zStats(); }
  $('zCoach').innerHTML = `<span class="k">${esc(r.san)}</span> isn’t it. Try again, or show the solution.`;
  const back = Z.fen; setTimeout(() => { if (Z.p && !Z.done) board.set({ fen: back, movable: back.split(' ')[1], last: null }); }, 800);
}
async function zReply() {
  const p = Z.p, u = p.moves[Z.step]; await C.sleep(350); if (Z.p !== p) return;
  const r = C.playUci(Z.fen, u); if (!r) return zSolved();
  Z.fen = r.fen; Z.step++; board.set({ fen: r.fen, last: [r.from, r.to], movable: Z.step >= p.moves.length ? null : r.fen.split(' ')[1] }); C.moveSound(r, true);
  $('zCoach').innerHTML = 'Good. Keep going…';
  if (Z.step >= p.moves.length) zSolved();
}
function zRate(win) {
  const p = Z.p; if (!p || p.src === 'mine' || !p.rating) return;
  const E = 1 / (1 + Math.pow(10, (p.rating - pz.rating) / 400)), K = pz.n < 20 ? 40 : 20;
  pz.rating = Math.max(100, pz.rating + K * ((win ? 1 : 0) - E)); pz.n++;
}
function zSolved(alt) {
  const p = Z.p; Z.done = true; board.set({ movable: null });
  if (Z.src === 'storm') { if (!S.on) return; S.score++; S.combo++; C.sound('pcorrect'); stormPills(); $('zCoach').innerHTML = S.combo >= 3 ? `${S.combo} in a row!` : '✓'; setTimeout(() => { if (S.on) zLoad(); }, 250); return; }
  const clean = !Z.failed && !Z.hinted;
  if (clean && Z.lesson && p.src === 'lichess') { const t = tac[Z.lesson] || { n: 0 }; t.n++; tac[Z.lesson] = t; store.set('tac', tac); if (t.n === 5) setTimeout(() => { C.sound('lpass'); toast('Lesson complete!'); }, 400); }
  if (Z.lesson) { const L = D.TACTICS.find(x => x.id === Z.lesson), n = (tac[Z.lesson] || {}).n || 0; $('zPRating').textContent = `${L ? L.name : 'Lesson'}: ${Math.min(n, 5)}/5` + (n >= 5 ? ' ✓' : ''); }
  if (clean) { zRate(true); pz.solved++; pz.streak++; pz.best = Math.max(pz.best, pz.streak); C.sound('pcorrect'); board.flash(board.last ? board.last[1] : 'e4', 'good', 900); }
  else pz.streak = 0;
  pz.hist.push({ ok: clean, r: p.rating || '' }); pz.hist = pz.hist.slice(-50);
  if (p.src === 'starter' && clean && !pz.starterDone.includes(p.id)) pz.starterDone.push(p.id);
  if (p.src === 'mine') deckResult(p.id, clean);
  if (p.rating && p.src !== 'mine') { const h = store.get('pzHist', []); h.push({ t: Date.now(), r: Math.round(pz.rating) }); store.set('pzHist', h.slice(-500)); }
  act(); wTick(p.src === 'mine' ? 'mine' : 'puzzle');
  store.set('pz', pz); zStats();
  if (!alt) $('zCoach').innerHTML = clean ? '<span class="k">Solved!</span> ' + (pz.streak > 2 ? `${pz.streak} in a row.` : '') : 'Done — this one counts as a miss. It’s worth going back over the moves.';
  if (p.deck && p.deck.why) $('zCoach').innerHTML += `<div class="why">Why ${esc(p.deck.playedSan)} was a mistake: ${esc(p.deck.why)}</div>`;
  if (p.themes.length) $('zShowThemes') && $('zShowThemes').click();
}
$('zNext').onclick = () => { if (Z.src === 'storm' && !S.on) stormStart(); else zLoad(); };
$('zHint').onclick = () => { const p = Z.p; if (!p || Z.done) return; const m = C.uciMove(Z.fen, p.moves[Z.step]); if (m) { Z.hinted = true; board.marks = { [m.from]: 'hint' }; board.render(); } };
$('zSol').onclick = async () => {
  const p = Z.p; if (!p || Z.done) return; if (!Z.failed) { Z.failed = true; zRate(false); } Z.done = true; board.set({ movable: null });
  const tok = Z.tok;
  while (Z.step < p.moves.length) { const r = C.playUci(Z.fen, p.moves[Z.step]); if (!r) break; Z.fen = r.fen; Z.step++; board.set({ fen: r.fen, last: [r.from, r.to] }); C.moveSound(r); await C.sleep(700); if (tok !== Z.tok) return; }
  Z.done = false; zSolved();
};
$('zRetry').onclick = () => zLoad();
/* ---- Puzzle Storm ---- */
const S = { on: false, end: 0, score: 0, combo: 0, queue: [], timer: 0, best: store.get('stormBest', 0), filling: false, n: 0, offline: false };
function starterPuzzle() { const s = pick(D.PUZZLES); return { src: 'starter', id: s.id, fen: s.fen, moves: s.moves.split(' '), rating: s.rating, themes: s.themes }; }
function stormFill() {
  if (S.filling || !S.on) return; S.filling = true;
  (async () => {
    while (S.on && S.queue.length < 4) {
      const df = S.n < 6 ? 'easiest' : S.n < 14 ? 'easier' : S.n < 24 ? 'normal' : 'harder'; S.n++;
      if (S.offline) { S.queue.push(starterPuzzle()); continue; }
      try { S.queue.push(await fetchLiPuzzle(df, 'mix')); } catch (e) { S.offline = true; S.queue.push(starterPuzzle()); }
    }
    S.filling = false;
  })();
}
function stormPills() {
  const left = S.on ? Math.max(0, S.end - Date.now()) : 180000, sec = Math.ceil(left / 1000);
  $('zRating').textContent = 'Best ' + S.best; $('zStreak').textContent = 'Score ' + S.score; $('zPRating').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}
function stormStart() {
  S.on = true; S.score = 0; S.combo = 0; S.queue = []; S.n = 0; S.offline = false; S.end = Date.now() + 180000;
  clearInterval(S.timer); S.timer = setInterval(() => { stormPills(); if (S.on && Date.now() >= S.end) stormEnd(); }, 200);
  C.sound('start'); stormFill(); zLoad();
}
function stormEnd(msg) {
  if (!S.on) return; S.on = false; clearInterval(S.timer); Z.tok++; board.set({ movable: null });
  const nb = S.score > S.best; if (nb) { S.best = S.score; store.set('stormBest', S.best); }
  $('zTitle').textContent = `Time! You solved ${S.score}`; $('zCoach').innerHTML = (msg ? esc(msg) + ' ' : '') + (nb ? '<span class="k">New best!</span>' : `Your best is ${S.best}.`) + (S.offline ? '<br><span class="note">Lichess wasn’t reachable, so these came from the starter set.</span>' : '');
  $('zNext').textContent = 'Play again'; stormPills(); C.sound('end');
}
function stormStop() { if (S.on) { S.on = false; clearInterval(S.timer); } $('zNext').textContent = 'Next puzzle'; }

$('zAn').onclick = () => { if (Z.p) go('analyze', { fen: Z.p.fen, flip: Z.p.fen.split(' ')[1] === 'b' }); };

/* ======================================================================
   PLAY
   ====================================================================== */
const LV = [null,
  { n: 'Beginner', e: '≈400', d: 3, mpv: 8, loss: 700, rnd: 0.2 },
  { n: 'Novice', e: '≈600', d: 4, mpv: 6, loss: 450, rnd: 0.1 },
  { n: 'Casual', e: '≈800', d: 5, mpv: 5, loss: 280, rnd: 0.05 },
  { n: 'Club', e: '≈1000', d: 6, mpv: 4, loss: 170, rnd: 0.025 },
  { n: 'Improver', e: '≈1200', d: 8, mpv: 3, loss: 100, rnd: 0.01 },
  { n: 'Intermediate', e: '≈1400', elo: 1400, mt: 500 },
  { n: 'Advanced', e: '≈1700', elo: 1700, mt: 600 },
  { n: 'Expert', e: '≈2000', elo: 2000, mt: 700 },
  { n: 'Master', e: '≈2500', elo: 2500, mt: 900 },
  { n: 'Full strength', e: '3000+', mt: 1500 }];
const BOTS = { sf: 'Stockfish 19', human: 'Human-like bot', london: 'London lover', attacker: 'The Attacker', trader: 'The Trader', solid: 'Solid defender', coffee: 'Coffeehouse bot' };
const STYLE_LOSS = [0, 700, 450, 280, 170, 100, 70, 45, 28, 14, 5], STYLE_D = [0, 4, 5, 6, 7, 8, 10, 12, 13, 15, 17];
const LONDON_W = ['d4', 'Bf4', 'e3', 'Nf3', 'c3', 'Nbd2', 'Bd3', 'h3', 'O-O', 'Qc2', 'Ne5', 'Qe2', 'Ngf3'], LONDON_B = ['d5', 'Nf6', 'Bf5', 'e6', 'c6', 'Nbd7', 'Bd6', 'c5', 'Nc6', 'O-O', 'h6', 'Be7'];
function styleBonus(style, fen, r) {
  const san = r.san, t = fen.split(' ')[1], mvNo = +fen.split(' ')[5] || 1, plain = san.replace(/[+#]/g, ''); let b = 0;
  const ek = Object.entries(C.bmap(fen)).find(([, pc]) => pc === (t === 'w' ? 'k' : 'K')), ekSq = ek && ek[0];
  const dist = (a, c) => Math.max(Math.abs(a.charCodeAt(0) - c.charCodeAt(0)), Math.abs(+a[1] - +c[1]));
  const cap = san.includes('x'), chk = /[+#]/.test(san), adv = t === 'w' ? +r.to[1] : 9 - +r.to[1];
  if (style === 'london' && mvNo <= 12 && (t === 'w' ? LONDON_W : LONDON_B).includes(plain)) b += 90;
  if (style === 'attacker') { if (chk) b += 45; if (ekSq && dist(r.to, ekSq) <= 2) b += 35; if (cap) b += 10; if (/^[fgh][3-6]/.test(plain) && adv >= 4) b += 20; }
  if (style === 'trader') { if (cap) b += 50; if (/^Qx/.test(plain)) b += 40; }
  if (style === 'solid') { if (/O-O/.test(san)) b += 60; if (chk) b -= 15; if (adv >= 6) b -= 25; }
  if (style === 'coffee') { if (chk) b += 60; if (cap) b += 25; if (/^Q/.test(plain) && mvNo <= 10) b += 30; }
  return b;
}
async function botMove(fen, lvl, style, v960) {
  const loss = STYLE_LOSS[lvl] * (style === 'coffee' ? 1.4 : 1);
  const r = await opp.search(fen, { depth: STYLE_D[lvl], multipv: 6, chess960: v960 });
  const ls = r.lines.filter(l => l && l.pv[0]); if (!ls.length) return r.best;
  const top = C.scoreVal(ls[0]);
  const cand = ls.filter(l => top - C.scoreVal(l) <= Math.max(loss, 8)).map(l => { const res = C.playUci(fen, l.pv[0]); return { u: l.pv[0], s: C.scoreVal(l) + (res && style !== 'human' ? styleBonus(style, fen, res) : 0) }; });
  if (style === 'human') { const T = Math.max(12, loss / 2.5), wts = cand.map(c => Math.exp((c.s - top) / T)); let x = Math.random() * wts.reduce((a, b) => a + b, 0); for (let i = 0; i < cand.length; i++) { x -= wts[i]; if (x <= 0) return cand[i].u; } return cand[0].u; }
  cand.sort((a, b) => b.s - a.s); if (cand.length > 1 && Math.random() < 0.2 && cand[1].s >= cand[0].s - 30) return cand[1].u; return cand[0].u;
}
const P = { view: null, on: false, over: false, me: 'w', lvl: 4, line: [], v960: false, tok: 0, clock: null, timer: 0, hints: 0, undos: 0, reps: {} };
modes.play = {
  enter(arg) {
    $('pLvl').value = store.get('lvl', 4); lvlTxt(); $('pStyle').value = store.get('pstyle', 'sf');
    if (arg && arg.fen) {
      P.tok++; clearInterval(P.timer); P.on = false; P.line = []; P.fromFen = arg.fen;
      if (!$('pStart').querySelector('[value=from]')) $('pStart').insertAdjacentHTML('beforeend', '<option value="from">From the chosen position</option>');
      $('pStart').value = 'from'; $('pCol').value = arg.me || arg.fen.split(' ')[1];
      $('pSetup').classList.remove('hidden'); $('pGame').classList.add('hidden'); C.R.v960 = false;
      board.set({ fen: arg.fen, orient: $('pCol').value === 'b' ? 'b' : 'w' }); $('pMoves').innerHTML = '<span class="note">Pick a level and bot, then press Start to play on from this position.</span>';
      opp.boot().catch(() => {}); return;
    }
    if (P.line.length) { pRender(); if (P.on && !P.over) pMaybeEngine(); } else { board.set({ fen: C.START, orient: 'w' }); $('pMoves').innerHTML = '<span class="note">Set a level and start.</span>'; }
    C.R.v960 = P.v960; opp.boot().catch(() => {});
    setNav({ first: () => pView(0), back: () => pView((P.view == null ? P.line.length - 1 : P.view) - 1), fwd: () => pView((P.view == null ? P.line.length - 1 : P.view) + 1), last: () => pView(null), flip: () => { board.set({ orient: board.orient === 'w' ? 'b' : 'w' }); pPlayers(); } });
  },
  leave() { P.tok++; opp.stop(); clearInterval(P.timer); }
};
function lvlTxt() { const L = LV[+$('pLvl').value]; $('pLvlTxt').textContent = `${$('pLvl').value} · ${L.n} (${L.e})`; }
$('pLvl').oninput = lvlTxt;
$('pGo').onclick = () => {
  P.lvl = +$('pLvl').value; store.set('lvl', P.lvl);
  P.me = $('pCol').value === 'r' ? (Math.random() < .5 ? 'w' : 'b') : $('pCol').value;
  P.v960 = $('pStart').value === '960'; C.R.v960 = P.v960; P.style = $('pStyle').value; store.set('pstyle', P.style);
  const start = P.v960 ? C.rand960() : ($('pStart').value === 'from' && P.fromFen ? P.fromFen : C.START); P.line = [{ fen: start }]; P.on = true; P.over = false; P.result = ''; P.hints = 0; P.undos = 0; P.reps = { [C.posKey(start)]: 1 };
  const tc = $('pTc').value; P.clock = tc === '0' ? null : { w: +tc.split('+')[0] * 1000, b: +tc.split('+')[0] * 1000, inc: +tc.split('+')[1] * 1000, last: Date.now() };
  $('pSetup').classList.add('hidden'); $('pGame').classList.remove('hidden'); $('pReview').classList.add('hidden');
  board.set({ orient: P.me }); P.savedId = null; C.sound('start'); pRender(); pClock(); pMaybeEngine();
};
function pFen() { return P.line[P.line.length - 1].fen; }
function pView(i) {
  if (!P.line.length) return; if (i != null && i >= P.line.length - 1) i = null; if (i != null && i < 0) i = 0;
  const prev = P.view == null ? P.line.length - 1 : P.view, now = i == null ? P.line.length - 1 : i;
  if (now === prev + 1) C.moveSound(P.line[now]);
  P.view = i; pRender();
}
function pPlayers() {
  const L = LV[P.lvl] || LV[4]; const fmt = ms => { ms = Math.max(0, ms); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  const turn = pFen().split(' ')[1];
  const clk = c => P.clock ? `<span class="clk ${turn === c && P.on && !P.over ? 'on' : ''} ${P.clock[c] < 20000 ? 'low' : ''}">${fmt(P.clock[c])}</span>` : '';
  const oc = P.me === 'w' ? 'b' : 'w', vf = P.line[P.view == null ? P.line.length - 1 : P.view].fen; const meLab = `<b>You</b>${C.materialHtml(vf, P.me)}`, opLab = `<b>${BOTS[P.style || 'sf']}</b> <span class="note">L${P.lvl}</span>${C.materialHtml(vf, oc)}`;
  const topIsMe = board.orient !== P.me;
  players(`<span>${topIsMe ? meLab : opLab}</span>${clk(topIsMe ? P.me : oc)}`, `<span>${topIsMe ? opLab : meLab}</span>${clk(topIsMe ? oc : P.me)}`);
}
function pClock() {
  clearInterval(P.timer); if (!P.clock) return;
  P.clock.last = Date.now();
  P.timer = setInterval(() => {
    if (!P.on || P.over) return; const t = pFen().split(' ')[1], now = Date.now(); P.clock[t] -= now - P.clock.last; P.clock.last = now;
    if (P.clock[t] <= 0) { P.clock[t] = 0; pEnd(t === P.me ? 'loss' : 'win', 'on time'); }
    pPlayers();
  }, 200);
}
function pRender() {
  if (P.view != null && P.view >= P.line.length - 1) P.view = null;
  const live = P.view == null, idx = live ? P.line.length - 1 : P.view, fen = P.line[idx].fen, last = idx > 0 ? P.line[idx] : null;
  board.set({ fen, last: last ? [last.from, last.to] : null, movable: live && P.on && !P.over && fen.split(' ')[1] === P.me ? P.me : null, onMove: mv => pUserMove(mv), arrowList: [], premoveColor: live && P.on && !P.over && store.get('premove', true) ? P.me : null, onPremove: m => { P.pre = m; }, marks: P.pre ? { [P.pre.from]: 'pre', [P.pre.to]: 'pre' } : {} });
  const fp = P.line[0].fen.split(' '); let n = +fp[5] || 1, w = fp[1] === 'w', h = '';
  for (let i = 1; i < P.line.length; i++) { if (w) h += `<span class="n">${n}.</span>`; else if (i === 1) h += `<span class="n">${n}…</span>`; h += `<a data-i="${i}" class="${i === idx ? 'on' : ''}">${esc(P.line[i].san)}</a> `; if (!w) n++; w = !w; }
  $('pMoves').innerHTML = h || '<span class="note">No moves yet.</span>'; showMove($('pMoves'));
  pPlayers();
  if (!live) { $('pStatus').textContent = 'Looking back'; $('pSub').textContent = `Move ${Math.ceil(idx / 2)} of ${Math.ceil((P.line.length - 1) / 2)} — press ⏭ to return to the game.`; return; }
  if (!P.over) { $('pStatus').textContent = fen.split(' ')[1] === P.me ? 'Your move' : 'Stockfish is thinking…'; $('pSub').textContent = C.inCheck(fen) ? 'Check!' : ''; }
}
$('pMoves').onclick = e => { const a = e.target.closest('a[data-i]'); if (a) pView(+a.dataset.i); };
function pPush(r) {
  P.view = null;
  if (P.clock) { const t = pFen().split(' ')[1]; const now = Date.now(); P.clock[t] -= now - P.clock.last; P.clock[t] += P.clock.inc; P.clock.last = now; }
  P.line.push(r); const k = C.posKey(r.fen); P.reps[k] = (P.reps[k] || 0) + 1; C.moveSound(r, r.fen.split(' ')[1] === P.me); pRender();
  const s = C.stateOf(r.fen); const mover = r.fen.split(' ')[1] === 'w' ? 'b' : 'w';
  if (s === 'mate') return pEnd(mover === P.me ? 'win' : 'loss', 'by checkmate'), true;
  if (s) return pEnd('draw', s === 'stale' ? 'by stalemate' : 'by rule'), true;
  if (P.reps[k] >= 3) return pEnd('draw', 'by repetition'), true;
  if (P.pre && r.fen.split(' ')[1] === P.me) { const q = P.pre; P.pre = null; const mv = C.findMove(r.fen, q.from, q.to, 'q'); board.set({ marks: {} }); if (mv) setTimeout(() => { if (pFen() === r.fen) pUserMove(mv); }, 60); }
  return false;
}
function pUserMove(mv) { if (!P.on || P.over) return; const r = C.applyMove(pFen(), mv); if (!r) return; if (!pPush(r)) pMaybeEngine(); }
async function pMaybeEngine() {
  const fen = pFen(); if (!P.on || P.over || fen.split(' ')[1] === P.me) return;
  const tok = ++P.tok, L = LV[P.lvl], t0 = Date.now(); let u = null;
  if (P.style && P.style !== 'sf') { u = await botMove(fen, P.lvl, P.style, P.v960); if (L.rnd && Math.random() < L.rnd / 2) { const m = pick(C.legal(fen)); u = m.from + m.to + (m.promotion || ''); } }
  else if (L.elo || L.mt) { const r = await opp.search(fen, { movetime: L.mt, elo: L.elo, chess960: P.v960 }); u = r.best; }
  else {
    const r = await opp.search(fen, { depth: L.d, multipv: L.mpv, chess960: P.v960 });
    const ls = r.lines.filter(l => l && l.pv[0]);
    if (ls.length) { const top = C.scoreVal(ls[0]); const ok = ls.filter(l => top - C.scoreVal(l) <= L.loss); const wts = ok.map(l => Math.exp(-(top - C.scoreVal(l)) / (L.loss / 2.5))); let x = Math.random() * wts.reduce((a, b) => a + b, 0); u = ok[0].pv[0]; for (let i = 0; i < ok.length; i++) { x -= wts[i]; if (x <= 0) { u = ok[i].pv[0]; break; } } }
    if (Math.random() < L.rnd) { const ms = C.legal(fen); const m = pick(ms); u = m.from + (m.castle ? m.to : m.to) + (m.promotion || ''); }
  }
  const wait = Math.max(0, 350 - (Date.now() - t0)); if (wait) await C.sleep(wait);
  if (tok !== P.tok || pFen() !== fen || P.over) return;
  const r = u && C.playUci(fen, u); if (!r) { const m = C.legal(fen)[0]; if (m) pPush(C.applyMove(fen, m)); return; }
  pPush(r);
}
function pEnd(res, how) {
  P.pre = null; P.over = true; P.result = res; clearInterval(P.timer); opp.stop(); P.tok++;
  $('pStatus').textContent = res === 'win' ? `You won ${how}!` : res === 'loss' ? `You lost ${how}.` : `Draw ${how}.`;
  $('pSub').textContent = 'Review the game to see the key moments.'; $('pReview').classList.remove('hidden'); C.sound(res === 'win' ? 'win' : res === 'loss' ? 'lose' : 'draw'); pRender();
  const resStr = res === 'draw' ? '1/2-1/2' : ((res === 'win') === (P.me === 'w') ? '1-0' : '0-1');
  const L = LV[P.lvl]; const pgn = C.toPgn(P.line[0].fen, P.line.slice(1), { White: P.me === 'w' ? 'You' : BOTS[P.style || 'sf'] + ' L' + P.lvl, Black: P.me === 'b' ? 'You' : BOTS[P.style || 'sf'] + ' L' + P.lvl, Result: resStr, Variant: P.v960 ? 'Chess960' : 'Standard' });
  if (P.line.length > 2) { P.savedId = 'local:' + Date.now(); mergeGames([{ id: P.savedId, src: 'local', pgn, white: P.me === 'w' ? 'You' : 'Stockfish L' + P.lvl, black: P.me === 'b' ? 'You' : 'Stockfish L' + P.lvl, wElo: P.me === 'w' ? '' : L.e, bElo: P.me === 'b' ? '' : L.e, result: resStr, date: Date.now(), tc: 'vs engine', opening: '', userColor: P.me }]); }
}
$('pHint').onclick = async () => { if (!P.on || P.over || pFen().split(' ')[1] !== P.me) return; P.hints++; $('pSub').textContent = 'Thinking about a hint…'; const fen = pFen(); const r = await eng.search(fen, { depth: 14, chess960: P.v960 }); if (pFen() !== fen || !r.best) return; const m = C.uciMove(fen, r.best); if (m) board.arrows([{ from: m.from, to: m.castle ? m.kdest : m.to, color: '#3a7bd5', w: 16, op: .8 }]); $('pSub').textContent = 'Hint shown (blue arrow).'; };
$('pUndo').onclick = () => {
  if (!P.on || P.line.length < 2) return; P.pre = null; P.tok++; opp.stop(); if (P.over) { P.over = false; $('pReview').classList.add('hidden'); pClock(); }
  const drop = () => { const r = P.line.pop(); const k = C.posKey(r.fen); P.reps[k] = Math.max(0, (P.reps[k] || 1) - 1); };
  drop(); if (pFen().split(' ')[1] !== P.me && P.line.length > 1) drop(); P.undos++; pRender(); pMaybeEngine();
};
$('pResign').onclick = () => { if (P.on && !P.over) pEnd('loss', 'by resignation'); };
$('pNew').onclick = () => { P.pre = null; P.tok++; opp.stop(); P.on = false; P.over = false; P.line = []; clearInterval(P.timer); P.clock = null; $('pSetup').classList.remove('hidden'); $('pGame').classList.add('hidden'); board.set({ fen: C.START, movable: null, last: null, arrowList: [] }); players('', ''); $('pMoves').innerHTML = ''; };
$('pReview').onclick = () => { if (P.savedId) go('games', { review: P.savedId }); };

/* ======================================================================
   OPENINGS
   ====================================================================== */
function parseLine(s) {
  const moves = [], notes = {}; const re = /\{([^}]*)\}|(\S+)/g; let m;
  while ((m = re.exec(s))) { if (m[1] != null) { notes[moves.length] = m[1]; continue; } const t = m[2].replace(/^\d+\.(\.\.)?/, ''); if (t) moves.push(t); }
  return { moves, notes };
}
const LINES = []; for (const c of D.OPENINGS) for (const l of c.lines) { const p = parseLine(l.moves); LINES.push({ course: c, line: l, side: l.side || c.side, moves: p.moves, notes: p.notes }); }
const lineInfo = id => LINES.find(x => x.line.id === id);
function openingsDue() { return LINES.filter(x => op[x.line.id] && op[x.line.id].due <= C.dayNum()); }
function nextNewLine() { const pref = ['london', 'caro', 'slav']; for (const cid of pref.concat(D.OPENINGS.map(c => c.id))) { const x = LINES.find(l => l.course.id === cid && !op[l.line.id]); if (x) return x; } return null; }
const O = { view: 'home', course: null, L: null, mode: 'learn', idx: 0, fens: [], errors: 0, queue: [], tok: 0, wrong: 0 };
modes.openings = {
  enter(arg) {
    if (arg && arg.learn) { const x = lineInfo(arg.learn); if (x) { O.course = x.course; return oTrain(x, 'learn'); } }
    if (arg && arg.drill) { const x = lineInfo(arg.drill); if (x) { O.queue = []; O.course = x.course; return oTrain(x, 'drill'); } }
    if (arg && arg.due) { const q = openingsDue(); if (q.length) { O.queue = q.slice(1); O.course = q[0].course; return oTrain(q[0], 'drill'); } }
    oHome();
  },
  leave() { O.tok++; }
};
function oView(v) { O.view = v; $('oHome').classList.toggle('hidden', v !== 'home'); $('oCourse').classList.toggle('hidden', v !== 'course'); $('oTrain').classList.toggle('hidden', v !== 'train'); }
function lineStatus(id) { const s = op[id]; if (!s) return ['New', '']; if (s.due <= C.dayNum()) return ['Due', 'y']; return s.box >= 3 ? ['Mastered', 'g'] : ['Learning', 'b']; }
function oHome() {
  oView('home'); board.set({ fen: C.START, orient: 'w', movable: null, last: null, arrowList: [] }); setNav(null);
  const due = openingsDue(); $('oDueTxt').textContent = due.length ? `${due.length} line${due.length > 1 ? 's' : ''} due today` : 'Nothing due — learn a new line below.'; $('oDue').disabled = !due.length;
  $('oCourses').innerHTML = D.OPENINGS.map(c => { const ls = LINES.filter(x => x.course.id === c.id), lr = ls.filter(x => op[x.line.id]).length, d = ls.filter(x => op[x.line.id] && op[x.line.id].due <= C.dayNum()).length;
    return `<button class="item" data-c="${c.id}"><i class="pc ${c.side}${c.side === 'w' ? 'k' : 'k'}" style="width:34px;height:34px;flex:none"></i><div class="t"><b>${esc(c.name)}</b><span>${esc(c.tag)} · ${lr}/${ls.length} lines started${d ? ' · ' + d + ' due' : ''}</span></div><span aria-hidden="true">→</span></button>`; }).join('');
}
$('oCourses').onclick = e => { const b = e.target.closest('[data-c]'); if (b) oCourse(D.OPENINGS.find(c => c.id === b.dataset.c)); };
$('oDue').onclick = () => { const q = openingsDue(); if (q.length) { O.queue = q.slice(1); oTrain(q[0], 'drill'); } };
function oCourse(c) {
  O.course = c; oView('course'); board.set({ fen: C.START, orient: c.side, movable: null, last: null, arrowList: [] }); setNav(null);
  $('oName').textContent = c.name; $('oBlurb').textContent = c.blurb; $('oSide').textContent = 'You play ' + sideName(c.side);
  $('oIdeas').innerHTML = (D.IDEAS[c.id] || []).map(t => `<li>${esc(t)}</li>`).join('');
  $('oLines').innerHTML = LINES.filter(x => x.course.id === c.id).map(x => { const st = lineStatus(x.line.id);
    return `<div class="item"><div class="t"><b>${esc(x.line.name)}</b><span>${x.moves.length} moves · you play ${sideName(x.side)}</span></div><span class="pill ${st[1]}">${st[0]}</span><button data-l="${x.line.id}" data-m="learn">Learn</button><button class="pri" data-l="${x.line.id}" data-m="drill">Drill</button>${c.id === 'mine' ? `<button data-del="${x.line.id}" aria-label="Delete line" title="Delete line">✕</button>` : ''}</div>`; }).join('') || (c.id === 'mine' ? '<p class="note">No lines yet. In Analysis, play a line and press <b>Save to my repertoire</b> — or save one from a game review.</p>' : '');
}
$('oLines').onclick = e => { const d = e.target.closest('[data-del]'); if (d) { if (confirm('Delete this line from your repertoire?')) { deleteMyLine(d.dataset.del); oCourse(O.course); } return; } const b = e.target.closest('[data-l]'); if (b) { O.queue = []; oTrain(lineInfo(b.dataset.l), b.dataset.m); } };
$('oBack').onclick = () => oHome();
$('oTBack').onclick = () => oCourse(O.course || O.L.course);
function oTrain(x, mode) {
  O.L = x; O.course = x.course; O.mode = mode; O.idx = 0; O.errors = 0; O.wrong = 0; O.tok++; oView('train');
  O.fens = [C.START]; O.mv = []; for (const s of x.moves) { const m = C.sanToMove(O.fens[O.fens.length - 1], s); const r = C.applyMove(O.fens[O.fens.length - 1], m); O.fens.push(r.fen); O.mv.push(r); }
  $('oTName').textContent = `${x.course.name}: ${x.line.name}`; $('oTMode').textContent = mode === 'learn' ? 'Learn' : 'Drill';
  $('oTLearnBtns').classList.toggle('hidden', mode !== 'learn'); $('oTDrillBtns').classList.toggle('hidden', mode !== 'drill'); $('oTNext').classList.add('hidden');
  board.set({ orient: x.side, arrowList: [], marks: {}, onMove: mv => oMove(mv) });
  if (mode === 'learn') setNav({ first: () => oStep(0), back: () => oStep(O.idx - 1), fwd: () => oStep(O.idx + 1), last: () => oStep(O.fens.length - 1), flip: () => board.set({ orient: board.orient === 'w' ? 'b' : 'w' }) });
  else setNav({ flip: () => board.set({ orient: board.orient === 'w' ? 'b' : 'w' }) });
  if (mode === 'learn') oStep(0); else { oDrillRender(); $('oTCoach').innerHTML = `Play the ${sideName(x.side)} moves from memory.`; oAuto(); }
}
function oMovesHtml(upto, showAll) {
  let h = ''; for (let i = 0; i < O.mv.length; i++) { if (i % 2 === 0) h += `<span class="n">${i / 2 + 1}.</span>`; const vis = showAll || i < upto; h += `<a class="${i === upto - 1 ? 'on' : ''}" data-i="${i + 1}">${vis ? esc(O.mv[i].san) : '…'}</a> `; }
  return h;
}
function oStep(i) {
  i = Math.max(0, Math.min(O.fens.length - 1, i)); O.idx = i; const m = i ? O.mv[i - 1] : null;
  board.set({ fen: O.fens[i], last: m ? [m.from, m.to] : null, movable: null, arrowList: [] });
  if (i < O.mv.length) { const n = O.mv[i]; board.arrows([{ from: n.from, to: n.to, color: '#3a7bd5', w: 12, op: .45 }]); }
  const note = i ? O.L.notes[i] : null;
  $('oTCoach').innerHTML = i === 0 ? `Press <b>Next move</b> to step through. The faint blue arrow shows what comes next.${(D.IDEAS[O.L.course.id] || [])[0] ? `<div class="why"><b>The big idea:</b> ${esc(D.IDEAS[O.L.course.id][0])}</div>` : ''}` : `<span class="k">${moveNo(O.fens[i - 1])} ${esc(m.san)}</span>${note ? ' — ' + esc(note) : ''}${i === O.fens.length - 1 ? `<div class="why"><b>The plan from here:</b> ${esc(D.PLANS[O.L.line.id] || '')}</div><span class="note">End of the line. Now drill it!</span>` : ''}`;
  $('oTMoves').innerHTML = oMovesHtml(i, true); showMove($('oTMoves'));
}
$('oTMoves').onclick = e => { const a = e.target.closest('a'); if (a && O.mode === 'learn') oStep(+a.dataset.i); };
$('oNextMv').onclick = () => oStep(O.idx + 1); $('oPrev').onclick = () => oStep(O.idx - 1);
$('oToDrill').onclick = () => oTrain(O.L, 'drill');
function oDrillRender() { const m = O.idx ? O.mv[O.idx - 1] : null; board.set({ fen: O.fens[O.idx], last: m ? [m.from, m.to] : null, movable: O.idx < O.mv.length && O.fens[O.idx].split(' ')[1] === O.L.side ? O.L.side : null }); $('oTMoves').innerHTML = oMovesHtml(O.idx, false); }
async function oAuto() {
  const tok = O.tok;
  while (O.idx < O.mv.length && O.fens[O.idx].split(' ')[1] !== O.L.side) { await C.sleep(450); if (tok !== O.tok) return; const n = O.L.notes[O.idx + 1]; O.idx++; C.moveSound(O.mv[O.idx - 1], true); oDrillRender(); if (n) $('oTCoach').innerHTML = `<span class="k">${esc(O.mv[O.idx - 1].san)}</span> — ${esc(n)}`; }
  if (O.idx >= O.mv.length) oDrillDone();
}
function oMove(mv) {
  if (O.mode !== 'drill' || O.idx >= O.mv.length) return;
  const want = O.mv[O.idx], r = C.applyMove(O.fens[O.idx], mv);
  if (r && r.uci === want.uci) {
    O.idx++; O.wrong = 0; C.moveSound(r); board.flash(r.to, 'good', 500); oDrillRender();
    const n = O.L.notes[O.idx]; $('oTCoach').innerHTML = `<span class="k">${esc(r.san)}</span> ✓${n ? ' — ' + esc(n) : ''}`; oAuto();
  } else {
    O.errors++; O.wrong++; C.sound('bad'); if (r) board.flash(r.to, 'bad', 700);
    $('oTCoach').innerHTML = `Not the book move.${O.wrong >= 2 ? ' The blue arrow shows it.' : ' Try again.'}`;
    if (O.wrong >= 2) board.arrows([{ from: want.from, to: want.to, color: '#3a7bd5', w: 16, op: .8 }]);
    oDrillRender();
  }
}
function oDrillDone() {
  const id = O.L.line.id, s = op[id] || { box: 0, due: 0, n: 0 };
  s.box = O.errors === 0 ? Math.min(BOX.length - 1, s.box + 1) : 0; s.due = C.dayNum() + (O.errors === 0 ? BOX[s.box] : 1); s.n++; op[id] = s; store.set('op', op);
  $('oTCoach').innerHTML = (O.errors === 0 ? `<span class="k">Perfect run!</span> Next review in ${BOX[s.box]} day${BOX[s.box] > 1 ? 's' : ''}.` : `Line complete with ${O.errors} slip${O.errors > 1 ? 's' : ''}. It’ll come back tomorrow.`) + (D.PLANS[id] ? `<div class="why"><b>The plan from here:</b> ${esc(D.PLANS[id])}</div>` : '');
  act(); wTick('opening');
  C.sound(O.errors ? 'end' : 'good'); $('oTNext').classList.toggle('hidden', !O.queue.length); $('oTNext').textContent = `Next due line (${O.queue.length}) ▶`;
}
$('oTNext').onclick = () => { const x = O.queue.shift(); if (x) oTrain(x, 'drill'); };
$('oTRestart').onclick = () => oTrain(O.L, 'drill');
$('oTHint').onclick = () => { const w = O.mv[O.idx]; if (w && O.mode === 'drill') { O.errors++; board.arrows([{ from: w.from, to: w.to, color: '#3a7bd5', w: 16, op: .8 }]); } };

/* ======================================================================
   ENDGAMES
   ====================================================================== */
const E = { e: null, fen: '', moves: 0, over: false, tok: 0, reps: {}, me: 'w', hist: [] };
modes.endgames = {
  enter(arg) { opp.boot().catch(() => {}); if (arg && arg.id) { const e = D.ENDGAMES.find(x => x.id === arg.id); if (e) return eStart(e); } eHome(); },
  leave() { E.tok++; opp.stop(); }
};
function eHome() {
  $('eHome').classList.remove('hidden'); $('eTrain').classList.add('hidden'); board.set({ fen: D.ENDGAMES[0].fen, orient: 'w', movable: null, last: null, arrowList: [] }); setNav(null);
  const goalTxt = e => e.goal === 'mate' ? `Checkmate in ${e.limit} moves` : e.goal === 'promote' ? 'Promote the pawn' : `Hold the draw`;
  $('eHome').innerHTML = D.ENDGAMES.map(e => { const s = eg[e.id]; return `<button class="item" data-e="${e.id}"><div class="t"><b>${esc(e.name)}</b><span>${goalTxt(e)} · you play ${sideName(e.fen.split(' ')[1])}</span></div>${s && s.done ? `<span class="pill g">Done${s.best ? ' · ' + s.best + ' moves' : ''}</span>` : '<span class="pill">Start</span>'}</button>`; }).join('');
}
$('eHome').onclick = e => { const b = e.target.closest('[data-e]'); if (b) eStart(D.ENDGAMES.find(x => x.id === b.dataset.e)); };
$('eBack').onclick = () => { E.tok++; opp.stop(); eHome(); };
/* ---- random positions with the same idea ---- */
const FL = 'abcdefgh';
const sqOf = (f, r) => (f >= 0 && f < 8 && r >= 1 && r <= 8) ? FL[f] + r : null;
const dist = (a, b) => Math.max(Math.abs(FL.indexOf(a[0]) - FL.indexOf(b[0])), Math.abs(+a[1] - +b[1]));
function fenFrom(map, turn) { return C.placement(map) + ' ' + turn + ' - - 0 1'; }
function rsq(fMin = 0, fMax = 7, rMin = 1, rMax = 8) { return FL[fMin + rint(fMax - fMin + 1)] + (rMin + rint(rMax - rMin + 1)); }
const GEN = {
  kqk: () => mateGen({ Q: 1 }), krk: () => mateGen({ R: 1 }), ladder: () => mateGen({ R: 2 }),
  'kpk-win': () => { const f = 1 + rint(6), r = 2 + rint(3), P = sqOf(f, r), K = sqOf(f + rint(3) - 1, r + 2), k = sqOf(f + rint(5) - 2, r + 2 + rint(3)); if (!K || !k || dist(K, k) < 2 || k === P || dist(k, P) < 2) return null; return fenFrom({ [P]: 'P', [K]: 'K', [k]: 'k' }, 'w'); },
  'kpk-draw': () => { const f = 1 + rint(6), r = 2 + rint(3), P = sqOf(f, r), k = sqOf(f + rint(3) - 1, r + 2 + rint(3)), K = sqOf(f + (rint(2) ? 1 : -1), r - rint(2)); if (!k || !K || dist(K, k) < 2 || K === P) return null; return fenFrom({ [P]: 'P', [K]: 'K', [k]: 'k' }, 'b'); },
  square: () => { const f = rint(8), r = 4 + rint(3), p = sqOf(f, r), toQ = r - 1; const K = rsq(Math.max(0, f - toQ), Math.min(7, f + toQ), 1, Math.min(8, r)); const k = rsq(f < 4 ? 5 : 0, f < 4 ? 7 : 2, 5, 8); if (K === p || dist(K, p) < 3 || dist(k, p) < 4 || dist(K, k) < 2) return null; return fenFrom({ [p]: 'p', [K]: 'K', [k]: 'k' }, 'w'); },
  lucena: () => { const p = 1 + rint(6), sd = rint(2) ? 1 : -1; const fk = p + 2 * sd, fr = p + sd, fbr = p - sd; if (fk < 0 || fk > 7 || fbr < 0 || fbr > 7) return null; const m = { [sqOf(p, 8)]: 'K', [sqOf(p, 7)]: 'P', [sqOf(fk, 8)]: 'k', [sqOf(fr, 1 + rint(3))]: 'R', [sqOf(fbr, 1 + rint(3))]: 'r' }; if (Object.keys(m).length < 5) return null; return fenFrom(m, 'w'); },
  kbb: () => { const f = mateGen({ B: 2 }); if (!f) return null; const bs = Object.entries(C.bmap(f)).filter(([, pc]) => pc === 'B').map(([q]) => (q.charCodeAt(0) + +q[1]) % 2); return bs[0] !== bs[1] ? f : null; },
  kbn: () => mateGen({ B: 1, N: 1 }),
  philidor: () => { const p = 1 + rint(6), side = rint(2) ? 1 : -1, K = sqOf(p + side, 5), kf = sqOf(p + (rint(3) - 1), 8), far = p < 4 ? 7 : 0; const rr = sqOf(far, 6), R = sqOf(rint(8), 1 + rint(2)); const m = { [sqOf(p, 5)]: 'P', [K]: 'K', [kf]: 'k', [rr]: 'r' }; if (!K || !kf || m[R] || dist(K, kf) < 2) return null; m[R] = 'R'; if (Object.keys(m).length < 5) return null; return fenFrom(m, 'b'); }
};
function mateGen(extra) {
  const m = {}; const K = rsq(), k = rsq(1, 6, 2, 7); if (dist(K, k) < 3) return null; m[K] = 'K'; m[k] = 'k';
  for (const [t, n] of Object.entries(extra)) for (let i = 0; i < n; i++) { const q = rsq(); if (m[q] || dist(q, k) < 2) return null; m[q] = t; }
  return fenFrom(m, 'w');
}
function sideScore(lines, pov, fen) { const l = lines && lines[0]; if (!l) return null; const s = fen.split(' ')[1] === pov ? 1 : -1; return l.mate != null ? { mate: l.mate * s } : { cp: l.cp * s }; }
const winning = x => x && (x.mate != null ? x.mate > 0 : x.cp >= 350);
const losing = x => x && (x.mate != null ? x.mate < 0 : x.cp <= -350);
async function ePosition(e) {
  const g = GEN[e.id]; if (!g) return e.fen;
  for (let t = 0; t < 40; t++) {
    const f = g(); if (!f || !C.validFen(f) || C.stateOf(f)) continue;
    if (e.id === 'kbn' || e.id === 'kbb') return f;
    const me = f.split(' ')[1]; const r = await eng.search(f, { depth: 14 }); const sc = sideScore(r.lines, me, f); if (!sc) continue;
    if (e.goal === 'draw' ? (!losing(sc) && !winning(sc) && Math.abs(sc.cp || 0) < 120) : winning(sc)) return f;
  }
  return e.fen;
}
async function eStart(e, sameFen) {
  E.e = e; E.over = true; E.tok++; const tok = E.tok;
  $('eHome').classList.add('hidden'); $('eTrain').classList.remove('hidden'); $('eNext').classList.add('hidden');
  $('eName').textContent = e.name; $('eLesson').textContent = e.lesson;
  $('eGoal').textContent = e.goal === 'mate' ? `Mate within ${e.limit} moves` : e.goal === 'promote' ? 'Goal: promote' : `Goal: draw (${e.limit} moves)`;
  setNav({ flip: () => board.set({ orient: board.orient === 'w' ? 'b' : 'w' }) });
  E.moves = 0; E.hist = []; E.wrong = 0; E.e = e;
  $('eCoach').innerHTML = '<span class="note">Setting up a new position…</span>'; board.set({ movable: null, arrowList: [], marks: {} });
  const fen = sameFen || await ePosition(e); if (tok !== E.tok) return;
  E.start = fen; E.fen = fen; E.over = false; E.me = fen.split(' ')[1]; E.reps = { [C.posKey(fen)]: 1 };
  board.set({ fen, orient: E.me, last: null, arrowList: [], marks: {}, onMove: mv => eUser(mv), movable: E.me });
  eCoach(`New position — same idea. Your move as ${sideName(E.me)}.`); ePre();
}
function ePre() { E.pre = E.pre || {}; if (!E.pre[E.fen]) E.pre[E.fen] = eng.search(E.fen, { depth: 15 }); return E.pre[E.fen]; }
function eCoach(t) { $('eCoach').innerHTML = `<span class="note">Moves: ${E.moves}${E.e.goal !== 'promote' ? '/' + E.e.limit : ''}</span><br>` + t; }
function ePush(r, quiet) { E.fen = r.fen; const k = C.posKey(r.fen); E.reps[k] = (E.reps[k] || 0) + 1; board.set({ fen: r.fen, last: [r.from, r.to], arrowList: [], marks: {} }); if (!quiet) C.moveSound(r, r.fen.split(' ')[1] === E.me); }
function eFinish(ok, msg) {
  E.over = true; board.set({ movable: null }); eCoach(msg); C.sound(ok ? 'lpass' : 'lfail');
  if (ok) { const s = eg[E.e.id] || {}; s.done = true; if (E.e.goal === 'mate') s.best = s.best ? Math.min(s.best, E.moves) : E.moves; eg[E.e.id] = s; store.set('eg', eg); act(2); wTick('endgame'); }
  const nxt = D.ENDGAMES[D.ENDGAMES.indexOf(E.e) + 1]; $('eNext').classList.toggle('hidden', !(ok && nxt));
}
const hasPiece = (fen, ch) => fen.split(' ')[0].includes(ch);
function eCheck(after, byMe) {
  const s = C.stateOf(after), goal = E.e.goal;
  if (s === 'mate') { if (byMe) return eFinish(goal !== 'draw', goal === 'draw' ? 'Checkmate — but here the goal was to hold the draw.' : `<span class="k">Checkmate!</span> Done in ${E.moves} moves.`), true; return eFinish(false, 'You got checkmated. Restart and try again.'), true; }
  if (s || E.reps[C.posKey(after)] >= 3) { const why = s === 'stale' ? 'Stalemate' : s === 'draw' ? 'Draw (not enough material)' : 'Draw by repetition'; return eFinish(goal === 'draw', goal === 'draw' ? `<span class="k">${why} — you held it!</span>` : `${why}. That’s a draw — the win slipped away. Restart and try again.`), true; }
  return false;
}
async function eUser(mv, trusted) {
  if (E.over || E.checking) return; const fen = E.fen, r = C.applyMove(fen, mv); if (!r) return;
  if (!trusted) {
    // is this move a mistake? (throws away the win, or walks into a loss)
    E.checking = true; board.set({ fen: r.fen, last: [r.from, r.to], movable: null }); C.moveSound(r); $('eCoach').innerHTML += '<br><span class="note">Checking…</span>';
    const st = C.stateOf(r.fen), goalWin = E.e.goal !== 'draw'; let bad = '', pre = { best: null };
    const t0 = await tbProbe(fen), t1 = t0 && !st ? await tbProbe(r.fen) : null;
    if (t0 && t0.category !== 'unknown' && (st || (t1 && t1.category !== 'unknown'))) {
      pre.best = t0.moves && t0.moves[0] ? t0.moves[0].uci : null; const b = tbCat(t0), a = st ? null : -tbCat(t1);
      if (!st && goalWin && b === 1 && a !== 1) bad = 'That move throws away the win — the tablebase (perfect play) says the defender can now hold.';
      else if (!st && !goalWin && b !== -1 && a === -1) bad = `That move loses — with perfect play ${sideName(E.me === 'w' ? 'b' : 'w')} now wins.`;
    } else {
      pre = await ePre(); if (pre.cancelled || !pre.lines.length) { delete E.pre[fen]; pre = await ePre(); }
      const before = sideScore(pre.lines, E.me, fen);
      let after = null; if (!st) { const post = await eng.search(r.fen, { depth: 15 }); after = sideScore(post.lines, E.me, r.fen); }
      if (goalWin && winning(before) && !st && !winning(after)) bad = 'That move throws away the win — after it, the defender can hold.';
      else if (!goalWin && before && !losing(before) && !st && losing(after)) bad = `That move loses — after it, ${sideName(E.me === 'w' ? 'b' : 'w')} can force a win.`;
    }
    E.checking = false; if (E.fen !== fen || E.over) return;
    if (goalWin && st === 'stale') bad = 'That’s stalemate — the game would end in a draw! Always leave the enemy king a legal move until you can mate.';
    else if (goalWin && st === 'draw') bad = 'That leaves too little material to win.';
    if (bad) {
      E.wrong++; C.sound('bad'); board.set({ fen, last: E.hist.length ? [E.hist[E.hist.length - 1].from, E.hist[E.hist.length - 1].to] : null, movable: E.me }); board.flash(r.to, 'bad', 900);
      let tip = ` <span class="k">${esc(r.san)}</span> is the wrong move. ` + bad;
      if (E.wrong >= 2 && pre.best) { const m = C.uciMove(fen, pre.best); if (m) { board.arrows([{ from: m.from, to: m.to, color: '#3a7bd5', w: 16, op: .8 }]); tip += ' The blue arrow shows a move that works.'; } }
      else tip += ' Try another move.';
      eCoach(tip); return;
    }
    E.wrong = 0;
  }
  E.moves++; ePush(r, !trusted); E.hist.push(r);
  if (eCheck(r.fen, true)) return;
  if (E.e.goal === 'mate' && E.moves >= E.e.limit) return eFinish(false, `Out of moves (${E.e.limit}). Restart and use the plan in the lesson.`);
  if (E.e.goal === 'draw' && E.moves >= E.e.limit && !hasPiece(r.fen, E.me === 'w' ? 'q' : 'Q')) return eFinish(true, `<span class="k">You held the draw for ${E.e.limit} moves!</span>`);
  board.set({ movable: null }); eCoach('Stockfish is thinking…'); eOpp();
}
const TB = {};
async function tbProbe(fen) {
  if (inClaude || fen.split(' ')[0].replace(/[^a-z]/gi, '').length > 7) return null;
  if (fen in TB) return TB[fen];
  try { TB[fen] = await fetchJSON('https://tablebase.lichess.ovh/standard?fen=' + encodeURIComponent(fen)); } catch (e) { TB[fen] = null; }
  return TB[fen];
}
const tbCat = j => /win/.test(j.category) && j.category !== 'cursed-win' ? 1 : /loss/.test(j.category) && j.category !== 'blessed-loss' ? -1 : 0;
async function eOpp() {
  const tok = E.tok, fen = E.fen, t0 = Date.now(); const tb = await tbProbe(fen); let best = tb && tb.moves && tb.moves[0] && tb.moves[0].uci;
  if (!best) { const r = await opp.search(fen, { movetime: 600 }); best = r.best; } else await C.sleep(Math.max(0, 450 - (Date.now() - t0)));
  if (tok !== E.tok || E.over) return;
  const res = best && C.playUci(fen, best); if (!res) return;
  ePush(res);
  if (eCheck(res.fen, false)) return;
  const myQ = E.me === 'w' ? 'Q' : 'q', theirQ = E.me === 'w' ? 'q' : 'Q';
  if (E.e.goal === 'promote' && hasPiece(res.fen, myQ)) return eFinish(true, `<span class="k">Promoted and kept the queen — that’s the win!</span>`);
  if (E.e.goal === 'promote' && !hasPiece(res.fen, E.me === 'w' ? 'P' : 'p') && !hasPiece(res.fen, myQ)) return eFinish(false, 'The pawn is gone — that’s a draw. Restart and try again.');
  if (E.e.goal === 'draw' && hasPiece(res.fen, theirQ)) return eFinish(false, 'White got a new queen. Restart and stay in front of the pawn.');
  board.set({ movable: E.me }); eCoach(C.inCheck(res.fen) ? 'Check! Your move.' : 'Your move.'); ePre();
}
$('eRestart').onclick = () => eStart(E.e, E.start);
$('eNewPos').onclick = () => eStart(E.e);
$('eNext').onclick = () => { const n = D.ENDGAMES[D.ENDGAMES.indexOf(E.e) + 1]; if (n) eStart(n); };
$('eHint').onclick = async () => { if (E.over || E.fen.split(' ')[1] !== E.me) return; const fen = E.fen; const r = await eng.search(fen, { depth: 18 }); if (E.fen !== fen || !r.best) return; const m = C.uciMove(fen, r.best); if (m) board.arrows([{ from: m.from, to: m.to, color: '#3a7bd5', w: 16, op: .8 }]); };
$('eShow').onclick = async () => { if (E.over || E.fen.split(' ')[1] !== E.me) return; const fen = E.fen; const r = await eng.search(fen, { depth: 18 }); if (E.fen !== fen || !r.best) return; const m = C.uciMove(fen, r.best); if (m) eUser(m, true); };

/* ======================================================================
   NOTATION
   ====================================================================== */
const N = { mode: 'find', on: false, score: 0, t0: 0, timer: 0, target: null, round: 0, fen: '', mv: null, tok: 0 };
modes.notation = {
  enter(arg) { if (arg && arg.mode) N.mode = arg.mode; $('nCoords').checked = false; nTabs(); nIdle(); },
  leave() { nStop(); board.el.classList.remove('blind'); board.set({ coords: settings.coords }); }
};
function nTabs() { for (const b of $('nModes').children) b.classList.toggle('on', b.dataset.n === N.mode); $('nBest').textContent = 'Best ' + (nt[N.mode] || 0); }
$('nModes').onclick = e => { const b = e.target.closest('button'); if (b) { nStop(); N.mode = b.dataset.n; nTabs(); nIdle(); } };
$('nCoords').onchange = () => board.set({ coords: $('nCoords').checked });
function nIdle() {
  const txt = { calc: 'A short line is written out. Picture it without moving pieces, then click where one piece ends up. 10 rounds.', blind: 'The pieces are hidden. Follow the opening moves in your head, then play (or type) the next move. 10 rounds.', find: 'A square name appears — click that square. 30 seconds.', name: 'A square lights up — type its name (like e4). 30 seconds.', read: 'A move appears in notation — play it on the board. 10 moves.', write: 'An arrow shows a move — type it in notation (like Nf3, exd5, O-O). 10 moves.' }[N.mode];
  $('nTask').textContent = txt; $('nBig').textContent = { find: 'e4', name: '?', read: 'Nf3', write: '→', calc: '🧠', blind: '🙈' }[N.mode]; board.el.classList.remove('blind'); $('nMsg').textContent = ''; $('nScore').textContent = 'Score 0';
  $('nTime').textContent = N.mode === 'find' || N.mode === 'name' ? '30s' : '0/10'; $('nStart').textContent = 'Start'; $('nStart').classList.remove('hidden');
  $('nInputRow').classList.toggle('hidden', !(N.mode === 'name' || N.mode === 'write' || N.mode === 'blind'));
  board.set({ fen: N.mode === 'find' || N.mode === 'name' ? '8/8/8/8/8/8/8/8 w - - 0 1' : C.START, coords: $('nCoords').checked, movable: null, onSquare: null, onMove: null, marks: {}, arrowList: [], last: null });
}
function nStop() { N.on = false; clearInterval(N.timer); N.tok++; }
function nOrient() { const s = $('nSide').value; board.set({ orient: s === 'r' ? (Math.random() < .5 ? 'w' : 'b') : s }); }
$('nStart').onclick = () => {
  nStop(); N.on = true; N.score = 0; N.round = 0; N.t0 = Date.now(); $('nStart').classList.add('hidden'); $('nMsg').textContent = ''; nOrient(); board.set({ coords: $('nCoords').checked });
  if (N.mode === 'find' || N.mode === 'name') {
    N.timer = setInterval(() => { const left = 30 - Math.floor((Date.now() - N.t0) / 1000); $('nTime').textContent = Math.max(0, left) + 's'; if (left <= 0) nEnd(); }, 200);
  }
  nRound(); if (N.mode === 'name' || N.mode === 'write' || N.mode === 'blind') { $('nInput').value = ''; $('nInput').focus(); }
};
function nRound() {
  $('nScore').textContent = 'Score ' + N.score;
  if (N.mode === 'find' || N.mode === 'name') {
    let sq; do { sq = C.FILES[rint(8)] + (1 + rint(8)); } while (sq === N.target); N.target = sq;
    if ($('nSide').value === 'r') nOrient();
    if (N.mode === 'find') { $('nBig').textContent = sq; board.set({ marks: {}, onSquare: s => nSquare(s) }); }
    else { $('nBig').textContent = '?'; board.set({ marks: { [sq]: 'target' }, onSquare: null }); }
    return;
  }
  if (N.round >= 10) return nEnd();
  board.el.classList.remove('blind');
  $('nTime').textContent = `${N.round + 1}/10`; if ($('nSide').value === 'r') nOrient();
  if (N.mode === 'calc') {
    const q = nCalcLine(N.round < 4 ? 1 : N.round < 7 ? 2 : 3); N.fen = q.fen; N.target = q.answer; N.end = q.end; N.busy = false;
    board.set({ fen: q.fen, last: null, marks: {}, arrowList: [], movable: null, onMove: null, onSquare: sq => nCalc(sq) });
    $('nBig').textContent = '?'; $('nTask').innerHTML = `Don’t move anything. Picture: <b>${esc(q.text)}</b><br>Where does the piece that played <b>${esc(q.first)}</b> end up? Click its square.`; return;
  }
  if (N.mode === 'blind') {
    const ls = LINES.filter(x => x.moves.length >= 4 && x.course.id !== 'mine'), x = pick(ls), k = Math.min(x.moves.length - 1, 3 + rint(Math.min(x.moves.length - 3, 2 + N.round)));
    let f = C.START, text = ''; for (let i = 0; i < k; i++) { const r = C.applyMove(f, C.sanToMove(f, x.moves[i])); text += (i % 2 === 0 ? (i / 2 + 1) + '.' : '') + r.san + ' '; f = r.fen; }
    const nx = C.applyMove(f, C.sanToMove(f, x.moves[k])); N.fen = f; N.mv = nx;
    board.el.classList.add('blind'); board.set({ fen: f, last: null, marks: {}, arrowList: [], movable: f.split(' ')[1], onMove: m => nBlind(m), onSquare: null });
    $('nBig').textContent = nx.san; $('nTask').innerHTML = `After <b>${esc(text.trim())}</b> — play <b>${esc(nx.san)}</b> on the hidden board (or type it).`; $('nInput').value = ''; return;
  }
  const fen = nRandomPos(), mv = nPickMove(fen); const r = C.applyMove(fen, mv); N.fen = fen; N.mv = r;
  if (N.mode === 'read') { $('nBig').textContent = r.san; board.set({ fen, last: null, marks: {}, arrowList: [], movable: fen.split(' ')[1], onMove: m => nRead(m), onSquare: null }); $('nTask').textContent = `${sideName(fen.split(' ')[1])} to move — play this move:`; }
  else { $('nBig').textContent = '→'; board.set({ fen, last: null, marks: { [r.from]: 'hint' }, movable: null, onSquare: null }); board.arrows([{ from: r.from, to: r.to, color: '#3a7bd5', w: 16, op: .85 }]); $('nTask').textContent = `${sideName(fen.split(' ')[1])} plays the arrow move. Write it:`; $('nInput').value = ''; $('nInput').focus(); }
}
function nCalcLine(n) {
  for (let t = 0; t < 80; t++) {
    let f = nRandomPos(); const start = f; const ms0 = C.legal(f).filter(m => /^[NBRQ]/.test(m.san)); if (!ms0.length) continue;
    const fp = f.split(' '); let num = +fp[5] || 1, white = fp[1] === 'w'; const say = r => { const pre = white ? num + '. ' : ''; if (!white) num++; white = !white; return pre + r.san; };
    let r = C.applyMove(f, pick(ms0)); const first = (white ? num + '. ' : num + '… ') + r.san; let text = first; if (!white) num++; white = !white; f = r.fen; let sq = r.to, ok = true;
    for (let k = 0; k < n && ok; k++) {
      if (C.stateOf(f)) { ok = false; break; }
      const om = C.legal(f).filter(m => m.to !== sq && !(m.castle)); if (!om.length) { ok = false; break; }
      const ro = C.applyMove(f, pick(om)); text += ' ' + say(ro); f = ro.fen; if (C.stateOf(f)) { ok = false; break; }
      const pm = C.legal(f).filter(m => m.from === sq && !m.castle); if (!pm.length) { ok = false; break; }
      const rp = C.applyMove(f, pick(pm)); text += ' ' + say(rp); f = rp.fen; sq = rp.to;
    }
    if (ok) return { fen: start, text, first, answer: sq, end: f };
  }
}
function nCalc(sq) {
  if (!N.on || N.mode !== 'calc' || N.busy) return; N.busy = true; const ok = sq === N.target;
  board.set({ fen: N.end, onSquare: null }); board.flash(N.target, 'good', 1400);
  if (ok) { N.score++; C.sound('good'); $('nMsg').textContent = `✓ ${N.target}`; $('nMsg').className = 'msg ok'; }
  else { C.sound('bad'); board.flash(sq, 'bad', 900); $('nMsg').textContent = `It ended on ${N.target}. Here’s the final position.`; $('nMsg').className = 'msg err'; }
  N.round++; $('nScore').textContent = 'Score ' + N.score; const tok = N.tok; setTimeout(() => { if (tok === N.tok && N.on) nRound(); }, ok ? 1100 : 2200);
}
function nBlind(m) {
  if (!N.on || N.mode !== 'blind') return; const r = C.applyMove(N.fen, m), ok = r && r.uci === N.mv.uci;
  board.el.classList.remove('blind'); board.set({ fen: r ? r.fen : N.fen, last: r ? [r.from, r.to] : null, movable: null });
  if (ok) { N.score++; C.sound('good'); board.flash(r.to, 'good', 500); $('nMsg').textContent = '✓ Seen it all'; $('nMsg').className = 'msg ok'; }
  else { C.sound('bad'); board.set({ fen: N.fen, last: null }); board.arrows([{ from: N.mv.from, to: N.mv.to, color: '#2f9e55', w: 14, op: .8 }]); $('nMsg').textContent = `${r ? r.san + ' — but ' : ''}the move was ${N.mv.san}. Here’s the position.`; $('nMsg').className = 'msg err'; }
  N.round++; $('nInput').value = ''; const tok = N.tok; setTimeout(() => { if (tok === N.tok && N.on) nRound(); }, ok ? 900 : 2200);
}
function nRandomPos() {
  if (Math.random() < 0.3) return pick(D.NOTATION_SPECIAL);
  for (let t = 0; t < 20; t++) { const g = new Chess(); const n = 6 + rint(34); for (let i = 0; i < n; i++) { const ms = g.moves({ verbose: true }); if (!ms.length) break; const caps = ms.filter(m => m.captured); g.move(caps.length && Math.random() < .35 ? pick(caps) : pick(ms)); } if (!g.game_over()) return g.fen(); }
  return C.START;
}
function nPickMove(fen) {
  const ms = C.legal(fen); const w = ms.map(m => 1 + (m.captured ? 2 : 0) + (m.castle || /O-O/.test(m.san) ? 6 : 0) + (m.promotion ? 4 : 0) + (/[+#]/.test(m.san) ? 2 : 0) + (/^[NBRQK][a-h1-8]x?[a-h][1-8]/.test(m.san) ? 4 : 0) + (m.flags && m.flags.includes('e') ? 6 : 0));
  let x = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < ms.length; i++) { x -= w[i]; if (x <= 0) return ms[i]; } return ms[0];
}
function nSquare(s) {
  if (!N.on || N.mode !== 'find') return;
  if (s === N.target) { N.score++; C.sound('good'); board.flash(s, 'good', 300); nRound(); }
  else { C.sound('bad'); board.flash(s, 'bad', 400); board.flash(N.target, 'target', 600); $('nMsg').textContent = `That was ${s}.`; }
}
function nRead(m) {
  if (!N.on) return; const r = C.applyMove(N.fen, m);
  const ok = r && r.uci === N.mv.uci;
  board.set({ fen: r ? r.fen : N.fen, last: r ? [r.from, r.to] : null, movable: null });
  if (ok) { N.score++; C.sound('good'); board.flash(r.to, 'good', 400); $('nMsg').textContent = '✓'; $('nMsg').className = 'msg ok'; }
  else { C.sound('bad'); $('nMsg').textContent = `${r ? r.san : 'That'} — but the move was ${N.mv.san}.`; $('nMsg').className = 'msg err'; board.arrows([{ from: N.mv.from, to: N.mv.to, color: '#2f9e55', w: 14, op: .8 }]); }
  N.round++; const tok = N.tok; setTimeout(() => { if (tok === N.tok && N.on) nRound(); }, ok ? 500 : 1500);
}
function nSubmit() {
  if (!N.on) return; const v = $('nInput').value.trim(); if (!v) return;
  if (N.mode === 'name') {
    const ok = v.toLowerCase() === N.target; $('nInput').value = '';
    if (ok) { N.score++; C.sound('good'); board.flash(N.target, 'good', 300); $('nMsg').textContent = ''; } else { C.sound('bad'); $('nMsg').textContent = `That was ${N.target}.`; $('nMsg').className = 'msg err'; }
    nRound(); return;
  }
  const m = C.sanToMove(N.fen, v.replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O'));
  if (N.mode === 'blind') { if (!m) { C.sound('illegal'); $('nMsg').textContent = `“${v}” isn’t legal here.`; $('nMsg').className = 'msg err'; $('nInput').select(); return; } return nBlind(m); }
  const ok = m && (m.from === N.mv.from) && (m.castle ? m.kdest === N.mv.to || m.to === N.mv.to : m.to === N.mv.to);
  if (ok) { N.score++; C.sound('good'); $('nMsg').textContent = `✓ ${N.mv.san}`; $('nMsg').className = 'msg ok'; }
  else { C.sound('bad'); $('nMsg').textContent = `It’s written ${N.mv.san}.`; $('nMsg').className = 'msg err'; }
  N.round++; $('nInput').value = ''; const tok = N.tok; setTimeout(() => { if (tok === N.tok && N.on) nRound(); }, ok ? 500 : 1600);
}
$('nInput').addEventListener('keydown', e => { if (e.key === 'Enter') nSubmit(); });
$('nInput').addEventListener('input', () => { if (N.mode === 'name' && /^[a-h][1-8]$/i.test($('nInput').value.trim())) nSubmit(); });
$('nSubmit').onclick = nSubmit;
function nEnd() {
  const was = N.on; nStop(); if (!was) return; board.set({ onSquare: null, movable: null, marks: {}, arrowList: [] });
  const best = nt[N.mode] || 0; if (N.score > best) { nt[N.mode] = N.score; store.set('nt', nt); }
  $('nBig').textContent = N.score; $('nTask').textContent = N.score > best ? 'New best score!' : `Score — your best is ${best}.`;
  $('nStart').textContent = 'Again'; $('nStart').classList.remove('hidden'); nTabs(); C.sound('end');
}


/* ======================================================================
   PLAY A COACH
   ====================================================================== */
const KL = { brilliant: ['Brilliant', '!!'], great: ['Great move', '!'], best: ['Best move', '★'], excellent: ['Excellent', '👍'], good: ['Good', '✓'], book: ['Book', '📖'], inacc: ['Inaccuracy', '?!'], mist: ['Mistake', '?'], miss: ['Miss', '✗'], blun: ['Blunder', '??'] };
KL.excellent[1] = '✓'; KL.book[1] = 'B';
const KC = { brilliant: '#1baca6', great: '#5c8bb0', best: '#81b64c', excellent: '#81b64c', good: '#77915f', book: '#a88865', inacc: '#d4a60f', mist: '#e58f2a', miss: '#ee6b55', blun: '#ca3431' };
const K = { on: false, over: false, me: 'w', lvl: 3, line: [], marks: [], tok: 0, pre: {}, waiting: false, view: null, reps: {}, savedId: null };
modes.coach = {
  enter() {
    $('kLvl').value = store.get('klvl', 3); kLvlTxt(); showEval(true); opp.boot().catch(() => {});
    setNav({ first: () => kView(0), back: () => kView((K.view == null ? K.line.length - 1 : K.view) - 1), fwd: () => kView((K.view == null ? K.line.length - 1 : K.view) + 1), last: () => kView(null), flip: () => { board.set({ orient: board.orient === 'w' ? 'b' : 'w' }); kRender(); } });
    if (K.line.length) { kRender(); if (K.on && !K.over && !K.waiting) kNext(); } else { board.set({ fen: C.START, orient: 'w' }); $('kMoves').innerHTML = '<span class="note">Pick a level and start.</span>'; }
  },
  leave() { K.tok++; opp.stop(); eng.stop(); }
};
function kLvlTxt() { const L = LV[+$('kLvl').value]; $('kLvlTxt').textContent = `${$('kLvl').value} · ${L.n} (${L.e})`; }
$('kLvl').oninput = kLvlTxt;
const kFen = () => K.line[K.line.length - 1].fen;
$('kGo').onclick = () => {
  K.lvl = +$('kLvl').value; store.set('klvl', K.lvl); K.me = $('kCol').value === 'r' ? (Math.random() < .5 ? 'w' : 'b') : $('kCol').value;
  K.line = [{ fen: C.START }]; K.marks = [null]; K.on = true; K.over = false; K.waiting = false; K.view = null; K.pre = {}; K.reps = { [C.posKey(C.START)]: 1 }; K.savedId = null; K.tok++;
  $('kSetup').classList.add('hidden'); $('kGame').classList.remove('hidden'); $('kSum').classList.add('hidden'); $('kReview').classList.add('hidden');
  board.set({ orient: K.me, badge: null }); C.sound('start'); setBar({ cp: 20 }); kLabel(null, 'Your move', K.me === 'w' ? 'You have White. Make your first move.' : 'You have Black. Stockfish moves first.'); kRender(); kNext();
};
function kLabel(cls, title, html) { $('kLabel').innerHTML = (cls ? C.badgeHtml(cls) : '') + esc(title); $('kCoach').innerHTML = html || ''; }
function kView(i) { if (!K.line.length) return; if (i != null && i >= K.line.length - 1) i = null; if (i != null && i < 0) i = 0; const prev = K.view == null ? K.line.length - 1 : K.view, now = i == null ? K.line.length - 1 : i; if (now === prev + 1) C.moveSound(K.line[now]); K.view = i; kRender(); }
function kRender() {
  if (K.view != null && K.view >= K.line.length - 1) K.view = null;
  const live = K.view == null, idx = live ? K.line.length - 1 : K.view, fen = K.line[idx].fen, last = idx > 0 ? K.line[idx] : null, mk = K.marks[idx];
  let bi = idx; if (live && !mk) { for (let j = idx; j > 0 && j >= idx - 1; j--) if (K.marks[j]) { bi = j; break; } }
  const bm = K.marks[bi], bsq = bm && K.line[bi] ? K.line[bi].to : null;
  board.set({ fen, last: last ? [last.from, last.to] : null, movable: live && K.on && !K.over && !K.waiting && fen.split(' ')[1] === K.me ? K.me : null, onMove: mv => kUser(mv), badge: bm && bsq ? { sq: bsq, cls: bm.c } : null, arrowList: live ? board.arrowList : [] });
  const fp = K.line[0].fen.split(' '); let n = 1, w = true, h = '';
  for (let i = 1; i < K.line.length; i++) { if (w) h += `<span class="n">${n}.</span>`; const m = K.marks[i]; h += `<a data-i="${i}" class="${i === idx ? 'on' : ''}">${esc(K.line[i].san)}${m ? C.badgeHtml(m.c, 'mini') : ''}</a> `; if (!w) n++; w = !w; }
  $('kMoves').innerHTML = h || '<span class="note">No moves yet.</span>'; showMove($('kMoves'));
  const oc = K.me === 'w' ? 'b' : 'w', topMe = board.orient !== K.me;
  const me = `<b>You</b>${C.materialHtml(fen, K.me)}`, op = `<b>Stockfish 19</b> <span class="note">L${K.lvl}</span>${C.materialHtml(fen, oc)}`;
  players(`<span>${topMe ? me : op}</span>`, `<span>${topMe ? op : me}</span>`);
  if (!live && mk && mk.text) { $('kCoach').innerHTML = mk.text; $('kLabel').innerHTML = `${C.badgeHtml(mk.c)}${esc(K.line[idx].san)} — ${esc(KL[mk.c][0])}`; }
}
$('kMoves').onclick = e => { const a = e.target.closest('a[data-i]'); if (a) kView(+a.dataset.i); };
function kBookName(n) { // longest repertoire line that matches the first n plies
  const sans = K.line.slice(1, n + 1).map(m => m.san.replace(/[+#]/g, ''));
  for (const side of ['w', 'b']) { let node = TRIE[side], ok = true; for (const sn of sans) { const k = Object.keys(node.c).find(x => x.replace(/[+#]/g, '') === sn); if (!k) { ok = false; break; } node = node.c[k]; } if (ok && node.ids.length) { const x = LINES_().find(l => l.line.id === node.ids[0]); return x ? x.course.name : 'Opening theory'; } }
  return null;
}
function kAnalyse(fen) { // cache an analysis of the position before your move
  if (!K.pre[fen]) K.pre[fen] = eng.search(fen, { depth: 14, multipv: 2 });
  return K.pre[fen];
}
function kNext() {
  if (!K.on || K.over) return; const fen = kFen();
  if (fen.split(' ')[1] === K.me) { kAnalyse(fen); kRender(); return; }
  kEngine();
}
async function kEngine() {
  const fen = kFen(), tok = ++K.tok, L = LV[K.lvl], t0 = Date.now(); let u = null;
  if (L.elo || L.mt) { const r = await opp.search(fen, { movetime: L.mt, elo: L.elo }); u = r.best; }
  else { const r = await opp.search(fen, { depth: L.d, multipv: L.mpv }); const ls = r.lines.filter(l => l && l.pv[0]); if (ls.length) { const top = C.scoreVal(ls[0]); const ok = ls.filter(l => top - C.scoreVal(l) <= L.loss); const wts = ok.map(l => Math.exp(-(top - C.scoreVal(l)) / (L.loss / 2.5))); let x = Math.random() * wts.reduce((a, b) => a + b, 0); u = ok[0].pv[0]; for (let i = 0; i < ok.length; i++) { x -= wts[i]; if (x <= 0) { u = ok[i].pv[0]; break; } } } if (Math.random() < L.rnd) { const m = pick(C.legal(fen)); u = m.from + m.to + (m.promotion || ''); } }
  const wait = Math.max(0, 450 - (Date.now() - t0)); if (wait) await C.sleep(wait);
  if (tok !== K.tok || kFen() !== fen || K.over) return;
  const r = u && C.playUci(fen, u); if (!r) return;
  kPush(r, null); if (!K.over) kNext();
}
function kPush(r, mark) {
  K.view = null; K.line.push(r); K.marks.push(mark); const k = C.posKey(r.fen); K.reps[k] = (K.reps[k] || 0) + 1; C.moveSound(r, r.fen.split(' ')[1] === K.me); kRender();
  const st = C.stateOf(r.fen), mover = r.fen.split(' ')[1] === 'w' ? 'b' : 'w';
  if (st === 'mate') return kEnd(mover === K.me ? 'You won by checkmate!' : 'You lost — checkmate.');
  if (st || K.reps[k] >= 3) return kEnd('Draw.');
}
async function kUser(mv) {
  if (!K.on || K.over || K.waiting) return; const fen = kFen(), r = C.applyMove(fen, mv); if (!r) return;
  const ply = K.line.length; K.waiting = true; board.set({ movable: null, arrowList: [] });
  kPush(r, null); if (K.over) { K.waiting = false; kClassifyLater(fen, r, ply); return; }
  kLabel(null, `${r.san}…`, '<span class="note">The coach is looking…</span>');
  const res = await kClassify(fen, r, ply); if (!K.on || K.line[ply] !== r) return;
  K.marks[ply] = res; kRender();
  kLabel(res.c, `${r.san} — ${KL[res.c][0]}`, res.text); if (res.ws) setBar(res.ws);
  if (res.c === 'brilliant' || res.c === 'great') C.sound('good'); else if (['blun', 'mist', 'miss'].includes(res.c)) C.sound('bad');
  const bad = ['inacc', 'mist', 'miss', 'blun'].includes(res.c);
  if (bad && res.best) { const m = C.uciMove(fen, res.best); if (m) board.arrows([{ from: m.from, to: m.castle ? m.kdest : m.to, color: '#2f9e55', w: 15, op: .75 }]); }
  if (bad && $('kPause').checked) { $('kRetry').classList.remove('hidden'); $('kCont').classList.remove('hidden'); return; }
  K.waiting = false; setTimeout(() => { if (K.line[ply] === r && !K.over) kNext(); }, bad ? 900 : 350);
}
async function kClassifyLater(fen, r, ply) { const res = await kClassify(fen, r, ply); K.marks[ply] = res; kRender(); kSummary(); }
async function kClassify(fen, r, ply) {
  let pre = await kAnalyse(fen); if (pre.cancelled || pre.error || !pre.lines.length) { delete K.pre[fen]; pre = await kAnalyse(fen); }
  const l0 = pre.lines && pre.lines[0], l1 = pre.lines && pre.lines[1];
  const book = ply <= 24 && kBookName(ply);
  const term = C.stateOf(r.fen);
  let post = null; if (!term) { post = await eng.search(r.fen, { depth: 14 }); }
  const bestWin = l0 ? C.winPct(l0) : 50, secWin = l1 ? C.winPct(l1) : null;
  const playedWin = term === 'mate' ? 100 : term ? 50 : (post && post.lines[0] ? 100 - C.winPct(post.lines[0]) : bestWin);
  const loss = Math.max(0, bestWin - playedWin), isBest = l0 && (r.uci === l0.pv[0] || loss < 1);
  const ws = term === 'mate' ? { mate: r.fen.split(' ')[1] === 'w' ? -1 : 1 } : term ? { cp: 0 } : post && post.lines[0] ? C.whitePov(post.lines[0], r.fen) : null;
  const bestSan = l0 ? sanOf(fen, l0.pv[0]) : '';
  let c;
  if (book && (!l0 || loss < 8)) c = 'book';
  else if (isBest) { if (C.isSacrifice(fen, r.uci) && playedWin >= 50 && bestWin < 97) c = 'brilliant'; else if (secWin != null && bestWin - secWin >= 15 && bestWin >= 35 && bestWin < 97) c = 'great'; else c = 'best'; }
  else if (loss < 3) c = 'excellent';
  else if (loss < 10) c = 'good';
  else if (bestWin >= 65 && playedWin >= 35 && loss < 30) c = 'miss';
  else c = loss >= 30 ? 'blun' : loss >= 20 ? 'mist' : 'inacc';
  let text = '';
  const wtxt = `<span class="note">Win chance ${Math.round(bestWin)}% → ${Math.round(playedWin)}%</span>`;
  if (c === 'book') text = `Book move — this is ${esc(book)} theory.`;
  else if (c === 'brilliant') text = `A brilliant sacrifice! You left material hanging, but taking it is bad for your opponent. ${wtxt}`;
  else if (c === 'great') text = `The only good move here — everything else was clearly worse${l1 ? ` (next best, ${esc(sanOf(fen, l1.pv[0]))}, was much weaker)` : ''}.`;
  else if (c === 'best') text = `That’s Stockfish’s top choice.`;
  else if (c === 'excellent') text = `Almost as good as the best move${bestSan ? ` (${esc(bestSan)})` : ''}.`;
  else if (c === 'good') text = `A decent move, but ${esc(bestSan)} was a bit stronger. ${wtxt}`;
  else {
    let why = '';
    try { const x = C.explain({ fen, played: r.uci, best: l0 && l0.pv[0], pvBest: l0 && l0.pv, pvAfter: post && post.lines[0] ? post.lines[0].pv : [], evalAfter: post && post.lines[0] ? { cp: post.lines[0].cp, mate: post.lines[0].mate } : {}, evalBefore: l0 ? { cp: l0.cp, mate: l0.mate } : {} }); why = x.why; } catch (e) {}
    const lead = c === 'miss' ? `You had a chance to win something big here and let it go.` : c === 'blun' ? 'This throws away a lot.' : c === 'mist' ? 'This makes your position clearly worse.' : 'A small slip.';
    text = `${lead} ${why ? `<div class="why">${esc(why)}</div>` : ''}Best was <span class="k">${esc(bestSan)}</span> (green arrow). ${wtxt}`;
  }
  return { c, text, ws, best: l0 && l0.pv[0], loss };
}
$('kRetry').onclick = () => {
  if (!K.waiting) return; K.line.pop(); K.marks.pop(); K.line.length > 0 && null; K.reps = {}; for (const m of K.line) { const k = C.posKey(m.fen); K.reps[k] = (K.reps[k] || 0) + 1; }
  K.waiting = false; $('kRetry').classList.add('hidden'); $('kCont').classList.add('hidden'); board.arrows([]); kLabel(null, 'Try again', 'Find a better move.'); kRender();
};
$('kCont').onclick = () => { K.waiting = false; $('kRetry').classList.add('hidden'); $('kCont').classList.add('hidden'); board.arrows([]); kNext(); };
$('kHint').onclick = async () => { if (!K.on || K.over || K.waiting || kFen().split(' ')[1] !== K.me) return; const fen = kFen(), pre = await kAnalyse(fen); const m = pre.best && C.uciMove(fen, pre.best); if (m && kFen() === fen) { board.marks = { [m.from]: 'hint' }; board.render(); $('kCoach').innerHTML = 'Hint: the highlighted piece has the best move.'; } };
$('kBest').onclick = async () => {
  if (!K.on || !K.line.length) return;
  // after a flagged move: explain what you should have played; otherwise: the best move in the current position
  const afterMine = K.waiting && K.line.length > 1, fen = afterMine ? K.line[K.line.length - 2].fen : kFen();
  if (!afterMine && (K.over || fen.split(' ')[1] !== K.me)) return;
  $('kBest').disabled = true; const prevHtml = $('kCoach').innerHTML;
  let pre = await kAnalyse(fen); if (pre.cancelled || !pre.lines.length) { delete K.pre[fen]; pre = await kAnalyse(fen); }
  $('kBest').disabled = false; const l0 = pre.lines[0]; if (!l0) return;
  const m = C.uciMove(fen, l0.pv[0]); if (!m) return;
  board.arrows([{ from: m.from, to: m.castle ? m.kdest : m.to, color: '#2f9e55', w: 16, op: .85 }]);
  if (!afterMine) { K.used = (K.used || 0) + 1; }
  const why = C.explainBest(fen, l0.pv, { cp: l0.cp, mate: l0.mate });
  const alt = pre.lines[1] ? ` <span class="note">Second choice: ${esc(sanOf(fen, pre.lines[1].pv[0]))} (${C.fmtScore(C.whitePov(pre.lines[1], fen))}).</span>` : '';
  $('kCoach').innerHTML = (afterMine ? prevHtml.replace(/<div class="why best">[\s\S]*?<\/div>/, '') : '') + `<div class="why best"><b>Best move: ${esc(sanOf(fen, l0.pv[0]))}</b> (${C.fmtScore(C.whitePov(l0, fen))}) — ${esc(why)}${alt}</div>`;
};
$('kResign').onclick = () => { if (K.on && !K.over) kEnd('You resigned.'); };
$('kNew').onclick = () => { K.tok++; opp.stop(); K.on = false; K.over = false; K.line = []; K.marks = []; $('kSetup').classList.remove('hidden'); $('kGame').classList.add('hidden'); $('kSum').classList.add('hidden'); board.set({ fen: C.START, movable: null, last: null, badge: null, arrowList: [] }); players('', ''); $('kMoves').innerHTML = ''; };
function kEnd(msg) {
  K.over = true; K.waiting = false; K.tok++; opp.stop(); $('kRetry').classList.add('hidden'); $('kCont').classList.add('hidden');
  kLabel(null, msg, 'Here’s how your moves rated. Review the game for the full breakdown.'); C.sound(/won/.test(msg) ? 'win' : /Draw/.test(msg) ? 'draw' : 'lose'); kRender(); kSummary();
  const res = /won/.test(msg) ? (K.me === 'w' ? '1-0' : '0-1') : /Draw/.test(msg) ? '1/2-1/2' : (K.me === 'w' ? '0-1' : '1-0');
  if (K.line.length > 2) { K.savedId = 'coach:' + Date.now(); mergeGames([{ id: K.savedId, src: 'local', pgn: C.toPgn(C.START, K.line.slice(1), { White: K.me === 'w' ? 'You' : 'Stockfish L' + K.lvl, Black: K.me === 'b' ? 'You' : 'Stockfish L' + K.lvl, Result: res }), white: K.me === 'w' ? 'You' : 'Stockfish L' + K.lvl, black: K.me === 'b' ? 'You' : 'Stockfish L' + K.lvl, result: res, date: Date.now(), tc: 'coach game', opening: kBookName(4) || '', userColor: K.me }]); $('kReview').classList.remove('hidden'); }
}
function kSummary() {
  const cnt = {}; let accs = [];
  K.marks.forEach(m => { if (m) { cnt[m.c] = (cnt[m.c] || 0) + 1; if (m.loss != null && m.c !== 'book') accs.push(Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * m.loss) - 3.1669))); } });
  $('kCnts').innerHTML = Object.keys(KL).map(k => `<span>${C.badgeHtml(k)}<b>${cnt[k] || 0}</b> ${esc(KL[k][0])}</span>`).join('');
  $('kAcc').textContent = accs.length ? 'Accuracy ' + Math.round(accs.reduce((a, b) => a + b, 0) / accs.length) + '%' : '';
  $('kSum').classList.remove('hidden');
}
$('kReview').onclick = () => { if (K.savedId) go('games', { review: K.savedId }); };

/* ======================================================================
   TACTICS COURSE
   ====================================================================== */
const T = { L: null, tok: 0, step: 0, fen: '', trying: false };
modes.tactics = {
  enter(arg) { if (arg && arg.id) { const L = D.TACTICS.find(x => x.id === arg.id); if (L) return tLesson(L); } tHome(); },
  leave() { T.tok++; }
};
function tHome() {
  $('tHome').classList.remove('hidden'); $('tLesson').classList.add('hidden'); board.set({ fen: C.START, orient: 'w', movable: null, last: null, arrowList: [] }); setNav(null);
  $('tList').innerHTML = D.TACTICS.map(L => { const n = (tac[L.id] || {}).n || 0; return `<button class="item" data-t="${L.id}"><div class="t"><b>${esc(L.name)}</b><span>${esc(L.what.split('. ')[0])}.</span></div><span class="pill ${n >= 5 ? 'g' : n ? 'b' : ''}">${n >= 5 ? 'Done ✓' : n + '/5'}</span></button>`; }).join('');
}
$('tList').onclick = e => { const b = e.target.closest('[data-t]'); if (b) tLesson(D.TACTICS.find(x => x.id === b.dataset.t)); };
$('tBack').onclick = () => { T.tok++; tHome(); };
function tLesson(L) {
  T.L = L; T.tok++; T.trying = false; $('tHome').classList.add('hidden'); $('tLesson').classList.remove('hidden');
  $('tName').textContent = L.name; $('tWhat').textContent = L.what; $('tSpot').innerHTML = L.spot.map(x => `<li>${esc(x)}</li>`).join('');
  const n = (tac[L.id] || {}).n || 0; $('tProg').textContent = n >= 5 ? 'Completed ✓' : `Practice ${n}/5`;
  $('tExCard').classList.toggle('hidden', !L.ex);
  if (L.ex) { T.fen = L.ex.fen; board.set({ fen: L.ex.fen, orient: L.ex.fen.split(' ')[1], movable: null, last: null, arrowList: [], marks: {} }); $('tExTxt').innerHTML = `${sideName(L.ex.fen.split(' ')[1])} to play. Can you find the ${esc(L.name.toLowerCase().replace(/s$/, ''))}?`; }
  else board.set({ fen: C.START, orient: 'w', movable: null, last: null, arrowList: [] });
  setNav({ flip: () => board.set({ orient: board.orient === 'w' ? 'b' : 'w' }) });
}
async function tAnimate(fromStep) {
  const L = T.L, mv = L.ex.moves.split(' '), tok = ++T.tok; let f = fromStep ? T.fen : L.ex.fen;
  if (!fromStep) { board.set({ fen: f, last: null, movable: null }); await C.sleep(400); }
  for (let i = fromStep || 0; i < mv.length; i++) { if (tok !== T.tok) return; const r = C.playUci(f, mv[i]); if (!r) break; f = r.fen; board.set({ fen: f, last: [r.from, r.to], movable: null }); C.moveSound(r); $('tExTxt').innerHTML = `<span class="k">${esc(r.san)}</span> — ${esc(L.ex.say[i] || '')}`; await C.sleep(1300); }
}
$('tShow').onclick = () => { T.trying = false; tAnimate(0); };
$('tTry').onclick = () => {
  const L = T.L; if (!L.ex) return; T.tok++; T.trying = true; T.fen = L.ex.fen;
  board.set({ fen: L.ex.fen, last: null, arrowList: [], marks: {}, movable: L.ex.fen.split(' ')[1], onMove: mv => {
    if (!T.trying) return; const want = L.ex.moves.split(' ')[0], r = C.applyMove(T.fen, mv); if (!r) return;
    if (r.uci === want || C.stateOf(r.fen) === 'mate') { T.trying = false; board.set({ fen: r.fen, last: [r.from, r.to], movable: null }); C.moveSound(r); C.sound('good'); board.flash(r.to, 'good', 800); $('tExTxt').innerHTML = `<span class="k">${esc(r.san)}</span> — correct! ${esc(L.ex.say[0] || '')}`; T.fen = r.fen; setTimeout(() => tAnimate(1), 1200); }
    else { C.sound('bad'); board.flash(r.to, 'bad', 700); $('tExTxt').innerHTML = `${esc(r.san)} isn’t it — look again for the ${esc(L.name.toLowerCase().replace(/s$/, ''))}.`; }
  } });
  $('tExTxt').textContent = 'Your move — find it.';
};
$('tPractice').onclick = () => go('puzzles', { src: 'lichess', theme: T.L.angle, lesson: T.L.id });

/* ======================================================================
   ANALYSIS
   ====================================================================== */
const A = Object.assign({ line: [{ fen: C.START }], cur: 0, v960: false, depth: 16, guess: false }, store.get('an', {}));
if (!Array.isArray(A.line) || !A.line.length || !C.validFen(A.line[0].fen)) { A.line = [{ fen: C.START }]; A.cur = 0; }
A.editing = false; A.ebd = {}; A.tool = 'wq'; A.res = null; A.lines = []; A.fen = null; A.depthNow = 0;
modes.analyze = {
  enter(arg) {
    showEval(true); C.R.v960 = A.v960; $('aDepth').value = A.depth; $('aDval').textContent = A.depth;
    if (arg && arg.pgn) aLoadPgn(arg.pgn, arg.cur);
    else if (arg && arg.fen) aLoadFen(arg.fen);
    board.set({ orient: arg && arg.flip ? 'b' : (arg ? 'w' : board.orient), onMove: mv => aMove(mv) });
    setNav({ first: () => aGo(0), back: () => aGo(A.cur - 1), fwd: () => aGo(A.cur + 1), last: () => aGo(A.line.length - 1), flip: () => { board.set({ orient: board.orient === 'w' ? 'b' : 'w' }); aUpdate(true); } });
    aUpdate();
  },
  leave() { eng.stop(); if (A.editing) aSetEditing(false); }
};
const aFen = () => A.line[A.cur].fen;
function aSave() { store.set('an', { line: A.line, cur: A.cur, v960: A.v960, depth: A.depth }); }
function aMove(mv) { const r = C.applyMove(aFen(), mv); if (!r) return; A.line = A.line.slice(0, A.cur + 1); A.line.push(r); A.cur++; C.moveSound(r); aUpdate(); }
function aGo(i) { const n = Math.max(0, Math.min(A.line.length - 1, i)); if (n === A.cur + 1) C.moveSound(A.line[n]); A.cur = n; aUpdate(); }
function aUpdate(keepEngine) {
  const m = A.line[A.cur];
  board.set({ fen: aFen(), last: A.cur ? [m.from, m.to] : null, movable: A.editing ? null : 'both' });
  { const top = board.orient === 'w' ? 'b' : 'w'; players(`<span><span class="note">${top === 'w' ? 'White' : 'Black'}</span>${C.materialHtml(aFen(), top)}</span>`, `<span><span class="note">${board.orient === 'w' ? 'White' : 'Black'}</span>${C.materialHtml(aFen(), board.orient)}</span>`); }
  const fp = A.line[0].fen.split(' '); let n = +fp[5] || 1, w = fp[1] === 'w', h = '';
  for (let i = 1; i < A.line.length; i++) { if (w) h += `<span class="n">${n}.</span>`; else if (i === 1) h += `<span class="n">${n}…</span>`; h += `<a data-i="${i}" class="${i === A.cur ? 'on' : ''}">${esc(A.line[i].san)}</a> `; if (!w) n++; w = !w; }
  $('aMoves').innerHTML = h || '<span class="note">No moves yet — drag a piece to start.</span>';
  showMove($('aMoves'));
  if (!keepEngine) aAnalyse(); else aRender(); aSave(); xpLoad();
}
$('aMoves').onclick = e => { const a = e.target.closest('a'); if (a) aGo(+a.dataset.i); };
let aRaf = 0; const aSched = () => { if (!aRaf) aRaf = requestAnimationFrame(() => { aRaf = 0; aRender(); }); };
function aAnalyse() {
  const fen = aFen(); A.lines = []; A.fen = fen; A.depthNow = 0; A.done = false;
  if (A.editing || C.stateOf(fen) || !C.engineSafe(fen)) { eng.stop(); A.fen = null; return aRender(); }
  eng.search(fen, { depth: A.depth, multipv: 3, chess960: A.v960, onInfo: j => { if (A.fen === fen && cur === 'analyze') { A.lines = j.lines.slice(); A.depthNow = j.depth; A.nps = j.nps; aSched(); } } })
    .then(r => { if (A.fen === fen && !r.cancelled) { if (r.lines.length) A.lines = r.lines; A.done = true; aSched(); } });
  aRender();
}
function aRender() {
  const fen = aFen(), over = C.stateOf(fen);
  $('aDepthTxt').textContent = A.fen === fen && A.depthNow ? `depth ${A.depthNow}/${A.depth}${A.nps ? ' · ' + Math.round(A.nps / 1000) + 'k nodes/s' : ''}${A.done ? ' · done' : ''}` : (A.editing ? 'editing — engine paused' : '');
  if (over) { const wl = fen.split(' ')[1] === 'w'; $('aBest').textContent = over === 'mate' ? (wl ? '0–1' : '1–0') : '½–½'; $('aScore').textContent = over === 'mate' ? 'Checkmate' : over === 'stale' ? 'Stalemate' : 'Draw'; $('aLines').innerHTML = ''; setBar(over === 'mate' ? { mate: wl ? -1 : 1 } : { cp: 0 }); board.arrows([]); return; }
  const l0 = A.fen === fen ? A.lines[0] : null, mv = l0 && C.uciMove(fen, l0.pv[0]);
  if (!mv) { $('aBest').textContent = '…'; $('aScore').textContent = ''; $('aLines').innerHTML = ''; board.arrows([]); return; }
  $('aBest').textContent = sanOf(fen, l0.pv[0]); const ws = C.whitePov(l0, fen); $('aScore').textContent = C.fmtScore(ws); setBar(ws);
  $('aLines').innerHTML = A.lines.map((l, i) => l ? `<button class="ln" data-i="${i}"><b>${C.fmtScore(C.whitePov(l, fen))}</b><span>${pvSan(fen, l.pv, 12)}</span></button>` : '').join('');
  const cols = ['#2f9e55', '#3a7bd5', '#8a8f98'], arr = [];
  if (!A.guess) for (let i = Math.min(A.lines.length, 3) - 1; i >= 0; i--) { const l = A.lines[i]; const m = l && C.uciMove(fen, l.pv[0]); if (m) arr.push({ from: m.from, to: m.castle ? m.kdest : m.to, color: cols[i], w: i ? 13 : 19, op: i ? .55 : .85 }); }
  board.arrows(arr);
}
$('aLines').onclick = e => { const b = e.target.closest('.ln'); if (!b || A.guess) return; const l = A.lines[+b.dataset.i]; const m = l && C.uciMove(aFen(), l.pv[0]); if (m) aMove(m); };
$('aPlay').onclick = () => { const l = A.fen === aFen() && A.lines[0]; const m = l && C.uciMove(aFen(), l.pv[0]); if (m) aMove(m); };
$('aGuess').onclick = () => { A.guess = !A.guess; $('aGuess').textContent = 'Guess mode: ' + (A.guess ? 'on (tap to reveal)' : 'off'); $('aGuess').setAttribute('aria-pressed', A.guess); $('aEng').classList.toggle('hidden-best', A.guess); aRender(); };
$('aDepth').oninput = e => { $('aDval').textContent = e.target.value; };
$('aDepth').onchange = e => { A.depth = +e.target.value; aSave(); aAnalyse(); };
$('aPlayHere').onclick = () => { if (A.v960) return aMsg('Play from here works for standard chess only.', true); if (C.stateOf(aFen())) return aMsg('The game is over in this position.', true); go('play', { fen: aFen(), me: aFen().split(' ')[1] }); };
$('aNew').onclick = () => { A.v960 = false; C.R.v960 = false; A.line = [{ fen: C.START }]; A.cur = 0; aMsg(''); aUpdate(); };
$('aNew960').onclick = () => { A.v960 = true; C.R.v960 = true; A.line = [{ fen: C.rand960() }]; A.cur = 0; aMsg('New Chess960 position.'); aUpdate(); };
$('aReview').onclick = () => {
  if (A.line.length < 3) return aMsg('Play or load a game first.', true);
  const pgn = C.toPgn(A.line[0].fen, A.line.slice(1), { Variant: A.v960 ? 'Chess960' : 'Standard' }); const id = 'an:' + Date.now();
  mergeGames([{ id, src: 'analysis', pgn, white: 'White', black: 'Black', result: '*', date: Date.now(), tc: '', opening: '', userColor: board.orient }]); go('games', { review: id });
};
function aMsg(t, err) { $('aMsg').textContent = t; $('aMsg').className = 'msg' + (err ? ' err' : ''); }
function aLoadFen(txt) {
  const p = txt.trim().split(/\s+/); while (p.length < 6) p.push(['w', '-', '-', '0', '1'][p.length - 1]); let fen = p.slice(0, 6).join(' ');
  if (!C.validFen(fen)) return aMsg('That FEN isn’t a legal position.', true);
  const is960 = C.needs960(fen); if (is960) fen = C.normCastle(fen); A.v960 = is960; C.R.v960 = is960;
  A.line = [{ fen: is960 ? fen : new Chess(fen).fen() }]; A.cur = 0; aMsg(is960 ? 'Chess960 position loaded.' : 'Position loaded.');
}
function aLoadPgn(txt, at) {
  const p = C.parsePgn(txt); if (!p.moves.length && p.error) return aMsg(p.error, true);
  A.v960 = p.v960; C.R.v960 = p.v960; A.line = [{ fen: p.start }].concat(p.moves); A.cur = at == null ? A.line.length - 1 : Math.min(at, A.line.length - 1);
  aMsg(p.error ? p.error + ` Loaded ${p.moves.length} half-moves.` : `Loaded ${p.moves.length} half-moves${p.v960 ? ' (Chess960)' : ''}.`, !!p.error);
}
$('aLoad').onclick = () => { const t = $('aPaste').value.trim(); if (!t) return aMsg('Paste a FEN or PGN first.', true); if (!/\[|\d\.\s*\S/.test(t) && t.split('/').length === 8) aLoadFen(t); else aLoadPgn(t); aUpdate(); };
function copy(t, what) { $('aPaste').value = t; if (navigator.clipboard) navigator.clipboard.writeText(t).then(() => aMsg(what + ' copied.'), () => aMsg(what + ' is in the box below — copy it from there.')); else aMsg(what + ' is in the box below.'); }
$('aCopyFen').onclick = () => copy(aFen(), 'FEN');
$('aCopyPgn').onclick = () => copy(C.toPgn(A.line[0].fen, A.line.slice(1), { Variant: A.v960 ? 'Chess960' : 'Standard' }), 'PGN');
/* editor */
const PCS = ['wk', 'wq', 'wr', 'wb', 'wn', 'wp', 'x', 'bk', 'bq', 'br', 'bb', 'bn', 'bp'];
$('aPal').innerHTML = PCS.map(p => `<button data-p="${p}" aria-label="${p === 'x' ? 'Eraser' : p}">${p === 'x' ? '✕' : `<i class="pc ${p}"></i>`}</button>`).join('');
const markTool = () => { for (const b of $('aPal').children) b.classList.toggle('on', b.dataset.p === A.tool); };
$('aPal').onclick = e => { const b = e.target.closest('button'); if (b) { A.tool = b.dataset.p; markTool(); } };
function aLoadEdit(fen, is960) { A.ebd = {}; const m = C.bmap(fen); for (const s in m) { const ch = m[s]; A.ebd[s] = (C.isW(ch) ? 'w' : 'b') + ch.toLowerCase(); } $('aTurn').value = fen.split(' ')[1]; const fl = C.rightsFlags(fen); for (const c of 'KQkq') $('ac' + c).checked = fl[c]; $('ae960').checked = is960; board.set({ editing: A.ebd }); }
function aSetEditing(on) {
  A.editing = on; $('aEditor').hidden = !on; $('aEdit').textContent = on ? 'Editing…' : 'Edit board';
  board.onEdit = sq => { if (A.tool === 'x' || A.ebd[sq] === A.tool) delete A.ebd[sq]; else A.ebd[sq] = A.tool; board.render(); };
  if (on) { aLoadEdit(aFen(), A.v960); markTool(); aMsg('Pick a piece, then click squares. Click a piece again to remove it.'); } else board.set({ editing: null });
  aUpdate();
}
$('aEdit').onclick = () => aSetEditing(!A.editing);
$('aeCancel').onclick = () => { aSetEditing(false); aMsg(''); };
$('aeStart').onclick = () => aLoadEdit(C.START, false);
$('aeRand').onclick = () => aLoadEdit(C.rand960(), true);
$('aeClear').onclick = () => { A.ebd = {}; for (const c of 'KQkq') $('ac' + c).checked = false; board.set({ editing: A.ebd }); };
$('aeDone').onclick = () => {
  const m = {}; for (const s in A.ebd) { const p = A.ebd[s]; m[s] = p[0] === 'w' ? p[1].toUpperCase() : p[1]; }
  const vals = Object.values(A.ebd);
  if (vals.filter(v => v === 'wk').length !== 1 || vals.filter(v => v === 'bk').length !== 1) return aMsg('Each side needs exactly one king.', true);
  const is960 = $('ae960').checked, t = $('aTurn').value; let cs = ''; for (const c of 'KQkq') if ($('ac' + c).checked) cs += c;
  let fen = C.placement(m) + ' ' + t + ' ' + (cs || '-') + ' - 0 1';
  if (is960) fen = C.normCastle(fen);
  else { const has = (sq, p) => m[sq] === p; let ok = ''; if (cs.includes('K') && has('e1', 'K') && has('h1', 'R')) ok += 'K'; if (cs.includes('Q') && has('e1', 'K') && has('a1', 'R')) ok += 'Q'; if (cs.includes('k') && has('e8', 'k') && has('h8', 'r')) ok += 'k'; if (cs.includes('q') && has('e8', 'k') && has('a8', 'r')) ok += 'q'; fen = C.placement(m) + ' ' + t + ' ' + (ok || '-') + ' - 0 1'; }
  if (!C.validFen(fen)) return aMsg('That position isn’t legal — the side not to move can’t be in check, and pawns can’t be on the first or last rank.', true);
  A.editing = false; $('aEditor').hidden = true; $('aEdit').textContent = 'Edit board'; board.set({ editing: null });
  A.v960 = is960; C.R.v960 = is960; A.line = [{ fen }]; A.cur = 0; aMsg(is960 ? 'Chess960 position set.' : 'Position set.'); aUpdate();
};


/* ======================================================================
   ACTIVITY, STREAK, DAILY WORKOUT
   ====================================================================== */
const activity = store.get('activity', {});
function act(n) { const d = C.dayNum(); activity[d] = (activity[d] || 0) + (n || 1); store.set('activity', activity); }
function streakDays() { let n = 0, d = C.dayNum(); if (!activity[d]) d--; while (activity[d]) { n++; d--; } return n; }
const W = { on: false, steps: [], i: 0, n: 0 };
function workoutPlan() {
  const steps = [];
  const due = dueItems().length; if (due) steps.push({ kind: 'mine', title: `Fix ${Math.min(3, due)} of your own mistakes`, mode: 'puzzles', arg: { src: 'mine' }, goal: Math.min(3, due) });
  const wk = weakReport(); const top = wk.themes[0]; const inf = top && C.THEME_INFO[top.k];
  steps.push({ kind: 'puzzle', title: inf ? `5 puzzles: ${inf.label.toLowerCase()}` : '5 puzzles', mode: 'puzzles', arg: { src: 'lichess', theme: inf ? inf.angle : 'mix' }, goal: 5 });
  const od = openingsDue(); if (od.length) steps.push({ kind: 'opening', title: `Drill ${Math.min(2, od.length)} opening line${od.length > 1 ? 's' : ''}`, mode: 'openings', arg: { due: true }, goal: Math.min(2, od.length) });
  else { const nl = nextNewLine(); if (nl) steps.push({ kind: 'opening', title: `Learn and drill: ${nl.line.name}`, mode: 'openings', arg: { drill: nl.line.id }, goal: 1 }); }
  const ne = D.ENDGAMES.find(e => !(eg[e.id] && eg[e.id].done)) || pick(D.ENDGAMES);
  steps.push({ kind: 'endgame', title: `Endgame: ${ne.name}`, mode: 'endgames', arg: { id: ne.id }, goal: 1 });
  return steps;
}
function wStart() { W.steps = workoutPlan(); W.i = 0; W.n = 0; W.on = true; C.sound('start'); wGo(); }
function wGo() {
  const s = W.steps[W.i]; if (!s) return wDone();
  W.n = 0; wRender(); go(s.mode, s.arg); wRender();
}
function wRender() {
  $('wbar').classList.toggle('hidden', !W.on); if (!W.on) return;
  const s = W.steps[W.i]; if (!s) return;
  $('wTitle').textContent = `Workout · step ${W.i + 1} of ${W.steps.length}`;
  $('wSub').textContent = `${s.title} — ${Math.min(W.n, s.goal)}/${s.goal}`;
  $('wBar').style.width = Math.round(((W.i + Math.min(1, W.n / s.goal)) / W.steps.length) * 100) + '%';
}
function wTick(kind) {
  if (!W.on) return; const s = W.steps[W.i]; if (!s || s.kind !== kind) return;
  W.n++; wRender();
  if (W.n >= s.goal) { C.sound('lpass'); toast(`Step ${W.i + 1} done!`); W.i++; setTimeout(() => { if (W.on) wGo(); }, 1300); }
}
function wDone() {
  W.on = false; wRender(); const days = store.get('workouts', []); if (!days.includes(C.dayNum())) days.push(C.dayNum()); store.set('workouts', days.slice(-400)); act(3);
  C.sound('win'); toast(`Workout complete! Streak: ${streakDays()} day${streakDays() === 1 ? '' : 's'}.`); go('progress');
}
$('wSkip').onclick = () => { W.i++; wGo(); };
$('wStop').onclick = () => { W.on = false; wRender(); };
$('hWorkout').onclick = () => wStart();
{ const he = modes.home.enter; modes.home.enter = function (a) { he.call(this, a); const n = streakDays(); $('hStreak').textContent = n ? `🔥 ${n}-day streak` : 'Train today to start a streak'; }; }

/* ======================================================================
   PROGRESS
   ====================================================================== */
function lineChart(el, series, opt) {
  opt = opt || {}; const W0 = el.clientWidth || 600, H = el.clientHeight || 180, pad = { l: 40, r: 10, t: 10, b: 22 };
  const pts = series.flatMap(s => s.pts); if (pts.length < 2) { el.innerHTML = `<p class="note" style="padding-top:60px;text-align:center">${esc(opt.empty || 'Not enough data yet.')}</p>`; return; }
  let x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x)), y0 = Math.min(...pts.map(p => p.y)), y1 = Math.max(...pts.map(p => p.y));
  if (opt.yMin != null) y0 = Math.min(y0, opt.yMin); if (opt.yMax != null) y1 = Math.max(y1, opt.yMax);
  if (x1 === x0) x1 = x0 + 1; const span = y1 - y0 || 10; y0 -= span * 0.08; y1 += span * 0.08;
  const X = x => pad.l + (x - x0) / (x1 - x0) * (W0 - pad.l - pad.r), Y = y => pad.t + (1 - (y - y0) / (y1 - y0)) * (H - pad.t - pad.b);
  const ticks = []; const step = Math.pow(10, Math.floor(Math.log10((y1 - y0) / 3))); const st = [1, 2, 5, 10].map(m => m * step).find(s => (y1 - y0) / s <= 5) || step * 10;
  for (let v = Math.ceil(y0 / st) * st; v <= y1; v += st) ticks.push(v);
  const fmtD = t => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  let svg = ticks.map(v => `<line x1="${pad.l}" x2="${W0 - pad.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="currentColor" opacity=".12"/><text x="${pad.l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="currentColor" opacity=".6">${Math.round(v)}</text>`).join('');
  svg += `<text x="${pad.l}" y="${H - 5}" font-size="11" fill="currentColor" opacity=".6">${fmtD(x0)}</text><text x="${W0 - pad.r}" y="${H - 5}" text-anchor="end" font-size="11" fill="currentColor" opacity=".6">${fmtD(x1)}</text>`;
  for (const s of series) { if (!s.pts.length) continue; const d = s.pts.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' '); svg += `<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2.2" stroke-linejoin="round"/>`; if (s.pts.length < 40) svg += s.pts.map(p => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="2.6" fill="${s.color}"/>`).join(''); }
  el.innerHTML = `<svg viewBox="0 0 ${W0} ${H}" style="color:var(--ink)">${svg}</svg>`;
}
modes.progress = {
  enter() { $('main').classList.add('noboard'); this.render(); },
  render() {
    // streak heatmap: last 18 weeks
    const today = C.dayNum(), start = today - 7 * 18 + 1 - ((today + 4) % 7); let h = '';
    for (let d = start; d <= today; d++) { const n = activity[d] || 0; h += `<i class="${n >= 12 ? 'l4' : n >= 6 ? 'l3' : n >= 3 ? 'l2' : n ? 'l1' : ''}" title="${new Date(d * 86400000).toLocaleDateString()}: ${n}"></i>`; }
    $('prHeat').innerHTML = h; const sd = streakDays(); $('prStreak').textContent = `${sd} day streak`;
    const wk = store.get('workouts', []).length; $('prHeatNote').textContent = `${Object.keys(activity).length} active days · ${wk} workout${wk === 1 ? '' : 's'} completed`;
    // puzzle rating
    const ph = store.get('pzHist', []); $('prPzNow').textContent = 'Now ' + Math.round(pz.rating);
    lineChart($('prPz'), [{ color: '#3a7bd5', pts: ph.map(p => ({ x: p.t, y: p.r })) }], { empty: 'Solve some rated puzzles to see your rating move.' });
    // online ratings by time control
    const by = {}; for (const g of games) { if (!['chess.com', 'lichess'].includes(g.src)) continue; const r = +(g.userColor === 'w' ? g.wElo : g.bElo); if (!r || !g.date) continue; const k = `${g.src} ${g.tc || ''}`.trim(); (by[k] = by[k] || []).push({ x: g.date, y: r }); }
    const cols = ['#2f9e55', '#3a7bd5', '#e58f2a', '#a855f7', '#d0453a', '#0ea5a4']; const keys = Object.keys(by).sort((a, b) => by[b].length - by[a].length).slice(0, 5);
    lineChart($('prRt'), keys.map((k, i) => ({ color: cols[i], pts: by[k].sort((a, b) => a.x - b.x) })), { empty: 'Import your games to chart your chess.com / Lichess rating.' });
    $('prRtKeys').innerHTML = keys.map((k, i) => `<span class="pill"><b style="color:${cols[i]}">●</b> ${esc(k)} · ${by[k].sort((a, b) => a.x - b.x)[by[k].length - 1].y}</span>`).join('');
    // accuracy
    const ac = games.filter(g => g.review && g.review.acc && g.review.acc[g.userColor] != null && g.date).map(g => ({ x: g.date, y: g.review.acc[g.userColor] })).sort((a, b) => a.x - b.x);
    $('prAccNow').textContent = ac.length ? `Last 5 avg ${Math.round(ac.slice(-5).reduce((s, p) => s + p.y, 0) / Math.min(5, ac.length))}%` : '';
    lineChart($('prAcc'), [{ color: '#2f9e55', pts: ac }], { yMin: 50, yMax: 100, empty: 'Review your games to chart your accuracy.' });
    // weak spots trend
    const cut = Date.now() - 30 * 86400000, recent = {}, older = {};
    for (const g of games) { const r = g.review; if (!r || r.v !== 2) continue; const tgt = (g.date || 0) >= cut ? recent : older; for (const t of r.tags || []) if (t.mover === g.userColor) for (const k of t.themes) tgt[k] = (tgt[k] || 0) + 1; }
    const nR = games.filter(g => g.review && (g.date || 0) >= cut).length || 1, nO = games.filter(g => g.review && (g.date || 0) < cut).length || 1;
    const ks = [...new Set([...Object.keys(recent), ...Object.keys(older)])].filter(k => C.THEME_INFO[k]).sort((a, b) => (recent[b] || 0) - (recent[a] || 0)).slice(0, 8);
    $('prWeak').innerHTML = ks.length ? `<table style="width:100%;border-collapse:collapse;font-size:14px"><tr class="note"><td>Pattern</td><td style="text-align:right">Per game, last 30 days</td><td style="text-align:right">Before</td><td></td></tr>` + ks.map(k => { const a = (recent[k] || 0) / nR, b = (older[k] || 0) / nO; return `<tr><td>${esc(C.THEME_INFO[k].label)}</td><td style="text-align:right">${a.toFixed(1)}</td><td style="text-align:right">${b.toFixed(1)}</td><td style="text-align:right">${a < b ? '<span class="pill g">better</span>' : a > b ? '<span class="pill r">worse</span>' : ''}</td></tr>`; }).join('') + '</table>' : '<p class="note">Review a few games to see your patterns change over time.</p>';
  }
};
new ResizeObserver(() => { if (cur === 'progress') modes.progress.render(); }).observe($('side'));

/* ======================================================================
   SIGN IN WITH LICHESS + SYNC
   ====================================================================== */
const AUTH = (() => { try { return JSON.parse(localStorage.getItem('jc_auth') || 'null'); } catch (e) { return null; } })();
function saveAuth(a) { try { if (a) localStorage.setItem('jc_auth', JSON.stringify(a)); else localStorage.removeItem('jc_auth'); } catch (e) {} }
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const CLIENT_ID = 'jasithis-chess', redirectUri = () => location.origin + location.pathname;
async function liSignIn() {
  if (inClaude) { $('syncMsg').textContent = 'Sign-in works on your Cloudflare site, not inside the claude.ai preview.'; $('syncMsg').className = 'msg err'; return; }
  const ver = b64u(crypto.getRandomValues(new Uint8Array(32))), chal = b64u(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ver))), state = b64u(crypto.getRandomValues(new Uint8Array(12)));
  sessionStorage.setItem('jc_pkce', JSON.stringify({ ver, state }));
  location.href = `https://lichess.org/oauth?response_type=code&client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(redirectUri())}&code_challenge_method=S256&code_challenge=${chal}&state=${state}`;
}
async function liCallback() {
  const q = new URLSearchParams(location.search); if (!q.get('code') && !q.get('error')) return false;
  history.replaceState(null, '', location.pathname + '#home');
  if (q.get('error')) { toast('Lichess sign-in was cancelled.'); return true; }
  const pk = JSON.parse(sessionStorage.getItem('jc_pkce') || '{}'); sessionStorage.removeItem('jc_pkce');
  if (!pk.ver || pk.state !== q.get('state')) { toast('Sign-in failed (state mismatch). Try again.'); return true; }
  try {
    const r = await fetch('https://lichess.org/api/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: q.get('code'), code_verifier: pk.ver, redirect_uri: redirectUri(), client_id: CLIENT_ID }) });
    const t = await r.json(); if (!t.access_token) throw new Error(t.error_description || 'no token');
    const lr = await fetch('api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lichessToken: t.access_token }) });
    const lj = await lr.json(); if (!lr.ok) throw new Error(lj.error || 'login failed');
    saveAuth({ session: lj.session, username: lj.username, liToken: t.access_token }); Object.assign(AUTH_STATE, { session: lj.session, username: lj.username, liToken: t.access_token });
    if (!store.get('uLi', '')) store.set('uLi', lj.username);
    toast(`Signed in as ${lj.username}.`); await syncFirst();
  } catch (e) { toast('Sign-in failed: ' + e.message); }
  return true;
}
const AUTH_STATE = AUTH || {};
const api = (path, opt) => fetch('api/' + path, Object.assign({}, opt, { headers: Object.assign({ authorization: 'Bearer ' + AUTH_STATE.session, 'content-type': 'application/json' }, (opt || {}).headers) }));
const localUpdated = () => +(localStorage.getItem('jc_updated') || 0);
let pushT = 0, syncing = false;
const origSet = store.set;
let booted = false;
store.set = (k, v) => { origSet(k, v); if (!booted || /^(lastImport|an|ztheme|zdiff|zsrc)$/.test(k)) return; try { localStorage.setItem('jc_updated', String(Date.now())); } catch (e) {} if (AUTH_STATE.session && k !== 'lastImport') { clearTimeout(pushT); pushT = setTimeout(syncPush, 4000); } };
function applyRemote(data, updated) { try { const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('ct_')) ks.push(k); } ks.forEach(k => localStorage.removeItem(k)); for (const [k, v] of Object.entries(data)) if (k.startsWith('ct_')) localStorage.setItem(k, v); localStorage.setItem('jc_updated', String(updated)); localStorage.setItem('jc_synced', String(Date.now())); } catch (e) {} sessionStorage.setItem('jc_pulled', '1'); location.reload(); }
async function syncPush() {
  if (!AUTH_STATE.session || syncing) return; syncing = true;
  try { const r = await api('sync', { method: 'PUT', body: JSON.stringify({ data: backupData().data, updated: localUpdated() || Date.now() }) }); if (r.status === 401) return signedOut(); if (r.status === 409) { await syncPull(true); return; } localStorage.setItem('jc_synced', String(Date.now())); syncUi(); } catch (e) {} finally { syncing = false; }
}
async function syncPull(force) {
  const r = await api('sync'); if (r.status === 401) return signedOut(); const j = await r.json();
  if (j.data && (force || j.updated > localUpdated())) { if (sessionStorage.getItem('jc_pulled') && !force) { sessionStorage.removeItem('jc_pulled'); return; } applyRemote(j.data, j.updated); }
}
async function syncFirst() {
  const r = await api('sync'); const j = await r.json(); const hasLocal = games.length || pz.n || deck.length || Object.keys(op).length;
  if (j.data && hasLocal && !localStorage.getItem('jc_synced')) { $('syncChoice').classList.remove('hidden'); $('useCloud').onclick = () => applyRemote(j.data, j.updated); $('useLocal').onclick = () => { $('syncChoice').classList.add('hidden'); localStorage.setItem('jc_updated', String(Date.now())); syncPush(); }; syncUi(); return; }
  if (j.data) applyRemote(j.data, j.updated); else syncPush();
}
function signedOut() { saveAuth(null); for (const k in AUTH_STATE) delete AUTH_STATE[k]; syncUi(); }
function syncUi() {
  const on = !!AUTH_STATE.session; $('liSignIn').classList.toggle('hidden', on); $('liSignOut').classList.toggle('hidden', !on); $('syncNow').classList.toggle('hidden', !on);
  const s = +(localStorage.getItem('jc_synced') || 0);
  $('syncState').textContent = on ? `Signed in as ${AUTH_STATE.username}${s ? ' · synced ' + new Date(s).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : ''}` : '';
}
$('liSignIn').onclick = liSignIn;
$('liSignOut').onclick = async () => { try { await api('logout', { method: 'POST' }); } catch (e) {} signedOut(); toast('Signed out. Your progress stays on this device.'); };
$('syncNow').onclick = async () => { $('syncMsg').textContent = 'Syncing…'; $('syncMsg').className = 'msg'; await syncPush(); await syncPull(false); $('syncMsg').textContent = 'Up to date.'; $('syncMsg').className = 'msg ok'; };

/* ======================================================================
   PLAY A FRIEND
   ====================================================================== */
const FR = { ws: null, room: null, color: null, start: C.START, moves: [], line: [], result: null, pid: (() => { let p = localStorage.getItem('jc_pid'); if (!p) { p = b64u(crypto.getRandomValues(new Uint8Array(9))).toLowerCase().replace(/[^a-z0-9]/g, 'x'); localStorage.setItem('jc_pid', p); } return p; })(), retry: 0 };
modes.friend = {
  enter(arg) {
    if (arg && arg.room) return frJoin(arg.room);
    if (FR.room) { frRender(); return; }
    $('fSetup').classList.remove('hidden'); $('fGame').classList.add('hidden'); board.set({ fen: C.START, orient: 'w', movable: null });
  },
  leave() {}
};
function frLink(id) { return `${location.origin}${location.pathname}#friend-${id}`; }
$('fCreate').onclick = () => {
  if (inClaude) { $('fMsg').textContent = 'Playing a friend works on your Cloudflare site, not inside the claude.ai preview.'; $('fMsg').className = 'msg err'; return; }
  const id = Math.random().toString(36).slice(2, 10); const c = $('fCol').value === 'r' ? (Math.random() < .5 ? 'w' : 'b') : $('fCol').value;
  history.replaceState(null, '', '#friend-' + id); frJoin(id, c);
};
function frJoin(id, want) {
  FR.room = id; FR.moves = []; FR.result = null; $('fSetup').classList.add('hidden'); $('fGame').classList.remove('hidden');
  $('fLink').value = frLink(id); $('fChat').innerHTML = ''; frConnect(want);
}
function frConnect(want) {
  try { FR.ws && FR.ws.close(); } catch (e) {}
  const u = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${location.pathname.replace(/[^/]*$/, '')}api/room/${FR.room}?player=${FR.pid}${want ? '&color=' + want : ''}`;
  const ws = new WebSocket(u); FR.ws = ws; $('fStatus').textContent = 'Connecting…';
  ws.onmessage = e => frMsg(JSON.parse(e.data));
  ws.onclose = () => { if (FR.ws === ws && cur === 'friend' && FR.room && FR.retry < 5) { FR.retry++; setTimeout(() => frConnect(), 1500); } };
  ws.onopen = () => { FR.retry = 0; };
}
function frReplay(g) {
  FR.start = g.start || C.START; FR.moves = g.moves.slice(); FR.result = g.result; FR.line = [{ fen: FR.start }];
  for (const u of FR.moves) { const r = C.playUci(FR.line[FR.line.length - 1].fen, u); if (!r) break; FR.line.push(r); }
}
function frMsg(m) {
  if (m.type === 'hello') { FR.color = m.color; FR.seats = Object.keys(m.game.seats || {}); FR.reason = ''; $('fDrawOffer').classList.add('hidden'); frReplay(m.game); board.set({ orient: FR.color === 'b' ? 'b' : 'w' }); frRender(); }
  else if (m.type === 'move') { if (m.ply === FR.line.length) { const r = C.playUci(FR.line[FR.line.length - 1].fen, m.uci); if (r) { FR.line.push(r); FR.moves.push(m.uci); C.moveSound(r, r.fen.split(' ')[1] === FR.color); frCheckEnd(); } } frRender(); }
  else if (m.type === 'reject') { frReplay(m.game); frRender(); }
  else if (m.type === 'result') { FR.result = m.result; FR.reason = m.reason; C.sound(m.result === '1/2-1/2' ? 'draw' : (m.result === '1-0') === (FR.color === 'w') ? 'win' : 'lose'); frRender(); }
  else if (m.type === 'presence') { FR.seats = m.seats; frRender(); }
  else if (m.type === 'chat') {
    if (m.text === '__draw_offer__') { if (m.from !== FR.color) $('fDrawOffer').classList.remove('hidden'); else frChat('You offered a draw.'); return; }
    if (m.text === '__draw_no__') { frChat(m.from === FR.color ? 'You declined the draw.' : 'Draw declined.'); return; }
    frChat(`${m.from === FR.color ? 'You' : 'Friend'}: ${m.text}`);
  }
}
function frChat(t) { const d = document.createElement('div'); d.textContent = t; $('fChat').appendChild(d); $('fChat').scrollTop = 1e6; C.sound('notify'); }
function frSend(o) { try { FR.ws.send(JSON.stringify(o)); } catch (e) {} }
function frCheckEnd() {
  const f = FR.line[FR.line.length - 1].fen, st = C.stateOf(f); if (!st || FR.result) return;
  const loser = f.split(' ')[1]; if (FR.color === 'spectator') return;
  frSend({ type: 'result', result: st === 'mate' ? (loser === 'w' ? '0-1' : '1-0') : '1/2-1/2', reason: st === 'mate' ? 'checkmate' : st === 'stale' ? 'stalemate' : 'draw' });
}
function frRender() {
  const f = FR.line.length ? FR.line[FR.line.length - 1].fen : C.START, last = FR.line.length > 1 ? FR.line[FR.line.length - 1] : null;
  const myTurn = !FR.result && FR.color === f.split(' ')[1] && (FR.seats || []).length === 2;
  board.set({ fen: f, last: last ? [last.from, last.to] : null, movable: myTurn ? FR.color : null, onMove: mv => { const r = C.applyMove(f, mv); if (!r) return; FR.line.push(r); FR.moves.push(r.uci); C.moveSound(r); frSend({ type: 'move', uci: r.uci, ply: FR.moves.length - 1 }); frCheckEnd(); frRender(); } });
  const both = (FR.seats || []).length === 2;
  $('fLinkRow').classList.toggle('hidden', both && FR.line.length > 1);
  $('fStatus').textContent = FR.result ? `${FR.result === '1/2-1/2' ? 'Draw' : ((FR.result === '1-0') === (FR.color === 'w') ? 'You won' : 'You lost')}${FR.reason ? ' — ' + FR.reason : ''}` : !both ? 'Waiting for your friend — send them the link' : FR.color === 'spectator' ? 'Watching' : myTurn ? 'Your move' : 'Friend’s move';
  $('fRematch').classList.toggle('hidden', !FR.result); $('fDraw').disabled = !!FR.result; $('fResign').disabled = !!FR.result;
  let h = '', n = 1; for (let i = 1; i < FR.line.length; i++) { if (i % 2 === 1) h += `<span class="n">${n++}.</span>`; h += `<a class="${i === FR.line.length - 1 ? 'on' : ''}">${esc(FR.line[i].san)}</a> `; }
  $('fMoves').innerHTML = h || '<span class="note">No moves yet.</span>'; showMove($('fMoves'));
  const top = board.orient === 'w' ? 'b' : 'w'; players(`<span><b>${top === FR.color ? 'You' : 'Friend'}</b>${C.materialHtml(f, top)}</span>`, `<span><b>${board.orient === FR.color ? 'You' : 'Friend'}</b>${C.materialHtml(f, board.orient)}</span>`);
}
$('fCopy').onclick = () => { const v = $('fLink').value; if (navigator.share && matchMedia('(pointer:coarse)').matches) navigator.share({ title: 'Play me on Jasithis Chess', url: v }).catch(() => {}); else if (navigator.clipboard) navigator.clipboard.writeText(v).then(() => toast('Link copied — send it to your friend.')); };
$('fResign').onclick = () => { if (!FR.result && FR.color !== 'spectator') frSend({ type: 'result', result: FR.color === 'w' ? '0-1' : '1-0', reason: 'resignation' }); };
$('fDraw').onclick = () => frSend({ type: 'chat', text: '__draw_offer__' });
$('fDrawYes').onclick = () => { $('fDrawOffer').classList.add('hidden'); frSend({ type: 'result', result: '1/2-1/2', reason: 'agreed' }); };
$('fDrawNo').onclick = () => { $('fDrawOffer').classList.add('hidden'); frSend({ type: 'chat', text: '__draw_no__' }); };
$('fRematch').onclick = () => frSend({ type: 'rematch' });
$('fLeave').onclick = () => { FR.room = null; try { FR.ws.close(); } catch (e) {} FR.ws = null; history.replaceState(null, '', '#friend'); modes.friend.enter(); };
$('fSend').onclick = () => { const t = $('fSay').value.trim(); if (t) { frSend({ type: 'chat', text: t }); $('fSay').value = ''; } };
$('fSay').addEventListener('keydown', e => { if (e.key === 'Enter') $('fSend').onclick(); });

/* ======================================================================
   GUESS THE MOVE (master games)
   ====================================================================== */
const GS = { g: null, line: [], i: 0, score: 0, max: 0, tok: 0, tries: 0 };
modes.guess = {
  enter() { gsHome(); },
  leave() { GS.tok++; }
};
function gsHome() {
  $('gsHome').classList.remove('hidden'); $('gsPlay').classList.add('hidden'); board.set({ fen: C.START, orient: 'w', movable: null, last: null }); setNav(null);
  const best = store.get('gsBest', {});
  $('gsHome').innerHTML = `<div class="card"><h3>Guess the move</h3><p class="note" style="margin:0">Play through famous games as the winner. Predict each move: 10 points for the master’s move, partial points for a move Stockfish rates almost as well.</p></div>` + D.MASTERS.map(m => `<button class="item" data-g="${m.id}"><div class="t"><b>${esc(m.name)} (${m.year})</b><span>${esc(m.players)} · you play ${sideName(m.side)}</span></div>${best[m.id] != null ? `<span class="pill g">Best ${best[m.id]}%</span>` : '<span class="pill">Play</span>'}</button>`).join('');
}
$('gsHome').onclick = e => { const b = e.target.closest('[data-g]'); if (b) gsStart(D.MASTERS.find(m => m.id === b.dataset.g)); };
$('gsBack').onclick = () => { GS.tok++; gsHome(); };
function gsStart(m) {
  GS.g = m; GS.tok++; GS.score = 0; GS.max = 0; GS.i = 0; GS.line = [{ fen: C.START }];
  for (const t of m.moves.split(/\s+/).map(x => x.replace(/^\d+\./, '')).filter(Boolean)) { const mv = C.sanToMove(GS.line[GS.line.length - 1].fen, t); const r = C.applyMove(GS.line[GS.line.length - 1].fen, mv); GS.line.push(r); }
  $('gsHome').classList.add('hidden'); $('gsPlay').classList.remove('hidden');
  $('gsTitle').textContent = m.name; $('gsSub').textContent = `${m.players}, ${m.year}. ${m.about}`;
  board.set({ orient: m.side, onMove: mv => gsMove(mv), arrowList: [], marks: {} });
  setNav({ flip: () => board.set({ orient: board.orient === 'w' ? 'b' : 'w' }) });
  gsAdvance();
}
function gsFen() { return GS.line[GS.i].fen; }
function gsRender(txt) {
  const last = GS.i ? GS.line[GS.i] : null;
  board.set({ fen: gsFen(), last: last ? [last.from, last.to] : null, movable: GS.i < GS.line.length - 1 && gsFen().split(' ')[1] === GS.g.side ? GS.g.side : null });
  let h = '', n = 1; for (let i = 1; i <= GS.i; i++) { if (i % 2 === 1) h += `<span class="n">${n++}.</span>`; h += `<a class="${i === GS.i ? 'on' : ''}">${esc(GS.line[i].san)}</a> `; }
  $('gsMoves').innerHTML = h; showMove($('gsMoves'));
  $('gsScore').textContent = `${GS.score} / ${GS.max} pts`; if (txt != null) $('gsCoach').innerHTML = txt;
}
async function gsAdvance() {
  const tok = GS.tok;
  while (GS.i < GS.line.length - 1 && gsFen().split(' ')[1] !== GS.g.side) { await C.sleep(GS.i ? 650 : 300); if (tok !== GS.tok) return; GS.i++; C.moveSound(GS.line[GS.i], true); gsRender(); }
  if (GS.i >= GS.line.length - 1) return gsEnd();
  GS.tries = 0; gsRender(`${moveNo(gsFen())} — what did ${GS.g.side === 'w' ? 'White' : 'Black'} play here?`);
}
async function gsMove(mv) {
  const fen = gsFen(), want = GS.line[GS.i + 1], r = C.applyMove(fen, mv); if (!r) return; const tok = GS.tok;
  board.set({ fen: r.fen, last: [r.from, r.to], movable: null }); C.moveSound(r);
  let pts = 0, msg = '';
  if (r.uci === want.uci) { pts = 10; msg = `<span class="k">${esc(want.san)}</span> — exactly what was played! +10`; C.sound('good'); }
  else {
    $('gsCoach').innerHTML = 'Checking your move…';
    const [a, b] = [await eng.search(want.fen, { depth: 13 }), await eng.search(r.fen, { depth: 13 })]; if (tok !== GS.tok) return;
    const wa = a.lines[0] ? 100 - C.winPct(a.lines[0]) : 50, wb = C.stateOf(r.fen) === 'mate' ? 100 : b.lines[0] ? 100 - C.winPct(b.lines[0]) : 50, gap = wa - wb;
    pts = gap <= 2 ? 8 : gap <= 6 ? 5 : gap <= 12 ? 2 : 0;
    msg = `You played <span class="k">${esc(r.san)}</span>${pts ? ` — a good alternative (+${pts})` : ' — not as strong'}. The game continued <span class="k">${esc(want.san)}</span>.`;
    if (!pts) C.sound('bad');
  }
  GS.score += pts; GS.max += 10;
  await C.sleep(pts === 10 ? 500 : 1400); if (tok !== GS.tok) return;
  GS.i++; C.moveSound(GS.line[GS.i]); gsRender(msg); setTimeout(() => { if (tok === GS.tok) gsAdvance(); }, 700);
}
function gsEnd() {
  const pct = GS.max ? Math.round(GS.score / GS.max * 100) : 0, best = store.get('gsBest', {}); const nb = best[GS.g.id] == null || pct > best[GS.g.id];
  if (nb) { best[GS.g.id] = pct; store.set('gsBest', best); } act(2);
  gsRender(`<span class="k">Game over — ${GS.line[GS.line.length - 1].san}.</span> You scored ${GS.score}/${GS.max} (${pct}%)${nb ? ' — a new best!' : '.'}`); C.sound('end');
}
$('gsHint').onclick = () => { const w = GS.line[GS.i + 1]; if (w && board.movable) { board.marks = { [w.from]: 'hint' }; board.render(); GS.max += 0; } };
$('gsSkip').onclick = () => { const w = GS.line[GS.i + 1]; if (!w || !board.movable) return; GS.max += 10; GS.i++; C.moveSound(w); gsRender(`The move was <span class="k">${esc(w.san)}</span>.`); setTimeout(() => gsAdvance(), 900); };

/* ======================================================================
   OPENING EXPLORER (Lichess)
   ====================================================================== */
const XP = { db: 'lichess', fen: null, t: 0, cache: {} };
$('xDb').onclick = e => { const b = e.target.closest('[data-x]'); if (!b) return; XP.db = b.dataset.x; for (const x of $('xDb').children) x.classList.toggle('on', x === b); XP.fen = null; xpLoad(); };
function xpLoad() {
  if (cur !== 'analyze') return; const fen = aFen(); if (fen === XP.fen) return; XP.fen = fen;
  if (A.v960) { $('xName').textContent = 'The explorer only covers standard chess.'; $('xMoves').innerHTML = ''; return; }
  clearTimeout(XP.t); XP.t = setTimeout(async () => {
    const key = XP.db + '|' + fen; let j = XP.cache[key];
    if (!j) {
      $('xName').textContent = 'Loading…';
      const url = XP.db === 'masters' ? `https://explorer.lichess.ovh/masters?fen=${encodeURIComponent(fen)}&moves=10` : `https://explorer.lichess.ovh/lichess?variant=standard&speeds=blitz,rapid,classical&ratings=1200,1400,1600,1800,2000&moves=10&fen=${encodeURIComponent(fen)}`;
      try { const r = await fetch(url, AUTH_STATE.liToken ? { headers: { authorization: 'Bearer ' + AUTH_STATE.liToken } } : {}); if (r.status === 401) { $('xName').textContent = 'Sign in with Lichess (Home → Sync) to use the explorer.'; $('xMoves').innerHTML = ''; return; } if (!r.ok) throw new Error(r.status); j = await r.json(); XP.cache[key] = j; }
      catch (e) { $('xName').textContent = 'Couldn’t reach the Lichess explorer.' + (inClaude ? ' It works on your Cloudflare site.' : ''); $('xMoves').innerHTML = ''; return; }
    }
    if (XP.fen !== fen) return;
    const tot = (j.white || 0) + (j.draws || 0) + (j.black || 0);
    $('xName').textContent = (j.opening ? `${j.opening.eco} ${j.opening.name}` : (tot ? '' : 'No games from here in this database.')) + (tot ? ` · ${tot.toLocaleString()} games` : '');
    $('xMoves').innerHTML = (j.moves || []).map(m => { const n = m.white + m.draws + m.black, w = Math.round(m.white / n * 100), d = Math.round(m.draws / n * 100), b = 100 - w - d; return `<button data-u="${esc(m.uci)}"><b>${esc(m.san)}</b><span class="note">${n.toLocaleString()}</span><span class="xbar"><span style="width:${w}%;background:#f4f1ea">${w > 12 ? w + '%' : ''}</span><span style="width:${d}%;background:#9a9a9a">${d > 12 ? d + '%' : ''}</span><span style="width:${b}%;background:#333;color:#eee">${b > 12 ? b + '%' : ''}</span></span></button>`; }).join('');
  }, 250);
}
$('xMoves').onclick = e => { const b = e.target.closest('[data-u]'); if (!b) return; let u = b.dataset.u; const fix = { e1h1: 'e1g1', e1a1: 'e1c1', e8h8: 'e8g8', e8a8: 'e8c8' }; const f = aFen(); const pc = C.bmap(f)[u.slice(0, 2)]; if (fix[u] && pc && pc.toLowerCase() === 'k') u = fix[u]; const m = C.uciMove(f, u); if (m) aMove(m); };

/* ======================================================================
   MY REPERTOIRE
   ====================================================================== */
function addMyLine(name, side, sans) {
  const course = D.OPENINGS.find(c => c.id === 'mine'); const id = 'my-' + Date.now().toString(36);
  let txt = ''; sans.forEach((s, i) => { txt += (i % 2 === 0 ? (i / 2 + 1) + '.' : '') + s + ' '; });
  const line = { id, name, side, moves: txt.trim() }; course.lines.push(line); store.set('myLines', course.lines);
  const p = parseLine(line.moves); const x = { course, line, side, moves: p.moves, notes: p.notes }; LINES.push(x);
  let n = TRIE[side]; for (const m of x.moves) { n = n.c[m] = n.c[m] || { c: {}, ids: [] }; n.ids.push(id); }
  return line;
}
$('aSaveLine').onclick = () => { if (A.v960 || A.line[0].fen !== C.START) return aMsg('Only lines from the normal starting position can be saved.', true); if (A.cur < 2) return aMsg('Play at least a couple of moves first.', true); $('aSaveRow').classList.remove('hidden'); $('aLineSide').value = board.orient; $('aLineName').value = ''; $('aLineName').focus(); };
$('aLineOk').onclick = () => { const sans = A.line.slice(1, A.cur + 1).map(m => m.san.replace(/[+#]/g, '')); const l = addMyLine($('aLineName').value.trim() || sans.slice(0, 4).join(' '), $('aLineSide').value, sans); $('aSaveRow').classList.add('hidden'); aMsg(`Saved “${l.name}” to My repertoire (Openings).`); };
function deleteMyLine(id) { const course = D.OPENINGS.find(c => c.id === 'mine'); course.lines = course.lines.filter(l => l.id !== id); store.set('myLines', course.lines); const i = LINES.findIndex(x => x.line.id === id); if (i >= 0) LINES.splice(i, 1); delete op[id]; store.set('op', op); }

/* ======================================================================
   TYPE YOUR MOVES
   ====================================================================== */
const mvRow = $('mvInRow');
const _render = board.render.bind(board);
board.render = function () { _render(); mvRow.classList.toggle('hidden', !this.movable || !!this.onSquare || !!this.editing); };
$('mvIn').addEventListener('keydown', e => {
  if (e.key !== 'Enter') return; const v = $('mvIn').value.trim(); if (!v || !board.movable || !board.onMove) return;
  const f = board.fen, t = f.split(' ')[1]; if (board.movable !== 'both' && board.movable !== t) { toast('It’s not your move.'); return; }
  let mv = C.sanToMove(f, v.replace(/^0-0-0$/i, 'O-O-O').replace(/^0-0$/i, 'O-O'));
  if (!mv && /^[a-h][1-8][a-h][1-8][qrbn]?$/i.test(v)) mv = C.uciMove(f, v.toLowerCase());
  if (!mv) { const lc = v.charAt(0).toUpperCase() + v.slice(1); mv = C.sanToMove(f, lc); }
  if (!mv) { C.sound('illegal'); $('mvIn').select(); toast(`“${v}” isn’t a legal move here.`); return; }
  $('mvIn').value = ''; board.onMove(mv);
});
document.addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && !mvRow.classList.contains('hidden')) { e.preventDefault(); $('mvIn').focus(); } });

/* ---------------- boot ---------------- */
eng.boot().catch(() => {});
syncUi();
liCallback().then(handled => {
  booted = true;
  if (!handled) go(location.hash.slice(1) || 'home'); else go('home');
  if (AUTH_STATE.session && !handled) syncPull(false).catch(() => {});
});
if (store.get('auto', true) && (store.get('uCom', '') || store.get('uLi', '')) && Date.now() - store.get('lastImport', 0) > 10 * 60 * 1000) {
  importAll(false).then(r => { if (r.added) { toast(`${r.added} new game${r.added > 1 ? 's' : ''} imported — ready to review.`); if (cur === 'home') modes.home.enter(); if (cur === 'games' && G.view === 'list') renderGameList(); } });
}
}
