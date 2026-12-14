/* =====================================================================
   NOIR Lab — interactive research demos (synthetic images, teaching only)
   ===================================================================== */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DPR = Math.min(devicePixelRatio || 1, 2);

  /* ---------------- synthetic brain MRI phantom ----------------
     labels: 0 bg, 1 skull/scalp, 2 CSF, 3 grey matter, 4 white matter,
             5 edema, 6 enhancing tumor, 7 necrotic core            */
  const N = 256;
  const L = new Uint8Array(N * N);
  (function buildLabels() {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = (x / (N - 1)) * 2 - 1, v = (y / (N - 1)) * 2 - 1, i = y * N + x;
      if ((u / 0.8) ** 2 + (v / 0.94) ** 2 > 1) { L[i] = 0; continue; }
      const a = Math.atan2(v, u), rip = 1 + 0.018 * Math.sin(a * 22) + 0.01 * Math.sin(a * 9);
      const br = ((u / 0.72) ** 2 + (v / 0.86) ** 2) / (rip * rip);
      if (br > 1) { L[i] = 1; continue; }
      // tumour (right hemisphere of the image)
      const tu = u - 0.34, tv = v + 0.2, tr = Math.hypot(tu, tv), ta = Math.atan2(tv, tu);
      if (tr < 0.085 * (1 + 0.14 * Math.sin(ta * 4 + 0.5))) { L[i] = 7; continue; }
      if (tr < 0.165 * (1 + 0.1 * Math.sin(ta * 5) + 0.05 * Math.sin(ta * 9))) { L[i] = 6; continue; }
      if (tr < 0.31 * (1 + 0.16 * Math.sin(ta * 3 + 1) + 0.08 * Math.sin(ta * 7)) && br < 0.95) { L[i] = 5; continue; }
      // lateral ventricles
      let vent = false;
      for (const s of [-1, 1]) {
        const cu = u - s * 0.1, cv = v + 0.02, c = Math.cos(s * 0.28), sn = Math.sin(s * 0.28);
        const ru = cu * c + cv * sn, rv = -cu * sn + cv * c;
        if ((ru / 0.055) ** 2 + (rv / 0.24) ** 2 < 1) vent = true;
      }
      if (vent || (Math.abs(u) < 0.01 && Math.abs(v) > 0.45)) { L[i] = 2; continue; }
      // cortex with sulci
      const d = 1 - Math.sqrt(br), fold = Math.sin(a * 26 + Math.sin(a * 5) * 2);
      if (d < 0.05 && fold > 0.9) { L[i] = 2; continue; }
      L[i] = d < 0.055 + 0.035 * (0.5 + 0.5 * fold) ? 3 : 4;
    }
  })();

  const CONTRASTS = {
    "T1c":   [0, 0.82, 0.12, 0.45, 0.62, 0.36, 0.96, 0.14],
    "T2":    [0, 0.30, 0.95, 0.60, 0.40, 0.84, 0.62, 0.90],
    "FLAIR": [0, 0.34, 0.07, 0.55, 0.44, 0.93, 0.70, 0.30],
  };
  // fixed noise field so images are stable
  const NOISE = new Float32Array(N * N);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N * N; i++) NOISE[i] = (rnd() + rnd() + rnd()) / 1.5 - 1;

  const cache = {};
  function intensity(contrast) {
    if (cache[contrast]) return cache[contrast];
    const k = CONTRASTS[contrast], raw = new Float32Array(N * N), out = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) raw[i] = k[L[i]] + (L[i] ? NOISE[i] * 0.035 : 0);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { // light blur
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const yy = y + dy, xx = x + dx;
        if (yy >= 0 && yy < N && xx >= 0 && xx < N) { s += raw[yy * N + xx]; n++; }
      }
      out[y * N + x] = s / n;
    }
    return (cache[contrast] = out);
  }
  function toCanvas(arr, mixNoise = 0) {
    const c = document.createElement("canvas"); c.width = c.height = N;
    const x = c.getContext("2d"), im = x.createImageData(N, N);
    for (let i = 0; i < N * N; i++) {
      let g = arr[i];
      if (mixNoise) g = g * (1 - mixNoise) + (0.45 + NOISE[(i * 7919) % (N * N)] * 0.4) * mixNoise;
      const val = Math.max(0, Math.min(255, g * 255));
      im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = val; im.data[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return c;
  }
  const SEG_COL = { 5: [61, 220, 132], 6: [255, 210, 63], 7: [255, 77, 77] };
  const SEG_NAME = { 5: "Peritumoral edema", 6: "Enhancing tumor", 7: "Necrotic core" };
  const TISSUE_NAME = { 0: "Background", 1: "Skull and scalp", 2: "Cerebrospinal fluid", 3: "Grey matter", 4: "White matter" };
  const segCanvas = (function () {
    const c = document.createElement("canvas"); c.width = c.height = N;
    const x = c.getContext("2d"), im = x.createImageData(N, N);
    for (let i = 0; i < N * N; i++) {
      const col = SEG_COL[L[i]]; if (!col) continue;
      im.data[i * 4] = col[0]; im.data[i * 4 + 1] = col[1]; im.data[i * 4 + 2] = col[2]; im.data[i * 4 + 3] = 150;
    }
    x.putImageData(im, 0, 0);
    return c;
  })();

  // fit a square image inside a canvas
  function fitCanvas(cv) {
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return null;
    if (cv.width !== Math.round(w * DPR) || cv.height !== Math.round(h * DPR)) { cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR); }
    const ctx = cv.getContext("2d"); ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const s = Math.min(w, h) - 16;
    return { ctx, w, h, s, ox: (w - s) / 2, oy: (h - s) / 2 };
  }
  const watch = (el, fn) => { if ("ResizeObserver" in window) new ResizeObserver(fn).observe(el); addEventListener("hashchange", () => setTimeout(fn, 30)); };

  /* =============== 1. Segmentation with microscope lens =============== */
  (function seg() {
    const cv = $("#seg-canvas"); if (!cv) return;
    const read = $("#seg-read"), hint = $("#seg-hint"), full = $("#seg-full");
    const base = toCanvas(intensity("T1c"));
    const micro = "data:image/svg+xml," + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#000" stroke-width="4.5"><path d="M13 3l6 3.5-4.5 8.5-6-3.5z"/><path d="M9.5 13l-3 5.5"/><path d="M19.5 9.5c4.5 2.5 6 8.5 3 13"/><path d="M11 22.5h11M8 28.5h17M16.5 22.5v6"/></g><g stroke="#f2b33d" stroke-width="2"><path d="M13 3l6 3.5-4.5 8.5-6-3.5z"/><path d="M9.5 13l-3 5.5"/><path d="M19.5 9.5c4.5 2.5 6 8.5 3 13"/><path d="M11 22.5h11M8 28.5h17M16.5 22.5v6"/></g></g><circle cx="6" cy="19.5" r="1.8" fill="#8fe3ff"/></svg>`);
    cv.style.cursor = `url("${micro}") 6 20, crosshair`;
    let p = null, showAll = false;

    function draw() {
      const f = fitCanvas(cv); if (!f) return;
      const { ctx, w, h, s, ox, oy } = f;
      ctx.clearRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(base, ox, oy, s, s);
      if (showAll) { ctx.drawImage(segCanvas, ox, oy, s, s); }
      let label = null;
      if (p) {
        const R = Math.max(46, s * 0.19), Z = 1.7;
        ctx.save();
        ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = "#000"; ctx.fillRect(p.x - R, p.y - R, 2 * R, 2 * R);
        const zx = p.x - (p.x - ox) * Z, zy = p.y - (p.y - oy) * Z;
        ctx.drawImage(base, zx, zy, s * Z, s * Z);
        ctx.drawImage(segCanvas, zx, zy, s * Z, s * Z);
        ctx.restore();
        ctx.strokeStyle = "#f2b33d"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "rgba(242,179,61,.6)"; ctx.lineWidth = 1;
        for (let k = 0; k < 4; k++) {
          const a = (k * Math.PI) / 2;
          ctx.beginPath(); ctx.moveTo(p.x + Math.cos(a) * (R - 8), p.y + Math.sin(a) * (R - 8)); ctx.lineTo(p.x + Math.cos(a) * (R + 6), p.y + Math.sin(a) * (R + 6)); ctx.stroke();
        }
        const gx = Math.floor(((p.x - ox) / s) * N), gy = Math.floor(((p.y - oy) / s) * N);
        if (gx >= 0 && gy >= 0 && gx < N && gy < N) label = L[gy * N + gx];
      }
      $$(".seg-legend [data-l]").forEach((el) => el.classList.toggle("on", +el.dataset.l === label));
      if (label == null) read.innerHTML = "Move the microscope over the scan to reveal the tumor's compartments.";
      else if (SEG_NAME[label]) read.innerHTML = `<b style="color:rgb(${SEG_COL[label]})">${SEG_NAME[label]}</b> · ${({5: "swelling around the tumor, bright on FLAIR", 6: "active tumor that takes up contrast", 7: "dead tissue at the tumor's center"})[label]}`;
      else read.innerHTML = `${TISSUE_NAME[label]} <span class="muted">· healthy tissue, no segmentation label</span>`;
    }
    const pos = (e) => { const b = cv.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
    cv.addEventListener("pointermove", (e) => { p = pos(e); hint.classList.add("gone"); draw(); });
    cv.addEventListener("pointerdown", (e) => { p = pos(e); hint.classList.add("gone"); draw(); });
    cv.addEventListener("pointerleave", () => { p = null; draw(); });
    full.addEventListener("click", () => { showAll = !showAll; full.textContent = showAll ? "Hide full segmentation" : "Show full segmentation"; full.classList.toggle("on", showAll); draw(); });
    watch(cv, draw); draw();
  })();

  /* =============== 2. Radiogenomics: imaging signs → molecular profile =============== */
  (function rg() {
    const root = $("#demo-rg"); if (!root) return;
    const feats = { mismatch: false, ring: false, necrosis: false, calc: false };
    function update() {
      let idh = 0.5, codel = 0.3;
      if (feats.mismatch) { idh += 0.38; codel -= 0.22; }
      if (feats.ring) idh -= 0.24;
      if (feats.necrosis) idh -= 0.2;
      if (feats.calc) { codel += 0.42; idh += 0.12; }
      idh = Math.max(0.05, Math.min(0.95, idh)); codel = Math.max(0.05, Math.min(0.95, codel));
      $("#rg-idh").style.width = idh * 100 + "%"; $("#rg-codel").style.width = codel * 100 + "%";
      $("#rg-idh-v").textContent = idh > 0.65 ? "Likely mutant" : idh < 0.35 ? "Likely wildtype" : "Uncertain";
      $("#rg-codel-v").textContent = codel > 0.6 ? "Likely codeleted" : codel < 0.25 ? "Likely intact" : "Uncertain";
      const any = Object.values(feats).some(Boolean);
      $("#rg-profile").textContent = !any ? "Select imaging signs to build a profile."
        : idh < 0.35 ? "Pattern suggests an IDH-wildtype glioblastoma."
        : idh > 0.65 && codel > 0.6 ? "Pattern suggests an oligodendroglioma (IDH-mutant, 1p/19q-codeleted)."
        : idh > 0.65 ? "Pattern suggests an IDH-mutant astrocytoma."
        : "Mixed signs: the molecular profile is indeterminate.";
      // tumour drawing
      $("#rg-ring").style.opacity = feats.ring ? 1 : 0;
      $("#rg-nec").style.opacity = feats.necrosis ? 1 : 0;
      $("#rg-calc").style.opacity = feats.calc ? 1 : 0;
      $("#rg-mm").style.opacity = feats.mismatch ? 1 : 0;
      $("#rg-plain").style.opacity = feats.mismatch ? 0 : 1;
    }
    $$(".rg-feat", root).forEach((b) => b.addEventListener("click", () => {
      feats[b.dataset.f] = !feats[b.dataset.f]; b.classList.toggle("on", feats[b.dataset.f]); b.setAttribute("aria-pressed", feats[b.dataset.f]); update();
    }));
    update();
  })();

  /* =============== 3. Treatment response game =============== */
  (function tx() {
    const root = $("#demo-tx"); if (!root) return;
    const svg = $("#tx-svg"), tum = $("#tx-tumor"), halo = $("#tx-halo"), fx = $("#tx-fx"), mouth = $("#tx-mouth"), brows = $("#tx-brows");
    const CX = 168, CY = 96;
    let s = 1, e = 1, surgery = false, rtCount = 0, busy = false;
    const log = $("#tx-log");
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    function setTumor(sv, ev) {
      tum.setAttribute("transform", `translate(${CX} ${CY}) scale(${sv})`);
      halo.setAttribute("transform", `translate(${CX} ${CY}) scale(${Math.max(sv * 1.05, ev)})`);
      const m = Math.max(-6, Math.min(6, (sv - 0.6) * 12)); // smile → frown as it shrinks
      mouth.setAttribute("d", `M-11 12 Q0 ${12 + m} 11 12`);
      brows.setAttribute("d", sv < 0.55 ? "M-16 -14 L-6 -10 M16 -14 L6 -10" : "M-16 -11 L-6 -12 M16 -11 L6 -12");
    }
    function tween(to, toE, ms = 800) {
      return new Promise((res) => {
        const s0 = s, e0 = e, t0 = performance.now();
        (function step(t) {
          const k = reduced ? 1 : Math.min(1, (t - t0) / ms), q = ease(k);
          setTumor(s0 + (to - s0) * q, e0 + (toE - e0) * q);
          if (k < 1) requestAnimationFrame(step); else { s = to; e = toE; res(); }
        })(t0);
      });
    }
    const NS = "http://www.w3.org/2000/svg";
    const el = (tag, attrs) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); fx.appendChild(n); return n; };
    const wait = (ms) => new Promise((r) => setTimeout(r, reduced ? 0 : ms));
    function status() {
      const area = s * s, ch = Math.round((area - 1) * 100);
      $("#tx-size").style.width = Math.max(2, Math.min(100, area * 80)) + "%";
      $("#tx-pct").textContent = s < 0.12 ? "0%" : `${ch > 0 ? "+" : ""}${ch}%`;
      const r = s < 0.12 ? ["Complete response", "cr"] : ch <= -50 ? ["Partial response", "pr"] : ch >= 25 ? ["Progressive disease", "pd"] : ["Stable disease", "sd"];
      const b = $("#tx-rano"); b.textContent = r[0]; b.className = "rano " + r[1];
      $("#tx-surgery").disabled = surgery;
    }
    function note(t) { const li = document.createElement("li"); li.innerHTML = t; log.prepend(li); while (log.children.length > 4) log.lastChild.remove(); }

    const T = {
      async surgery() {
        surgery = true;
        const knife = el("path", { d: "M70 30 l40 46", stroke: "#fbf4e6", "stroke-width": 3, "stroke-linecap": "round", class: "fx-slash" });
        await wait(500); knife.remove();
        await tween(s * 0.38, e * 0.75);
        note("<b>Surgical resection</b> removed most of the visible tumor.");
      },
      async rt() {
        rtCount++;
        const beams = [[0, 0], [336, 10], [20, 200], [320, 200]].map(([x, y]) => el("line", { x1: x, y1: y, x2: CX, y2: CY, stroke: "#8fe3ff", "stroke-width": 2.5, class: "fx-beam" }));
        await wait(700); beams.forEach((b) => b.remove());
        if (rtCount === 1) {
          await tween(Math.min(1.25, s * 1.25), e * 1.3, 700);
          note("<b>Radiotherapy</b>: the lesion looks <em>bigger</em>. Is it true progression or <b>pseudoprogression</b>? Our models help tell them apart.");
          await wait(1100);
          await tween(s * 0.55, e * 0.8);
          note("Follow-up scan: it was pseudoprogression. The tumor is responding.");
        } else { await tween(s * 0.8, e * 0.9); note("<b>Radiotherapy</b> shrank the tumor further."); }
      },
      async tmz() {
        const pills = [0, 1, 2, 3, 4].map((k) => el("rect", { x: CX - 40 + k * 18, y: 6, width: 12, height: 6, rx: 3, fill: k % 2 ? "#f2b33d" : "#fbf4e6", class: "fx-pill", style: `animation-delay:${k * 80}ms` }));
        await wait(800); pills.forEach((p) => p.remove());
        await tween(s * 0.82, e);
        note("<b>Temozolomide</b> chemotherapy slowed and shrank the tumor.");
      },
      async bev() {
        await tween(s * 0.95, Math.max(0.3, e * 0.45), 900);
        note("<b>Bevacizumab</b> reduced the swelling. Caution: less enhancement can be a <b>pseudoresponse</b>.");
      },
      async immuno() {
        const cells = [];
        for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; cells.push(el("circle", { cx: CX + Math.cos(a) * 90, cy: CY + Math.sin(a) * 70, r: 4, fill: "#8fe3ff", class: "fx-cell", style: `--dx:${-Math.cos(a) * 70}px;--dy:${-Math.sin(a) * 55}px` })); }
        await wait(900); cells.forEach((c) => c.remove());
        await tween(s * 0.85, e * 0.95);
        note("<b>Immunotherapy</b>: immune cells attacked the tumor.");
      },
      async ttf() {
        const rings = [0, 1, 2].map((k) => el("circle", { cx: CX, cy: CY, r: 20, fill: "none", stroke: "#f2b33d", "stroke-width": 2, class: "fx-ring", style: `animation-delay:${k * 160}ms` }));
        await wait(900); rings.forEach((r) => r.remove());
        await tween(s * 0.9, e);
        note("<b>Tumor treating fields</b> disrupted cell division.");
      },
    };
    $$(".tx-btn", root).forEach((b) => b.addEventListener("click", async () => {
      if (busy || s < 0.12) return;
      busy = true; root.classList.add("busy");
      await T[b.dataset.t]();
      if (s < 0.12) { await tween(0.04, 0.04, 500); note("<b>No measurable disease.</b> Regular MRI surveillance continues."); }
      busy = false; root.classList.remove("busy"); status();
    }));
    $("#tx-reset").addEventListener("click", async () => {
      if (busy) return; surgery = false; rtCount = 0; log.innerHTML = "";
      await tween(1, 1, 500); status(); note("New patient. Choose a treatment.");
    });
    setTumor(1, 1); status(); note("Choose a treatment to see how the tumor responds.");
  })();

  /* =============== 4. Generative model: denoise to synthesize a sequence =============== */
  (function gen() {
    const cv = $("#gen-canvas"); if (!cv) return;
    const slider = $("#gen-step"), lbl = $("#gen-lbl"), play = $("#gen-play");
    let contrast = "FLAIR", frames = {};
    const STEPS = 20;
    function frame(c, k) {
      const key = c + k;
      if (!frames[key]) frames[key] = toCanvas(intensity(c), Math.pow(1 - k / STEPS, 1.4));
      return frames[key];
    }
    function draw() {
      const f = fitCanvas(cv); if (!f) return;
      const { ctx, w, h, s, ox, oy } = f, k = +slider.value;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(frame(contrast, k), ox, oy, s, s);
      ctx.fillStyle = "rgba(242,179,61,.9)"; ctx.font = "500 11px 'IBM Plex Mono', monospace";
      ctx.fillText(k === 0 ? "pure noise" : k === STEPS ? `synthetic ${contrast}` : `denoising ${k}/${STEPS}`, ox + 6, oy + 16);
      lbl.textContent = k === STEPS ? `Synthesized ${contrast} sequence` : `Step ${k} of ${STEPS}`;
    }
    slider.addEventListener("input", draw);
    $$(".gen-c").forEach((b) => b.addEventListener("click", () => {
      contrast = b.dataset.c; $$(".gen-c").forEach((x) => x.classList.toggle("on", x === b)); draw();
    }));
    let timer = null;
    play.addEventListener("click", () => {
      clearInterval(timer);
      slider.value = 0; draw();
      timer = setInterval(() => { slider.value = +slider.value + 1; draw(); if (+slider.value >= STEPS) clearInterval(timer); }, reduced ? 0 : 110);
    });
    watch(cv, draw); draw();
  })();
})();
