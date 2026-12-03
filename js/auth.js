// ============================================================
//  ویجت ورود/حساب کاربری در هدر — در همه صفحات استفاده می‌شود
// ============================================================
const Auth = (() => {
  function initial(name) {
    return (name || "ک").trim().charAt(0) || "ک";
  }

  function roleLabel(role) {
    return { admin: "مدیر سایت", showroom: "نمایشگاه‌دار", user: "کاربر" }[role] || "کاربر";
  }

  function menuHTML(user) {
    const dashHref = user.role === "admin" ? "admin.html" : "dashboard.html";
    const dashLabel = user.role === "admin" ? "پنل مدیریت" : "پنل نمایشگاه";
    return `
      <div class="auth-menu__user">
        <b>${user.name || user.phone}</b>
        <small>${roleLabel(user.role)} · ${user.phone}</small>
      </div>
      <a href="${dashHref}">${dashLabel}</a>
      <button type="button" data-logout>خروج از حساب</button>
    `;
  }

  function render() {
    const user = API.getUser();
    const areas = [...document.querySelectorAll("#authArea, #authAreaMobile")];
    areas.forEach((area) => {
      if (!area) return;
      if (!user) {
        area.innerHTML = `<a class="auth-btn" href="login.html">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 17l5-5-5-5M21 12H9"/><path d="M13 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7"/></svg>
          ورود / ثبت‌نام
        </a>`;
        return;
      }
      area.innerHTML = `
        <button class="auth-btn" data-toggle-menu>
          <span class="auth-avatar">${initial(user.name)}</span>
          ${user.name || user.phone}
        </button>
        <div class="auth-menu" hidden>${menuHTML(user)}</div>
      `;
      const btn = area.querySelector("[data-toggle-menu]");
      const menu = area.querySelector(".auth-menu");
      btn?.addEventListener("click", (e) => {
        e.stopPropagation();
        menu.hidden = !menu.hidden;
      });
      menu?.querySelector("[data-logout]")?.addEventListener("click", async () => {
        try { await API.logout(); } catch {}
        API.clearSession();
        location.href = "index.html";
      });
    });
  }

  document.addEventListener("click", () => {
    document.querySelectorAll(".auth-menu").forEach((m) => (m.hidden = true));
  });

  // در صورت نیاز سایر صفحات می‌توانند بعد از لاگین دوباره رندر کنند
  document.addEventListener("DOMContentLoaded", render);

  return { render, roleLabel };
})();
