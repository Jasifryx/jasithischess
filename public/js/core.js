/* Core: storage, rules (incl. Chess960), board widget, Stockfish 19 wrapper, PGN tools. */
(function () {
'use strict';
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const FILES = 'abcdefgh';
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('ct_' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('ct_' + k, JSON.stringify(v)); } catch (e) {} }
};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const today = () => { const d = new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
const dayNum = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);

/* ---------------- rules ---------------- */
const R = { v960: false };
const isW = ch => ch === ch.toUpperCase();
const noC = f => { const p = f.trim().split(/\s+/); p[2] = '-'; return p.join(' '); };
const cj = f => new Chess(noC(f));
function bmap(fen) { const m = {}, rows = fen.split(' ')[0].split('/'); for (let i = 0; i < 8; i++) { let f = 0; for (const ch of rows[i] || '') { if (/\d/.test(ch)) f += +ch; else { m[FILES[f] + (8 - i)] = ch; f++; } } } return m; }
function placement(m) { const rows = []; for (let r = 8; r >= 1; r--) { let s = '', e = 0; for (const f of FILES) { const p = m[f + r]; if (!p) { e++; continue; } if (e) { s += e; e = 0; } s += p; } if (e) s += e; rows.push(s); } return rows.join('/'); }
function kingFile(m, side) { const r = side === 'w' ? 1 : 8, K = side === 'w' ? 'K' : 'k'; for (const f of FILES) if (m[f + r] === K) return f; return null; }
function normCastle(fen) {
  const p = fen.trim().split(/\s+/), m = bmap(fen); let out = '';
  for (const ch of p[2] || '-') {
    if (ch === '-') continue; const w = isW(ch), side = w ? 'w' : 'b', r = w ? 1 : 8, Rk = w ? 'R' : 'r', kf = kingFile(m, side); if (!kf) continue;
    const ki = FILES.indexOf(kf), lc = ch.toLowerCase(); let file = null;
    if (lc === 'k') { for (let i = 7; i > ki; i--) if (m[FILES[i] + r] === Rk) { file = FILES[i]; break; } }
    else if (lc === 'q') { for (let i = 0; i < ki; i++) if (m[FILES[i] + r] === Rk) { file = FILES[i]; break; } }
    else if (FILES.includes(lc) && m[lc + r] === Rk) file = lc;
    if (file) { const L = w ? file.toUpperCase() : file; if (!out.includes(L)) out += L; }
  }
  p[2] = out || '-'; return p.join(' ');
}
function attacked(m, side) { const g = new Chess(); if (!g.load(placement(m) + ' ' + side + ' - - 0 1')) return true; return g.in_check(); }
function castleMoves(fen) {
  const p = fen.split(' '), side = p[1], m = bmap(fen), r = side === 'w' ? 1 : 8, Rk = side === 'w' ? 'R' : 'r', K = side === 'w' ? 'K' : 'k';
  const kf = kingFile(m, side); if (!kf || p[2] === '-' || cj(fen).in_check()) return [];
  const ki = FILES.indexOf(kf), out = [];
  for (const L of p[2]) {
    if (isW(L) !== (side === 'w')) continue; const rf = L.toLowerCase(); if (!FILES.includes(rf) || m[rf + r] !== Rk) continue;
    const ri = FILES.indexOf(rf), ks = ri > ki, kd = ks ? 6 : 2, rd = ks ? 5 : 3;
    const lo = Math.min(ki, ri, kd, rd), hi = Math.max(ki, ri, kd, rd); let ok = true;
    for (let i = lo; i <= hi; i++) { if (i !== ki && i !== ri && m[FILES[i] + r]) { ok = false; break; } }
    if (!ok) continue;
    if (kd !== ki) { const st = kd > ki ? 1 : -1; for (let i = ki + st; i !== kd; i += st) { const t = { ...m }; delete t[kf + r]; if (i === ri) delete t[rf + r]; t[FILES[i] + r] = K; if (attacked(t, side)) { ok = false; break; } } }
    if (!ok) continue;
    const t = { ...m }; delete t[kf + r]; delete t[rf + r]; t[FILES[kd] + r] = K; t[FILES[rd] + r] = Rk;
    if (attacked(t, side)) continue;
    out.push({ from: kf + r, to: rf + r, kdest: FILES[kd] + r, castle: ks ? 'k' : 'q', after: t, piece: 'k', color: side, san: ks ? 'O-O' : 'O-O-O' });
  }
  return out;
}
function legal(fen) { return R.v960 ? cj(fen).moves({ verbose: true }).concat(castleMoves(fen)) : new Chess(fen).moves({ verbose: true }); }
function findMove(fen, from, to, promo) {
  const ms = legal(fen).filter(m => m.from === from);
  const n = ms.find(x => !x.castle && x.to === to && (!x.promotion || x.promotion === (promo || 'q'))); if (n) return n;
  return ms.find(x => x.castle && (x.to === to || x.kdest === to)) || null;
}
function targetsFor(fen, sq) { const ms = legal(fen).filter(m => m.from === sq); const nm = new Set(ms.filter(m => !m.castle).map(m => m.to)); const t = new Set(nm); for (const m of ms) if (m.castle) { t.add(m.to); if (!nm.has(m.kdest) && m.kdest !== sq) t.add(m.kdest); } return [...t]; }
function applyMove(fen, mv) {
  if (!R.v960) { const g = new Chess(fen); const m = g.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); return m ? { fen: g.fen(), san: m.san, from: m.from, to: m.to, uci: m.from + m.to + (m.promotion || ''), captured: m.captured, piece: m.piece } : null; }
  const p = fen.split(' '), side = p[1]; let rights = p[2] === '-' ? '' : p[2];
  if (mv.castle) {
    rights = [...rights].filter(L => isW(L) !== (side === 'w')).join('');
    const nf = [placement(mv.after), side === 'w' ? 'b' : 'w', rights || '-', '-', (+p[4] || 0) + 1, side === 'b' ? (+p[5] || 1) + 1 : (+p[5] || 1)].join(' ');
    const g = cj(nf); return { fen: nf, san: mv.san + (g.in_checkmate() ? '#' : g.in_check() ? '+' : ''), from: mv.from, to: mv.kdest, uci: mv.from + mv.to, piece: 'k' };
  }
  const g = cj(fen); const m = g.move({ from: mv.from, to: mv.to, promotion: mv.promotion }); if (!m) return null;
  const r = side === 'w' ? 1 : 8, or = side === 'w' ? 8 : 1;
  rights = [...rights].filter(L => { const mine = isW(L) === (side === 'w'), f = L.toLowerCase(); if (mine && (m.piece === 'k' || m.from === f + r)) return false; if (!mine && m.to === f + or) return false; return true; }).join('');
  const q = g.fen().split(' '); q[2] = rights || '-'; return { fen: q.join(' '), san: m.san, from: m.from, to: m.to, uci: m.from + m.to + (m.promotion || ''), captured: m.captured, piece: m.piece };
}
function uciMove(fen, u) { if (!u) return null; return findMove(fen, u.slice(0, 2), u.slice(2, 4), u[4]); }
function playUci(fen, u) { const mv = uciMove(fen, u); return mv ? applyMove(fen, mv) : null; }
function sanToMove(fen, san) { const clean = s => s.replace(/[+#!?]/g, '').replace(/0/g, 'O').replace('=', ''); const w = clean(san); return legal(fen).find(m => clean(m.san) === w) || null; }
function stateOf(fen) { const g = cj(fen); if (!legal(fen).length) return g.in_check() ? 'mate' : 'stale'; if (g.insufficient_material() || (+fen.split(' ')[4] || 0) >= 100) return 'draw'; return null; }
function inCheck(fen) { return cj(fen).in_check(); }
function rightsFlags(fen) {
  const p = fen.split(' '), m = bmap(fen), o = { K: false, Q: false, k: false, q: false };
  for (const ch of p[2] || '-') { if (ch === '-') continue; const w = isW(ch), lc = ch.toLowerCase();
    if (lc === 'k' || lc === 'q') { o[w ? lc.toUpperCase() : lc] = true; continue; }
    const kf = kingFile(m, w ? 'w' : 'b'); if (!kf) continue; const ks = FILES.indexOf(lc) > FILES.indexOf(kf); o[w ? (ks ? 'K' : 'Q') : (ks ? 'k' : 'q')] = true; }
  return o;
}
function rand960() {
  const a = Array(8).fill(null), Rn = n => Math.floor(Math.random() * n); a[Rn(4) * 2] = 'b'; a[Rn(4) * 2 + 1] = 'b';
  const free = () => a.map((x, i) => x ? -1 : i).filter(i => i >= 0); let f = free(); a[f[Rn(f.length)]] = 'q';
  for (let k = 0; k < 2; k++) { f = free(); a[f[Rn(f.length)]] = 'n'; } f = free(); a[f[0]] = 'r'; a[f[1]] = 'k'; a[f[2]] = 'r';
  const s = a.join(''); return s + '/pppppppp/8/8/8/8/PPPPPPPP/' + s.toUpperCase() + ' w ' + FILES[f[2]].toUpperCase() + FILES[f[0]].toUpperCase() + FILES[f[2]] + FILES[f[0]] + ' - 0 1';
}
function needs960(fen) {
  const p = fen.trim().split(/\s+/); const c = p[2] || '-'; if (/[A-Ha-h]/.test(c)) return true; const m = bmap(fen);
  if (/[KQ]/.test(c) && m.e1 !== 'K') return true; if (/[kq]/.test(c) && m.e8 !== 'k') return true;
  if (c.includes('K') && m.h1 !== 'R') return true; if (c.includes('Q') && m.a1 !== 'R') return true;
  if (c.includes('k') && m.h8 !== 'r') return true; if (c.includes('q') && m.a8 !== 'r') return true; return false;
}
/* a position the engine can search: valid, one king each, side not to move not in check */
function engineSafe(fen) {
  const g = new Chess(); if (!g.load(noC(fen))) return false;
  const pl = fen.split(' ')[0]; if ((pl.match(/K/g) || []).length !== 1 || (pl.match(/k/g) || []).length !== 1) return false;
  const p = noC(fen).split(' '); p[1] = p[1] === 'w' ? 'b' : 'w'; p[3] = '-'; const h = new Chess(); if (!h.load(p.join(' '))) return false;
  return !h.in_check();
}
function validFen(fen) { const g = new Chess(); return g.load(noC(fen)) && engineSafe(fen); }
function posKey(fen) { return fen.split(' ').slice(0, 4).join(' '); }

/* ---------------- PGN ---------------- */
function splitPgns(txt) { const parts = txt.split(/(?=\[Event\s)/).map(s => s.trim()).filter(s => /\S/.test(s)); return parts.length ? parts : [txt]; }
function parsePgn(txt) {
  const hdr = {}; txt.replace(/\[(\w+)\s+"([^"]*)"\]/g, (_, k, v) => { hdr[k] = v; return ''; });
  let body = txt.replace(/\[[^\]]*\]/g, ' ').replace(/\{[^}]*\}/g, ' ').replace(/;[^\n]*/g, ' ');
  let prev; do { prev = body; body = body.replace(/\([^()]*\)/g, ' '); } while (body !== prev);
  body = body.replace(/\$\d+/g, ' ').replace(/\d+\.(\.\.)?/g, ' ').replace(/1-0|0-1|1\/2-1\/2|\*/g, ' ');
  const toks = body.split(/\s+/).filter(Boolean);
  let fen = hdr.FEN ? hdr.FEN.trim() : START;
  const g0 = new Chess(); if (!g0.load(noC(fen))) return { error: 'The PGN’s starting position isn’t valid.' };
  const is960 = /960|fischer|chess960/i.test(hdr.Variant || '') || needs960(fen);
  const old = R.v960; R.v960 = is960;
  fen = is960 ? normCastle(fen) : new Chess(fen).fen();
  const moves = []; let err = null, f = fen;
  for (const tk of toks) { const mv = sanToMove(f, tk); if (!mv) { err = `Stopped at “${tk}” — couldn’t read that move.`; break; } const r = applyMove(f, mv); f = r.fen; moves.push(r); }
  R.v960 = old;
  return { headers: hdr, start: fen, v960: is960, moves, error: err };
}
function toPgn(start, moves, hdr) {
  const h = Object.assign({ Event: 'Training', Site: 'Jasithis Chess', Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'), White: '?', Black: '?', Result: '*' }, hdr || {});
  if (start !== START) { h.SetUp = '1'; h.FEN = start; }
  const fp = start.split(' '); let n = +fp[5] || 1, w = fp[1] === 'w', s = '';
  moves.forEach((m, i) => { if (w) s += n + '. '; else if (i === 0) s += n + '... '; s += m.san + ' '; if (!w) n++; w = !w; });
  return Object.entries(h).map(([k, v]) => `[${k} "${String(v).replace(/"/g, "'")}"]`).join('\n') + '\n\n' + s + h.Result;
}

/* ---------------- scores ---------------- */
function winPct(sc) { if (!sc) return 50; if (sc.mate != null) return sc.mate > 0 ? 100 : sc.mate < 0 ? 0 : 50; return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * sc.cp)) - 1); }
function fmtScore(sc) { if (!sc) return ''; if (sc.mate != null) return (sc.mate > 0 ? '+' : '−') + 'M' + Math.abs(sc.mate); const v = sc.cp / 100; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2); }
function scoreVal(sc) { return sc.mate != null ? (sc.mate > 0 ? 100000 - sc.mate * 10 : -100000 - sc.mate * 10) : sc.cp; }
function whitePov(sc, fen) { if (!sc) return null; const s = fen.split(' ')[1] === 'b' ? -1 : 1; return sc.mate != null ? { mate: sc.mate * s } : { cp: sc.cp * s }; }

