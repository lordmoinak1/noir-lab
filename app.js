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

  /* ================= interactive spider web (hero) ================= */
  (function web() {
    const hero = $(".hero"), c = $("#web"), x = c.getContext("2d");
    const DPR = Math.min(devicePixelRatio || 1, 2);
    let W, H, pts = [], spokes = 16, rings = 12, cx, cy;
    const mouse = { x: -9999, y: -9999, on: false };

    function build() {
      W = hero.clientWidth; H = hero.clientHeight;
      c.width = W * DPR; c.height = H * DPR; c.style.width = W + "px"; c.style.height = H + "px";
      x.setTransform(DPR, 0, 0, DPR, 0, 0);
      cx = W * (W > 800 ? 0.78 : 0.7); cy = H * 0.12;
      const R = Math.hypot(W, H) * 0.75;
      pts = [];
      for (let r = 1; r <= rings; r++) {
        const ring = [];
        for (let s = 0; s < spokes; s++) {
          const a = (s / spokes) * Math.PI * 2 + (r % 2 ? 0.03 : -0.03);
          const rad = (r / rings) ** 1.25 * R * (0.92 + Math.random() * 0.12);
          const px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad;
          ring.push({ ox: px, oy: py, x: px, y: py, vx: 0, vy: 0 });
        }
        pts.push(ring);
      }
    }
    build();
    addEventListener("resize", build);
    hero.addEventListener("pointermove", (e) => {
      const b = hero.getBoundingClientRect();
      mouse.x = e.clientX - b.left; mouse.y = e.clientY - b.top; mouse.on = true;
      hero.style.setProperty("--mx", mouse.x + "px"); hero.style.setProperty("--my", mouse.y + "px");
    });
    hero.addEventListener("pointerleave", () => { mouse.on = false; mouse.x = mouse.y = -9999; });
    hero.addEventListener("click", (e) => {
      // pluck the web
      const b = hero.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top;
      pts.flat().forEach((p) => {
        const d = Math.hypot(p.x - mx, p.y - my);
        if (d < 260) { const f = (1 - d / 260) * 22; p.vx += ((p.x - mx) / (d || 1)) * f; p.vy += ((p.y - my) / (d || 1)) * f; }
      });
    });

    // the dangling spider
    const spider = { y: 0, t: 0 };
    function drawSpider() {
      const sx = cx, top = cy, len = 170 + Math.sin(spider.t) * 30 + (mouse.on ? Math.max(0, 120 - Math.abs(mouse.x - sx) / 3) : 0);
      spider.y += (len - spider.y) * 0.05; spider.t += 0.015;
      const sy = top + spider.y;
      x.strokeStyle = "rgba(236,235,230,.55)"; x.lineWidth = 1;
      x.beginPath(); x.moveTo(sx, top); x.lineTo(sx, sy); x.stroke();
      x.fillStyle = "#ecebe6";
      x.beginPath(); x.ellipse(sx, sy + 12, 7, 10, 0, 0, Math.PI * 2); x.fill();
      x.beginPath(); x.arc(sx, sy, 5, 0, Math.PI * 2); x.fill();
      x.fillStyle = "#c8102e"; x.beginPath(); x.arc(sx, sy + 12, 2.6, 0, Math.PI * 2); x.fill();
      x.strokeStyle = "#ecebe6"; x.lineWidth = 1.5;
      const wig = Math.sin(spider.t * 6) * 2;
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
        const by = sy + 6 + k * 4, kx = sx + s * (10 + k), ky = by - 8 + k * 4 + wig * (k % 2 ? 1 : -1);
        x.beginPath(); x.moveTo(sx + s * 4, by); x.lineTo(kx, ky); x.lineTo(kx + s * 6, ky + 8 + k * 2); x.stroke();
      }
    }

    function frame() {
      x.clearRect(0, 0, W, H);
      const all = pts.flat();
      for (const p of all) {
        const dx = p.x - mouse.x, dy = p.y - mouse.y, d = Math.hypot(dx, dy);
        if (d < 140) { const f = (1 - d / 140) * 1.8; p.vx -= (dx / (d || 1)) * f * 0.6; p.vy -= (dy / (d || 1)) * f * 0.6; }
        p.vx += (p.ox - p.x) * 0.04; p.vy += (p.oy - p.y) * 0.04;
        p.vx *= 0.86; p.vy *= 0.86; p.x += p.vx; p.y += p.vy;
      }
      const glow = (px, py) => {
        if (!mouse.on) return 0.16;
        const d = Math.hypot(px - mouse.x, py - mouse.y);
        return 0.12 + Math.max(0, 1 - d / 320) * 0.6;
      };
      x.lineWidth = 1;
      // spokes
      for (let s = 0; s < spokes; s++) {
        let prev = { x: cx, y: cy };
        for (let r = 0; r < rings; r++) {
          const p = pts[r][s];
          x.strokeStyle = `rgba(236,235,230,${glow(p.x, p.y)})`;
          x.beginPath(); x.moveTo(prev.x, prev.y); x.lineTo(p.x, p.y); x.stroke();
          prev = p;
        }
      }
      // spiral threads, slightly sagging
      for (let r = 0; r < rings; r++) {
        for (let s = 0; s < spokes; s++) {
          const a = pts[r][s], b = pts[r][(s + 1) % spokes];
          const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
          const qx = mx + (cx - mx) * 0.06, qy = my + (cy - my) * 0.06;
          x.strokeStyle = `rgba(236,235,230,${glow(mx, my)})`;
          x.beginPath(); x.moveTo(a.x, a.y); x.quadraticCurveTo(qx, qy, b.x, b.y); x.stroke();
        }
      }
      // dew drops near cursor
      if (mouse.on) for (const p of all) {
        const d = Math.hypot(p.x - mouse.x, p.y - mouse.y);
        if (d < 180) { x.fillStyle = `rgba(255,255,255,${(1 - d / 180) * 0.9})`; x.beginPath(); x.arc(p.x, p.y, 1.8, 0, 7); x.fill(); }
      }
      drawSpider();
      if (!reduced && !$("#home").hidden) requestAnimationFrame(frame);
      else setTimeout(() => requestAnimationFrame(frame), 300);
    }
    frame();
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
