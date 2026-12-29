/* Say Cheese — For someone you like to please
 * Client-side photo editor. Vanilla JS, no third-party libraries.
 */
'use strict';

const APP_VERSION = '0.21.1';
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const clone = (o) => JSON.parse(JSON.stringify(o));
const pad = (n, l = 2) => String(n).padStart(l, '0');

/* =========================================================
 * Settings
 * ======================================================= */
// a mouse / trackpad device (desktop); phones and tablets get lighter defaults
const IS_DESKTOP = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
const DEFAULT_SETTINGS = {
  undo: 30, undoTotal: 1000, preview: 1600, format: 'jpg', quality: 92,
  keepMeta: true, zip: true, sessions: 3, pinned: false, fastDrag: false, cropOrig: false,
  stripMode: 'row', stripSort: '', tile: 64, stripH: 220, brush: 24, rightW: 0,
  scopeMode: 'hist', vecRing: 'vibrance', clipWarn: false, soft: 50, touchTool: 'magic', anim: 180,
  prepare: false, // render the export versions in the background (Prepare)
  gpu: IS_DESKTOP // light & colour on the graphics card when saving
};
let settings = Object.assign({}, DEFAULT_SETTINGS);
try { Object.assign(settings, JSON.parse(localStorage.getItem('cheese-settings') || '{}')); } catch (e) { /* ignore */ }
function saveSettings() {
  try { localStorage.setItem('cheese-settings', JSON.stringify(settings)); } catch (e) { /* ignore */ }
}

/* =========================================================
 * Folding animation: <details> and blocks that appear / disappear slide open and closed
 * (settings.anim ms, 0 = instant). Everything below moves along.
 * ======================================================= */
const FOLD_PROPS = ['height', 'paddingTop', 'paddingBottom', 'marginTop', 'marginBottom'];
function foldAnimate(el, from, to, done) {
  if (el._fold) { el._fold.onfinish = null; el._fold.cancel(); }
  el.style.overflow = 'hidden';
  const a = el.animate([from, to], { duration: settings.anim, easing: 'cubic-bezier(.2,.7,.3,1)' });
  el._fold = a;
  a.onfinish = () => { el._fold = null; el.style.overflow = ''; if (done) done(); };
}
function foldBox(el) { // the element's full size, as keyframe
  const cs = getComputedStyle(el), k = { opacity: 1 };
  for (const p of FOLD_PROPS) k[p] = p === 'height' ? el.offsetHeight + 'px' : cs[p];
  return k;
}
const FOLD_ZERO = { height: '0px', paddingTop: '0px', paddingBottom: '0px', marginTop: '0px', marginBottom: '0px', opacity: 0 };
// show / hide a block with the folding animation (only when it really changes and is on screen)
function showBlock(el, show) {
  const vis = !el.hidden && !el._closing;
  if (show === vis) return;
  const animOk = settings.anim > 0 && el.parentElement && el.parentElement.offsetParent !== null;
  if (show) {
    el._closing = false;
    if (el._fold) { el._fold.onfinish = null; el._fold.cancel(); el._fold = null; el.style.overflow = ''; }
    el.hidden = false;
    if (animOk) foldAnimate(el, FOLD_ZERO, foldBox(el));
  } else {
    if (!animOk || el.offsetParent === null) { if (el._fold) { el._fold.onfinish = null; el._fold.cancel(); el._fold = null; } el.style.overflow = ''; el._closing = false; el.hidden = true; return; }
    el._closing = true;
    foldAnimate(el, foldBox(el), FOLD_ZERO, () => { el._closing = false; el.hidden = true; });
  }
}
// <details>: animate the height between closed (summary only) and open
document.addEventListener('click', (e) => {
  const sum = e.target.closest('summary');
  if (!sum || e.defaultPrevented || settings.anim <= 0) return;
  const d = sum.parentElement;
  if (!d || d.tagName !== 'DETAILS' || d.offsetParent === null) return;
  e.preventDefault();
  const start = d.offsetHeight;
  const opening = !d.open || d._foldClosing;
  d._foldClosing = false;
  if (d._fold) { d._fold.onfinish = null; d._fold.cancel(); d._fold = null; }
  d.open = opening; const end = d.offsetHeight; // measure the end size
  d.open = true;
  if (opening) {
    foldAnimate(d, { height: start + 'px' }, { height: end + 'px' });
  } else {
    d._foldClosing = true;
    foldAnimate(d, { height: start + 'px' }, { height: end + 'px' }, () => { d._foldClosing = false; d.open = false; });
  }
});

/* =========================================================
 * Theme, menu, fullscreen, modals, toast
 * ======================================================= */
const root = document.documentElement;
function setTheme(t) {
  root.setAttribute('data-theme', t);
  try { localStorage.setItem('cheese-theme', t); } catch (e) { /* ignore */ }
  $('themeToggle').textContent = t === 'dark' ? 'Light mode' : 'Dark mode';
  document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#131313' : '#f4f4f2';
  Ruler.redrawAll();
}

const menu = $('menu');
$('menuBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
});
document.addEventListener('click', (e) => {
  if (!e.target.closest('.menu-wrap')) menu.style.display = 'none';
});
$('themeToggle').addEventListener('click', () => {
  menu.style.display = 'none';
  setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
});
$('openSettings').addEventListener('click', () => { menu.style.display = 'none'; openSettings(); });
$('openAbout').addEventListener('click', () => { menu.style.display = 'none'; openModal('aboutModal'); });

$('fullscreenBtn').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else if (root.requestFullscreen) root.requestFullscreen().catch(() => {});
});
document.addEventListener('fullscreenchange', () => {
  $('fullscreenBtn').classList.toggle('active', !!document.fullscreenElement);
});

function openModal(id) { $(id).hidden = false; }
function closeModal(id) { $(id).hidden = true; }
document.querySelectorAll('.modal-bg').forEach((bg) => {
  bg.addEventListener('click', (e) => {
    if (e.target === bg || e.target.closest('[data-close]')) {
      bg.hidden = true;
      if (bg.id === 'settingsModal') applySettingsForm();
    }
  });
});

let toastTimer = null;
function toast(msg, ms = 2600) {
  const t = $('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

function segment(el, attr, onChange) {
  el.addEventListener('click', (e) => {
    const b = e.target.closest('.seg-btn');
    if (!b) return;
    el.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x === b));
    onChange(b.dataset[attr]);
  });
}
function setSegment(el, attr, value) {
  el.querySelectorAll('.seg-btn').forEach((x) => x.classList.toggle('active', x.dataset[attr] === value));
}

/* =========================================================
 * EXIF: read camera info, extract + patch the APP1 segment
 * ======================================================= */
const Exif = {
  async segment(file) {
    if (!/jpe?g$/i.test(file.type) && !/\.jpe?g$/i.test(file.name || '')) return null;
    try {
      const head = new DataView(await file.slice(0, 262144).arrayBuffer());
      if (head.byteLength < 4 || head.getUint16(0) !== 0xFFD8) return null;
      let off = 2;
      while (off < head.byteLength - 4) {
        const marker = head.getUint16(off);
        if ((marker & 0xFF00) !== 0xFF00 || marker === 0xFFDA) break;
        const len = head.getUint16(off + 2);
        if (marker === 0xFFE1 && head.getUint32(off + 4) === 0x45786966) { // "Exif"
          return new Uint8Array(await file.slice(off, off + 2 + len).arrayBuffer());
        }
        off += 2 + len;
      }
    } catch (e) { /* ignore */ }
    return null;
  },

  // Returns { tiff, little, ifds: { ifd0, exif, gps } } where each ifd maps tag -> entry offset
  struct(seg) {
    const v = new DataView(seg.buffer, seg.byteOffset, seg.byteLength);
    const tiff = 10;
    const little = v.getUint16(tiff) === 0x4949;
    const u16 = (o) => v.getUint16(o, little);
    const u32 = (o) => v.getUint32(o, little);
    if (u16(tiff + 2) !== 42) return null;
    const readIfd = (start) => {
      const map = {};
      if (start <= 0 || start + 2 > v.byteLength) return { map, end: -1 };
      const n = u16(start);
      for (let i = 0; i < n; i++) {
        const e = start + 2 + i * 12;
        if (e + 12 > v.byteLength) break;
        map[u16(e)] = e;
      }
      return { map, end: start + 2 + n * 12 };
    };
    const ifd0 = readIfd(tiff + u32(tiff + 4));
    const exif = ifd0.map[0x8769] ? readIfd(tiff + u32(ifd0.map[0x8769] + 8)) : { map: {} };
    const gps = ifd0.map[0x8825] ? readIfd(tiff + u32(ifd0.map[0x8825] + 8)) : { map: {} };
    return { v, tiff, little, u16, u32, ifd0, exif, gps };
  },

  value(s, e) {
    if (e == null) return null;
    const { v, tiff, little, u16, u32 } = s;
    const type = u16(e + 2), count = u32(e + 4);
    const size = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8, 11: 4, 12: 8 }[type] || 1;
    let p = size * count <= 4 ? e + 8 : tiff + u32(e + 8);
    if (p + size * count > v.byteLength) return null;
    const one = (q) => {
      switch (type) {
        case 3: return v.getUint16(q, little);
        case 4: return v.getUint32(q, little);
        case 9: return v.getInt32(q, little);
        case 5: { const d = v.getUint32(q + 4, little); return d ? v.getUint32(q, little) / d : 0; }
        case 10: { const d = v.getInt32(q + 4, little); return d ? v.getInt32(q, little) / d : 0; }
        case 11: return v.getFloat32(q, little);
        case 12: return v.getFloat64(q, little);
        default: return v.getUint8(q);
      }
    };
    if (type === 2) {
      let str = '';
      for (let i = 0; i < count; i++) { const c = v.getUint8(p + i); if (!c) break; str += String.fromCharCode(c); }
      return str.trim();
    }
    if (count === 1) return one(p);
    const out = [];
    for (let i = 0; i < Math.min(count, 16); i++) out.push(one(p + i * size));
    return out;
  },

  info(seg) {
    const s = seg && this.struct(seg);
    if (!s) return null;
    const g0 = (t) => this.value(s, s.ifd0.map[t]);
    const ge = (t) => this.value(s, s.exif.map[t]);
    const gg = (t) => this.value(s, s.gps.map[t]);
    const info = {
      make: g0(0x010F), model: g0(0x0110), software: g0(0x0131),
      description: g0(0x010E), artist: g0(0x013B), copyright: g0(0x8298),
      date: ge(0x9003) || g0(0x0132),
      exposure: ge(0x829A), fnumber: ge(0x829D), iso: ge(0x8827),
      bias: ge(0x9204), flash: ge(0x9209), focal: ge(0x920A),
      wb: ge(0xA403), focal35: ge(0xA405), lens: ge(0xA434)
    };
    if (Array.isArray(info.iso)) info.iso = info.iso[0];
    const lat = gg(2), lon = gg(4);
    if (Array.isArray(lat) && Array.isArray(lon)) {
      const dms = (a) => a[0] + (a[1] || 0) / 60 + (a[2] || 0) / 3600;
      let la = dms(lat), lo = dms(lon);
      if (gg(1) === 'S') la = -la;
      if (gg(3) === 'W') lo = -lo;
      if (la || lo) info.gps = { lat: la, lon: lo };
    }
    const alt = gg(6);
    if (typeof alt === 'number') info.alt = gg(5) === 1 ? -alt : alt;
    for (const k in info) if (info[k] == null || info[k] === '') delete info[k];
    return info;
  },

  parseDate(str) {
    const m = str && str.match(/(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) : null;
  },

  // Copy of the segment with orientation = 1 (pixels are already upright),
  // the embedded thumbnail dropped (it would show the unedited photo) and
  // the pixel dimensions updated to the exported size.
  patch(seg, w, h) {
    const out = new Uint8Array(seg);
    const s = this.struct(out);
    if (!s) return out;
    const { v, little, u16 } = s;
    const setNum = (e, val) => {
      if (e == null) return;
      const type = u16(e + 2);
      if (type === 3 && val <= 65535) v.setUint16(e + 8, val, little);
      else if (type === 4) v.setUint32(e + 8, val, little);
    };
    setNum(s.ifd0.map[0x0112], 1);
    if (s.ifd0.end > 0 && s.ifd0.end + 4 <= v.byteLength) v.setUint32(s.ifd0.end, 0, little);
    setNum(s.exif.map[0xA002], w);
    setNum(s.exif.map[0xA003], h);
    return out;
  },

  // Build a fresh APP1 segment: all standard tags of the original (MakerNote and
  // thumbnail dropped, as their internal offsets would break), with overrides.
  // ov: { key: value } — value null removes the tag.
  build(seg, ov, w, h) {
    let little = true;
    const ifds = { ifd0: new Map(), exif: new Map(), gps: new Map() };
    const SKIP = { ifd0: [0x8769, 0x8825, 0x0201, 0x0202, 0x0112], exif: [0x927C, 0xA005, 0xA002, 0xA003], gps: [] };
    const s = seg && this.struct(seg);
    if (s) {
      little = s.little;
      for (const name of ['ifd0', 'exif', 'gps']) {
        for (const [tag, e] of Object.entries(s[name].map)) {
          const t = +tag;
          if (SKIP[name].includes(t)) continue;
          const type = s.u16(e + 2), count = s.u32(e + 4);
          const size = ({ 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8 }[type] || 1) * count;
          const p = size <= 4 ? e + 8 : s.tiff + s.u32(e + 8);
          if (p + size > s.v.byteLength || size > 60000) continue;
          ifds[name].set(t, { type, count, bytes: new Uint8Array(seg.buffer, seg.byteOffset + p, size).slice() });
        }
      }
    }
    const enc = (type, vals) => {
      if (type === 2) { const b = new TextEncoder().encode(String(vals) + '\0'); return { type, count: b.length, bytes: b }; }
      const arr = Array.isArray(vals) ? vals : [vals];
      const sz = { 1: 1, 3: 2, 4: 4, 5: 8, 10: 8 }[type];
      const b = new Uint8Array(sz * arr.length), dv = new DataView(b.buffer);
      arr.forEach((v, i) => {
        const o = i * sz;
        if (type === 1) dv.setUint8(o, v);
        else if (type === 3) dv.setUint16(o, v, little);
        else if (type === 4) dv.setUint32(o, v, little);
        else { const [n, d] = v; if (type === 5) { dv.setUint32(o, n, little); dv.setUint32(o + 4, d, little); } else { dv.setInt32(o, n, little); dv.setInt32(o + 4, d, little); } }
      });
      return { type, count: arr.length, bytes: b };
    };
    const rat = (x, den = 10000) => {
      const g = (a, b) => (b ? g(b, a % b) : a);
      let n = Math.round(Math.abs(x) * den), d = den;
      const k = g(n, d) || 1; n /= k; d /= k;
      return [x < 0 ? -n : n, d];
    };
    const put = (ifd, tag, entry) => { if (entry) ifds[ifd].set(tag, entry); else ifds[ifd].delete(tag); };
    const has = (k) => Object.prototype.hasOwnProperty.call(ov, k);
    const txt = { make: ['ifd0', 0x010F], model: ['ifd0', 0x0110], software: ['ifd0', 0x0131], description: ['ifd0', 0x010E], artist: ['ifd0', 0x013B], copyright: ['ifd0', 0x8298], lens: ['exif', 0xA434] };
    for (const k in txt) if (has(k)) put(txt[k][0], txt[k][1], ov[k] == null ? null : enc(2, ov[k]));
    if (has('date')) for (const [i, t] of [['exif', 0x9003], ['exif', 0x9004], ['ifd0', 0x0132]]) put(i, t, ov.date == null ? null : enc(2, ov.date));
    if (has('fnumber')) put('exif', 0x829D, ov.fnumber == null ? null : enc(5, [rat(ov.fnumber, 100)]));
    if (has('exposure')) put('exif', 0x829A, ov.exposure == null ? null : enc(5, [ov.exposure < 1 ? [1, Math.round(1 / ov.exposure)] : rat(ov.exposure, 10)]));
    if (has('iso')) put('exif', 0x8827, ov.iso == null ? null : enc(3, Math.min(65535, Math.round(ov.iso))));
    if (has('focal')) put('exif', 0x920A, ov.focal == null ? null : enc(5, [rat(ov.focal, 100)]));
    if (has('focal35')) put('exif', 0xA405, ov.focal35 == null ? null : enc(3, Math.round(ov.focal35)));
    if (has('bias')) put('exif', 0x9204, ov.bias == null ? null : enc(10, [rat(ov.bias, 100)]));
    if (has('flash')) put('exif', 0x9209, ov.flash == null ? null : enc(3, ov.flash));
    if (has('wb')) put('exif', 0xA403, ov.wb == null ? null : enc(3, ov.wb));
    if (has('gps')) {
      [1, 2, 3, 4].forEach((t) => ifds.gps.delete(t));
      if (ov.gps) {
        const dms = (x) => { x = Math.abs(x); const d = Math.floor(x), mf = (x - d) * 60, m = Math.floor(mf); return [[d, 1], [m, 1], rat((mf - m) * 60, 1000)]; };
        put('gps', 0, enc(1, [2, 3, 0, 0]));
        put('gps', 1, enc(2, ov.gps.lat < 0 ? 'S' : 'N')); put('gps', 2, enc(5, dms(ov.gps.lat)));
        put('gps', 3, enc(2, ov.gps.lon < 0 ? 'W' : 'E')); put('gps', 4, enc(5, dms(ov.gps.lon)));
      }
    }
    if (has('alt')) {
      if (ov.alt == null) { ifds.gps.delete(5); ifds.gps.delete(6); }
      else { put('gps', 5, enc(1, [ov.alt < 0 ? 1 : 0])); put('gps', 6, enc(5, [rat(ov.alt, 100)])); }
    }
    if ([...ifds.gps.keys()].every((t) => t === 0)) ifds.gps.clear();
    put('ifd0', 0x0112, enc(3, 1));
    if (w && h) { put('exif', 0xA002, enc(4, w)); put('exif', 0xA003, enc(4, h)); }
    // layout
    const ptr = () => ({ type: 4, count: 1, bytes: new Uint8Array(4) });
    if (ifds.exif.size) ifds.ifd0.set(0x8769, ptr()); else ifds.ifd0.delete(0x8769);
    if (ifds.gps.size) ifds.ifd0.set(0x8825, ptr()); else ifds.ifd0.delete(0x8825);
    const even = (n) => n + (n & 1);
    const blockSize = (m) => 2 + m.size * 12 + 4 + [...m.values()].reduce((a, e) => a + (e.bytes.length > 4 ? even(e.bytes.length) : 0), 0);
    const order = ['ifd0', 'exif', 'gps'].filter((n) => n === 'ifd0' || ifds[n].size);
    const offs = {};
    let off = 8;
    for (const n of order) { offs[n] = off; off += blockSize(ifds[n]); }
    const setPtr = (tag, val) => { const e = ifds.ifd0.get(tag); if (e) new DataView(e.bytes.buffer).setUint32(0, val, little); };
    setPtr(0x8769, offs.exif); setPtr(0x8825, offs.gps);
    const total = off;
    if (total + 8 > 65535) return null;
    const out = new Uint8Array(4 + 6 + total);
    const dv = new DataView(out.buffer);
    dv.setUint16(0, 0xFFE1); dv.setUint16(2, total + 8);
    out.set([0x45, 0x78, 0x69, 0x66, 0, 0], 4);
    const T = 10;
    out.set(little ? [0x49, 0x49] : [0x4D, 0x4D], T);
    dv.setUint16(T + 2, 42, little); dv.setUint32(T + 4, 8, little);
    for (const n of order) {
      const m = ifds[n], start = offs[n];
      const tags = [...m.keys()].sort((a, b) => a - b);
      let data = start + 2 + tags.length * 12 + 4;
      dv.setUint16(T + start, tags.length, little);
      tags.forEach((tag, i) => {
        const e = m.get(tag), p = T + start + 2 + i * 12;
        dv.setUint16(p, tag, little); dv.setUint16(p + 2, e.type, little); dv.setUint32(p + 4, e.count, little);
        if (e.bytes.length <= 4) out.set(e.bytes, p + 8);
        else { dv.setUint32(p + 8, data, little); out.set(e.bytes, T + data); data += even(e.bytes.length); }
      });
      dv.setUint32(T + start + 2 + tags.length * 12, 0, little);
    }
    return out;
  },

  async insert(blob, seg) {
    const buf = new Uint8Array(await blob.arrayBuffer());
    if (buf[0] !== 0xFF || buf[1] !== 0xD8) return blob;
    const out = new Uint8Array(buf.length + seg.length);
    out.set(buf.subarray(0, 2), 0);
    out.set(seg, 2);
    out.set(buf.subarray(2), 2 + seg.length);
    return new Blob([out], { type: 'image/jpeg' });
  }
};

/* =========================================================
 * ZIP writer (store only — photos are already compressed)
 * ======================================================= */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(data) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
const set64 = (dv, o, v) => { dv.setUint32(o, v % 0x100000000, true); dv.setUint32(o + 4, Math.floor(v / 0x100000000), true); };
// f.data: a Blob (kept as it is, the bytes are read only for the checksum) or a Uint8Array.
// Past 4 GB / 65535 files it writes ZIP64 records.
async function makeZip(files) {
  const enc = new TextEncoder();
  const parts = [], central = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name);
    const d = f.date || new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const data = f.data instanceof Blob ? f.data : new Blob([f.data]);
    const size = data.size;
    const crc = crc32(new Uint8Array(await data.arrayBuffer()));
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true); lh.setUint16(10, time, true); lh.setUint16(12, date, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, size, true); lh.setUint32(22, size, true);
    lh.setUint16(26, name.length, true); lh.setUint16(28, 0, true);
    parts.push(lh.buffer, name, data);
    const far = offset >= 0xFFFFFFFF; // offset goes into a ZIP64 extra field
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, far ? 45 : 20, true); ch.setUint16(6, far ? 45 : 20, true);
    ch.setUint16(8, 0x0800, true); ch.setUint16(10, 0, true); ch.setUint16(12, time, true);
    ch.setUint16(14, date, true); ch.setUint32(16, crc, true); ch.setUint32(20, size, true);
    ch.setUint32(24, size, true); ch.setUint16(28, name.length, true); ch.setUint16(30, far ? 12 : 0, true);
    ch.setUint32(42, far ? 0xFFFFFFFF : offset, true);
    central.push(ch.buffer, name);
    if (far) { const x = new DataView(new ArrayBuffer(12)); x.setUint16(0, 1, true); x.setUint16(2, 8, true); set64(x, 4, offset); central.push(x.buffer); }
    offset += 30 + name.length + size;
  }
  const cdSize = central.reduce((a, p) => a + (p.byteLength || p.length), 0);
  const n = files.length, tail = [];
  if (offset >= 0xFFFFFFFF || n >= 0xFFFF) {
    const z = new DataView(new ArrayBuffer(56));
    z.setUint32(0, 0x06064b50, true); set64(z, 4, 44); z.setUint16(12, 45, true); z.setUint16(14, 45, true);
    set64(z, 24, n); set64(z, 32, n); set64(z, 40, cdSize); set64(z, 48, offset);
    const loc = new DataView(new ArrayBuffer(20));
    loc.setUint32(0, 0x07064b50, true); set64(loc, 8, offset + cdSize); loc.setUint32(16, 1, true);
    tail.push(z.buffer, loc.buffer);
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, Math.min(n, 0xFFFF), true); end.setUint16(10, Math.min(n, 0xFFFF), true);
  end.setUint32(12, cdSize, true); end.setUint32(16, Math.min(offset, 0xFFFFFFFF), true);
  return new Blob([...parts, ...central, ...tail, end.buffer], { type: 'application/zip' });
}

/* ZIP reader — stored + deflate (via the browser's DecompressionStream) */
const MIME_BY_EXT = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', bmp: 'image/bmp', heic: 'image/heic', heif: 'image/heif', tif: 'image/tiff', tiff: 'image/tiff' };
const isZip = (f) => /zip/i.test(f.type || '') || /\.zip$/i.test(f.name || '');
// Inflate in plain JS, for Deflate64 (method 9: what Windows Explorer writes into big ZIPs, browsers cannot read it)
// and as a fallback for normal deflate. Deflate64: 64 KB window, distance codes 30/31, length code 285 = 3 + 16 bits.
const INF_LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const INF_LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const INF_DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577, 32769, 49153];
const INF_DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14];
const INF_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
function inflate(src, outSize, d64) {
  let out = new Uint8Array(Math.max(outSize, 1024)), op = 0, ip = 0, buf = 0, cnt = 0;
  const need = (n) => { while (cnt < n) { buf |= (src[ip++] | 0) << cnt; cnt += 8; } };
  const bits = (n) => { need(n); const v = buf & ((1 << n) - 1); buf >>>= n; cnt -= n; return v; };
  const grow = (n) => { if (op + n > out.length) { const o = new Uint8Array(Math.max(out.length * 2, op + n)); o.set(out); out = o; } };
  // lookup table indexed by the next (bit-reversed) maxLen bits: entry = symbol << 4 | code length
  const table = (lens, count) => {
    let max = 0; for (let i = 0; i < count; i++) if (lens[i] > max) max = lens[i];
    const t = new Uint32Array(1 << max), bl = new Uint16Array(16), next = new Uint16Array(16);
    for (let i = 0; i < count; i++) bl[lens[i]]++;
    bl[0] = 0;
    for (let b = 1, code = 0; b < 16; b++) { code = (code + bl[b - 1]) << 1; next[b] = code; }
    for (let s = 0; s < count; s++) {
      const L = lens[s]; if (!L) continue;
      let c = next[L]++, r = 0;
      for (let k = 0; k < L; k++) { r = (r << 1) | (c & 1); c >>= 1; }
      for (let j = r; j < t.length; j += 1 << L) t[j] = (s << 4) | L;
    }
    return { t, max };
  };
  const sym = (h) => { need(h.max); const e = h.t[buf & ((1 << h.max) - 1)]; buf >>>= e & 15; cnt -= e & 15; return e >> 4; };
  let fixed = null;
  for (let last = 0; !last;) {
    last = bits(1);
    const type = bits(2);
    if (type === 0) {
      buf >>>= cnt & 7; cnt -= cnt & 7;
      const len = bits(16); bits(16);
      ip -= cnt >> 3; buf = 0; cnt = 0;
      grow(len); out.set(src.subarray(ip, ip + len), op); op += len; ip += len;
      continue;
    }
    let lit, dist;
    if (type === 1) {
      if (!fixed) {
        const l = new Uint8Array(288); l.fill(8, 0, 144); l.fill(9, 144, 256); l.fill(7, 256, 280); l.fill(8, 280, 288);
        fixed = [table(l, 288), table(new Uint8Array(32).fill(5), 32)];
      }
      [lit, dist] = fixed;
    } else if (type === 2) {
      const hlit = bits(5) + 257, hdist = bits(5) + 1, hclen = bits(4) + 4;
      const cl = new Uint8Array(19);
      for (let i = 0; i < hclen; i++) cl[INF_ORDER[i]] = bits(3);
      const ch = table(cl, 19), lens = new Uint8Array(hlit + hdist);
      for (let i = 0; i < hlit + hdist;) {
        const s = sym(ch);
        if (s < 16) lens[i++] = s;
        else if (s === 16) { const p = lens[i - 1], r = 3 + bits(2); for (let k = 0; k < r; k++) lens[i++] = p; }
        else if (s === 17) i += 3 + bits(3);
        else i += 11 + bits(7);
      }
      lit = table(lens.subarray(0, hlit), hlit); dist = table(lens.subarray(hlit), hdist);
    } else throw new Error('Damaged compressed data');
    for (;;) {
      let s = sym(lit);
      if (s < 256) { if (op >= out.length) grow(1); out[op++] = s; continue; }
      if (s === 256) break;
      s -= 257;
      const len = d64 && s === 28 ? 3 + bits(16) : INF_LBASE[s] + bits(INF_LEXT[s]);
      const ds = sym(dist), d = INF_DBASE[ds] + bits(INF_DEXT[ds]);
      if (d > op) throw new Error('Damaged compressed data');
      grow(len);
      for (let k = 0; k < len; k++, op++) out[op] = out[op - d];
    }
  }
  return op === out.length ? out : out.subarray(0, op);
}
// Reads only the directory at the end and each photo's own bytes (file.slice), never the whole ZIP at once:
// ZIPs of several GB work, and stored photos are not even copied. ZIP64 (over 4 GB / 65535 files) included.
async function unzipImages(file, onProgress) {
  const bytes = async (from, len) => new DataView(await file.slice(from, from + len).arrayBuffer());
  const u64 = (dv, o) => dv.getUint32(o, true) + dv.getUint32(o + 4, true) * 0x100000000;
  const size = file.size;
  const tailLen = Math.min(size, 65557 + 20);
  const tail = await bytes(size - tailLen, tailLen);
  let eocd = -1;
  for (let i = tailLen - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Not a valid ZIP file');
  let n = tail.getUint16(eocd + 10, true);
  let cdSize = tail.getUint32(eocd + 12, true), cdOff = tail.getUint32(eocd + 16, true);
  if (eocd >= 20 && tail.getUint32(eocd - 20, true) === 0x07064b50) { // ZIP64 locator → ZIP64 end record
    const z = await bytes(u64(tail, eocd - 20 + 8), 56);
    if (z.getUint32(0, true) === 0x06064b50) { n = u64(z, 32); cdSize = u64(z, 40); cdOff = u64(z, 48); }
  }
  const cd = new Uint8Array(await file.slice(cdOff, cdOff + cdSize).arrayBuffer());
  const v = new DataView(cd.buffer);
  let p = 0;
  const out = [], xmps = [];
  let skipped = 0;
  const dec = new TextDecoder();
  for (let k = 0; k < n && p + 46 <= cd.length && v.getUint32(p, true) === 0x02014b50; k++) {
    if (onProgress && k % 5 === 0) { onProgress(k, n); await new Promise((r) => setTimeout(r, 0)); }
    if (loader.cancel) break;
    const flags = v.getUint16(p + 8, true), method = v.getUint16(p + 10, true);
    const time = v.getUint16(p + 12, true), date = v.getUint16(p + 14, true);
    let csize = v.getUint32(p + 20, true), usize = v.getUint32(p + 24, true);
    const nlen = v.getUint16(p + 28, true), elen = v.getUint16(p + 30, true), clen = v.getUint16(p + 32, true);
    let lho = v.getUint32(p + 42, true);
    const path = dec.decode(cd.subarray(p + 46, p + 46 + nlen));
    // ZIP64 extra field: the real sizes / offset for the fields set to 0xFFFFFFFF, in this order
    for (let e = p + 46 + nlen, end = e + elen; e + 4 <= end;) {
      const id = v.getUint16(e, true), len = v.getUint16(e + 2, true);
      if (id === 0x0001) {
        let q = e + 4;
        if (usize === 0xFFFFFFFF) { usize = u64(v, q); q += 8; }
        if (csize === 0xFFFFFFFF) { csize = u64(v, q); q += 8; }
        if (lho === 0xFFFFFFFF) { lho = u64(v, q); }
      }
      e += 4 + len;
    }
    p += 46 + nlen + elen + clen;
    const base = path.split('/').pop();
    if (!base || path.includes('__MACOSX') || base.startsWith('.')) continue;
    const ext = ((base.match(/\.([^.]+)$/) || [])[1] || '').toLowerCase();
    const isX = ext === 'xmp';
    if (!isX && !MIME_BY_EXT[ext]) continue;
    if ((flags & 1) || (method !== 0 && method !== 8 && method !== 9)) { skipped++; continue; }
    const lh = await bytes(lho, 30);
    if (lh.getUint32(0, true) !== 0x04034b50) { skipped++; continue; }
    const start = lho + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
    let data = file.slice(start, start + csize); // a Blob: no copy for stored photos
    try {
      if (method === 8 && typeof DecompressionStream !== 'undefined') {
        data = await new Response(data.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
      } else if (method !== 0) {
        data = new Blob([inflate(new Uint8Array(await data.arrayBuffer()), usize, method === 9)]);
      }
    } catch (e) { console.warn('ZIP entry could not be unpacked', path, e); skipped++; continue; }
    if (isX) { xmps.push({ path, text: await data.text() }); continue; }
    const lm = new Date(((date >> 9) & 127) + 1980, ((date >> 5) & 15) - 1, date & 31, (time >> 11) & 31, (time >> 5) & 63, (time & 31) * 2).getTime();
    const photo = new File([data], base, { type: MIME_BY_EXT[ext], lastModified: lm });
    photo._path = path;
    out.push(photo);
  }
  return { files: out, skipped, xmps };
}

/* =========================================================
 * IndexedDB — last sessions (original files + edits)
 * ======================================================= */
const DB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('say-cheese', 1);
      r.onupgradeneeded = () => {
        r.result.createObjectStore('sessions', { keyPath: 'id' });
        r.result.createObjectStore('files', { keyPath: 'uid' });
      };
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async tx(store, mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
    });
  },
  put(store, val) { return this.tx(store, 'readwrite', (s) => s.put(val)); },
  get(store, key) { return this.tx(store, 'readonly', (s) => s.get(key)); },
  del(store, key) { return this.tx(store, 'readwrite', (s) => s.delete(key)); },
  all(store) { return this.tx(store, 'readonly', (s) => s.getAll()); }
};

/* =========================================================
 * Adjustments & filters
 * ======================================================= */
const TOOLS = [
  { k: 'exposure', n: 'Exposure', min: -100, max: 100 },
  { k: 'contrast', n: 'Contrast', min: -100, max: 100 },
  { k: 'highlights', n: 'Highlights', min: -100, max: 100 },
  { k: 'shadows', n: 'Shadows', min: -100, max: 100 },
  { k: 'saturation', n: 'Saturation', min: -100, max: 100 },
  { k: 'vibrance', n: 'Vibrance', min: -100, max: 100 },
  { k: 'temperature', n: 'Temperature', min: -100, max: 100 },
  { k: 'tint', n: 'Tint', min: -100, max: 100 },
  { k: 'fade', n: 'Fade', min: 0, max: 100 },
  { k: 'sharpness', n: 'Sharpness', min: 0, max: 100 },
  { k: 'vignette', n: 'Vignette', min: -100, max: 100 }
];
const RANGE = Object.fromEntries(TOOLS.map((t) => [t.k, [t.min, t.max]]));

// Filter recipes: values add on top of the user's adjustments, scaled by strength.
// mono/sepia 0–100; split toning = [hue°, amount 0–100] for shadows / highlights.
const FILTERS = [
  { id: 'none', name: 'Original', p: {} },
  { id: 'vivid', name: 'Vivid', p: { vibrance: 35, saturation: 10, contrast: 15 } },
  { id: 'punch', name: 'Punch', p: { contrast: 30, highlights: -20, shadows: 20, saturation: 15, sharpness: 15 } },
  { id: 'warm', name: 'Warm', p: { temperature: 25, vibrance: 10 } },
  { id: 'golden', name: 'Golden', p: { temperature: 30, tint: 8, highlights: -10, vignette: 15, splitHi: [45, 25] } },
  { id: 'cool', name: 'Cool', p: { temperature: -25, tint: 5, contrast: 5 } },
  { id: 'matte', name: 'Matte', p: { fade: 30, contrast: -15, saturation: -10 } },
  { id: 'vintage', name: 'Vintage', p: { temperature: 15, fade: 25, saturation: -20, splitSh: [190, 30], splitHi: [40, 25] } },
  { id: 'cinema', name: 'Cinema', p: { contrast: 20, saturation: -10, splitSh: [195, 45], splitHi: [32, 35], vignette: 20 } },
  { id: 'mono', name: 'Mono', p: { mono: 100, contrast: 15 } },
  { id: 'noir', name: 'Noir', p: { mono: 100, contrast: 40, shadows: -20, vignette: 25 } },
  { id: 'sepia', name: 'Sepia', p: { sepia: 85, fade: 10, contrast: -5 } }
];

/* =========================================================
 * Effects (0.12.0): Blur, Mosaic (whole photo or painted areas), Negative, Grain
 * Applied after the colour work. Sizes are relative to the whole picture, so preview, zoom and export look alike.
 * ======================================================= */