/* ---------------- sounds: synthesized wooden pieces ---------------- */
let actx = null, noiseBuf = null, master = null;
function setVolume(v) { store.set('vol', v); if (master) master.gain.value = v; }
function ac() {
  if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); master = actx.createGain(); master.gain.value = store.get('vol', 0.35); master.connect(actx.destination); const n = actx.sampleRate * 0.25; noiseBuf = actx.createBuffer(1, n, actx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
/* one "wood on wood" knock: a short filtered noise click plus a decaying body resonance */
function knock(t, o) {
  const a = actx, vary = 1 + (Math.random() - 0.5) * 0.08, out = a.createGain(); out.gain.value = o.gain || 1; out.connect(master);
  const src = a.createBufferSource(); src.buffer = noiseBuf;
  const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = (o.click || 2300) * vary; bp.Q.value = 1.1;
  const ng = a.createGain(); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(o.clickGain || 0.9, t + 0.002); ng.gain.exponentialRampToValueAtTime(0.0001, t + (o.clickLen || 0.035));
  src.connect(bp).connect(ng).connect(out); src.start(t, Math.random() * 0.1, 0.08);
  for (const [mul, g] of [[1, 0.55], [2.3, 0.18], [3.9, 0.07]]) {
    const os = a.createOscillator(); os.type = 'sine'; os.frequency.setValueAtTime((o.body || 190) * mul * vary, t); os.frequency.exponentialRampToValueAtTime((o.body || 190) * mul * vary * 0.92, t + 0.1);
    const og = a.createGain(); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(g * (o.bodyGain || 1), t + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, t + (o.bodyLen || 0.11) / mul ** 0.3);
    os.connect(og).connect(out); os.start(t); os.stop(t + 0.3);
  }
}
function tone(t, f, len, g, type) { const a = actx, o = a.createOscillator(), gg = a.createGain(); o.type = type || 'sine'; o.frequency.value = f; gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(g, t + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(gg).connect(master); o.start(t); o.stop(t + len + 0.05); }
const SND = {}, SND_FILES = { move: 'move-self', opp: 'move-opponent', cap: 'capture', castle: 'castle', check: 'move-check', promo: 'promote', premove: 'premove', illegal: 'illegal', start: 'game-start', end: 'game-end', win: 'game-win', lose: 'game-lose', draw: 'game-draw', good: 'correct', bad: 'incorrect', pcorrect: 'puzzle-correct', pwrong: 'puzzle-wrong', lpass: 'lesson-pass', lfail: 'lesson-fail', notify: 'notify', tick: 'click', ten: 'tenseconds' };
let sndLoad = null;
function loadSounds() {
  if (sndLoad) return sndLoad;
  sndLoad = (async () => { ac(); for (const [k, f] of Object.entries(SND_FILES)) { try { const r = await fetch('sounds/' + f + '.mp3'); if (!r.ok) continue; SND[k] = await actx.decodeAudioData(await r.arrayBuffer()); } catch (e) {} } })();
  return sndLoad;
}
document.addEventListener('pointerdown', () => { try { loadSounds(); } catch (e) {} }, { once: true });
function playBuf(k) { const b = SND[k]; if (!b) return false; const src = actx.createBufferSource(), g = actx.createGain(); src.buffer = b; g.gain.value = 1; src.connect(g).connect(master); src.start(); return true; }
const FALLBACK = { opp: 'move', win: 'end', lose: 'end', draw: 'end', pcorrect: 'good', pwrong: 'bad', lpass: 'good', lfail: 'bad', premove: 'tick', illegal: 'bad', start: 'tick', notify: 'tick', ten: 'tick' };
function sound(kind) {
  if (!store.get('sound', true)) return;
  try {
    ac(); loadSounds(); if (playBuf(kind)) return;
    if (sndLoad && Object.keys(SND).length) return; // files loaded but this one missing: stay quiet
    kind = FALLBACK[kind] || kind;
    const t = actx.currentTime + 0.005;
    if (kind === 'move') knock(t, { click: 2100, body: 185, gain: 0.85 });
    else if (kind === 'cap') { knock(t, { click: 3000, body: 230, gain: 1, clickGain: 1, bodyLen: 0.09 }); knock(t + 0.028, { click: 2600, body: 210, gain: 0.45, bodyLen: 0.07 }); }
    else if (kind === 'castle') { knock(t, { click: 2100, body: 180, gain: 0.8 }); knock(t + 0.11, { click: 2300, body: 200, gain: 0.75 }); }
    else if (kind === 'check') { knock(t, { click: 2500, body: 210, gain: 0.9 }); tone(t + 0.02, 1046, 0.18, 0.05, 'triangle'); }
    else if (kind === 'promo') { knock(t, { click: 2200, body: 190, gain: 0.85 }); tone(t + 0.05, 784, 0.15, 0.05); tone(t + 0.13, 1175, 0.2, 0.05); }
    else if (kind === 'good') { tone(t, 880, 0.15, 0.06); tone(t + 0.08, 1320, 0.22, 0.05); }
    else if (kind === 'bad') { tone(t, 220, 0.18, 0.06, 'triangle'); tone(t + 0.09, 175, 0.22, 0.05, 'triangle'); }
    else if (kind === 'end') { tone(t, 523, 0.35, 0.06); tone(t + 0.12, 659, 0.35, 0.05); tone(t + 0.24, 784, 0.5, 0.05); }
    else if (kind === 'tick') knock(t, { click: 3200, body: 400, gain: 0.25, bodyLen: 0.04 });
  } catch (e) {}
}
function moveSound(r, opp) { if (!r) return; const s = r.san || ''; sound(s.includes('#') || s.includes('+') ? 'check' : s.startsWith('O-O') ? 'castle' : s.includes('=') ? 'promo' : r.captured ? 'cap' : opp ? 'opp' : 'move'); }


/* ---------------- move-quality badges ---------------- */
const SVG = (inner) => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
const BADGE = {
  brilliant: '!!', great: '!', inacc: '?!', mist: '?', blun: '??',
  best: SVG('<path d="M12 2.6l2.8 6 6.5.7-4.9 4.4 1.4 6.4L12 16.8 6.2 20.1l1.4-6.4L2.7 9.3l6.5-.7z" fill="#fff"/>'),
  excellent: SVG('<path d="M3.5 10.5h3.2v9.5H3.5zM8.6 20V10.4l4.1-6.1c.5-.7 1.9-.5 2 .6l-.6 4.3h4.6c1.2 0 2.1 1.1 1.8 2.3l-1.5 6.6c-.2 1.1-1.2 1.9-2.3 1.9z" fill="#fff"/>'),
  good: SVG('<path d="M5 12.6l4.4 4.4L19.2 7.2" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>'),
  book: SVG('<path d="M3.5 5.2c2.9-1 5.7-.8 8.5 1v13.4c-2.8-1.8-5.6-2-8.5-1zM20.5 5.2c-2.9-1-5.7-.8-8.5 1v13.4c2.8-1.8 5.6-2 8.5-1z" fill="#fff"/>'),
  miss: SVG('<path d="M7 7l10 10M17 7L7 17" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/>')
};
function badgeHtml(cls, extra) { return `<span class="badge b-${cls}${extra ? ' ' + extra : ''}"${BADGE[cls] && BADGE[cls].length <= 2 ? ` data-len="${BADGE[cls].length}"` : ''}>${BADGE[cls] || ''}</span>`; }

/* ---------------- material ---------------- */
const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9 }, START_N = { p: 8, n: 2, b: 2, r: 2, q: 1 };
function materialInfo(fen) {
  const cnt = { w: { p: 0, n: 0, b: 0, r: 0, q: 0 }, b: { p: 0, n: 0, b: 0, r: 0, q: 0 } };
  for (const ch of fen.split(' ')[0]) { const t = ch.toLowerCase(); if (VAL[t]) cnt[isW(ch) ? 'w' : 'b'][t]++; }
  const score = c => Object.entries(cnt[c]).reduce((s, [t, n]) => s + n * VAL[t], 0);
  const took = by => { const vic = by === 'w' ? 'b' : 'w', out = []; for (const t of ['q', 'r', 'b', 'n', 'p']) for (let i = 0; i < Math.max(0, START_N[t] - cnt[vic][t]); i++) out.push(t); return out; };
  const d = score('w') - score('b');
  return { w: { took: took('w'), plus: d > 0 ? d : 0 }, b: { took: took('b'), plus: d < 0 ? -d : 0 } };
}
function materialHtml(fen, color) {
  const m = materialInfo(fen)[color], vic = color === 'w' ? 'b' : 'w';
  if (!m.took.length && !m.plus) return '';
  const groups = []; for (const t of ['q', 'r', 'b', 'n', 'p']) { const n = m.took.filter(x => x === t).length; if (n) groups.push(`<span class="mg">${Array(n).fill(`<i class="pc ${vic}${t}"></i>`).join('')}</span>`); }
  return `<span class="mat">${groups.join('')}${m.plus ? `<b class="plus">+${m.plus}</b>` : ''}</span>`;
}

/* ---------------- board widget ---------------- */
class Board {
  constructor(el, ghost) {
    this.el = el; this.ghost = ghost; this.fen = START; this.orient = 'w'; this.movable = null; this.last = null;
    this.sel = null; this.targets = []; this.marks = {}; this.arrowList = []; this.coords = true; this.onMove = null; this.onSquare = null;
    this.editing = null; this.drag = null; this.uMarks = {}; this.uArrows = []; this.rd = null;
    el.addEventListener('pointerdown', e => this.down(e));
    el.addEventListener('pointermove', e => this.moveP(e));
    el.addEventListener('pointerup', e => this.up(e)); el.addEventListener('pointercancel', e => this.up(e));
    el.addEventListener('contextmenu', e => { e.preventDefault(); if (this.drag) this.cancelDrag(); });
    window.addEventListener('mousedown', e => { if (e.button === 2 && this.drag) { e.preventDefault(); this.cancelDrag(); } }, true);
    this.render();
  }
  set(o) { if ('fen' in o && o.fen !== this.fen) { this.uMarks = {}; this.uArrows = []; for (const k in this.marks) if (this.marks[k] === 'hint') delete this.marks[k]; } Object.assign(this, o); if ('fen' in o || 'movable' in o) { this.sel = null; this.targets = []; } this.render(); }
  sqAt(r, c) { const fl = this.orient === 'b'; return FILES[fl ? 7 - c : c] + (fl ? r + 1 : 8 - r); }
  render() {
    let h = ''; const ed = this.editing; const bm = ed ? null : bmap(this.fen); let chk = null;
    if (!ed && bm) { try { if (inCheck(this.fen)) { const K = this.fen.split(' ')[1] === 'w' ? 'K' : 'k'; for (const s in bm) if (bm[s] === K) chk = s; } } catch (e) {} }
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const sq = this.sqAt(r, c), f = FILES.indexOf(sq[0]), rk = +sq[1];
      let cls = 'sq' + ((f + rk) % 2 === 1 ? ' d' : '');
      if (!ed && this.last && (sq === this.last[0] || sq === this.last[1])) cls += ' last';
      if (sq === this.sel) cls += ' sel'; if (sq === chk) cls += ' chk';
      if (this.marks[sq]) cls += ' ' + this.marks[sq];
      if (this.uMarks[sq]) cls += ' u-' + this.uMarks[sq];
      let p = null;
      if (ed) { const e = ed[sq]; if (e) p = { color: e[0], type: e[1] }; } else { const ch = bm[sq]; if (ch) p = { color: isW(ch) ? 'w' : 'b', type: ch.toLowerCase() }; }
      if (this.targets.includes(sq)) cls += ' tg' + (p ? ' cap' : '');
      let inner = p ? `<i class="pc ${p.color}${p.type}"></i>` : '';
      if (this.badge && this.badge.sq === sq) inner += badgeHtml(this.badge.cls);
      if (this.coords) { if (r === 7) inner += `<span class="co f">${sq[0]}</span>`; if (c === 0) inner += `<span class="co r">${sq[1]}</span>`; }
      h += `<div class="${cls}" data-sq="${sq}">${inner}</div>`;
    }
    h += '<svg class="arrows" viewBox="0 0 800 800"></svg>';
    this.el.innerHTML = h; this.el.classList.toggle('editing', !!ed);
    this.drawArrows();
  }
  center(sq) { const f = FILES.indexOf(sq[0]), rk = +sq[1]; const fl = this.orient === 'b'; const c = fl ? 7 - f : f, r = fl ? rk - 1 : 8 - rk; return [c * 100 + 50, r * 100 + 50]; }
  arrows(list) { this.arrowList = list || []; this.drawArrows(); }
  drawArrows() {
    const s = this.el.querySelector('.arrows'); if (!s) return;
    const UC = { o: '#ffaa00', g: '#15781b', b: '#2d7fd3', y: '#e6c229' };
    const knight = (a) => { const [x1, y1] = this.center(a.from), [x2, y2] = this.center(a.to); const dx = Math.abs(x2 - x1), dy = Math.abs(y2 - y1); return (dx === 100 && dy === 200) || (dx === 200 && dy === 100); };
    const lArrow = (a, col, w, op) => { const [x1, y1] = this.center(a.from), [x2, y2] = this.center(a.to); const [mx, my] = Math.abs(x2 - x1) > Math.abs(y2 - y1) ? [x2, y1] : [x1, y2];
      const dx = x2 - mx, dy = y2 - my, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, hl = w * 2.6, ex = x2 - ux * hl, ey = y2 - uy * hl, px = -uy, py = ux;
      const sx = x1 + Math.sign(mx - x1) * 18, sy = y1 + Math.sign(my - y1) * 18;
      return `<g opacity="${op}" fill="${col}" stroke="${col}"><polyline points="${sx},${sy} ${mx},${my} ${ex},${ey}" fill="none" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/><polygon points="${x2},${y2} ${ex + px * w * 1.6},${ey + py * w * 1.6} ${ex - px * w * 1.6},${ey - py * w * 1.6}" stroke="none"/></g>`; };
    const user = this.uArrows.map(a => knight(a) ? lArrow(a, UC[a.c], 15, .8) : this.arrowSvg({ from: a.from, to: a.to, color: UC[a.c], w: 15, op: .8 })).join('');
    s.innerHTML = this.arrowList.map(a => knight(a) && a.from !== a.to ? lArrow(a, a.color || '#2f9e55', a.w || 16, a.op || .8) : this.arrowSvg(a)).join('') + user;
  }
  arrowSvg(a) { {
      const [x1, y1] = this.center(a.from), [x2, y2] = this.center(a.to); const w = a.w || 16, op = a.op || 0.8, col = a.color || '#2f9e55';
      const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, hl = w * 2.6, ex = x2 - ux * hl, ey = y2 - uy * hl, px = -uy, py = ux;
      return `<g opacity="${op}" fill="${col}" stroke="${col}"><line x1="${x1 + ux * 18}" y1="${y1 + uy * 18}" x2="${ex}" y2="${ey}" stroke-width="${w}" stroke-linecap="round"/><polygon points="${x2},${y2} ${ex + px * w * 1.6},${ey + py * w * 1.6} ${ex - px * w * 1.6},${ey - py * w * 1.6}" stroke="none"/></g>`;
    } }
  flash(sq, cls, ms) { this.marks[sq] = cls; this.render(); setTimeout(() => { if (this.marks[sq] === cls) { delete this.marks[sq]; this.render(); } }, ms || 700); }
  turn() { return this.fen.split(' ')[1]; }
  sqFromEvent(e) { const el = document.elementFromPoint(e.clientX, e.clientY); return el && el.closest ? el.closest('[data-sq]') : null; }
  down(e) {
    const el = e.target.closest('[data-sq]'); if (!el) return; const sq = el.dataset.sq;
    if (e.button === 2) { if (this.drag) { this.cancelDrag(); return; } this.rd = { from: sq, c: e.shiftKey ? 'g' : (e.ctrlKey || e.metaKey) ? 'b' : e.altKey ? 'y' : 'o' }; return; }
    if (e.button === 0 && (Object.keys(this.uMarks).length || this.uArrows.length)) { this.uMarks = {}; this.uArrows = []; this.render(); }
    if (this.onSquare) { this.onSquare(sq); return; }
    if (this.editing) { this.onEdit && this.onEdit(sq); return; }
    const pre = !this.movable && this.premoveColor && this.turn() !== this.premoveColor;
    if (!this.movable && !pre) return;
    if (this.sel && this.targets.includes(sq)) { pre ? this.doPre(this.sel, sq) : this.tryMove(this.sel, sq); return; }
    const ch = bmap(this.fen)[sq], t = pre ? this.premoveColor : this.turn();
    if (ch && (isW(ch) ? 'w' : 'b') === t && (pre || this.movable === 'both' || this.movable === t)) {
      this.sel = sq; this.targets = pre ? this.preTargets(sq) : targetsFor(this.fen, sq); this.render();
      this.drag = { from: sq, id: e.pointerId, moved: false, x: e.clientX, y: e.clientY, pre };
      this.ghost.className = 'pc ' + (isW(ch) ? 'w' : 'b') + ch.toLowerCase();
      const w = this.el.clientWidth / 8; this.ghost.style.width = this.ghost.style.height = w + 'px';
      this.ghost.style.left = e.clientX + 'px'; this.ghost.style.top = e.clientY + 'px';
      try { this.el.setPointerCapture(e.pointerId); } catch (_) {}
    } else { this.sel = null; this.targets = []; if (pre && this.onPremove) { for (const k in this.marks) if (this.marks[k] === 'pre') delete this.marks[k]; this.onPremove(null); } this.render(); }
  }
  preTargets(sq) { try { const p = this.fen.split(' '); p[1] = this.premoveColor; p[3] = '-'; const g = new Chess(); if (!g.load(noC(p.join(' ')))) return []; const pc = g.get(sq); const out = new Set(g.moves({ square: sq, verbose: true }).map(m => m.to));
    // also allow moving onto squares currently held by own pieces' neighbours is not needed; add pawn captures that might become possible
    if (pc && pc.type === 'p') { const f = FILES.indexOf(sq[0]), r = +sq[1] + (pc.color === 'w' ? 1 : -1); for (const df of [-1, 1]) if (f + df >= 0 && f + df < 8 && r >= 1 && r <= 8) out.add(FILES[f + df] + r); }
    return [...out]; } catch (e) { return []; } }
  doPre(from, to) { sound('premove'); this.sel = null; this.targets = []; for (const k in this.marks) if (this.marks[k] === 'pre') delete this.marks[k]; this.marks[from] = 'pre'; this.marks[to] = 'pre'; this.render(); if (this.onPremove) this.onPremove({ from, to }); }
  cancelDrag() { if (!this.drag && !this.sel) return; this.drag = null; this.ghost.style.display = 'none'; this.sel = null; this.targets = []; this.render(); }
  moveP(e) {
    const d = this.drag; if (!d || e.pointerId !== d.id) return;
    if (e.buttons & 2) { this.cancelDrag(); return; }
    if (!d.moved) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return; d.moved = true; this.ghost.style.display = 'block'; const o = this.el.querySelector(`[data-sq="${d.from}"]`); if (o) o.classList.add('drag'); }
    this.ghost.style.left = e.clientX + 'px'; this.ghost.style.top = e.clientY + 'px';
  }
  up(e) {
    if (e.button === 2 && this.rd) {
      const el = this.sqFromEvent(e), to = el && el.dataset.sq, r = this.rd; this.rd = null; if (!to) return;
      if (to === r.from) { const hc = { o: 'r', g: 'g', b: 'b', y: 'y' }[r.c]; if (this.uMarks[to] === hc) delete this.uMarks[to]; else this.uMarks[to] = hc; }
      else { const i = this.uArrows.findIndex(a => a.from === r.from && a.to === to); if (i >= 0 && this.uArrows[i].c === r.c) this.uArrows.splice(i, 1); else { if (i >= 0) this.uArrows.splice(i, 1); this.uArrows.push({ from: r.from, to, c: r.c }); } }
      this.render(); return;
    }
    const d = this.drag; if (!d || e.pointerId !== d.id) return; this.drag = null; this.ghost.style.display = 'none';
    if (!d.moved) return; const el = this.sqFromEvent(e); const to = el && el.dataset.sq;
    if (to && to !== d.from && this.targets.includes(to)) { d.pre ? this.doPre(d.from, to) : this.tryMove(d.from, to); } else this.render();
  }
  tryMove(from, to, promo) {
    const fen = this.fen; this.sel = null; this.targets = [];
    const mv = findMove(fen, from, to, promo); if (!mv) { this.render(); return; }
    if (!promo && mv.promotion) { this.askPromo(mv.color, from, to); return; }
    if (this.onMove) this.onMove(mv); else this.render();
  }
  askPromo(color, from, to) {
    const box = $('promoBox'); box.innerHTML = ['q', 'r', 'b', 'n'].map(t => `<button data-t="${t}" aria-label="Promote to ${({ q: 'queen', r: 'rook', b: 'bishop', n: 'knight' })[t]}"><i class="pc ${color}${t}"></i></button>`).join('');
    $('promo').classList.add('on');
    box.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; $('promo').classList.remove('on'); this.tryMove(from, to, b.dataset.t); };
    $('promo').onclick = ev => { if (ev.target.id === 'promo') { $('promo').classList.remove('on'); this.render(); } };
  }
}

