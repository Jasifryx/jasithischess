/* Coach: explains why a move was a mistake in plain English and tags it with a tactical theme. Standard chess only. */
(function () {
'use strict';
const C = window.CT;
const V = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const NAME = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const FILES = 'abcdefgh';

function load(fen, side) { const p = fen.split(' '); if (side) p[1] = side; p[3] = '-'; const g = new Chess(); return g.load(p.join(' ')) ? g : null; }
function pieceAt(fen, sq) { const ch = C.bmap(fen)[sq]; return ch ? { c: C.isW(ch) ? 'w' : 'b', t: ch.toLowerCase() } : null; }
/* squares of `by`-coloured pieces that can capture on sq (sq holds an enemy of `by`) */
function attackers(fen, sq, by) { const g = load(fen, by); if (!g) return []; return g.moves({ verbose: true }).filter(m => m.to === sq).map(m => m.from); }
/* defenders of the piece on sq: flip its colour and count its own side's captures */
function defenders(fen, sq) {
  const pc = pieceAt(fen, sq); if (!pc || pc.t === 'k') return [];
  const g = load(fen, pc.c); if (!g) return [];
  g.remove(sq); g.put({ type: pc.t, color: pc.c === 'w' ? 'b' : 'w' }, sq);
  const p = g.fen().split(' '); p[1] = pc.c; const h = load(p.join(' ')); if (!h) return [];
  return h.moves({ verbose: true }).filter(m => m.to === sq).map(m => m.from);
}
function material(fen, c) { let s = 0; for (const ch of fen.split(' ')[0]) { const t = ch.toLowerCase(); if (V[t] && t !== 'k' && (C.isW(ch) ? 'w' : 'b') === c) s += V[t]; } return s; }
function phaseOf(fen) {
  const n = +fen.split(' ')[5] || 1;
  const heavy = c => { let s = 0; for (const ch of fen.split(' ')[0]) { const t = ch.toLowerCase(); if ('nbrq'.includes(t) && (C.isW(ch) ? 'w' : 'b') === c) s += V[t]; } return s; };
  if (heavy('w') <= 13 && heavy('b') <= 13) return 'endgame';
  return n <= 12 ? 'opening' : 'middlegame';
}
function verbose(fen, uci) { const g = load(fen); if (!g) return null; const m = g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || 'q' }); return m ? { m, fen: g.fen() } : null; }
function rays(t) { return { b: [[1, 1], [1, -1], [-1, 1], [-1, -1]], r: [[1, 0], [-1, 0], [0, 1], [0, -1]], q: [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]] }[t] || []; }
function walk(fen, from, d) { const m = C.bmap(fen), out = []; let f = FILES.indexOf(from[0]) + d[0], r = +from[1] + d[1]; while (f >= 0 && f < 8 && r >= 1 && r <= 8) { const sq = FILES[f] + r; if (m[sq]) out.push(sq); if (out.length === 2) break; f += d[0]; r += d[1]; } return out; }
/* pieces of colour `victim` attacked by the piece on sq */
function targetsOf(fen, sq, victim) {
  const pc = pieceAt(fen, sq); if (!pc) return [];
  const g = load(fen, pc.c); if (!g) return [];
  const out = g.moves({ verbose: true }).filter(m => m.from === sq && m.captured).map(m => ({ sq: m.to, t: m.captured }));
  // king attacked? (check given by this piece)
  const kingSq = Object.entries(C.bmap(fen)).find(([s, ch]) => ch === (victim === 'w' ? 'K' : 'k'));
  if (kingSq) { const h = load(fen, victim); if (h && h.in_check()) { const g2 = load(fen, pc.c); if (g2) { g2.remove(kingSq[0]); g2.put({ type: 'q', color: victim }, kingSq[0]); if (g2.moves({ verbose: true }).some(m => m.from === sq && m.to === kingSq[0])) out.push({ sq: kingSq[0], t: 'k' }); } } }
  const seen = new Set(); return out.filter(x => !seen.has(x.sq) && seen.add(x.sq));
}
const lname = (t, sq) => `${NAME[t]} on ${sq}`;
function lineSan(fen, pv, n) { const out = []; let f = fen; for (let i = 0; i < Math.min(n, pv.length); i++) { const r = C.playUci(f, pv[i]); if (!r) break; out.push(r.san); f = r.fen; } return out.join(' '); }

