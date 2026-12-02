// usage: node audit.mjs <outdir> <widths csv> <themes csv> <route>...   env SHOT=1 to save screenshots, FULL=1 full page
import { writeFileSync } from 'node:fs';
const [outdir, widthsArg, themesArg, ...routes] = process.argv.slice(2);
const widths = widthsArg.split(',').map(Number), themes = themesArg.split(',');
const list = await (await fetch('http://127.0.0.1:9333/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(list.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map(); const events = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { pending.get(d.id)?.(d); pending.delete(d.id); } else events.push(d); };
const send = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Page.enable'); await send('Runtime.enable');
const probe = `(() => {
  const vw = document.documentElement.clientWidth;
  const out = { vw, sw: document.documentElement.scrollWidth, over: [], small: [], tiny: [], err: null };
  const scrollParent = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(s.overflowX)) return true; } return false; };
  const name = (el) => (el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\\s+/).slice(0,3).join('.') : '') + ' "' + (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 28) + '"');
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    if ((r.right > vw + 1 || r.left < -1) && !scrollParent(el) && getComputedStyle(el).position !== 'fixed') out.over.push(name(el) + ' ' + Math.round(r.left) + '..' + Math.round(r.right));
  }
  for (const el of document.querySelectorAll('a,button,input,select,textarea,[role=button]')) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const s = getComputedStyle(el); if (s.visibility === 'hidden') continue;
    if (el.tagName === 'A' && s.display === 'inline') continue;
    if (r.height < 43.5 || r.width < 43.5) out.small.push(name(el) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }
  const seen = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode()); ) { if (!n.nodeValue.trim()) continue; const el = n.parentElement; const fs = parseFloat(getComputedStyle(el).fontSize); const r = el.getBoundingClientRect(); if (fs < 12 && r.width && !seen.has(el)) { seen.add(el); out.tiny.push(name(el) + ' ' + fs + 'px'); } }
  const t = document.body.innerText; if (/Unhandled Runtime Error|Build Error|Application error/.test(t)) out.err = t.slice(0, 200);
  out.h = document.documentElement.scrollHeight;
  return JSON.stringify(out);
})()`;
const results = [];
for (const route of routes) for (const theme of themes) for (const w of widths) {
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: w < 700 ? 760 : 900, deviceScaleFactor: 1, mobile: w < 800 });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: theme }] });
  await send('Page.navigate', { url: 'http://localhost:3000' + route });
  await sleep(Number(process.env.WAIT ?? 3500));
  for (let t = 0; t < Number(process.env.TABS ?? 0); t++) { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }); }
  if (process.env.CLICK) { await send('Runtime.evaluate', { expression: `document.querySelector(${JSON.stringify(process.env.CLICK)})?.click()` }); await sleep(400); }
  const r = await send('Runtime.evaluate', { expression: probe, returnByValue: true });
  let p; try { p = JSON.parse(r.result.result.value); } catch { p = { err: 'probe failed ' + JSON.stringify(r).slice(0, 200) }; }
  const slug = (route.replace(/[^a-z0-9]+/gi, '_').replace(/^_|_$/g, '') || 'home') + `_${w}_${theme}`;
  if (process.env.SHOT) {
    const full = process.env.FULL ? { captureBeyondViewport: true, clip: { x: 0, y: 0, width: w, height: Math.min(p.h ?? 900, 5000), scale: w > 1100 ? 0.6 : 1 } } : {};
    const s = await send('Page.captureScreenshot', { format: 'png', ...full });
    if (s.result?.data) writeFileSync(`${outdir}/${slug}.png`, Buffer.from(s.result.data, 'base64'));
  }
  results.push({ slug, ...p });
  const flag = (p.sw > p.vw ? ' OVERFLOW sw=' + p.sw : '') + (p.err ? ' ERR ' + p.err : '');
  console.log(`${slug}: h=${p.h}${flag} over=${p.over?.length} small=${p.small?.length} tiny=${p.tiny?.length}`);
  if (process.env.V) { for (const k of ['over', 'small', 'tiny']) if (p[k]?.length) console.log('  ' + k + ': ' + [...new Set(p[k])].slice(0, 14).join(' | ')); }
}
await send('Page.close'); ws.close();