const FX_DEFAULT = () => ({ blur: 0, mosaic: 0, grain: 0, neg: false, bBlur: 50, bMosaic: 50, strokes: [] });
const fxOf = (ed) => Object.assign(FX_DEFAULT(), ed.fx || {});
function fxActive(ed) {
  const f = ed.fx;
  return !!f && (f.blur > 0 || f.mosaic > 0 || f.grain > 0 || f.neg || (f.strokes || []).length > 0);
}
// box blur of one channel set (in place); 3 passes ≈ Gaussian
function boxBlurRGBA(d, w, h, r, chans) {
  r = Math.round(r);
  if (r < 1) return;
  const tmp = new Uint8ClampedArray(Math.max(w, h) * 4);
  const pass = (len, count, stride, step) => {
    for (let line = 0; line < count; line++) {
      const base = line * stride;
      for (const c of chans) {
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += d[base + clamp(i, 0, len - 1) * step + c];
        for (let i = 0; i < len; i++) {
          tmp[i * 4 + c] = sum / (2 * r + 1);
          sum += d[base + Math.min(len - 1, i + r + 1) * step + c] - d[base + Math.max(0, i - r) * step + c];
        }
        for (let i = 0; i < len; i++) d[base + i * step + c] = tmp[i * 4 + c];
      }
    }
  };
  for (let k = 0; k < 3; k++) { pass(w, h, w * 4, 4); pass(h, w, 4, w * 4); }
}
function blurCopy(d, w, h, r) {
  const out = new Uint8ClampedArray(d);
  boxBlurRGBA(out, w, h, r / 1.7, [0, 1, 2]); // 3 box passes of r/1.7 ≈ a Gaussian of about r
  return out;
}
// mosaic: cells aligned to the whole picture (frame), so zoomed views match
function mosaicCopy(d, w, h, cell, fr) {
  const out = new Uint8ClampedArray(d);
  const cx0 = Math.floor(fr.ox / cell), cy0 = Math.floor(fr.oy / cell);
  const cx1 = Math.floor((fr.ox + w - 1) / cell), cy1 = Math.floor((fr.oy + h - 1) / cell);
  for (let cy = cy0; cy <= cy1; cy++) {
    const y0 = Math.max(0, Math.round(cy * cell - fr.oy)), y1 = Math.min(h, Math.round((cy + 1) * cell - fr.oy));
    for (let cx = cx0; cx <= cx1; cx++) {
      const x0 = Math.max(0, Math.round(cx * cell - fr.ox)), x1 = Math.min(w, Math.round((cx + 1) * cell - fr.ox));
      if (x1 <= x0 || y1 <= y0) continue;
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = y0; y < y1; y++) for (let x = x0, i = (y * w + x0) * 4; x < x1; x++, i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
      r /= n; g /= n; b /= n;
      for (let y = y0; y < y1; y++) for (let x = x0, i = (y * w + x0) * 4; x < x1; x++, i += 4) { out[i] = r; out[i + 1] = g; out[i + 2] = b; }
    }
  }
  return out;
}
function blendMasked(d, eff, mask) {
  for (let k = 0, i = 0; k < mask.length; k++, i += 4) {
    const m = mask[k];
    if (!m) continue;
    if (m === 255) { d[i] = eff[i]; d[i + 1] = eff[i + 1]; d[i + 2] = eff[i + 2]; continue; }
    const a = m / 255, b = 1 - a;
    d[i] = d[i] * b + eff[i] * a; d[i + 1] = d[i + 1] * b + eff[i + 1] * a; d[i + 2] = d[i + 2] * b + eff[i + 2] * a;
  }
}
// One channel blur for the brush masks
function boxBlur1(m, w, h, r) {
  r = Math.round(r);
  if (r < 1) return;
  const tmp = new Float32Array(Math.max(w, h));
  for (let k = 0; k < 3; k++) {
    for (let y = 0; y < h; y++) {
      const o = y * w; let s = 0;
      for (let i = -r; i <= r; i++) s += m[o + clamp(i, 0, w - 1)];
      for (let x = 0; x < w; x++) { tmp[x] = s / (2 * r + 1); s += m[o + Math.min(w - 1, x + r + 1)] - m[o + Math.max(0, x - r)]; }
      for (let x = 0; x < w; x++) m[o + x] = tmp[x];
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -r; i <= r; i++) s += m[clamp(i, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) { tmp[y] = s / (2 * r + 1); s += m[Math.min(h - 1, y + r + 1) * w + x] - m[Math.max(0, y - r) * w + x]; }
      for (let y = 0; y < h; y++) m[y * w + x] = tmp[y];
    }
  }
}
// Brush mask of type t ('b' blur / 'm' mosaic), drawn on the photo itself, then turned/cropped like the photo.
// out: { w, h } for a whole picture (preview/export) or { region, ow, oh } for a zoomed part.
const maskCache = new Map();
function fxMask(item, ed, t, out, full) {
  const strokes = (ed.fx && ed.fx.strokes || []).filter((s) => s.t === t);
  if (!strokes.length) return null;
  const key = item.uid + '|' + t + '|' + JSON.stringify(strokes) + JSON.stringify(ed.geo) + JSON.stringify(out) + (full ? 'F' : '');
  if (maskCache.has(key)) return maskCache.get(key);
  const pw = item.w || (item.preview && item.preview.width) || 1000, ph = item.h || (item.preview && item.preview.height) || 1000;
  const sc = Math.min(1, (out.ms || 2048) / Math.max(pw, ph));
  const mw = Math.max(1, Math.round(pw * sc)), mh = Math.max(1, Math.round(ph * sc)), L = Math.max(mw, mh);
  const c = document.createElement('canvas'); c.width = mw; c.height = mh;
  const ctx = c.getContext('2d');
  const m = new Float32Array(mw * mh);
  for (const s of strokes) {
    ctx.clearRect(0, 0, mw, mh);
    const r = Math.max(1, s.r * L);
    ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 2; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath();
    s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * mw, y * mh) : ctx.moveTo(x * mw, y * mh)));
    if (s.pts.length === 1) { ctx.arc(s.pts[0][0] * mw, s.pts[0][1] * mh, r, 0, Math.PI * 2); ctx.fill(); } else ctx.stroke();
    const a = ctx.getImageData(0, 0, mw, mh).data;
    const one = new Float32Array(mw * mh);
    for (let k = 0; k < one.length; k++) one[k] = a[k * 4 + 3];
    if (s.s > 0) boxBlur1(one, mw, mh, (s.s * r) / 2.2); // soft edge
    for (let k = 0; k < m.length; k++) if (one[k] > m[k]) m[k] = one[k];
  }
  const img = ctx.createImageData(mw, mh);
  for (let k = 0; k < m.length; k++) { img.data[k * 4] = img.data[k * 4 + 1] = img.data[k * 4 + 2] = 255; img.data[k * 4 + 3] = m[k]; }
  ctx.putImageData(img, 0, 0);
  let g;
  if (out.region) g = drawGeometry(c, mw, mh, ed.geo, { region: out.region, ow: out.ow, oh: out.oh });
  else {
    const g0 = drawGeometry(c, mw, mh, ed.geo, { full });
    g = document.createElement('canvas'); g.width = out.w; g.height = out.h;
    g.getContext('2d').drawImage(g0, 0, 0, out.w, out.h);
  }
  const gd = g.getContext('2d').getImageData(0, 0, g.width, g.height).data;
  const res = new Uint8Array(g.width * g.height);
  let any = false;
  for (let k = 0; k < res.length; k++) { res[k] = gd[k * 4 + 3]; if (res[k]) any = true; }
  const val = any ? res : null;
  if (maskCache.size > 12) maskCache.delete(maskCache.keys().next().value);
  maskCache.set(key, val);
  return val;
}
const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) & 0xffff) / 65535; };
// d: rendered RGBA of w×h; frame: { fw, fh, ox, oy } = size of the whole picture at this scale and where this part sits
// mout: how to build brush masks for this render (see fxMask)
function applyEffects(item, ed, d, w, h, frame, mout, full) {
  if (!fxActive(ed)) return;
  const f = fxOf(ed);
  const fr = frame || { fw: w, fh: h, ox: 0, oy: 0 };
  const S = Math.min(fr.fw, fr.fh);
  // painted areas
  if (mout) {
    const mb = f.bBlur > 0 && fxMask(item, ed, 'b', mout, full);
    if (mb) blendMasked(d, blurCopy(d, w, h, (f.bBlur / 100) * 0.03 * S), mb);
    const mm = f.bMosaic > 0 && fxMask(item, ed, 'm', mout, full);
    if (mm) blendMasked(d, mosaicCopy(d, w, h, Math.max(2, (f.bMosaic / 100) * 0.05 * S), fr), mm);
  }
  // whole photo
  if (f.blur > 0) d.set(blurCopy(d, w, h, (f.blur / 100) * 0.02 * S));
  if (f.mosaic > 0) d.set(mosaicCopy(d, w, h, Math.max(2, (f.mosaic / 100) * 0.05 * S), fr));
  if (f.neg) for (let i = 0; i < d.length; i += 4) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; }
  if (f.grain > 0) {
    const gs = Math.max(1, S / 1300), amp = (f.grain / 100) * 60;
    for (let y = 0, i = 0; y < h; y++) {
      const gy = Math.floor((y + fr.oy) / gs);
      for (let x = 0; x < w; x++, i += 4) {
        const n = (hash2(Math.floor((x + fr.ox) / gs), gy) - 0.5) * amp;
        const L = (d[i] * 0.2126 + d[i + 1] * 0.7152 + d[i + 2] * 0.0722) / 255;
        const v = n * (1 - 0.7 * (2 * L - 1) * (2 * L - 1)); // strongest in the mid-tones, like film
        d[i] += v; d[i + 1] += v; d[i + 2] += v;
      }
    }
  }
}

const defaultEdits = () => ({
  adj: Object.fromEntries(TOOLS.map((t) => [t.k, 0])),
  filter: { id: 'none', strength: 100, inAdj: true },
  geo: { rot: 0, flipH: false, flipV: false, angle: 0, crop: null, aspect: 'free' },
  meta: {},
  heal: [], // Magic Eraser strokes: { pts: [[x, y]…] normalised to the photo, r: radius / longer side }
  fx: FX_DEFAULT(), // effects; fx.strokes = painted Blur/Mosaic areas, stored like the Magic strokes plus t (type) and s (softness)
  auto: null // { id, strength, vals, offs } — what the auto profile added to adj
});

let ownFilters = [];
try { ownFilters = JSON.parse(localStorage.getItem('cheese-filters') || '[]'); } catch (e) { ownFilters = []; }
function saveOwnFilters() {
  try { localStorage.setItem('cheese-filters', JSON.stringify(ownFilters)); return true; }
  catch (e) { toast('Not enough browser storage to keep all filters — delete some imported LUTs.', 4500); return false; }
}
const findFilter = (id) => FILTERS.find((f) => f.id === id) || ownFilters.find((f) => f.id === id) || FILTERS[0];

// Merge user adjustments + filter recipe into one flat parameter set
function effectiveParams(edits) {
  const f = findFilter(edits.filter.id).p;
  const s = edits.filter.strength / 100;
  const p = {};
  const inAdj = !!edits.filter.inAdj; // since 0.6.0 the slider part of a filter is put into the sliders
  for (const t of TOOLS) p[t.k] = clamp(edits.adj[t.k] + (inAdj ? 0 : (f[t.k] || 0) * s), t.min, t.max);
  p.mono = clamp((f.mono || 0) * s, 0, 100);
  p.sepia = clamp((f.sepia || 0) * s, 0, 100);
  p.splitSh = f.splitSh ? [f.splitSh[0], f.splitSh[1] * s] : null;
  p.splitHi = f.splitHi ? [f.splitHi[0], f.splitHi[1] * s] : null;
  const ff = findFilter(edits.filter.id);
  if (ff.lut) { p.lut = decodeLut(ff); p.lutMix = (ff.lutMix != null ? ff.lutMix : 1) * s; }
  return p;
}
// LUTs of imported .cube filters are stored as base64 Uint16 (r,g,b per entry, red fastest)
const lutCacheMap = new Map();
function decodeLut(f) {
  if (lutCacheMap.has(f.id)) return lutCacheMap.get(f.id);
  const bin = atob(f.lut.b64), u16 = new Uint16Array(bin.length / 2);
  for (let i = 0; i < u16.length; i++) u16[i] = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
  const data = new Float32Array(u16.length);
  for (let i = 0; i < u16.length; i++) data[i] = u16[i] / 65535;
  const l = { size: f.lut.size, data, key: f.id };
  lutCacheMap.set(f.id, l);
  return l;
}
function encodeLut(size, floats) {
  let bin = '';
  for (let i = 0; i < floats.length; i++) { const v = Math.round(clamp(floats[i], 0, 1) * 65535); bin += String.fromCharCode(v & 255, v >> 8); }
  return { size, b64: btoa(bin) };
}
// Flatten the current look into a filter recipe (for "save as filter")
function lookAsRecipe(edits) {
  const p = effectiveParams(edits);
  const r = {};
  for (const t of TOOLS) if (Math.round(p[t.k])) r[t.k] = Math.round(p[t.k]);
  if (p.mono) r.mono = Math.round(p.mono);
  if (p.sepia) r.sepia = Math.round(p.sepia);
  if (p.splitSh && p.splitSh[1]) r.splitSh = [p.splitSh[0], Math.round(p.splitSh[1])];
  if (p.splitHi && p.splitHi[1]) r.splitHi = [p.splitHi[0], Math.round(p.splitHi[1])];
  return r;
}

/* =========================================================
 * XMP (Lightroom / Camera Raw "crs" settings + exact Say Cheese edits)
 * ======================================================= */
const XMP_NS = { crs: 'http://ns.adobe.com/camera-raw-settings/1.0/', cheese: 'https://cheese.michels.world/ns/1.0/', rdf: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#' };
const sgn = (v) => (v > 0 ? '+' : '') + v;
const xesc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Our values → Camera Raw settings (approximate — the sliders work differently)
function toCrs(p, geo) {
  const o = [];
  const add = (k, v) => o.push([k, v]);
  if (p.exposure) add('Exposure2012', sgn(+(p.exposure / 100 * 1.5).toFixed(2)));
  if (p.contrast) add('Contrast2012', sgn(Math.round(p.contrast)));
  if (p.highlights) add('Highlights2012', sgn(Math.round(p.highlights)));
  if (p.shadows) add('Shadows2012', sgn(Math.round(p.shadows)));
  if (p.saturation) add('Saturation', sgn(Math.round(p.saturation)));
  if (p.vibrance) add('Vibrance', sgn(Math.round(p.vibrance)));
  if (p.temperature) add('IncrementalTemperature', sgn(Math.round(p.temperature)));
  if (p.tint) add('IncrementalTint', sgn(Math.round(p.tint)));
  if (p.sharpness) add('Sharpness', Math.round(p.sharpness));
  if (p.vignette) add('PostCropVignetteAmount', sgn(-Math.round(p.vignette)));
  if (p.fade) {
    const fd = p.fade / 100;
    add('ToneCurveName2012', 'Custom');
    add('ToneCurvePV2012', ['0, ' + Math.round(fd * 0.15 * 255), '255, ' + Math.round((1 - fd * 0.07) * 255)]);
  }
  if (p.mono || p.sepia) add('ConvertToGrayscale', 'True');
  const sh = p.splitSh || (p.sepia ? [35, p.sepia * 0.3] : null), hi = p.splitHi || (p.sepia ? [40, p.sepia * 0.35] : null);
  if (sh && sh[1]) { add('SplitToningShadowHue', Math.round(sh[0])); add('SplitToningShadowSaturation', Math.round(sh[1])); }
  if (hi && hi[1]) { add('SplitToningHighlightHue', Math.round(hi[0])); add('SplitToningHighlightSaturation', Math.round(hi[1])); }
  if (geo && geo.rot === 0 && !geo.flipH && !geo.flipV && (geo.crop || geo.angle)) {
    const c = geo.crop || { x: 0, y: 0, w: 1, h: 1 };
    add('HasCrop', 'True');
    add('CropLeft', c.x.toFixed(6)); add('CropTop', c.y.toFixed(6));
    add('CropRight', (c.x + c.w).toFixed(6)); add('CropBottom', (c.y + c.h).toFixed(6));
    add('CropAngle', (+geo.angle).toFixed(2));
  }
  add('HasSettings', 'True');
  return o;
}
// Camera Raw settings → a recipe (filter-style values)
function fromCrs(c) {
  const num = (k) => (c[k] != null && c[k] !== '' && isFinite(parseFloat(c[k])) ? parseFloat(c[k]) : null);
  const r = {};
  const set = (k, v) => { if (v != null && isFinite(v)) { const t = TOOLS.find((x) => x.k === k); v = Math.round(t ? clamp(v, t.min, t.max) : v); if (v) r[k] = v; } };
  const ev = num('Exposure2012') != null ? num('Exposure2012') : num('Exposure');
  if (ev != null) set('exposure', ev / 1.5 * 100);
  set('contrast', num('Contrast2012') != null ? num('Contrast2012') : num('Contrast') != null ? (num('Contrast') - 25) : null);
  set('highlights', num('Highlights2012'));
  set('shadows', num('Shadows2012'));
  set('saturation', num('Saturation'));
  set('vibrance', num('Vibrance'));
  if (num('IncrementalTemperature') != null) set('temperature', num('IncrementalTemperature'));
  else if (num('Temperature') != null) set('temperature', (num('Temperature') - 5500) / 35);
  if (num('IncrementalTint') != null) set('tint', num('IncrementalTint'));
  else if (num('Tint') != null) set('tint', num('Tint') / 1.5);
  if (num('Sharpness') != null) set('sharpness', num('Sharpness') / 1.5);
  if (num('PostCropVignetteAmount') != null) set('vignette', -num('PostCropVignetteAmount'));
  const tc = c.ToneCurvePV2012;
  if (Array.isArray(tc) && tc.length) {
    const first = String(tc[0]).split(',').map(parseFloat);
    if (first[0] === 0 && first[1] > 0) set('fade', first[1] / 255 / 0.15 * 100);
  }
  if (String(c.ConvertToGrayscale).toLowerCase() === 'true') r.mono = 100;
  if (num('SplitToningShadowSaturation')) r.splitSh = [num('SplitToningShadowHue') || 0, num('SplitToningShadowSaturation')];
  if (num('SplitToningHighlightSaturation')) r.splitHi = [num('SplitToningHighlightHue') || 0, num('SplitToningHighlightSaturation')];
  return r;
}
function xmpDocument({ crs = [], name = null, preset = false, cheese = {}, edits = null }) {
  const attrs = crs.filter(([, v]) => !Array.isArray(v)).map(([k, v]) => `\n    crs:${k}="${xesc(v)}"`).join('');
  const seqs = crs.filter(([, v]) => Array.isArray(v)).map(([k, v]) => `\n   <crs:${k}><rdf:Seq>${v.map((x) => `<rdf:li>${xesc(x)}</rdf:li>`).join('')}</rdf:Seq></crs:${k}>`).join('');
  const ch = Object.entries(cheese).filter(([, v]) => v != null && v !== '').map(([k, v]) => `\n    cheese:${k}="${xesc(v)}"`).join('');
  const presetAttrs = preset ? `\n    crs:PresetType="Normal" crs:UUID="${uidGen().toUpperCase()}" crs:SupportsAmount="False" crs:SupportsColor="True" crs:SupportsMonochrome="True" crs:SupportsHighDynamicRange="True" crs:SupportsNormalDynamicRange="True" crs:SupportsSceneReferred="True" crs:SupportsOutputReferred="True" crs:CameraModelRestriction="" crs:Copyright="" crs:ContactInfo=""` : '';
  const nameEl = name ? `\n   <crs:Name><rdf:Alt><rdf:li xml:lang="x-default">${xesc(name)}</rdf:li></rdf:Alt></crs:Name>\n   <crs:Group><rdf:Alt><rdf:li xml:lang="x-default">Say Cheese</rdf:li></rdf:Alt></crs:Group>` : '';
  const editsEl = edits ? `\n   <cheese:Edits>${xesc(JSON.stringify(edits))}</cheese:Edits>` : '';
  // standard XMP packet id, split so upload scanners don't mistake it for a secret
  const packetId = 'W5M0MpCehi' + 'HzreSzNTczkc9d';
  return `<?xpacket begin="\uFEFF" id="${packetId}"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/" x:xmptk="Say Cheese ${APP_VERSION}">
 <rdf:RDF xmlns:rdf="${XMP_NS.rdf}">
  <rdf:Description rdf:about=""
    xmlns:crs="${XMP_NS.crs}"
    xmlns:cheese="${XMP_NS.cheese}"
    crs:Version="15.0" crs:ProcessVersion="11.0"${presetAttrs}${attrs}${ch}>${nameEl}${seqs}${editsEl}
  </rdf:Description>
 </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>
`;
}
function parseXmp(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('Not a valid XMP file');
  const crs = {}, cheese = {};
  for (const el of doc.getElementsByTagNameNS(XMP_NS.rdf, 'Description')) {
    for (const a of el.attributes) {
      if (a.namespaceURI === XMP_NS.crs) crs[a.localName] = a.value;
      else if (a.namespaceURI === XMP_NS.cheese) cheese[a.localName] = a.value;
    }
    for (const c of el.children) {
      const lis = c.getElementsByTagNameNS(XMP_NS.rdf, 'li');
      const val = lis.length ? (c.getElementsByTagNameNS(XMP_NS.rdf, 'Seq').length ? [...lis].map((l) => l.textContent) : lis[0].textContent) : c.textContent;
      if (c.namespaceURI === XMP_NS.crs) crs[c.localName] = val;
      else if (c.namespaceURI === XMP_NS.cheese) cheese[c.localName] = val;
    }
  }
  let edits = null;
  try { if (cheese.Edits) edits = JSON.parse(cheese.Edits); } catch (e) { edits = null; }
  return { crs, name: typeof crs.Name === 'string' ? crs.Name : null, edits, original: cheese.Original || null, mark: cheese.Mark || null, hasCrs: Object.keys(crs).length > 2 };
}
function crsSummary(x) {
  const r = x.edits ? lookAsRecipe(Object.assign(defaultEdits(), x.edits)) : fromCrs(x.crs);
  const parts = TOOLS.filter((t) => r[t.k]).map((t) => t.n + ' ' + fmtSigned(r[t.k]));
  if (r.mono) parts.push('B&W');
  return parts.join(', ') || 'no changes';
}

/* =========================================================
 * Pixel engine
 * ======================================================= */
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function hueRGB(h) {
  const f = (n) => { const k = (n + h / 30) % 12; return 0.5 - 0.5 * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)];
}

let lutCache = { key: '', lut: null };
function toneLUT(p) {
  const key = [p.exposure, p.contrast, p.highlights, p.shadows, p.fade].join(',');
  if (lutCache.key === key) return lutCache.lut;
  const lut = new Float32Array(1024);
  const m = Math.pow(2, (p.exposure / 100) * 1.5);
  const k = p.contrast / 100, fd = p.fade / 100;
  for (let i = 0; i < 1024; i++) {
    let L = i / 1023;
    L = (L * m) / (1 + (m - 1) * L);                          // exposure, keeps black & white points
    L += (p.shadows / 100) * 0.25 * L * (1 - L) * (1 - L) * 6.75;    // shadows bump (peak at 1/3)
    L += (p.highlights / 100) * 0.25 * L * L * (1 - L) * 6.75;       // highlights bump (peak at 2/3)
    L = clamp(L, 0, 1);
    if (k >= 0) { const S = L < 0.5 ? 2 * L * L : 1 - 2 * (1 - L) * (1 - L); L += (S - L) * k; }
    else L = 0.5 + (L - 0.5) * (1 + k * 0.7);
    L = fd * 0.15 + L * (1 - fd * 0.22);                       // fade: lift blacks, soften whites
    lut[i] = clamp(L, 0, 1);
  }
  lutCache = { key, lut };
  return lut;
}

// src/dst: Uint8ClampedArray RGBA, same size. sharpScale ~ preview/full ratio.
function processPixels(src, dst, w, h, p, sharpScale = 1, frame = null) {
  const lut = toneLUT(p);
  const t = p.temperature / 100, ti = p.tint / 100;
  const rM = (1 + 0.2 * t) * (1 + 0.04 * ti), gM = 1 - 0.12 * ti, bM = (1 - 0.2 * t) * (1 + 0.04 * ti);
  const satF = 1 + p.saturation / 100, vib = p.vibrance / 100;
  const mono = p.mono / 100, sepia = p.sepia / 100;
  let shC = null, hiC = null;
  if (p.splitSh && p.splitSh[1]) { const c = hueRGB(p.splitSh[0]); const a = p.splitSh[1] / 100 * 0.3; shC = [(c[0] - 0.5) * a, (c[1] - 0.5) * a, (c[2] - 0.5) * a]; }
  if (p.splitHi && p.splitHi[1]) { const c = hueRGB(p.splitHi[0]); const a = p.splitHi[1] / 100 * 0.25; hiC = [(c[0] - 0.5) * a, (c[1] - 0.5) * a, (c[2] - 0.5) * a]; }
  const vig = p.vignette / 100;
  const clut = p.lut || null, lutMix = clut ? clamp(p.lutMix, 0, 1) : 0;
  const ln = clut ? clut.size : 0, ld = clut ? clut.data : null, sG = ln * 3, sB = ln * ln * 3;
  const cx = ((frame ? frame.fw : w) - 1) / 2 || 1, cy = ((frame ? frame.fh : h) - 1) / 2 || 1;
  const ox = frame ? frame.ox : 0, oy = frame ? frame.oy : 0;
  const inv = 1 / 255;
  let i = 0;
  for (let y = 0; y < h; y++) {
    const dy = (y + oy - cy) / cy, dy2 = dy * dy;
    for (let x = 0; x < w; x++, i += 4) {
      let r = src[i] * inv * rM, g = src[i + 1] * inv * gM, b = src[i + 2] * inv * bM;
      const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      let NL;
      if (L >= 1) NL = lut[1023];
      else if (L <= 0) NL = lut[0];
      else { const fi = L * 1023, li = fi | 0; NL = lut[li] + (lut[li + 1] - lut[li]) * (fi - li); }
      if (L > 0.002) { const q = NL / L; r *= q; g *= q; b *= q; } else { r = g = b = NL; }
      let mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
      let mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
      let sc = mx - mn; if (sc > 1) sc = 1;
      const f = satF * (1 + vib * (1 - sc));
      if (f !== 1) { r = NL + (r - NL) * f; g = NL + (g - NL) * f; b = NL + (b - NL) * f; }
      if (mono) { r += (NL - r) * mono; g += (NL - g) * mono; b += (NL - b) * mono; }
      if (sepia) {
        r += (NL * 1.0 + 0.07 - r) * sepia; g += (NL * 0.87 + 0.03 - g) * sepia; b += (NL * 0.62 - b) * sepia;
      }
      if (shC) { const ws = (1 - NL) * (1 - NL); r += shC[0] * ws; g += shC[1] * ws; b += shC[2] * ws; }
      if (hiC) { const wh = NL * NL; r += hiC[0] * wh; g += hiC[1] * wh; b += hiC[2] * wh; }
      if (clut && lutMix) {
        const n1 = ln - 1;
        const fr = (r < 0 ? 0 : r > 1 ? 1 : r) * n1, fg = (g < 0 ? 0 : g > 1 ? 1 : g) * n1, fb = (b < 0 ? 0 : b > 1 ? 1 : b) * n1;
        let ri = fr | 0, gi = fg | 0, bi = fb | 0;
        if (ri >= n1) ri = n1 - 1; if (gi >= n1) gi = n1 - 1; if (bi >= n1) bi = n1 - 1;
        const dr = fr - ri, dg = fg - gi, db = fb - bi;
        const o = ((bi * ln + gi) * ln + ri) * 3;
        let res0 = 0, res1 = 0, res2 = 0;
        for (let c = 0; c < 3; c++) {
          const q = o + c;
          const c00 = ld[q] + (ld[q + 3] - ld[q]) * dr, c10 = ld[q + sG] + (ld[q + sG + 3] - ld[q + sG]) * dr;
          const c01 = ld[q + sB] + (ld[q + sB + 3] - ld[q + sB]) * dr, c11 = ld[q + sB + sG] + (ld[q + sB + sG + 3] - ld[q + sB + sG]) * dr;
          const c0 = c00 + (c10 - c00) * dg, c1 = c01 + (c11 - c01) * dg;
          const v = c0 + (c1 - c0) * db;
          if (c === 0) res0 = v; else if (c === 1) res1 = v; else res2 = v;
        }
        r += (res0 - r) * lutMix; g += (res1 - g) * lutMix; b += (res2 - b) * lutMix;
      }
      if (vig) {
        const dx = (x + ox - cx) / cx;
        const wv = smooth(0.45, 1.0, Math.sqrt(dx * dx + dy2) * 0.7071);
        if (wv) {
          if (vig > 0) { const k = 1 - vig * 0.7 * wv; r *= k; g *= k; b *= k; }
          else { const k = -vig * 0.6 * wv; r += (1 - r) * k; g += (1 - g) * k; b += (1 - b) * k; }
        }
      }
      dst[i] = r * 255; dst[i + 1] = g * 255; dst[i + 2] = b * 255; dst[i + 3] = src[i + 3];
    }
  }
  if (p.sharpness > 0 && w > 2 && h > 2) {
    const amt = (p.sharpness / 100) * 1.6 * clamp(sharpScale, 0.35, 1);
    const c = dst.slice();
    const row = w * 4;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1, j = y * row + 4; x < w - 1; x++, j += 4) {
        for (let ch = 0; ch < 3; ch++) {
          const k = j + ch;
          const v = c[k];
          dst[k] = v + amt * (v - (c[k - 4] + c[k + 4] + c[k - row] + c[k + row]) * 0.25);
        }
      }
    }
  }
}

/* =========================================================
 * Multi-core: processPixels in horizontal stripes on a pool of workers
 * (results are identical to the single-thread version)
 * ======================================================= */
const Pool = {
  workers: null, jobs: new Map(), next: 1, luts: [],
  size: Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1)),
  init() {
    if (this.workers !== null) return;
    this.workers = [];
    if (this.size < 2 || typeof Worker === 'undefined') return;
    try {
      const src = [
        'const clamp = ' + clamp.toString() + ';',
        'const smooth = ' + smooth.toString() + ';',
        hueRGB.toString(),
        "let lutCache = { key: '', lut: null };",
        toneLUT.toString(),
        processPixels.toString(),
        'const luts = new Map();',
        'self.onmessage = (e) => { const m = e.data;',
        ' if (m.lutKey) { if (m.lutData) luts.set(m.lutKey, { size: m.lutSize, data: m.lutData }); m.p.lut = luts.get(m.lutKey) || null; }',
        ' const d = new Uint8ClampedArray(m.buf); processPixels(d, d, m.w, m.h, m.p, m.sharpScale, m.frame);',
        ' self.postMessage({ id: m.id, buf: m.buf }, [m.buf]); };'
      ].join('\n');
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      for (let i = 0; i < this.size; i++) {
        const w = new Worker(url);
        w.onmessage = (e) => { const j = this.jobs.get(e.data.id); if (j) { this.jobs.delete(e.data.id); j(e.data.buf); } };
        w.onerror = () => { this.workers = []; }; // fall back to the main thread
        this.luts.push(new Set());
        this.workers.push(w);
      }
    } catch (e) { this.workers = []; }
  },
  send(i, msg, transfer) {
    return new Promise((res) => { const id = this.next++; msg.id = id; this.jobs.set(id, res); this.workers[i].postMessage(msg, transfer); });
  }
};
// Same signature as processPixels, but returns a promise; small images stay on the main thread
async function processParallel(src, dst, w, h, p, sharpScale = 1, frame = null) {
  Pool.init();
  const n = Pool.workers.length;
  if (n < 2 || w * h < 250000 || h < n * 4) { processPixels(src, dst, w, h, p, sharpScale, frame); return; }
  const base = frame || { fw: w, fh: h, ox: 0, oy: 0 };
  const row = w * 4, per = Math.ceil(h / n);
  const pSend = Object.assign({}, p, { lut: null });
  const lut = p.lut || null;
  const parts = [];
  for (let i = 0; i < n; i++) {
    const y0 = i * per, y1 = Math.min(h, y0 + per);
    if (y0 >= y1) break;
    const a = Math.max(0, y0 - 1), b = Math.min(h, y1 + 1); // one extra row each side for sharpening
    parts.push({ i, y0, y1, a, b, buf: src.slice(a * row, b * row).buffer });
  }
  try {
    await Promise.all(parts.map((pt) => {
      const msg = { buf: pt.buf, w, h: pt.b - pt.a, p: pSend, sharpScale, frame: { fw: base.fw, fh: base.fh, ox: base.ox, oy: base.oy + pt.a } };
      if (lut) {
        msg.lutKey = lut.key || 'lut';
        if (!Pool.luts[pt.i].has(msg.lutKey)) { msg.lutData = lut.data; msg.lutSize = lut.size; Pool.luts[pt.i].add(msg.lutKey); }
      }
      return Pool.send(pt.i, msg, [pt.buf]).then((buf) => {
        const out = new Uint8ClampedArray(buf);
        dst.set(out.subarray((pt.y0 - pt.a) * row, (pt.y1 - pt.a) * row), pt.y0 * row);
      });
    }));
  } catch (e) { processPixels(src, dst, w, h, p, sharpScale, frame); }
}

/* =========================================================
 * Geometry: 90° rotation, flips, straighten (auto-zoom), crop
 * ======================================================= */
function geoDims(sw, sh, geo) {
  const odd = geo.rot % 2 === 1;
  return { W: odd ? sh : sw, H: odd ? sw : sh };
}
function drawGeometry(src, sw, sh, geo, opts = {}) {
  const { W, H } = geoDims(sw, sh, geo);
  const a = (geo.angle * Math.PI) / 180;
  const s = Math.abs(Math.cos(a)) + Math.max(W / H, H / W) * Math.abs(Math.sin(a));
  const crop = opts.full || !geo.crop ? { x: 0, y: 0, w: 1, h: 1 } : geo.crop;
  const cw = Math.max(1, Math.round(crop.w * W)), ch = Math.max(1, Math.round(crop.h * H));
  const c = document.createElement('canvas');
  const r = opts.region; // optional sub-area of the result (normalised) rendered at ow x oh
  c.width = r ? opts.ow : cw; c.height = r ? opts.oh : ch;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (opts.bg) { ctx.fillStyle = opts.bg; ctx.fillRect(0, 0, c.width, c.height); }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  if (r) { ctx.scale(opts.ow / (r.w * cw), opts.oh / (r.h * ch)); ctx.translate(-r.x * cw, -r.y * ch); }
  ctx.translate(-crop.x * W + W / 2, -crop.y * H + H / 2);
  ctx.rotate(a);
  ctx.scale(s * (geo.flipH ? -1 : 1), s * (geo.flipV ? -1 : 1));
  ctx.rotate((geo.rot * Math.PI) / 2);
  ctx.drawImage(src, -sw / 2, -sh / 2, sw, sh);
  return c;
}

/* =========================================================
 * Magic Eraser — fills painted areas from their surroundings
 * (exemplar/patch based "onion peel" inpainting; self-contained so it can run in a worker)
 * ======================================================= */
