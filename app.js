(function () {
  "use strict";
  const D = Object.assign({ people: [], publications: [], activities: [], funding: [] }, window.NOIR || {});
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(pointer: fine)").matches;

  /* ================= intro shutter ================= */
  const intro = $(".intro");
  if (sessionStorage.getItem("noir-intro") || reduced) intro.remove();
  else {
    sessionStorage.setItem("noir-intro", "1");
    setTimeout(() => intro.classList.add("open"), 650);
    setTimeout(() => intro.remove(), 1700);
  }

  /* ================= tabs ================= */
  const TABS = ["home", "people", "publications", "activities", "funding"];
  const nav = $(".tabs"), ink = $(".tab-ink"), toggle = $(".menu-toggle");
  let current = null;

  function moveInk() {
    const a = $(".tabs a.active");
    if (!a || getComputedStyle(nav).flexDirection === "column") { ink.style.opacity = 0; return; }
    ink.style.opacity = 1;
    ink.style.width = a.offsetWidth + "px";
    ink.style.transform = `translateX(${a.offsetLeft}px)`;
  }
  function show(tab) {
    if (!TABS.includes(tab)) tab = "home";
    if (tab === current) return;
    current = tab;
    $$(".panel").forEach((p) => {
      const on = p.id === tab;
      p.hidden = !on;
      if (on) { p.classList.remove("enter"); void p.offsetWidth; p.classList.add("enter"); }
    });
    $$(".tabs a").forEach((a) => {
      const on = a.dataset.tab === tab;
      a.classList.toggle("active", on);
      a.setAttribute("aria-selected", on);
    });
    nav.classList.remove("open"); toggle.classList.remove("x");
    toggle.setAttribute("aria-expanded", "false");
    moveInk();
    window.scrollTo(0, 0);
    document.title = (tab === "home" ? "" : tab[0].toUpperCase() + tab.slice(1) + " · ") +
      "NOIR Lab · Columbia University";
    requestAnimationFrame(observeReveals);
  }
  addEventListener("hashchange", () => show(location.hash.slice(1)));
  addEventListener("resize", moveInk);
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.classList.toggle("x", open);
    toggle.setAttribute("aria-expanded", open);
  });
  // keyboard: ← → to switch tabs, / to search
  addEventListener("keydown", (e) => {
    if (e.target.closest("input, select, textarea, dialog[open]")) return;
    const i = TABS.indexOf(current);
    if (e.key === "ArrowRight") location.hash = TABS[(i + 1) % TABS.length];
    if (e.key === "ArrowLeft") location.hash = TABS[(i - 1 + TABS.length) % TABS.length];
    if (e.key === "/") { e.preventDefault(); location.hash = "publications"; setTimeout(() => $("#pub-search").focus(), 50); }
  });

  /* ================= scroll progress + reveal ================= */
  const bar = $(".progress");
  addEventListener("scroll", () => {
    const h = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${h > 0 ? scrollY / h : 0})`;
  }, { passive: true });

  const io = "IntersectionObserver" in window ? new IntersectionObserver((ents) => {
    ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
  }, { threshold: 0.12 }) : null;
  function observeReveals() {
    $$(".panel:not([hidden]) .reveal:not(.in)").forEach((el, i) => {
      el.style.transitionDelay = Math.min(i * 60, 360) + "ms";
      io ? io.observe(el) : el.classList.add("in");
    });
  }

  /* ================= rain canvas ================= */
  (function rain() {
    const c = $("#rain"), x = c.getContext("2d");
    let drops = [];
    const size = () => {
      c.width = innerWidth; c.height = innerHeight;
      drops = Array.from({ length: Math.floor(innerWidth / 9) }, () => ({
        x: Math.random() * innerWidth, y: Math.random() * innerHeight,
        l: 8 + Math.random() * 18, v: 6 + Math.random() * 8,
      }));
    };
    size(); addEventListener("resize", size);
    if (reduced) return;
    (function tick() {
      x.clearRect(0, 0, c.width, c.height);
      x.strokeStyle = "rgba(220,220,230,.10)"; x.lineWidth = 1;
      x.beginPath();
      for (const d of drops) {
        x.moveTo(d.x, d.y); x.lineTo(d.x - d.l * 0.2, d.y + d.l);
        d.y += d.v; d.x -= d.v * 0.2;
        if (d.y > c.height) { d.y = -20; d.x = Math.random() * (c.width + 200); }
      }
      x.stroke();
      requestAnimationFrame(tick);
    })();
  })();

  /* ================= interactive brain connectome (hero) ================= */
  (function brain() {
    const hero = $(".hero"), c = $("#web"), x = c.getContext("2d");
    const DPR = Math.min(devicePixelRatio || 1, 2);
    let W, H, S, bx, by, shape, nodes = [], edges = [], pulses = [], fibers = [];
    const mouse = { x: -9999, y: -9999, on: false };
    const rand = (a, b) => a + Math.random() * (b - a);

    // brain silhouette (sagittal view), unit coords roughly [-1,1]
    function brainPath() {
      const p = new Path2D();
      // cerebrum: ellipse with gyral ripples, flattened underside
      for (let i = 0; i <= 240; i++) {
        const t = (i / 240) * Math.PI * 2;
        let rx = 1, ry = 0.72;
        if (Math.sin(t) > 0) ry *= 0.62 + 0.25 * (1 - Math.abs(Math.cos(t))); // flatter base
        const ripple = 1 + 0.028 * Math.sin(t * 19) + 0.014 * Math.sin(t * 7 + 1);
        const px = Math.cos(t) * rx * ripple, py = Math.sin(t) * ry * ripple - 0.05;
        i ? p.lineTo(px, py) : p.moveTo(px, py);
      }
      p.closePath();
      // cerebellum (back = left side)
      const cb = new Path2D(); cb.ellipse(-0.55, 0.42, 0.36, 0.2, -0.15, 0, Math.PI * 2); p.addPath(cb);
      // brainstem
      p.moveTo(-0.22, 0.3); p.quadraticCurveTo(-0.12, 0.7, -0.2, 0.95); p.lineTo(-0.02, 0.95);
      p.quadraticCurveTo(0.02, 0.6, 0.1, 0.32); p.closePath();
      return p;
    }

    function build() {
      W = hero.clientWidth; H = hero.clientHeight;
      c.width = W * DPR; c.height = H * DPR; c.style.width = W + "px"; c.style.height = H + "px";
      const wide = W > 800;
      S = wide ? Math.min(W * 0.27, H * 0.5) : Math.min(W * 0.48, H * 0.36);
      bx = wide ? W * 0.73 : W * 0.55; by = wide ? H * 0.46 : H * 0.3;
      shape = brainPath();
      // sample neurons inside the silhouette (test in unit space)
      x.setTransform(1, 0, 0, 1, 0, 0);
      const N = wide ? 150 : 90;
      nodes = [];
      let guard = 0;
      while (nodes.length < N && guard++ < 20000) {
        const ux = rand(-1.05, 1.05), uy = rand(-0.85, 1);
        if (!x.isPointInPath(shape, ux, uy)) continue;
        if (nodes.some((n) => Math.hypot(n.ux - ux, n.uy - uy) < 0.075)) continue;
        nodes.push({ ux, uy, ox: bx + ux * S, oy: by + uy * S, x: 0, y: 0, vx: 0, vy: 0, e: 0, r: rand(1.2, 2.6), id: nodes.length, nb: [] });
      }
      nodes.forEach((n) => { n.x = n.ox; n.y = n.oy; });
      // connect each neuron to its nearest neighbours with curved "axons"
      edges = []; const seen = new Set();
      nodes.forEach((a) => {
        nodes.filter((b) => b !== a).map((b) => [b, Math.hypot(a.ox - b.ox, a.oy - b.oy)])
          .sort((p, q) => p[1] - q[1]).slice(0, 3).forEach(([b, d]) => {
            const k = a.id < b.id ? a.id + "-" + b.id : b.id + "-" + a.id;
            if (seen.has(k) || d > S * 0.32) return; seen.add(k);
            edges.push({ a, b, bend: rand(-0.35, 0.35) });
            a.nb.push(b); b.nb.push(a);
          });
      });
      // a few long-range white-matter tracts (tractography-like arcs)
      fibers = [];
      for (let i = 0; i < 16; i++) {
        const a = nodes[(Math.random() * nodes.length) | 0], b = nodes[(Math.random() * nodes.length) | 0];
        if (a && b && Math.hypot(a.ox - b.ox, a.oy - b.oy) > S * 0.7) fibers.push({ a, b, bend: rand(0.25, 0.5) * (Math.random() < 0.5 ? -1 : 1) });
      }
      pulses = [];
    }
    build();
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(build, 150); });

    hero.addEventListener("pointermove", (e) => {
      const b = hero.getBoundingClientRect();
      mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; mouse.on = true;
      hero.style.setProperty("--mx", mouse.x + "px"); hero.style.setProperty("--my", mouse.y + "px");
    });
    hero.addEventListener("pointerleave", () => { mouse.on = false; mouse.x = mouse.y = -9999; });
    function fire(n, depth) {
      n.e = 1;
      if (depth <= 0) return;
      n.nb.forEach((m) => pulses.push({ from: n, to: m, t: 0, v: rand(0.025, 0.045), depth: depth - 1 }));
    }
    hero.addEventListener("click", (e) => {
      const b = hero.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
      let best = null, bd = 1e9;
      nodes.forEach((n) => { const d = Math.hypot(n.x - mx, n.y - my); if (d < bd) { bd = d; best = n; } });
      if (best && bd < S * 0.6) fire(best, 6);
      nodes.forEach((n) => { const d = Math.hypot(n.x - mx, n.y - my); if (d < 200) { const f = (1 - d / 200) * 10; n.vx += ((n.x - mx) / (d || 1)) * f; n.vy += ((n.y - my) / (d || 1)) * f; } });
    });

    const ctrl = (e) => {
      const mx = (e.a.x + e.b.x) / 2, my = (e.a.y + e.b.y) / 2, dx = e.b.x - e.a.x, dy = e.b.y - e.a.y;
      return [mx - dy * e.bend, my + dx * e.bend];
    };
    const qpt = (a, q, b, t) => [(1 - t) ** 2 * a.x + 2 * (1 - t) * t * q[0] + t * t * b.x, (1 - t) ** 2 * a.y + 2 * (1 - t) * t * q[1] + t * t * b.y];
    const glow = (px, py) => mouse.on ? Math.max(0, 1 - Math.hypot(px - mouse.x, py - mouse.y) / 260) : 0;

    // spider on a silk thread from the top
    const spider = { y: 0, t: 0 };
    function drawSpider() {
      const sx = W > 800 ? W * 0.9 : W * 0.88, top = 0;
      const len = H * 0.22 + Math.sin(spider.t) * 26 + (mouse.on ? Math.max(0, 110 - Math.abs(mouse.x - sx) / 3) : 0);
      spider.y += (len - spider.y) * 0.05; spider.t += 0.015;
      const sy = top + spider.y;
      x.strokeStyle = "rgba(236,235,230,.5)"; x.lineWidth = 1;
      x.beginPath(); x.moveTo(sx, top); x.lineTo(sx, sy); x.stroke();
      x.fillStyle = "#ecebe6";
      x.beginPath(); x.ellipse(sx, sy + 12, 7, 10, 0, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(sx, sy, 5, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#c8102e"; x.beginPath(); x.arc(sx, sy + 12, 2.6, 0, Math.PI * 2); x.fill();
      x.strokeStyle = "#ecebe6"; x.lineWidth = 1.5;
      const wig = Math.sin(spider.t * 6) * 2;
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
        const yy = sy + 6 + k * 4, kx = sx + s * (10 + k), ky = yy - 8 + k * 4 + wig * (k % 2 ? 1 : -1);
        x.beginPath(); x.moveTo(sx + s * 4, yy); x.lineTo(kx, ky); x.lineTo(kx + s * 6, ky + 8 + k * 2); x.stroke();
      }
    }

    let last = 0;
    function frame(ts) {
      if (!$("#home").hidden && (hero.clientWidth !== W || Math.abs(hero.clientHeight - H) > 60)) build();
      x.setTransform(DPR, 0, 0, DPR, 0, 0);
      x.clearRect(0, 0, W, H);

      // faint cortical outline + sulci
      x.save(); x.translate(bx, by); x.scale(S, S);
      x.lineWidth = 1.2 / S; x.strokeStyle = "rgba(236,235,230,.2)"; x.stroke(shape);
      x.strokeStyle = "rgba(236,235,230,.1)";
      [[-0.1, -0.7, 0.05, -0.2, 0.0, 0.25], [0.35, -0.6, 0.3, -0.25, 0.45, 0.05], [-0.5, -0.5, -0.45, -0.1, -0.6, 0.15], [0.7, -0.3, 0.5, 0.0, 0.75, 0.2], [-0.8, -0.1, -0.5, 0.05, -0.25, 0.2]]
        .forEach(([a, b, c2, d, e, f]) => { x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(c2, d, e, f); x.stroke(); });
      x.restore();

      // physics: drift, mouse attraction (neurons lean toward attention), spring home
      const tt = ts / 1000;
      for (const n of nodes) {
        const dx = mouse.x - n.x, dy = mouse.y - n.y, d = Math.hypot(dx, dy);
        if (d < 150) { const f = (1 - d / 150) * 0.5; n.vx += (dx / (d || 1)) * f; n.vy += (dy / (d || 1)) * f; if (Math.random() < 0.004) fire(n, 2); }
        n.vx += (n.ox + Math.sin(tt + n.id) * 2 - n.x) * 0.05; n.vy += (n.oy + Math.cos(tt * 0.8 + n.id) * 2 - n.y) * 0.05;
        n.vx *= 0.85; n.vy *= 0.85; n.x += n.vx; n.y += n.vy;
        n.e *= 0.95;
      }

      // long white-matter tracts
      x.lineWidth = 1;
      for (const f of fibers) {
        const q = ctrl(f);
        x.strokeStyle = `rgba(236,235,230,${0.05 + glow(q[0], q[1]) * 0.2})`;
        x.beginPath(); x.moveTo(f.a.x, f.a.y); x.quadraticCurveTo(q[0], q[1], f.b.x, f.b.y); x.stroke();
      }
      // local axons
      for (const e of edges) {
        const q = ctrl(e), act = Math.max(e.a.e, e.b.e);
        const g = 0.11 + glow(q[0], q[1]) * 0.5 + act * 0.5;
        x.strokeStyle = act > 0.15 ? `rgba(255,${Math.round(230 - act * 200)},${Math.round(230 - act * 200)},${g})` : `rgba(236,235,230,${g})`;
        x.lineWidth = 0.8 + act * 1.2;
        x.beginPath(); x.moveTo(e.a.x, e.a.y); x.quadraticCurveTo(q[0], q[1], e.b.x, e.b.y); x.stroke();
      }
      // spontaneous activity
      if (!reduced && ts - last > 650 && nodes.length) { last = ts; fire(nodes[(Math.random() * nodes.length) | 0], 3); }
      // travelling action potentials
      x.fillStyle = "#ff2d4b";
      pulses = pulses.filter((p) => {
        p.t += p.v;
        const e = edges.find((k) => (k.a === p.from && k.b === p.to) || (k.b === p.from && k.a === p.to));
        if (!e) return false;
        const fwd = e.a === p.from, q = ctrl(e);
        const [px, py] = qpt(e.a, q, e.b, fwd ? p.t : 1 - p.t);
        x.shadowColor = "#c8102e"; x.shadowBlur = 10;
        x.beginPath(); x.arc(px, py, 2.2, 0, 7); x.fill();
        x.shadowBlur = 0;
        if (p.t >= 1) { if (p.to.e < 0.5) fire(p.to, p.depth); else p.to.e = 1; return false; }
        return true;
      });
      if (pulses.length > 400) pulses.splice(0, pulses.length - 400);
      // neuron somata
      for (const n of nodes) {
        const g = glow(n.x, n.y);
        x.fillStyle = n.e > 0.2 ? `rgba(255,80,100,${0.5 + n.e * 0.5})` : `rgba(236,235,230,${0.35 + g * 0.65})`;
        x.beginPath(); x.arc(n.x, n.y, n.r + n.e * 2.5 + g * 1.2, 0, 7); x.fill();
      }
      drawSpider();
      if (!$("#home").hidden && !reduced) requestAnimationFrame(frame);
      else setTimeout(() => requestAnimationFrame(frame), 300);
    }
    requestAnimationFrame(frame);
  })();

  /* ================= typewriter ================= */
  (function type() {
    const lines = [
      "The brain keeps its secrets in the shadows.",
      "We build the machines that read them.",
      "Every scan is a case file. Every voxel, a clue.",
    ];
    const el = $("#typed");
    if (reduced) { el.textContent = lines[0] + " " + lines[1]; return; }
    let li = 0, ci = 0, del = false;
    (function step() {
      const s = lines[li];
      el.textContent = s.slice(0, ci);
      if (!del && ci < s.length) { ci++; setTimeout(step, 38 + Math.random() * 40); }
      else if (!del) { del = true; setTimeout(step, 2200); }
      else if (ci > 0) { ci--; setTimeout(step, 16); }
      else { del = false; li = (li + 1) % lines.length; setTimeout(step, 350); }
    })();
  })();

  /* ================= stats counters ================= */
  const years = D.publications.map((p) => p.year);
  const stats = {
    pubs: D.publications.length,
    cites: D.publications.reduce((a, p) => a + (p.cites || 0), 0),
    people: D.people.length,
    years: years.length ? Math.max(...years) - Math.min(...years) + 1 : 0,
  };
  const statIO = "IntersectionObserver" in window && new IntersectionObserver((ents) => {
    ents.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target, to = stats[el.dataset.count], t0 = performance.now();
      (function up(t) {
        const k = Math.min(1, (t - t0) / 1400), e = 1 - Math.pow(1 - k, 3);
        el.textContent = Math.round(to * e).toLocaleString();
        if (k < 1) requestAnimationFrame(up);
      })(t0);
      statIO.unobserve(el);
    });
  }, { threshold: 0.6 });
  $$("[data-count]").forEach((el) => statIO ? statIO.observe(el) : (el.textContent = stats[el.dataset.count]));

  /* ================= tilt ================= */
  function bindTilt(root = document) {
    if (!fine || reduced) return;
    $$(".tilt", root).forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const b = el.getBoundingClientRect(), px = (e.clientX - b.left) / b.width - 0.5, py = (e.clientY - b.top) / b.height - 0.5;
        el.style.transform = `perspective(800px) rotateY(${px * 10}deg) rotateX(${-py * 10}deg) translateY(-4px)`;
        el.style.setProperty("--gx", (px + 0.5) * 100 + "%"); el.style.setProperty("--gy", (py + 0.5) * 100 + "%");
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
  }

  /* ================= people ================= */
  const GROUPS = [["pi", "Principal Investigator"], ["faculty", "Faculty"], ["postdoc", "Postdoctoral Researchers"],
    ["student", "Students"], ["visiting", "Visiting Researchers"], ["staff", "Staff"], ["alumni", "Alumni"]];
  const initials = (n) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  const fullName = (p) => (p.title ? p.title + " " : "") + p.name;
  const LINK_LABELS = { email: "Email", scholar: "Google Scholar", github: "GitHub", linkedin: "LinkedIn", website: "Website", twitter: "X / Twitter" };
  function linkRow(l = {}) {
    const out = Object.entries(l).filter(([, v]) => v).map(([k, v]) =>
      `<a href="${k === "email" ? "mailto:" + esc(v) : esc(v)}" ${k === "email" ? "" : 'target="_blank" rel="noopener"'}>${LINK_LABELS[k] || esc(k)}</a>`);
    return out.length ? `<div class="links">${out.join("")}</div>` : "";
  }
  const mug = (p) => `<div class="mugshot">${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}" loading="lazy">` : `<span>${esc(initials(p.name))}</span>`}<em>${esc((p.group || "").toUpperCase())}</em></div>`;
  let idx = 0;
  $("#people-list").innerHTML = GROUPS.map(([key, label]) => {
    const ppl = D.people.filter((p) => p.group === key);
    if (!ppl.length) return "";
    return `<h3 class="group-title reveal">${label}<span>${String(ppl.length).padStart(2, "0")}</span></h3>
      <div class="grid people">${ppl.map((p) => `
      <button class="person reveal tilt ${key === "pi" ? "lead" : ""}" data-i="${D.people.indexOf(p)}">
        ${mug(p)}
        <div class="person-body">
          <span class="file-no">FILE ${String(++idx).padStart(3, "0")}</span>
          <h4>${esc(fullName(p))}</h4>
          <p class="role">${esc(p.role)}</p>
          ${p.alias ? `<p class="alias">a.k.a. “${esc(p.alias)}”</p>` : ""}
          <div class="tags">${(p.tags || []).map((t) => `<span>${esc(t)}</span>`).join("")}</div>
          <span class="open-hint">Open dossier →</span>
        </div>
      </button>`).join("")}</div>`;
  }).join("");

  const dlg = $("#dossier");
  const LAB = D.people.map((p) => p.name);
  function openDossier(p) {
    const papers = D.publications.filter((x) => x.authors.includes(p.name)).slice(0, 5);
    $("#dossier-body").innerHTML = `
      <div class="d-stamp">Classified</div>
      <div class="d-grid">
        ${mug(p)}
        <div>
          <p class="file-no">NOIR · PERSONNEL FILE</p>
          <h3>${esc(fullName(p))}</h3>
          <p class="role">${esc(p.role)}</p>
          ${p.alias ? `<p class="alias">a.k.a. “${esc(p.alias)}”</p>` : ""}
        </div>
      </div>
      <p class="d-bio">${esc(p.bio || "")}</p>
      <div class="tags">${(p.tags || []).map((t) => `<span>${esc(t)}</span>`).join("")}</div>
      ${linkRow(p.links)}
      ${papers.length ? `<h4 class="d-sub">Recent evidence</h4><ul class="d-papers">${papers.map((x) =>
        `<li><span>${x.year}</span>${x.links?.paper ? `<a href="${esc(x.links.paper)}" target="_blank" rel="noopener">${esc(x.title)}</a>` : esc(x.title)}</li>`).join("")}</ul>` : ""}`;
    dlg.showModal ? dlg.showModal() : dlg.setAttribute("open", "");
  }
  $("#people-list").addEventListener("click", (e) => {
    const b = e.target.closest(".person"); if (b) openDossier(D.people[+b.dataset.i]);
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest(".close")) dlg.close(); });

  /* ================= publications ================= */
  const state = { q: "", type: "All", year: null, sort: "year" };
  const types = ["All", ...new Set(D.publications.map((p) => p.type || "Paper"))];
  $("#pub-types").innerHTML = types.map((t) => `<button class="chip${t === "All" ? " on" : ""}" data-t="${esc(t)}">${esc(t)}</button>`).join("");
  $("#pub-types").addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    state.type = b.dataset.t; $$(".chip").forEach((c) => c.classList.toggle("on", c === b)); renderPubs();
  });
  $("#pub-sort").addEventListener("change", (e) => { state.sort = e.target.value; renderPubs(); });
  $("#pub-search").addEventListener("input", (e) => { state.q = e.target.value.trim().toLowerCase(); renderPubs(); });

  // year chart
  const byYear = {};
  D.publications.forEach((p) => (byYear[p.year] = (byYear[p.year] || 0) + 1));
  const yrs = Object.keys(byYear).map(Number).sort();
  if (yrs.length) {
    const all = []; for (let y = yrs[0]; y <= yrs[yrs.length - 1]; y++) all.push(y);
    const max = Math.max(...Object.values(byYear));
    $("#pub-chart").innerHTML = all.map((y) => `
      <button class="bar" data-y="${y}" style="--h:${((byYear[y] || 0) / max) * 100}%" ${byYear[y] ? "" : "disabled"} title="${y}: ${byYear[y] || 0}">
        <span class="bar-fill"></span><span class="bar-n">${byYear[y] || ""}</span><span class="bar-y">’${String(y).slice(2)}</span>
      </button>`).join("");
    $("#pub-chart").addEventListener("click", (e) => {
      const b = e.target.closest(".bar"); if (!b) return;
      const y = +b.dataset.y; state.year = state.year === y ? null : y;
      $$(".bar").forEach((x) => x.classList.toggle("on", +x.dataset.y === state.year));
      $("#pub-chart").classList.toggle("filtered", !!state.year);
      renderPubs();
    });
  }

  const hiAuthors = (s) => {
    let out = esc(s);
    LAB.forEach((n) => { out = out.split(esc(n)).join(`<b>${esc(n)}</b>`); });
    return out;
  };
  const hiQuery = (html) => {
    if (!state.q) return html;
    const re = new RegExp("(" + state.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "ig");
    return html.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, txt) => tag || txt.replace(re, "<mark>$1</mark>"));
  };

  function renderPubs() {
    let pubs = D.publications.filter((p) =>
      (state.type === "All" || p.type === state.type) &&
      (!state.year || p.year === state.year) &&
      (!state.q || [p.title, p.authors, p.venue, p.year].join(" ").toLowerCase().includes(state.q)));
    pubs.sort(state.sort === "cites" ? (a, b) => (b.cites || 0) - (a.cites || 0) : (a, b) => b.year - a.year);
    $("#pub-count").textContent = `${pubs.length} of ${D.publications.length} records` + (state.year ? ` · ${state.year}` : "");
    if (!pubs.length) { $("#pub-list").innerHTML = `<p class="empty">No matching records. The trail’s gone cold.</p>`; return; }
    const item = (p) => `
      <li class="pub">
        <div class="pub-main">
          <span class="pub-title">${hiQuery(p.links?.paper ? `<a href="${esc(p.links.paper)}" target="_blank" rel="noopener">${esc(p.title)}</a>` : esc(p.title))}</span>
          <span class="pub-authors">${hiQuery(hiAuthors(p.authors))}</span>
          <span class="pub-venue">${hiQuery(esc(p.venue))}${state.sort === "cites" ? ` · ${p.year}` : ""}</span>
        </div>
        <div class="pub-side">
          <span class="tag t-${esc((p.type || "").toLowerCase())}">${esc(p.type)}</span>
          ${p.cites ? `<span class="cites" title="Citations">${p.cites}<small>cites</small></span>` : ""}
        </div>
      </li>`;
    if (state.sort === "cites") { $("#pub-list").innerHTML = `<ol class="pubs">${pubs.map(item).join("")}</ol>`; return; }
    const ys = [...new Set(pubs.map((p) => p.year))];
    $("#pub-list").innerHTML = ys.map((y) => `
      <div class="year-block"><h3 class="year">${y}</h3>
      <ol class="pubs">${pubs.filter((p) => p.year === y).map(item).join("")}</ol></div>`).join("");
  }
  renderPubs();

  /* ================= activities ================= */
  const fmt = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
  $("#activity-list").innerHTML = [...D.activities].sort((a, b) => b.date.localeCompare(a.date)).map((a) => `
    <article class="event reveal">
      <div class="event-meta"><time datetime="${esc(a.date)}">${esc(fmt(a.date))}</time><span class="tag">${esc(a.type)}</span></div>
      <h3>${esc(a.title)}</h3>
      <p>${esc(a.text)}</p>
    </article>`).join("");

  /* ================= funding ================= */
  $("#funding-list").innerHTML = D.funding.length ? D.funding.map((f) => `
    <article class="grant reveal tilt">
      <p class="sponsor">${esc(f.sponsor)}</p>
      <h3>${esc(f.title)}</h3>
      <dl>
        ${f.id ? `<dt>Award</dt><dd>${esc(f.id)}</dd>` : ""}
        ${f.role ? `<dt>Role</dt><dd>${esc(f.role)}</dd>` : ""}
        ${f.period ? `<dt>Period</dt><dd>${esc(f.period)}</dd>` : ""}
      </dl>
    </article>`).join("") : `
    <article class="grant redacted reveal">
      <p class="sponsor">File pending</p>
      <h3><span class="bar-x">███████ ████████ ██████</span></h3>
      <dl><dt>Award</dt><dd><span class="bar-x">████████</span></dd><dt>Period</dt><dd><span class="bar-x">████ – ████</span></dd></dl>
      <p class="reveal-note">Funding details will be declassified soon.</p>
    </article>`;

  bindTilt();
  $("#year").textContent = new Date().getFullYear();
  show(location.hash.slice(1));
  observeReveals();
  document.fonts && document.fonts.ready.then(moveInk);
})();
