/* Jasithis Chess server: Lichess sign-in, progress sync (D1), and friend game rooms (Durable Objects).
   Everything else is served from ./public by the assets binding. */

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const token = () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');

async function userFor(request, env) {
  const auth = request.headers.get('authorization') || '';
  const t = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!t) return null;
  return await env.DB.prepare('SELECT u.id, u.name FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?').bind(t).first();
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      // Sign in: the browser does the Lichess OAuth (PKCE) itself and hands us the Lichess token once.
      if (url.pathname === '/api/login' && request.method === 'POST') {
        const { lichessToken } = await request.json();
        if (!lichessToken) return json({ error: 'missing token' }, 400);
        const r = await fetch('https://lichess.org/api/account', { headers: { authorization: 'Bearer ' + lichessToken } });
        if (!r.ok) return json({ error: 'Lichess did not accept the sign-in' }, 401);
        const acc = await r.json();
        const id = 'li:' + acc.id, now = Date.now(), s = token();
        await env.DB.batch([
          env.DB.prepare('INSERT INTO users (id, name, created) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name').bind(id, acc.username, now),
          env.DB.prepare('INSERT INTO sessions (token, user_id, created) VALUES (?, ?, ?)').bind(s, id, now)
        ]);
        return json({ session: s, username: acc.username });
      }
      if (url.pathname === '/api/me') {
        const u = await userFor(request, env); return u ? json({ username: u.name }) : json({ error: 'signed out' }, 401);
      }
      if (url.pathname === '/api/logout' && request.method === 'POST') {
        const auth = request.headers.get('authorization') || ''; await env.DB.prepare('DELETE FROM sessions WHERE token = ?').bind(auth.slice(7)).run(); return json({ ok: true });
      }
      // Progress sync: one JSON blob per user, newest wins.
      if (url.pathname === '/api/sync') {
        const u = await userFor(request, env); if (!u) return json({ error: 'signed out' }, 401);
        if (request.method === 'GET') {
          const row = await env.DB.prepare('SELECT data, updated FROM sync WHERE user_id = ?').bind(u.id).first();
          return json(row ? { data: JSON.parse(row.data), updated: row.updated } : { data: null, updated: 0 });
        }
        if (request.method === 'PUT') {
          const body = await request.text(); if (body.length > 4_000_000) return json({ error: 'too large' }, 413);
          const { data, updated } = JSON.parse(body);
          const row = await env.DB.prepare('SELECT updated FROM sync WHERE user_id = ?').bind(u.id).first();
          if (row && row.updated > updated) return json({ stale: true, updated: row.updated }, 409);
          await env.DB.prepare('INSERT INTO sync (user_id, data, updated) VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET data = excluded.data, updated = excluded.updated').bind(u.id, JSON.stringify(data), updated).run();
          return json({ ok: true, updated });
        }
      }
      // Friend games: /api/room/<id> upgrades to a WebSocket handled by that room's Durable Object.
      const m = url.pathname.match(/^\/api\/room\/([a-z0-9]{4,16})$/);
      if (m) {
        if (request.headers.get('upgrade') !== 'websocket') return json({ error: 'expected websocket' }, 426);
        return env.ROOMS.get(env.ROOMS.idFromName(m[1])).fetch(request);
      }
      return json({ error: 'not found' }, 404);
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500);
    }
  }
};

/* One chess game between two browsers. Keeps the move list so a refresh or a late joiner catches up. */
export class Room {
  constructor(state) { this.state = state; }
  async fetch(request) {
    const pair = new WebSocketPair(); const [client, server] = Object.values(pair);
    this.state.acceptWebSocket(server);
    const g = (await this.state.storage.get('game')) || { moves: [], start: null, seats: {}, result: null };
    const url = new URL(request.url), who = url.searchParams.get('player') || token(), want = url.searchParams.get('color');
    let color = Object.entries(g.seats).find(([, p]) => p === who)?.[0];
    if (!color) { const free = ['w', 'b'].filter(c => !g.seats[c]); color = free.includes(want) ? want : free[0] || 'spectator'; if (color !== 'spectator') g.seats[color] = who; }
    if (!g.start) g.start = url.searchParams.get('start') || null;
    await this.state.storage.put('game', g);
    server.serializeAttachment({ who, color });
    server.send(JSON.stringify({ type: 'hello', color, player: who, game: g }));
    this.broadcast({ type: 'presence', seats: Object.keys(g.seats) });
    return new Response(null, { status: 101, webSocket: client });
  }
  broadcast(msg) { const s = JSON.stringify(msg); for (const ws of this.state.getWebSockets()) { try { ws.send(s); } catch (e) {} } }
  async webSocketMessage(ws, raw) {
    let msg; try { msg = JSON.parse(raw); } catch (e) { return; }
    const me = ws.deserializeAttachment() || {}; const g = (await this.state.storage.get('game')) || { moves: [], seats: {} };
    if (msg.type === 'move' && !g.result) {
      const first = g.start ? g.start.split(' ')[1] : 'w', turn = g.moves.length % 2 === 0 ? first : (first === 'w' ? 'b' : 'w');
      if (me.color !== turn || msg.ply !== g.moves.length || typeof msg.uci !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(msg.uci)) return ws.send(JSON.stringify({ type: 'reject', game: g }));
      g.moves.push(msg.uci); await this.state.storage.put('game', g); this.broadcast({ type: 'move', uci: msg.uci, ply: g.moves.length });
    } else if (msg.type === 'result' && !g.result && ['1-0', '0-1', '1/2-1/2'].includes(msg.result)) {
      g.result = msg.result; g.reason = String(msg.reason || '').slice(0, 40); await this.state.storage.put('game', g); this.broadcast({ type: 'result', result: g.result, reason: g.reason });
    } else if (msg.type === 'chat') {
      this.broadcast({ type: 'chat', from: me.color, text: String(msg.text || '').slice(0, 200) });
    } else if (msg.type === 'rematch') {
      const ng = { moves: [], start: null, seats: { w: g.seats.b, b: g.seats.w }, result: null }; await this.state.storage.put('game', ng);
      for (const s of this.state.getWebSockets()) { const a = s.deserializeAttachment() || {}; const c = Object.entries(ng.seats).find(([, p]) => p === a.who)?.[0] || 'spectator'; s.serializeAttachment({ ...a, color: c }); try { s.send(JSON.stringify({ type: 'hello', color: c, player: a.who, game: ng })); } catch (e) {} }
    }
  }
  async webSocketClose(ws) { try { ws.close(); } catch (e) {} }
}
