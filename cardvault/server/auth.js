// The computer running CardVault is trusted. Every other device needs the passcode.
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db, getMeta, setMeta } from './db.js';
db.exec('CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, day TEXT NOT NULL)');
const hash = (t) => createHash('sha256').update(t).digest('hex');
const LOOP = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
// The Host check matters: tunnels and hostile web pages can also arrive from this computer's own address.
export const isLocal = (req) => LOOP.has(req.socket.remoteAddress) && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host ?? '') && !req.headers['x-forwarded-for'] && !req.headers.forwarded;
const token = (req) => /(?:^|;\s*)cv=([\w-]{43})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];
export const signedIn = (req) => { const t = token(req); return !!t && !!db.prepare('SELECT 1 FROM sessions WHERE token=?').get(hash(t)); };
export const hasPasscode = () => !!getMeta('passcode');
export function setPasscode(code) {
  const salt = randomBytes(16);
  setMeta('passcode', `${salt.toString('hex')}:${scryptSync(code, salt, 32).toString('hex')}`);
  db.exec('DELETE FROM sessions'); // a new passcode signs every device out
}
const tries = new Map();
export function login(code, ip) { // -> cookie, null if wrong, or 'wait'
  const t = tries.get(ip), now = Date.now(), fresh = t && now - t.at < 15 * 60000 ? t : { n: 0, at: now };
  if (fresh.n >= 8) return 'wait';
  const [salt, want] = (getMeta('passcode') ?? '').split(':');
  if (!want || !timingSafeEqual(scryptSync(String(code), Buffer.from(salt, 'hex'), 32), Buffer.from(want, 'hex'))) { fresh.n++; tries.set(ip, fresh); return null; }
  tries.delete(ip);
  const value = randomBytes(32).toString('base64url');
  db.prepare('INSERT INTO sessions VALUES (?,?)').run(hash(value), new Date().toISOString().slice(0, 10));
  return `cv=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=31536000`;
}