function healCore(d, W, H, st, seed) {
  const r = Math.max(1, st.r);
  let minx = Infinity, miny = Infinity, maxx = -Infinity, maxy = -Infinity;
  for (const p of st.pts) { if (p[0] < minx) minx = p[0]; if (p[0] > maxx) maxx = p[0]; if (p[1] < miny) miny = p[1]; if (p[1] > maxy) maxy = p[1]; }
  const P = Math.max(2, Math.min(7, Math.round(r / 3)));           // patch radius
  const S = Math.max(30, Math.round(r * 5));                        // search radius around each pixel
  const M = S + P + 2;
  const x0 = Math.max(0, Math.floor(minx - r - M)), y0 = Math.max(0, Math.floor(miny - r - M));
  const x1 = Math.min(W, Math.ceil(maxx + r + M)), y1 = Math.min(H, Math.ceil(maxy + r + M));
  const w = x1 - x0, h = y1 - y0;
  if (w <= 2 * P + 2 || h <= 2 * P + 2) return;
  // mask: circles along the stroke
  const mask = new Uint8Array(w * h);
  const stamp = (cx, cy) => {
    const rr = r + 0.5, ya = Math.max(0, Math.floor(cy - rr - y0)), yb = Math.min(h - 1, Math.ceil(cy + rr - y0));
    const xa = Math.max(0, Math.floor(cx - rr - x0)), xb = Math.min(w - 1, Math.ceil(cx + rr - x0));
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const dx = x + x0 + 0.5 - cx, dy = y + y0 + 0.5 - cy;
      if (dx * dx + dy * dy <= rr * rr) mask[y * w + x] = 1;
    }
  };
  const pts = st.pts;
  stamp(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / Math.max(1, r / 3)));
    for (let k = 1; k <= n; k++) stamp(ax + (bx - ax) * k / n, ay + (by - ay) * k / n);
  }
  let count = 0;
  for (let i = 0; i < mask.length; i++) count += mask[i];
  if (!count) return;
  // working copy of the region (rgb)
  const R = new Uint8Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const g = ((y + y0) * W + x + x0) * 4, l = (y * w + x) * 3;
    R[l] = d[g]; R[l + 1] = d[g + 1]; R[l + 2] = d[g + 2];
  }
  // valid source centres: whole patch inside the region and untouched by the mask
  const I = new Int32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += mask[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
  const valid = (cx, cy) => {
    if (cx < P || cy < P || cx >= w - P || cy >= h - P) return false;
    const a = (cy - P) * (w + 1) + cx - P, b = (cy + P + 1) * (w + 1) + cx + P + 1;
    return I[b] - I[(cy + P + 1) * (w + 1) + cx - P] - I[(cy - P) * (w + 1) + cx + P + 1] + I[a] === 0;
  };
  const known = new Uint8Array(w * h);
  for (let i = 0; i < known.length; i++) known[i] = mask[i] ? 0 : 1;
  // onion peel order: masked pixels by distance to the known area
  const order = [], dist = new Int32Array(w * h).fill(-1);
  let q = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!mask[i]) continue;
    if ((x > 0 && !mask[i - 1]) || (x < w - 1 && !mask[i + 1]) || (y > 0 && !mask[i - w]) || (y < h - 1 && !mask[i + w])) { dist[i] = 0; q.push(i); }
  }
  while (q.length) {
    const nq = [];
    for (const i of q) {
      order.push(i);
      const x = i % w, y = (i / w) | 0;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
        if (j >= 0 && mask[j] && dist[j] < 0) { dist[j] = dist[i] + 1; nq.push(j); }
      }
    }
    q = nq;
  }
  let sd = (seed | 0) || 0x9e3779b9;
  const rnd = () => { sd ^= sd << 13; sd ^= sd >>> 17; sd ^= sd << 5; return (sd >>> 0) / 4294967296; };
  const offX = new Int16Array(w * h), offY = new Int16Array(w * h), hasOff = new Uint8Array(w * h);
  const cost = (px, py, qx, qy, best) => {
    let sum = 0, n = 0;
    for (let dy = -P; dy <= P; dy++) {
      const ty = py + dy; if (ty < 0 || ty >= h) continue;
      for (let dx = -P; dx <= P; dx++) {
        const tx = px + dx; if (tx < 0 || tx >= w) continue;
        const t = ty * w + tx; if (!known[t]) continue;
        const a = t * 3, b = ((qy + dy) * w + qx + dx) * 3;
        const e0 = R[a] - R[b], e1 = R[a + 1] - R[b + 1], e2 = R[a + 2] - R[b + 2];
        sum += e0 * e0 + e1 * e1 + e2 * e2; n++;
      }
      if (n > 8 && sum / n > best) return Infinity;
    }
    return n ? sum / n : Infinity;
  };
  for (const i of order) {
    if (known[i]) continue;
    const px = i % w, py = (i / w) | 0;
    let bx = -1, by = -1, best = Infinity;
    const tryQ = (qx, qy) => { if (!valid(qx, qy)) return; const c = cost(px, py, qx, qy, best); if (c < best) { best = c; bx = qx; by = qy; } };
    // coherence: continue the copy offsets of filled neighbours
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const tx = px + dx, ty = py + dy; if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
      const t = ty * w + tx; if (hasOff[t]) tryQ(px + offX[t], py + offY[t]);
    }
    // random search: mostly nearby, some anywhere in the region
    for (let k = 0; k < 70; k++) {
      const far = k >= 55, rad = far ? Math.max(w, h) : S;
      tryQ(Math.round(px + (rnd() * 2 - 1) * rad), Math.round(py + (rnd() * 2 - 1) * rad));
    }
    // refine around the best match
    if (bx >= 0) for (let step = 4; step >= 1; step >>= 1) {
      const cx = bx, cy = by;
      for (let dy = -step; dy <= step; dy += step) for (let dx = -step; dx <= step; dx += step) if (dx || dy) tryQ(cx + dx, cy + dy);
    }
    if (bx < 0) { // no clean source: average of the known neighbours
      let s0 = 0, s1 = 0, s2 = 0, n = 0;
      for (let dy = -P; dy <= P; dy++) for (let dx = -P; dx <= P; dx++) {
        const tx = px + dx, ty = py + dy; if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
        const t = ty * w + tx; if (!known[t]) continue; s0 += R[t * 3]; s1 += R[t * 3 + 1]; s2 += R[t * 3 + 2]; n++;
      }
      if (n) { R[i * 3] = s0 / n; R[i * 3 + 1] = s1 / n; R[i * 3 + 2] = s2 / n; }
      known[i] = 1;
      continue;
    }
    // gentle brightness/colour match between source and surroundings
    let m0 = 0, m1 = 0, m2 = 0, mn = 0;
    for (let dy = -P; dy <= P; dy++) for (let dx = -P; dx <= P; dx++) {
      const tx = px + dx, ty = py + dy; if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
      const t = ty * w + tx; if (!known[t]) continue;
      const a = t * 3, b = ((by + dy) * w + bx + dx) * 3;
      m0 += R[a] - R[b]; m1 += R[a + 1] - R[b + 1]; m2 += R[a + 2] - R[b + 2]; mn++;
    }
    const k0 = mn ? 0.6 * m0 / mn : 0, k1 = mn ? 0.6 * m1 / mn : 0, k2 = mn ? 0.6 * m2 / mn : 0;
    for (let dy = -P; dy <= P; dy++) for (let dx = -P; dx <= P; dx++) {
      const tx = px + dx, ty = py + dy; if (tx < 0 || ty < 0 || tx >= w || ty >= h) continue;
      const t = ty * w + tx; if (known[t]) continue;
      const a = t * 3, b = ((by + dy) * w + bx + dx) * 3;
      const c0 = R[b] + k0, c1 = R[b + 1] + k1, c2 = R[b + 2] + k2;
      R[a] = c0 < 0 ? 0 : c0 > 255 ? 255 : c0; R[a + 1] = c1 < 0 ? 0 : c1 > 255 ? 255 : c1; R[a + 2] = c2 < 0 ? 0 : c2 > 255 ? 255 : c2;
      known[t] = 1; offX[t] = bx - px; offY[t] = by - py; hasOff[t] = 1;
    }
  }
  // soften the seam along the mask edge, then write back
  const R2 = R.slice();
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (!mask[i]) continue;
    if (mask[i - 1] && mask[i + 1] && mask[i - w] && mask[i + w]) continue;
    for (let c = 0; c < 3; c++) {
      let s = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += R[((y + dy) * w + x + dx) * 3 + c];
      R2[i * 3 + c] = s / 9;
    }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!mask[i]) continue;
    const g = ((y + y0) * W + x + x0) * 4;
    d[g] = R2[i * 3]; d[g + 1] = R2[i * 3 + 1]; d[g + 2] = R2[i * 3 + 2];
  }
}
// strokes (normalised) → pixel strokes for an image of sw × sh
function healStrokesPx(heal, sw, sh) {
  const L = Math.max(sw, sh);
  return heal.map((s, k) => ({ pts: s.pts.map((p) => [p[0] * sw, p[1] * sh]), r: Math.max(1, s.r * L), seed: 1234567 + k * 7919 }));
}
const Heal = {
  worker: null, jobs: new Map(), next: 1,
  init() {
    if (this.worker !== null) return;
    try {
      const src = 'const healCore = ' + healCore.toString() + ';\n' +
        'self.onmessage = (e) => { const { id, buf, W, H, strokes } = e.data; const d = new Uint8ClampedArray(buf);' +
        ' for (const s of strokes) healCore(d, W, H, s, s.seed); self.postMessage({ id, buf }, [buf]); };';
      this.worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      this.worker.onmessage = (e) => { const j = this.jobs.get(e.data.id); if (j) { this.jobs.delete(e.data.id); j(new Uint8ClampedArray(e.data.buf)); } };
      this.worker.onerror = () => { this.worker = false; };
    } catch (e) { this.worker = false; }
  },
  // heal `data` (Uint8ClampedArray, W×H) with pixel strokes; resolves with the healed pixels
  run(data, W, H, strokes) {
    this.init();
    if (!strokes.length) return Promise.resolve(data);
    if (!this.worker) { for (const s of strokes) healCore(data, W, H, s, s.seed); return Promise.resolve(data); }
    return new Promise((res) => {
      const id = this.next++;
      this.jobs.set(id, res);
      const buf = data.buffer.slice(0);
      this.worker.postMessage({ id, buf, W, H, strokes }, [buf]);
    });
  }
};
const healKey = (item) => JSON.stringify(item.edits.heal || []);
// healed copy of a canvas (sync — for the small 200 px copy)
function healedSmall(item) {
  const heal = item.edits.heal || [];
  if (!heal.length) return item.small;
  const key = healKey(item);
  if (item.hs && item.hs.key === key) return item.hs.canvas;
  const c = document.createElement('canvas'); c.width = item.small.width; c.height = item.small.height;
  const ctx = c.getContext('2d'); ctx.drawImage(item.small, 0, 0);
  const d = ctx.getImageData(0, 0, c.width, c.height);
  for (const s of healStrokesPx(heal, c.width, c.height)) healCore(d.data, c.width, c.height, s, s.seed);
  ctx.putImageData(d, 0, 0);
  item.hs = { key, canvas: c };
  return c;
}
// healed preview (async; returns the best available canvas right away)
function healedPreview(item) {
  const heal = item.edits.heal || [];
  if (!heal.length || !item.preview) return item.preview;
  const key = healKey(item) + '@' + item.preview.width;
  if (item.hp && item.hp.key === key) return item.hp.canvas;
  if (item.hpPending !== key) {
    item.hpPending = key;
    const pw = item.preview.width, ph = item.preview.height;
    // continue from the last result when only new strokes were added
    let base = item.preview, done = 0;
    if (item.hp && item.hp.w === pw) {
      const prev = item.hp.heal;
      if (prev.length <= heal.length && JSON.stringify(prev) === JSON.stringify(heal.slice(0, prev.length))) { base = item.hp.canvas; done = prev.length; }
    }
    const c = document.createElement('canvas'); c.width = pw; c.height = ph;
    const ctx = c.getContext('2d'); ctx.drawImage(base, 0, 0);
    const d = ctx.getImageData(0, 0, pw, ph);
    const strokes = healStrokesPx(heal, pw, ph).slice(done);
    const healCopy = clone(heal);
    showBusy(true);
    Heal.run(d.data, pw, ph, strokes).then((px) => {
      showBusy(false);
      if (item.hpPending !== key) return;
      item.hpPending = null;
      ctx.putImageData(new ImageData(px, pw, ph), 0, 0);
      item.hp = { key, canvas: c, heal: healCopy, w: pw };
      item.gc = null; item.cmpKey = null;
      if (item.uid === curUid) requestRender(); else updateThumb(item);
    });
  }
  return item.hp && item.hp.w === item.preview.width ? item.hp.canvas : item.preview;
}
// healed full-resolution canvas (for export and the sharp zoom detail)
async function healedFull(bmp, heal) {
  const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
  const ctx = c.getContext('2d'); ctx.drawImage(bmp, 0, 0);
  if (!heal || !heal.length) return c;
  const d = ctx.getImageData(0, 0, c.width, c.height);
  const px = await Heal.run(d.data, c.width, c.height, healStrokesPx(heal, c.width, c.height));
  ctx.putImageData(new ImageData(px, c.width, c.height), 0, 0);
  return c;
}

/* =========================================================
 * Infinity ruler (Samsung-style scale you swipe)
 * ======================================================= */
class Ruler {
  constructor(canvas, o) {
    this.c = canvas;
    this.o = Object.assign({ min: -100, max: 100, def: 0, step: 1, ppu: 6, tick: 2, major: 10, label: 20, decimals: 0 }, o);
    this.value = this.o.def;
    Ruler.all.push(this);
    new ResizeObserver(() => this.draw()).observe(canvas);
    let startX = 0, startV = 0, moved = false, active = false, lastTap = 0;
    canvas.addEventListener('pointerdown', (e) => {
      active = true; moved = false; startX = e.clientX; startV = this.value;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!active) return;
      const dx = e.clientX - startX;
      if (!moved && Math.abs(dx) < 3) return;
      if (!moved) { moved = true; this.o.onStart && this.o.onStart(); }
      this.set(startV - dx / this.o.ppu, true);
    });
    const end = () => {
      if (!active) return;
      active = false;
      if (moved) { this.o.onEnd && this.o.onEnd(this.value); return; }
      const now = Date.now();
      if (now - lastTap < 320) this.reset();
      lastTap = now;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.o.onStart && this.o.onStart();
      this.set(this.value + (e.deltaY > 0 || e.deltaX > 0 ? 1 : -1) * this.o.step * (this.o.step < 1 ? 5 : 1), true);
      clearTimeout(this.wt);
      this.wt = setTimeout(() => this.o.onEnd && this.o.onEnd(this.value), 350);
    }, { passive: false });
  }
  round(v) { const s = this.o.step; return clamp(Math.round(v / s) * s, this.o.min, this.o.max); }
  set(v, user) {
    v = +this.round(v).toFixed(this.o.decimals);
    if (v === this.value) return;
    this.value = v;
    this.draw();
    if (user && this.o.onChange) this.o.onChange(v);
  }
  reset() {
    if (this.value === this.o.def) return;
    this.o.onStart && this.o.onStart();
    this.set(this.o.def, true);
    this.o.onEnd && this.o.onEnd(this.value);
  }
  setRange(min, max, def) { Object.assign(this.o, { min, max, def }); this.draw(); }
  setValue(v) { this.value = this.round(v); this.draw(); }
  draw() {
    const c = this.c, dpr = window.devicePixelRatio || 1;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w) return;
    if (c.width !== Math.round(w * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cs = getComputedStyle(root);
    const fg = cs.getPropertyValue('--text-secondary').trim();
    const acc = cs.getPropertyValue('--accent').trim();
    const { min, max, ppu, tick, major, label, def } = this.o;
    const mid = w / 2;
    const span = w / 2 / ppu;
    const first = Math.ceil((this.value - span) / tick) * tick;
    ctx.font = '10px -apple-system, Roboto, sans-serif';
    ctx.textAlign = 'center';
    for (let u = first; u <= this.value + span; u += tick) {
      const uu = Math.round(u * 1000) / 1000;
      if (uu < min - 1e-9 || uu > max + 1e-9) continue;
      const x = mid + (uu - this.value) * ppu;
      const isMajor = Math.abs(uu / major - Math.round(uu / major)) < 1e-6;
      const fade = 1 - Math.min(1, Math.abs(x - mid) / (w / 2)) * 0.75;
      ctx.globalAlpha = fade;
      ctx.strokeStyle = fg;
      ctx.lineWidth = isMajor ? 1.6 : 1;
      ctx.beginPath();
      const th = isMajor ? 16 : 9;
      ctx.moveTo(x, 30 - th / 2); ctx.lineTo(x, 30 + th / 2); ctx.stroke();
      if (Math.abs(uu / label - Math.round(uu / label)) < 1e-6) {
        ctx.fillStyle = fg;
        ctx.fillText(String(uu), x, 52);
      }
      if (Math.abs(uu - def) < 1e-9 && def !== min && def !== max) {
        ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(x, 16, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = acc; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(mid, 12); ctx.lineTo(mid, 44); ctx.stroke();
  }
  static redrawAll() { Ruler.all.forEach((r) => r.draw()); }
}
Ruler.all = [];

/* =========================================================
 * State
 * ======================================================= */
let items = [];          // { uid, file, name, type, lastModified, seg, info, w, h, small, preview, edits, thumbEl }
let curUid = null;
let wideOn = null; // wide two-column layout active
let compareUid = null;
let sessionId = null, sessionCreated = 0;
let tab = 'adjust';
let adjTool = 'exposure';
let clipboard = null;
let seqNext = 1; // load order of the photos (for "As loaded")
try { clipboard = JSON.parse(localStorage.getItem('cheese-clipboard') || 'null'); } catch (e) { clipboard = null; }
// Undo/redo per photo. An entry may touch several photos (paste to all, auto to all…);
// undoing it from any of them takes it back everywhere.
const hist = { per: new Map(), all: [] };
function histReset() { hist.per.clear(); hist.all.length = 0; }
function histStack(uid) { if (!hist.per.has(uid)) hist.per.set(uid, { undo: [], redo: [] }); return hist.per.get(uid); }

const cur = () => items.find((i) => i.uid === curUid) || null;
const byUid = (u) => items.find((i) => i.uid === u) || null;
const uidGen = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* =========================================================
 * Loading photos
 * ======================================================= */
const IMAGE_EXT = /\.(jpe?g|png|webp|avif|gif|bmp|heic|heif|tiff?)$/i;
const isImage = (f) => (f.type && f.type.startsWith('image/')) || IMAGE_EXT.test(f.name || '');

async function decode(blob) {
  try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); }
  catch (e) {
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      return img;
    } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  }
}
function scaledCanvas(src, sw, sh, max) {
  const s = Math.min(1, max / Math.max(sw, sh));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(sw * s)); c.height = Math.max(1, Math.round(sh * s));
  const ctx = c.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

// Keep only a few full previews in memory (current, compare + a few recent)
const previewLRU = [];
async function ensurePreview(item) {
  if (item.preview) {
    const i = previewLRU.indexOf(item); if (i >= 0) previewLRU.splice(i, 1); previewLRU.push(item);
    return item.preview;
  }
  const bmp = await decode(item.file);
  item.preview = scaledCanvas(bmp, bmp.width, bmp.height, settings.preview || Infinity); // 0 = original resolution
  if (bmp.close) bmp.close();
  dropCaches(item);
  previewLRU.push(item);
  while (previewLRU.length > (settings.preview ? 4 : 2)) { // full-size previews need much more memory
    const old = previewLRU.find((x) => x.uid !== curUid && x.uid !== compareUid);
    if (!old) break;
    previewLRU.splice(previewLRU.indexOf(old), 1);
    old.preview = null; old.hp = null; old.hpPending = null; dropCaches(old);
  }
  return item.preview;
}

// Settings files (.xmp) next to photos: with a Say Cheese original → load the original with its edits
// (a "project"); otherwise attach the settings as info to the matching photo.
function pairSidecars(files, xmps) {
  const byPath = new Map(files.map((f) => [f._path || f.name, f]));
  const drop = new Set();
  let restored = 0;
  for (const x of xmps) {
    let px;
    try { px = parseXmp(x.text); } catch (e) { continue; }
    const slash = x.path.lastIndexOf('/');
    const dir = slash >= 0 ? x.path.slice(0, slash + 1) : '';
    const base = x.path.slice(dir.length).replace(/\.xmp$/i, '');
    const sibling = [...byPath.entries()].find(([p]) => p.startsWith(dir) && !p.slice(dir.length).includes('/') && p.slice(dir.length).replace(/\.[^.]+$/, '') === base);
    const orig = px.original ? byPath.get(dir + px.original) : null;
    if (orig && px.edits) {
      orig._edits = px.edits; orig._mark = px.mark;
      if (sibling && sibling[1] !== orig) drop.add(sibling[1]);
      restored++;
    } else if (sibling) sibling[1]._note = (px.edits ? 'Say Cheese settings: ' : 'Settings file: ') + crsSummary(px);
  }
  if (restored) toast(`${restored} photo${restored === 1 ? '' : 's'} restored from originals with their edits`, 3500);
  return files.filter((f) => !drop.has(f));
}

// Loading runs in portions; portion size and pauses adapt to how fast this device decodes
const loader = { queue: Promise.resolve(), cancel: false };
function addFiles(fileList, opts = {}) {
  const list = Array.from(fileList); // copy now: input/drop FileLists are emptied right after the event
  const fresh = !opts.keepSession && !$('startView').hidden && items.length > 0; // new photos on the start screen = new session
  loader.queue = loader.queue.then(async () => { if (fresh) await closeLoaded(true); return addFilesNow(list, opts); }).catch((e) => console.error(e));
  return loader.queue;
}
let job = null; // running batch job (Suggested on all selected) — the progress bar's Cancel stops it
function loadUI(text, done, total) {
  const box = $('loadBar');
  if (text == null) { box.hidden = true; return; }
  box.hidden = false;
  $('loadText').textContent = text;
  $('loadFill').style.width = total ? Math.round((done / total) * 100) + '%' : '100%';
  $('loadFill').classList.toggle('indet', !total);
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function addFilesNow(fileList, opts = {}) {
  loader.cancel = false;
  let files = [];
  const xmps = [];
  let zipSkipped = 0, zipFailed = false;
  for (const f of Array.from(fileList)) {
    if (isZip(f)) {
      try {
        const r = await unzipImages(f, (i, n) => loadUI(`Unpacking ${f.name || 'ZIP'}… ${i} of ${n}`, i, n));
        files.push(...r.files); xmps.push(...r.xmps); zipSkipped += r.skipped;
      } catch (e) {
        console.warn('ZIP could not be read', f.name, e);
        zipFailed = true;
        toast(`"${f.name}" could not be read as ZIP.`, 4000);
      }
      if (loader.cancel) break;
    } else if (/\.xmp$/i.test(f.name || '')) {
      try { xmps.push({ path: f.name, text: await f.text() }); } catch (e) { /* ignore */ }
    } else if (isImage(f)) files.push(f);
  }
  if (xmps.length) files = pairSidecars(files, xmps);
  if (zipSkipped) toast(`${zipSkipped} file(s) in the ZIP were skipped (encrypted or unsupported).`, 4000);
  if (!files.length || loader.cancel) { loadUI(null); if (!files.length && !zipSkipped && !zipFailed && !loader.cancel) toast('Please choose photos or a ZIP with photos.'); return; }
  if (!items.length && !opts.keepSession) newSession();
  const total = files.length;
  let added = 0, failed = 0, firstNew = null;
  let portion = 6, rest = 40, inPortion = 0, portionTime = 0, lastSave = Date.now();
  for (let i = 0; i < total; i++) {
    if (loader.cancel) break;
    loadUI(`Loading ${i + 1} of ${total}…`, i, total);
    const file = files[i];
    const t0 = performance.now();
    let bmp;
    try { bmp = await decode(file); } catch (e) { failed++; continue; }
    if (loader.cancel) { if (bmp.close) bmp.close(); break; }
    const seg = await Exif.segment(file);
    const item = {
      uid: (opts.uids && opts.uids[i]) || uidGen(),
      file, name: file.name || '', type: file.type || 'image/jpeg', lastModified: file.lastModified || Date.now(),
      seg, info: seg ? Exif.info(seg) : null,
      w: bmp.width, h: bmp.height,
      small: scaledCanvas(bmp, bmp.width, bmp.height, 200),
      preview: null,
      edits: Object.assign(defaultEdits(), clone((opts.edits && opts.edits[i]) || file._edits || {})),
      mark: (opts.marks && opts.marks[i]) || file._mark || null,
      note: file._note || null,
      seq: (opts.seqs && opts.seqs[i]) || seqNext
    };
    seqNext = Math.max(seqNext, item.seq) + 1;
    if (bmp.close) bmp.close();
    if (settings.sessions > 0 && !opts.fromSession) {
      try { await DB.put('files', { uid: item.uid, blob: file, name: item.name }); } catch (e) { console.warn('Could not store file', e); }
    }
    items.push(item);
    added++;
    if (!firstNew) {
      firstNew = item;
      showEditor();
      renderStrip();
      items.forEach(updateThumb);
      selectItem(opts.current && byUid(opts.current) ? opts.current : (curUid && cur() ? curUid : item.uid), true);
    } else {
      appendThumb(item);
      updateThumb(item);
      if (opts.current === item.uid) selectItem(item.uid);
    }
    // adaptive pacing: fast device → bigger portions, short pauses; slow → smaller portions, longer pauses
    portionTime += performance.now() - t0;
    if (++inPortion >= portion) {
      const avg = portionTime / inPortion;
      if (avg < 150) { portion = Math.min(25, portion + 3); rest = Math.max(10, rest * 0.7); }
      else if (avg > 450) { portion = Math.max(3, portion - 2); rest = Math.min(150, rest * 1.5); }
      inPortion = 0; portionTime = 0;
      updateStripMarks();
      if (Date.now() - lastSave > 3000) { lastSave = Date.now(); await saveSessionNow(); }
      await pause(rest);
    } else await pause(0);
  }
  const cancelled = loader.cancel;
  loadUI(null);
  if (failed) toast(`${failed} file(s) could not be opened${files.some((f) => /hei[cf]/i.test(f.type + f.name)) ? ' — HEIC is not supported by this browser' : ''}.`, 4000);
  else if (cancelled) toast(`Loading stopped — ${added} photo${added === 1 ? '' : 's'} kept.`);
  if (!added) { if (!items.length) showStart(); return; }
  if (settings.stripSort) sortItems(true);
  updateStripMarks();
  await saveSessionNow();
}
$('loadCancel').addEventListener('click', () => { if (job) job.cancel = true; else loader.cancel = true; $('loadText').textContent = 'Stopping…'; });

/* =========================================================
 * Views
 * ======================================================= */
function showStart() {
  $('startView').hidden = false;
  $('editorView').hidden = true;
  refreshSessions();
}
function showEditor() {
  if ($('editorView').hidden) pushView('editor');
  $('startView').hidden = true;
  $('editorView').hidden = false;
  if (wideOn) setTimeout(applyLayout, 0);
  requestAnimationFrame(() => Ruler.redrawAll());
}
function showBusy(on) { $('busy').hidden = !on; }

$('brand').addEventListener('click', () => { if (history.state && history.state.view === 'editor') history.back(); else goHome(); });
$('brand').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goHome(); } });
// Home keeps the photos loaded (until the tab is closed or another session is opened)
async function goHome() {
  if (!items.length) return;
  hideAlt();
  await saveSessionNow();
  showStart();
}
// Close the loaded session (it stays saved) to make room for another one
async function closeLoaded(insideQueue = false) {
  if (!items.length) return;
  if (!insideQueue) { loader.cancel = true; await loader.queue; }
  await saveSessionNow();
  items.forEach((i) => { if (i.fullBmp && i.fullBmp.close) i.fullBmp.close(); });
  items = []; curUid = null; compareUid = null; sessionId = null;
  previewLRU.length = 0; histReset();
  $('strip').innerHTML = '';
  broadcastHere();
}
function reopenLoaded() {
  if (!items.length) return;
  showEditor();
  renderStrip();
  items.forEach(updateThumb);
  selectItem(curUid && cur() ? curUid : items[0].uid, true);
}

/* ---------- File picking & drag and drop ---------- */
const fileInput = $('fileInput');
const SOURCE_HINTS = {
  images: "Photo picker — fast, but original file names aren't kept on Android.",
  files: 'File browser — keeps file names; ZIPs work too. Browse via Internal storage → DCIM to keep GPS data.'
};
let sourceMode = 'images';
segment($('sourceToggle'), 'mode', (m) => {
  sourceMode = m;
  // Images + ZIP only (no */*): */* makes Android offer audio recording and ask for the microphone
  fileInput.accept = m === 'files' ? 'image/*,.zip,application/zip,application/x-zip-compressed,.xmp' : 'image/*';
  $('sourceHint').textContent = SOURCE_HINTS[m];
});
$('drop').addEventListener('click', () => fileInput.click());
$('addBtn').addEventListener('click', () => fileInput.click());
fileInput.addEventListener('change', () => { const f = fileInput.files; if (f && f.length) addFiles(f); fileInput.value = ''; });

let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes('Files')) return;
  e.preventDefault(); dragDepth++;
  document.body.classList.add('dragging'); $('drop').classList.add('drag');
});
window.addEventListener('dragover', (e) => { e.preventDefault(); });
window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) { document.body.classList.remove('dragging'); $('drop').classList.remove('drag'); }
});
window.addEventListener('drop', (e) => {
  e.preventDefault(); dragDepth = 0;
  document.body.classList.remove('dragging'); $('drop').classList.remove('drag');
  if (e.dataTransfer) addTransfer(e.dataTransfer);
});
// Files from a drop or a paste. Folders (desktop): walk them recursively; plain files otherwise
function addTransfer(dt, rename = (f) => f) {
  const entries = Array.from(dt.items || []).map((it) => (it.webkitGetAsEntry ? it.webkitGetAsEntry() : null)).filter(Boolean);
  if (entries.some((en) => en.isDirectory)) {
    const files = [];
    loadUI('Reading folder…', 0, 0);
    collectEntries(entries, files).then(() => { loadUI(null); if (files.length) addFiles(files); else toast('No photos found in this folder.'); });
  } else if (dt.files.length) return addFiles(Array.from(dt.files, rename));
}

