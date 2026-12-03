(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const fa = (n) => Number(n).toLocaleString("fa-IR");
  const faNum = (n) => Number(n).toLocaleString("fa-IR", { useGrouping: false });
  const toman = (n) => `${fa(n)}`;
  const shortMoney = (n) => {
    if (n >= 1e9) return `${(n / 1e9).toLocaleString("fa-IR", { maximumFractionDigits: 2 })} میلیارد`;
    return `${fa(Math.round(n / 1e6))} میلیون`;
  };
  const timeAgo = (iso) => {
    if (!iso) return "";
    const diffMs = Date.now() - new Date(iso.replace(" ", "T") + "Z").getTime();
    const h = diffMs / 36e5;
    if (h < 1) return "دقایقی پیش";
    if (h < 24) return `${faNum(Math.floor(h))} ساعت پیش`;
    return `${faNum(Math.floor(h / 24))} روز پیش`;
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const provName = Object.fromEntries(PROVINCES.map((p) => [p.id, p.name]));
  const bodyName = Object.fromEntries(BODY_TYPES.map((b) => [b.id, b.name]));
  const initial = (name) => String(name || "").replace(/^(نمایشگاه|اتو گالری|اتو)\s+/, "").trim().charAt(0) || "ن";

  const telHref = (p) => `tel:${p}`;
  const waHref = (text, phoneIntl) => `https://wa.me/${phoneIntl || SITE.whatsapp}?text=${encodeURIComponent(text)}`;
  const smsHref = (text, phone) => `sms:${phone || SITE.phone}?body=${encodeURIComponent(text)}`;

  // ------------------------------------------------------------
  //  تصویر نمایشی خودرو (SVG) بر اساس نوع بدنه و رنگ — وقتی عکس واقعی نیست
  // ------------------------------------------------------------
  const SHAPES = {
    sedan: {
      body: "M20,118 Q18,100 40,95 L110,88 L150,60 Q160,52 175,52 L255,52 Q270,52 282,62 L315,88 L370,94 Q385,97 385,112 L385,122 Q385,128 378,128 L333,128 A28,28 0 0 0 277,128 L123,128 A28,28 0 0 0 67,128 L26,128 Q20,128 20,118 Z",
      win: ["M155,64 Q161,59 172,59 L214,59 L214,87 L124,88 Z", "M221,59 L255,59 Q266,59 274,67 L294,87 L221,87 Z"],
    },
    suv: {
      body: "M22,118 Q20,92 42,88 L105,82 L135,40 Q140,34 150,34 L345,34 Q358,34 362,46 L375,84 Q385,88 385,100 L385,122 Q385,128 378,128 L333,128 A28,28 0 0 0 277,128 L123,128 A28,28 0 0 0 67,128 L28,128 Q22,128 22,118 Z",
      win: ["M141,45 Q144,42 151,42 L229,42 L229,80 L119,82 Z", "M237,42 L340,42 Q349,42 351,50 L359,78 L237,80 Z"],
    },
    hatchback: {
      body: "M24,118 Q22,98 44,94 L110,86 L148,52 Q156,46 168,46 L300,46 Q315,46 322,58 L345,90 Q382,94 382,110 L382,122 Q382,128 376,128 L333,128 A28,28 0 0 0 277,128 L123,128 A28,28 0 0 0 67,128 L28,128 Q24,128 24,118 Z",
      win: ["M153,58 Q159,54 169,54 L225,54 L225,86 L122,88 Z", "M232,54 L298,54 Q308,54 313,62 L331,86 L232,86 Z"],
    },
    crossover: {
      body: "M22,118 Q20,96 42,92 L108,84 L140,48 Q147,42 158,42 L320,42 Q334,42 342,54 L368,88 Q385,92 385,106 L385,122 Q385,128 378,128 L333,128 A28,28 0 0 0 277,128 L123,128 A28,28 0 0 0 67,128 L28,128 Q22,128 22,118 Z",
      win: ["M147,53 Q152,49 161,49 L228,49 L228,84 L120,86 Z", "M235,49 L318,49 Q328,49 334,58 L352,84 L235,84 Z"],
    },
    pickup: {
      body: "M22,118 Q20,94 42,90 L100,84 L128,44 Q133,38 143,38 L225,38 Q232,38 232,46 L232,82 L380,82 Q386,82 386,90 L386,122 Q386,128 378,128 L333,128 A28,28 0 0 0 277,128 L123,128 A28,28 0 0 0 67,128 L28,128 Q22,128 22,118 Z",
      win: ["M134,48 Q138,45 145,45 L180,45 L180,80 L114,82 Z", "M186,45 L222,45 L222,80 L186,80 Z"],
      extra: '<path d="M238,92 L380,92" stroke="rgba(0,0,0,.25)" stroke-width="2"/>',
    },
    van: {
      body: "M20,118 L20,72 Q22,46 52,30 Q60,26 72,26 L360,26 Q382,26 382,48 L382,122 Q382,128 376,128 L333,128 A28,28 0 0 0 277,128 L123,128 A28,28 0 0 0 67,128 L26,128 Q20,128 20,118 Z",
      win: ["M60,40 Q66,34 76,34 L120,34 L120,74 L34,76 Q38,54 60,40 Z", "M128,34 L200,34 L200,72 L128,72 Z", "M208,34 L280,34 L280,72 L208,72 Z", "M288,34 L370,34 L370,72 L288,72 Z"],
    },
  };
  let svgUid = 0;
  function carSVG(body = "sedan", color = "#9ca3af") {
    const s = SHAPES[body] || SHAPES.sedan;
    const id = `g${++svgUid}`;
    const wheel = (x) => `
      <circle cx="${x}" cy="128" r="24" fill="#0f0f12"/>
      <circle cx="${x}" cy="128" r="14" fill="#a7adb7"/>
      <circle cx="${x}" cy="128" r="14" fill="none" stroke="#6b7280" stroke-width="2" stroke-dasharray="4 4"/>
      <circle cx="${x}" cy="128" r="4" fill="#374151"/>`;
    return `<svg viewBox="0 0 400 160" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fff" stop-opacity=".45"/>
          <stop offset=".45" stop-color="#fff" stop-opacity="0"/>
          <stop offset="1" stop-color="#000" stop-opacity=".3"/>
        </linearGradient>
      </defs>
      <ellipse cx="200" cy="152" rx="185" ry="7" fill="rgba(0,0,0,.25)"/>
      <path d="${s.body}" fill="${color}"/>
      <path d="${s.body}" fill="url(#${id})"/>
      ${s.win.map((w) => `<path d="${w}" fill="#1e293b" opacity=".88"/>`).join("")}
      ${s.win.map((w) => `<path d="${w}" fill="url(#${id})" opacity=".6"/>`).join("")}
      ${s.extra || ""}
      <path d="M30,104 Q34,98 44,98 L52,98 L50,106 L32,107 Z" fill="#fde68a"/>
      <rect x="373" y="96" width="9" height="10" rx="3" fill="#ef4444"/>
      ${wheel(95)}${wheel(305)}
    </svg>`;
  }
  const cardBg = (hue) => `linear-gradient(160deg, hsl(${hue} 40% 94%), hsl(${hue} 30% 80%))`;
  const storyBg = (hue) => `radial-gradient(120% 70% at 50% 40%, hsl(${hue} 55% 38%), hsl(${hue} 40% 10%) 70%, #000)`;
  const avatarBg = (hue) => `linear-gradient(135deg, hsl(${hue} 75% 55%), hsl(${(hue + 40) % 360} 75% 40%))`;

  function firstImage(car) {
    return car.images && car.images.length ? car.images[0] : "";
  }
  function carMedia(car) {
    const img = firstImage(car);
    if (img) return `<img src="${esc(img)}" alt="${esc(car.title)}" loading="lazy">`;
    return `<div class="art" style="background:${cardBg(car.showroomHue)}">${carSVG(car.body, colorHex(car.colorName))}</div>`;
  }

  // ------------------------------------------------------------
  //  وضعیت عمومی: کش داده‌های آمده از بک‌اند
  // ------------------------------------------------------------
  const STATE = { cars: [], carsTotal: 0, showrooms: [], stories: [] };

  // ------------------------------------------------------------
  //  اطلاعات پایه سایت
  // ------------------------------------------------------------
  function fillSiteInfo() {
    $$(".js-site-name").forEach((el) => (el.textContent = SITE.name));
    $$(".js-phone").forEach((el) => (el.textContent = SITE.phone));
    $$(".js-phone-link").forEach((el) => (el.href = telHref(SITE.phone)));
    $$(".js-address").forEach((el) => (el.textContent = `آدرس: ${SITE.address}`));
    $$(".js-hours").forEach((el) => (el.textContent = SITE.workHours));
    $$(".js-wa").forEach((el) => (el.href = `https://wa.me/${SITE.whatsapp}`));
    $$(".js-tg").forEach((el) => (el.href = `https://t.me/${SITE.telegram}`));
    $$(".js-ig").forEach((el) => (el.href = `https://instagram.com/${SITE.instagram}`));
    $("#year").textContent = new Date().toLocaleDateString("fa-IR", { year: "numeric" });
    $("#heroCar").innerHTML = carSVG("crossover", "#ff6a1a");

    const provOpts = PROVINCES.map((p) => `<option value="${p.id}">${p.name}</option>`).join("");
    $("#heroProvince").insertAdjacentHTML("beforeend", provOpts);
    $("#fProvince").insertAdjacentHTML("beforeend", provOpts);
    $("#fBody").insertAdjacentHTML("beforeend", BODY_TYPES.map((b) => `<option value="${b.id}">${b.name}</option>`).join(""));
  }

  function updateCounts() {
    $$(".js-count-cars").forEach((el) => (el.textContent = `+${fa(STATE.carsTotal)}`));
    $$(".js-count-showrooms").forEach((el) => (el.textContent = `+${fa(STATE.showrooms.length)}`));
  }

  // ------------------------------------------------------------
  //  کارت خودرو
  // ------------------------------------------------------------
  function cardHTML(car) {
    const off = car.oldPrice && car.oldPrice > car.price ? car.oldPrice - car.price : 0;
    return `
      <article class="card" data-car="${car.id}" tabindex="0">
        <div class="card__media">
          ${carMedia(car)}
          <div class="card__tags">
            ${off ? `<span class="tag tag--off">کاهش قیمت</span>` : ""}
            ${car.inspected ? `<span class="tag tag--ok">کارشناسی شده</span>` : ""}
          </div>
          <span class="card__time">${timeAgo(car.createdAt)}</span>
        </div>
        <div class="card__body">
          <h3 class="card__title">${esc(car.title)} مدل ${faNum(car.year)}</h3>
          <div class="card__meta">${faNum(car.year)} · ${fa(car.km)} کیلومتر · ${esc(car.gear)}</div>
          <div class="card__shop"><span class="dot" style="background:${avatarBg(car.showroomHue)}">${initial(car.showroomName)}</span>${esc(car.showroomName)}</div>
          <div class="card__loc">${provName[car.showroomProvince] || ""} | ${esc(car.showroomCity)}</div>
          <div class="card__price">
            ${off ? `<span class="drop">${shortMoney(off)} کاهش</span>` : "<span></span>"}
            <div><b>${toman(car.price)}</b> <small>تومان</small>${off ? `<br><s>${toman(car.oldPrice)}</s>` : ""}</div>
          </div>
        </div>
      </article>`;
  }

  async function renderSliders() {
    try {
      const [latestRes, offersRes] = await Promise.all([
        API.listCars({ sort: "new", limit: 12 }),
        API.listCars({ sort: "discount", offersOnly: 1, limit: 12 }),
      ]);
      $("#latest").innerHTML = latestRes.items.map(cardHTML).join("") || `<p class="empty-box">هنوز آگهی‌ای ثبت نشده است.</p>`;
      $("#offers").innerHTML = offersRes.items.map(cardHTML).join("") || `<p class="empty-box">در حال حاضر پیشنهاد ویژه‌ای نیست.</p>`;
    } catch (e) {
      console.error(e);
    }

    $$("[data-slide]").forEach((btn) =>
      btn.addEventListener("click", () => {
        const track = document.getElementById(btn.dataset.slide);
        track.scrollBy({ left: Number(btn.dataset.dir) * track.clientWidth * 0.8, behavior: "smooth" });
      })
    );
  }

  // ------------------------------------------------------------
  //  نوع بدنه
  // ------------------------------------------------------------
  function renderBodies() {
    $("#bodies").innerHTML = BODY_TYPES.map((b) => {
      const s = SHAPES[b.id];
      return `<button class="body-btn" data-body="${b.id}">
        <svg viewBox="0 0 400 160"><path d="${s.body}" fill="none" stroke="currentColor" stroke-width="9"/><circle cx="95" cy="128" r="20" fill="none" stroke="currentColor" stroke-width="9"/><circle cx="305" cy="128" r="20" fill="none" stroke="currentColor" stroke-width="9"/></svg>
        ${b.name}</button>`;
    }).join("");
    $$("#bodies .body-btn").forEach((btn) =>
      btn.addEventListener("click", () => {
        resetFilters();
        $("#fBody").value = btn.dataset.body;
        applyFilters();
        $("#listings").scrollIntoView();
      })
    );
  }

  // ------------------------------------------------------------
  //  فیلتر آگهی‌ها (از بک‌اند)
  // ------------------------------------------------------------
  function fillCities() {
    const prov = $("#fProvince").value;
    const cities = [...new Set(STATE.showrooms.filter((s) => !prov || s.province === prov).map((s) => s.city))];
    $("#fCity").innerHTML = `<option value="">همه شهرها</option>` + cities.map((c) => `<option>${esc(c)}</option>`).join("");
  }

  let filterSeq = 0;
  async function applyFilters() {
    const seq = ++filterSeq;
    const params = {
      q: $("#fQuery").value.trim(),
      province: $("#fProvince").value,
      city: $("#fCity").value,
      body: $("#fBody").value,
      sort: $("#fSort").value,
      limit: 48,
    };
    const priceRange = $("#fPrice").value;
    if (priceRange) {
      const [minP, maxP] = priceRange.split("-");
      params.minPrice = minP;
      params.maxPrice = maxP;
    }
    try {
      const res = await API.listCars(params);
      if (seq !== filterSeq) return; // نتیجه قدیمی، نادیده گرفته شود
      $("#grid").innerHTML = res.items.map(cardHTML).join("");
      $("#resultCount").textContent = fa(res.total);
      $("#empty").hidden = res.items.length > 0;
    } catch (e) {
      console.error(e);
    }
  }

  function resetFilters() {
    $("#fQuery").value = "";
    $("#fProvince").value = "";
    fillCities();
    $("#fBody").value = "";
    $("#fPrice").value = "";
    $("#fSort").value = "new";
  }

  function bindFilters() {
    fillCities();
    $("#fProvince").addEventListener("change", () => { fillCities(); applyFilters(); });
    ["#fCity", "#fBody", "#fPrice", "#fSort"].forEach((s) => $(s).addEventListener("change", applyFilters));
    let qTimer;
    $("#fQuery").addEventListener("input", () => { clearTimeout(qTimer); qTimer = setTimeout(applyFilters, 300); });
    $("#fReset").addEventListener("click", () => { resetFilters(); applyFilters(); });

    $("#heroSearch").addEventListener("submit", (e) => {
      e.preventDefault();
      resetFilters();
      $("#fQuery").value = $("#heroQuery").value;
      $("#fProvince").value = $("#heroProvince").value;
      fillCities();
      applyFilters();
      $("#listings").scrollIntoView();
    });

    $$("[data-province]").forEach((a) =>
      a.addEventListener("click", () => {
        resetFilters();
        $("#fProvince").value = a.dataset.province;
        fillCities();
        applyFilters();
      })
    );
    applyFilters();
  }

  // ------------------------------------------------------------
  //  استوری‌ها (از بک‌اند: هر نمایشگاه با موجودی زنده‌اش)
  // ------------------------------------------------------------
  const SEEN_KEY = "ks_seen_stories";
  const seen = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) || "[]"));
  let storyProvince = "";

  function visibleStoryGroups() {
    return STATE.stories.filter((g) => !storyProvince || g.showroom.province === storyProvince)
      .sort((a, b) => Number(seen.has(a.showroom.id)) - Number(seen.has(b.showroom.id)));
  }

  function renderStories() {
    const tabs = [{ id: "", name: "همه" }, ...PROVINCES.map((p) => ({ id: p.id, name: p.name.replace("خراسان ", "") }))];
    $("#storyTabs").innerHTML = tabs.map((t) => `<button data-p="${t.id}" class="${t.id === storyProvince ? "is-active" : ""}">${t.name}</button>`).join("");
    $$("#storyTabs button").forEach((b) => b.addEventListener("click", () => { storyProvince = b.dataset.p; renderStories(); }));

    const groups = visibleStoryGroups();
    if (!groups.length) {
      $("#stories").innerHTML = `<p class="empty-box">فعلاً استوری فعالی ثبت نشده است.</p>`;
      return;
    }
    $("#stories").innerHTML = groups.map((g) => {
      const sh = g.showroom;
      const first = g.cars[0];
      return `<button class="story ${seen.has(sh.id) ? "is-seen" : ""}" data-shop="${sh.id}">
        <div class="story__ring"><div class="story__img" style="background:${avatarBg(sh.hue)}">
          <span class="story__count">${fa(g.cars.length)} خودرو</span>
          ${firstImage(first) ? `<img src="${esc(firstImage(first))}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;">` : carSVG(first.body, colorHex(first.colorName))}
        </div></div>
        <div class="story__name">${esc(sh.name)}</div>
        <div class="story__city">${esc(sh.city)}</div>
      </button>`;
    }).join("");
    $$("#stories .story").forEach((b) => b.addEventListener("click", () => openStory(Number(b.dataset.shop))));
  }

  const SV = { list: [], shopIdx: 0, slide: 0, slides: [], start: 0, elapsed: 0, paused: false, raf: 0, DURATION: 5000 };

  function openStory(showroomId, carId) {
    SV.list = visibleStoryGroups();
    if (!SV.list.find((g) => g.showroom.id === showroomId)) {
      const single = STATE.stories.find((g) => g.showroom.id === showroomId);
      if (!single) return;
      SV.list = [single];
    }
    SV.shopIdx = SV.list.findIndex((g) => g.showroom.id === showroomId);
    closeModal();
    $("#storyViewer").hidden = false;
    document.body.style.overflow = "hidden";
    loadShop(carId);
  }

  function loadShop(carId) {
    const group = SV.list[SV.shopIdx];
    const shop = group.showroom;
    SV.slides = [null, ...group.cars];
    SV.slide = carId ? SV.slides.findIndex((c) => c && c.id === carId) : 0;
    if (SV.slide < 0) SV.slide = 0;
    seen.add(shop.id);
    localStorage.setItem(SEEN_KEY, JSON.stringify([...seen]));

    $("#svAvatar").textContent = initial(shop.name);
    $("#svAvatar").style.background = avatarBg(shop.hue);
    $("#svName").textContent = shop.name;
    $("#svCity").textContent = `${shop.city} · ${provName[shop.province] || ""}`;
    $("#svBars").innerHTML = SV.slides.map(() => `<div class="sv__bar"><i></i></div>`).join("");
    showSlide();
  }

  function showSlide() {
    const group = SV.list[SV.shopIdx];
    const shop = group.showroom;
    const car = SV.slides[SV.slide];
    $(".sv__frame").style.background = storyBg(shop.hue);
    $$("#svBars .sv__bar").forEach((b, i) => {
      b.classList.toggle("is-done", i < SV.slide);
      b.querySelector("i").style.width = i < SV.slide ? "100%" : "0";
    });

    if (!car) {
      const cars = SV.slides.slice(1);
      const first = cars[0];
      $("#svBody").innerHTML = `<div class="sv__slide">
        <div class="art">${firstImage(first) ? `<img src="${esc(firstImage(first))}" alt="" style="width:100%;border-radius:16px;max-height:60%;object-fit:cover;">` : carSVG(first.body, colorHex(first.colorName))}</div>
        <div class="sv__intro">موجودی امروز<b>${esc(shop.name)}</b>${fa(cars.length)} خودرو آماده فروش در ${esc(shop.city)}</div>
      </div>`;
      $("#svFoot").innerHTML = `<div class="meta">${esc(shop.area)} — ${esc(shop.city)}</div>
        <div class="sv__btns">
          <a class="btn btn--primary" href="${telHref(shop.phone || SITE.phone)}">تماس برای بازدید</a>
        </div>`;
    } else {
      const off = car.oldPrice > car.price;
      $("#svBody").innerHTML = `<div class="sv__slide">${firstImage(car) ? `<img src="${esc(firstImage(car))}" alt="">` : `<div class="art">${carSVG(car.body, colorHex(car.colorName))}</div>`}</div>`;
      $("#svFoot").innerHTML = `
        <h4>${esc(car.title)} ${faNum(car.year)}</h4>
        <div class="meta">${fa(car.km)} کیلومتر · ${esc(car.gear)} · ${esc(car.colorName)} · ${timeAgo(car.createdAt)}</div>
        <div class="price">${toman(car.price)} تومان ${off ? `<s>${toman(car.oldPrice)}</s>` : ""}</div>
        <div class="sv__btns">
          <a class="btn btn--primary" href="${telHref(shop.phone || SITE.phone)}">تماس</a>
          <a class="btn btn--light" href="${waHref(inquiryText(car))}" target="_blank" rel="noopener">پیام واتس‌اپ</a>
          <button class="btn btn--outline-light" data-detail="${car.id}">جزئیات</button>
        </div>`;
      $("#svFoot [data-detail]").addEventListener("click", () => { const id = car.id; closeStory(); openDetail(id); });
    }
    SV.elapsed = 0;
    SV.start = performance.now();
    setPaused(false);
    cancelAnimationFrame(SV.raf);
    SV.raf = requestAnimationFrame(tick);
  }

  function tick(now) {
    if (!SV.paused) {
      const p = Math.min(1, (SV.elapsed + now - SV.start) / SV.DURATION);
      const bar = $$("#svBars .sv__bar i")[SV.slide];
      if (bar) bar.style.width = `${p * 100}%`;
      if (p >= 1) return nextSlide();
    }
    SV.raf = requestAnimationFrame(tick);
  }

  function setPaused(v) {
    if (v && !SV.paused) SV.elapsed += performance.now() - SV.start;
    if (!v && SV.paused) SV.start = performance.now();
    SV.paused = v;
    $("#svPause").textContent = v ? "▶" : "❚❚";
  }

  function nextSlide() {
    if (SV.slide < SV.slides.length - 1) { SV.slide++; showSlide(); }
    else if (SV.shopIdx < SV.list.length - 1) { SV.shopIdx++; loadShop(); }
    else closeStory();
  }
  function prevSlide() {
    if (SV.slide > 0) { SV.slide--; showSlide(); }
    else if (SV.shopIdx > 0) { SV.shopIdx--; loadShop(); }
    else showSlide();
  }
  function closeStory() {
    cancelAnimationFrame(SV.raf);
    $("#storyViewer").hidden = true;
    document.body.style.overflow = "";
    renderStories();
  }

  function bindStoryViewer() {
    $("#svNext").addEventListener("click", nextSlide);
    $("#svPrev").addEventListener("click", prevSlide);
    $("#svClose").addEventListener("click", closeStory);
    $("#svPause").addEventListener("click", () => setPaused(!SV.paused));
    $("#storyViewer").addEventListener("click", (e) => { if (e.target.id === "storyViewer") closeStory(); });
    document.addEventListener("keydown", (e) => {
      if ($("#storyViewer").hidden) return;
      if (e.key === "Escape") closeStory();
      if (e.key === "ArrowLeft") nextSlide();
      if (e.key === "ArrowRight") prevSlide();
      if (e.key === " ") { e.preventDefault(); setPaused(!SV.paused); }
    });
    let tx = 0;
    const frame = $(".sv__frame");
    frame.addEventListener("touchstart", (e) => { tx = e.touches[0].clientX; setPaused(true); }, { passive: true });
    frame.addEventListener("touchend", (e) => {
      setPaused(false);
      const dx = e.changedTouches[0].clientX - tx;
      if (Math.abs(dx) > 60) {
        if (dx > 0 && SV.shopIdx < SV.list.length - 1) { SV.shopIdx++; loadShop(); }
        else if (dx < 0 && SV.shopIdx > 0) { SV.shopIdx--; loadShop(); }
      }
    });
  }

  // ------------------------------------------------------------
  //  نمایشگاه‌ها
  // ------------------------------------------------------------
  function renderProvinces() {
    $("#provinces").innerHTML = PROVINCES.map((p) => {
      const shops = STATE.showrooms.filter((s) => s.province === p.id);
      const count = shops.reduce((n, s) => n + (s.carCount || 0), 0);
      return `<div class="prov">
        <div class="prov__head"><h3>${p.name}</h3><span>${fa(shops.length)} نمایشگاه · ${fa(count)} خودرو</span></div>
        <div class="prov__list">
          ${shops.length ? shops.map((s) => `<button class="shop" data-shop="${s.id}">
            <span class="shop__av" style="background:${avatarBg(s.hue)}">${initial(s.name)}</span>
            <span class="shop__info"><b>${esc(s.name)}</b><small>${esc(s.city)} — ${esc(s.area)}</small></span>
            <span class="shop__n">${fa(s.carCount || 0)} خودرو</span>
          </button>`).join("") : `<p style="color:#94a3b8;font-size:13px;">هنوز نمایشگاهی در این استان تایید نشده است.</p>`}
        </div>
      </div>`;
    }).join("");
    $$("#provinces .shop").forEach((b) => b.addEventListener("click", () => openStory(Number(b.dataset.shop))));
  }

  // ------------------------------------------------------------
  //  مودال‌ها
  // ------------------------------------------------------------
  function openModal(html) {
    $("#modalContent").innerHTML = html;
    $("#modal").hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeModal() {
    $("#modal").hidden = true;
    document.body.style.overflow = "";
  }

  const inquiryText = (car) => {
    return `سلام، درباره این خودرو سوال داشتم:\n${car.title} مدل ${car.year}\nکارکرد: ${car.km.toLocaleString()} کیلومتر\nقیمت: ${car.price.toLocaleString()} تومان\n${car.showroomName} - ${car.showroomCity}\nکد آگهی: ${car.id}`;
  };

  async function openDetail(carId) {
    let car = STATE.cars.find((c) => c.id === carId);
    if (!car) {
      try { car = await API.getCar(carId); } catch { return; }
    }
    const off = car.oldPrice > car.price;
    const specs = [
      ["سال ساخت", faNum(car.year)], ["کارکرد", `${fa(car.km)} کیلومتر`], ["گیربکس", car.gear],
      ["سوخت", car.fuel], ["بدنه", bodyName[car.body] || car.body], ["رنگ", car.colorName],
      ["کارشناسی", car.inspected ? "انجام شده" : "قابل انجام"], ["شهر", car.showroomCity], ["کد آگهی", car.id],
    ];
    const gallery = (car.images || []).slice(1);
    openModal(`
      <div class="detail__media">${carMedia(car)}</div>
      ${gallery.length ? `<div style="display:flex;gap:8px;padding:10px 28px 0;overflow-x:auto;">${gallery.map((g) => `<img src="${esc(g)}" style="width:76px;height:56px;object-fit:cover;border-radius:8px;flex:none;">`).join("")}</div>` : ""}
      <div class="m-pad">
        <h3 class="m-title">${esc(car.title)} مدل ${faNum(car.year)}</h3>
        <p class="m-sub">${esc(car.showroomName)} · ${provName[car.showroomProvince] || ""} | ${esc(car.showroomCity)} · ${timeAgo(car.createdAt)}</p>
        <div class="detail__price">
          <span>${off ? `<span class="drop">${shortMoney(car.oldPrice - car.price)} کاهش</span>` : "قیمت"}</span>
          <div><b>${toman(car.price)}</b> <small>تومان</small>${off ? ` <s style="color:var(--muted)">${toman(car.oldPrice)}</s>` : ""}</div>
        </div>
        ${car.description ? `<p style="color:var(--muted);font-size:14px;margin-bottom:12px;">${esc(car.description)}</p>` : ""}
        <div class="specs">${specs.map(([k, v]) => `<div class="spec"><small>${k}</small><b>${esc(v)}</b></div>`).join("")}</div>
        <div class="detail__btns">
          <a class="btn btn--primary" href="${telHref(car.showroomPhone || SITE.phone)}">تماس: <span dir="ltr">${car.showroomPhone || SITE.phone}</span></a>
          <a class="btn btn--dark" href="${waHref(inquiryText(car))}" target="_blank" rel="noopener">استعلام در واتس‌اپ</a>
          <button class="btn btn--ghost" data-story="${car.showroomId}" data-car-id="${car.id}">دیدن در استوری نمایشگاه</button>
          <button class="btn btn--ghost" data-share="${car.id}">اشتراک‌گذاری</button>
        </div>
      </div>`);
    $("[data-story]", $("#modal")).addEventListener("click", (e) => openStory(Number(e.currentTarget.dataset.story), Number(e.currentTarget.dataset.carId)));
    $("[data-share]", $("#modal")).addEventListener("click", () => {
      const url = `${location.origin}${location.pathname}#car-${car.id}`;
      const text = `${car.title} مدل ${car.year} - ${SITE.name}`;
      if (navigator.share) navigator.share({ title: text, url }).catch(() => {});
      else navigator.clipboard?.writeText(url).then(() => toast("لینک کپی شد"));
    });
  }

  // فرم‌ها: هم در بک‌اند به‌عنوان Lead ثبت می‌شوند، هم پیام آماده برای واتس‌اپ/پیامک باز می‌شود
  const FORMS = {
    sell: {
      kind: "sell",
      title: "ثبت آگهی فروش خودرو",
      sub: "مشخصات را وارد کن؛ هم در سامانه ثبت می‌شود هم پیام آماده برای پشتیبانی ارسال می‌شود.",
      head: "درخواست ثبت آگهی فروش",
      fields: [
        ["name", "نام و نام خانوادگی", "text", true],
        ["phone", "شماره تماس", "tel", true],
        ["province", "استان", "province", true],
        ["city", "شهر", "text", true],
        ["car", "برند و مدل خودرو", "text", true, "مثلاً: پژو ۲۰۷ پانوراما"],
        ["year", "سال ساخت", "text", true],
        ["km", "کارکرد (کیلومتر)", "text", false],
        ["gear", "گیربکس", ["دستی", "اتوماتیک"], false],
        ["body", "نوع بدنه", "body", false],
        ["price", "قیمت پیشنهادی (تومان)", "text", false],
        ["desc", "توضیحات (رنگ، بدنه، فنی، بیمه...)", "textarea", false],
      ],
    },
    request: {
      kind: "request",
      title: "خرید سفارشی خودرو",
      sub: "بگو چه ماشینی می‌خواهی؛ بین موجودی همه نمایشگاه‌ها برایت می‌گردیم.",
      head: "درخواست خرید سفارشی",
      fields: [
        ["name", "نام و نام خانوادگی", "text", true],
        ["phone", "شماره تماس", "tel", true],
        ["province", "استان", "province", true],
        ["city", "شهر", "text", false],
        ["car", "خودروی مورد نظر", "text", true, "مثلاً: کمری هیبرید یا هر شاسی بلند"],
        ["year", "بازه سال ساخت", "text", false, "مثلاً: ۲۰۱۵ به بالا"],
        ["budget", "بودجه (تومان)", "text", true],
        ["desc", "توضیحات", "textarea", false],
      ],
    },
    partner: {
      kind: "partner",
      title: "درخواست همکاری نمایشگاه",
      sub: "موجودی نمایشگاهت را در سایت و استوری‌ها نمایش بده.",
      head: "درخواست همکاری نمایشگاه",
      fields: [
        ["shop", "نام نمایشگاه", "text", true],
        ["name", "نام مدیر", "text", true],
        ["phone", "شماره تماس", "tel", true],
        ["province", "استان", "province", true],
        ["city", "شهر", "text", true],
        ["count", "تعداد تقریبی خودروی موجود", "text", false],
        ["desc", "آدرس و توضیحات", "textarea", false],
      ],
    },
  };

  function fieldHTML([name, label, type, req, ph = ""]) {
    const r = req ? "required" : "";
    const lab = `${label}${req ? " *" : ""}`;
    let input;
    if (type === "textarea") input = `<textarea name="${name}" ${r} placeholder="${ph}"></textarea>`;
    else if (type === "province") input = `<select name="${name}" ${r}><option value="">انتخاب کنید</option>${PROVINCES.map((p) => `<option>${p.name}</option>`).join("")}</select>`;
    else if (type === "body") input = `<select name="${name}"><option value="">انتخاب کنید</option>${BODY_TYPES.map((b) => `<option>${b.name}</option>`).join("")}</select>`;
    else if (Array.isArray(type)) input = `<select name="${name}" ${r}><option value="">انتخاب کنید</option>${type.map((o) => `<option>${o}</option>`).join("")}</select>`;
    else input = `<input type="${type}" name="${name}" ${r} placeholder="${ph}" ${type === "tel" ? 'dir="ltr" inputmode="tel"' : ""}>`;
    const full = type === "textarea" || name === "car" ? "full" : "";
    return `<label class="${full}">${lab}${input}</label>`;
  }

  function openForm(kind) {
    const f = FORMS[kind];
    if (!f) return;
    openModal(`
      <div class="m-pad">
        <h3 class="m-title">${f.title}</h3>
        <p class="m-sub">${f.sub}</p>
        <form class="form" id="leadForm" novalidate>
          ${f.fields.map(fieldHTML).join("")}
          <div class="full send-via">
            <button class="btn btn--primary" type="submit" data-via="wa">ثبت و ارسال در واتس‌اپ</button>
            <button class="btn btn--dark" type="submit" data-via="sms">ثبت و ارسال پیامک</button>
          </div>
          <p class="full hint">یا مستقیم تماس بگیرید: <a href="${telHref(SITE.phone)}" dir="ltr"><b>${SITE.phone}</b></a></p>
        </form>
      </div>`);

    const form = $("#leadForm");
    let via = "wa";
    $$("[data-via]", form).forEach((b) => b.addEventListener("click", () => (via = b.dataset.via)));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      const data = new FormData(form);
      const payload = Object.fromEntries(data.entries());
      const lines = f.fields.map(([name, label]) => [label, (data.get(name) || "").toString().trim()]).filter(([, v]) => v).map(([l, v]) => `${l}: ${v}`);
      const text = `${f.head} — ${SITE.name}\n\n${lines.join("\n")}`;

      try {
        await API.createLead({ kind: f.kind, name: payload.name || payload.shop || "", phone: payload.phone || "", payload });
      } catch (err) {
        console.error(err);
      }
      window.open(via === "wa" ? waHref(text) : smsHref(text), "_blank");
      closeModal();
      toast("درخواست ثبت شد؛ کارشناسان ما به‌زودی تماس می‌گیرند.");
    });
  }

  // ------------------------------------------------------------
  //  عمومی
  // ------------------------------------------------------------
  let toastTimer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("is-show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("is-show"), 3500);
  }

  function bindGlobal() {
    document.addEventListener("click", (e) => {
      const opener = e.target.closest("[data-open]");
      if (opener) { e.preventDefault(); openForm(opener.dataset.open); $("#nav").classList.remove("is-open"); return; }
      if (e.target.closest("[data-close]")) { closeModal(); return; }
      const card = e.target.closest(".card[data-car]");
      if (card) openDetail(Number(card.dataset.car));
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("#modal").hidden) closeModal();
      if (e.key === "Enter" && e.target.matches?.(".card[data-car]")) openDetail(Number(e.target.dataset.car));
    });

    $("#burger").addEventListener("click", () => $("#nav").classList.toggle("is-open"));
    $$("#nav a").forEach((a) => a.addEventListener("click", () => $("#nav").classList.remove("is-open")));
    const header = $("#header");
    addEventListener("scroll", () => header.classList.toggle("is-scrolled", scrollY > 10), { passive: true });

    const m = location.hash.match(/^#car-(\d+)/);
    if (m) openDetail(Number(m[1]));
  }

  async function boot() {
    fillSiteInfo();
    renderBodies();
    bindStoryViewer();
    bindGlobal();

    try {
      const [carsRes, showrooms, stories] = await Promise.all([
        API.listCars({ limit: 1 }),
        API.listShowrooms(),
        API.listStories(),
      ]);
      STATE.carsTotal = carsRes.total;
      STATE.showrooms = showrooms;
      STATE.stories = stories;
    } catch (e) {
      console.error("خطا در بارگذاری داده‌های اولیه", e);
    }

    updateCounts();
    renderStories();
    renderProvinces();
    renderSliders();
    bindFilters();
  }

  boot();
})();