/* Explain a flagged move.
   fen: position before the move, played: uci, best: engine's best uci there,
   pvAfter: engine line from the position after the played move (opponent first), evalAfter: {cp,mate} from opponent's view,
   evalBefore: {cp,mate} from mover's view, pvBest: engine line from fen (starts with best) */
function explain(o) {
  const me = o.fen.split(' ')[1], opp = me === 'w' ? 'b' : 'w', themes = []; let why = '';
  const pl = verbose(o.fen, o.played); if (!pl) return { why: '', themes: [], phase: phaseOf(o.fen) };
  const A = pl.fen, pv = o.pvAfter || [], ea = o.evalAfter || {};
  const reply = pv[0] && verbose(A, pv[0]);
  if (ea.mate != null && ea.mate > 0) {
    let f = A; for (let i = 0; i < Math.min(pv.length, ea.mate * 2 - 1); i++) { const r = C.playUci(f, pv[i]); if (!r) break; f = r.fen; }
    const g = load(f); let back = false;
    if (g && g.in_checkmate()) {
      const ks = Object.entries(C.bmap(f)).find(([s, ch]) => ch === (me === 'w' ? 'K' : 'k')), kr = me === 'w' ? '1' : '8';
      if (ks && ks[0][1] === kr) { const ch = attackers(f.replace(/ [wb] /, ' ' + opp + ' ').replace(/(^|\/)([^/ ]*)/g, '$1$2'), ks[0], opp); back = ch.some(sq => sq[1] === kr && 'rq'.includes((pieceAt(f, sq) || {}).t)); }
    }
    themes.push(back ? 'backRankMate' : 'allowedMate');
    why = `This allows mate in ${ea.mate}${back ? ' on your back rank' : ''}: ${lineSan(A, pv, ea.mate * 2 - 1)}.`;
  } else if (reply) {
    const r = reply.m, R = reply.fen;
    if (r.captured) {
      const def = defenders(A, r.to);
      if (!def.length) { themes.push('hangingPiece'); why = `This leaves your ${lname(r.captured, r.to)} undefended — ${r.san} just takes it.`; }
      else if (V[r.piece] < V[r.captured] && V[r.captured] >= 3) { themes.push('hangingPiece'); why = `Your ${lname(r.captured, r.to)} can be taken by a ${NAME[r.piece]} (${r.san}), which is worth less.`; }
    }
    if (!why) {
      const tg = targetsOf(R, r.to, me).filter(x => V[x.t] >= 3);
      if (tg.length >= 2) { themes.push('fork'); const ns = tg.slice(0, 2).map(x => x.t === 'k' ? 'king' : lname(x.t, x.sq)); why = `This allows ${r.san}, a ${NAME[r.piece]} fork of your ${ns[0]} and ${ns[1]}.`; }
    }
    if (!why && 'brq'.includes(r.piece)) {
      for (const d of rays(r.piece)) {
        const hit = walk(R, r.to, d); if (hit.length < 2) continue;
        const a = pieceAt(R, hit[0]), b = pieceAt(R, hit[1]); if (!a || !b || a.c !== me || b.c !== me) continue;
        if (b.t === 'k' && a.t !== 'k' && V[a.t] > V[r.piece] - 1) { themes.push('pin'); why = `This allows ${r.san}, pinning your ${NAME[a.t]} to your king.`; break; }
        if ((a.t === 'k' || V[a.t] > V[b.t]) && V[b.t] >= 3) { themes.push('skewer'); why = `This allows ${r.san}, a skewer: your ${a.t === 'k' ? 'king' : NAME[a.t]} has to move and your ${lname(b.t, b.sq || hit[1])} falls.`; break; }
      }
    }
    if (!why) {
      // discovered attack: another enemy line piece now hits something big through the square the reply vacated
      const m = C.bmap(R);
      for (const [sq, ch] of Object.entries(m)) {
        const c = C.isW(ch) ? 'w' : 'b', t = ch.toLowerCase(); if (c !== opp || !'brq'.includes(t) || sq === r.to) continue;
        const tg = targetsOf(R, sq, me).filter(x => V[x.t] >= 3 && !targetsOf(A, sq, me).some(y => y.sq === x.sq));
        if (tg.length) { themes.push('discoveredAttack'); why = `This allows ${r.san}, uncovering an attack by the ${NAME[t]} on your ${tg[0].t === 'k' ? 'king' : lname(tg[0].t, tg[0].sq)}.`; break; }
      }
    }
    if (!why) {
      let f = A; for (let i = 0; i < Math.min(pv.length, 6); i++) { const x = C.playUci(f, pv[i]); if (!x) break; f = x.fen; }
      const lost = (material(A, me) - material(f, me)) - (material(A, opp) - material(f, opp));
      if (lost >= 2) { themes.push('losesMaterial'); why = `After ${r.san} you lose material: ${lineSan(A, pv, 6)}.`; }
    }
  }
  // what you missed
  const eb = o.evalBefore || {};
  if (eb.mate != null && eb.mate > 0) { themes.push('missedMate'); const t = `You had mate in ${eb.mate}: ${lineSan(o.fen, o.pvBest || [o.best], eb.mate * 2 - 1)}.`; why = why ? why + ' ' + t : t; }
  else if (o.best) {
    const b = verbose(o.fen, o.best);
    if (b && b.m.captured && V[b.m.captured] >= 3 && (!defenders(o.fen, b.m.to).length || V[b.m.piece] < V[b.m.captured])) { themes.push('missedWin'); const t = `${b.m.san} would have won a ${NAME[b.m.captured]}.`; why = why ? why + ' ' + t : t; }
    else if (b && !why) { const tg = targetsOf(b.fen, b.m.to, opp).filter(x => V[x.t] >= 3); if (tg.length >= 2) { themes.push('missedFork'); why = `${b.m.san} was a fork of the ${tg[0].t === 'k' ? 'king' : NAME[tg[0].t]} and ${tg[1].t === 'k' ? 'king' : NAME[tg[1].t]}.`; } }
  }
  if (!why) { themes.push('positional'); why = o.best ? `No tactic, just a worse position. ${C.playUci(o.fen, o.best) ? C.playUci(o.fen, o.best).san : 'The engine move'} kept things better${pv[0] ? `; after your move ${lineSan(A, pv, 1)} is strong` : ''}.` : ''; }
  return { why, themes, phase: phaseOf(o.fen) };
}

