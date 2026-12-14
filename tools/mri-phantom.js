/* NOIR Lab — synthetic MRI phantom generator (offline tool, not loaded by the site).
   Produces img/mri-{t1c,t2,flair}.jpg, img/mri-seg.png and img/mri-labels.png.
   To regenerate: temporarily load this from index.html after demos.js runs, open the page,
   and call window.__noirExport() in the console; it returns data URLs for each image.
   Label image encoding: grey value = label * 32
   (0 bg, 1 skull/scalp, 2 CSF, 3 grey matter, 4 white matter, 5 edema, 6 enhancing, 7 necrotic). */
(function () {
  "use strict";
  /* ---------------- synthetic brain MRI phantom ----------------
     Built at 2x resolution and averaged down (partial-volume edges), then
     blurred, shaded by a coil bias field and given Rician noise.
     Display labels L: 0 bg, 1 skull/scalp, 2 CSF, 3 grey matter,
                       4 white matter, 5 edema, 6 enhancing tumor, 7 necrotic core */
  const N = 256, SS = 2, M = N * SS;
  const L = new Uint8Array(N * N);
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function vnoise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  function fbm(x, y, o = 3) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x * f, y * f); n += a; f *= 2.03; a *= 0.5; } return s / n; }

  // tissue codes
  const BG = 0, SKIN = 1, FAT = 2, BONE = 3, DIPLOE = 4, CSF = 5, GM = 6, WM = 7, DGM = 8, ED = 9, ENH = 10, NEC = 11, CHOR = 12;
  const TO_LABEL = [0, 1, 1, 1, 1, 2, 3, 4, 3, 5, 6, 7, 2];
  const TX = 0.34, TY = -0.2; // tumour centre (image right = patient left)
  const TIS = new Uint8Array(M * M), TEX = new Float32Array(M * M);
  const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

  function brainTissue(u, v) {
    const s = u < 0 ? -1 : 1, au = Math.abs(u);
    // lateral ventricles: frontal horns → bodies → atria
    if (v > -0.33 && v < 0.42) {
      const cx = 0.07 + 0.11 * smooth(-0.1, 0.36, v) + 0.03 * smooth(0.3, 0.42, v);
      const w = 0.022 + 0.034 * Math.exp(-(((v + 0.2) / 0.08) ** 2)) + 0.03 * Math.exp(-(((v - 0.31) / 0.06) ** 2)) + 0.004 * (fbm(u * 12, v * 12, 2) - 0.5);
      const endTaper = Math.min(1, (v + 0.33) / 0.05, (0.42 - v) / 0.05);
      if (Math.abs(au - cx) < w * endTaper) {
        if (Math.hypot(au - 0.17, v - 0.33) < 0.026 + 0.008 * fbm(u * 20, v * 20, 2)) return CHOR;
        return CSF;
      }
    }
    // third ventricle
    if (au < 0.007 && v > 0.02 && v < 0.2) return CSF;
    // deep grey: caudate heads, thalami, putamen
    if (((au - 0.125) / 0.04) ** 2 + ((v + 0.16) / 0.075) ** 2 < 1) return DGM;
    if (((au - 0.075) / 0.062) ** 2 + ((v - 0.11) / 0.095) ** 2 < 1) return DGM;
    // interhemispheric fissure (front and back), medial cortex
    if (v < -0.36 || v > 0.46) { const mu = Math.abs(u + 0.012 * (fbm(1, v * 6, 2) - 0.5)); if (mu < 0.006) return CSF; if (mu < 0.04) return GM; }
    return WM;
  }

  function tissueAt(u0, v0) {
    // outer layers use undeformed coordinates
    const rx = 0.79 - 0.035 * Math.max(0, -v0), ry = 0.95;
    const hr = Math.sqrt((u0 / rx) ** 2 + (v0 / ry) ** 2) * (1 + 0.01 * (fbm(u0 * 3 + 9, v0 * 3, 2) - 0.5));
    if (hr > 1) return BG;
    const t = 1 - hr;
    if (t < 0.012) return SKIN;
    if (t < 0.038 + 0.01 * fbm(u0 * 5, v0 * 5, 2)) return FAT;
    if (t < 0.048) return BONE;
    if (t < 0.062 + 0.008 * fbm(u0 * 7 + 3, v0 * 7, 2)) return DIPLOE;
    if (t < 0.072) return BONE;
    // tumour (own geometry, undeformed)
    const tdx = u0 - TX, tdy = v0 - TY, tr = Math.hypot(tdx, tdy), tc = tdx / (tr || 1), ts = tdy / (tr || 1);
    let edemaR = 0;
    if (tr < 0.45) {
      const R = 0.15 * (0.75 + 0.55 * fbm(3 + tc * 1.4, 3 + ts * 1.4));
      const rim = 0.032 + 0.03 * fbm(7 + tc * 2.5, 1 + ts * 2.5);
      if (tr < R - rim) return NEC;
      if (tr < R) return ENH;
      edemaR = R * (1.55 + 0.9 * fbm(11 + tc * 2.2, 5 + ts * 2.2));
    }
    // mass effect: tissue around the tumour is pushed outward
    const d2 = tdx * tdx + tdy * tdy, push = 1 - 0.2 * Math.exp(-d2 / 0.07);
    const u = TX + tdx * push, v = TY + tdy * push;
    if (t < 0.082) return CSF; // subarachnoid space
    // cortex: sulci run inward from the surface
    const db = t - 0.082, a = Math.atan2(v, u), rr = Math.hypot(u, v);
    // gyri: winding contour lines of a warped noise field, confined to the cortical band
    const wu = u + 0.06 * (fbm(u * 3 + 5, v * 3 + 2, 2) - 0.5), wv = v + 0.06 * (fbm(u * 3 + 1, v * 3 + 9, 2) - 0.5);
    const F = fbm(wu * 9 + 3, wv * 9 + 7, 3), dF = Math.abs(F - 0.5);
    const band = 0.14 + 0.06 * fbm(u * 4 + 2, v * 4, 2);
    let tis;
    if (db < band && dF < 0.014 * (1 - db / (band + 0.02)) + 0.004) tis = CSF;
    else if (db < 0.034 || (db < band + 0.02 && dF < 0.1 - 0.35 * Math.max(0, db - band + 0.06))) tis = GM;
    else tis = brainTissue(u, v);
    if (edemaR && tr < edemaR && (tis === WM || tis === DGM)) tis = ED;
    return tis;
  }

  let built = false;
  const ready = true;
  function build() {
    if (built) return; built = true;
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) {
      const u = ((x + 0.5) / M) * 2 - 1, v = ((y + 0.5) / M) * 2 - 1, i = y * M + x;
      const t = tissueAt(u, v);
      TIS[i] = t;
      TEX[i] = t === BG ? 0 : fbm(u * 18 + t, v * 18, 2) - 0.5;
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) L[y * N + x] = TO_LABEL[TIS[(y * SS + 1) * M + x * SS + 1]];
  }

  //            BG  SKIN FAT  BONE DIPL CSF  GM   WM   DGM  ED   ENH  NEC  CHOR
  const CONTRASTS = {
    "T1c":   [0, .42, .9, .03, .66, .1, .43, .63, .5, .37, .97, .17, .82],
    "T2":    [0, .4, .6, .03, .5, .97, .6, .38, .52, .83, .64, .9, .72],
    "FLAIR": [0, .44, .72, .03, .55, .06, .56, .41, .5, .9, .68, .3, .35],
  };
  const TEXAMP = [0, .1, .08, .2, .25, .04, .09, .07, .08, .12, .3, .5, .2];

  // seeded gaussian noise fields
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
  const N1 = new Float32Array(N * N), N2 = new Float32Array(N * N), NOISE = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { N1[i] = gauss(); N2[i] = gauss(); NOISE[i] = Math.max(-1, Math.min(1, gauss() * 0.5)); }

  const cache = {};
  function intensity(contrast) {
    if (cache[contrast]) return cache[contrast];
    build();
    const k = CONTRASTS[contrast], lo = new Float32Array(N * N), out = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {   // 2x2 average = partial volume
      let s = 0;
      for (let dy = 0; dy < SS; dy++) for (let dx = 0; dx < SS; dx++) {
        const i = (y * SS + dy) * M + x * SS + dx, t = TIS[i];
        s += k[t] * (1 + TEX[i] * TEXAMP[t] * 2);
      }
      lo[y * N + x] = s / (SS * SS);
    }
    const G = [1, 2, 1];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {   // gaussian blur, bias field, Rician noise
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy, xx = x + dx;
        if (yy < 0 || yy >= N || xx < 0 || xx >= N) continue;
        const w = G[dy + 1] * G[dx + 1]; s += lo[yy * N + xx] * w; n += w;
      }
      const u = (x / N) * 2 - 1, v = (y / N) * 2 - 1;
      const bias = 0.9 + 0.16 * (u * u + v * v) + 0.1 * (fbm(u * 1.1 + 4, v * 1.1, 2) - 0.5) - 0.04 * v;
      const sig = 0.022, I = (s / n) * bias, i = y * N + x;
      out[i] = Math.min(1, Math.sqrt((I + sig * N1[i]) ** 2 + (sig * N2[i]) ** 2));
    }
    return (cache[contrast] = out);
  }
  window.__noirExport = () => {
    const lab = document.createElement("canvas"); lab.width = lab.height = N;
    const lx = lab.getContext("2d"), li = lx.createImageData(N, N);
    build();
    for (let i = 0; i < N * N; i++) { li.data[i * 4] = li.data[i * 4 + 1] = li.data[i * 4 + 2] = L[i] * 32; li.data[i * 4 + 3] = 255; }
    lx.putImageData(li, 0, 0);
    const nz = document.createElement("canvas"); nz.width = nz.height = N;
    const nx = nz.getContext("2d"), ni = nx.createImageData(N, N);
    for (let i = 0; i < N * N; i++) { const g = Math.max(0, Math.min(255, (0.42 + NOISE[(i * 7919) % (N * N)] * 0.42) * 255)); ni.data[i * 4] = ni.data[i * 4 + 1] = ni.data[i * 4 + 2] = g; ni.data[i * 4 + 3] = 255; }
    nx.putImageData(ni, 0, 0);
    return { "mri-t1c": toCanvas(intensity("T1c")).toDataURL(), "mri-t2": toCanvas(intensity("T2")).toDataURL(), "mri-flair": toCanvas(intensity("FLAIR")).toDataURL(),
             "mri-seg": segCanvas().toDataURL(), "mri-labels": lab.toDataURL(), "mri-noise": nz.toDataURL() };
  };
  function toCanvas(arr, mixNoise = 0) {
    const c = document.createElement("canvas"); c.width = c.height = N;
    const x = c.getContext("2d"), im = x.createImageData(N, N);
    for (let i = 0; i < N * N; i++) {
      let g = arr[i];
      if (mixNoise) g = g * (1 - mixNoise) + (0.42 + NOISE[(i * 7919) % (N * N)] * 0.42) * mixNoise;
      const val = Math.max(0, Math.min(255, g * 255));
      im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = val; im.data[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return c;
  }

  const SEG_COL = { 5: [61, 220, 132], 6: [255, 210, 63], 7: [255, 77, 77] };
  let _seg = null;
  const segCanvas = () => _seg || (_seg = (function () {
    build();
    const c = document.createElement("canvas"); c.width = c.height = N;
    const x = c.getContext("2d"), im = x.createImageData(N, N);
    for (let i = 0; i < N * N; i++) {
      const col = SEG_COL[L[i]]; if (!col) continue;
      im.data[i * 4] = col[0]; im.data[i * 4 + 1] = col[1]; im.data[i * 4 + 2] = col[2]; im.data[i * 4 + 3] = 125;
    }
    x.putImageData(im, 0, 0);
    return c;
  })());
})();
