// Opens CardVault to other devices on the same wifi, only while switched on.
import { networkInterfaces } from 'node:os';
import qrcode from 'qrcode-generator';
import { getMeta, setMeta } from './db.js';
const PORT = () => Number(process.env.PORT) || 4321;
let server = null, at = null, error = null;
export function address() { // home networks are nearly always 192.168.x.x
  const ips = Object.values(networkInterfaces()).flat().filter((a) => a.family === 'IPv4' && !a.internal).map((a) => a.address);
  return ips.find((i) => i.startsWith('192.168.')) ?? ips.find((i) => i.startsWith('10.')) ?? ips.find((i) => /^172\.(1[6-9]|2\d|3[01])\./.test(i)) ?? null;
}
const stop = () => { server?.close(); server?.closeAllConnections(); server = at = null; };
// Safe to call often: it only acts when the switch or this computer's address changed.
export async function sync(createApp) {
  const ip = getMeta('phone') === '1' ? address() : null;
  if (ip === at && server) return;
  stop(); error = null;
  if (!ip) { if (getMeta('phone') === '1') error = 'This computer isn’t on a wifi or home network.'; return; }
  const s = createApp();
  await new Promise((ok) => { s.once('error', (e) => { if (e.code === 'EADDRINUSE' && process.env.HOST === '0.0.0.0') at = ip; else error = `Could not open ${ip}:${PORT()} (${e.code})`; ok(); }); s.listen(PORT(), ip, () => { server = s; at = ip; ok(); }); });
}
export async function turn(on, createApp) { setMeta('phone', on ? 1 : 0); await sync(createApp); }
export function status() {
  const url = at && `http://${at}:${PORT()}`; let qr = null;
  if (url) { const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); qr = Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => (q.isDark(y, x) ? 1 : 0)).join('')).join(''); }
  return { on: getMeta('phone') === '1', url, qr, error };
}