/* ---------- Pasting images (Ctrl+V, or the button on phones) ---------- */
// Browsers give every copied picture or screenshot the same name, in their own language ("image.png",
// "grafik.png"), and the date "just now" — that is how they are recognised. A picture copied on a website comes with
// HTML that holds its address: take the file name from there, otherwise Pasted_<time>.
// Copied files have an older date and keep their name.
function namePasted(f, html) {
  if (!/^image\//.test(f.type) || Date.now() - f.lastModified > 2000) return f;
  const ext = (f.name.match(/\.(\w+)$/) || [])[1] || 'png';
  const base = nameFromHtml(html) || 'Pasted_' + stamp(new Date(), '', '-', '');
  return new File([f], `${base}.${ext}`, { type: f.type, lastModified: f.lastModified });
}
function nameFromHtml(html) {
  try {
    const img = new DOMParser().parseFromString(html || '', 'text/html').querySelector('img[src]');
    const url = new URL(img.getAttribute('src'));
    if (!/^(https?|file):$/.test(url.protocol)) return '';
    const file = decodeURIComponent(url.pathname.split('/').pop());
    return IMAGE_EXT.test(file) ? file.replace(IMAGE_EXT, '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').trim().slice(0, 120) : '';
  } catch (e) { return ''; } // no picture address
}
// In the editor the new photo can be outside the visible part of the row: say that it arrived
async function addPasted(add) {
  const inEditor = !$('editorView').hidden, before = items.length;
  await add();
  const n = items.length - before;
  if (inEditor && n > 0) toast(n === 1 ? 'Photo added from the clipboard' : `${n} photos added from the clipboard`);
}
// Ctrl+V: whatever was copied last — images/files are added as photos, otherwise the copied edits are pasted
document.addEventListener('paste', (e) => {
  if (e.target.closest && e.target.closest('input:not([type=checkbox]):not([type=range]), textarea')) return; // typing
  const dt = e.clipboardData;
  if (dt && dt.files.length) { e.preventDefault(); const html = dt.getData('text/html'); addPasted(() => addTransfer(dt, (f) => (dt.files.length === 1 ? namePasted(f, html) : f))); }
  else if (!$('editorView').hidden) $('pasteBtn').click();
  else toast('No image found in the clipboard');
});
// Phones have no Ctrl+V: the buttons read the clipboard directly (the browser may ask for permission)
async function pasteImageFromClipboard() {
  if (!navigator.clipboard || !navigator.clipboard.read) { toast("This browser can't paste images. Please choose the photo as a file.", 4000); return; }
  const files = [];
  try {
    for (const it of await navigator.clipboard.read()) {
      const type = it.types.find((t) => t.startsWith('image/'));
      if (!type) continue;
      const html = it.types.includes('text/html') ? await it.getType('text/html').then((b) => b.text()).catch(() => '') : '';
      files.push(namePasted(new File([await it.getType(type)], 'image.' + type.slice(6).replace(/\W.*$/, ''), { type }), html));
    }
  } catch (e) { toast("The clipboard can't be read — not allowed, or it is empty.", 4000); return; }
  if (files.length) await addPasted(() => addFiles(files)); else toast('No image found in the clipboard');
}
$('pasteImgBtn').addEventListener('click', pasteImageFromClipboard);
$('pasteImgEditorBtn').addEventListener('click', () => { closeModal('pasteModal'); pasteImageFromClipboard(); });
async function collectEntries(entries, out, depth = 0) {
  for (const en of entries) {
    if (en.isFile) {
      if (/\.(jpe?g|png|webp|avif|gif|bmp|heic|heif|tiff?|zip|xmp)$/i.test(en.name)) {
        try { const f = await new Promise((res, rej) => en.file(res, rej)); f._path = en.fullPath.replace(/^\//, ''); out.push(f); } catch (e) { /* skip */ }
      }
    } else if (en.isDirectory && depth < 12) {
      const reader = en.createReader();
      let batch;
      do {
        batch = await new Promise((res) => reader.readEntries(res, () => res([])));
        await collectEntries(batch, out, depth + 1);
      } while (batch.length);
    }
  }
}

/* =========================================================
 * Rendering
 * ======================================================= */
const view = $('view');
const vctx = view.getContext('2d');
let renderQueued = false, lastRender = null, showingAlt = false, altImage = null; // altImage: what is shown while comparing (for the scopes)

// One render at a time; changes made meanwhile are drawn right after (always the latest state)
let rendering = false, renderAgain = false;
function requestRender() {
  if (rendering) { renderAgain = true; return; }
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(async () => {
    renderQueued = false;
    const item = cur();
    if (!item) return;
    rendering = true;
    try {
      if (!item.preview) { showBusy(true); await ensurePreview(item); showBusy(false); }
      await renderNow(item);
    } finally {
      rendering = false;
      if (renderAgain) { renderAgain = false; requestRender(); }
    }
  });
}

// Geometry result is cached per photo ('hi' = preview, 'low' = half size while dragging)
function geoSource(item, full, low) {
  const base = healedPreview(item);
  const key = JSON.stringify(item.edits.geo) + (full ? 'F' : '') + item.preview.width + (base === item.preview ? '' : '|' + item.hp.key);
  item.gc = item.gc || {};
  const slot = low ? 'low' : 'hi';
  let c = item.gc[slot];
  if (!c || c.key !== key) {
    let src = base;
    if (low) {
      if (!item.previewLow || item.previewLowKey !== key) { item.previewLow = scaledCanvas(src, src.width, src.height, Math.max(src.width, src.height) / 2); item.previewLowKey = key; }
      src = item.previewLow;
    }
    const g = drawGeometry(src, src.width, src.height, item.edits.geo, { full });
    c = item.gc[slot] = { key, data: g.getContext('2d').getImageData(0, 0, g.width, g.height), out: null };
  }
  return c;
}
function dropCaches(item) { item.gc = null; item.previewLow = null; item.cmpKey = null; item.cmpCache = null; }


async function renderNow(item) {
  if (tab === 'magic' && !item.hpPending && !stroke) clearMagicLayer();
  const low = settings.fastDrag && !!pending && item.preview.width * item.preview.height > 600000;
  const c = geoSource(item, tab === 'crop', low);
  const src = c.data;
  if (!c.out) c.out = new ImageData(src.width, src.height);
  const data = c.out;
  await processParallel(src.data, data.data, src.width, src.height, effectiveParams(item.edits), (src.width / item.w) * (low ? 2 : 1));
  applyEffects(item, item.edits, data.data, src.width, src.height, null, { w: src.width, h: src.height }, tab === 'crop');
  if (cur() !== item) return;
  lastRender = data;
  if (!showingAlt) putView(data);
  if (tab === 'crop') layoutCrop();
  scheduleThumb(item);
  scheduleDetail();
  updateScopes();
  drawClip();
}
function putView(data) {
  if (view.width !== data.width || view.height !== data.height) { view.width = data.width; view.height = data.height; }
  vctx.putImageData(data, 0, 0);
}

/* ---------- Zoom, pan, hold to compare ---------- */
const stage = $('stage');
const zoom = { z: 1, tx: 0, ty: 0 };
const ZMAX = 8;
function fitSize() {
  const sr = stage.getBoundingClientRect();
  const s = Math.min(sr.width / view.width, sr.height / view.height);
  return { sr, fw: view.width * s, fh: view.height * s };
}
function clampPan() {
  const { sr, fw, fh } = fitSize();
  const mx = Math.max(0, (zoom.z * fw - sr.width) / 2), my = Math.max(0, (zoom.z * fh - sr.height) / 2);
  zoom.tx = clamp(zoom.tx, -mx, mx); zoom.ty = clamp(zoom.ty, -my, my);
}
function applyZoom() {
  if (zoom.z <= 1.001) { zoom.z = 1; zoom.tx = 0; zoom.ty = 0; }
  clampPan();
  view.style.transform = zoom.z === 1 ? '' : `translate(${zoom.tx}px, ${zoom.ty}px) scale(${zoom.z})`;
  $('magicLayer').style.transform = view.style.transform;
  $('clipLayer').style.transform = view.style.transform;
  const zb = $('zoomBtn');
  zb.hidden = zoom.z === 1;
  zb.textContent = zoom.z.toFixed(1) + '×';
  scheduleDetail();
}
// px/py: point relative to the stage centre that should stay in place
function zoomAt(z2, px, py) {
  z2 = clamp(z2, 1, ZMAX);
  const k = z2 / zoom.z;
  zoom.tx = px - (px - zoom.tx) * k; zoom.ty = py - (py - zoom.ty) * k;
  zoom.z = z2;
  applyZoom();
}
function resetZoom() { zoom.z = 1; zoom.tx = 0; zoom.ty = 0; applyZoom(); }
$('zoomBtn').addEventListener('click', (e) => { e.stopPropagation(); resetZoom(); });
$('zoomBtn').addEventListener('pointerdown', (e) => e.stopPropagation());

const rel = (e) => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }; };
const pts = new Map();
let gest = null, holdTimer = null, lastTap = { t: 0, x: 0, y: 0 };
function startPinch() {
  const [a, b] = [...pts.values()];
  gest = { mode: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: zoom.z, m0: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, tx0: zoom.tx, ty0: zoom.ty, moved: true };
}
stage.addEventListener('pointerdown', (e) => {
  if (wbPicking && cur() && !e.target.closest('button')) { e.preventDefault(); stage.setPointerCapture(e.pointerId); wbDrag = e.pointerId; drawLoupe(e); return; }
  if (tab === 'crop' || e.target.closest('.crop-overlay') || !cur()) return;
  stage.setPointerCapture(e.pointerId);
  pts.set(e.pointerId, rel(e));
  if (tab === 'magic') {
    if (pts.size === 1) {
      const p = rel(e);
      const pan = e.pointerType === 'mouse' && (e.button === 1 || e.button === 2 || spaceDown);
      if (pan) { gest = { mode: 'one', x0: p.x, y0: p.y, tx0: zoom.tx, ty0: zoom.ty, moved: true, t0: 0 }; stage.classList.add('panning'); }
      else { gest = { mode: 'paint' }; strokeStart(e); }
    } else if (pts.size === 2) { strokeCancel(); startPinch(); }
    return;
  }
  if (pts.size === 1) {
    const p = rel(e);
    gest = { mode: 'one', x0: p.x, y0: p.y, tx0: zoom.tx, ty0: zoom.ty, moved: false, t0: Date.now() };
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => { if (gest && !gest.moved) showAlt(); }, 110);
  } else if (pts.size === 2) {
    clearTimeout(holdTimer);
    startPinch();
  }
});
stage.addEventListener('pointermove', (e) => {
  if (wbPicking) { if (wbDrag === e.pointerId || (wbDrag == null && e.pointerType === 'mouse')) drawLoupe(e); return; }
  if (tab === 'magic' && e.pointerType === 'mouse' && !gest) drawBrushRing(e);
  if (!pts.has(e.pointerId) || !gest) return;
  pts.set(e.pointerId, rel(e));
  if (gest.mode === 'paint') { strokeMove(e); return; }
  if (gest.mode === 'pinch' && pts.size >= 2) {
    const [a, b] = [...pts.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const z2 = clamp(gest.z0 * d / gest.d0, 1, ZMAX), k = z2 / gest.z0;
    zoom.z = z2;
    zoom.tx = m.x - (gest.m0.x - gest.tx0) * k; zoom.ty = m.y - (gest.m0.y - gest.ty0) * k;
    applyZoom();
  } else if (gest.mode === 'one') {
    const p = pts.get(e.pointerId);
    const dx = p.x - gest.x0, dy = p.y - gest.y0;
    if (!gest.moved && Math.hypot(dx, dy) > 6) { gest.moved = true; clearTimeout(holdTimer); }
    if (gest.moved && zoom.z > 1) { zoom.tx = gest.tx0 + dx; zoom.ty = gest.ty0 + dy; applyZoom(); }
  }
});
function pointerEnd(e) {
  if (!pts.has(e.pointerId)) return;
  const p = pts.get(e.pointerId);
  pts.delete(e.pointerId);
  stage.classList.remove('panning');
  if (gest && gest.mode === 'paint') {
    if (!pts.size) { gest = null; if (e.type === 'pointerup') strokeCommit(); else strokeCancel(); }
    return;
  }
  if (gest && gest.mode === 'pinch') {
    if (pts.size === 1) { const q = [...pts.values()][0]; gest = { mode: 'one', x0: q.x, y0: q.y, tx0: zoom.tx, ty0: zoom.ty, moved: true, t0: 0 }; }
    else if (!pts.size) gest = null;
    return;
  }
  if (pts.size) return;
  clearTimeout(holdTimer);
  const tap = gest && !gest.moved && Date.now() - gest.t0 < 250;
  gest = null;
  hideAlt();
  if (e.type !== 'pointerup' || !tap) return;
  const now = Date.now();
  if (now - lastTap.t < 320 && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 30) {
    lastTap.t = 0;
    if (zoom.z < ZMAX) zoomAt(Math.min(ZMAX, zoom.z * 2), p.x, p.y); // double-tap: zoom in (reset via the × button or zooming out)
  } else lastTap = { t: now, x: p.x, y: p.y };
}
stage.addEventListener('pointerup', (e) => { if (wbDrag === e.pointerId) { wbDrag = null; hideLoupe(); pickWhiteBalance(e); return; } pointerEnd(e); });
stage.addEventListener('pointercancel', (e) => { if (wbDrag === e.pointerId) { wbDrag = null; hideLoupe(); return; } pointerEnd(e); });
stage.addEventListener('pointerleave', (e) => { if (wbDrag == null && e.pointerType === 'mouse') hideLoupe(); });
stage.addEventListener('wheel', (e) => {
  if (tab === 'crop' || !cur()) return;
  e.preventDefault();
  if (tab === 'magic' && e.altKey) { brushRuler.set(brushRuler.value + (e.deltaY < 0 ? 2 : -2), true); drawBrushRing(e); return; }
  const p = rel(e);
  zoomAt(zoom.z * Math.exp(-e.deltaY * 0.0018), p.x, p.y);
}, { passive: false });
stage.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('resize', () => { if (zoom.z > 1) applyZoom(); });

/* Sharp detail: when zoomed in, the visible part is re-rendered from the original */
const detail = $('detail');
let detailTimer = null, detailToken = 0;
function scheduleDetail() {
  clearTimeout(detailTimer);
  detailToken++;
  detail.hidden = true;
  if (zoom.z < 2 || tab === 'crop' || showingAlt || pending || !cur()) return;
  detailTimer = setTimeout(renderDetail, 280);
}
async function renderDetail() {
  const item = cur(); if (!item) return;
  const token = ++detailToken;
  const { sr, fw, fh } = fitSize();
  const dispW = zoom.z * fw, dispH = zoom.z * fh;
  const left = sr.width / 2 + zoom.tx - dispW / 2, top = sr.height / 2 + zoom.ty - dispH / 2;
  const x0 = clamp(-left / dispW, 0, 1), x1 = clamp((sr.width - left) / dispW, 0, 1);
  const y0 = clamp(-top / dispH, 0, 1), y1 = clamp((sr.height - top) / dispH, 0, 1);
  if (x1 - x0 < 0.001 || y1 - y0 < 0.001) return;
  if (!item.fullBmp) {
    item.fullBmp = await decode(item.file);
    if (token !== detailToken || cur() !== item) return;
  }
  let bmp = item.fullBmp;
  const geo = item.edits.geo;
  if ((item.edits.heal || []).length) {
    const hk = healKey(item);
    if (!item.fh || item.fh.key !== hk) {
      const c = await healedFull(item.fullBmp, item.edits.heal);
      if (token !== detailToken || cur() !== item) return;
      item.fh = { key: hk, canvas: c };
    }
    bmp = item.fh.canvas;
  }
  const { W, H } = geoDims(bmp.width, bmp.height, geo);
  const c = geo.crop || { x: 0, y: 0, w: 1, h: 1 };
  const regW = (x1 - x0) * c.w * W, regH = (y1 - y0) * c.h * H; // original pixels in view
  const dpr = window.devicePixelRatio || 1;
  let ow = (x1 - x0) * dispW * dpr, oh = (y1 - y0) * dispH * dpr;
  const k = Math.min(1, regW / ow, 2600 / Math.max(ow, oh)); // never upscale beyond the original
  ow = Math.max(1, Math.round(ow * k)); oh = Math.max(1, Math.round(oh * k));
  await new Promise((r) => setTimeout(r, 0));
  if (token !== detailToken) return;
  const g = drawGeometry(bmp, bmp.width, bmp.height, geo, { region: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, ow, oh });
  const ctx = g.getContext('2d');
  const d = ctx.getImageData(0, 0, ow, oh);
  const FW = ow / (x1 - x0), FH = oh / (y1 - y0);
  await processParallel(d.data, d.data, ow, oh, effectiveParams(item.edits), ow / regW, { fw: FW, fh: FH, ox: x0 * FW, oy: y0 * FH });
  applyEffects(item, item.edits, d.data, ow, oh, { fw: FW, fh: FH, ox: x0 * FW, oy: y0 * FH }, { region: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, ow, oh }, false);
  if (token !== detailToken || showingAlt) return;
  detail.width = ow; detail.height = oh;
  detail.getContext('2d').putImageData(d, 0, 0);
  Object.assign(detail.style, { left: left + x0 * dispW + 'px', top: top + y0 * dispH + 'px', width: (x1 - x0) * dispW + 'px', height: (y1 - y0) * dispH + 'px' });
  detail.hidden = false;
}

async function showAlt() {
  const item = cur();
  if (!item) return;
  showingAlt = true;
  detail.style.visibility = 'hidden';
  $('clipLayer').style.visibility = 'hidden';
  const badge = $('compareBadge');
  const other = compareUid && compareUid !== curUid ? byUid(compareUid) : null;
  showAltAdj(other ? other.edits.adj : null, other ? (other.name || 'the compared photo') + ' (VS)' : 'the original');
  if (other) {
    await ensurePreview(other);
    if (!showingAlt) return;
    const key = JSON.stringify(other.edits) + other.preview.width;
    if (other.cmpKey !== key) {
      const gs = geoSource(other, false, false).data;
      const out = new ImageData(gs.width, gs.height);
      await processParallel(gs.data, out.data, gs.width, gs.height, effectiveParams(other.edits), gs.width / other.w);
      applyEffects(other, other.edits, out.data, gs.width, gs.height, null, { w: gs.width, h: gs.height }, false);
      if (!showingAlt) return;
      other.cmpCache = out;
      other.cmpKey = key;
    }
    putView(other.cmpCache);
    badge.textContent = 'Compare · ' + (other.name || 'photo');
    setAltScopes(other.cmpCache, (other.name || 'the compared photo') + ' (VS)');
  } else {
    if (!item.preview) return;
    const src = settings.cropOrig ? drawGeometry(item.preview, item.preview.width, item.preview.height, item.edits.geo, { full: tab === 'crop' }) : item.preview;
    view.width = src.width; view.height = src.height;
    vctx.drawImage(src, 0, 0);
    badge.textContent = settings.cropOrig ? 'Original (cropped)' : 'Original';
    setAltScopes(vctx.getImageData(0, 0, view.width, view.height), 'the original');
  }
  badge.hidden = false;
}
function hideAlt() {
  clearTimeout(holdTimer);
  if (!showingAlt) return;
  showingAlt = false;
  setAltScopes(null);
  showAltAdj(undefined);
  $('compareBadge').hidden = true;
  if (lastRender) putView(lastRender);
  detail.style.visibility = '';
  $('clipLayer').style.visibility = '';
  if (detail.hidden) scheduleDetail();
}

/* =========================================================
 * Strip (thumbnails) — tap = edit, double-tap = menu, long press / Ctrl+click = select several
 * ======================================================= */
function makeThumb(item) {
  const b = document.createElement('button');
  b.className = 'thumb';
  b.dataset.uid = item.uid;
  const img = document.createElement('img');
  img.alt = '';
  b.appendChild(img);
  item.thumbEl = b;
  return b;
}
function renderStrip() {
  const strip = $('strip');
  strip.innerHTML = '';
  for (const item of items) strip.appendChild(makeThumb(item));
  const add = document.createElement('button');
  add.className = 'thumb add';
  add.textContent = '+';
  add.title = 'Add photos';
  add.addEventListener('click', () => fileInput.click());
  strip.appendChild(add);
  updateStripMarks();
}
function appendThumb(item) {
  const strip = $('strip');
  strip.insertBefore(makeThumb(item), strip.querySelector('.thumb.add'));
  updateStripMarks();
}
function isEdited(e) {
  const g = e.geo || {};
  return TOOLS.some((t) => e.adj[t.k]) || (e.filter && e.filter.id !== 'none') ||
    g.rot || g.flipH || g.flipV || g.angle || !!g.crop || Object.keys(e.meta || {}).length > 0 || (e.heal || []).length > 0 || fxActive(e);
}
function updateStripMarks() {
  for (const uid of [...selected]) if (!byUid(uid)) selected.delete(uid);
  if (selMode && (!selected.size || !cur())) { selMode = false; selected.clear(); }
  for (const item of items) {
    const b = item.thumbEl;
    if (!b) continue;
    b.classList.toggle('current', item.uid === curUid);
    b.classList.toggle('compare', item.uid === compareUid);
    b.classList.toggle('sel', selMode && selected.has(item.uid));
    b.querySelectorAll('.tag, .dot-ed, .mark, .selc').forEach((x) => x.remove());
    if (selMode) { const s = document.createElement('span'); s.className = 'selc'; b.appendChild(s); }
    if (item.uid === curUid) { const t = document.createElement('span'); t.className = 'tag'; t.textContent = 'EDIT'; b.appendChild(t); }
    if (item.uid === compareUid) {
      const t = document.createElement('span'); t.className = 'tag';
      t.textContent = 'VS';
      if (item.uid !== curUid) b.appendChild(t);
    }
    if (isEdited(item.edits)) { const d = document.createElement('span'); d.className = 'dot-ed'; d.title = 'Edited'; b.appendChild(d); }
    if (item.mark) {
      const m = document.createElement('span');
      m.className = 'mark ' + item.mark;
      m.textContent = item.mark === 'needs' ? '🧀' : '✓';
      m.title = item.mark === 'needs' ? 'Needs cheese' : 'Pleased me';
      b.appendChild(m);
    }
  }
  $('stripHint').hidden = items.length < 2;
  $('stripHint').textContent = selMode
    ? `Tap to select · Adjust, Looks and Remove go to all ${selected.size} selected photos · Crop and Touch only to the one you see`
    : 'Tap to edit · double-tap for the menu · long press (or Ctrl+click) to select several';
  $('stripWrap').classList.toggle('selecting', selMode);
  $('selBar').hidden = !selMode;
  if (selMode) {
    const all = allSelected();
    $('selAllBtn').innerHTML = SEL_ICON(all) + `<span>${selected.size}</span>`;
    $('selAllBtn').title = all ? 'Unselect all (keep only the photo you see)' : 'Select all photos';
  }
  $('removeBtn').title = selMode && selected.size > 1 ? `Remove the ${selected.size} selected photos` : 'Remove this photo';
  const ci = cur();
  $('curName').textContent = ci ? (ci.name || 'Photo') : '';
  $('curName').title = ci ? (ci.name || '') : '';
  $('curPos').textContent = ci && items.length > 1 ? `${items.indexOf(ci) + 1} / ${items.length}` : '';
  $('allCount').textContent = items.length;
  showBlock($('autoSelBtn'), selMode && selected.size > 1 && !job);
  const pleased = items.filter((i) => i.mark === 'pleased').length;
  $('pleasedCount').textContent = pleased;
  $('pleasedSeg').hidden = !pleased;
  if (!pleased && exportScope === 'pleased') { exportScope = 'all'; setSegment($('scopeToggle'), 'scope', 'all'); }
  $('removeBtn').disabled = !items.length;
  const it = cur();
  $('markBtn').classList.toggle('active', !!(it && it.mark));
}
/* Multi-select: edits in Adjust and Looks (and Remove) go to all selected photos.
 * Start: long press (phone) or Ctrl+click (desktop) — selects that photo and the current one.
 * The current photo is always part of the selection; leaving it out moves "current" to another selected photo. */
let selMode = false;
const selected = new Set();
function targets() {
  const c = cur(); if (!c) return [];
  return selMode ? items.filter((i) => selected.has(i.uid)) : [c];
}
function startSelect(uid) {
  if (!cur()) return;
  selMode = true;
  selected.clear();
  selected.add(curUid);
  if (uid) selected.add(uid);
  if (navigator.vibrate) navigator.vibrate(15);
  updateStripMarks();
}
function endSelect() {
  selMode = false;
  selected.clear();
  updateStripMarks();
}
function toggleSel(uid) {
  if (!selected.has(uid)) { selected.add(uid); updateStripMarks(); return; }
  selected.delete(uid);
  if (!selected.size) { endSelect(); return; }
  if (uid === curUid) { selectItem(items.find((i) => selected.has(i.uid)).uid); return; }
  updateStripMarks();
}
function allSelected() { return items.length > 0 && items.every((i) => selected.has(i.uid)); }
$('selAllBtn').addEventListener('click', () => {
  if (allSelected()) { selected.clear(); selected.add(curUid); } else items.forEach((i) => selected.add(i.uid));
  updateStripMarks();
});
$('selCancelBtn').addEventListener('click', endSelect);
const SEL_ICON = (all) => '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/>' + (all ? '<path d="M7.8 12.3l2.9 2.9 5.5-6"/>' : '') + '</svg>';

// tap = edit this photo (in select mode: select it) · double-tap = menu · long press / Ctrl+click = select several
let thumbTap = { uid: null, timer: null }, longPress = null, suppressClick = false;
$('strip').addEventListener('pointerdown', (e) => {
  suppressClick = false; // a long press whose click never arrived must not swallow this tap
  const b = e.target.closest('.thumb'); if (!b || !b.dataset.uid) return;
  longPress = { uid: b.dataset.uid, x: e.clientX, y: e.clientY, timer: setTimeout(() => {
    suppressClick = true; longPress = null;
    if (!byUid(b.dataset.uid)) return;
    if (selMode) { if (navigator.vibrate) navigator.vibrate(15); toggleSel(b.dataset.uid); } else startSelect(b.dataset.uid);
  }, 500) };
});
$('strip').addEventListener('pointermove', (e) => {
  if (longPress && Math.hypot(e.clientX - longPress.x, e.clientY - longPress.y) > 8) { clearTimeout(longPress.timer); longPress = null; }
});
['pointerup', 'pointercancel'].forEach((ev) => $('strip').addEventListener(ev, () => { if (longPress) { clearTimeout(longPress.timer); longPress = null; } }));
$('strip').addEventListener('contextmenu', (e) => { if (e.target.closest('.thumb')) e.preventDefault(); });
$('strip').addEventListener('click', (e) => {
  const b = e.target.closest('.thumb');
  if (!b || !b.dataset.uid) return;
  if (suppressClick) { suppressClick = false; return; }
  const uid = b.dataset.uid;
  if (e.ctrlKey || e.metaKey) { // desktop: Ctrl+click starts the selection / adds or removes a photo
    if (thumbTap.timer) clearTimeout(thumbTap.timer);
    thumbTap = { uid: null, timer: null };
    if (selMode) toggleSel(uid); else startSelect(uid);
    return;
  }
  if (thumbTap.uid === uid && thumbTap.timer) {
    clearTimeout(thumbTap.timer); thumbTap = { uid: null, timer: null };
    openMarkMenu(uid);
    return;
  }
  if (thumbTap.timer) clearTimeout(thumbTap.timer);
  thumbTap = { uid, timer: setTimeout(() => {
    thumbTap = { uid: null, timer: null };
    if (!byUid(uid)) return;
    if (selMode) toggleSel(uid); else selectItem(uid);
  }, 260) };
});

/* Marks: needs cheese (clears itself on the next edit) · pleased me (stays) */
let markUid = null;
function openMarkMenu(uid) {
  markUid = uid;
  const it = byUid(uid); if (!it) return;
  $('markTitle').textContent = it.name || 'Photo';
  document.querySelectorAll('#markModal [data-mark]').forEach((b) => b.classList.toggle('active', (it.mark || '') === b.dataset.mark));
  const q = (a) => document.querySelector(`#markModal [data-act="${a}"]`);
  q('edit').hidden = uid === curUid;
  q('vs').hidden = uid === curUid;
  q('vs').innerHTML = compareUid === uid ? '⇆ Stop comparing (VS)' : '⇆ Compare (VS) <small>— then hold the photo</small>';
  const many = selMode && selected.has(uid) && selected.size > 1;
  q('remove').hidden = false;
  q('remove').textContent = many ? `Remove ${selected.size} selected photos` : 'Remove photo';
  openModal('markModal');
}
document.querySelectorAll('#markModal [data-act]').forEach((b) => b.addEventListener('click', () => {
  const uid = markUid, act = b.dataset.act;
  closeModal('markModal');
  const it = byUid(uid); if (!it) return;
  if (act === 'edit') selectItem(uid);
  else if (act === 'vs') { compareUid = compareUid === uid ? null : uid; updateStripMarks(); if (compareUid) toast('Hold the photo to compare', 1600); }
  else if (act === 'remove') {
    const list = selMode && selected.has(uid) && selected.size > 1 ? targets() : [it];
    setTimeout(() => askRemove(list), 0);
  }
}));
document.querySelectorAll('#markModal [data-mark]').forEach((b) => b.addEventListener('click', () => {
  const it = byUid(markUid);
  if (it) { it.mark = b.dataset.mark || null; updateStripMarks(); scheduleSave(); }
  closeModal('markModal');
}));
$('markBtn').addEventListener('click', () => { if (cur()) openMarkMenu(curUid); });

function selectItem(uid, force) {
  if (uid === curUid && !force) return;
  cropPortrait = null; // crop formats follow the new photo's orientation
  const prev = cur();
  if (prev && prev.uid !== uid && prev.fullBmp) { if (prev.fullBmp.close) prev.fullBmp.close(); prev.fullBmp = null; prev.fh = null; }
  curUid = uid;
  if (selMode) selected.add(uid); // the photo you edit is always part of the selection
  resetZoom();
  if (compareUid === uid) compareUid = null;
  updateStripMarks();
  syncPanels();
  renderInfo();
  updateFilterThumbs();
  updateNamePreview();
  requestRender();
  scheduleSave();
  const t = cur() && cur().thumbEl;
  if (t) t.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
}

const thumbTimers = new Map();
function scheduleThumb(item) {
  clearTimeout(thumbTimers.get(item.uid));
  thumbTimers.set(item.uid, setTimeout(() => updateThumb(item), 350));
}
function smallRender(item, editsOverride) {
  const edits = editsOverride || item.edits;
  const sm = healedSmall(item);
  const g = drawGeometry(sm, sm.width, sm.height, edits.geo);
  const ctx = g.getContext('2d');
  const d = ctx.getImageData(0, 0, g.width, g.height);
  processPixels(d.data, d.data, g.width, g.height, effectiveParams(edits), 0.4);
  applyEffects(item, edits, d.data, g.width, g.height, null, { w: g.width, h: g.height, ms: 512 }, false);
  ctx.putImageData(d, 0, 0);
  return g;
}
function updateThumb(item) {
  if (!item.thumbEl) return;
  const img = item.thumbEl.querySelector('img');
  if (img) img.src = smallRender(item).toDataURL('image/jpeg', 0.8);
}

/* =========================================================
 * Info box (camera data)
 * ======================================================= */
function fmtSize(b) { return b < 1048576 ? (b / 1024).toFixed(0) + ' KB' : (b / 1048576).toFixed(1) + ' MB'; }
function fmtExposure(t) { if (!t) return ''; return t >= 1 ? t.toFixed(1).replace(/\.0$/, '') + ' s' : '1/' + Math.round(1 / t) + ' s'; }
const WB = { 0: 'Auto', 1: 'Manual' };
function renderInfo() {
  const item = cur(), box = $('infoBox');
  if (!item) { box.innerHTML = ''; return; }
  const i = metaOf(item);
  const cam = [i.make && !(i.model || '').toLowerCase().startsWith((i.make || '').toLowerCase()) ? i.make : '', i.model].filter(Boolean).join(' ');
  const shot = [
    i.fnumber ? 'f/' + (+i.fnumber).toFixed(1).replace(/\.0$/, '') : '',
    fmtExposure(i.exposure),
    i.iso ? 'ISO ' + i.iso : '',
    i.focal ? Math.round(i.focal * 10) / 10 + ' mm' + (i.focal35 ? ' (' + i.focal35 + ' mm)' : '') : ''
  ].filter(Boolean).join(' · ');
  const d = Exif.parseDate(i.date);
  const basic = [
    d ? d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : '',
    item.w + '×' + item.h,
    fmtSize(item.file.size)
  ].filter(Boolean).join(' · ');
  const more = [];
  if (i.lens) more.push('Lens: <b>' + esc(i.lens) + '</b>');
  if (i.flash != null) more.push('Flash: <b>' + (i.flash & 1 ? 'fired' : 'off') + '</b>');
  if (i.wb != null) more.push('White balance: <b>' + (WB[i.wb] || i.wb) + '</b>');
  if (i.bias) more.push('Exposure comp.: <b>' + (i.bias > 0 ? '+' : '') + (Math.round(i.bias * 10) / 10) + ' EV</b>');
  if (i.gps) more.push('Location: <b>' + i.gps.lat.toFixed(5) + ', ' + i.gps.lon.toFixed(5) + '</b>' + (i.alt != null ? ' · ' + Math.round(i.alt) + ' m' : ''));
  if (i.artist) more.push('Artist: <b>' + esc(i.artist) + '</b>');
  if (i.copyright) more.push('Copyright: <b>' + esc(i.copyright) + '</b>');
  if (i.software) more.push('Software: <b>' + esc(i.software) + '</b>');
  more.push('File: <b>' + esc(item.name || '—') + '</b>');
  if (item.note) more.push(esc(item.note));
  more.push('<i>Double-tap this box to view and edit all metadata.</i>');
  const edited = Object.keys(item.edits.meta || {}).length;
  box.innerHTML =
    (cam || shot ? '<div><b>' + esc(cam || 'Camera') + '</b>' + (shot ? ' · ' + shot : '') + '</div>' : '<div><b>No camera data</b></div>') +
    '<div>' + basic + (edited ? ' · <b>metadata edited</b>' : '') + ' <button class="toggle" id="infoMore">more</button></div>' +
    '<div class="more">' + more.join('<br>') + '</div>';
  $('infoMore').addEventListener('click', () => {
    box.classList.toggle('open');
    $('infoMore').textContent = box.classList.contains('open') ? 'less' : 'more';
  });
  box.classList.remove('open');
}
/* =========================================================
 * Metadata editor (double-tap the info box)
 * ======================================================= */
// Effective metadata = original EXIF + per-photo overrides (null = removed)
function metaOf(item) {
  const out = Object.assign({}, item.info || {});
  const ov = (item.edits && item.edits.meta) || {};
  for (const k in ov) { if (ov[k] == null) delete out[k]; else out[k] = ov[k]; }
  return out;
}
const META_FIELDS = [
  { k: 'make', n: 'Camera make', t: 'text' },
  { k: 'model', n: 'Camera model', t: 'text' },
  { k: 'lens', n: 'Lens', t: 'text' },
  { k: 'date', n: 'Date taken', t: 'date' },
  { k: 'fnumber', n: 'Aperture', t: 'num', ph: 'e.g. 1.8' },
  { k: 'exposure', n: 'Shutter speed', t: 'exposure', ph: 'e.g. 1/120 or 2' },
  { k: 'iso', n: 'ISO', t: 'int', ph: 'e.g. 100' },
  { k: 'focal', n: 'Focal length (mm)', t: 'num', ph: 'e.g. 5.4' },
  { k: 'focal35', n: 'Focal length 35 mm equiv.', t: 'int', ph: 'e.g. 24' },
  { k: 'bias', n: 'Exposure comp. (EV)', t: 'num', ph: 'e.g. -0.7' },
  { k: 'flash', n: 'Flash', t: 'select', opts: [[0, 'Did not fire'], [1, 'Fired']] },
  { k: 'wb', n: 'White balance', t: 'select', opts: [[0, 'Auto'], [1, 'Manual']] },
  { k: 'gps', n: 'Location (GPS)', t: 'gps', ph: '52.52000, 13.40500' },
  { k: 'alt', n: 'Altitude (m)', t: 'num', ph: 'e.g. 34' },
  { k: 'description', n: 'Description', t: 'text' },
  { k: 'artist', n: 'Artist', t: 'text' },
  { k: 'copyright', n: 'Copyright', t: 'text' },
  { k: 'software', n: 'Software', t: 'text' }
];
function fmtMeta(f, v) {
  if (v == null || v === '') return '';
  switch (f.t) {
    case 'date': { const d = Exif.parseDate(v); return d ? d.toLocaleString([], { dateStyle: 'medium', timeStyle: 'medium' }) : v; }
    case 'num': return f.k === 'fnumber' ? 'f/' + (+v).toFixed(1).replace(/\.0$/, '') : String(Math.round(v * 100) / 100);
    case 'exposure': return fmtExposure(v);
    case 'select': { const o = f.opts.find((x) => x[0] === (f.k === 'flash' ? v & 1 : v)); return o ? o[1] : String(v); }
    case 'gps': return v.lat.toFixed(5) + ', ' + v.lon.toFixed(5);
    default: return String(v);
  }
}
function metaInputValue(f, v) {
  if (v == null) return '';
  switch (f.t) {
    case 'date': { const d = Exif.parseDate(v); return d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` : ''; }
    case 'exposure': return v < 1 ? '1/' + Math.round(1 / v) : String(v);
    case 'gps': return v.lat.toFixed(6) + ', ' + v.lon.toFixed(6);
    case 'select': return String(f.k === 'flash' ? v & 1 : v);
    default: return String(v);
  }
}
// Returns the parsed value, null (= remove) or undefined (= invalid)
function parseMeta(f, raw) {
  raw = String(raw).trim();
  if (!raw) return null;
  const num = (x) => parseFloat(String(x).replace(',', '.'));
  switch (f.t) {
    case 'date': { const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/); return m ? `${m[1]}:${m[2]}:${m[3]} ${m[4]}:${m[5]}:${m[6] || '00'}` : undefined; }
    case 'num': { const v = num(raw); return isFinite(v) ? v : undefined; }
    case 'int': { const v = Math.round(num(raw)); return isFinite(v) && v >= 0 ? v : undefined; }
    case 'exposure': {
      const m = raw.match(/^(\d+(?:[.,]\d+)?)\s*\/\s*(\d+(?:[.,]\d+)?)/);
      const v = m ? num(m[1]) / num(m[2]) : num(raw);
      return isFinite(v) && v > 0 ? v : undefined;
    }
    case 'select': return parseInt(raw, 10);
    case 'gps': {
      const m = raw.match(/(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)/);
      if (!m) return undefined;
      const lat = parseFloat(m[1]), lon = parseFloat(m[2]);
      return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : undefined;
    }
    default: return raw;
  }
}
let metaOpenKey = null;
function openMeta() {
  const it = cur(); if (!it) return;
  metaOpenKey = null;
  renderMeta();
  openModal('metaModal');
}
function renderMeta() {
  const it = cur(); if (!it) return;
  const m = metaOf(it), ov = it.edits.meta || {};
  $('metaFile').textContent = (it.name || 'Photo') + (it.seg ? '' : ' · no metadata in the original');
  const list = $('metaList');
  list.innerHTML = '';
  for (const f of META_FIELDS) {
    const row = document.createElement('div');
    row.className = 'meta-row';
    const txt = fmtMeta(f, m[f.k]);
    const edited = Object.prototype.hasOwnProperty.call(ov, f.k);
    row.innerHTML = `<div class="meta-head"><span class="lbl">${f.n}</span><span class="val${txt ? '' : ' empty'}">${txt ? esc(txt) : '—'}${edited ? '<span class="ed">EDITED</span>' : ''}</span>` +
      `<button class="icon" title="Edit"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg></button></div>`;
    row.querySelector('button').addEventListener('click', () => { metaOpenKey = metaOpenKey === f.k ? null : f.k; renderMeta(); });
    if (metaOpenKey === f.k) row.appendChild(metaEditor(f, m[f.k], edited));
    list.appendChild(row);
  }
}
function metaEditor(f, value, edited) {
  const box = document.createElement('div');
  box.className = 'meta-edit';
  let input;
  if (f.t === 'select') {
    input = document.createElement('select');
    input.innerHTML = '<option value="">— (none)</option>' + f.opts.map((o) => `<option value="${o[0]}">${o[1]}</option>`).join('');
  } else {
    input = document.createElement('input');
    input.type = f.t === 'date' ? 'datetime-local' : 'text';
    if (f.t === 'date') input.step = 1;
    if (['num', 'int', 'exposure'].includes(f.t)) input.inputMode = 'decimal';
    input.placeholder = f.ph || '';
  }
  input.value = metaInputValue(f, value);
  const row = document.createElement('div'); row.className = 'row'; row.appendChild(input);
  box.appendChild(row);
  if (f.t === 'gps') {
    const h = document.createElement('p'); h.className = 'hint';
    h.textContent = 'Latitude, longitude in decimal degrees — e.g. copied from a map app.';
    box.appendChild(h);
  }
  const acts = document.createElement('div'); acts.className = 'acts';
  const mk = (label, cls, fn) => { const b = document.createElement('button'); b.className = 'btn small ' + cls; b.textContent = label; b.addEventListener('click', fn); acts.appendChild(b); };
  const read = () => { const v = parseMeta(f, input.value); if (v === undefined) { toast('Please check the value — format not recognised.'); } return v; };
  mk('Save', '', () => { const v = read(); if (v !== undefined) setMeta(f.k, v, false); });
  if (items.length > 1) mk('Save for all photos', 'ghost', () => { const v = read(); if (v !== undefined) setMeta(f.k, v, true); });
  if (value != null) mk('Remove', 'ghost danger', () => setMeta(f.k, null, false));
  if (edited) mk('Back to original', 'ghost', () => setMeta(f.k, undefined, false));
  box.appendChild(acts);
  setTimeout(() => input.focus(), 30);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') acts.querySelector('.btn').click(); });
  return box;
}
// value: new value | null (remove from file) | undefined (drop the override)
function setMeta(key, value, all) {
  const targets = all ? items : [cur()];
  const changes = [];
  for (const it of targets) {
    const before = clone(it.edits);
    const meta = Object.assign({}, it.edits.meta || {});
    const orig = it.info ? it.info[key] : undefined;
    if (value === undefined || JSON.stringify(value) === JSON.stringify(orig == null ? null : orig)) delete meta[key];
    else meta[key] = value;
    it.edits.meta = meta;
    if (JSON.stringify(before) !== JSON.stringify(it.edits)) changes.push({ uid: it.uid, before, after: clone(it.edits) });
  }
  metaOpenKey = null;
  if (changes.length) { pushHistory(changes, all ? 'Metadata' : null); renderInfo(); updateNamePreview(); }
  renderMeta();
  if (all && changes.length) toast(`Applied to ${changes.length} photo${changes.length === 1 ? '' : 's'}`);
}
let infoTap = 0;
$('infoBox').addEventListener('click', (e) => {
  if (e.target.closest('.toggle')) return;
  const now = Date.now();
  if (now - infoTap < 350) { infoTap = 0; openMeta(); } else infoTap = now;
});

function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

/* =========================================================
 * History (undo / redo) — one entry may touch several photos
 * ======================================================= */
let pending = null; // { list: [{ uid, before }] } while a ruler is dragged (all selected photos)
function beginEdit() { if (cur() && !pending) pending = { list: targets().map((x) => ({ uid: x.uid, before: clone(x.edits) })) }; }
function endEdit() {
  if (!pending) return;
  const changes = [], others = [];
  for (const p of pending.list) {
    const x = byUid(p.uid);
    if (x && JSON.stringify(x.edits) !== JSON.stringify(p.before)) {
      changes.push({ uid: x.uid, before: p.before, after: clone(x.edits) });
      if (x.uid !== curUid) others.push(x);
    }
  }
  pending = null;
  if (changes.length) pushHistory(changes);
  if (others.length) afterEditChange(others); // thumbnails of the other selected photos
  requestRender();
}
// multi = also apply to the other selected photos (Adjust and Looks); fn(edits, item)
function editOnce(fn, multi) {
  const it = cur(); if (!it) return;
  const list = multi ? targets() : [it], changes = [];
  for (const x of list) {
    const before = clone(x.edits);
    fn(x.edits, x);
    if (JSON.stringify(before) !== JSON.stringify(x.edits)) changes.push({ uid: x.uid, before, after: clone(x.edits) });
  }
  if (changes.length) pushHistory(changes);
  afterEditChange(list);
}
// the photos a ruler move goes to: all selected ones, or the current photo
function eachTarget(fn) { for (const x of targets()) fn(x.edits, x); }
function dropEntryFrom(list, e) { const i = list.indexOf(e); if (i >= 0) list.splice(i, 1); }
function forgetEntry(e) {
  for (const c of e.changes) { const st = hist.per.get(c.uid); if (st) { dropEntryFrom(st.undo, e); dropEntryFrom(st.redo, e); } }
  dropEntryFrom(hist.all, e);
}
function pushHistory(changes, label) {
  for (const c of changes) { const it = byUid(c.uid); if (it && it.mark === 'needs') it.mark = null; }
  const entry = { changes, label: label || null };
  for (const c of changes) {
    const st = histStack(c.uid);
    st.redo.slice().forEach((e) => forgetEntry(e)); // a new edit ends the redo path of this photo
    st.undo.push(entry);
    while (st.undo.length > settings.undo) {
      const old = st.undo.shift();
      if (!old.changes.some((x) => { const t = hist.per.get(x.uid); return t && (t.undo.includes(old) || t.redo.includes(old)); })) dropEntryFrom(hist.all, old);
    }
  }
  hist.all.push(entry);
  while (hist.all.length > settings.undoTotal) forgetEntry(hist.all[0]);
  updateHistoryButtons();
  updateStripMarks();
  scheduleSave();
}
// Field-wise: only parts that still look like the other side are changed back, so newer
// edits on other photos survive when a shared step is undone.
function revertFields(ed, from, to) {
  for (const key of ['filter', 'geo', 'meta', 'auto', 'heal', 'fx']) {
    if (JSON.stringify(from[key]) !== JSON.stringify(to[key]) && JSON.stringify(ed[key]) === JSON.stringify(from[key])) ed[key] = clone(to[key]);
  }
  for (const t of TOOLS) {
    if (from.adj[t.k] !== to.adj[t.k] && ed.adj[t.k] === from.adj[t.k]) ed.adj[t.k] = to.adj[t.k];
  }
}
function applyHistory(dir) {
  const st = histStack(curUid);
  const e = dir === 'undo' ? st.undo[st.undo.length - 1] : st.redo[st.redo.length - 1];
  if (!e) return;
  const touched = [];
  for (const c of e.changes) {
    const it = byUid(c.uid); if (!it) continue;
    const ed = Object.assign(defaultEdits(), it.edits);
    if (dir === 'undo') revertFields(ed, c.after, c.before); else revertFields(ed, c.before, c.after);
    it.edits = ed;
    touched.push(it);
    const s2 = histStack(c.uid);
    if (dir === 'undo') { dropEntryFrom(s2.undo, e); s2.redo.push(e); } else { dropEntryFrom(s2.redo, e); s2.undo.push(e); }
  }
  if (touched.length > 1) toast(`${e.label || 'Change'} ${dir === 'undo' ? 'undone' : 'redone'} on ${touched.length} photos`, 4000);
  updateHistoryButtons();
  afterEditChange(touched);
  updateStripMarks();
  scheduleSave();
}
$('undoBtn').addEventListener('click', () => applyHistory('undo'));
$('redoBtn').addEventListener('click', () => applyHistory('redo'));
function updateHistoryButtons() {
  const st = curUid ? hist.per.get(curUid) : null;
  $('undoBtn').disabled = !st || !st.undo.length;
  $('redoBtn').disabled = !st || !st.redo.length;
}
function afterEditChange(touched) {
  for (const it of touched) { it.cmpKey = null; if (it.uid !== curUid) updateThumb(it); }
  renderInfo();
  if (!$('metaModal').hidden) renderMeta();
  if (touched.some((t) => t.uid === curUid)) { syncPanels(); updateFilterThumbs(); requestRender(); }
}

/* =========================================================
 * Copy / paste edits
 * ======================================================= */
$('copyBtn').addEventListener('click', (e) => {
  const it = cur(); if (!it) return;
  clipboard = clone(it.edits);
  try { localStorage.setItem('cheese-clipboard', JSON.stringify(clipboard)); } catch (e) { /* ignore */ }
  // Replace an image still in the system clipboard, so that Ctrl+V pastes these edits.
  // Ctrl+C with marked text: the browser copies that text itself.
  if (navigator.clipboard && navigator.clipboard.writeText && (e.isTrusted || !String(getSelection()))) {
    navigator.clipboard.writeText('Say Cheese edits').catch(() => { /* not allowed: ignore */ });
  }
  toast('Edits copied');
});
let pasteScope = 'one';
segment($('pasteScope'), 'scope', (s) => { pasteScope = s; });
$('pasteBtn').addEventListener('click', () => {
  if (!clipboard) {
    if (IS_DESKTOP) toast('Copy an image or the edits of a photo first'); else pasteImageFromClipboard();
    return;
  }
  pasteScope = items.length < 2 ? 'one' : selMode ? 'sel' : pasteScope === 'sel' ? 'one' : pasteScope;
  $('pasteSelBtn').hidden = !selMode;
  $('pasteSelBtn').textContent = `Selected (${selected.size})`;
  setSegment($('pasteScope'), 'scope', pasteScope);
  $('pasteScope').hidden = items.length < 2;
  $('pasteAutoRow').hidden = !clipboard.auto;
  // default: only the Adjust values
  $('pasteAdjOnly').checked = true;
  ['pasteAdj', 'pasteFilter', 'pasteGeo'].forEach((id) => { $(id).checked = false; });
  $('pasteAuto').checked = true;
  syncPasteParts();
  openModal('pasteModal');
});
// "Adjust values only" or the parts below — one excludes the other
function syncPasteParts() { $('pasteMore').classList.toggle('dim', $('pasteAdjOnly').checked); }
$('pasteAdjOnly').addEventListener('change', () => {
  if (!$('pasteAdjOnly').checked) { $('pasteAdj').checked = true; $('pasteFilter').checked = true; } // the earlier defaults
  else ['pasteAdj', 'pasteFilter', 'pasteGeo'].forEach((id) => { $(id).checked = false; });
  syncPasteParts();
});
['pasteAdj', 'pasteAuto', 'pasteFilter', 'pasteGeo'].forEach((id) => $(id).addEventListener('change', () => {
  if ($(id).checked) { $('pasteAdjOnly').checked = false; syncPasteParts(); }
}));
// the slider values exactly as shown in Adjust; look, effects, crop and marks of the photo stay
function pasteAdjValues(ed, adj) {
  ed.auto = null; // the numbers are now the photo's own
  if (!ed.filter.inAdj) ed.filter = Object.assign({}, ed.filter, { inAdj: true });
  for (const t of TOOLS) ed.adj[t.k] = clamp(Math.round(adj[t.k] || 0), t.min, t.max);
}
$('pasteApply').addEventListener('click', () => {
  const adjOnly = $('pasteAdjOnly').checked;
  const parts = { adj: $('pasteAdj').checked, filter: $('pasteFilter').checked, geo: $('pasteGeo').checked };
  const targets = pasteScope === 'sel' && selMode ? items.filter((i) => selected.has(i.uid)) : pasteScope === 'all' ? items : pasteScope === 'others' ? items.filter((i) => i.uid !== curUid) : [cur()];
  const changes = [];
  for (const it of targets.filter(Boolean)) {
    const before = clone(it.edits);
    const clip = Object.assign(defaultEdits(), clone(clipboard));
    const ed = it.edits;
    if (adjOnly) {
      pasteAdjValues(ed, clip.adj);
      if (JSON.stringify(before) !== JSON.stringify(it.edits)) changes.push({ uid: it.uid, before, after: clone(it.edits) });
      continue;
    }
    // own values from the source (Light & color) or kept from this photo
    const u = parts.adj ? userAdj(clip) : userAdj(ed);
    if (parts.filter) {
      ed.filter = Object.assign(clone(clip.filter), { inAdj: true });
      const cf = fxOf(clip); // effects on the whole photo go along, painted areas stay with their photo
      ed.fx = Object.assign(fxOf(ed), { blur: cf.blur, mosaic: cf.mosaic, grain: cf.grain, neg: cf.neg });
    }
    else if (!ed.filter.inAdj) { /* legacy */ ed.filter = Object.assign({}, ed.filter, { inAdj: true }); }
    if (clip.auto && $('pasteAuto').checked && findAuto(clip.auto.id)) {
      ed.auto = null; compose(ed, u);
      applyAuto(it, ed, clip.auto.id, clip.auto.strength); // re-analysed for this photo
    } else if (parts.adj) {
      ed.auto = clip.auto ? clone(clip.auto) : null;
      compose(ed, u);
    } else compose(ed, u);
    if (parts.geo) it.edits.geo = clone(clipboard.geo);
    if (JSON.stringify(before) !== JSON.stringify(it.edits)) changes.push({ uid: it.uid, before, after: clone(it.edits) });
  }
  closeModal('pasteModal');
  if (!changes.length) { toast('Nothing changed'); return; }
  pushHistory(changes, 'Paste');
  afterEditChange(changes.map((c) => byUid(c.uid)));
  const what = adjOnly ? 'Adjust values' : 'Edits';
  toast(changes.length === 1 ? what + ' pasted' : `${what} pasted to ${changes.length} photos`);
});

/* =========================================================
 * Pin & remove
 * ======================================================= */
function applyCropOrig() { $('cropOrigBtn').classList.toggle('on', !!settings.cropOrig); }
$('cropOrigBtn').addEventListener('pointerdown', (e) => e.stopPropagation());
$('cropOrigBtn').addEventListener('click', (e) => {
  e.stopPropagation();
  settings.cropOrig = !settings.cropOrig; saveSettings(); applyCropOrig();
  toast(settings.cropOrig ? 'Original is shown rotated & cropped like your edit' : 'Original is shown uncropped', 1800);
});
function applyPin() {
  $('stageWrap').classList.toggle('pinned', !!settings.pinned && !wideOn);
  $('pinBtn').classList.toggle('active', !!settings.pinned);
  setTimeout(layoutCrop, 50);
}
$('pinBtn').addEventListener('click', () => { settings.pinned = !settings.pinned; saveSettings(); applyPin(); });

$('removeBtn').addEventListener('click', () => { if (cur()) askRemove(targets()); });
function askRemove(list) {
  list = list.filter(Boolean);
  if (!list.length) return;
  const q = list.length === 1 ? `Remove "${list[0].name || 'this photo'}" from the session?` : `Remove the ${list.length} selected photos from the session?`;
  if (confirm(q)) removeItems(list);
}
function removeItems(list) {
  const c = cur();
  let idx = c ? items.indexOf(c) : 0;
  const gone = new Set(list.map((x) => x.uid));
  if (c && gone.has(c.uid)) { // the next photo that stays, else the one before
    const rest = items.filter((x) => !gone.has(x.uid));
    const after = items.slice(idx).find((x) => !gone.has(x.uid));
    idx = after ? rest.indexOf(after) : rest.length - 1;
  }
  for (const it of list) {
    const i = items.indexOf(it); if (i < 0) continue;
    items.splice(i, 1);
    const li = previewLRU.indexOf(it); if (li >= 0) previewLRU.splice(li, 1);
    DB.del('files', it.uid).catch(() => {});
    if (compareUid === it.uid) compareUid = null;
    selected.delete(it.uid);
    const st = hist.per.get(it.uid);
    if (st) { [...st.undo, ...st.redo].forEach((e) => { e.changes = e.changes.filter((x) => x.uid !== it.uid); if (!e.changes.length) dropEntryFrom(hist.all, e); }); hist.per.delete(it.uid); }
  }
  if (selMode) { selMode = false; selected.clear(); }
  if (!items.length) {
    if (sessionId) DB.del('sessions', sessionId).catch(() => {});
    items = []; curUid = null; sessionId = null; histReset();
    $('strip').innerHTML = '';
    showStart();
    return;
  }
  const keepUid = c && !gone.has(c.uid) ? c.uid : items[Math.max(0, Math.min(idx, items.length - 1))].uid;
  curUid = null;
  renderStrip();
  items.forEach(updateThumb);
  selectItem(keepUid, true);
  if (list.length > 1) toast(`${list.length} photos removed`);
}

/* =========================================================
 * Tabs
 * ======================================================= */
$('tabs').addEventListener('click', (e) => {
  const b = e.target.closest('.tab');
  if (!b) return;
  setTab(b.dataset.tab);
});
function setTab(t) {
  const wasCrop = tab === 'crop';
  tab = t;
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === t));
  ['adjust', 'filters', 'crop', 'magic'].forEach((p) => { $('panel-' + p).hidden = p !== t; });
  stage.classList.toggle('magic-mode', t === 'magic');
  if (t === 'adjust') updateScopes();
  if (t !== 'magic') clearMagicLayer();
  $('cropOverlay').hidden = t !== 'crop';
  if (t === 'crop') resetZoom();
  if (t === 'filters') updateFilterThumbs();
  requestAnimationFrame(() => Ruler.redrawAll());
  if (wasCrop !== (t === 'crop')) requestRender();
}

/* =========================================================
 * Adjust panel
 * ======================================================= */
const adjRuler = new Ruler($('adjRuler'), {
  onStart: beginEdit,
  onChange: (v) => { if (!cur()) return; eachTarget((ed) => { ed.adj[adjTool] = v; }); $('adjValue').textContent = fmtSigned(v); updateChipDots(); requestRender(); },
  onEnd: endEdit
});
const TOOL_HINTS = {
  exposure: 'Brightens or darkens the whole photo — pure black and white stay as they are.',
  contrast: 'Difference between dark and bright: more = punchier, less = softer and flatter.',
  highlights: 'Changes only the bright areas — negative brings back detail in sky, clouds and lights.',
  shadows: 'Changes only the dark areas — positive reveals detail hidden in shadows.',
  saturation: 'Makes all colours stronger or weaker evenly (−100 = black & white).',
  vibrance: 'Smart saturation: boosts dull colours most and goes easy on skin tones.',
  temperature: 'Warmer (yellow) or cooler (blue) light — fixes colour casts.',
  tint: 'Green ↔ magenta — fixes casts from fluorescent light or shade.',
  fade: 'Lifts the blacks for a soft, matte film look.',
  sharpness: 'Crisper edges and fine detail — keep it low for portraits and night photos.',
  vignette: 'Darkens (+) or brightens (−) the edges to draw the eye to the middle.'
};
function fmtSigned(v) { return v > 0 ? '+' + v : String(v); }
function buildChips() {
  const c = $('adjChips');
  c.innerHTML = '';
  for (const t of TOOLS) {
    const b = document.createElement('button');
    b.className = 'chip'; b.dataset.k = t.k; b.textContent = t.n;
    c.appendChild(b);
  }
  c.addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    adjTool = b.dataset.k;
    syncAdjust();
  });
}
// while holding to compare, Adjust shows the values of the original (all 0) or of the VS photo
let altAdj = null;
function showAltAdj(adj, label) {
  if (adj === undefined) { if (!altAdj) return; altAdj = null; $('panel-adjust').classList.remove('alt-vals'); syncAdjust(); return; }
  altAdj = adj || {};
  $('panel-adjust').classList.add('alt-vals');
  adjRuler.setValue(altAdj[adjTool] || 0);
  $('adjValue').textContent = fmtSigned(adjRuler.value);
  $('adjHintText').textContent = 'Values of ' + label;
  updateChipDots();
}
function updateChipDots() {
  const it = cur();
  $('adjChips').querySelectorAll('.chip').forEach((b) => {
    b.classList.toggle('active', b.dataset.k === adjTool);
    const v = altAdj ? altAdj[b.dataset.k] || 0 : it ? it.edits.adj[b.dataset.k] : 0;
    let cv = b.querySelector('.cv');
    if (v && !cv) { cv = document.createElement('span'); cv.className = 'cv'; b.appendChild(cv); }
    if (v) cv.textContent = fmtSigned(v);
    else if (cv) cv.remove();
  });
}
function syncAdjust() {
  if (altAdj) return; // comparing: hideAlt syncs again
  const it = cur();
  const t = TOOLS.find((x) => x.k === adjTool);
  adjRuler.setRange(t.min, t.max, 0);
  adjRuler.setValue(it ? it.edits.adj[adjTool] : 0);
  $('adjLabel').textContent = t.n;
  $('adjHintText').textContent = TOOL_HINTS[t.k] || '';
  $('adjValue').textContent = fmtSigned(adjRuler.value);
  updateChipDots();
}
$('adjLabel').addEventListener('click', () => adjRuler.reset());
// Reset all sliders to 0: also drop the auto profile and the look's slider part (otherwise e.g. a look's Saturation stays)
$('resetAdjBtn').addEventListener('click', () => editOnce((ed) => { ed.auto = null; ed.filter = { id: 'none', strength: 100, inAdj: true }; compose(ed, {}); }, true));

/* =========================================================
 * Auto profiles — analyse each photo, then set the sliders
 * ======================================================= */
// Smart Auto (0.11.0): every profile runs the same analysis and only adds its own character.
// wb: how much of a colour cast is removed · warm: extra warmth · exp: exposure bias · maxExp: brightening limit
// sh/hl: shadow lift / highlight recovery factor · con/vib/sat: extra contrast / vibrance / saturation
// sharp/vig: base sharpening / vignette · mood: 'force' = always keep and boost warm golden light, 'off' = never
// skin: skin brightness target · bright: keep bright scenes bright (snow, paper)
// cool: how much of a warm cast is removed (most people like photos a bit warm); a slight one is always kept:
// outdoors in the shade the near-neutral areas are often sand, wood or tarps, which are beige for real
const AUTO_PROFILES = [
  { id: 'auto', name: 'Auto', warm: 10, vib: 4, sat: 3, cool: 0.6 },
  { id: 'sunny', name: 'Sunny', hl: 1.1, con: 4, vib: 5 },
  { id: 'cloudy', name: 'Cloudy', warm: 8, con: 6, vib: 8 },
  { id: 'indoor', name: 'Indoor', sh: 1.2, sharp: 6 },
  { id: 'lamp', name: 'Indoor + Lamp', wb: 0.6, warm: 4, sharp: 6 },
  { id: 'food', name: 'Food', warm: 6, exp: 4, vib: 10, con: 4, sharp: 12, vig: 8 },
  { id: 'portrait', name: 'Portrait', skin: 0.46, vib: -4, sharp: 4, vig: 6 },
  { id: 'night', name: 'Night', wb: 0.5, exp: -8, maxExp: 25, sh: 0.6, hl: 1.3, sharp: 3, mood: 'off' },
  { id: 'backlight', name: 'Backlight', sh: 1.8, hl: 1.3 },
  { id: 'sunset', name: 'Sunset', mood: 'force' },
  { id: 'nature', name: 'Nature', con: 5, vib: 12, sharp: 12 },
  { id: 'snow', name: 'Snow & Beach', exp: 10, bright: 1, mood: 'off' },
  { id: 'city', name: 'City', con: 8, vib: -2, sharp: 14 },
  { id: 'document', name: 'Document', exp: 20, con: 20, sat: -10, sh: 1.5, sharp: 25, bright: 1, mood: 'off' }
];
const AUTO_KEYS = ['exposure', 'contrast', 'highlights', 'shadows', 'saturation', 'vibrance', 'temperature', 'tint', 'sharpness', 'vignette'];
let ownAutos = [];
try { ownAutos = JSON.parse(localStorage.getItem('cheese-autoprofiles') || '[]'); } catch (e) { ownAutos = []; }
function saveOwnAutos() { try { localStorage.setItem('cheese-autoprofiles', JSON.stringify(ownAutos)); } catch (e) { /* ignore */ } }
const findAuto = (id) => AUTO_PROFILES.find((p) => p.id === id) || ownAutos.find((p) => p.id === id) || null;
function nextCheeseName() {
  let n = 0;
  for (const x of [...ownFilters, ...ownAutos]) { const m = /^Cheese (\d+)$/.exec(x.name); if (m) n = Math.max(n, +m[1]); }
  return 'Cheese ' + pad(n + 1);
}

// Light and colour statistics of RGBA pixels
function autoStats(d) {
  const n = Math.max(1, d.length / 4);
  const hist = new Uint32Array(256);
  const L = new Float32Array(n), S = new Float32Array(n);
  let sumL = 0, sumSat = 0, clipHi = 0, clipLo = 0, green = 0, brightNeutral = 0, warmBright = 0, blueSky = 0;
  for (let i = 0, k = 0; i < d.length; i += 4, k++) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b, mx = Math.max(r, g, b), mn = Math.min(r, g, b), s = mx - mn;
    L[k] = l; S[k] = s; sumL += l; sumSat += s;
    hist[Math.min(255, (l * 255) | 0)]++;
    if (mx >= 0.985) clipHi++;
    if (mx <= 0.02) clipLo++;
    if (g > r * 1.08 && g > b * 1.02 && s > 0.1) green++;
    if (l > 0.7 && s < 0.12) brightNeutral++;
    if (l > 0.6 && r > b * 1.5 && s > 0.25) warmBright++;           // sunset sky, golden light
    if (l > 0.45 && b > r * 1.15 && b >= g && s > 0.08) blueSky++;   // blue sky
  }
  const pct = (q) => { let a = 0; for (let i = 0; i < 256; i++) { a += hist[i]; if (a >= q * n) return i / 255; } return 1; };
  // neutral reference: the brighter half of the low-saturation pixels (white-patch-ish)
  const neu = [];
  for (let k = 0; k < n; k++) if (S[k] < 0.14 && L[k] > 0.3 && L[k] < 0.96) neu.push(k);
  neu.sort((a, b) => L[b] - L[a]);
  const take = neu.slice(0, Math.max(1, neu.length >> 1));
  let nr = 0, ng = 0, nb = 0;
  for (const k of take) { nr += d[k * 4]; ng += d[k * 4 + 1]; nb += d[k * 4 + 2]; }
  const neutralFrac = neu.length / n;
  const neutral = neutralFrac > 0.01 ? { r: nr / take.length / 255, g: ng / take.length / 255, b: nb / take.length / 255 } : null;
  // skin, checked after removing the neutral cast, so a yellow lamp or a beige tarp is not taken for skin
  const kr = neutral ? neutral.g / Math.max(0.01, neutral.r) : 1, kb = neutral ? neutral.g / Math.max(0.01, neutral.b) : 1;
  const skinL = [];
  let skinClip = 0;
  for (let k = 0; k < n; k++) {
    const i = k * 4, R = d[i] * kr, G = d[i + 1], B = d[i + 2] * kb;
    if (!(R > 50 && R > G && G > B)) continue;
    const mx = R, mn = B, sat = (mx - mn) / 255;
    const hue = 60 * ((G - B) / (mx - mn));
    const rg = R / Math.max(1, G);
    if (hue >= 4 && hue <= 32 && sat > 0.15 && sat < 0.55 && rg > 1.08 && rg < 1.7 && L[k] > 0.08 && L[k] < 0.85) {
      skinL.push(L[k]);
      if (Math.max(d[i], d[i + 1], d[i + 2]) >= 250) skinClip++;
    }
  }
  skinL.sort((a, b) => a - b);
  const sq = (q) => skinL.length ? skinL[Math.min(skinL.length - 1, Math.floor(skinL.length * q))] : null;
  return {
    p1: pct(0.01), p5: pct(0.05), p25: pct(0.25), p50: pct(0.5), p75: pct(0.75), p95: pct(0.95), p99: pct(0.99),
    mean: sumL / n, sat: sumSat / n, clipHi: clipHi / n, clipLo: clipLo / n,
    neutral, cast: neutral, green: green / n, brightNeutral: brightNeutral / n,
    warmBright: warmBright / n, blueSky: blueSky / n,
    skin: skinL.length / n, skinMed: sq(0.5), skinP90: sq(0.9), skinP98: sq(0.98), skinClip: skinL.length ? skinClip / skinL.length : 0
  };
}

// Statistics of the (cropped, cleaned-up) photo, from its small copy
function analyze(item) {
  const key = JSON.stringify(item.edits.geo) + healKey(item);
  if (item.anaKey === key) return item.ana;
  const sm = healedSmall(item);
  const g = drawGeometry(sm, sm.width, sm.height, item.edits.geo);
  const img = g.getContext('2d').getImageData(0, 0, g.width, g.height);
  item.ana = autoStats(img.data);
  item.ana.pix = img; // kept to check the result
  item.anaKey = key;
  return item.ana;
}

// tone curve of the exposure slider, and the exposure that moves brightness `from` to `to`
const expCurve = (L, e) => { const m = Math.pow(2, (e / 100) * 1.5); return (L * m) / (1 + (m - 1) * L); };
const expFor = (from, to) => { from = clamp(from, 0.02, 0.98); to = clamp(to, 0.02, 0.98); return (Math.log2((to * (1 - from)) / (from * (1 - to))) / 1.5) * 100; };

// Full-strength slider values for a built-in profile
function computeAuto(pr, st, info) {
  const P = Object.assign({ wb: 1, warm: 0, exp: 0, sh: 1, hl: 1, con: 0, vib: 0, sat: 0, sharp: 8, vig: 0, skin: 0.42, cool: 1 }, pr);
  const a = { exposure: 0, contrast: 0, highlights: 0, shadows: 0, saturation: 0, vibrance: 0, temperature: 0, tint: 0, sharpness: 0, vignette: 0 };
  // golden light / sunset: keep it, and (like a photographer would) make it a bit stronger
  const dt = Exif.parseDate(info && info.date), hour = dt ? dt.getHours() : -1;
  let mood = clamp((st.warmBright - 0.03) / 0.06, 0, 1);
  if (mood < 0.6 && st.warmBright > 0.02 && (hour >= 17 && hour <= 21 || hour >= 5 && hour <= 7)) mood = 0.6; // evening / morning light
  mood *= clamp(1 - st.blueSky * 4, 0, 1); // a colourful tent under a blue sky is no sunset
  if (P.mood === 'force') mood = Math.max(mood, 0.8);
  if (P.mood === 'off') mood = 0;
  // 1. white balance from bright near-neutral areas — partly, so the light keeps its character
  if (st.neutral && mood < 0.5) {
    const c = st.neutral, k = P.wb * (1 - mood);
    let t = clamp(((c.b - c.r) / (0.2 * (c.r + c.b))) * 100, -50, 50) * 0.7 * k;
    const A = c.r * (1 + 0.2 * t / 100);
    let ti = clamp(((c.g - A) / (0.04 * A + 0.12 * c.g)) * 100, -25, 25) * 0.4 * k;
    if (st.green > 0.2) ti *= 0.5; // lots of grass/trees: green is real, not a cast
    if (st.blueSky > 0.15) { t = Math.min(t, 0); ti = 0; } // a blue sky is meant to be blue, don't warm it away
    if (t < 0) t = Math.min(0, t + 12) * P.cool;
    if (Math.abs(t) > 3) a.temperature = t;
    if (Math.abs(ti) > 5) a.tint = ti;
  }
  a.temperature += P.warm + 22 * mood;
  // 2. exposure: faces first, otherwise the mid-tones; dark silhouettes against a bright sky stay dark
  const silhouette = st.p95 > 0.7 && st.p50 < 0.22 && st.warmBright + st.clipHi > 0.05;
  const under = !silhouette && st.p50 < 0.16 && st.p95 < 0.65;
  const hasSkin = st.skin > 0.02 && st.skinMed != null && !silhouette; // faces large enough to matter
  let exp = 0;
  if (hasSkin) {
    if (st.skinMed < P.skin - 0.04) exp = expFor(st.skinMed, P.skin) * 0.5;
    else if (st.skinMed > 0.72) exp = expFor(st.skinMed, 0.65) * 0.8;
  } else {
    const mid = 0.5 * st.p50 + 0.5 * (st.p25 + st.p75) / 2;
    if (under) exp = expFor(st.p50, 0.24);
    else if (mid < 0.38 && !silhouette) exp = expFor(mid, 0.42) * 0.6;
    else if (mid < 0.5 && !silhouette) exp = expFor(mid, 0.53) * 0.5;
    if (st.blueSky > 0.2 && st.p99 < 0.9 && st.clipHi < 0.01) exp = Math.max(exp, Math.min(12, expFor(st.p99, 0.92) * 0.5)); // sunny sky photos stay bright
    else if (mid > 0.72 && !P.bright) exp = expFor(mid, 0.64) * 0.8;
  }
  exp += P.exp + 4 * mood;
  let maxExp = P.maxExp != null ? P.maxExp : under ? 60 : silhouette || mood > 0.5 ? 15 : 35;
  if (hasSkin && st.skinP98 < 0.82) maxExp = Math.min(maxExp, Math.max(0, expFor(st.skinP98, 0.82))); // bright spots on skin must not burn out
  a.exposure = clamp(exp, -40, maxExp);
  // 3. highlights only where larger areas burn out — gently, a bright sky should stay bright
  const p99 = expCurve(st.p99, a.exposure);
  if (st.clipHi > 0.004 || p99 > 0.97) {
    let hl = clamp((st.clipHi * 800 + Math.max(0, p99 - 0.97) * 200) * P.hl, 0, under ? 45 : 30);
    if (st.blueSky > 0.12 && st.clipHi < 0.02) hl = Math.min(hl, 15);
    hl = hl * (1 - mood) + Math.min(hl, 15) * mood; // the sun belongs to a sunset
    a.highlights = -hl;
  }
  // shadows when the dark part is crushed, and for faces in the shade
  const p5 = expCurve(st.p5, a.exposure), p25 = expCurve(st.p25, a.exposure);
  let sh = 0;
  if (p5 < 0.05) sh += (0.05 - p5) * 400;
  if (p25 < 0.2) sh += (0.2 - p25) * 220;
  if (hasSkin && st.skinMed < 0.35) sh += (0.35 - st.skinMed) * 120;
  if (silhouette) sh *= 0.5;
  a.shadows = clamp(sh * P.sh, 0, under || P.sh > 1 ? 65 : 50);
  // 4. contrast: flat photos get some; pulling highlights and lifting shadows is balanced so no grey veil appears
  const spread = expCurve(st.p95, a.exposure) - p5;
  if (spread < 0.6) a.contrast = clamp((0.62 - spread) * 60, 0, 15);
  a.contrast += Math.max(0, -a.highlights - 10) * 0.2 + Math.max(0, a.shadows - 20) * 0.1 + P.con + 8 * mood;
  // 5. colour: lift dull photos, tame very colourful ones, a blue sky gets a little more blue
  if (st.sat < 0.1) a.vibrance = clamp((0.13 - st.sat) * 200, 0, 15);
  else if (st.sat > 0.3 && mood < 0.5) a.vibrance = -clamp((st.sat - 0.3) * 80, 0, 12);
  if (st.blueSky > 0.1) a.vibrance += 6;
  a.vibrance += P.vib + 14 * mood;
  a.saturation = P.sat + 8 * mood;
  if (st.skin > 0.05) { // no red faces: limit extra warmth and colour, the profile's own part stays
    a.vibrance = Math.min(a.vibrance, Math.max(4, P.vib + 4));
    if (mood < 0.5) a.temperature = Math.min(a.temperature, P.warm + Math.max(0, (a.temperature - P.warm) * 0.5));
  }
  // 6. sharpening depends on noise (ISO)
  const iso = (info && info.iso) || 0;
  a.sharpness = iso >= 3200 ? 3 : iso >= 1600 ? Math.min(P.sharp, 5) : iso >= 800 ? Math.min(P.sharp, 6) : P.sharp;
  a.vignette = P.vig;
  for (const k in a) a[k] = Math.round(a[k]);
  // 7. check the result on the small copy: no burnt skin, no new large burnt areas
  if (st.pix) {
    for (let it = 0; it < 3; it++) {
      const v = autoCheck(st.pix, a);
      if (a.exposure > 0 && hasSkin && (v.skinClip > 0.02 || (v.skinP98 != null && v.skinP98 > 0.86))) { a.exposure = Math.max(0, a.exposure - 5); continue; }
      if (a.exposure > 0 && v.clipHi > st.clipHi + 0.02) { a.exposure = Math.max(0, a.exposure - 5); continue; }
      break;
    }
  }
  return a;
}
function autoCheck(img, adj) {
  const d = new Uint8ClampedArray(img.data);
  const p = { mono: 0, sepia: 0, splitSh: null, splitHi: null };
  for (const t of TOOLS) p[t.k] = adj[t.k] || 0;
  p.sharpness = 0; p.vignette = 0;
  processPixels(d, d, img.width, img.height, p, 0.4);
  return autoStats(d);
}

// Which profile fits? (camera data + image statistics) — only a suggestion
function suggestAuto(item) {
  const st = analyze(item), i = metaOf(item);
  const d = Exif.parseDate(i.date), hour = d ? d.getHours() : -1;
  const warmCast = st.cast ? st.cast.r / Math.max(0.01, st.cast.b) : 1;
  if ((i.iso || 0) >= 1600 || (i.exposure >= 1 / 15 && st.mean < 0.3) || (st.mean < 0.18 && hour >= 0 && (hour >= 20 || hour < 6))) return 'night';
  if (st.brightNeutral > 0.45 && st.mean > 0.55 && st.sat < 0.15) return 'document';
  if (st.blueSky < 0.1 && (st.warmBright > 0.06 || (hour >= 16 && hour <= 21 && warmCast > 1.3 && st.sat > 0.25))) return 'sunset';
  if (st.clipHi > 0.04 && st.p25 < 0.2) return 'backlight';
  if (st.skin > 0.15) return 'portrait';
  if (i.flash != null && i.flash & 1) return 'indoor';
  if (warmCast > 1.45 && st.mean < 0.5) return 'lamp';
  if (st.brightNeutral > 0.3 && st.mean > 0.55) return 'snow';
  if (st.green > 0.3) return 'nature';
  if ((i.iso || 999) <= 100 && st.mean > 0.42) return 'sunny';
  if (warmCast < 0.95 && st.sat < 0.2) return 'cloudy';
  return 'auto';
}

// What profile `id` (built-in or own) adds to the sliders of `item`
function autoContribution(item, id) {
  const p = findAuto(id);
  if (!p) return null;
  const base = p.base ? findAuto(p.base) : p;
  if (!base) return null;
  return { vals: computeAuto(base, analyze(item), metaOf(item)), offs: p.offs ? clone(p.offs) : {}, strength: p.base ? p.strength : 100 };
}
// Sliders = your own values + filter part + auto part. These helpers keep the parts apart.
function filterPart(ed) {
  const out = {};
  if (!ed.filter || !ed.filter.inAdj) return out;
  const f = findFilter(ed.filter.id).p, s = ed.filter.strength / 100;
  for (const t of TOOLS) if (f[t.k]) out[t.k] = Math.round(f[t.k] * s); // whole numbers: your own values never drift
  return out;
}
function autoPart(ed) {
  const out = {}, a = ed.auto;
  if (!a) return out;
  for (const k of AUTO_KEYS) out[k] = Math.round((a.vals[k] || 0) * a.strength / 100) + (a.offs[k] || 0);
  return out;
}
function userAdj(ed) {
  const fp = filterPart(ed), ap = autoPart(ed), u = {};
  for (const t of TOOLS) u[t.k] = ed.adj[t.k] - (fp[t.k] || 0) - (ap[t.k] || 0);
  return u;
}
function compose(ed, user) {
  const fp = filterPart(ed), ap = autoPart(ed);
  for (const t of TOOLS) ed.adj[t.k] = clamp(Math.round((user[t.k] || 0) + (fp[t.k] || 0) + (ap[t.k] || 0)), t.min, t.max);
}
function removeAuto(ed) {
  if (!ed.auto) return;
  const u = userAdj(ed); ed.auto = null; compose(ed, u);
}
function applyAuto(item, ed, id, strength) {
  const u = userAdj(ed);
  ed.auto = null;
  const c = autoContribution(item, id);
  if (c) ed.auto = { id, strength: strength != null ? strength : c.strength, vals: c.vals, offs: c.offs };
  compose(ed, u);
}
function setAutoStrength(ed, s) {
  if (!ed.auto) return;
  const u = userAdj(ed); ed.auto.strength = s; compose(ed, u);
}
function setFilter(ed, id, strength = 100) {
  const u = userAdj(ed);
  ed.filter = { id, strength, inAdj: true };
  compose(ed, u);
}
function setFilterStrength(ed, s) {
  const u = userAdj(ed);
  ed.filter = Object.assign({}, ed.filter, { strength: s });
  if (!ed.filter.inAdj) { ed.filter.inAdj = true; } // legacy edits: move the slider part into the sliders now
  compose(ed, u);
}

function buildAutoChips() {
  const box = $('autoChips');
  box.innerHTML = '';
  for (const p of [...AUTO_PROFILES, ...ownAutos]) {
    const b = document.createElement('button');
    b.className = 'chip' + (p.base ? ' own' : '');
    b.dataset.id = p.id;
    b.textContent = p.name;
    box.appendChild(b);
  }
}
$('autoChips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  const it = cur(); if (!it) return;
  const id = b.dataset.id;
  const off = !!(it.edits.auto && it.edits.auto.id === id); // the photo you see decides: on or off for all selected
  editOnce((ed, x) => { if (off) removeAuto(ed); else if (!(ed.auto && ed.auto.id === id)) applyAuto(x, ed, id); }, true);
});
const autoRuler = new Ruler($('autoStrengthRuler'), {
  min: 0, max: 150, def: 100, label: 50,
  onStart: beginEdit,
  onChange: (v) => { const it = cur(); if (!it || !it.edits.auto) return; eachTarget((ed) => setAutoStrength(ed, v)); $('autoStrengthValue').textContent = v; syncAdjust(); requestRender(); },
  onEnd: endEdit
});
$('autoStrengthLabel').addEventListener('click', () => autoRuler.reset());
function syncAuto() {
  const it = cur(); if (!it) return;
  const a = it.edits.auto;
  let sug = null;
  try { sug = suggestAuto(it); } catch (e) { sug = null; }
  $('autoChips').querySelectorAll('.chip').forEach((b) => {
    b.classList.toggle('active', !!a && a.id === b.dataset.id);
    b.classList.toggle('suggested', b.dataset.id === sug);
    b.title = b.dataset.id === sug ? 'Suggested for this photo' : '';
  });
  const sp = findAuto(sug);
  $('autoHint').textContent = sp ? 'suggested: ' + sp.name + ' (tap)' : 'analyses each photo — pick what fits';
  $('autoHint').dataset.id = sp ? sp.id : '';
  showBlock($('autoControls'), !!a);
  if (a) {
    autoRuler.setValue(a.strength);
    $('autoStrengthValue').textContent = a.strength;
    $('autoDeleteBtn').hidden = !(findAuto(a.id) || {}).base;
  }
  showBlock($('autoSelBtn'), selMode && selected.size > 1 && !job);
}
try { if (localStorage.getItem('cheese-auto-open') === '0') $('autoBox').open = false; } catch (e) { /* ignore */ }
$('autoBox').addEventListener('toggle', () => {
  try { localStorage.setItem('cheese-auto-open', $('autoBox').open ? '1' : '0'); } catch (e) { /* ignore */ }
  requestAnimationFrame(() => Ruler.redrawAll());
});
$('autoHint').addEventListener('click', (e) => {
  if ($('autoBox').open) e.preventDefault(); // tapping the hint applies the suggestion instead of folding
  const id = $('autoHint').dataset.id, it = cur();
  if (id && it && !(it.edits.auto && it.edits.auto.id === id)) editOnce((ed, x) => { if (!(ed.auto && ed.auto.id === id)) applyAuto(x, ed, id); }, true);
});
// Suggested on all selected: every selected photo gets its own suggested profile. Runs in small portions with a
// progress bar; Cancel takes back everything (also the photos that were already done).
$('autoSelBtn').addEventListener('click', () => { if (!job && selMode) autoOnList(targets()); });
async function autoOnList(list) {
  list = list.slice();
  const N = list.length, changes = [], count = {};
  job = { cancel: false };
  showBlock($('autoSelBtn'), false);
  showBusy(true);
  loadUI(`Auto: 0 / ${N} photos`, 0, N);
  let t0 = performance.now();
  for (let i = 0; i < N; i++) {
    if (job.cancel) break;
    const x = list[i];
    if (!byUid(x.uid)) continue; // removed meanwhile
    let id = 'auto';
    try { id = suggestAuto(x) || 'auto'; } catch (e) { id = 'auto'; }
    const before = clone(x.edits);
    applyAuto(x, x.edits, id);
    count[id] = (count[id] || 0) + 1;
    if (JSON.stringify(before) !== JSON.stringify(x.edits)) changes.push({ uid: x.uid, before, after: clone(x.edits) });
    if (performance.now() - t0 > 30) { // let the app breathe and show progress
      loadUI(`Auto: ${i + 1} / ${N} photos`, i + 1, N);
      await pause(0);
      t0 = performance.now();
    }
  }
  const cancelled = job.cancel;
  if (cancelled) for (const c of changes) { const x = byUid(c.uid); if (x) x.edits = c.before; }
  job = null;
  loadUI(null);
  showBusy(false);
  if (cancelled) {
    afterEditChange(changes.map((c) => byUid(c.uid)).filter(Boolean));
    toast('Auto cancelled — nothing was changed');
  } else {
    if (changes.length) { pushHistory(changes, 'Suggested auto'); afterEditChange(changes.map((c) => byUid(c.uid)).filter(Boolean)); }
    const parts = Object.keys(count).sort((a, b) => count[b] - count[a]).map((k) => `${(findAuto(k) || { name: k }).name} ${count[k]}`);
    toast(`Auto on ${N} photos — ${parts.join(' · ')}`, 4000);
  }
  syncAuto();
}
$('autoSaveBtn').addEventListener('click', () => openNameModal('auto'));
$('autoDeleteBtn').addEventListener('click', () => {
  const it = cur(); if (!it || !it.edits.auto) return;
  const p = findAuto(it.edits.auto.id);
  if (!p || !p.base || !confirm(`Delete auto profile "${p.name}"? Photos keep their current slider values.`)) return;
  ownAutos = ownAutos.filter((x) => x.id !== p.id);
  saveOwnAutos();
  items.forEach((x) => { if (x.edits.auto && x.edits.auto.id === p.id) x.edits.auto = null; });
  buildAutoChips();
  syncAuto();
});
function saveOwnAuto(name) {
  const it = cur(); if (!it || !it.edits.auto) return;
  const a = it.edits.auto, p = findAuto(a.id);
  const base = p && p.base ? p.base : a.id;
  // your corrections = your own slider values (+ corrections already in the profile); the filter isn't included
  const offs = {}, u = userAdj(it.edits);
  for (const k of AUTO_KEYS) {
    const v = Math.round((u[k] || 0) + (a.offs[k] || 0));
    if (v) offs[k] = v;
  }
  const np = { id: 'ua_' + uidGen(), name, base, strength: a.strength, offs };
  ownAutos.push(np);
  saveOwnAutos();
  buildAutoChips();
  editOnce((ed) => { ed.auto = { id: np.id, strength: a.strength, vals: a.vals, offs: clone(offs) }; compose(ed, {}); });
  toast(`Auto profile "${name}" saved`);
}

/* =========================================================
 * Filters panel
 * ======================================================= */
const strengthRuler = new Ruler($('strengthRuler'), {
  min: 0, max: 100, def: 100,
  onStart: beginEdit,
  onChange: (v) => { if (!cur()) return; eachTarget((ed) => { if (ed.filter.id !== 'none') setFilterStrength(ed, v); }); $('strengthValue').textContent = v; syncAdjust(); requestRender(); },
  onEnd: endEdit
});
$('strengthLabel').addEventListener('click', () => strengthRuler.reset());

function buildFilterGrid() {
  const g = $('filterGrid');
  g.innerHTML = '';
  for (const f of [...FILTERS, ...ownFilters]) {
    const b = document.createElement('button');
    b.className = 'fcard' + (f.id.startsWith('u_') ? ' own' : '');
    b.dataset.id = f.id;
    const c = document.createElement('canvas');
    c.width = 76 * 2; c.height = 76 * 2;
    const s = document.createElement('span');
    s.textContent = f.name;
    b.append(c, s);
    g.appendChild(b);
  }
}
$('filterGrid').addEventListener('click', (e) => {
  const b = e.target.closest('.fcard'); if (!b) return;
  const id = b.dataset.id;
  editOnce((ed) => { if (ed.filter.id !== id) setFilter(ed, id, 100); }, true);
});
let filterThumbTimer = null;
function updateFilterThumbs() {
  clearTimeout(filterThumbTimer);
  filterThumbTimer = setTimeout(() => {
    const it = cur();
    if (!it || tab !== 'filters') { syncFilters(); return; }
    // square center crop of the edited (geometry) small image, adjustments included
    const sm = healedSmall(it);
    const base = drawGeometry(sm, sm.width, sm.height, it.edits.geo);
    const S = 152, sq = document.createElement('canvas');
    sq.width = S; sq.height = S;
    const m = Math.min(base.width, base.height);
    sq.getContext('2d').drawImage(base, (base.width - m) / 2, (base.height - m) / 2, m, m, 0, 0, S, S);
    const src = sq.getContext('2d').getImageData(0, 0, S, S);
    $('filterGrid').querySelectorAll('.fcard').forEach((b) => {
      const c = b.querySelector('canvas');
      const ctx = c.getContext('2d');
      const out = ctx.createImageData(S, S);
      const ed = clone(it.edits);
      setFilter(ed, b.dataset.id, 100);
      processPixels(src.data, out.data, S, S, effectiveParams(ed), 0.4);
      ctx.putImageData(out, 0, 0);
    });
    syncFilters();
  }, 60);
}
function syncFilters() {
  const it = cur(); if (!it) return;
  const id = findFilter(it.edits.filter.id).id;
  $('filterGrid').querySelectorAll('.fcard').forEach((b) => b.classList.toggle('active', b.dataset.id === id));
  showBlock($('strengthBlock'), id !== 'none');
  strengthRuler.setValue(it.edits.filter.strength);
  $('strengthValue').textContent = it.edits.filter.strength;
  $('deleteFilterBtn').hidden = !id.startsWith('u_');
}
let nameMode = 'filter';
function openNameModal(mode) {
  nameMode = mode;
  $('nameModalTitle').textContent = mode === 'auto' ? 'Save auto profile' : 'Save filter';
  $('nameModalSub').textContent = mode === 'auto'
    ? 'Saves the profile together with your corrections. On other photos it analyses each photo again and adds your corrections on top.'
    : 'Saves the current light, color and filter settings (not the crop).';
  const inp = $('filterNameInput');
  inp.value = nextCheeseName();
  openModal('filterNameModal');
  setTimeout(() => { inp.focus(); inp.select(); }, 50);
}
function saveName() {
  const name = $('filterNameInput').value.trim() || nextCheeseName();
  closeModal('filterNameModal');
  if (nameMode === 'auto') saveOwnAuto(name); else saveOwnFilter(name);
}
$('saveFilterBtn').addEventListener('click', () => openNameModal('filter'));
$('filterNameSave').addEventListener('click', saveName);
$('filterNameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') saveName(); });
function saveOwnFilter(name) {
  const it = cur(); if (!it) return;
  const f = { id: 'u_' + uidGen(), name, p: lookAsRecipe(it.edits) };
  const src = findFilter(it.edits.filter.id);
  if (src.lut) { f.lut = src.lut; f.lutMix = (src.lutMix != null ? src.lutMix : 1) * it.edits.filter.strength / 100; }
  ownFilters.push(f);
  saveOwnFilters();
  buildFilterGrid();
  // switch the photo to the new filter, with adjustments folded into it
  editOnce((ed) => { ed.auto = null; ed.filter = { id: 'none', strength: 100, inAdj: true }; compose(ed, {}); setFilter(ed, f.id, 100); });
  updateFilterThumbs();
  toast(`Filter "${name}" saved`);
}
$('deleteFilterBtn').addEventListener('click', () => {
  const it = cur(); if (!it) return;
  const f = findFilter(it.edits.filter.id);
  if (!f.id.startsWith('u_') || !confirm(`Delete filter "${f.name}"? Photos using it go back to "Original".`)) return;
  ownFilters = ownFilters.filter((x) => x.id !== f.id);
  saveOwnFilters();
  buildFilterGrid();
  ownFilters.push(f); // keep it findable while its slider part is taken out of the photos
  items.forEach((x) => { if (x.edits.filter.id === f.id) setFilter(x.edits, 'none', 100); });
  ownFilters = ownFilters.filter((x) => x.id !== f.id);
  afterEditChange(items);
});

/* =========================================================
 * Profiles & filter files (.xmp / .cube)
 * ======================================================= */
$('loadProfileBtn').addEventListener('click', () => $('xmpInput').click());
$('xmpInput').addEventListener('change', async () => {
  const f = $('xmpInput').files[0];
  $('xmpInput').value = '';
  if (!f || !cur()) return;
  let px;
  try { px = parseXmp(await f.text()); } catch (e) { toast('This is not a valid .xmp file.'); return; }
  const recipe = px.edits ? null : fromCrs(px.crs);
  editOnce((ed) => {
    if (px.edits) {
      const src = Object.assign(defaultEdits(), px.edits);
      const known = findFilter(src.filter.id).id === src.filter.id;
      const u = userAdj(Object.assign(clone(src), { auto: null, filter: known ? src.filter : { id: 'none', strength: 100 } }));
      const ap = autoPart(src); for (const k in ap) u[k] = (u[k] || 0) + ap[k]; // auto values become plain values here
      ed.auto = null;
      if (known) { ed.filter = { id: src.filter.id, strength: src.filter.strength, inAdj: true }; }
      compose(ed, u);
    } else {
      const u = {};
      for (const t of TOOLS) if (recipe[t.k]) u[t.k] = recipe[t.k];
      ed.auto = null;
      compose(ed, u);
    }
  }, true);
  const extra = recipe && (recipe.mono || recipe.splitSh || recipe.splitHi);
  toast(`Profile "${px.name || f.name.replace(/\.xmp$/i, '')}" applied` + (extra ? ' — B&W/toning: import it under Filters' : ''), 3500);
});

$('importFilterBtn').addEventListener('click', () => $('filterInput').click());
$('filterInput').addEventListener('change', async () => {
  const files = Array.from($('filterInput').files);
  $('filterInput').value = '';
  let ok = 0;
  for (const f of files) {
    try {
      const text = await f.text();
      const fname = f.name.replace(/\.(cube|xmp)$/i, '');
      if (/\.cube$/i.test(f.name)) {
        const c = parseCube(text);
        ownFilters.push({ id: 'u_' + uidGen(), name: c.title || fname || nextCheeseName(), p: {}, lut: encodeLut(c.size, c.data) });
      } else {
        const px = parseXmp(text);
        const p = px.edits ? lookAsRecipe(Object.assign(defaultEdits(), px.edits)) : fromCrs(px.crs);
        ownFilters.push({ id: 'u_' + uidGen(), name: px.name || fname || nextCheeseName(), p });
      }
      ok++;
    } catch (e) { toast(`"${f.name}": ${e.message || 'could not be imported'}`, 3500); }
  }
  if (ok) {
    saveOwnFilters();
    buildFilterGrid(); updateFilterThumbs();
    toast(`${ok} filter${ok === 1 ? '' : 's'} imported (★)`);
  }
});
function parseCube(text) {
  let size = 0, title = '', min = [0, 0, 0], max = [1, 1, 1];
  const vals = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line[0] === '#') continue;
    if (/^TITLE/i.test(line)) { title = (line.match(/"(.*)"/) || [, ''])[1]; continue; }
    if (/^LUT_1D_SIZE/i.test(line)) throw new Error('1D LUTs are not supported');
    if (/^LUT_3D_SIZE/i.test(line)) { size = parseInt(line.split(/\s+/)[1], 10); continue; }
    if (/^DOMAIN_MIN/i.test(line)) { min = line.split(/\s+/).slice(1, 4).map(Number); continue; }
    if (/^DOMAIN_MAX/i.test(line)) { max = line.split(/\s+/).slice(1, 4).map(Number); continue; }
    if (/^[A-Z_]/i.test(line)) continue;
    const t = line.split(/\s+/).map(Number);
    if (t.length >= 3) vals.push(t[0], t[1], t[2]);
  }
  if (!size || size < 2 || size > 65) throw new Error('LUT size not supported');
  if (vals.length !== size * size * size * 3) throw new Error('LUT data incomplete');
  for (let i = 0; i < vals.length; i++) { const c = i % 3; vals[i] = (vals[i] - min[c]) / ((max[c] - min[c]) || 1); }
  return { size, title, data: vals };
}
function lookName() {
  const it = cur(); if (!it) return 'Cheese look';
  const f = findFilter(it.edits.filter.id);
  return f.id !== 'none' ? f.name : 'Cheese look';
}
$('exportCubeBtn').addEventListener('click', () => {
  const it = cur(); if (!it) return;
  const N = 33, p = effectiveParams(it.edits);
  p.vignette = 0; p.sharpness = 0; // a LUT can only hold colour & tone
  const src = new Uint8ClampedArray(N * N * N * 4), dst = new Uint8ClampedArray(src.length);
  let k = 0;
  for (let b = 0; b < N; b++) for (let g = 0; g < N; g++) for (let r = 0; r < N; r++) {
    src[k] = Math.round(r / (N - 1) * 255); src[k + 1] = Math.round(g / (N - 1) * 255); src[k + 2] = Math.round(b / (N - 1) * 255); src[k + 3] = 255; k += 4;
  }
  processPixels(src, dst, N * N * N, 1, p, 1);
  const name = lookName();
  const lines = [`TITLE "${name.replace(/"/g, "'")}"`, `# Created with Say Cheese ${APP_VERSION} — cheese.michels.world`, `LUT_3D_SIZE ${N}`, 'DOMAIN_MIN 0.0 0.0 0.0', 'DOMAIN_MAX 1.0 1.0 1.0'];
  for (let i = 0; i < dst.length; i += 4) lines.push((dst[i] / 255).toFixed(6) + ' ' + (dst[i + 1] / 255).toFixed(6) + ' ' + (dst[i + 2] / 255).toFixed(6));
  download(new Blob([lines.join('\n') + '\n'], { type: 'text/plain' }), name.replace(/[^\w\- ]+/g, '_') + '.cube');
  toast('Saved as .cube — sharpness & vignette are not part of a LUT', 3000);
});
$('exportXmpBtn').addEventListener('click', () => {
  const it = cur(); if (!it) return;
  const name = lookName();
  const xmp = xmpDocument({ crs: toCrs(effectiveParams(it.edits), null), name, preset: true, cheese: { Version: APP_VERSION } });
  download(new Blob([xmp], { type: 'application/rdf+xml' }), name.replace(/[^\w\- ]+/g, '_') + '.xmp');
  toast(findFilter(it.edits.filter.id).lut ? 'Saved as .xmp — the LUT part can only be saved as .cube' : 'Saved as .xmp (Lightroom / Camera Raw preset)', 3000);
});

