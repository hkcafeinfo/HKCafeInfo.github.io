(() => {
  "use strict";

  const headerObserver = new ResizeObserver(entries => document.documentElement.style.setProperty("--topbar-sticky-height", `${entries[0].target.getBoundingClientRect().height}px`));
  headerObserver.observe(document.querySelector(".topbar"));
  const data = window.MAID_ROSTERS;
  const $ = (id) => document.getElementById(id);
  const nodes = { dates: $("date-bar"), grid: $("roster-grid"), search: $("name-search"), result: $("result-count") };
  if (!data || !Array.isArray(data.shops)) {
    nodes.grid.textContent = "讀唔到更表資料，請確認 data/roster-index.js 同 index.html 放喺原本嘅資料夾結構。";
    return;
  }

  const allDates = HKCIData.dates();
  let today = window.HKCIClock.today();
  const total = data.entry_count ?? data.shops.reduce((sum, shop) => sum + (shop.shifts || []).reduce((count, shift) =>
    count + Object.values(shift.groups || {}).reduce((people, names) => people + names.length, 0), 0), 0);
  let selectedDate = allDates.includes(today) ? today : (allDates.find((date) => date > today) || allDates.at(-1) || "all");
  const resetHome = new URLSearchParams(location.search).get("reset") === "1";
  if (resetHome) {
    for (const key of ["hybrid-visible-shops-v1", "maid-roster-sidebar-open-v1"]) {
      try { localStorage.removeItem(key); } catch { /* optional */ }
    }
    for (const key of ["hkcafeinfo-page-v1", "hkcafeinfo-matrix-v1"]) {
      try { sessionStorage.removeItem(key); } catch { /* optional */ }
    }
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
  }
  const isReload = !resetHome && performance.getEntriesByType("navigation")[0]?.type === "reload";
  const savedPage = (() => { if (!isReload) return {}; try { return JSON.parse(sessionStorage.getItem("hkcafeinfo-page-v1") || "{}"); } catch { return {}; } })();
  let cardRange = savedPage.cardRange === "all" ? "all" : "future";
  const cardDates = () => cardRange === "all" ? allDates : allDates.filter((date) => date >= today);
  if (selectedDate !== "all" && !cardDates().includes(selectedDate)) selectedDate = cardDates()[0] || "all";
  let search = savedPage.search || "";
  let returnView = "matrix";
  nodes.search.value = search;
  function savePage(mode) {
    try { sessionStorage.setItem("hkcafeinfo-page-v1", JSON.stringify({ mode: mode || document.body.dataset.view || "matrix", selectedDate, cardRange, search, scrollY: window.scrollY })); } catch { /* optional */ }
  }
  window.addEventListener("scroll", () => savePage(), { passive: true });
  const storageKey = "hybrid-visible-shops-v1";
  const topNames = new Set(data.shops.map((shop) => shop.shop));
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { saved = null; }
  const availableNames = new Set(data.shops.map((shop) => shop.shop));
  let visibleNames = new Set(Array.isArray(saved) ? saved.filter((name) => availableNames.has(name)) : topNames);
  window.MAID_VISIBLE_SHOPS = visibleNames;
  const sidebar = $("cafe-sidebar");
  const sidebarToggle = $("toggle-cafe-sidebar");
  function setSidebarOpen(open) {
    if (!sidebar || !sidebarToggle) return;
    sidebar.hidden = !open;
    sidebar.parentElement.classList.toggle("sidebar-collapsed", !open);
    sidebarToggle.setAttribute("aria-expanded", String(open));
    sidebarToggle.firstChild.textContent = open ? "☰ 篩選店舖 " : "☰ 篩選店舖 ";
    try { localStorage.setItem("maid-roster-sidebar-open-v1", String(open)); } catch { /* storage may be unavailable */ }
  }
  let sidebarWasOpen = false;
  try { sidebarWasOpen = localStorage.getItem("maid-roster-sidebar-open-v1") === "true"; } catch { /* storage may be unavailable */ }
  if (sidebar && sidebarToggle) {
    setSidebarOpen(sidebarWasOpen);
    sidebarToggle.addEventListener("click", () => setSidebarOpen(sidebar.hidden));
    document.addEventListener("click", (event) => {
      if (sidebar.hidden || sidebar.contains(event.target) || sidebarToggle.contains(event.target)) return;
      setSidebarOpen(false);
    });
  }

  function renderChecklist() {
    const list = $("cafe-checklist");
    list.replaceChildren();
    for (const shop of data.shops) {
      const label = document.createElement("label");
      label.className = "cafe-choice";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.checked = visibleNames.has(shop.shop);
      checkbox.addEventListener("change", () => {
        if (checkbox.checked) visibleNames.add(shop.shop); else visibleNames.delete(shop.shop);
        saveVisibility();
      });
      label.append(checkbox, make("span", null, shop.shop));
      list.append(label);
    }
    $("visible-shop-count").textContent = `${visibleNames.size}/${data.shops.length}`;
    const toggleCount = $("sidebar-toggle-count");
    if (toggleCount) toggleCount.textContent = `${visibleNames.size}/${data.shops.length}`;
  }
  function saveVisibility() {
    try { localStorage.setItem(storageKey, JSON.stringify([...visibleNames])); } catch { /* file browsing can block storage */ }
    renderChecklist();
    renderCards();
    renderShops();
    renderEvents();
    peopleRendered = false;
    if (document.body.dataset.view === "people") renderPeople();
    window.dispatchEvent(new Event("maid:visibility-change"));
  }
  $("select-all-shops").addEventListener("click", () => { visibleNames = new Set(availableNames); window.MAID_VISIBLE_SHOPS = visibleNames; saveVisibility(); });
  $("select-top-shops").addEventListener("click", () => { visibleNames = new Set(topNames); window.MAID_VISIBLE_SHOPS = visibleNames; saveVisibility(); });

  const heroLogos = $("hero-logos");
  const bannerOrder = [
    "Maid Academy", "Maid Clinic", "Maid Eidolon", "Maid Planet", "Elysium Cafe",
    "Aurelia Garden", "Maidoll Mirage", "Dear Devil", "Baberu Cafe", "CosPlace Café",
    "Kaizoku House", "Queen’s Garden", "Comma Cafe", "Sugar Factory Cafe", "The Manor Cafe",
    "Maid Minori", "Mistia Luna", "Maid Jinja", "The Misty", "Kirakira Maido",
    "Itotsuki Cafe",
  ];
  const bannerShops = [...data.shops].sort((a, b) => bannerOrder.indexOf(a.shop) - bannerOrder.indexOf(b.shop));
  for (const [index, shop] of bannerShops.entries()) {
    if (!shop.profile_image) continue;
    const panel = make("div", "hero-logo-panel");
    const logo = make("img", "hero-logo"); HKCILoading.image(logo, shop.profile_image); logo.alt = ""; logo.decoding = "async";
    panel.append(logo); heroLogos.append(panel);
  }

  function make(tag, className, value) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (value != null) element.textContent = value;
    return element;
  }
  function dateLabel(date) {
    const day = new Date(`${date}T12:00:00Z`);
    return {
      day: new Intl.DateTimeFormat("zh-HK", { timeZone: "UTC", month: "numeric", day: "numeric" }).format(day),
      weekday: new Intl.DateTimeFormat("zh-HK", { timeZone: "UTC", weekday: "short" }).format(day),
    };
  }
  function sourceLink(shop, override) {
    let url;
    try { url = new URL(override || shop.source); } catch { return null; }
    if (url.protocol !== "https:" || url.hostname !== "www.instagram.com") return null;
    const link = make("a", "source-link", "查看來源貼文 ↗");
    link.href = url.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }
  function renderDates() {
    nodes.dates.replaceChildren();
    const dates = [{ value: "all", day: "全部日期", weekday: "總覽" }, ...cardDates().map((date) => ({ value: date, ...dateLabel(date) }))];
    for (const item of dates) {
      const isSunday = item.value !== "all" && new Date(`${item.value}T12:00:00Z`).getUTCDay() === 0;
      const button = make("button", `date-button${selectedDate === item.value ? " active" : ""}${isSunday ? " is-sunday" : ""}`);
      button.type = "button";
      button.setAttribute("aria-pressed", String(selectedDate === item.value));
      button.append(make("span", "date-weekday", item.weekday), make("strong", "date-day", item.day));
      button.addEventListener("click", () => { selectedDate = item.value; savePage(); renderDates(); renderCards(); });
      nodes.dates.append(button);
    }
    requestAnimationFrame(() => {
      const active = nodes.dates.querySelector(".active");
      if (active && nodes.dates.clientWidth) {
        // Keep the selected date clear of the fixed left arrow overlay.
        const activeLeft = active.offsetLeft - nodes.dates.offsetLeft;
        nodes.dates.scrollLeft = Math.max(0, activeLeft - 50);
      }
      updateDateScrollButtons();
    });
  }
  function updateDateScrollButtons() {
    const wrap = $("date-selector-wrap");
    const prev = $("date-scroll-prev"), next = $("date-scroll-next");
    if (!wrap || !prev || !next) return;
    const max = Math.max(0, nodes.dates.scrollWidth - nodes.dates.clientWidth);
    const canScroll = max > 2;
    const canScrollLeft = canScroll && nodes.dates.scrollLeft > 2;
    const canScrollRight = canScroll && nodes.dates.scrollLeft < max - 2;
    wrap.classList.toggle("can-scroll-left", canScrollLeft);
    wrap.classList.toggle("can-scroll-right", canScrollRight);
    prev.hidden = !canScrollLeft;
    next.hidden = !canScrollRight;
  }
  function card(shop, shift, date) {
    const element = make("article", "roster-card");
    HKCI.eventArt(data, shop, shift, element);
    const head = make("div", "card-head");
    const title = make("div", "card-title-wrap");
    const iconText = { "Maid Clinic": "✚", "Maid Academy": "✦", "Maid Planet": "✳", "Maid Eidolon": "✞", "CosPlace Café": "♡", "Maidoll Mirage": "◇", "Dear Devil": "♠", "Elysium Cafe": "✟", "Maid Jinja": "⛩" };
    if (shop.profile_image) {
      const photo = make("img", "shop-profile-photo");
      HKCILoading.image(photo, shop.profile_image);
      photo.alt = "";
      title.append(photo);
    } else title.append(make("span", `shop-icon ${shop.shop.toLowerCase().replace(/[^a-z]+/g, "-")}`, iconText[shop.shop] || "✦"));
    const titleText = make("div");
    titleText.append(make("h3", "shop-name", shop.shop));
    const shopUrl = HKCI.instagram(shop.profile);
    if (shopUrl) { const ig = make("a", "shop-ig", HKCI.handle(shopUrl)); ig.href = shopUrl; ig.target = "_blank"; ig.rel = "noopener noreferrer"; titleText.append(ig); }
    if (shop.address) titleText.append(HKCI.addressLink(shop, "shop-address"));
    title.append(titleText);
    const timeBadge = make("span", "time-badge");
    const slotPattern = /([ABＡＢ上下])\s*場[：:\s]*([0-2]?\d)[：:]?(\d{2})\s*[-–—至]\s*([0-2]?\d)[：:]?(\d{2})/g;
    const slotMatches = [...new Map([...`${shift.hours || ""} ${shift.notes || ""}`.matchAll(slotPattern)]
      .map(match => [`${match[1]}:${match[2]}:${match[3]}:${match[4]}:${match[5]}`, match])).values()];
    if (slotMatches.length > 1) {
      for (const match of slotMatches) timeBadge.append(make("span", null, `${match[1]}場：${match[2].padStart(2, "0")}:${match[3]}–${match[4].padStart(2, "0")}:${match[5]}`));
    } else timeBadge.textContent = shift.hours || "時間未註明";
    head.append(title);
    if (shift.hours || !shift.private_booking_notice) head.append(timeBadge);
    element.append(head);
    if (selectedDate === "all" || search) element.append(make("div", "card-date", `${date} · ${dateLabel(date).weekday}`));
    if (shift.booking_placeholder) {
      element.append(HKCI.bookingPlaceholder(shop, date, shift));
      window.Hybrid?.decorateCard(element, shop);
      return { element, count: 0 };
    }
    for (const eventName of HKCI.activityTitles(shift, shop)) {
      element.append(HKCI.isBookingTitle(eventName) ? HKCI.bookingPlaceholder(shop, date, shift) : make("div", "event-name", eventName));
    }
    let count = 0, kitchenCount = 0, presentCount = 0;
    const kitchenOnlyNames = new Set(shift.kitchen_only_names || []);
    for (const [, roleGroups] of HKCI.rosterGroups(shift, shop.shop)) {
      for (const [role, names, rolesByName] of roleGroups) {
      const matched = names.filter((name) => shop.shop.toLocaleLowerCase().includes(search) || HKCI.matchesPerson(data, shop.shop, name, search));
      if (!matched.length) continue;
      count += matched.length;
      const group = make("div", "role-group");
      if (role !== null) group.append(make("div", "role-name", HKCI.roleLabel(shop.shop, role)));
      const tags = make("div", "person-tags");
      for (const name of matched) {
        const sourceRole = rolesByName?.get(name) ?? role;
        const attendance = shift.attendance_records?.find(record => record.name === name && (sourceRole === null ? (!record.role || record.role === shift.characters?.[name]) : HKCI.canonicalRole(record.role) === sourceRole)) || {};
        const cancelled = attendance.story_status === "absent" || Boolean(attendance.cancelled);
        if (!cancelled) {
          presentCount++;
          if (kitchenOnlyNames.has(name)) kitchenCount++;
        }
        const storyLabel = "（已取消）";
        const tag = make("button", `person-tag${shift.review_names?.[name] ? " needs-review" : ""}${cancelled ? " cancelled-person" : ""}`, "");
        tag.type = "button";
        tag.append(make("span", cancelled ? "cancelled-name" : null, HKCI.displayName(name)));
        if (shift.person_times?.[name]) tag.append(make("small", "person-time", HKCI.formatPersonTimes(shift.person_times[name])));
        HKCI.addCharacter(tag, shift.characters?.[name]);
        tag.addEventListener("click", () => window.dispatchEvent(new CustomEvent("hkcafeinfo:person", { detail: { shop: shop.shop, name } })));
        if (shift.review_names?.[name]) tag.title = shift.review_names[name];
        if (attendance.story_status === 'absent' || attendance.story_status === 'extra') {
            tags.append(HKCI.storyAttendanceTag(tag, attendance.story_status, attendance.story_source, false));
          } else if (cancelled) {
          const marker = make("span", "cancelled-attendance");
          marker.append(make("span", "cancelled-attendance-label", storyLabel));
          const attendanceTag = make("span", "person-attendance"); attendanceTag.append(tag, marker); tags.append(attendanceTag);
        } else tags.append(tag);
      }
      group.append(tags);
      element.append(group);
      }
    }
    if (shift.notes && !shift.notes.includes("貼文列出日程，時段為當日營業時間，個別人員更期未逐一註明")) element.append(make("p", "card-note", shift.notes));
    const foot = make("div", "card-foot");
    if (count) foot.append(make("span", "headcount", presentCount > 0 && presentCount === kitchenCount ? `${presentCount} 位廚房職` : `${presentCount - kitchenCount} 位${HKCI.staffTerm(shop.shop)}`));
    const sources = HKCI.rosterSourceLinks(shift);
    if (sources) foot.append(sources);
    if (foot.childElementCount) element.append(foot);
    window.Hybrid?.decorateCard(element, shop, shift);
    if (shift.private_booking_notice) {
      const notice = HKCI.privateBookingNoticeView(shift.private_booking_notice);
      if (shift.hours) {
        element.insertBefore(notice, foot.parentNode ? foot : null);
        notice.after(timeBadge);
      } else element.append(notice);
    }
    return { element, count };
  }
  function unresolvedCard(shop, item, date) {
    const element = make("article", "roster-card unresolved-card");
    const head = make("div", "card-head");
    const title = make("div", "card-title-wrap");
    title.append(make("span", "shop-icon pending-icon", "?"), make("h3", "shop-name", shop.shop));
    head.append(title, make("span", "pending-badge", "待核對"));
    element.append(head);
    if (selectedDate === "all" || search) element.append(make("div", "card-date", `${date} · ${dateLabel(date).weekday}`));
    element.append(make("strong", "pending-title", "未有確認名單"), make("p", "pending-copy", item.reason));
    const foot = make("div", "card-foot");
    foot.append(make("span", "headcount", "有相關貼文"));
    const link = sourceLink(shop, item.source);
    if (link) foot.append(link);
    element.append(foot);
    window.Hybrid?.decorateCard(element, shop);
    return element;
  }
  function missingCard(shop, date) {
    const element = make("article", "roster-card missing-card");
    const shift = (shop.shifts || []).find((item) => item.date === date);
    const closed = HKCI.closedForDisplay(shop, date, shift);
    const dated = HKCI.dateNotice(shop, date);
    element.append(make("span", "missing-icon", shop.notice ? "!" : "·"), make("h3", "shop-name", shop.shop),
      closed ? HKCI.closedNotice(shop) : dated ? HKCI.dateNoticesView(shop, date) : make("p", "missing-copy", HKCI.missingRosterText(date)));
    if (shop.notice && !closed && !dated) { const link = sourceLink(shop); if (link) element.append(link); }
    window.Hybrid?.decorateCard(element, shop);
    return element;
  }
  function renderCards() {
    if (document.body.dataset.view !== "cards" || search) return;
    return HKCILoading.render(nodes.grid, async active => {
    const valid = () => active() && !$("card-view").hidden;
    for (const button of $("card-date-range").querySelectorAll("[data-range]")) {
      const active = button.dataset.range === cardRange;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    HKCILoading.clear(nodes.grid);
    const dates = (selectedDate === "all" || search) ? cardDates() : [selectedDate];
    const visibleShops = data.shops.filter((shop) => visibleNames.has(shop.shop));
    let cards = 0, people = 0;
    const availableDates = dates.filter(date => visibleShops.some(shop => {
      const summary = data.schedule?.[shop.shop]?.[date];
      return selectedDate !== "all" || !data.format_version || summary && (summary[0] || (summary[1] & 7));
    }));
    if (data.schedule) {
      for (const date of dates) for (const shop of visibleShops) {
        const [count, flags, shiftCount] = data.schedule[shop.shop]?.[date] || [0, 0, 0];
        if (flags & 1) { if (count) { cards += shiftCount || 1; people += count; } }
        else if (flags & 2 || selectedDate !== "all" || flags & 4) cards++;
      }
    }
    await HKCILoading.batches(nodes.grid, availableDates, async date => {
      const shops = (await HKCIData.shops([date], valid)).filter(shop => visibleNames.has(shop.shop));
      if (!valid()) return;
      const grid = make("div", "date-grid");
      for (const shop of shops) {
        const shifts = HKCI.displayShifts(shop, date);
        const unresolved = (shop.unresolved || []).find((item) => item.date === date);
        if (shifts.length) {
          for (const shift of shifts) {
            const result = card(shop, shift, date);
            if (result.count || shift.private_booking_notice || shift.event_name || HKCI.isBookingTitle(shift.event_name)) {
              if (!result.count && shift.event_name && !shift.private_booking_notice && !HKCI.isBookingTitle(shift.event_name)) {
                (result.element.querySelector(".event-name:last-of-type") || result.element.querySelector(".event-name") || result.element.querySelector(".card-head"))?.after(make("p", "missing-copy", HKCI.missingRosterText(date)));
              }
              grid.append(result.element);
              if (!data.schedule?.[shop.shop]?.[date]?.[0]) cards++;
              if (!data.schedule) people += result.count;
            }
          }
        } else if (!search && unresolved) { grid.append(unresolvedCard(shop, unresolved, date)); if (!data.schedule) cards++; }
        else if (!search && (selectedDate !== "all" || HKCI.dateNotice(shop, date))) {
          grid.append(missingCard(shop, date));
          // The schedule summary counts empty weekly placeholders as zero cards.
          if (!data.schedule || (data.schedule[shop.shop]?.[date]?.[1] & 1)) cards++;
        }
      }
      if (grid.childElementCount) {
        if (selectedDate === "all" || search) nodes.grid.append(make("h3", "grid-date-heading", `${date} · ${dateLabel(date).weekday}`));
        nodes.grid.append(grid);
      }
    }, valid, 1);
    if (!valid()) return;
    if (!cards) {
      const empty = make("div", "empty-state");
      empty.append(make("strong", null, "搵唔到符合條件嘅更表"), make("p", null, "試下換個日期、店舖或者人名。"));
      nodes.grid.append(empty);
    }
    nodes.result.textContent = search ? `${people} 筆符合搜尋` : `${cards} 張店舖卡片`;
    });
  }
  renderChecklist();
  $("card-date-range").addEventListener("click", (event) => {
    const button = event.target.closest("[data-range]");
    if (!button) return;
    cardRange = button.dataset.range === "all" ? "all" : "future";
    const availableDates = cardDates();
    selectedDate = availableDates.includes(today) ? today : (availableDates[0] || "all");
    savePage(); renderDates(); renderCards();
    window.dispatchEvent(new CustomEvent("hkcafeinfo:card-range-change", { detail: { date: selectedDate } }));
  });
  const dateScrollStep = () => {
    const first = nodes.dates.querySelector(".date-button");
    if (!first) return 110;
    const styles = getComputedStyle(nodes.dates);
    const gap = Number.parseFloat(styles.columnGap || styles.gap) || 0;
    return (first.getBoundingClientRect().width + gap) * 3;
  };
  let dateScrollTimer;
  function scrollDates(direction) {
    const max = Math.max(0, nodes.dates.scrollWidth - nodes.dates.clientWidth);
    const current = Math.min(max, Math.max(0, nodes.dates.scrollLeft));
    const target = Math.min(max, Math.max(0, current + direction * dateScrollStep()));
    if (Math.abs(target - current) < 1) { updateDateScrollButtons(); return; }
    nodes.dates.scrollTo({ left: target, behavior: "smooth" });
    updateDateScrollButtons();
    clearTimeout(dateScrollTimer);
    dateScrollTimer = setTimeout(updateDateScrollButtons, 450);
  }
  $("date-scroll-prev").addEventListener("click", () => scrollDates(-1));
  $("date-scroll-next").addEventListener("click", () => scrollDates(1));
  nodes.dates.addEventListener("scroll", updateDateScrollButtons, { passive: true });
  window.addEventListener("resize", updateDateScrollButtons);
  nodes.search.addEventListener("input", () => {
    if (!search && nodes.search.value.trim()) returnView = document.body.dataset.view || "matrix";
    search = nodes.search.value.trim().toLocaleLowerCase();
    savePage();
    nodes.dates.hidden = Boolean(search);
    renderCards();
    if (search) showView("matrix");
  });
  let peopleRendered = false;
  function renderPeople() {
    if (peopleRendered) return;
    const list = $("people-list");
    return HKCILoading.render(list, async valid => {
    await HKCIData.catalog();
    if (!valid()) return;
    const people = new Map((data.directory || []).map((person, index) => [index, { ...person, shops: new Map(Object.entries(person.shops)) }]));
    HKCILoading.clear(list);
    const sorted = [...people.values()].map((person) => {
      const names = new Map();
      const accounts = [];
      const addName = (value) => {
        const name = HKCI.displayName(value).trim();
        if (!name) return;
        const key = name.normalize("NFKC").toLocaleLowerCase();
        if (!names.has(key)) names.set(key, name);
      };
      const primary = data.people_by_id?.[person.pid];
      if(primary){addName(primary.display_name);for(const alias of primary.names||[])addName(alias);accounts.push(...(primary.instagram_accounts||[]));}
      for (const [name, info] of Object.entries(data.people || {})) if (person.pid && info.person_id === person.pid) {
        addName(name); for (const alias of info.names || []) addName(alias);
        accounts.push(...(info.instagram_accounts || []), ...(info.work_instagram_accounts || []));
      }
      for (const entries of Object.values(data.person_accounts || {})) for (const [name, info] of Object.entries(entries || {})) if (person.pid && info.person_id === person.pid) {
        addName(name);
        accounts.push(...(info.instagram_accounts || []), ...(info.work_instagram_accounts || []));
      }
      addName(person.name);
      person.accounts = [...new Map(accounts.filter(account => account.status !== 'former')
        .map(account => [String(account.handle || '').replace(/^@/, '').toLowerCase(), account])).values()];
      person.primaryAccount = HKCI.primaryInstagramAccount(primary, person.accounts);
      person.allNames = HKCI.personNames(names.values(), accounts);
      person.primaryName = HKCI.displayName(primary?.display_name || person.name || person.allNames[0] || "");
      return person;
    }).sort((a, b) => a.name.localeCompare(b.name, "zh-HK"));
    const appendGroup = (title, entries, shopName, unit = "女僕", parent = list, nested = false) => {
      if (!entries.length) return;
      const section = make("details", `people-shop-group${nested ? " people-kitchen-group" : ""}`); section.open = true;
      const heading = make("summary", "people-shop-heading");
      const shop = data.shops.find(item => item.shop === shopName);
      if (shop?.profile_image && !nested) { const logo = make("img", "group-shop-logo"); HKCILoading.image(logo, shop.profile_image); logo.alt = ""; logo.loading = "lazy"; heading.append(logo); }
      heading.append(make("span", `people-shop-title${nested ? " matrix-role-label" : ""}`, title),
        make("span", "people-shop-count", `${entries.length} 位${unit}`));
      const items = make("div", "people-shop-items");
      for (const { person, name } of entries) {
        const item = make("button", "people-item");
        item.type = "button";
        const nameLabel = make("span", "people-name", person.primaryName);
        item.append(nameLabel);
        const mainAccount = person.primaryAccount;
        const accountNote = make('span', 'people-account-note', mainAccount
          ? HKCI.handle(String(mainAccount.handle || '').startsWith('http') ? mainAccount.handle : `https://www.instagram.com/${String(mainAccount.handle || '').replace(/^@/, '')}/`)
          : 'IG 尚未確認');
        item.append(accountNote);
        item.addEventListener("click", () => {
          const appearance = shopName && person.shops.get(shopName);
          const homeShop = person.shops.has(shopName) ? shopName : person.shops.keys().next().value;
          window.dispatchEvent(new CustomEvent("hkcafeinfo:person", { detail: { shop: homeShop, name: appearance?.name || name } }));
          window.scrollTo({ top: window.scrollY + $("matrix-view").getBoundingClientRect().top - (window.HKCISticky?.bottom() || 0) - 12, behavior: "smooth" });
        });
        items.append(item);
      }
      section.append(heading, items);
      parent.append(section);
    };
    const maids = sorted.filter(person => {
      const homes = data.person_affiliations?.[person.pid]?.shops || [];
      return !person.kitchenOnly && (!homes.length || homes.some(name => visibleNames.has(name)));
    });
    const kitchen = sorted.filter(person => person.kitchenOnly &&
      Object.keys(person.kitchenRoles || {}).some(name => visibleNames.has(name)));
    for (const shop of data.shops) {
      if (!visibleNames.has(shop.shop)) continue;
      const members = maids.flatMap((person) => {
        const appearance = person.shops.get(shop.shop);
        const affiliation = data.person_affiliations?.[person.pid];
        const belongs = affiliation?.shops.includes(shop.shop);
        return belongs ? [{ person, name: appearance?.name || person.name }] : [];
      });
      appendGroup(shop.shop, members, shop.shop, HKCI.staffTerm(shop.shop));
    }
    const unassigned = maids.filter(person => !data.person_affiliations?.[person.pid]?.shops.length)
      .map(person => ({ person, name: person.name }));
    appendGroup("無所屬", unassigned, null);
    if (kitchen.length) {
      const other = make("details", "people-shop-group people-other-group"); other.open = true;
      const heading = make("summary", "people-shop-heading");
      heading.append(make("span", "people-shop-title people-other-title", "其他"),
        make("span", "people-shop-count", `${kitchen.length} 位人員`));
      other.append(heading);
      list.append(other);
      for (const shop of data.shops) {
        if (!visibleNames.has(shop.shop)) continue;
        const roles = new Map();
        for (const person of kitchen) for (const role of person.kitchenRoles?.[shop.shop] || []) {
          if (!roles.has(role)) roles.set(role, []);
          roles.get(role).push({ person, name: person.shops.get(shop.shop)?.name || person.name });
        }
        for (const [role, members] of roles) appendGroup(`${shop.shop}-${role}`, members, shop.shop, "人員", other, true);
      }
    }
    $("people-count").textContent = `${maids.length} 位女僕`;
    peopleRendered = true;
    });
  }
  function showView(mode) {
    document.body.dataset.view = mode;
    if (mode === "shops") setSidebarOpen(false);
    savePage(mode);
    $("card-view").hidden = mode !== "cards";
    $("matrix-view").hidden = mode !== "matrix";
    $("people-view").hidden = mode !== "people";
    $("shops-view").hidden = mode !== "shops";
    $("events-view").hidden = mode !== "events";
    if (mode === "events") renderEvents();
    if (mode === "cards") { renderDates(); renderCards(); }
    if (mode === "people") renderPeople();
    document.body.classList.toggle("person-search-mode", Boolean(search) && mode === "matrix");
    for (const [id, active] of [["show-events", mode === "events"], ["show-cards", mode === "cards"], ["show-matrix", mode === "matrix"], ["show-people", mode === "people"], ["show-shops", mode === "shops"]]) {
      $(id).classList.toggle("active", active);
      $(id).setAttribute("aria-pressed", String(active));
    }
    window.dispatchEvent(new Event("hkcafeinfo:view-change"));
  }
  function chooseView(mode) {
    search = ""; nodes.search.value = ""; nodes.dates.hidden = false;
    const picked = document.querySelector("input[data-hybrid-date]")?.value;
    if (picked && /^\d{4}-\d{2}-\d{2}$/.test(picked)) selectedDate = picked;
    renderDates(); renderCards();
    window.dispatchEvent(new CustomEvent("hkcafeinfo:reset-view", {detail:{date:selectedDate, mode}}));
    showView(mode);
  }
  $("show-events").addEventListener("click", () => chooseView("events"));
  $("show-cards").addEventListener("click", () => chooseView("cards"));
  $("show-matrix").addEventListener("click", () => chooseView("matrix"));
  $("show-people").addEventListener("click", () => chooseView("people"));
  $("show-shops").addEventListener("click", () => chooseView("shops"));
  window.addEventListener("hkcafeinfo:show-matrix", () => showView("matrix"));
  let syncEventFolds = () => {};
  let eventsRange = "future", eventOrder = "shop";
  document.querySelector(".event-order").addEventListener("click", event => {
    const button = event.target.closest("[data-order]");
    if (!button || eventOrder === button.dataset.order) return;
    eventOrder = button.dataset.order;
    renderEvents();
  });
  // Hong Kong public holidays that fall within the currently published event dates.
  const hkPublicHolidays = new Set(["2026-10-19"]); // Chung Yeung Festival
  function renderEvents() {
    if ($("events-view").hidden) return;
    const list = $("events-list");
    for (const button of document.querySelectorAll(".event-order [data-order]"))
      button.setAttribute("aria-pressed", String(button.dataset.order === eventOrder));
    const byDay = eventOrder === "date";
    const openKeys = new Set([...list.querySelectorAll("details[open]")].map(node => node.dataset.eventDay || node.dataset.shop));
    HKCILoading.clear(list);
    const groups = new Map();
    for (const cafe of data.shops.filter(item => visibleNames.has(item.shop))) {
      for (const date of Object.keys(data.schedule?.[cafe.shop] || {}).sort()) {
        if (!(data.schedule[cafe.shop][date][1] & 8) || (eventsRange !== "all" && date < today)) continue;
        const key = byDay ? date : cafe.shop;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push({cafe,date});
      }
    }
    const keys = [...groups.keys()];
    if (byDay) keys.sort();
    for (const key of keys) {
      const days = groups.get(key), cafe = days[0].cafe;
      const group = make("details", "event-shop");
      group.dataset[byDay ? "eventDay" : "shop"] = key;
      group.open = openKeys.has(key);
      const heading = make("summary", "event-shop-heading");
      if (!byDay && cafe.profile_image) { const logo = make("img", "group-shop-logo"); HKCILoading.image(logo, cafe.profile_image); logo.alt = ""; heading.append(logo); }
      heading.append(make("span", null, byDay ? window.HKCISearch.dateText(key) + " · " + dateLabel(key).weekday : key)); group.append(heading);
      const grid = make("div", "events-grid");
      let started = false;
      const load = () => {
        if (!group.open || started) return;
        started = true;
        HKCILoading.render(grid, async active => {
          const valid = () => active() && group.isConnected;
          HKCILoading.clear(grid);
          await HKCILoading.batches(grid, days, async ({cafe,date}) => {
            const shop = (await HKCIData.shops([date], valid)).find(item => item.shop === cafe.shop);
            if (!valid()) return;
            const shifts = shop.shifts.filter(item => item.date === date && item.is_event);
            if (!shifts.length) return;
            for (const shift of shifts) {
        const result = card(shop, shift, shift.date).element;
        result.classList.add("event-calendar-card");
        Object.assign(result.dataset,{eventShop:shop.shop,eventDate:shift.date,eventName:shift.event_name || ""});
        const bookingNotice = result.querySelector(".private-booking-callout");
        result.querySelector(".card-date")?.remove();
        const head = result.querySelector(".card-head");
        const hours = result.querySelector(".time-badge");
        const foot = result.querySelector(".card-foot");
        foot?.querySelector(".headcount")?.remove();
        const details = make("div", "event-card-details");
        const times = make("div", "event-footer-times");
        const sessionPattern = /([ABＡＢ上下])\s*場[：:\s]*([0-2]?\d)[：:]?(\d{2})\s*[-–—至]\s*([0-2]?\d)[：:]?(\d{2})/g;
        const sessions = [...new Map([...`${shift.hours || ""} ${shift.notes || ""}`.matchAll(sessionPattern)]
          .map(match => [`${match[1]}:${match[2]}:${match[3]}:${match[4]}:${match[5]}`, match])).values()];
        if (sessions.length > 1) {
          for (const match of sessions) times.append(make("div", null, `${match[1]}場：${match[2].padStart(2, "0")}${match[3]}-${match[4].padStart(2, "0")}${match[5]}`));
          // The event details now display these sessions. Remove a note consisting
          // solely of the same sessions; preserve any extra announcement.
          const remainder = (shift.notes || "").replace(sessionPattern, "").replace(/[活動分時間場次：:、；。\s]/g, "");
          if (!remainder) result.querySelector(".card-note")?.remove();
        } else times.textContent = shift.event_hours || shift.hours || "時間未註明";
        hours?.remove();
        const timeSection = make("section", "event-card-detail-section");
        timeSection.append(make("strong", "event-card-detail-label", "活動時間"), times);
        details.append(timeSection);
        const fee = shift.entry_fee;
        if (fee) {
          const feeNode = make("div", "event-footer-fee");
          const clauses = fee.split("｜").map(text => text.trim()).filter(Boolean);
          clauses.forEach(clause => feeNode.append(make("span", "event-footer-fee-clause", clause)));
          const feeSection = make("section", "event-card-detail-section");
          feeSection.append(make("strong", "event-card-detail-label", "收費"), feeNode);
          details.append(feeSection);
        }
        result.insertBefore(details, foot || bookingNotice);
        const source = foot?.querySelector("a");
        if (source && !source.dataset.storyArchive) source.textContent = "來源 ↗";
        const calendar = make("time", "event-calendar");
        calendar.dateTime = shift.date;
        calendar.setAttribute("aria-label", `${shift.date} ${dateLabel(shift.date).weekday}`);
        const [year, month, day] = shift.date.split("-");
        const weekday = new Date(`${shift.date}T12:00:00Z`).getUTCDay();
        const isSundayOrHoliday = weekday === 0 || hkPublicHolidays.has(shift.date);
        calendar.classList.toggle("is-sunday-or-holiday", isSundayOrHoliday);
        if (hkPublicHolidays.has(shift.date)) calendar.setAttribute("aria-label", `${shift.date} ${dateLabel(shift.date).weekday} 香港公眾假期`);
        calendar.append(make("span", "event-calendar-month", `${year}年${Number(month)}月`), make("strong", "event-calendar-day", String(Number(day))), make("span", "event-calendar-weekday", dateLabel(shift.date).weekday));
        head.append(calendar);
        window.Hybrid?.decorateEvent(result, shop, shift);
        if (bookingNotice) {
          if (shift.hours || fee) details.before(bookingNotice);
          else result.append(bookingNotice);
        }
        grid.append(result);
            }
          }, valid, 6);
        });
      };
      group.append(grid); list.append(group);
      group.addEventListener("toggle", load);
      load();
    }
    if (!list.childElementCount) list.append(make("p", "shops-help", "暫時未有符合日期範圍嘅活動資料。"));
    syncEventFolds();
  }
  $("events-date-range").addEventListener("click", event => {
    const button = event.target.closest("[data-range]"); if (!button) return;
    eventsRange = button.dataset.range;
    for (const item of $("events-date-range").querySelectorAll("button")) { const active = item === button; item.classList.toggle("active", active); item.setAttribute("aria-pressed", String(active)); }
    renderEvents();
  });
  function renderShops() {
    const query = $("shop-search").value.trim().toLocaleLowerCase();
    const visibleShops = data.shops.filter(shop => visibleNames.has(shop.shop));
    const shops = HKCI.rankSearch(visibleShops, query, shop => ({name: shop.shop, aliases: shop.aliases, related: [shop.address]}));
    $("shops-count").textContent = query ? `${shops.length} / ${visibleShops.length} 間店舖` : `全部 ${visibleShops.length} 間店舖`;
    $("shop-directory").replaceChildren(...shops.map(shop => HKCI.shopIntro(shop)));
    window.Hybrid?.decorateShops();
    if (!shops.length) $("shop-directory").append(make("p", "shops-help", "搵唔到符合嘅店舖，試下其他店名或地址。"));
  }
  $("shop-search").addEventListener("input", renderShops);
  window.HybridApp = { ensureShop: value => {if(!visibleNames.has(value)){visibleNames.add(value);saveVisibility();}}, view: chooseView, show: showView, date: value => { selectedDate=value; cardRange=value<today?"all":"future"; renderDates(); renderCards(); savePage(); }, renderCards, shop: value => { if(!visibleNames.has(value)){visibleNames.add(value);saveVisibility();} $("shop-search").value=value; chooseView("shops"); renderShops(); } };
  window.HybridApp.historySnapshot = () => ({ mode: document.body.dataset.view, selectedDate, cardRange, search, returnView, eventsRange, eventOrder, visible: [...visibleNames], shopSearch: $("shop-search").value, sidebarOpen: !sidebar.hidden });
  window.HybridApp.dayChanged = (date, followToday) => {
    today = date;
    if (followToday) selectedDate = date;
    else if (selectedDate < date) cardRange = "all";
    if (document.body.dataset.view === "cards") { renderDates(); renderCards(); }
    if (document.body.dataset.view === "events") renderEvents();
  };
  window.HybridApp.historyRestore = async value => {
    selectedDate = value.selectedDate; cardRange = value.cardRange; search = value.search || "";
    returnView = value.returnView || "matrix"; eventsRange = value.eventsRange || "future"; eventOrder = value.eventOrder || "shop";
    visibleNames = new Set((value.visible || [...availableNames]).filter(name => availableNames.has(name)));
    peopleRendered = false;
    window.MAID_VISIBLE_SHOPS = visibleNames;
    try { localStorage.setItem(storageKey, JSON.stringify([...visibleNames])); } catch {}
    nodes.search.value = search; $("shop-search").value = value.shopSearch || "";
    renderChecklist(); showView(value.mode || "matrix"); setSidebarOpen(Boolean(value.sidebarOpen));
    for (const button of document.querySelectorAll(".card-range-controls [data-range]")) {
      const active = button.dataset.range === cardRange;
      button.classList.toggle("active", active); button.setAttribute("aria-pressed", String(active));
    }
    for (const button of $("events-date-range").querySelectorAll("[data-range]")) {
      const active = button.dataset.range === eventsRange;
      button.classList.toggle("active", active); button.setAttribute("aria-pressed", String(active));
    }
    renderShops();
  };
  renderShops();
  $("export-feedback").addEventListener("click", HKCI.exportFeedback);
  window.addEventListener("hkcafeinfo:person", () => { returnView = document.body.dataset.view || "matrix"; search = ""; nodes.search.value = ""; savePage("matrix"); showView("matrix"); });
  window.addEventListener("hkcafeinfo:return-person", () => chooseView(returnView));
  for (const mode of ["events", "people"]) {
    const controls = document.getElementById(`${mode}-fold-controls`);
    const selector = mode === "events" ? ".event-shop" : ".people-shop-group";
    const sync = () => { const groups = [...document.querySelectorAll(selector)]; for (const button of controls.querySelectorAll("button")) { const active = groups.length > 0 && groups.every(group => group.open === (button.dataset.fold === "open")); button.classList.toggle("active", active); button.setAttribute("aria-pressed", String(active)); } };
    if (mode === "events") syncEventFolds = sync;
    controls.addEventListener("click", event => { const button = event.target.closest("[data-fold]"); if (!button) return; document.querySelectorAll(selector).forEach(group => { group.open = button.dataset.fold === "open"; }); sync(); });
    document.getElementById(`${mode}-list`).addEventListener("toggle", sync, true);
    window.addEventListener("hkcafeinfo:view-change", sync);
  }
  renderDates();
  renderCards();
  nodes.dates.hidden = Boolean(search);
  updateDateScrollButtons();
  showView(search ? "matrix" : (["cards", "matrix", "events", "people", "shops"].includes(savedPage.mode) ? savedPage.mode : "matrix"));
  if (Number.isFinite(savedPage.scrollY)) {
    let restored = false;
    const restore = () => requestAnimationFrame(() => {
      if (restored || document.querySelector('[aria-busy="true"]')) return;
      restored = true; window.scrollTo(0, savedPage.scrollY);
      window.removeEventListener("hkcafeinfo:loaded", restore);
    });
    window.addEventListener("hkcafeinfo:loaded", restore);
    window.addEventListener("load", restore, { once: true });
  }
})();