/* ---------------- Stockfish 19 ---------------- */
const SF_URL = 'https://cdn.jsdelivr.net/npm/stockfish@19.0.1/bin/stockfish-19-asm.js';
const ENGINE_INFO = { name: 'Stockfish 19', flavour: '', threads: 1 };
class Engine {
  constructor(label) { this.label = label; this.w = null; this.ready = null; this.cur = null; this.next = null; this.opts = {}; this.tries = 0; this.dead = false; }
  candidates() {
    const mt = typeof SharedArrayBuffer !== 'undefined' && self.crossOriginIsolated;
    const list = [];
    if (mt) list.push({ url: 'engine/stockfish-19-lite.js', flavour: 'Lite NNUE · multi-thread', threads: Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) });
    list.push({ url: 'engine/stockfish-19-lite-single.js', flavour: 'Lite NNUE', threads: 1 });
    list.push({ url: 'blob', flavour: 'asm.js fallback (slow)', threads: 1 });
    return list;
  }
  boot() {
    if (this.ready) return this.ready;
    const cands = this.candidates();
    this.ready = (async () => {
      for (let i = this.tries; i < cands.length; i++) {
        const c = cands[i];
        try { await this.spawn(c); this.tries = i; Object.assign(ENGINE_INFO, { flavour: c.flavour, threads: c.threads }); document.dispatchEvent(new CustomEvent('engineready')); return true; }
        catch (e) { try { this.w && this.w.terminate(); } catch (_) {} this.w = null; }
      }
      this.dead = true; document.dispatchEvent(new CustomEvent('enginefail')); throw new Error('Stockfish could not start');
    })();
    return this.ready;
  }
  spawn(c) {
    return new Promise((res, rej) => {
      let w;
      if (c.url === 'blob') w = new Worker(URL.createObjectURL(new Blob([`importScripts('${SF_URL}');`], { type: 'application/javascript' })));
      else w = new Worker(c.url);
      this.w = w; this.opts = {};
      const to = setTimeout(() => rej(new Error('timeout')), 20000);
      let stage = 0;
      w.onmessage = e => {
        const s = String(e.data);
        if (stage === 0 && s === 'uciok') { stage = 1; if (c.threads > 1) w.postMessage('setoption name Threads value ' + c.threads); w.postMessage('setoption name Hash value 32'); w.postMessage('isready'); }
        else if (stage === 1 && s === 'readyok') { stage = 2; clearTimeout(to); w.onmessage = ev => this.onLine(String(ev.data)); w.onerror = () => this.crash(); res(); }
      };
      w.onerror = ev => { ev.preventDefault && ev.preventDefault(); clearTimeout(to); rej(new Error('load')); };
      w.postMessage('uci');
    });
  }
  crash() {
    const j = this.cur; this.cur = null; try { this.w.terminate(); } catch (e) {}
    this.ready = null; this.w = null;
    if (j) j.resolve({ error: true, lines: j.lines, best: null });
    const n = this.next; this.next = null;
    this.boot().then(() => { if (n) this.start(n); }).catch(() => { if (n) n.resolve({ error: true, lines: [], best: null }); });
  }
  setopt(k, v) { if (this.opts[k] !== v) { this.opts[k] = v; this.w.postMessage('setoption name ' + k + ' value ' + v); } }
  /* search(fen, {depth, movetime, multipv, elo, onInfo}) -> Promise<{best, lines, depth}> ; newer calls replace older ones */
  search(fen, o) {
    o = o || {};
    return new Promise(resolve => {
      const job = { fen, o, resolve, lines: [], depth: 0 };
      if (!engineSafe(fen)) { resolve({ error: true, lines: [], best: null }); return; }
      if (this.next) this.next.resolve({ cancelled: true, lines: [], best: null });
      this.next = job;
      this.boot().then(() => this.pump()).catch(() => { if (this.next === job) { this.next = null; resolve({ error: true, lines: [], best: null }); } });
    });
  }
  pump() {
    if (!this.w) return;
    if (this.cur) { if (!this.cur.stopping) { this.cur.stopping = true; this.w.postMessage('stop'); } return; }
    const j = this.next; if (!j) return; this.next = null; this.start(j);
  }
  start(j) {
    this.cur = j; const o = j.o;
    this.setopt('UCI_Chess960', o.chess960 ? 'true' : 'false');
    this.setopt('MultiPV', String(o.multipv || 1));
    if (o.elo) { this.setopt('UCI_LimitStrength', 'true'); this.setopt('UCI_Elo', String(o.elo)); } else this.setopt('UCI_LimitStrength', 'false');
    this.w.postMessage('position fen ' + j.fen);
    this.w.postMessage(o.movetime ? 'go movetime ' + o.movetime : 'go depth ' + (o.depth || 14));
  }
  stop() { if (this.next) { this.next.resolve({ cancelled: true, lines: [], best: null }); this.next = null; } if (this.cur && this.w && !this.cur.stopping) { this.cur.stopping = true; this.w.postMessage('stop'); } }
  onLine(s) {
    const j = this.cur; if (!j) return;
    if (s.startsWith('info') && s.includes(' pv ')) {
      const t = s.split(' '); const at = k => { const i = t.indexOf(k); return i < 0 ? null : t[i + 1]; };
      const d = +at('depth'), mp = +(at('multipv') || 1), pi = t.indexOf('pv'), si = t.indexOf('score'); if (si < 0 || pi < 0) return;
      if (t[si + 3] === 'upperbound' || t[si + 3] === 'lowerbound') return;
      j.lines[mp - 1] = { depth: d, cp: t[si + 1] === 'cp' ? +t[si + 2] : null, mate: t[si + 1] === 'mate' ? +t[si + 2] : null, pv: t.slice(pi + 1, pi + 20) };
      if (mp === 1) { j.depth = d; const n = at('nps'); if (n) j.nps = +n; }
      if (!j.stopping && j.o.onInfo) j.o.onInfo(j);
    } else if (s.startsWith('bestmove')) {
      this.cur = null; const best = s.split(' ')[1];
      j.resolve({ best: best && best !== '(none)' ? best : null, lines: j.lines.filter(Boolean), depth: j.depth, cancelled: !!j.stopping && !!this.next });
      this.pump();
    }
  }
}

window.CT = { badgeHtml, setVolume, moveSound, materialInfo, materialHtml, START, FILES, $, esc, store, sleep, today, dayNum, R, isW, bmap, placement, normCastle, legal, findMove, targetsFor, applyMove, uciMove, playUci, sanToMove, stateOf, inCheck, rightsFlags, rand960, needs960, validFen, engineSafe, posKey, splitPgns, parsePgn, toPgn, winPct, fmtScore, scoreVal, whitePov, sound, Board, Engine, ENGINE_INFO, cj };
})();