/* =========================================================
 * Magic tab — painting strokes for the Magic Eraser
 * ======================================================= */
let spaceDown = false, stroke = null;
const magicLayer = $('magicLayer'), mctx = magicLayer.getContext('2d');
const brushRuler = new Ruler($('brushRuler'), {
  min: 4, max: 150, def: 24, label: 25,
  onChange: (v) => { settings.brush = v; $('brushValue').textContent = v + ' px'; clearTimeout(brushRuler.t); brushRuler.t = setTimeout(saveSettings, 400); }
});
$('brushLabel').addEventListener('click', () => brushRuler.reset());
if (isTouchFirst()) $('magicHow').textContent = 'One finger paints · two fingers zoom and move';
else $('magicHow').textContent = 'Mouse: left button paints · right button or Space + drag moves · wheel zooms · Alt + wheel changes the brush';
function isTouchFirst() { return !(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches); }
// screen point → pixel of the shown (cropped) picture
function screenToView(e) {
  const rc = view.getBoundingClientRect();
  const f = Math.min(rc.width / view.width, rc.height / view.height);
  return { x: (e.clientX - rc.left - (rc.width - view.width * f) / 2) / f, y: (e.clientY - rc.top - (rc.height - view.height * f) / 2) / f, f };
}
// pixel of the shown picture → position on the photo itself (0…1), undoing crop, straighten, flips and rotation
function viewToPhoto(vx, vy) {
  const it = cur(), pw = it.preview.width, ph = it.preview.height, geo = it.edits.geo;
  const { W, H } = geoDims(pw, ph, geo);
  const c = geo.crop || { x: 0, y: 0, w: 1, h: 1 };
  const k = (c.w * W) / view.width;
  const a = (geo.angle * Math.PI) / 180;
  const sc = Math.abs(Math.cos(a)) + Math.max(W / H, H / W) * Math.abs(Math.sin(a));
  const m = new DOMMatrix().translate(-c.x * W + W / 2, -c.y * H + H / 2).rotate(geo.angle).scale(sc * (geo.flipH ? -1 : 1), sc * (geo.flipV ? -1 : 1)).rotate(geo.rot * 90);
  const q = m.inverse().transformPoint(new DOMPoint(vx * k, vy * k));
  return { x: (q.x + pw / 2) / pw, y: (q.y + ph / 2) / ph, k, sc, L: Math.max(pw, ph) };
}
function syncMagicLayer() {
  if (magicLayer.width !== view.width || magicLayer.height !== view.height) { magicLayer.width = view.width; magicLayer.height = view.height; }
}
function clearMagicLayer() { mctx.clearRect(0, 0, magicLayer.width, magicLayer.height); }
function strokeStart(e) {
  syncMagicLayer();
  const v = screenToView(e);
  stroke = { view: [[v.x, v.y]], rView: settings.brush / v.f }; // brush size in screen px → shown-picture px
  drawStroke();
}
function strokeMove(e) {
  if (!stroke) return;
  const v = screenToView(e), last = stroke.view[stroke.view.length - 1];
  if (Math.hypot(v.x - last[0], v.y - last[1]) < stroke.rView / 4) return;
  stroke.view.push([v.x, v.y]);
  drawStroke();
}
function drawStroke() {
  clearMagicLayer();
  if (!stroke) return;
  mctx.strokeStyle = mctx.fillStyle = settings.touchTool === 'magic' ? 'rgba(255, 70, 70, 0.5)' : 'rgba(70, 150, 255, 0.45)';
  mctx.lineWidth = stroke.rView * 2; mctx.lineCap = mctx.lineJoin = 'round';
  mctx.beginPath();
  stroke.view.forEach(([x, y], i) => (i ? mctx.lineTo(x, y) : mctx.moveTo(x, y)));
  if (stroke.view.length === 1) { mctx.arc(stroke.view[0][0], stroke.view[0][1], stroke.rView, 0, Math.PI * 2); mctx.fill(); } else mctx.stroke();
}
function drawBrushRing(e) {
  if (stroke || healBusy()) return;
  syncMagicLayer(); clearMagicLayer();
  const v = screenToView(e);
  mctx.lineWidth = Math.max(1, 1.5 / v.f);
  mctx.strokeStyle = 'rgba(255,255,255,0.9)';
  mctx.beginPath(); mctx.arc(v.x, v.y, settings.brush / v.f, 0, Math.PI * 2); mctx.stroke();
  mctx.strokeStyle = 'rgba(0,0,0,0.6)';
  mctx.beginPath(); mctx.arc(v.x, v.y, settings.brush / v.f + mctx.lineWidth, 0, Math.PI * 2); mctx.stroke();
}
stage.addEventListener('pointerleave', () => { if (tab === 'magic' && !stroke && !healBusy()) clearMagicLayer(); });
function healBusy() { const it = cur(); return !!(it && it.hpPending); }
function strokeCancel() { stroke = null; clearMagicLayer(); }
function strokeCommit() {
  const it = cur(); if (!stroke || !it) { strokeCancel(); return; }
  const r5 = (x) => Math.round(x * 100000) / 100000;
  const p0 = viewToPhoto(0, 0);
  const pts = stroke.view.map(([x, y]) => { const q = viewToPhoto(x, y); return [r5(q.x), r5(q.y)]; });
  const r = r5((stroke.rView * p0.k / p0.sc) / p0.L);
  stroke = null;
  const tool = settings.touchTool;
  if (tool === 'magic') editOnce((ed) => { ed.heal = [...(ed.heal || []), { pts, r }]; });
  // the red mark stays until the filled result is shown (see renderNow)
  else editOnce((ed) => { const f = fxOf(ed); f.strokes = [...f.strokes, { t: tool, pts, r, s: settings.soft / 100 }]; ed.fx = f; });
}
$('magicClearBtn').addEventListener('click', () => {
  const it = cur(); if (!it) return;
  const tool = settings.touchTool;
  if (tool === 'magic') {
    if (!(it.edits.heal || []).length) { toast('No magic on this photo yet'); return; }
    editOnce((ed) => { ed.heal = []; });
  } else {
    const f = fxOf(it.edits);
    if (!f.strokes.some((x) => x.t === tool)) { toast(`No ${TOUCH[tool].n.toLowerCase()} painted on this photo yet`); return; }
    editOnce((ed) => { const g = fxOf(ed); g.strokes = g.strokes.filter((x) => x.t !== tool); ed.fx = g; });
  }
  clearMagicLayer();
});

