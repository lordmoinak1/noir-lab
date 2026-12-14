(function () {
  const D = window.NOIR || { people: [], publications: [], activities: [], funding: [] };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- Tabs ----------
  const TABS = ["home", "people", "publications", "activities", "funding"];
  const nav = document.querySelector(".tabs");
  const toggle = document.querySelector(".menu-toggle");

  function show(tab) {
    if (!TABS.includes(tab)) tab = "home";
    document.querySelectorAll(".panel").forEach((p) => (p.hidden = p.id !== tab));
    document.querySelectorAll(".tabs a").forEach((a) => {
      const on = a.dataset.tab === tab;
      a.classList.toggle("active", on);
      a.setAttribute("aria-selected", on);
    });
    nav.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
    window.scrollTo({ top: 0 });
  }
  window.addEventListener("hashchange", () => show(location.hash.slice(1)));
  toggle.addEventListener("click", () => {
    const open = nav.classList.toggle("open");
    toggle.setAttribute("aria-expanded", open);
  });

  // ---------- People ----------
  const GROUPS = [
    ["pi", "Principal Investigator"], ["faculty", "Faculty"], ["postdoc", "Postdoctoral Fellows"],
    ["student", "Students"], ["staff", "Staff"], ["alumni", "Alumni"],
  ];
  const initials = (n) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  function linkRow(l = {}) {
    const out = [];
    if (l.email) out.push(`<a href="mailto:${esc(l.email)}">Email</a>`);
    if (l.scholar) out.push(`<a href="${esc(l.scholar)}" target="_blank" rel="noopener">Scholar</a>`);
    if (l.github) out.push(`<a href="${esc(l.github)}" target="_blank" rel="noopener">GitHub</a>`);
    if (l.website) out.push(`<a href="${esc(l.website)}" target="_blank" rel="noopener">Website</a>`);
    return out.length ? `<div class="links">${out.join("")}</div>` : "";
  }
  document.getElementById("people-list").innerHTML = GROUPS.map(([key, label]) => {
    const ppl = D.people.filter((p) => p.group === key);
    if (!ppl.length) return "";
    return `<h3 class="group-title">${label}</h3><div class="grid people">${ppl.map((p) => `
      <article class="person">
        <div class="mugshot">${p.photo ? `<img src="${esc(p.photo)}" alt="${esc(p.name)}">` : `<span>${esc(initials(p.name))}</span>`}</div>
        <div class="person-body">
          <h4>${esc(p.name)}</h4>
          <p class="role">${esc(p.role)}</p>
          ${p.bio ? `<p class="bio">${esc(p.bio)}</p>` : ""}
          ${linkRow(p.links)}
        </div>
      </article>`).join("")}</div>`;
  }).join("");

  // ---------- Publications ----------
  const pubList = document.getElementById("pub-list");
  function renderPubs(q = "") {
    q = q.trim().toLowerCase();
    const pubs = D.publications
      .filter((p) => !q || [p.title, p.authors, p.venue, p.year].join(" ").toLowerCase().includes(q))
      .sort((a, b) => b.year - a.year);
    if (!pubs.length) { pubList.innerHTML = `<p class="muted">No matching records.</p>`; return; }
    const years = [...new Set(pubs.map((p) => p.year))];
    pubList.innerHTML = years.map((y) => `
      <h3 class="year">${y}</h3>
      <ol class="pubs">${pubs.filter((p) => p.year === y).map((p) => `
        <li>
          <span class="pub-title">${esc(p.title)}</span>
          <span class="pub-authors">${esc(p.authors)}</span>
          <span class="pub-venue">${esc(p.venue)}</span>
          ${Object.entries(p.links || {}).filter(([, v]) => v).map(([k, v]) =>
            `<a class="tag" href="${esc(v)}" target="_blank" rel="noopener">${esc(k.toUpperCase())}</a>`).join("")}
        </li>`).join("")}</ol>`).join("");
  }
  document.getElementById("pub-search").addEventListener("input", (e) => renderPubs(e.target.value));
  renderPubs();

  // ---------- Activities ----------
  const fmt = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  document.getElementById("activity-list").innerHTML = [...D.activities]
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((a) => `
      <article class="event">
        <div class="event-meta"><time>${esc(fmt(a.date))}</time><span class="tag">${esc(a.type)}</span></div>
        <h3>${esc(a.title)}</h3>
        <p>${esc(a.text)}</p>
      </article>`).join("");

  // ---------- Funding ----------
  document.getElementById("funding-list").innerHTML = D.funding.map((f) => `
    <article class="grant">
      <p class="sponsor">${esc(f.sponsor)}</p>
      <h3>${esc(f.title)}</h3>
      <dl>
        ${f.id ? `<dt>Award</dt><dd>${esc(f.id)}</dd>` : ""}
        ${f.role ? `<dt>Role</dt><dd>${esc(f.role)}</dd>` : ""}
        ${f.period ? `<dt>Period</dt><dd>${esc(f.period)}</dd>` : ""}
      </dl>
    </article>`).join("");

  document.getElementById("year").textContent = new Date().getFullYear();
  show(location.hash.slice(1));
})();
