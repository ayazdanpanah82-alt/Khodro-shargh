(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const fa = (n) => Number(n).toLocaleString("fa-IR");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // --- محافظت از صفحه: فقط کاربر واردشده ---
  if (!API.isLoggedIn()) { location.href = "login.html"; return; }

  $$(".js-site-name").forEach((el) => (el.textContent = SITE.name));

  let me = null;       // { user, showroom? }
  let myCars = [];
  let currentView = "overview";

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

  function showMsg(el, text, ok = false) {
    el.textContent = text;
    el.classList.remove("form-msg--err", "form-msg--ok");
    el.classList.add("is-show", ok ? "form-msg--ok" : "form-msg--err");
  }

  function setView(view) {
    currentView = view;
    $$("[data-view]").forEach((b) => b.classList.toggle("is-active", b.dataset.view === view));
    $$("[data-view-panel]").forEach((p) => (p.hidden = p.dataset.viewPanel !== view));
  }
  $$("[data-view]").forEach((b) => b.addEventListener("click", () => setView(b.dataset.view)));

  async function loadMe() {
    const res = await API.me();
    me = res;
    $("#sideAvatar").textContent = (res.user.name || res.user.phone || "ن").charAt(0);
    $("#sideName").textContent = res.user.name || res.user.phone;
    $("#sideRole").textContent = Auth.roleLabel(res.user.role);
  }

  function renderNoShowroom() {
    const has = !!me.showroom;
    $("#noShowroomBox").hidden = has;
    $$("[data-view]").forEach((b) => (b.disabled = !has && b.dataset.view !== "overview"));
  }

  function renderStats() {
    const sh = me.showroom;
    const available = myCars.filter((c) => c.status === "available").length;
    const sold = myCars.filter((c) => c.status === "sold").length;
    $("#statRow").innerHTML = `
      <div class="stat-box"><b>${fa(myCars.length)}</b><span>کل آگهی‌ها</span></div>
      <div class="stat-box"><b>${fa(available)}</b><span>موجود برای فروش</span></div>
      <div class="stat-box"><b>${fa(sold)}</b><span>فروخته‌شده</span></div>
      <div class="stat-box"><b>${sh ? (sh.approved ? "تاییدشده" : "در انتظار") : "—"}</b><span>وضعیت نمایشگاه</span></div>
    `;
    $("#pendingNote").hidden = !sh || sh.approved;
  }

  function statusBadge(status) {
    if (status === "available") return `<span class="badge badge--ok">موجود</span>`;
    if (status === "sold") return `<span class="badge badge--off">فروخته‌شده</span>`;
    return `<span class="badge badge--warn">مخفی</span>`;
  }

  function renderCars() {
    $("#carsEmpty").hidden = myCars.length > 0;
    $("#carsBody").innerHTML = myCars.map((c) => `
      <tr>
        <td>${c.images && c.images[0] ? `<img class="row-img" src="${esc(c.images[0])}">` : `<div class="row-img"></div>`}</td>
        <td><b>${esc(c.title)}</b></td>
        <td>${fa(c.year)}</td>
        <td>${fa(c.km)} کیلومتر</td>
        <td>${fa(c.price)} تومان</td>
        <td>${statusBadge(c.status)}</td>
        <td>
          <div class="row-actions">
            <button class="btn btn--ghost btn--sm" data-edit="${c.id}">ویرایش</button>
            <button class="btn btn--ghost btn--sm" data-images="${c.id}">تصاویر</button>
            <button class="btn btn--ghost btn--sm" data-delete="${c.id}" style="color:var(--red)">حذف</button>
          </div>
        </td>
      </tr>
    `).join("");

    $$("#carsBody [data-edit]").forEach((b) => b.addEventListener("click", () => openCarForm(Number(b.dataset.edit))));
    $$("#carsBody [data-images]").forEach((b) => b.addEventListener("click", () => openImagesModal(Number(b.dataset.images))));
    $$("#carsBody [data-delete]").forEach((b) => b.addEventListener("click", () => deleteCar(Number(b.dataset.delete))));
  }

  async function refreshCars() {
    if (!me.showroom) { myCars = []; return; }
    myCars = await API.myCars();
  }

  async function refreshAll() {
    await loadMe();
    renderNoShowroom();
    await refreshCars();
    renderStats();
    renderCars();
    if (me.showroom) fillProfileForm(me.showroom);
  }

  // ---------------- ساخت نمایشگاه ----------------
  $("#createShowroomForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.checkValidity()) { f.reportValidity(); return; }
    const data = Object.fromEntries(new FormData(f).entries());
    const msg = $("#createShowroomMsg");
    try {
      const res = await API.createShowroom(data);
      showMsg(msg, res.message || "نمایشگاه ثبت شد", true);
      toast("درخواست نمایشگاه ثبت شد");
      // نقش کاربر محلی را هم به‌روز می‌کنیم
      const u = API.getUser();
      u.role = "showroom";
      API.setSession(API.getToken(), u);
      await refreshAll();
    } catch (err) {
      showMsg(msg, err.message || "خطا در ثبت نمایشگاه");
    }
  });

  // ---------------- پروفایل نمایشگاه ----------------
  function fillProfileForm(sh) {
    const f = $("#profileForm");
    f.name.value = sh.name || "";
    f.province.value = sh.province || "razavi";
    f.city.value = sh.city || "";
    f.area.value = sh.area || "";
    f.phone.value = sh.phone || "";
  }
  $("#profileForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    if (!f.checkValidity()) { f.reportValidity(); return; }
    const data = Object.fromEntries(new FormData(f).entries());
    const msg = $("#profileMsg");
    try {
      me.showroom = await API.updateMyShowroom(data);
      showMsg(msg, "تغییرات ذخیره شد", true);
      renderStats();
    } catch (err) {
      showMsg(msg, err.message || "خطا در ذخیره تغییرات");
    }
  });

  // ---------------- فرم افزودن/ویرایش خودرو ----------------
  const GEAR_OPTS = ["اتوماتیک", "دستی"];
  const FUEL_OPTS = ["بنزین", "دیزل", "هیبرید", "دوگانه‌سوز", "برقی"];

  function openCarForm(carId) {
    const car = carId ? myCars.find((c) => c.id === carId) : null;
    openModal(`
      <div class="m-pad">
        <h3 class="m-title">${car ? "ویرایش آگهی خودرو" : "ثبت آگهی خودروی جدید"}</h3>
        <p class="m-sub">مشخصات کامل خودرو را وارد کنید. عکس‌ها را پس از ثبت می‌توانید اضافه کنید.</p>
        <form class="form" id="carForm" novalidate>
          <label class="full">عنوان خودرو *<input type="text" name="title" required value="${car ? esc(car.title) : ""}" placeholder="مثلاً: پژو ۲۰۷ پانوراما"></label>
          <label>سال ساخت *<input type="number" name="year" required value="${car ? car.year : ""}" placeholder="۱۴۰۲"></label>
          <label>کارکرد (کیلومتر)<input type="number" name="km" value="${car ? car.km : 0}"></label>
          <label>گیربکس
            <select name="gear">${GEAR_OPTS.map((g) => `<option ${car && car.gear === g ? "selected" : ""}>${g}</option>`).join("")}</select>
          </label>
          <label>سوخت
            <select name="fuel">${FUEL_OPTS.map((g) => `<option ${car && car.fuel === g ? "selected" : ""}>${g}</option>`).join("")}</select>
          </label>
          <label>نوع بدنه
            <select name="body">${BODY_TYPES.map((b) => `<option value="${b.id}" ${car && car.body === b.id ? "selected" : ""}>${b.name}</option>`).join("")}</select>
          </label>
          <label>رنگ<input type="text" name="colorName" value="${car ? esc(car.colorName) : ""}" placeholder="مثلاً: سفید"></label>
          <label>قیمت (تومان) *<input type="number" name="price" required value="${car ? car.price : ""}"></label>
          <label>قیمت قبلی (برای کاهش قیمت)<input type="number" name="oldPrice" value="${car && car.oldPrice ? car.oldPrice : ""}"></label>
          <label>کارشناسی فنی
            <select name="inspected"><option value="false" ${car && !car.inspected ? "selected" : ""}>انجام نشده</option><option value="true" ${car && car.inspected ? "selected" : ""}>انجام شده</option></select>
          </label>
          ${car ? `<label>وضعیت آگهی
            <select name="status">
              <option value="available" ${car.status === "available" ? "selected" : ""}>موجود</option>
              <option value="sold" ${car.status === "sold" ? "selected" : ""}>فروخته‌شده</option>
              <option value="hidden" ${car.status === "hidden" ? "selected" : ""}>مخفی</option>
            </select>
          </label>` : ""}
          <label class="full">توضیحات<textarea name="description">${car ? esc(car.description || "") : ""}</textarea></label>
          <div class="form-msg full" id="carFormMsg"></div>
          <button class="btn btn--primary full" type="submit">${car ? "ذخیره تغییرات" : "ثبت آگهی"}</button>
        </form>
      </div>
    `);

    $("#carForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = e.target;
      if (!f.checkValidity()) { f.reportValidity(); return; }
      const data = Object.fromEntries(new FormData(f).entries());
      const payload = {
        title: data.title,
        year: Number(data.year),
        km: Number(data.km || 0),
        gear: data.gear,
        fuel: data.fuel,
        body: data.body,
        colorName: data.colorName,
        price: Number(data.price),
        oldPrice: Number(data.oldPrice || 0),
        inspected: data.inspected === "true",
        description: data.description || "",
      };
      if (car) payload.status = data.status;
      const msg = $("#carFormMsg");
      try {
        let saved;
        if (car) saved = await API.updateCar(car.id, payload);
        else saved = await API.createCar(payload);
        await refreshCars();
        renderStats();
        renderCars();
        toast(car ? "آگهی بروزرسانی شد" : "آگهی ثبت شد");
        if (!car) { closeModal(); openImagesModal(saved.id); }
        else closeModal();
      } catch (err) {
        showMsg(msg, err.message || "خطا در ثبت اطلاعات");
      }
    });
  }

  $("#btnNewCar").addEventListener("click", () => openCarForm(null));

  // ---------------- مدیریت تصاویر ----------------
  function openImagesModal(carId) {
    const car = myCars.find((c) => c.id === carId);
    if (!car) return;
    renderImagesModal(car);
  }

  function renderImagesModal(car) {
    openModal(`
      <div class="m-pad">
        <h3 class="m-title">تصاویر آگهی</h3>
        <p class="m-sub">${esc(car.title)}</p>
        <div class="uploader" id="uploaderBox">
          ${(car.images || []).map((img) => `
            <div class="uploader__img">
              <img src="${esc(img)}">
              <button type="button" data-remove-img="${esc(img)}">✕</button>
            </div>`).join("")}
          <label class="uploader__add">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 5v14M5 12h14"/></svg>
            افزودن عکس
            <input type="file" id="imgInput" accept="image/png,image/jpeg,image/webp" multiple>
          </label>
        </div>
        <div class="form-msg" id="imagesMsg"></div>
      </div>
    `);

    $("#imgInput").addEventListener("change", async (e) => {
      const files = e.target.files;
      if (!files || !files.length) return;
      const msg = $("#imagesMsg");
      try {
        const res = await API.uploadCarImages(car.id, files);
        car.images = res.images;
        const idx = myCars.findIndex((c) => c.id === car.id);
        if (idx >= 0) myCars[idx].images = res.images;
        renderImagesModal(car);
        renderCars();
        toast("تصاویر بارگذاری شد");
      } catch (err) {
        showMsg(msg, err.message || "خطا در بارگذاری تصویر");
      }
    });

    $$("[data-remove-img]").forEach((b) =>
      b.addEventListener("click", async () => {
        try {
          const res = await API.deleteCarImage(car.id, b.dataset.removeImg);
          car.images = res.images;
          const idx = myCars.findIndex((c) => c.id === car.id);
          if (idx >= 0) myCars[idx].images = res.images;
          renderImagesModal(car);
          renderCars();
        } catch (err) {
          toast(err.message || "خطا در حذف تصویر");
        }
      })
    );
  }

  // ---------------- حذف خودرو ----------------
  async function deleteCar(carId) {
    if (!confirm("این آگهی حذف شود؟")) return;
    try {
      await API.deleteCar(carId);
      await refreshCars();
      renderStats();
      renderCars();
      toast("آگهی حذف شد");
    } catch (err) {
      toast(err.message || "خطا در حذف آگهی");
    }
  }

  // ---------------- شروع ----------------
  (async () => {
    try {
      await refreshAll();
      Auth.render();
    } catch (err) {
      if (err.status === 401) { API.clearSession(); location.href = "login.html"; return; }
      console.error(err);
    }
  })();
})();