/* ---------- Touch tools: Magic Eraser, Blur brush, Mosaic brush ---------- */
const TOUCH = {
  magic: { n: 'Magic', clear: 'Remove all magic on this photo', hint: '<b>Magic Eraser</b> — tap a spot or paint over something to remove it; it is filled from its surroundings. Best for small things on a calm background (spots, dust, a cable in the sky). Zoom in for precision.' },
  b: { n: 'Blur', key: 'bBlur', clear: 'Remove all blur on this photo', hint: '<b>Blur brush</b> — paint over what should be soft or unrecognisable (background, faces, number plates). Softness makes the edge of the brush fade into the photo. Strength applies to all blur areas of this photo.' },
  m: { n: 'Mosaic', key: 'bMosaic', clear: 'Remove all mosaic on this photo', hint: '<b>Mosaic brush</b> — paint over faces, names or number plates to pixelate them. Softness blends the edge; Strength sets the size of the blocks for all mosaic areas of this photo.' }
};
if (!TOUCH[settings.touchTool]) settings.touchTool = 'magic';
const softRuler = new Ruler($('softRuler'), {
  min: 0, max: 100, def: 50, label: 25,
  onChange: (v) => { settings.soft = v; $('softValue').textContent = v + ' %'; clearTimeout(softRuler.t); softRuler.t = setTimeout(saveSettings, 400); }
});
$('softLabel').addEventListener('click', () => softRuler.reset());
const bStrRuler = new Ruler($('bStrRuler'), {
  min: 1, max: 100, def: 50, label: 25,
  onStart: beginEdit,
  onChange: (v) => {
    const it = cur(), T = TOUCH[settings.touchTool]; if (!it || !T.key) return;
    const f = fxOf(it.edits); f[T.key] = v; it.edits.fx = f;
    $('bStrValue').textContent = v; requestRender();
  },
  onEnd: endEdit
});
$('bStrLabel').addEventListener('click', () => bStrRuler.reset());
$('touchTool').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  settings.touchTool = b.dataset.tool; saveSettings(); syncTouch();
  requestAnimationFrame(() => Ruler.redrawAll());
});
function syncTouch() {
  const tool = settings.touchTool, T = TOUCH[tool];
  $('touchTool').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.tool === tool));
  $('touchHint').innerHTML = T.hint;
  $('magicClearBtn').textContent = T.clear;
  $('softBlock').hidden = tool === 'magic';
  $('bStrBlock').hidden = tool === 'magic';
  softRuler.setValue(settings.soft); $('softValue').textContent = settings.soft + ' %';
  const it = cur();
  if (T.key) { const v = it ? fxOf(it.edits)[T.key] : 50; bStrRuler.setValue(v); $('bStrValue').textContent = v; }
}

/* ---------- Effects on the whole photo (Looks tab) ---------- */
const FX_TOOLS = {
  blur: { n: 'Blur', hint: 'Softens the whole photo. To blur only parts (background, faces) paint with the Blur brush in the Touch tab.' },
  mosaic: { n: 'Mosaic', hint: 'Turns the whole photo into coloured blocks. To pixelate only faces or number plates, paint with the Mosaic brush in the Touch tab.' },
  grain: { n: 'Grain', hint: 'Film grain — a fine, even texture, strongest in the mid-tones, like analogue film.' }
};
let fxTool = 'blur';
const fxRuler = new Ruler($('fxRuler'), {
  min: 0, max: 100, def: 0, label: 25,
  onStart: beginEdit,
  onChange: (v) => { if (!cur()) return; eachTarget((ed) => { const f = fxOf(ed); f[fxTool] = v; ed.fx = f; }); $('fxValue').textContent = v; updateFxChips(); requestRender(); },
  onEnd: endEdit
});
$('fxLabel').addEventListener('click', () => fxRuler.reset());
$('fxChips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip'); if (!b) return;
  if (b.dataset.fx === 'neg') { if (!cur()) return; const on = !fxOf(cur().edits).neg; editOnce((ed) => { const f = fxOf(ed); f.neg = on; ed.fx = f; }, true); return; }
  fxTool = b.dataset.fx; syncFx();
});
function updateFxChips() {
  const it = cur(), f = it ? fxOf(it.edits) : FX_DEFAULT();
  $('fxChips').querySelectorAll('.chip').forEach((b) => {
    const k = b.dataset.fx;
    if (k === 'neg') { b.classList.toggle('active', !!f.neg); return; }
    b.classList.toggle('active', k === fxTool);
    const v = f[k];
    let cv = b.querySelector('.cv');
    if (v && !cv) { cv = document.createElement('span'); cv.className = 'cv'; b.appendChild(cv); }
    if (v) cv.textContent = v; else if (cv) cv.remove();
  });
}
function syncFx() {
  const it = cur(), f = it ? fxOf(it.edits) : FX_DEFAULT();
  $('fxLabel').textContent = FX_TOOLS[fxTool].n;
  $('fxHint').textContent = FX_TOOLS[fxTool].hint;
  fxRuler.setValue(f[fxTool]); $('fxValue').textContent = f[fxTool];
  updateFxChips();
}

/* =========================================================
 * Scopes (histogram, waveform, RGB parade, vectorscope)
 * ======================================================= */
const scopeCanvas = $('scope');
let scopeQueued = false;
new ResizeObserver(() => updateScopes()).observe(scopeCanvas);
const SCOPE_INFO = {
  hist: 'Left = dark, right = bright. Drag in it: left part = Shadows, middle = Exposure, right part = Highlights. A lit corner triangle = clipping.',
  wave: 'Brightness across the photo from left to right — top = pure white, bottom = pure black.',
  parade: 'Red, green and blue side by side — on neutral (grey/white) things all three should be equally high.',
  vector: 'Hue (direction) and saturation (distance from the centre); skin tones (the peach dots, ● = their middle) belong on the line. Drag inside the inner circle to move the colours: towards yellow / blue = Temperature, towards magenta / green = Tint. Drag in the outer ring outwards for more colour, inwards for less (Shift: the other one of Vibrance / Saturation).'
};
try { if (localStorage.getItem('cheese-scopes-open') === '0') $('scopesBox').open = false; } catch (e) { /* ignore */ }
$('scopesBox').addEventListener('toggle', () => {
  try { localStorage.setItem('cheese-scopes-open', $('scopesBox').open ? '1' : '0'); } catch (e) { /* ignore */ }
  updateScopes();
});
$('scopeMode').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  settings.scopeMode = b.dataset.mode; saveSettings(); syncScopeMode(); updateScopes();
});
function syncScopeMode() {
  $('scopeMode').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.mode === settings.scopeMode));
  $('scopeInfo').textContent = SCOPE_INFO[settings.scopeMode];
  scopeCanvas.style.height = settings.scopeMode === 'vector' ? '220px' : '150px';
  scopeCanvas.style.cursor = settings.scopeMode === 'hist' ? 'ew-resize' : settings.scopeMode === 'vector' ? 'move' : 'default';
  showBlock($('vecRing'), settings.scopeMode === 'vector');
  $('vecRingMode').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.ring === settings.vecRing));
}
$('vecRingMode').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  settings.vecRing = b.dataset.ring; saveSettings(); syncScopeMode();
});
// while holding to compare, the scopes show the original / VS photo
const SCOPE_HINT = 'how light and colour are spread in the photo';
function setAltScopes(img, label) {
  altImage = img;
  $('scopeHint').textContent = img ? 'now of ' + label : SCOPE_HINT;
  $('scopesBox').classList.toggle('alt', !!img);
  updateScopes();
}
function updateScopes() {
  if (scopeQueued) return;
  scopeQueued = true;
  requestAnimationFrame(() => { scopeQueued = false; drawScopes(); });
}
function drawScopes() {
  const src = showingAlt && altImage ? altImage : lastRender;
  if (!$('scopesBox').open || $('panel-adjust').hidden || !src) return;
  const dpr = window.devicePixelRatio || 1;
  const W = Math.max(50, Math.round(scopeCanvas.clientWidth * dpr)), H = Math.max(50, Math.round(scopeCanvas.clientHeight * dpr));
  if (scopeCanvas.width !== W || scopeCanvas.height !== H) { scopeCanvas.width = W; scopeCanvas.height = H; }
  const ctx = scopeCanvas.getContext('2d');
  const d = src.data, iw = src.width, ih = src.height;
  const step = Math.max(1, Math.floor(Math.sqrt((iw * ih) / 160000))); // ~160k samples
  const mode = settings.scopeMode;
  ctx.fillStyle = '#0b0b0b'; ctx.fillRect(0, 0, W, H);
  if (mode === 'hist') {
    const hr = new Uint32Array(256), hg = new Uint32Array(256), hb = new Uint32Array(256), hl = new Uint32Array(256);
    let n = 0;
    for (let y = 0; y < ih; y += step) for (let x = 0; x < iw; x += step) {
      const i = (y * iw + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
      hr[r]++; hg[g]++; hb[b]++; hl[(0.2126 * r + 0.7152 * g + 0.0722 * b) | 0]++; n++;
    }
    let max = 1;
    for (let i = 1; i < 255; i++) max = Math.max(max, hr[i], hg[i], hb[i]);
    const yOf = (v) => H - Math.min(1, Math.sqrt(v / max)) * (H - 4);
    ctx.globalCompositeOperation = 'lighter';
    [[hr, 'rgba(255,60,60,0.55)'], [hg, 'rgba(60,220,90,0.55)'], [hb, 'rgba(70,120,255,0.6)']].forEach(([hh, col]) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, H);
      for (let i = 0; i < 256; i++) ctx.lineTo((i / 255) * W, yOf(hh[i]));
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    });
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.2 * dpr; ctx.beginPath();
    for (let i = 0; i < 256; i++) { const x = (i / 255) * W, y = yOf(hl[i]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    // region guides + clipping triangles
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = dpr;
    [W / 3, (2 * W) / 3].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); });
    const lo = (hr[0] + hg[0] + hb[0]) / (3 * n), hi = (hr[255] + hg[255] + hb[255]) / (3 * n);
    const tri = (x, dir, on, col) => { ctx.fillStyle = on ? col : 'rgba(255,255,255,0.18)'; ctx.beginPath(); ctx.moveTo(x, 4 * dpr); ctx.lineTo(x + dir * 12 * dpr, 4 * dpr); ctx.lineTo(x, 16 * dpr); ctx.closePath(); ctx.fill(); };
    tri(3 * dpr, 1, lo > 0.002, '#4f8cff'); tri(W - 3 * dpr, -1, hi > 0.002, '#ff4d4d');
    if (histDrag && histDrag.label) { ctx.fillStyle = '#fff'; ctx.font = `${12 * dpr}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(histDrag.label, W / 2, 16 * dpr); }
    return;
  }
  const img = ctx.createImageData(W, H), o = img.data;
  const add = (x, y, r, g, b) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const k = ((y | 0) * W + (x | 0)) * 4; o[k] = Math.min(255, o[k] + r); o[k + 1] = Math.min(255, o[k + 1] + g); o[k + 2] = Math.min(255, o[k + 2] + b); o[k + 3] = 255; };
  const gain = Math.max(6, Math.round(60000 / ((iw / step) * (ih / step)) * 20));
  if (mode === 'wave' || mode === 'parade') {
    for (let y = 0; y < ih; y += step) for (let x = 0; x < iw; x += step) {
      const i = (y * iw + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
      if (mode === 'wave') {
        const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        add((x / iw) * W, (1 - l / 255) * (H - 1), gain, gain, gain);
      } else {
        const fx = (x / iw) * (W / 3);
        add(fx, (1 - r / 255) * (H - 1), gain, 0, 0);
        add(fx + W / 3, (1 - g / 255) * (H - 1), 0, gain, 0);
        add(fx + (2 * W) / 3, (1 - b / 255) * (H - 1), 0, 0, gain);
      }
    }
  } else { // vectorscope; skin tones (the usual YCbCr skin box) drawn peach and averaged
    const R = Math.min(W, H) / 2 - 6 * dpr, cx = W / 2, cy = H / 2;
    let sn = 0, scb = 0, scr = 0, n = 0;
    for (let y = 0; y < ih; y += step) for (let x = 0; x < iw; x += step) {
      const i = (y * iw + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2];
      const cb = (-0.1687 * r - 0.3313 * g + 0.5 * b) / 255, cr = (0.5 * r - 0.4187 * g - 0.0813 * b) / 255;
      const Y = 0.299 * r + 0.587 * g + 0.114 * b;
      n++;
      if (Y > 45 && Y < 240 && cb > -0.2 && cb < -0.004 && cr > 0.02 && cr < 0.18) {
        sn++; scb += cb; scr += cr;
        add(cx + cb * 2 * R, cy - cr * 2 * R, Math.round(gain * 1.0) + 4, Math.round(gain * 0.62) + 4, Math.round(gain * 0.42) + 4);
      } else add(cx + cb * 2 * R, cy - cr * 2 * R, Math.round(gain * r / 255) + 4, Math.round(gain * g / 255) + 4, Math.round(gain * b / 255) + 4);
    }
    vecSkin = sn / n > 0.01 ? { cb: scb / sn, cr: scr / sn, share: sn / n } : null;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = dpr;
  if (mode === 'vector') {
    const R = Math.min(W, H) / 2 - 6 * dpr, cx = W / 2, cy = H / 2;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R / 2, 0, Math.PI * 2); ctx.stroke();
    // skin tone line (~123°) and colour targets at 75 %
    const a = (123 * Math.PI) / 180;
    ctx.strokeStyle = 'rgba(255,200,150,0.7)'; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy - Math.sin(a) * R); ctx.stroke();
    ctx.font = `${10 * dpr}px sans-serif`; ctx.textAlign = 'center';
    [['R', 191, 0, 0], ['Yl', 191, 191, 0], ['G', 0, 191, 0], ['Cy', 0, 191, 191], ['B', 0, 0, 191], ['Mg', 191, 0, 191]].forEach(([t, r, g, b]) => {
      const cb = (-0.1687 * r - 0.3313 * g + 0.5 * b) / 255, cr = (0.5 * r - 0.4187 * g - 0.0813 * b) / 255;
      ctx.strokeStyle = ctx.fillStyle = `rgb(${r ? 255 : 90},${g ? 255 : 90},${b ? 255 : 90})`;
      const x = cx + cb * 2 * R, y = cy - cr * 2 * R;
      ctx.strokeRect(x - 5 * dpr, y - 5 * dpr, 10 * dpr, 10 * dpr);
      ctx.fillText(t, x + (x > cx ? 14 : -14) * dpr, y + 4 * dpr);
    });
    // middle of the skin tones and how far it is off the line
    if (vecSkin) {
      const x = cx + vecSkin.cb * 2 * R, y = cy - vecSkin.cr * 2 * R;
      ctx.lineWidth = 2 * dpr; ctx.strokeStyle = '#000'; ctx.beginPath(); ctx.arc(x, y, 5 * dpr, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffd2b0'; ctx.beginPath(); ctx.arc(x, y, 4 * dpr, 0, Math.PI * 2); ctx.fill();
      ctx.lineWidth = dpr;
      const off = (Math.atan2(vecSkin.cr, vecSkin.cb) * 180) / Math.PI - 123; // + = towards yellow, − = towards red / magenta
      const txt = Math.abs(off) < 3 ? 'Skin: on the line' : `Skin: ${Math.round(Math.abs(off))}° too ${off > 0 ? 'yellow / green' : 'red / magenta'}`;
      ctx.font = `${11 * dpr}px sans-serif`; ctx.textAlign = 'left'; ctx.fillStyle = '#ffd2b0';
      ctx.fillText(txt, 6 * dpr, H - 7 * dpr);
    }
  } else {
    [0.25, 0.5, 0.75].forEach((f) => { ctx.beginPath(); ctx.moveTo(0, f * H); ctx.lineTo(W, f * H); ctx.stroke(); });
    if (mode === 'parade') [W / 3, (2 * W) / 3].forEach((x) => { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); });
  }
  if (histDrag && histDrag.label) { ctx.fillStyle = '#fff'; ctx.font = `${12 * dpr}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(histDrag.label, W / 2, 16 * dpr); }
}
// Lightroom-style: drag in the histogram to change Shadows / Exposure / Highlights.
// Vectorscope: drag inside the inner circle = Temperature / Tint (the colours move along), outer ring = Vibrance / Saturation.
let histDrag = null, vecSkin = null;
// how +Temperature and +Tint move a grey in the vectorscope (screen directions, from processPixels' channel factors)
const VEC_WARM = (() => { const x = -0.06687, y = -0.05813, l = Math.hypot(x, y); return [x / l, y / l]; })();
const VEC_MAGENTA = (() => { const x = 0.0265, y = -0.0335, l = Math.hypot(x, y); return [x / l, y / l]; })();
function vecGeom() {
  const rc = scopeCanvas.getBoundingClientRect();
  return { rc, cx: rc.left + rc.width / 2, cy: rc.top + rc.height / 2, R: Math.min(rc.width, rc.height) / 2 - 6 };
}
scopeCanvas.addEventListener('pointerdown', (e) => {
  if (!cur() || (settings.scopeMode !== 'hist' && settings.scopeMode !== 'vector')) return;
  const adj = cur().edits.adj;
  if (settings.scopeMode === 'hist') {
    const rc = scopeCanvas.getBoundingClientRect(), f = (e.clientX - rc.left) / rc.width;
    const key = f < 1 / 3 ? 'shadows' : f < 2 / 3 ? 'exposure' : 'highlights';
    histDrag = { mode: 'hist', keys: [key], x0: e.clientX, v0: { [key]: adj[key] }, label: '' };
  } else {
    const g = vecGeom(), dx = e.clientX - g.cx, dy = e.clientY - g.cy, r = Math.hypot(dx, dy);
    if (r < g.R / 2) histDrag = { mode: 'move', keys: ['temperature', 'tint'], x0: e.clientX, y0: e.clientY, R: g.R, v0: { temperature: adj.temperature, tint: adj.tint }, label: '' };
    else {
      const key = (settings.vecRing === 'saturation') !== e.shiftKey ? 'saturation' : 'vibrance';
      histDrag = { mode: 'ring', keys: [key], x0: e.clientX, y0: e.clientY, R: g.R, dir: [dx / (r || 1), dy / (r || 1)], v0: { [key]: adj[key] }, label: '' };
    }
  }
  scopeCanvas.setPointerCapture(e.pointerId);
  beginEdit();
});
scopeCanvas.addEventListener('pointermove', (e) => {
  if (!histDrag) {
    if (settings.scopeMode === 'vector') { const g = vecGeom(); scopeCanvas.style.cursor = Math.hypot(e.clientX - g.cx, e.clientY - g.cy) < g.R / 2 ? 'move' : 'nesw-resize'; }
    return;
  }
  const vals = {};
  if (histDrag.mode === 'hist') {
    const rc = scopeCanvas.getBoundingClientRect();
    vals[histDrag.keys[0]] = histDrag.v0[histDrag.keys[0]] + ((e.clientX - histDrag.x0) / rc.width) * 150;
  } else {
    const dx = (e.clientX - histDrag.x0) / histDrag.R, dy = (e.clientY - histDrag.y0) / histDrag.R; // one radius = 100
    if (histDrag.mode === 'move') {
      vals.temperature = histDrag.v0.temperature + (dx * VEC_WARM[0] + dy * VEC_WARM[1]) * 100;
      vals.tint = histDrag.v0.tint + (dx * VEC_MAGENTA[0] + dy * VEC_MAGENTA[1]) * 100;
    } else vals[histDrag.keys[0]] = histDrag.v0[histDrag.keys[0]] + (dx * histDrag.dir[0] + dy * histDrag.dir[1]) * 100;
  }
  const parts = [];
  for (const k of histDrag.keys) {
    const t = TOOLS.find((x) => x.k === k);
    const v = Math.round(clamp(vals[k], t.min, t.max));
    eachTarget((ed) => { ed.adj[k] = v; });
    parts.push(t.n + ' ' + fmtSigned(v));
  }
  histDrag.label = parts.join(' · ');
  if (histDrag.keys.includes(adjTool)) syncAdjust(); else updateChipDots();
  requestRender();
});
const histEnd = () => { if (!histDrag) return; histDrag = null; endEdit(); syncAdjust(); updateScopes(); };
scopeCanvas.addEventListener('pointerup', histEnd);
scopeCanvas.addEventListener('pointercancel', histEnd);

