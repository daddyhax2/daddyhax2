// Runs the image work in its own thread so the app never freezes.
import { Worker } from 'node:worker_threads';
let worker = null, seq = 0; const waiting = new Map();
export function vision(op, ...args) {
  if (!worker) {
    worker = new Worker(new URL('./vision-worker.js', import.meta.url));
    worker.on('message', ({ id, ok, value }) => { const w = waiting.get(id); waiting.delete(id); ok ? w.resolve(value) : w.reject(new Error(value)); });
    worker.on('error', (e) => { worker = null; for (const w of waiting.values()) w.reject(e); waiting.clear(); });
    worker.unref(); // after the listeners, which would otherwise hold the process open
  }
  return new Promise((resolve, reject) => { waiting.set(++seq, { resolve, reject }); worker.postMessage({ id: seq, op, args }); });
}
