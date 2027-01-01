import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { registrationDeadline, schoolTime } from './broadcast.mjs';
const derive = promisify(scrypt);
const options = { N: 131072, r: 8, p: 1, maxmem: 256 * 1024 * 1024 };

export async function makeVerifier(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 64, options);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export function adminRoutes(verifier, publicHost, load, manage, presence, summary, chiefs, realtime) {
  const configured = /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(verifier ?? '');
  const cookie = publicHost ? '__Secure-mega_admin' : 'mega_admin';
  const attrs = `HttpOnly; SameSite=Strict; Path=/admin${publicHost ? '; Secure' : ''}`;
  const sessions = new Map();
  let busy = false, failures = 0, reset = 0;
  return async (req, res) => {
    const finish = status => { res.statusCode = status; res.end(); };
    if (!configured) return finish(503);
    const now = Date.now();
    for (const [id, expiry] of sessions) if (expiry <= now) sessions.delete(id);
    const id = req.headers.cookie?.match(new RegExp(`(?:^|; *)${cookie}=([a-f0-9]{64})(?:;|$)`))?.[1];
    if (req.method === 'GET' && req.url === '/admin/dashboard') {
      if (!sessions.has(id)) return finish(401);
      const live=(school,players)=>players.filter(p=>!p.inactive && p.mode==='Live' &&
        now-(presence.get(school)?.get(p.id)??-Infinity)<=8000).length;
      const {players}=load();
      const eville={id:'Eville',name:'Eville Middle',count:players.length,live:live('Eville',players)};
      res.setHeader('Content-Type','application/json');
      return res.end(JSON.stringify({schools:[eville,...summary(live)],remaining:sessions.get(id)-now}));
    }
    if (req.method === 'GET' && req.url === '/admin/students') {
      if (!sessions.has(id)) return finish(401);
      // Never call the game command handler or serialize a player record.
      const {players,broadcastAnchor,start}=load();
      const today=realtime ? schoolTime(now).date : null;
      const rows = players.map(({id,name,grade,mode,account,log,attestation}) => ({
        id, name, grade, mode, fee: account?.fee ?? null, balance: account?.balance ?? null,
        registrationDeadline: account?.fee && account.balance < 0
          ? registrationDeadline(account.dueDay, broadcastAnchor, today, attestation?.acceptedAt, start) : undefined,
        dueDay: account?.dueDay ?? null, acknowledged: account?.acknowledged ?? null,
        activity: (log ?? []).slice(0,5).map(({day,type,actor}) => ({day,type,actor})),
      }));
      res.setHeader('Content-Type','application/json');
      return res.end(JSON.stringify(rows));
    }
    if (req.method !== 'POST' || req.headers.origin !== (publicHost ? 'https://' + publicHost : 'http://' + req.headers.host)
        || req.headers['content-type'] !== 'application/json') return finish(403);
    if (req.url === '/admin/logout') {
      sessions.delete(id);
      res.setHeader('Set-Cookie', `${cookie}=; ${attrs}; Max-Age=0`);
      return finish(204);
    }
    if (!['/admin/login','/admin/private','/admin/chiefs'].includes(req.url)) return finish(403);
    let body = '';
    req.setEncoding('utf8');
    for await (const part of req) {
      body += part;
      if (body.length > 4096) return finish(413);
    }
    if (req.url === '/admin/private' || req.url === '/admin/chiefs') {
      if (!(sessions.get(id) > Date.now())) return finish(401);
      res.setHeader('Content-Type','application/json');
      return res.end(JSON.stringify((req.url==='/admin/chiefs'?chiefs:manage)(JSON.parse(body))));
    }
    const password = JSON.parse(body)?.password;
    if (typeof password !== 'string' || !password || password.length > 256) return finish(400);
    if (Date.now() >= reset) { failures = 0; reset = Date.now() + 60000; }
    if (busy || failures >= 5) return finish(429);
    busy = true;
    try {
      const [salt, key] = verifier.split(':');
      const actual = await derive(password, Buffer.from(salt,'hex'), 64, options);
      if (!timingSafeEqual(actual, Buffer.from(key,'hex'))) {
        failures++;
        return finish(401);
      }
      failures = 0;
      sessions.delete(id);
      if (sessions.size >= 5) sessions.delete(sessions.keys().next().value);
      const token = randomBytes(32).toString('hex');
      sessions.set(token, Date.now() + 30 * 60000);
      res.setHeader('Set-Cookie', `${cookie}=${token}; ${attrs}`);
      return finish(204);
    } finally { busy = false; }
  };
}