/* Clipping warning: pure white red, pure black blue */
const clipLayer = $('clipLayer');
function applyClip() { $('clipBtn').classList.toggle('on', !!settings.clipWarn); clipLayer.hidden = !settings.clipWarn; drawClip(); }
$('clipBtn').addEventListener('pointerdown', (e) => e.stopPropagation());
$('clipBtn').addEventListener('click', (e) => {
  e.stopPropagation(); settings.clipWarn = !settings.clipWarn; saveSettings(); applyClip();
  if (settings.clipWarn) toast('Red = pure white (no detail left), blue = pure black', 2500);
});
function drawClip() {
  if (!settings.clipWarn || !lastRender) return;
  const w = lastRender.width, h = lastRender.height, d = lastRender.data;
  if (clipLayer.width !== w || clipLayer.height !== h) { clipLayer.width = w; clipLayer.height = h; }
  const ctx = clipLayer.getContext('2d'), out = ctx.createImageData(w, h), o = out.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if (r >= 254 && g >= 254 && b >= 254) { o[i] = 255; o[i + 1] = 40; o[i + 2] = 40; o[i + 3] = 230; }
    else if (r >= 254 || g >= 254 || b >= 254) { o[i] = 255; o[i + 1] = 120; o[i + 2] = 120; o[i + 3] = 120; }
    else if (r <= 1 && g <= 1 && b <= 1) { o[i] = 40; o[i + 1] = 110; o[i + 2] = 255; o[i + 3] = 230; }
  }
  ctx.putImageData(out, 0, 0);
}

/* White balance picker: tap something that should be grey/white */
// Touch and slide: a loupe above the finger shows the spot magnified (the finger hides it otherwise); let go to pick.
let wbPicking = false, wbDrag = null;
$('wbBtn').addEventListener('click', () => {
  wbPicking = !wbPicking;
  $('wbBtn').classList.toggle('active', wbPicking);
  stage.classList.toggle('picking', wbPicking);
  if (!wbPicking) { wbDrag = null; hideLoupe(); }
  if (wbPicking) toast('Touch the photo and slide to something white or grey — the loupe shows it up close, let go to pick', 3500);
});
const loupe = document.createElement('canvas');
loupe.className = 'loupe'; loupe.hidden = true;
document.body.appendChild(loupe);
const LOUPE = 132, LOUPE_ZOOM = 4; // size in CSS px · magnification compared to the screen
function wbRadius(w) { return Math.max(2, Math.round(w / 300)); } // sample square (half size) in source pixels
function drawLoupe(e) {
  const it = cur(); if (!it || !view.width) return;
  const dpr = window.devicePixelRatio || 1, S = Math.round(LOUPE * dpr);
  if (loupe.width !== S) { loupe.width = S; loupe.height = S; }
  const v = screenToView(e);
  const ctx = loupe.getContext('2d');
  const k = Math.min(16, v.f * LOUPE_ZOOM) * dpr; // loupe canvas px per pixel of the shown picture
  const span = S / k;
  ctx.fillStyle = '#0b0b0b'; ctx.fillRect(0, 0, S, S);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(view, v.x - span / 2, v.y - span / 2, span, span, 0, 0, S, S);
  // the square that is measured
  const src = it.preview, sw = src ? src.width : view.width;
  const half = (wbRadius(sw) + 0.5) * (view.width / sw) * k;
  const m = S / 2, box = Math.max(6 * dpr, half * 2);
  ctx.lineWidth = 2 * dpr; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeRect(m - box / 2 - dpr, m - box / 2 - dpr, box + 2 * dpr, box + 2 * dpr);
  ctx.lineWidth = 1.2 * dpr; ctx.strokeStyle = '#fff'; ctx.strokeRect(m - box / 2, m - box / 2, box, box);
  const inside = v.x >= 0 && v.y >= 0 && v.x < view.width && v.y < view.height;
  loupe.classList.toggle('out', !inside);
  // above the finger (beside the mouse pointer); below when there is no room at the top
  const gap = e.pointerType === 'mouse' ? 26 : 70;
  let x = e.clientX - LOUPE / 2, y = e.clientY - LOUPE - gap;
  if (y < 6) y = e.clientY + gap;
  x = clamp(x, 6, window.innerWidth - LOUPE - 6);
  loupe.style.left = x + 'px'; loupe.style.top = y + 'px';
  loupe.hidden = false;
}
function hideLoupe() { loupe.hidden = true; }
function pickWhiteBalance(e) {
  const it = cur(); if (!it || !it.preview) return;
  wbPicking = false; $('wbBtn').classList.remove('active'); stage.classList.remove('picking'); hideLoupe();
  const c = geoSource(it, tab === 'crop', false).data;
  const v = screenToView(e);
  const sx = c.width / view.width, cx0 = Math.round(v.x * sx), cy0 = Math.round(v.y * sx);
  if (cx0 < 0 || cy0 < 0 || cx0 >= c.width || cy0 >= c.height) { toast('Tap inside the photo'); return; }
  let r = 0, g = 0, b = 0, n = 0;
  const rad = wbRadius(c.width);
  for (let y = cy0 - rad; y <= cy0 + rad; y++) for (let x = cx0 - rad; x <= cx0 + rad; x++) {
    if (x < 0 || y < 0 || x >= c.width || y >= c.height) continue;
    const i = (y * c.width + x) * 4; r += c.data[i]; g += c.data[i + 1]; b += c.data[i + 2]; n++;
  }
  r /= n; g /= n; b /= n;
  if (Math.max(r, g, b) < 12) { toast('Too dark to judge — pick a brighter grey or white spot'); return; }
  if (Math.min(r, g, b) > 252) { toast('This spot is pure white (clipped) — pick a slightly darker one'); return; }
  // solve the engine's white balance so that r = g = b afterwards
  const t = clamp(((b - r) / (0.2 * (r + b))) * 100, -100, 100);
  const A = r * (1 + 0.2 * t / 100);
  const ti = clamp(((g - A) / (0.04 * A + 0.12 * g)) * 100, -100, 100);
  editOnce((ed) => {
    const u = userAdj(ed), fp = filterPart(ed), ap = autoPart(ed);
    u.temperature = Math.round(t) - (fp.temperature || 0) - (ap.temperature || 0);
    u.tint = Math.round(ti) - (fp.tint || 0) - (ap.tint || 0);
    compose(ed, u);
  }, true);
  toast(`White balance set: Temperature ${fmtSigned(Math.round(t))}, Tint ${fmtSigned(Math.round(ti))}`, 2500);
}

/* =========================================================
 * Crop panel
 * ======================================================= */
const angleRuler = new Ruler($('angleRuler'), {
  min: -45, max: 45, def: 0, step: 0.1, ppu: 14, tick: 1, major: 5, label: 15, decimals: 1,
  onStart: beginEdit,
  onChange: (v) => { const it = cur(); if (!it) return; it.edits.geo.angle = v; $('angleValue').textContent = v.toFixed(1) + '°'; requestRender(); },
  onEnd: endEdit
});
$('angleLabel').addEventListener('click', () => angleRuler.reset());

// Crop formats: r = landscape ratio (width / height); portrait uses 1 / r. cm = print size (short × long side)
const ASPECTS_MAIN = [
  { id: 'free', lab: 'Free' }, { id: 'orig', lab: 'Original' },
  { r: 1, lab: '1:1' }, { r: 5 / 4, lab: '5:4', pl: '4:5' }, { r: 3 / 2, lab: '3:2', pl: '2:3' }, { r: 4 / 3, lab: '4:3', pl: '3:4' },
  { r: 16 / 9, lab: '16:9', pl: '9:16' }, { r: 21 / 9, lab: '21:9', pl: '9:21' }, { r: Math.SQRT2, lab: 'DIN A' }
];
const ASPECTS_MORE = [
  { r: 13 / 9, lab: '9 × 13 cm' }, { r: 3 / 2, lab: '10 × 15 cm' }, { r: 18 / 13, lab: '13 × 18 cm' }, { r: 4 / 3, lab: '15 × 20 cm' },
  { r: 5 / 4, lab: '20 × 25 cm' }, { r: 3 / 2, lab: '20 × 30 cm' }, { r: 4 / 3, lab: '30 × 40 cm' }, { r: 3 / 2, lab: '30 × 45 cm' },
  { r: Math.SQRT2, lab: 'A6 · 10.5 × 14.8 cm' }, { r: Math.SQRT2, lab: 'A5 · 14.8 × 21 cm' }, { r: Math.SQRT2, lab: 'A4 · 21 × 29.7 cm' }, { r: Math.SQRT2, lab: 'A3 · 29.7 × 42 cm' },
  { r: 2, lab: '2:1', pl: '1:2' }, { r: 2.39, lab: '2.39:1 Cinema', pl: '1:2.39 Cinema' }, { r: 32 / 9, lab: '32:9 Super-Wide', pl: '9:32' }
];
let cropPortrait = null; // null = follow the photo's own orientation
function isPortraitMode(it) {
  if (cropPortrait != null) return cropPortrait;
  if (!it) return false;
  const d = geoDims(it.w, it.h, it.edits.geo);
  return d.H > d.W;
}
function buildAspectChips() {
  const it = cur(), port = isPortraitMode(it);
  const mk = (box, list) => {
    box.innerHTML = '';
    for (const a of list) {
      const b = document.createElement('button');
      b.className = 'chip';
      b.dataset.aspect = a.id || (port && a.r !== 1 ? 1 / a.r : a.r).toFixed(6);
      b.textContent = port && a.pl ? a.pl : a.lab;
      box.appendChild(b);
    }
  };
  mk($('aspectChips'), ASPECTS_MAIN);
  mk($('aspectMore'), ASPECTS_MORE);
  $('orientBtn').textContent = port ? '⇅ Portrait' : '⇄ Landscape';
  markAspect();
}
function markAspect() {
  const it = cur(); if (!it) return;
  const a = it.edits.geo.aspect, v = parseFloat(a);
  document.querySelectorAll('#aspectChips .chip, #aspectMore .chip').forEach((b) => {
    const bv = parseFloat(b.dataset.aspect);
    b.classList.toggle('active', b.dataset.aspect === a || (!isNaN(v) && !isNaN(bv) && Math.abs(bv - v) < 1e-4));
  });
}
$('moreAspectBtn').addEventListener('click', () => {
  const open = $('aspectMore').hidden;
  $('aspectMore').hidden = !open;
  $('moreAspectBtn').textContent = open ? 'Fewer formats ▴' : 'More formats ▾';
  $('moreAspectBtn').setAttribute('aria-expanded', String(open));
});
$('orientBtn').addEventListener('click', () => {
  const it = cur();
  cropPortrait = !isPortraitMode(it);
  // a chosen fixed format turns with it
  if (it) {
    const ar = aspectValue(it.edits.geo, it);
    if (ar && Math.abs(ar - 1) > 1e-4 && (ar > 1) === cropPortrait) {
      editOnce((ed) => {
        ed.geo.aspect = (1 / ar).toFixed(6);
        const { W, H } = geoDims(it.w, it.h, ed.geo);
        const c = ed.geo.crop || { x: 0, y: 0, w: 1, h: 1 };
        ed.geo.crop = fitAspectRect(1 / ar, W, H, c.x + c.w / 2, c.y + c.h / 2);
      });
    }
  }
  buildAspectChips();
});
function aspectValue(geo, item) {
  if (geo.aspect === 'free') return null;
  if (geo.aspect === 'orig') { const d = geoDims(item.w, item.h, geo); return d.W / d.H; }
  return parseFloat(geo.aspect);
}
// Largest crop with pixel aspect `ar`, centred on (cx, cy), inside the frame
function fitAspectRect(ar, W, H, cx = 0.5, cy = 0.5) {
  let w = 1, h = (W / ar) / H;
  if (h > 1) { h = 1; w = (H * ar) / W; }
  return { x: clamp(cx - w / 2, 0, 1 - w), y: clamp(cy - h / 2, 0, 1 - h), w, h };
}
function onAspectChip(e) {
  const b = e.target.closest('.chip'); if (!b) return;
  editOnce((ed) => {
    const it = cur();
    ed.geo.aspect = b.dataset.aspect;
    const ar = aspectValue(ed.geo, it);
    if (ar) {
      const { W, H } = geoDims(it.w, it.h, ed.geo);
      const c = ed.geo.crop || { x: 0, y: 0, w: 1, h: 1 };
      ed.geo.crop = fitAspectRect(ar, W, H, c.x + c.w / 2, c.y + c.h / 2);
    }
  });
}
$('aspectChips').addEventListener('click', onAspectChip);
$('aspectMore').addEventListener('click', onAspectChip);
function rotate(dir) {
  editOnce((ed) => {
    ed.geo.rot = (ed.geo.rot + dir + 4) % 4;
    ed.geo.crop = null;
    const it = cur();
    const ar = aspectValue(ed.geo, it);
    if (ar && ed.geo.aspect !== 'orig') { const { W, H } = geoDims(it.w, it.h, ed.geo); ed.geo.crop = fitAspectRect(ar, W, H); }
  });
}
$('rotLeftBtn').addEventListener('click', () => rotate(-1));
$('rotRightBtn').addEventListener('click', () => rotate(1));
$('flipHBtn').addEventListener('click', () => editOnce((ed) => { ed.geo.flipH = !ed.geo.flipH; }));
$('flipVBtn').addEventListener('click', () => editOnce((ed) => { ed.geo.flipV = !ed.geo.flipV; }));
$('resetCropBtn').addEventListener('click', () => editOnce((ed) => { ed.geo = defaultEdits().geo; }));

function syncCrop() {
  const it = cur(); if (!it) return;
  angleRuler.setValue(it.edits.geo.angle);
  $('angleValue').textContent = it.edits.geo.angle.toFixed(1) + '°';
  buildAspectChips();
}

// Position the overlay exactly over the displayed canvas
function layoutCrop() {
  if (tab !== 'crop') return;
  const it = cur(); if (!it) return;
  const sr = stage.getBoundingClientRect();
  const s = Math.min(sr.width / view.width, sr.height / view.height);
  const w = view.width * s, h = view.height * s;
  const ov = $('cropOverlay');
  Object.assign(ov.style, { left: (sr.width - w) / 2 + 'px', top: (sr.height - h) / 2 + 'px', width: w + 'px', height: h + 'px' });
  const c = it.edits.geo.crop || { x: 0, y: 0, w: 1, h: 1 };
  Object.assign($('cropBox').style, { left: c.x * 100 + '%', top: c.y * 100 + '%', width: c.w * 100 + '%', height: c.h * 100 + '%' });
}
window.addEventListener('resize', () => setTimeout(layoutCrop, 60));

(function cropDrag() {
  const box = $('cropBox');
  let drag = null;
  box.addEventListener('pointerdown', (e) => {
    const it = cur(); if (!it) return;
    e.preventDefault(); e.stopPropagation();
    box.setPointerCapture(e.pointerId);
    const ovr = $('cropOverlay').getBoundingClientRect();
    drag = {
      h: e.target.dataset.h || 'move', x0: e.clientX, y0: e.clientY, ow: ovr.width, oh: ovr.height,
      start: Object.assign({ x: 0, y: 0, w: 1, h: 1 }, it.edits.geo.crop || {})
    };
    beginEdit();
  });
  box.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const it = cur(); if (!it) return;
    const dx = (e.clientX - drag.x0) / drag.ow, dy = (e.clientY - drag.y0) / drag.oh;
    const s = drag.start, MIN = 0.05;
    let x1 = s.x, y1 = s.y, x2 = s.x + s.w, y2 = s.y + s.h;
    if (drag.h === 'move') {
      const nx = clamp(s.x + dx, 0, 1 - s.w), ny = clamp(s.y + dy, 0, 1 - s.h);
      x1 = nx; y1 = ny; x2 = nx + s.w; y2 = ny + s.h;
    } else {
      if (drag.h.includes('l')) x1 = clamp(s.x + dx, 0, x2 - MIN);
      if (drag.h.includes('r')) x2 = clamp(s.x + s.w + dx, x1 + MIN, 1);
      if (drag.h.includes('t')) y1 = clamp(s.y + dy, 0, y2 - MIN);
      if (drag.h.includes('b')) y2 = clamp(s.y + s.h + dy, y1 + MIN, 1);
      const ar = aspectValue(it.edits.geo, it);
      if (ar) {
        const { W, H } = geoDims(it.w, it.h, it.edits.geo);
        const k = W / (H * ar); // normalised h = w * k
        let w = x2 - x1, h = y2 - y1;
        if (drag.h === 't' || drag.h === 'b') w = h / k; else h = w * k;
        // keep within the frame
        const maxW = drag.h.includes('l') ? x2 : drag.h.includes('r') ? 1 - x1 : Math.min(1, 2 * Math.min(s.x + s.w / 2, 1 - s.x - s.w / 2));
        const maxH = drag.h.includes('t') ? y2 : drag.h.includes('b') ? 1 - y1 : Math.min(1, 2 * Math.min(s.y + s.h / 2, 1 - s.y - s.h / 2));
        const sc = Math.min(1, maxW / w, maxH / h);
        w *= sc; h *= sc;
        if (drag.h.includes('l')) x1 = x2 - w; else if (drag.h.includes('r')) x2 = x1 + w; else { const cx = s.x + s.w / 2; x1 = cx - w / 2; x2 = cx + w / 2; }
        if (drag.h.includes('t')) y1 = y2 - h; else if (drag.h.includes('b')) y2 = y1 + h; else { const cy = s.y + s.h / 2; y1 = cy - h / 2; y2 = cy + h / 2; }
      }
    }
    it.edits.geo.crop = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    layoutCrop();
  });
  const end = () => {
    if (!drag) return;
    drag = null;
    const it = cur();
    if (it && it.edits.geo.crop) {
      const c = it.edits.geo.crop;
      if (c.x < 0.001 && c.y < 0.001 && c.w > 0.999 && c.h > 0.999) it.edits.geo.crop = null;
    }
    endEdit();
    if (it) { scheduleThumb(it); updateNamePreview(); }
  };
  box.addEventListener('pointerup', end);
  box.addEventListener('pointercancel', end);
})();

function syncPanels() { syncAuto(); syncAdjust(); syncFilters(); syncFx(); syncTouch(); syncCrop(); updateHistoryButtons(); }

/* =========================================================
 * Export
 * ======================================================= */
$('exportToggle').addEventListener('click', () => {
  const open = $('panel-export').hidden;
  $('panel-export').hidden = !open;
  $('exportToggle').setAttribute('aria-expanded', String(open));
  if (open) {
    updateNamePreview();
    requestAnimationFrame(() => { Ruler.redrawAll(); $('panel-export').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  }
});
let exportScope = 'one', exportFormat = settings.format;
function exportList() {
  if (exportScope === 'all') return items.slice();
  if (exportScope === 'pleased') return items.filter((i) => i.mark === 'pleased');
  return cur() ? [cur()] : [];
}
segment($('scopeToggle'), 'scope', (s) => { exportScope = s; updateNamePreview(); });
segment($('formatToggle'), 'format', (f) => { exportFormat = f; syncExportUI(); updateNamePreview(); Prepare.status(); });
const qualityRuler = new Ruler($('qualityRuler'), {
  min: 10, max: 100, def: settings.quality,
  onChange: (v) => { $('qualityValue').textContent = v + '%'; }
});
$('qualityLabel').addEventListener('click', () => { qualityRuler.setValue(settings.quality); $('qualityValue').textContent = settings.quality + '%'; });
function syncExportUI() {
  $('qualityBlock').hidden = exportFormat === 'png';
  const meta = settings.keepMeta && exportFormat === 'jpg';
  $('exportHint').textContent = exportFormat === 'jpg'
    ? (meta ? 'Date, camera data and location are kept.' : 'Metadata is not kept (see Settings).')
    : 'Metadata can only be kept in JPG files.';
}
const EXT = { jpg: 'jpg', png: 'png', webp: 'webp' };
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

function stamp(d, dateSep, mid, timeSep) {
  return d.getFullYear() + dateSep + pad(d.getMonth() + 1) + dateSep + pad(d.getDate()) + mid +
    pad(d.getHours()) + timeSep + pad(d.getMinutes()) + timeSep + pad(d.getSeconds());
}
// Keep the original name; numeric-only (Android picker) or missing names
// become PleasedCheese_YYYYMMDD-hhmmss (capture time incl. edited date, else now).
function exportBase(item) {
  const base = (item.name || '').replace(/\.[^.]+$/, '').trim();
  if (base && !/^\d+$/.test(base)) return base;
  const d = Exif.parseDate(metaOf(item).date) || new Date();
  return 'PleasedCheese_' + stamp(d, '', '-', '');
}
function exportNames(list, fmt) {
  const used = new Map();
  return list.map((it) => {
    const b = exportBase(it);
    const n = (used.get(b) || 0) + 1;
    used.set(b, n);
    return (n > 1 ? b + '_' + n : b) + '.' + EXT[fmt];
  });
}
function updateNamePreview() {
  const it = cur(); if (!it) return;
  const list = exportList();
  const names = exportNames(list, exportFormat);
  const extras = $('expXmp').checked || $('expOrig').checked;
  const zipName = `PleasedCheese_${stamp(new Date(), '', '-', '')}.zip`;
  let txt;
  if (!list.length) txt = 'No photos selected';
  else if (list.length === 1) txt = extras ? `${names[0]} + extras → ${zipName}` : names[0];
  else if (settings.zip || extras) txt = `${list.length} photos${extras ? ' + extras' : ''} → ${zipName}`;
  else txt = `${list.length} separate files, e.g. ${names[0]}`;
  $('namePreview').textContent = txt;
}

// processPixels on the graphics card (WebGL2), same formulas: pass 1 light & colour into an 8-bit
// texture (like the Uint8 array on the CPU), pass 2 sharpening and flipping into the canvas.
// src: a 2D (Offscreen)canvas with the photo; returns the WebGL OffscreenCanvas, or throws.
function gpuProcess(src, p) {
  const w = src.width, h = src.height;
  let G = gpuProcess.g;
  if (!G) {
    const cv = new OffscreenCanvas(1, 1);
    const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false, depth: false });
    if (!gl) throw new Error('No WebGL2');
    const VS = '#version 300 es\nin vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
    const HEAD = '#version 300 es\nprecision highp float; precision highp int; precision highp sampler3D;\nout vec4 o;\n';
    const FS1 = HEAD + `
uniform sampler2D img; uniform sampler2D tone; uniform sampler3D clut;
uniform vec3 M, shC, hiC; uniform float satF, vib, mono, sepia, vig, lutMix; uniform int useSh, useHi, ln; uniform vec2 c;
float toneAt(float L) {
  if (L >= 1.0) return texelFetch(tone, ivec2(1023, 0), 0).r;
  if (L <= 0.0) return texelFetch(tone, ivec2(0, 0), 0).r;
  float fi = L * 1023.0; int li = int(fi);
  float a = texelFetch(tone, ivec2(li, 0), 0).r, b = texelFetch(tone, ivec2(li + 1, 0), 0).r;
  return a + (b - a) * (fi - float(li));
}
vec3 T(ivec3 q) { return texelFetch(clut, q, 0).rgb; }
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy);
  vec4 s = texelFetch(img, q, 0);
  vec3 col = s.rgb * M;
  float L = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float NL = toneAt(L);
  if (L > 0.002) col *= NL / L; else col = vec3(NL);
  float sc = min(max(col.r, max(col.g, col.b)) - min(col.r, min(col.g, col.b)), 1.0);
  col = NL + (col - NL) * (satF * (1.0 + vib * (1.0 - sc)));
  if (mono != 0.0) col += (NL - col) * mono;
  if (sepia != 0.0) col += (vec3(NL + 0.07, NL * 0.87 + 0.03, NL * 0.62) - col) * sepia;
  if (useSh == 1) col += shC * ((1.0 - NL) * (1.0 - NL));
  if (useHi == 1) col += hiC * (NL * NL);
  if (ln > 0 && lutMix != 0.0) {
    vec3 f = clamp(col, 0.0, 1.0) * float(ln - 1);
    ivec3 i = min(ivec3(f), ivec3(ln - 2));
    vec3 d = f - vec3(i);
    vec3 c00 = mix(T(i), T(i + ivec3(1, 0, 0)), d.r), c10 = mix(T(i + ivec3(0, 1, 0)), T(i + ivec3(1, 1, 0)), d.r);
    vec3 c01 = mix(T(i + ivec3(0, 0, 1)), T(i + ivec3(1, 0, 1)), d.r), c11 = mix(T(i + ivec3(0, 1, 1)), T(i + ivec3(1, 1, 1)), d.r);
    col += (mix(mix(c00, c10, d.g), mix(c01, c11, d.g), d.b) - col) * lutMix;
  }
  if (vig != 0.0) {
    vec2 dd = (vec2(q) - c) / c;
    float t = clamp((sqrt(dot(dd, dd)) * 0.7071 - 0.45) / 0.55, 0.0, 1.0), wv = t * t * (3.0 - 2.0 * t);
    if (wv > 0.0) { if (vig > 0.0) col *= 1.0 - vig * 0.7 * wv; else col += (1.0 - col) * (-vig * 0.6 * wv); }
  }
  o = vec4(col, s.a);
}`;
    const FS2 = HEAD + `
uniform sampler2D t; uniform float amt; uniform ivec2 size;
void main() {
  ivec2 q = ivec2(gl_FragCoord.xy); q.y = size.y - 1 - q.y;
  vec4 v = texelFetch(t, q, 0);
  if (amt > 0.0 && q.x > 0 && q.y > 0 && q.x < size.x - 1 && q.y < size.y - 1) {
    vec3 n = texelFetch(t, q + ivec2(-1, 0), 0).rgb + texelFetch(t, q + ivec2(1, 0), 0).rgb + texelFetch(t, q + ivec2(0, -1), 0).rgb + texelFetch(t, q + ivec2(0, 1), 0).rgb;
    v.rgb = v.rgb + amt * (v.rgb - n * 0.25);
  }
  o = v;
}`;
    const prog = (fs) => {
      const pr = gl.createProgram();
      for (const [type, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, fs]]) {
        const sh = gl.createShader(type); gl.shaderSource(sh, s); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh));
        gl.attachShader(pr, sh);
      }
      gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      return pr;
    };
    G = { cv, gl, p1: prog(FS1), p2: prog(FS2), fb: gl.createFramebuffer(), lutKey: null, lutTex: null };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gpuProcess.g = G;
  }
  const { cv, gl } = G;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  if (gl.isContextLost()) { gpuProcess.g = null; throw new Error('WebGL context lost'); }
  if (w > gl.getParameter(gl.MAX_TEXTURE_SIZE) || h > gl.getParameter(gl.MAX_TEXTURE_SIZE)) throw new Error('Photo too large for the graphics card');
  const tex = (unit, target) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target, t);
    for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(target, k, gl.NEAREST);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(target, k, gl.CLAMP_TO_EDGE);
    return t; };
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const tImg = tex(0, gl.TEXTURE_2D);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
  const tTone = tex(1, gl.TEXTURE_2D);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 1024, 1, 0, gl.RED, gl.FLOAT, toneLUT(p));
  gl.activeTexture(gl.TEXTURE2);
  const cl = p.lut;
  if (cl && G.lutKey !== cl.key) {
    if (G.lutTex) gl.deleteTexture(G.lutTex);
    G.lutTex = tex(2, gl.TEXTURE_3D); G.lutKey = cl.key;
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB32F, cl.size, cl.size, cl.size, 0, gl.RGB, gl.FLOAT, cl.data);
  }
  if (!G.lutTex) { G.lutTex = tex(2, gl.TEXTURE_3D); G.lutKey = null; gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGB32F, 1, 1, 1, 0, gl.RGB, gl.FLOAT, new Float32Array(3)); }
  gl.bindTexture(gl.TEXTURE_3D, G.lutTex);
  const tMid = tex(3, gl.TEXTURE_2D);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
  // pass 1 → tMid
  gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tMid, 0);
  gl.viewport(0, 0, w, h);
  gl.useProgram(G.p1);
  const U = (pr, n) => gl.getUniformLocation(pr, n);
  const t = p.temperature / 100, ti = p.tint / 100;
  gl.uniform1i(U(G.p1, 'img'), 0); gl.uniform1i(U(G.p1, 'tone'), 1); gl.uniform1i(U(G.p1, 'clut'), 2);
  gl.uniform3f(U(G.p1, 'M'), (1 + 0.2 * t) * (1 + 0.04 * ti), 1 - 0.12 * ti, (1 - 0.2 * t) * (1 + 0.04 * ti));
  gl.uniform1f(U(G.p1, 'satF'), 1 + p.saturation / 100); gl.uniform1f(U(G.p1, 'vib'), p.vibrance / 100);
  gl.uniform1f(U(G.p1, 'mono'), p.mono / 100); gl.uniform1f(U(G.p1, 'sepia'), p.sepia / 100);
  const split = (s, k) => { if (!s || !s[1]) return null; const c = hueRGB(s[0]), a = s[1] / 100 * k; return [(c[0] - 0.5) * a, (c[1] - 0.5) * a, (c[2] - 0.5) * a]; };
  const sh = split(p.splitSh, 0.3), hi = split(p.splitHi, 0.25);
  gl.uniform1i(U(G.p1, 'useSh'), sh ? 1 : 0); gl.uniform3fv(U(G.p1, 'shC'), sh || [0, 0, 0]);
  gl.uniform1i(U(G.p1, 'useHi'), hi ? 1 : 0); gl.uniform3fv(U(G.p1, 'hiC'), hi || [0, 0, 0]);
  gl.uniform1i(U(G.p1, 'ln'), cl ? cl.size : 0); gl.uniform1f(U(G.p1, 'lutMix'), cl ? clamp(p.lutMix, 0, 1) : 0);
  gl.uniform1f(U(G.p1, 'vig'), p.vignette / 100);
  gl.uniform2f(U(G.p1, 'c'), (w - 1) / 2 || 1, (h - 1) / 2 || 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  // pass 2 → canvas
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, w, h);
  gl.useProgram(G.p2);
  gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tMid);
  gl.uniform1i(U(G.p2, 't'), 3);
  gl.uniform1f(U(G.p2, 'amt'), p.sharpness > 0 ? (p.sharpness / 100) * 1.6 : 0);
  gl.uniform2i(U(G.p2, 'size'), w, h);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  for (const x of [tImg, tTone, tMid]) gl.deleteTexture(x);
  const err = gl.getError();
  if (err) throw new Error('WebGL error ' + err);
  return cv;
}

