(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const fa = (n) => Number(n).toLocaleString("fa-IR");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // --- محافظت از صفحه: فقط ادمین ---
  if (!API.isLoggedIn()) { location.href = "login.html"; return; }
  const authedUser = API.getUser();
  if (!authedUser || authedUser.role !== "admin") { location.href = "index.html"; return; }

  $$(".js-site-name").forEach((el) => (el.textContent = SITE.name));

  const provName = Object.fromEntries(PROVINCES.map((p) => [p.id, p.name]));
  const LEAD_KIND_LABEL = { sell: "ثبت آگهی فروش", request: "خرید سفارشی", partner: "همکاری نمایشگاه", inquiry: "استعلام خودرو" };

  let showrooms = [];
  let leads = [];
  let shFilter = "";
  let leadFilter = "";

  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove("is-show"), 3500);
  }
  function openModal(html) {
    $("#modalContent").innerHTML = html;
    $("#modal").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeModal() {
    $("#modal").hidden = true;
    document.body.style.overflow = "";
  }
  document.addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeModal(); });

  function setView(view) {
    $$("[data-view]").forEach((b) => b.classList.toggle("is-active", b.dataset.view === view));
    $$("[data-view-panel]").forEach((p) => (p.hidden = p.dataset.viewPanel !== view));
  }
  $$("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));

  function fillSide() {
    const u = authedUser;
    $("#sideAvatar").textContent = (u.name || u.phone || "م").charAt(0);
    $("#sideName").textContent = u.name || u.phone;
    $("#sideRole").textContent = Auth.roleLabel(u.role);
  }

  async function loadOverview() {
    const o = await API.adminOverview();
    $("#statRow").innerHTML = `
      <div class="stat-box"><b>${fa(o.users)}</b><span>کل کاربران</span></div>
      <div class="stat-box"><b>${fa(o.approvedShowrooms)}</b><span>نمایشگاه تاییدشده</span></div>
      <div class="stat-box"><b>${fa(o.pendingShowrooms)}</b><span>در انتظار تایید</span></div>
      <div class="stat-box"><b>${fa(o.availableCars)}</b><span>خودروی موجود</span></div>
      <div class="stat-box"><b>${fa(o.newLeads)}</b><span>درخواست جدید</span></div>
    `;
  }

  // ---------------- نمایشگاه‌ها ----------------
  function shBadge(sh) {
    return sh.approved ? `<span class="badge badge--ok">تاییدشده</span>` : `<span class="badge badge--warn">در انتظار</span>`;
  }

  async function loadShowrooms() {
    showrooms = await API.adminListShowrooms(shFilter === "" ? undefined : shFilter === "1");
    renderShowrooms();
  }

  function renderShowrooms() {
    $("#shEmpty").hidden = showrooms.length > 0;
    $("#shBody").innerHTML = showrooms.map((sh) => `
      <tr>
        <td><b>${esc(sh.name)}</b></td>
        <td>${provName[sh.province] || esc(sh.province)} · ${esc(sh.city)}</td>
        <td dir="ltr">${esc(sh.phone || "—")}</td>
        <td>${fa(sh.carCount || 0)}</td>
        <td>${shBadge(sh)}</td>
        <td>
          <div class="row-actions">
            ${sh.approved
              ? `<button class="btn btn--ghost btn--sm" data-reject="${sh.id}" style="color:var(--red)">لغو تایید</button>`
              : `<button class="btn btn--primary btn--sm" data-approve="${sh.id}">تایید نمایشگاه</button>`}
          </div>
        </td>
      </tr>
    `).join("");

    $$("#shBody [data-approve]").forEach((b) => b.addEventListener("click", () => setApproval(Number(b.dataset.approve), true)));
    $$("#shBody [data-reject]").forEach((b) => b.addEventListener("click", () => setApproval(Number(b.dataset.reject), false)));
  }

  async function setApproval(id, approved) {
    try {
      await API.adminSetShowroomApproval(id, approved);
      toast(approved ? "نمایشگاه تایید شد" : "تایید نمایشگاه لغو شد");
      await loadShowrooms();
      await loadOverview();
    } catch (err) {
      toast(err.message || "خطا در بروزرسانی نمایشگاه");
    }
  }

  $$("#shFilterTabs button").forEach((b) =>
    b.addEventListener("click", () => {
      shFilter = b.dataset.f;
      $$("#shFilterTabs button").forEach((x) => x.classList.toggle("is-active", x === b));
      loadShowrooms();
    })
  );

  // ---------------- درخواست‌ها (لیدها) ----------------
  function leadBadge(status) {
    if (status === "new") return `<span class="badge badge--warn">جدید</span>`;
    if (status === "seen") return `<span class="badge badge--off">دیده‌شده</span>`;
    return `<span class="badge badge--ok">انجام‌شده</span>`;
  }

  function parsePayload(l) {
    try { return JSON.parse(l.payload || "{}"); } catch { return {}; }
  }

  function leadSummary(l) {
    const p = parsePayload(l);
    if (l.kind === "sell" || l.kind === "request") return esc(p.car || "—");
    if (l.kind === "partner") return esc(p.shop || "—");
    return esc(p.car || "—");
  }

  async function loadLeads() {
    leads = await API.adminListLeads({ status: leadFilter });
    renderLeads();
  }

  function renderLeads() {
    $("#leadEmpty").hidden = leads.length > 0;
    $("#leadBody").innerHTML = leads.map((l) => `
      <tr>
        <td>${LEAD_KIND_LABEL[l.kind] || esc(l.kind)}</td>
        <td><b>${esc(l.name || "—")}</b></td>
        <td dir="ltr">${esc(l.phone)}</td>
        <td>${leadSummary(l)}</td>
        <td>${esc(l.createdAt)}</td>
        <td>${leadBadge(l.status)}</td>
        <td>
          <div class="row-actions">
            <button class="btn btn--ghost btn--sm" data-view-lead="${l.id}">جزئیات</button>
            ${l.status !== "done" ? `<button class="btn btn--ghost btn--sm" data-mark="${l.id}" data-status="done">انجام شد</button>` : ""}
          </div>
        </td>
      </tr>
    `).join("");

    $$("#leadBody [data-view-lead]").forEach((b) => b.addEventListener("click", () => viewLead(Number(b.dataset.viewLead))));
    $$("#leadBody [data-mark]").forEach((b) => b.addEventListener("click", () => markLead(Number(b.dataset.mark), b.dataset.status)));
  }

  function viewLead(id) {
    const l = leads.find((x) => x.id === id);
    if (!l) return;
    const p = parsePayload(l);
    const rows = Object.entries(p).filter(([, v]) => v).map(([k, v]) => `<div class="spec"><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join("");
    openModal(`
      <div class="m-pad">
        <h3 class="m-title">${LEAD_KIND_LABEL[l.kind] || esc(l.kind)}</h3>
        <p class="m-sub">${esc(l.name || "—")} · <span dir="ltr">${esc(l.phone)}</span> · ${esc(l.createdAt)}</p>
        <div class="specs">${rows || "<p>اطلاعاتی ثبت نشده است.</p>"}</div>
        <div class="detail__btns" style="margin-top:16px;">
          <a class="btn btn--primary" href="tel:${esc(l.phone)}">تماس با مشتری</a>
          ${l.status !== "seen" ? `<button class="btn btn--ghost" data-mark-modal="seen">علامت‌گذاری: دیده‌شده</button>` : ""}
          ${l.status !== "done" ? `<button class="btn btn--ghost" data-mark-modal="done">علامت‌گذاری: انجام‌شده</button>` : ""}
        </div>
      </div>
    `);
    $$("[data-mark-modal]").forEach((b) =>
      b.addEventListener("click", async () => { await markLead(l.id, b.dataset.markModal); closeModal(); })
    );
  }

  async function markLead(id, status) {
    try {
      await API.adminUpdateLead(id, status);
      toast("وضعیت درخواست بروزرسانی شد");
      await loadLeads();
      await loadOverview();
    } catch (err) {
      toast(err.message || "خطا در بروزرسانی درخواست");
    }
  }

  $$("#leadFilterTabs button").forEach((b) =>
    b.addEventListener("click", () => {
      leadFilter = b.dataset.f;
      $$("#leadFilterTabs button").forEach((x) => x.classList.toggle("is-active", x === b));
      loadLeads();
    })
  );

  // ---------------- شروع ----------------
  (async () => {
    try {
      fillSide();
      Auth.render();
      await Promise.all([loadOverview(), loadShowrooms(), loadLeads()]);
    } catch (err) {
      if (err.status === 401) { API.clearSession(); location.href = "login.html"; return; }
      console.error(err);
    }
  })();
})();
