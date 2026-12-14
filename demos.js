/* =====================================================================
   NOIR Lab — interactive research demos (synthetic images, teaching only)
   ===================================================================== */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DPR = Math.min(devicePixelRatio || 1, 2);

  /* ---------------- synthetic brain MRI (pre-rendered) ----------------
     Images are generated offline by tools/mri-phantom.js and loaded on demand.
     Label map: grey value / 32 → 0 bg, 1 skull/scalp, 2 CSF, 3 grey matter,
                4 white matter, 5 edema, 6 enhancing tumor, 7 necrotic core */
  const N = 256;
  const L = new Uint8Array(N * N);
  const IMG = {};
  const loadImg = (src) => new Promise((res) => { const i = new Image(); i.decoding = "async"; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  let assets = null;
  const onReady = [];
  function getAssets() {
    if (assets) return assets;
    assets = Promise.all(["img/mri-t1c.jpg", "img/mri-t2.jpg", "img/mri-flair.jpg", "img/mri-seg.png", "img/mri-labels.png"].map(loadImg))
      .then(([t1c, t2, flair, seg, lab]) => {
        Object.assign(IMG, { T1c: t1c, T2: t2, FLAIR: flair, seg });
        if (lab) {
          const c = document.createElement("canvas"); c.width = c.height = N;
          const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(lab, 0, 0);
          const d = x.getImageData(0, 0, N, N).data;
          for (let i = 0; i < N * N; i++) L[i] = Math.min(7, Math.round(d[i * 4] / 32));
        }
        onReady.forEach((f) => f());
      });
    return assets;
  }
  // start loading when the demos come near the viewport
  const demosEl = $(".demos");
  if (demosEl && "IntersectionObserver" in window) {
    const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { getAssets(); io.disconnect(); } }, { rootMargin: "600px" });
    io.observe(demosEl);
  } else getAssets();

  // random noise image for the diffusion demo (cheap to make on the fly)
  let noiseCanvas = null;
  function getNoise() {
    if (noiseCanvas) return noiseCanvas;
    noiseCanvas = document.createElement("canvas"); noiseCanvas.width = noiseCanvas.height = N;
    const x = noiseCanvas.getContext("2d"), im = x.createImageData(N, N);
    for (let i = 0; i < N * N; i++) {
      const g = 107 + (Math.random() + Math.random() + Math.random() - 1.5) * 120;
      im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = g; im.data[i * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return noiseCanvas;
  }

  const SEG_COL = { 5: [61, 220, 132], 6: [255, 210, 63], 7: [255, 77, 77] };
  const SEG_NAME = { 5: "Peritumoral edema", 6: "Enhancing tumor", 7: "Necrotic core" };
  const TISSUE_NAME = { 0: "Background", 1: "Skull and scalp", 2: "Cerebrospinal fluid", 3: "Grey matter", 4: "White matter" };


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
    let base = null;
    const micro = "data:image/svg+xml," + encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#000" stroke-width="4.5"><path d="M13 3l6 3.5-4.5 8.5-6-3.5z"/><path d="M9.5 13l-3 5.5"/><path d="M19.5 9.5c4.5 2.5 6 8.5 3 13"/><path d="M11 22.5h11M8 28.5h17M16.5 22.5v6"/></g><g stroke="#f2b33d" stroke-width="2"><path d="M13 3l6 3.5-4.5 8.5-6-3.5z"/><path d="M9.5 13l-3 5.5"/><path d="M19.5 9.5c4.5 2.5 6 8.5 3 13"/><path d="M11 22.5h11M8 28.5h17M16.5 22.5v6"/></g></g><circle cx="6" cy="19.5" r="1.8" fill="#8fe3ff"/></svg>`);
    cv.style.cursor = `url("${micro}") 6 20, crosshair`;
    let p = null, showAll = false;

    function draw() {
      const f = fitCanvas(cv); if (!f) return;
      const { ctx, w, h, s, ox, oy } = f;
      ctx.clearRect(0, 0, w, h);
      if (!base) { if (!IMG.T1c) { ctx.fillStyle = "#5a4a3a"; ctx.font = "12px 'IBM Plex Mono', monospace"; ctx.fillText("Loading scan…", w / 2 - 44, h / 2); return; } base = IMG.T1c; }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(base, ox, oy, s, s);
      if (showAll) { ctx.drawImage(IMG.seg, ox, oy, s, s); }
      let label = null;
      if (p) {
        const R = Math.max(46, s * 0.19), Z = 1.7;
        ctx.save();
        ctx.beginPath(); ctx.arc(p.x, p.y, R, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = "#000"; ctx.fillRect(p.x - R, p.y - R, 2 * R, 2 * R);
        const zx = p.x - (p.x - ox) * Z, zy = p.y - (p.y - oy) * Z;
        ctx.drawImage(base, zx, zy, s * Z, s * Z);
        ctx.drawImage(IMG.seg, zx, zy, s * Z, s * Z);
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
    watch(cv, draw); onReady.push(draw); draw();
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
    let contrast = "FLAIR";
    const STEPS = 20;
    function draw() {
      const f = fitCanvas(cv); if (!f) return;
      const { ctx, w, h, s, ox, oy } = f, k = +slider.value;
      ctx.clearRect(0, 0, w, h);
      if (!IMG[contrast]) return;
      const m = Math.pow(1 - k / STEPS, 1.4);
      ctx.globalAlpha = 1; ctx.drawImage(getNoise(), ox, oy, s, s);
      ctx.globalAlpha = 1 - m; ctx.drawImage(IMG[contrast], ox, oy, s, s);
      ctx.globalAlpha = 1;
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
    watch(cv, draw); onReady.push(draw); draw();
  })();
})();