// Whole photos in Web Workers (OffscreenCanvas): decode, geometry, colours and encoding of one photo
// per worker, so several photos are made at once on all cores. Photos with Magic Eraser strokes or
// effects (they need the main thread) and browsers without OffscreenCanvas use renderFull below.
const RenderPool = {
  workers: null, idle: [], waiting: [], next: 1, jobs: new Map(),
  ok: typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' &&
    typeof OffscreenCanvas.prototype.convertToBlob === 'function' && typeof createImageBitmap === 'function',
  size() {
    const cores = navigator.hardwareConcurrency || 2, mem = navigator.deviceMemory || 4; // ~200 MB per photo in work
    return Math.max(1, Math.min(cores - 1, mem <= 2 ? 1 : mem <= 4 ? 3 : 8));
  },
  init() {
    if (this.workers) return;
    this.workers = [];
    if (!this.ok) return;
    try {
      const src = [
        'const document = { createElement: () => new OffscreenCanvas(1, 1) };',
        'const clamp = ' + clamp.toString() + ';',
        'const smooth = ' + smooth.toString() + ';',
        hueRGB.toString(), "let lutCache = { key: '', lut: null };", toneLUT.toString(), processPixels.toString(),
        geoDims.toString(), drawGeometry.toString(), gpuProcess.toString(),
        'self.onmessage = async (e) => { const m = e.data;',
        ' try {',
        '  const T = [performance.now()];',
        '  const bmp = await createImageBitmap(m.file, { imageOrientation: "from-image" }); T.push(performance.now());',
        '  const g = drawGeometry(bmp, bmp.width, bmp.height, m.geo, { bg: m.bg });',
        '  bmp.close(); T.push(performance.now());',
        '  let out = null, gpuError = null;',
        '  if (m.gpu) { try { out = gpuProcess(g, m.p); } catch (err) { gpuError = String(err && err.message || err); out = null; } }',
        '  if (!out) {',
        '   const ctx = g.getContext("2d"); const d = ctx.getImageData(0, 0, g.width, g.height);',
        '   processPixels(d.data, d.data, g.width, g.height, m.p, 1);',
        '   ctx.putImageData(d, 0, 0); out = g;',
        '  }',
        '  T.push(performance.now());',
        '  const blob = await out.convertToBlob({ type: m.mime, quality: m.quality }); T.push(performance.now());',
        '  const ms = T.slice(1).map((t, i) => Math.round(t - T[i]));', // decode, geometry, light & colour, encoding
        '  self.postMessage({ id: m.id, blob, w: g.width, h: g.height, gpu: out !== g, gpuError, ms });',
        '  if (out !== g) out.width = out.height = 1;',
        ' } catch (err) { self.postMessage({ id: m.id, error: String(err && err.message || err) }); }',
        '};'
      ].join('\n');
      const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
      for (let i = 0, n = this.size(); i < n; i++) {
        const w = new Worker(url);
        w.onmessage = (e) => { const j = this.jobs.get(e.data.id); if (j) { this.jobs.delete(e.data.id); j(e.data); } this.release(w); };
        this.workers.push(w); this.idle.push(w);
      }
    } catch (e) { this.workers = []; this.idle = []; }
  },
  release(w) { const next = this.waiting.shift(); if (next) next(w); else this.idle.push(w); },
  acquire() { const w = this.idle.pop(); return w ? Promise.resolve(w) : new Promise((res) => this.waiting.push(res)); },
  usable(item) { this.init(); return this.workers.length > 0 && !(item.edits.heal || []).length && !fxActive(item.edits); },
  async render(item, fmt, quality) {
    this.init();
    if (!this.workers.length) throw new Error('No render workers');
    const w = await this.acquire();
    const id = this.next++;
    const r = await new Promise((res) => {
      this.jobs.set(id, res);
      w.postMessage({ id, file: item.file, geo: item.edits.geo, p: effectiveParams(item.edits), bg: fmt === 'jpg' ? '#ffffff' : null, mime: MIME[fmt], quality: quality / 100, gpu: !!settings.gpu });
    });
    if (r.error) throw new Error(r.error);
    return r;
  }
};
// one photo, finished (worker when possible, otherwise the main thread), with metadata for JPGs
async function exportPhoto(item, fmt, quality) {
  if (RenderPool.usable(item)) {
    try {
      const r = await RenderPool.render(item, fmt, quality);
      return await withMeta(item, r.blob, fmt, r.w, r.h);
    } catch (e) { console.warn('Worker export failed, using the main thread', item.name, e); }
  }
  // on the main thread at most two photos at once (memory)
  while (exportPhoto.busy >= 2) await new Promise((r) => exportPhoto.wait.push(r));
  exportPhoto.busy++;
  try { return await renderFull(item, fmt, quality); }
  finally { exportPhoto.busy--; const r = exportPhoto.wait.shift(); if (r) r(); }
}
exportPhoto.busy = 0; exportPhoto.wait = [];
async function withMeta(item, blob, fmt, w, h) {
  if (fmt === 'jpg' && settings.keepMeta) {
    const ov = item.edits.meta || {};
    let seg = null;
    if (Object.keys(ov).length) seg = Exif.build(item.seg, ov, w, h);
    if (!seg && item.seg) seg = Exif.patch(item.seg, w, h);
    if (seg) blob = await Exif.insert(blob, seg);
  }
  return blob;
}
async function renderFull(item, fmt, quality) {
  const bmp = await decode(item.file);
  const src = (item.edits.heal || []).length ? await healedFull(bmp, item.edits.heal) : bmp;
  const g = drawGeometry(src, bmp.width, bmp.height, item.edits.geo, { bg: fmt === 'jpg' ? '#ffffff' : null });
  if (bmp.close) bmp.close();
  if (src !== bmp) src.width = src.height = 1;
  const ctx = g.getContext('2d');
  const d = ctx.getImageData(0, 0, g.width, g.height);
  await processParallel(d.data, d.data, g.width, g.height, effectiveParams(item.edits), 1);
  applyEffects(item, item.edits, d.data, g.width, g.height, null, { w: g.width, h: g.height, ms: 4096 }, false);
  ctx.putImageData(d, 0, 0);
  let blob = await new Promise((res) => g.toBlob(res, MIME[fmt], quality / 100));
  if (!blob) throw new Error('Encoding failed');
  blob = await withMeta(item, blob, fmt, g.width, g.height);
  g.width = g.height = 1;
  return blob;
}
function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
let exporting = false;
async function doExport(fmt, quality, btn) {
  if (exporting) return;
  const it = cur(); if (!it) return;
  const list = exportList();
  if (!list.length) { toast('No photos to save'); return; }
  const names = exportNames(list, fmt);
  exporting = true;
  const label = btn.textContent;
  document.querySelectorAll('#panel-export .btn').forEach((b) => { b.disabled = true; });
  showBusy(true);
  try {
    // Several photos at once: decoding and encoding run off the main thread, so while one photo is
    // being encoded the next one is already processed. Fewer at once on devices with little memory.
    const out = new Array(list.length);
    const mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 2;
    RenderPool.init();
    const lanes = Math.min(list.length, Math.max(RenderPool.workers.length, mem <= 2 || cores <= 2 ? 1 : 2));
    let next = 0, done = 0, stop = false;
    btn.textContent = list.length > 1 ? `Saving 1 of ${list.length}…` : 'Saving…';
    await new Promise((r) => setTimeout(r, 0));
    await Promise.all(Array.from({ length: lanes }, async () => {
      while (next < list.length && !stop) {
        const i = next++;
        let blob;
        try { blob = Prepare.get(list[i], fmt, quality) || await exportPhoto(list[i], fmt, quality); } catch (e) { stop = true; throw e; }
        const d = Exif.parseDate(metaOf(list[i]).date) || new Date(list[i].lastModified);
        out[i] = { name: names[i], blob, date: d };
        done++;
        if (list.length > 1) btn.textContent = `Saving ${Math.min(done + 1, list.length)} of ${list.length}…`;
      }
    }));
    if (fmt === 'webp' && out.some((o) => o.blob.type !== 'image/webp')) toast('This browser cannot write WebP — saved as PNG instead.');
    const withXmp = $('expXmp').checked, withOrig = $('expOrig').checked;
    if ((out.length > 1 && settings.zip) || withXmp || withOrig) {
      const files = [];
      const origNames = new Map();
      if (withOrig) {
        const used = new Set();
        list.forEach((it, i) => {
          let n = (it.name || names[i]).replace(/[\/]/g, '_');
          const base = n.replace(/\.[^.]+$/, ''), ext = (n.match(/\.[^.]+$/) || [''])[0];
          for (let k = 2; used.has(n.toLowerCase()); k++) n = base + '_' + k + ext;
          used.add(n.toLowerCase());
          origNames.set(it.uid, n);
        });
      }
      for (let i = 0; i < out.length; i++) {
        const o = out[i], it = list[i];
        files.push({ name: o.name, data: o.blob, date: o.date });
        if (withXmp) {
          const xmp = xmpDocument({
            crs: toCrs(effectiveParams(it.edits), it.edits.geo),
            cheese: { Version: APP_VERSION, Source: it.name || '', Original: withOrig ? 'originals/' + origNames.get(it.uid) : null, Mark: it.mark || null },
            edits: it.edits
          });
          files.push({ name: o.name.replace(/\.[^.]+$/, '') + '.xmp', data: new TextEncoder().encode(xmp), date: o.date });
        }
        if (withOrig) files.push({ name: 'originals/' + origNames.get(it.uid), data: it.file, date: new Date(it.lastModified) });
      }
      btn.textContent = 'Packing ZIP…';
      download(await makeZip(files), `PleasedCheese_${stamp(new Date(), '', '-', '')}.zip`);
    } else {
      out.forEach((o, i) => setTimeout(() => download(o.blob, o.name), i * 250));
    }
    toast(out.length > 1 ? `${out.length} photos saved` : 'Photo saved');
  } catch (e) {
    console.error(e);
    toast('Saving failed: ' + (e.message || e), 4000);
  } finally {
    exporting = false;
    btn.textContent = label;
    document.querySelectorAll('#panel-export .btn').forEach((b) => { b.disabled = false; });
    showBusy(false);
  }
}
['expXmp', 'expOrig'].forEach((id) => $(id).addEventListener('change', updateNamePreview));

/* Prepare: while you work, photos you leave alone for a moment are already exported (current format and
   quality) in the background workers, so saving only has to pack them. Off by default; the export area
   has a switch on desktops, phones only in Settings (with a note on processor and memory use). */
const Prepare = {
  timer: null, running: 0, lastAct: 0, ticks: 0,
  // everything the finished file depends on
  key(it, fmt, q) {
    const e = it.edits;
    return JSON.stringify([e.adj, e.filter, e.geo, e.meta, fmt, fmt === 'png' ? 0 : q, fmt === 'jpg' && settings.keepMeta]);
  },
  target() { return [exportFormat, qualityRuler.value]; },
  get(it, fmt, q) { return it.pre && it.pre.key === this.key(it, fmt, q) ? it.pre.blob : null; },
  tried(it, fmt, q) { return !!(it.pre && it.pre.key === this.key(it, fmt, q)); }, // done (or failed: made when saving)
  sync() {
    $('expPrepare').checked = !!settings.prepare;
    $('expPrepareRow').hidden = !IS_DESKTOP;
    $('prepareNote').classList.toggle('warn', !IS_DESKTOP);
    $('gpuNote').classList.toggle('warn', !IS_DESKTOP);
    if (settings.prepare && !this.timer) this.timer = setInterval(() => this.tick(), 700);
    if (!settings.prepare) {
      clearInterval(this.timer); this.timer = null;
      items.forEach((it) => { it.pre = null; });
    }
    this.status();
  },
  status() {
    const el = $('prepareStatus');
    if (!settings.prepare || !items.length) { el.textContent = ''; return; }
    const [fmt, q] = this.target();
    const can = items.filter((it) => RenderPool.usable(it));
    const n = can.filter((it) => this.get(it, fmt, q)).length;
    el.textContent = `— ${n} of ${can.length} ready` + (can.length < items.length ? ` (${items.length - can.length} with Magic Eraser or effects are made when saving)` : '');
  },
  tick() {
    if (settings.prepare && ++this.ticks % 2 === 0) this.status();
    if (!settings.prepare || exporting || pending || job || document.hidden || Date.now() - this.lastAct < 1500) return;
    RenderPool.init();
    const lanes = Math.max(1, Math.floor(RenderPool.workers.length / 2)); // leave the rest of the processor to you
    const [fmt, q] = this.target();
    const cu = cur();
    const order = cu ? [cu, ...items.filter((x) => x !== cu)] : items;
    for (const it of order) {
      if (this.running >= lanes) break;
      if (it.preBusy || !RenderPool.usable(it) || this.tried(it, fmt, q)) continue;
      this.run(it, fmt, q);
    }
  },
  async run(it, fmt, q) {
    const key = this.key(it, fmt, q);
    it.preBusy = true; this.running++;
    try {
      const r = await RenderPool.render(it, fmt, q);
      const blob = await withMeta(it, r.blob, fmt, r.w, r.h);
      if (settings.prepare && items.includes(it) && this.key(it, fmt, q) === key) it.pre = { key, blob };
    } catch (e) { console.warn('Prepare failed', it.name, e); it.pre = { key, blob: null }; }
    finally { it.preBusy = false; this.running--; this.status(); }
  }
};
['pointerdown', 'pointermove', 'keydown', 'wheel'].forEach((ev) => document.addEventListener(ev, (e) => {
  if (ev !== 'pointermove' || e.buttons) Prepare.lastAct = Date.now();
}, { capture: true, passive: true }));
$('expPrepare').addEventListener('change', () => { settings.prepare = $('expPrepare').checked; saveSettings(); Prepare.sync(); });
$('exportBtn').addEventListener('click', () => doExport(exportFormat, qualityRuler.value, $('exportBtn')));
$('jpg75Btn').addEventListener('click', () => doExport('jpg', 75, $('jpg75Btn')));

/* =========================================================
 * Sessions (IndexedDB)
 * ======================================================= */
function newSession() { sessionId = 's_' + uidGen(); sessionCreated = Date.now(); histReset(); broadcastHere(); }
let saveTimer = null;
function scheduleSave() { clearTimeout(saveTimer); saveTimer = setTimeout(saveSessionNow, 800); }
// save right away when the app goes to the background or is closed
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveSessionNow(); });
window.addEventListener('pagehide', () => saveSessionNow());
async function saveSessionNow() {
  clearTimeout(saveTimer);
  if (!sessionId || !items.length || settings.sessions <= 0) return;
  try {
    const thumb = await new Promise((res) => smallRender(items[0]).toBlob(res, 'image/jpeg', 0.7));
    await DB.put('sessions', {
      id: sessionId, created: sessionCreated, updated: Date.now(), current: curUid, thumb,
      items: items.map((i) => ({ uid: i.uid, name: i.name, type: i.type, lastModified: i.lastModified, edits: i.edits, mark: i.mark || null, seq: i.seq }))
    });
    await pruneSessions();
  } catch (e) { console.warn('Session save failed', e); }
}
async function pruneSessions() {
  const all = (await DB.all('sessions')).sort((a, b) => b.updated - a.updated);
  const keep = Math.max(0, settings.sessions);
  for (const s of all.slice(keep)) await deleteSession(s);
}
async function deleteSession(s) {
  const inUse = new Set(items.map((i) => i.uid));
  for (const it of s.items) if (!inUse.has(it.uid)) await DB.del('files', it.uid).catch(() => {});
  await DB.del('sessions', s.id);
}
async function refreshSessions() {
  const box = $('sessionsBox'), list = $('sessionsList');
  let all = [];
  try { all = (await DB.all('sessions')).sort((a, b) => b.updated - a.updated); } catch (e) { all = []; }
  const others = await askOtherTabs();
  if (items.length && sessionId && !all.some((x) => x.id === sessionId)) {
    // not saved (sessions off) but loaded here
    all.unshift({ id: sessionId, updated: Date.now(), items: items.map((i) => ({ uid: i.uid })), thumb: null, live: true });
  }
  box.hidden = !all.length;
  $('sessionsCount').textContent = all.length ? `(${all.length})` : '';
  list.innerHTML = '';
  if (items.length) box.open = true;
  for (const s of all) {
    const here = items.length > 0 && s.id === sessionId;
    const elsewhere = !here && others.has(s.id);
    const row = document.createElement('div');
    row.className = 'session-row';
    const img = document.createElement('img');
    if (s.thumb) { img.src = URL.createObjectURL(s.thumb); }
    const meta = document.createElement('div');
    meta.className = 'meta';
    const n = here ? items.length : s.items.length;
    meta.innerHTML = `<b>${new Date(s.updated).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</b><span>${n} photo${n === 1 ? '' : 's'}</span>` +
      (here ? '<em class="sess-tag here">Open in this tab</em>' : elsewhere ? '<em class="sess-tag other">Open in another tab</em>' : '');
    if (here && !s.thumb && items[0]) img.src = smallRender(items[0]).toDataURL('image/jpeg', 0.7);
    const open = document.createElement('button');
    open.className = 'btn small'; open.style.width = 'auto'; open.style.margin = '0'; open.textContent = here ? 'Open' : 'Restore';
    open.addEventListener('click', () => {
      if (here) { reopenLoaded(); return; }
      if (elsewhere && !confirm('This session is open in another tab. If you edit it in both tabs, one may overwrite the other. Open it here anyway?')) return;
      restoreSession(s.id);
    });
    row.classList.toggle('active', here);
    const del = document.createElement('button');
    del.className = 'icon'; del.title = 'Delete session'; del.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    del.addEventListener('click', async () => {
      if (!confirm(here ? 'Close and delete this session? The photos are removed from this tab.' : 'Delete this saved session?')) return;
      if (here) { const id = sessionId; await closeLoaded(); await DB.del('sessions', id).catch(() => {}); }
      if (!s.live) await deleteSession(s);
      refreshSessions();
    });
    row.append(img, meta, open, del);
    list.appendChild(row);
  }
}
async function restoreSession(id) {
  if (items.length && id === sessionId) { reopenLoaded(); return; }
  await closeLoaded();
  const s = await DB.get('sessions', id);
  if (!s) { refreshSessions(); return; }
  const files = [], uids = [], edits = [], marks = [], seqs = [];
  for (const it of s.items) {
    const rec = await DB.get('files', it.uid).catch(() => null);
    if (!rec || !rec.blob) continue;
    files.push(new File([rec.blob], it.name || '', { type: it.type || rec.blob.type, lastModified: it.lastModified }));
    uids.push(it.uid); edits.push(it.edits); marks.push(it.mark || null); seqs.push(it.seq || 0);
  }
  if (!files.length) { toast('The photos of this session are no longer available.'); await DB.del('sessions', id); refreshSessions(); return; }
  sessionId = s.id; sessionCreated = s.created; histReset(); broadcastHere();
  await addFiles(files, { keepSession: true, fromSession: true, uids, edits, marks, seqs, current: s.current });
}

/* Which sessions are open in other tabs? */
const TAB_ID = uidGen();
const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('say-cheese') : null;
const otherTabs = new Map(); // tab -> session id
function broadcastHere() { if (bc) bc.postMessage({ type: 'here', tab: TAB_ID, session: items.length || sessionId ? sessionId : null }); }
if (bc) {
  bc.onmessage = (e) => {
    const m = e.data || {};
    if (m.type === 'who') broadcastHere();
    else if (m.type === 'here') {
      if (m.session) otherTabs.set(m.tab, m.session); else otherTabs.delete(m.tab);
      if (!$('startView').hidden && !askOtherTabs.pending) refreshSessionsSoon();
    } else if (m.type === 'bye') { otherTabs.delete(m.tab); if (!$('startView').hidden) refreshSessionsSoon(); }
  };
  window.addEventListener('pagehide', () => bc.postMessage({ type: 'bye', tab: TAB_ID }));
}
let rsTimer = null;
function refreshSessionsSoon() { clearTimeout(rsTimer); rsTimer = setTimeout(refreshSessions, 150); }
async function askOtherTabs() {
  if (!bc) return new Set();
  otherTabs.clear();
  askOtherTabs.pending = true;
  bc.postMessage({ type: 'who', tab: TAB_ID });
  await new Promise((r) => setTimeout(r, 180));
  askOtherTabs.pending = false;
  return new Set(otherTabs.values());
}

/* =========================================================
 * Settings modal
 * ======================================================= */
function openSettings() {
  $('setUndo').value = settings.undo;
  $('setUndoTotal').value = settings.undoTotal;
  $('setPreview').value = String(settings.preview);
  $('setFormat').value = settings.format;
  $('setQuality').value = settings.quality;
  $('setMeta').checked = settings.keepMeta;
  $('setZip').checked = settings.zip;
  $('setSessions').value = settings.sessions;
  $('setAnim').value = settings.anim;
  $('setFastDrag').checked = !!settings.fastDrag;
  $('setPrepare').checked = !!settings.prepare;
  $('setGpu').checked = !!settings.gpu;
  openModal('settingsModal');
}
function applySettingsForm() {
  const prevPreview = settings.preview;
  settings.undo = clamp(parseInt($('setUndo').value, 10) || 30, 5, 200);
  settings.undoTotal = clamp(parseInt($('setUndoTotal').value, 10) || 1000, 50, 20000);
  const pv = parseInt($('setPreview').value, 10);
  settings.preview = isNaN(pv) ? 1600 : pv;
  settings.format = $('setFormat').value;
  settings.quality = clamp(parseInt($('setQuality').value, 10) || 92, 10, 100);
  settings.keepMeta = $('setMeta').checked;
  settings.zip = $('setZip').checked;
  settings.fastDrag = $('setFastDrag').checked;
  settings.prepare = $('setPrepare').checked;
  settings.gpu = $('setGpu').checked;
  settings.sessions = clamp(parseInt($('setSessions').value, 10), 0, 10);
  settings.anim = clamp(parseInt($('setAnim').value, 10) || 0, 0, 1000);
  if (isNaN(settings.sessions)) settings.sessions = 3;
  saveSettings();
  for (const st of hist.per.values()) while (st.undo.length > settings.undo) st.undo.shift();
  while (hist.all.length > settings.undoTotal) forgetEntry(hist.all[0]);
  updateHistoryButtons();
  qualityRuler.setRange(10, 100, settings.quality);
  syncExportUI(); updateNamePreview(); Prepare.sync();
  if (prevPreview !== settings.preview) {
    items.forEach((i) => { i.preview = null; dropCaches(i); });
    previewLRU.length = 0;
    requestRender();
  }
  if (settings.sessions > 0) scheduleSave(); else pruneSessions().catch(() => {});
}

/* =========================================================
 * Keyboard shortcuts (desktop)
 * ======================================================= */
document.addEventListener('keydown', (e) => {
  if ($('editorView').hidden || e.target.matches('input, select, textarea')) return;
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); $('undoBtn').click(); }
  else if (mod && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) { e.preventDefault(); $('redoBtn').click(); }
  else if (mod && e.key.toLowerCase() === 'c') { $('copyBtn').click(); }
  else if (e.key === 'Escape' && selMode && !document.querySelector('.modal-bg:not([hidden])')) endSelect();
  else if (!mod && !e.altKey && /^Arrow(Left|Right|Up|Down)$/.test(e.key) && !selMode && !document.querySelector('.modal-bg:not([hidden])') && !e.target.closest('.strip-sort')) { if (stepPhoto(e.key)) e.preventDefault(); }
  else if (e.key === ' ' && !e.repeat) { e.preventDefault(); if (tab === 'magic') spaceDown = true; else showAlt(); }
});
document.addEventListener('keyup', (e) => { if (e.key === ' ') { spaceDown = false; hideAlt(); } });

/* =========================================================
 * Share target & service worker
 * ======================================================= */
async function pickUpShared() {
  if (!('caches' in window)) return;
  try {
    const cache = await caches.open('cheese-share');
    const keys = await cache.keys();
    const files = [];
    for (const req of keys) {
      const res = await cache.match(req);
      const blob = await res.blob();
      const name = decodeURIComponent(res.headers.get('X-Name') || '');
      files.push(new File([blob], name, { type: blob.type || res.headers.get('Content-Type') || 'image/jpeg', lastModified: Date.now() }));
      await cache.delete(req);
    }
    if (files.length) await addFiles(files);
  } catch (e) { console.warn('Share pickup failed', e); }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((reg) => reg.update()).catch(() => {});
  });
  // a new version took over: reload once to show it (or tell when photos are open)
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    if (!items.length) { reloaded = true; location.reload(); }
    else toast('Update installed — it is used the next time you open Say Cheese.', 4000);
  });
}

/* =========================================================
 * Back button: editor → start screen; on the start screen press twice to close
 * ======================================================= */
function pushView(view) { if (!history.state || history.state.view !== view) history.pushState({ view }, ''); }
let lastBack = 0;
window.addEventListener('popstate', () => {
  const openModalEl = [...document.querySelectorAll('.modal-bg')].find((m) => !m.hidden);
  if (openModalEl) {
    openModalEl.hidden = true;
    if (openModalEl.id === 'settingsModal') applySettingsForm();
    history.pushState({ view: $('editorView').hidden ? 'start' : 'editor' }, '');
    return;
  }
  if (!$('editorView').hidden) { goHome(); return; }
  if (Date.now() - lastBack < 2000) { history.back(); return; }
  lastBack = Date.now();
  toast('Press back again to close', 2000);
  history.pushState({ view: 'start' }, '');
});
function initHistory() {
  history.replaceState({ view: 'base' }, '', location.pathname);
  history.pushState({ view: 'start' }, '');
}

/* =========================================================
 * Init
 * ======================================================= */
document.querySelectorAll('.ver').forEach((el) => { el.textContent = 'v' + APP_VERSION; });
setTheme((() => { try { return localStorage.getItem('cheese-theme'); } catch (e) { return null; } })() || 'dark');
buildChips();
buildAutoChips();
buildFilterGrid();
setSegment($('formatToggle'), 'format', exportFormat);
qualityRuler.setValue(settings.quality);
$('qualityValue').textContent = settings.quality + '%';
syncExportUI();
Prepare.sync();
applyPin();
applyCropOrig();
updateHistoryButtons();
/* Desktop: no Photos/Files toggle — the picker accepts everything */
const isDesktop = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
if (isDesktop) {
  $('sourceToggle').hidden = true; $('sourceHint').hidden = true;
  $('pasteImgBtn').hidden = true; $('pasteHint').hidden = false;
  fileInput.accept = 'image/*,.zip,application/zip,application/x-zip-compressed,.xmp';
  $('drop').querySelector('p').innerHTML = '<strong>Click to choose photos</strong><br>or drag photos, folders or ZIP files here';
}

/* Scrolling lists: at the start / end they bounce a little, and the page does not scroll on
   (overscroll-behavior: contain in the CSS). Apple devices bounce by themselves. */
const NATIVE_BOUNCE = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent);
const REDUCED_MOTION = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
function bouncy(el, vertical = () => false) {
  let over = 0, last = null, timer = 0;
  const show = (anim) => {
    const v = over ? Math.sign(over) * 44 * (1 - Math.exp(-Math.abs(over) / 150)) : 0;
    el.style.transition = anim ? 'transform 320ms cubic-bezier(.25,.9,.3,1)' : 'none';
    el.style.transform = v ? (vertical() ? `translateY(${v}px)` : `translateX(${v}px)`) : '';
  };
  const release = () => { if (over) { over = 0; show(true); } };
  // d > 0: towards the start (finger moves right / down)
  const atEdge = (d) => {
    const v = vertical(), pos = v ? el.scrollTop : el.scrollLeft;
    const max = v ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;
    return max > 1 && ((d > 0 && pos <= 0.5) || (d < 0 && pos >= max - 1));
  };
  const pull = (d) => {
    if (REDUCED_MOTION) return;
    if (over) { const n = over + d; over = Math.sign(n) === Math.sign(over) ? clamp(n, -400, 400) : 0; show(false); }
    else if (d && atEdge(d)) { over = d; show(false); }
  };
  if (!NATIVE_BOUNCE) {
    const pos = (t) => (vertical() ? t.clientY : t.clientX);
    el.addEventListener('touchstart', (e) => { last = e.touches.length === 1 ? pos(e.touches[0]) : null; if (last === null) release(); }, { passive: true });
    el.addEventListener('touchmove', (e) => {
      if (last === null || e.touches.length !== 1) return;
      const c = pos(e.touches[0]); pull(c - last); last = c;
    }, { passive: true });
    const end = () => { last = null; release(); };
    el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  }
  return {
    atEdge,
    // a wheel step against the end: pull, and spring back when the wheel stops
    kick(delta) { if (NATIVE_BOUNCE) return; pull(-delta * 0.6); clearTimeout(timer); timer = setTimeout(release, 110); }
  };
}
/* Mouse wheel scrolls these rows sideways */
function wheelSideways(el, skip) {
  const b = bouncy(el, () => !!(skip && skip()));
  el.addEventListener('wheel', (e) => {
    if (e.ctrlKey) return;
    const unit = e.deltaMode === 1 ? 32 : 1;
    if (skip && skip()) { // a vertical list (photo grid)
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && b.atEdge(-e.deltaY)) { e.preventDefault(); b.kick(e.deltaY * unit); }
      return;
    }
    if (el.scrollWidth <= el.clientWidth + 1) return; // nothing to scroll: the page scrolls
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { if (b.atEdge(-e.deltaX)) b.kick(e.deltaX * unit); return; }
    e.preventDefault();
    if (b.atEdge(-e.deltaY)) { b.kick(e.deltaY * unit); return; } // at the end: bounce, the page stays
    el.scrollLeft += e.deltaY * unit;
  }, { passive: false });
}
wheelSideways($('strip'), () => settings.stripMode === 'grid');
['autoChips', 'filterGrid', 'adjChips', 'aspectChips'].forEach((id) => wheelSideways($(id)));

/* Side lists have no scrollbar: a fast-forward arrow on each side jumps to the other end.
 * An arrow is only there while a chip on its side is at least half out of view. */
function sideArrows(el) {
  const box = document.createElement('div');
  box.className = 'hs';
  el.parentNode.insertBefore(box, el);
  box.appendChild(el);
  const cs = getComputedStyle(el);
  box.style.setProperty('--hs-b', (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.marginBottom) || 0) + 'px');
  const mk = (side, path) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hs-btn ' + side; b.hidden = true;
    b.title = side === 'l' ? 'To the start' : 'To the end';
    b.innerHTML = `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`;
    b.addEventListener('click', () => el.scrollTo({ left: side === 'l' ? 0 : el.scrollWidth, behavior: REDUCED_MOTION ? 'auto' : 'smooth' }));
    box.appendChild(b);
    return b;
  };
  const L = mk('l', 'M12 6 6 12l6 6M18 6l-6 6 6 6'), R = mk('r', 'M6 6l6 6-6 6M12 6l6 6-6 6');
  let queued = false;
  const update = () => {
    queued = false;
    let left = false, right = false;
    if (el.offsetParent !== null && el.scrollWidth > el.clientWidth + 1) {
      const r = el.getBoundingClientRect();
      for (const c of el.children) {
        if (c.hidden) continue;
        const q = c.getBoundingClientRect(); if (!q.width) continue;
        if (r.left - q.left >= q.width / 2) left = true;
        if (q.right - r.right >= q.width / 2) right = true;
      }
    }
    L.hidden = !left; R.hidden = !right;
  };
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  el.addEventListener('scroll', later, { passive: true });
  new ResizeObserver(later).observe(el);
  new MutationObserver(later).observe(el, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'class'] });
  window.addEventListener('resize', later);
  later();
}
['autoChips', 'adjChips', 'filterGrid', 'fxChips', 'aspectChips'].forEach((id) => sideArrows($(id)));

/* Photo row: row / grid, tile size (Ctrl + wheel, pinch), resizable grid height */
function applyStrip() {
  const strip = $('strip'), wrap = $('stripWrap');
  strip.classList.toggle('grid', settings.stripMode === 'grid');
  wrap.classList.toggle('grid-mode', settings.stripMode === 'grid');
  strip.style.setProperty('--tile', settings.tile + 'px');
  strip.style.setProperty('--strip-h', settings.stripH + 'px');
  $('stripMode').querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset.mode === settings.stripMode));
}
$('stripMode').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  settings.stripMode = b.dataset.mode; saveSettings(); applyStrip();
  const t = cur() && cur().thumbEl; if (t) t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
});
/* Order of the photos: as loaded · date (capture date, else file date) · name — each up or down */
const nameCmp = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }).compare;
function photoTime(it) {
  const d = Exif.parseDate(metaOf(it).date);
  return d && !isNaN(d) ? d.getTime() : it.lastModified || 0;
}
function sortItems(keepView) {
  const [key, dir] = (settings.stripSort || '').split('-');
  const k = dir === 'desc' ? -1 : 1;
  const cmp = key === 'date' ? (a, b) => k * (photoTime(a) - photoTime(b) || nameCmp(a.name, b.name))
    : key === 'name' ? (a, b) => k * (nameCmp(a.name, b.name) || photoTime(a) - photoTime(b))
    : (a, b) => a.seq - b.seq;
  items.sort((a, b) => cmp(a, b) || a.seq - b.seq);
  const strip = $('strip'), add = strip.querySelector('.thumb.add');
  for (const it of items) if (it.thumbEl) strip.insertBefore(it.thumbEl, add);
  updateStripMarks();
  scheduleSave();
  const t = cur() && cur().thumbEl;
  if (t && !keepView) t.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
$('stripSort').value = settings.stripSort || '';
$('stripSort').addEventListener('change', (e) => { settings.stripSort = e.target.value; saveSettings(); sortItems(); e.target.blur(); });
// arrow keys: next / previous photo; in the grid also the photo above / below
function stepPhoto(key) {
  const c = cur(); if (!c || items.length < 2) return false;
  const i = items.indexOf(c);
  let next = null;
  if (key === 'ArrowLeft') next = items[i - 1];
  else if (key === 'ArrowRight') next = items[i + 1];
  else if (settings.stripMode === 'grid' && c.thumbEl) {
    const r = c.thumbEl.getBoundingClientRect(), cx = r.left + r.width / 2, down = key === 'ArrowDown';
    let best = null, bestRow = Infinity, bestDx = Infinity;
    for (const it of items) {
      if (!it.thumbEl || it === c) continue;
      const q = it.thumbEl.getBoundingClientRect();
      const dy = down ? q.top - r.top : r.top - q.top;
      if (dy < r.height / 2) continue; // not in a row below / above
      const dx = Math.abs(q.left + q.width / 2 - cx);
      if (dy < bestRow - 2 || (Math.abs(dy - bestRow) <= 2 && dx < bestDx)) { best = it; bestRow = dy; bestDx = dx; }
    }
    next = best;
  } else return false;
  if (next) selectItem(next.uid);
  return true;
}
function setTile(px) { settings.tile = Math.round(clamp(px, 40, 180)); applyStrip(); clearTimeout(setTile.t); setTile.t = setTimeout(saveSettings, 300); }
$('strip').addEventListener('wheel', (e) => {
  if (!e.ctrlKey) return;
  e.preventDefault();
  setTile(settings.tile * Math.exp(-e.deltaY * 0.002));
}, { passive: false });
(function stripPinch() {
  const pts = new Map(); let d0 = 0, t0 = 0;
  const el = $('strip');
  el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); t0 = settings.tile; if (longPress) { clearTimeout(longPress.timer); longPress = null; } } });
  el.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e);
    if (pts.size === 2 && d0) { const [a, b] = [...pts.values()]; setTile(t0 * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / d0); }
  });
  const end = (e) => { pts.delete(e.pointerId); if (pts.size < 2) d0 = 0; };
  el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
})();
(function stripResize() {
  const h = $('stripHandle'); let y0 = 0, h0 = 0, on = false;
  h.addEventListener('pointerdown', (e) => { on = true; y0 = e.clientY; h0 = $('strip').getBoundingClientRect().height; h.setPointerCapture(e.pointerId); });
  h.addEventListener('pointermove', (e) => { if (!on) return; settings.stripH = Math.round(clamp(h0 + e.clientY - y0, 80, 900)); applyStrip(); });
  const end = () => { if (on) { on = false; saveSettings(); } };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
})();

/* Wide layout: photo + info left, everything else right (fullscreen or a wide window) */
const EDITOR_ORDER = [...$('editorView').children].filter((el) => !el.classList.contains('col-left') && !el.classList.contains('col-right') && !el.classList.contains('col-divider'));
function applyLayout() {
  const w = innerWidth, h = innerHeight;
  const wide = (!!document.fullscreenElement || w >= 1000) && w / h >= 1.25 && w >= 640;
  if (wide !== wideOn) {
    wideOn = wide;
    document.body.classList.toggle('wide', wide);
    const ev = $('editorView'), L = $('colLeft'), R = $('colRight');
    if (wide) {
      L.append($('stage'));
      R.append($('infoBox'), $('stripWrap'), $('toolbar'), $('tabs'), $('panel-adjust'), $('panel-filters'), $('panel-crop'), $('panel-magic'), $('exportToggle'), $('panel-export'));
    } else {
      $('stageWrap').append($('stage'), $('toolbar'));
      EDITOR_ORDER.forEach((el) => ev.appendChild(el));
    }
    applyPin();
  }
  applyRightWidth();
  if (wide) {
    const ev = $('editorView');
    if (!ev.hidden) ev.style.height = Math.max(300, innerHeight - ev.getBoundingClientRect().top - 10) + 'px';
  } else $('editorView').style.height = '';
  requestAnimationFrame(() => { Ruler.redrawAll(); if (zoom.z > 1) applyZoom(); layoutCrop(); });
}
window.addEventListener('resize', applyLayout);

/* Divider between the columns (wide layout): drag to resize, double-click to reset */
function applyRightWidth() {
  const ev = $('editorView');
  if (!wideOn || !settings.rightW) { ev.style.removeProperty('--right-w'); return; }
  const max = Math.max(320, ev.getBoundingClientRect().width - 360);
  ev.style.setProperty('--right-w', clamp(settings.rightW, 300, max) + 'px');
}
(function colDivider() {
  const d = $('colDivider'); let on = false;
  d.addEventListener('pointerdown', (e) => { on = true; d.setPointerCapture(e.pointerId); d.classList.add('drag'); e.preventDefault(); });
  d.addEventListener('pointermove', (e) => {
    if (!on) return;
    const r = $('editorView').getBoundingClientRect();
    settings.rightW = Math.round(clamp(r.right - e.clientX - 5, 300, Math.max(320, r.width - 360)));
    applyRightWidth();
    if (zoom.z > 1) applyZoom();
  });
  const end = () => { if (!on) return; on = false; d.classList.remove('drag'); saveSettings(); Ruler.redrawAll(); layoutCrop(); scheduleDetail(); };
  d.addEventListener('pointerup', end); d.addEventListener('pointercancel', end);
  d.addEventListener('dblclick', () => { settings.rightW = 0; saveSettings(); applyRightWidth(); requestAnimationFrame(() => Ruler.redrawAll()); });
})();
document.addEventListener('fullscreenchange', () => setTimeout(applyLayout, 60));

const sharedLaunch = new URLSearchParams(location.search).has('share');
initHistory();
brushRuler.setValue(settings.brush); $('brushValue').textContent = settings.brush + ' px';

syncScopeMode(); applyClip();
applyStrip();
applyLayout();
showStart();
if (sharedLaunch) pickUpShared();
