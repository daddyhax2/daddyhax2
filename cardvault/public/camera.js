import { $, el } from './ui.js';
const dlg = $('#camera'); let stream;
dlg.addEventListener('close', () => { stream?.getTracks().forEach((t) => t.stop()); stream = null; });
const pickFile = () => new Promise((ok) => { const f = el('input', { type: 'file', accept: 'image/*', hidden: true }); f.onchange = () => ok(f.files[0] ?? null); f.oncancel = () => ok(null); document.body.append(f); f.click(); setTimeout(() => f.remove(), 6e4); });
// Resolves to a photo, or null if cancelled. Uses the live camera when the browser allows it,
// otherwise the phone's own camera or photo library.
export async function takePhoto(hint) {
  if (!navigator.mediaDevices?.getUserMedia) return pickFile();
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 2560 }, height: { ideal: 1440 } } }); } catch { return pickFile(); }
  return new Promise((done) => {
    let result = null, next = null; const video = el('video', { playsinline: true, autoplay: true }); video.muted = true; video.srcObject = stream;
    const guide = el('div', { class: 'guide' });
    const snap = () => { // keep a little table around the outline so the card's edges can be found
      if (!video.videoWidth) return; const v = video.getBoundingClientRect(), g = guide.getBoundingClientRect(), k = Math.max(v.width / video.videoWidth, v.height / video.videoHeight), m = g.width * .09;
      const c = el('canvas'); c.width = (g.width + 2 * m) / k; c.height = (g.height + 2 * m) / k; const x = c.getContext('2d');
      x.drawImage(video, (g.left - m - v.left - (v.width - video.videoWidth * k) / 2) / k, (g.top - m - v.top - (v.height - video.videoHeight * k) / 2) / k, c.width, c.height, 0, 0, c.width, c.height);
      c.toBlob((b) => { result = b; dlg.close(); }, 'image/jpeg', .95);
    };
    dlg.replaceChildren(el('div', { class: 'cam' }, video, guide, el('p', { class: 'hint' }, hint)), el('div', { class: 'cambar' }, el('button', { class: 'btn hot', onclick: snap }, 'Take photo'), el('button', { class: 'btn', onclick: () => { next = pickFile(); dlg.close(); } }, 'Use a photo'), el('button', { class: 'btn', onclick: () => dlg.close() }, 'Cancel')));
    dlg.addEventListener('close', () => done(next ?? result), { once: true }); dlg.showModal();
  });
}