// Keep every visible control row docked from first render; reserve its full height.
(() => {
 const rows=[];let bottom=0,busy=false,queued=false;
 for(const selector of ['.view-controls','#card-view .card-range-controls','#date-selector-wrap','#matrix-view .matrix-controls-row','.events-controls-row']){
  const node=document.querySelector(selector);if(!node)continue;
  const slot=document.createElement('div');slot.className='hybrid-dock-slot';slot.hidden=true;slot.setAttribute('aria-hidden','true');node.before(slot);rows.push({node,slot,style:node.getAttribute('style')});
 }
 function release(item){const {node,slot,style}=item;node.classList.remove('hybrid-docked');if(style===null)node.removeAttribute('style');else node.setAttribute('style',style);slot.hidden=true;}
 function refresh(){if(busy)return bottom;busy=true;let top=Math.max(0,document.querySelector('.topbar').getBoundingClientRect().bottom);
  for(const item of rows){const {node,slot}=item;if(node.closest('[hidden]')||!node.getClientRects().length){release(item);continue;}
   if(!node.classList.contains('hybrid-docked')){const rect=node.getBoundingClientRect();slot.style.height=rect.height+'px';slot.hidden=false;node.classList.add('hybrid-docked');}
   const rect=slot.getBoundingClientRect();node.style.left=rect.left+'px';node.style.width=rect.width+'px';node.style.top=top+'px';node.style.setProperty('--dock-top',top+'px');node.style.setProperty('--dock-left',rect.left+'px');node.style.setProperty('--sticky-left',rect.left+'px');
   const height=node.getBoundingClientRect().height;slot.style.height=height+'px';top+=height;
  }
  const changed=Math.abs(bottom-top)>.5;bottom=top;document.documentElement.style.setProperty('--controls-sticky-bottom',bottom+'px');busy=false;if(changed)window.dispatchEvent(new Event('hkcafeinfo:sticky-change'));return bottom;
 }
 function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refresh()})}
 window.HKCISticky={bottom:()=>bottom,refresh};document.documentElement.classList.add('has-sticky-controls');
 for(const name of ['scroll','resize','hkcafeinfo:view-change','hkcafeinfo:loaded'])window.addEventListener(name,schedule,{passive:true});
 window.visualViewport?.addEventListener('scroll',schedule,{passive:true});
 window.visualViewport?.addEventListener('resize',schedule,{passive:true});
 window.addEventListener('touchmove',schedule,{passive:true});
 window.addEventListener('touchend',schedule,{passive:true});
 new ResizeObserver(schedule).observe(document.querySelector('.topbar'));rows.forEach(({node})=>new ResizeObserver(schedule).observe(node));document.fonts?.ready.then(schedule);refresh();
})();