const THEME_INFO = {
  hangingPiece: { label: 'Leaving pieces undefended', tip: 'Before every move, ask: what does this leave unprotected?', angle: 'hangingPiece' },
  fork: { label: 'Walking into forks', tip: 'Watch enemy knights and queens — check every square they can jump to.', angle: 'fork' },
  pin: { label: 'Getting pinned', tip: 'Avoid lining up a piece in front of your king or queen.', angle: 'pin' },
  skewer: { label: 'Getting skewered', tip: 'Keep your king and big pieces off the same open line.', angle: 'skewer' },
  discoveredAttack: { label: 'Missing discovered attacks', tip: 'When an enemy piece moves, see what line it opens up.', angle: 'discoveredAttack' },
  allowedMate: { label: 'Allowing checkmate', tip: 'Every move, check your opponent’s checks first.', angle: 'mateIn2' },
  backRankMate: { label: 'Back-rank weakness', tip: 'Give your king an escape square (h3/h6 or g3/g6) once things open up.', angle: 'backRankMate' },
  losesMaterial: { label: 'Losing material to tactics', tip: 'Count attackers and defenders before you commit a piece.', angle: 'mix' },
  missedMate: { label: 'Missing checkmates', tip: 'Look at every check you have, every move.', angle: 'mateIn2' },
  missedWin: { label: 'Missing free pieces', tip: 'Scan for undefended enemy pieces before you play.', angle: 'hangingPiece' },
  missedFork: { label: 'Missing your own forks', tip: 'Look for squares where one piece hits two targets.', angle: 'fork' },
  positional: { label: 'Slow or aimless moves', tip: 'When nothing is attacked, improve your worst piece.', angle: 'quietMove' }
};
/* Did this move leave material en prise on purpose? (piece of value >= 3 that can now be won) */
function isSacrifice(fen, uci) {
  const pl = verbose(fen, uci); if (!pl) return false;
  const m = pl.m, A = pl.fen, me = m.color, opp = me === 'w' ? 'b' : 'w';
  if (m.piece === 'k' || m.piece === 'p') return false;
  const atk = attackers(A, m.to, opp); if (!atk.length) return false;
  const def = defenders(A, m.to), minAtk = Math.min(...atk.map(sq => V[(pieceAt(A, sq) || {}).t] || 100));
  const gave = V[m.piece] - (m.captured ? V[m.captured] : 0);
  return gave >= 2 && (!def.length || minAtk < V[m.piece]);
}
C.isSacrifice = isSacrifice;
/* Explain WHY a move (usually the engine's best) is good. pv starts with the move; ev is the score from the mover's view. */
function explainBest(fen, pv, ev) {
  ev = ev || {}; const me = fen.split(' ')[1], opp = me === 'w' ? 'b' : 'w', out = [];
  const b = pv && pv[0] && verbose(fen, pv[0]); if (!b) return '';
  const m = b.m, A = b.fen;
  if (ev.mate != null && ev.mate > 0) return `${m.san} forces checkmate in ${ev.mate}: ${lineSan(fen, pv, ev.mate * 2 - 1)}.`;
  // material won along the main line
  let f = fen; for (let i = 0; i < Math.min(pv.length, 6); i++) { const x = C.playUci(f, pv[i]); if (!x) break; f = x.fen; }
  const gain = (material(f, me) - material(fen, me)) - (material(f, opp) - material(fen, opp));
  if (m.captured && (!defenders(fen, m.to).length || V[m.captured] > V[m.piece])) out.push(`it wins the ${NAME[m.captured]} on ${m.to} for free`);
  else if (m.captured) out.push(`it takes the ${NAME[m.captured]} on ${m.to}`);
  const tg = targetsOf(A, m.to, opp).filter(x => V[x.t] >= 3);
  if (tg.length >= 2) out.push(`it forks the ${tg.slice(0, 2).map(x => x.t === 'k' ? 'king' : lname(x.t, x.sq)).join(' and the ')}`);
  if (/[+#]/.test(m.san) && tg.length < 2) out.push('it comes with check, so your opponent has no time');
  if ('brq'.includes(m.piece)) for (const d of rays(m.piece)) {
    const hit = walk(A, m.to, d); if (hit.length < 2) continue; const x = pieceAt(A, hit[0]), y = pieceAt(A, hit[1]); if (!x || !y || x.c !== opp || y.c !== opp) continue;
    if (y.t === 'k' && x.t !== 'k') { out.push(`it pins the ${NAME[x.t]} on ${hit[0]} to the king`); break; }
    if ((x.t === 'k' || V[x.t] > V[y.t]) && V[y.t] >= 3) { out.push(`it skewers the ${x.t === 'k' ? 'king' : NAME[x.t]} and the ${NAME[y.t]} behind it`); break; }
  }
  // did it save something? (a piece of ours that was hanging before and isn't now)
  const hanging = fenX => Object.entries(C.bmap(fenX)).filter(([sq, ch]) => (C.isW(ch) ? 'w' : 'b') === me && 'pnbrq'.includes(ch.toLowerCase()) && attackers(fenX, sq, opp).length && !defenders(fenX, sq).length).map(([sq, ch]) => ({ sq, t: ch.toLowerCase() }));
  const before = hanging(fen.replace(/ [wb] /, ' ' + me + ' ')), after = hanging(A);
  const saved = before.find(h => h.sq === m.from ? !after.some(a => a.sq === m.to) : !after.some(a => a.sq === h.sq));
  if (saved) out.push(`it rescues your ${lname(saved.t, saved.sq)}, which was hanging`);
  // the threat behind a quiet move: our follow-up in the main line
  if (!m.captured && pv[2]) { const vn = pv[1] && C.playUci(A, pv[1]) && verbose(C.playUci(A, pv[1]).fen, pv[2]); if (vn && (vn.m.captured || /[+#]/.test(vn.m.san)) && !out.length) out.push(`it sets up ${vn.m.san} next`); }
  if (gain >= 2 && !out.some(x => x.includes('wins'))) out.push(`the line wins material (about +${gain})`);
  if (!out.length) {
    if (m.san.startsWith('O-O')) out.push('it gets your king safe and brings a rook toward the centre');
    else if ('nb'.includes(m.piece) && (m.from[1] === '1' || m.from[1] === '8')) out.push('it develops a piece toward the centre');
    else if (m.piece === 'p' && ['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(m.to)) out.push('it claims space in the centre');
    else if (m.piece === 'r' && !C.bmap(A)[m.to[0] + (me === 'w' ? '7' : '2')]) out.push('it puts the rook on a more active file');
    else out.push('it improves your position without giving anything away');
  }
  const txt = out.slice(0, 3).join(', and ');
  return `${m.san} is best because ${txt}. Main line: ${lineSan(fen, pv, 7)}.`;
}
C.explainBest = explainBest;

C.explain = explain; C.THEME_INFO = THEME_INFO; C.phaseOf = phaseOf;
})();
