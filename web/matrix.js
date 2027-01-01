(() => {
  "use strict";
  const data = window.MAID_ROSTERS;
  const $ = (id) => document.getElementById(id);
  const matrix = $("roster-matrix");
  const viewport = $("matrix-viewport");
  function normalizedInstagramHandle(value) {
    let handle = String(value || "").trim().replace(/^@+/, "");
    if (!handle) return "";
    if (/^(?:https?:\/\/)?(?:www\.)?instagram\.com\//i.test(handle)) {
      try {
        const url = new URL(/^https?:\/\//i.test(handle) ? handle : `https://${handle}`);
        handle = url.pathname.split("/").filter(Boolean)[0] || "";
      } catch { return ""; }
    }
    return handle.replace(/^@+/, "").replace(/[/?#].*$/, "").trim().toLocaleLowerCase();
  }
  if (!data || !Array.isArray(data.shops)) {
    matrix.textContent = "讀唔到更表資料。請確認 data/roster-index.js 同 index.html 放喺原本嘅資料夾結構。";
    return;
  }
  const rosterDates = HKCIData.dates();
  let today = window.HKCIClock.today();
  // Keep calendar days with no published roster visible as empty columns. This
  // makes gaps such as 6/11 explicit instead of making the table look incomplete.
  function calendarDays() {
    if (!rosterDates.length) return [];
    const result = [];
    const cursor = new Date(`${rosterDates[0] < today ? rosterDates[0] : today}T12:00:00Z`);
    const end = new Date(`${rosterDates.at(-1) > today ? rosterDates.at(-1) : today}T12:00:00Z`);
    while (cursor <= end) {
      result.push(cursor.toISOString().slice(0, 10));
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    return result;
  }
  let dates = calendarDays();
  const isReload = new URLSearchParams(location.search).get("reset") !== "1" && performance.getEntriesByType("navigation")[0]?.type === "reload";
  const saved = (() => { if (!isReload) return {}; try { return JSON.parse(sessionStorage.getItem("hkcafeinfo-matrix-v1") || "{}"); } catch { return {}; } })();
  const state = { across: saved.across === "shops" ? "shops" : "dates", range: saved.range === "future" ? "future" : "all", search: saved.search || "", person: saved.person || null, focusTarget: null };
  let focusTodayOnNextRender = state.across === "dates";
  let focusDate = today;
  let firstRender = true;
  let stopProgressive = () => {};
  let pendingJump = null;
  let rangePosition = null;
  let scrollIntent = 0;
  // A background batch must not undo a scroll the user made while it yielded.
  for (const type of ["wheel", "touchmove", "pointerdown", "keydown"]) window.addEventListener(type, () => { scrollIntent++; }, { passive: true });
  window.addEventListener("pointermove", event => { if (event.buttons) scrollIntent++; }, { passive: true });
  let measuredColumnWidth = 0, sizingColumns = false;
  function sizeCompleteColumns() {
    if (sizingColumns || !viewport.clientWidth || document.body.classList.contains("person-search-mode")) return;
    sizingColumns = true;
    const label = parseFloat(getComputedStyle(matrix).getPropertyValue("--label-width")) || 164;
    const available = Math.max(1, viewport.clientWidth - label);
    const count = Math.max(1, Math.floor(available / 240));
    const width = available / count;
    const oldWidth = measuredColumnWidth || parseFloat(getComputedStyle(matrix).getPropertyValue("--column-width")) || width;
    if (Math.abs(width - measuredColumnWidth) > 0.05) {
      const column = Math.round(viewport.scrollLeft / oldWidth);
      matrix.style.setProperty("--column-width", width + "px");
      viewport.style.scrollPaddingLeft = label + "px";
      measuredColumnWidth = width;
      viewport.scrollLeft = column * width;
      requestAnimationFrame(() => { sticky.replaceChildren(); updateSticky(); });
    }
    sizingColumns = false;
  }
  new ResizeObserver(sizeCompleteColumns).observe(viewport);
  window.addEventListener("hkcafeinfo:view-change", () => requestAnimationFrame(sizeCompleteColumns));
  function persist() { try { sessionStorage.setItem("hkcafeinfo-matrix-v1", JSON.stringify({ ...state, scrollLeft: viewport.scrollLeft })); } catch { /* optional */ } }
  viewport.addEventListener("scroll", () => { persist(); updateSticky(); }, { passive: true });
  const sticky = makeSticky();
  function makeSticky() {
    const node = document.createElement("div"); node.className = "matrix-sticky-header"; node.hidden = true;
    node.setAttribute("role", "group"); node.setAttribute("aria-label", "固定更表表頭");
    document.body.append(node); return node;
  }
  function controlsBottom() { return window.HKCISticky?.refresh() ?? Math.max(0, document.querySelector(".topbar")?.getBoundingClientRect().bottom || 0); }
  // BEGIN mobile-row-advance: remove this block alone to roll back the trial.
  function installMobileRowAdvance() {
    let gesture = null;
    const enabled = () => matchMedia("(max-width: 700px) and (pointer: coarse)").matches
      && !$("matrix-view").hidden && !document.body.classList.contains("person-search-mode")
      && !state.person && !state.search;
    const contentTop = () => controlsBottom() + (matrix.querySelector(".matrix-header")?.getBoundingClientRect().height || 0);
    function contentBottom() {
      const visual = window.visualViewport;
      let bottom = visual ? visual.offsetTop + visual.height : window.innerHeight;
      const nav = document.querySelector(".hybrid-bottom-nav");
      if (nav && nav.getClientRects().length) bottom = Math.min(bottom, nav.getBoundingClientRect().top);
      return bottom;
    }
    viewport.addEventListener("touchstart", event => {
      gesture = null;
      if (!enabled() || event.touches.length !== 1 || event.target.closest("input,select,textarea,[contenteditable=true]")) return;
      const top = contentTop(), bottom = contentBottom();
      if (bottom <= top + 50) return;
      const rows = [...matrix.querySelectorAll(".matrix-row:not(.matrix-header)")];
      const current = rows.findIndex(row => row.getBoundingClientRect().bottom > top + 8);
      if (current < 0) return;
      const bounds = rows[current].getBoundingClientRect();
      // Only arm at the start of a gesture when one of the row boundaries is
      // already visible. Swiping inside a tall row keeps native scrolling.
      const next = current < rows.length - 1 && bounds.top <= top + 24 && bounds.bottom <= bottom + 2
        ? rows[current + 1] : null;
      const previous = current > 0 && bounds.top >= top - 2 && bounds.top <= top + 24
        ? rows[current - 1] : null;
      if (!next && !previous) return;
      const touch = event.touches[0];
      gesture = { x: touch.clientX, y: touch.clientY, next, previous, direction: 0, captured: false, advanced: false };
    }, { passive: true });
    viewport.addEventListener("touchmove", event => {
      if (!gesture) return;
      if (!enabled() || event.touches.length !== 1) { gesture = null; return; }
      const dx = Math.abs(event.touches[0].clientX - gesture.x);
      const dy = gesture.y - event.touches[0].clientY;
      if (!gesture.captured && (dx > 8 && dx >= Math.abs(dy) || dy > 4 && !gesture.next || dy < -4 && !gesture.previous)) { gesture = null; return; }
      const direction = gesture.captured ? gesture.direction : dy > 0 && dy > dx * 1.4 ? 1 : dy < 0 && -dy > dx * 1.4 ? -1 : 0;
      if (direction) {
        // Cancel native momentum for this one gesture; never intercept horizontal
        // date scrolling, pinch zoom, or an ordinary swipe through a tall row.
        if (!event.cancelable) { gesture = null; return; }
        event.preventDefault();
        gesture.captured = true;
        gesture.direction = direction;
        const targetRow = direction > 0 ? gesture.next : gesture.previous;
        if (!gesture.advanced && direction * dy >= 8 && targetRow?.isConnected) {
          const target = window.scrollY + (direction > 0
            ? targetRow.getBoundingClientRect().top - contentTop()
            : targetRow.getBoundingClientRect().bottom - contentBottom());
          if (direction > 0 ? target > window.scrollY + 2 : target < window.scrollY - 2) {
            gesture.advanced = true;
            window.scrollTo({ top: target, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
          }
        }
      }
    }, { passive: false });
    // Keep the gesture captured after advancing so the same finger movement
    // cannot trigger a second row or restart native momentum.
    viewport.addEventListener("touchend", () => { gesture = null; }, { passive: true });
    viewport.addEventListener("touchcancel", () => { gesture = null; }, { passive: true });
    window.addEventListener("hkcafeinfo:view-change", () => { gesture = null; });
  }
  installMobileRowAdvance();
  // END mobile-row-advance
  function updateSticky() {
    const header = matrix.querySelector(".matrix-header");
    if (!header || $("matrix-view").hidden) { sticky.hidden = true; return; }
    const bounds = viewport.getBoundingClientRect();
    const headerBounds = header.getBoundingClientRect();
    const height = headerBounds.height;
    const top = controlsBottom();
    sticky.style.top = `${top}px`;
    const visible = headerBounds.top <= top && bounds.bottom > top + height;
    sticky.hidden = !visible;
    const originalToday = header.querySelector(".matrix-today");
    if (originalToday) originalToday.tabIndex = visible ? -1 : 0;
    if (!visible) return;
    sticky.style.left = `${bounds.left}px`; sticky.style.width = `${bounds.width}px`; sticky.style.height = `${height}px`;
    let copy = sticky.firstElementChild;
    if (!copy || copy.dataset.originalWidth !== String(header.getBoundingClientRect().width)) {
      copy = header.cloneNode(true);
      copy.removeAttribute("role");
      // Only Today is interactive in the floating copy; keep the duplicated
      // headings and profile links out of keyboard and screen-reader navigation.
      for (const heading of [...copy.children].slice(1)) { heading.inert = true; heading.setAttribute("aria-hidden", "true"); }
      copy.firstElementChild.removeAttribute("role");
      const todayButton = copy.querySelector(".matrix-today");
      todayButton.id = "matrix-sticky-today"; todayButton.tabIndex = 0;
      copy.dataset.originalWidth = String(header.getBoundingClientRect().width);
      copy.style.gridTemplateColumns = getComputedStyle(header).gridTemplateColumns;
      copy.style.width = `${header.getBoundingClientRect().width}px`;
      sticky.replaceChildren(copy);
    }
    copy.style.transform = `translateX(${-viewport.scrollLeft}px)`;
    if (copy.firstElementChild) copy.firstElementChild.style.transform = `translateX(${viewport.scrollLeft}px)`;
  }
  window.addEventListener("scroll", updateSticky, { passive: true });
  window.addEventListener("hkcafeinfo:sticky-change", updateSticky);
  window.addEventListener("resize", () => { sticky.replaceChildren(); updateSticky(); });

  function make(tag, className, value) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value != null) node.textContent = value;
    return node;
  }
  function dateLabel(date) {
    const value = new Date(`${date}T12:00:00Z`);
    return {
      day: HKCI.matrixRowDay(date),
      weekday: new Intl.DateTimeFormat("zh-HK", { timeZone: "UTC", weekday: "short" }).format(value),
    };
  }
  function instagramUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname === "www.instagram.com" ? url.href : null;
    } catch { return null; }
  }
  function sourceLink(shop, override) {
    const url = instagramUrl(override || shop.source);
    if (!url) return null;
    const link = make("a", "matrix-source", "來源 ↗");
    link.href = url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    return link;
  }
  function includesPerson(shop, date) {
    const shifts = (shop.shifts || []).filter((item) => item.date === date);
    return shifts.length > 0 && (shop.shop.toLocaleLowerCase().includes(state.search) ||
      shifts.some(shift => Object.values(shift.groups || {}).some(names =>
        names.some(name => HKCI.matchesPerson(data, shop.shop, name, state.search)))));
  }
  function visible() {
    let shownDates = dates;
    if (state.range !== "all") shownDates = shownDates.filter((date) => date >= today);
    let shops = data.shops.filter((shop) => state.search || shop.shop === state.focusTarget?.shop || window.MAID_VISIBLE_SHOPS?.has(shop.shop));
    return { shownDates, shops };
  }
  function shopHours(shop) {
    const hours = make("div", "matrix-opening-hours");
    hours.append(make("span", "hours-heading", "營業時間"));
    for (const line of (shop.opening_hours || "常規營業時間待確認").split("\n")) hours.append(HKCI.appendTimeText(make("span", "hours-line"), line));
    return hours;
  }
  function rowHead(label, subtitle, profile, photo, shop) {
    const node = make("div", `matrix-rowhead${shop ? " matrix-shop-rowhead" : ""}`);
    node.setAttribute("role", "rowheader");
    const url = instagramUrl(profile);
    const title = make(url ? "a" : "strong", "rowhead-title", label);
    if (url) { title.href = url; title.target = "_blank"; title.rel = "noopener noreferrer"; }
    if (photo) { const img = make("img", "shop-profile-photo"); HKCILoading.image(img, photo); img.alt = ""; node.append(img); }
    node.append(title);
    if (url) { const ig = make("a", "shop-ig", HKCI.handle(url)); ig.href = url; ig.target = "_blank"; ig.rel = "noopener noreferrer"; node.append(ig); }
    node.append(shop ? HKCI.addressLink(shop, "rowhead-subtitle") : make("span", "rowhead-subtitle", subtitle));
    if (shop) node.append(shopHours(shop));
    return node;
  }
  function columnHead(label, subtitle, active, photo, profile, shop) {
    const node = make("div", `matrix-colhead${active ? " is-today" : ""}`);
    node.setAttribute("role", "columnheader");
    if (shop) node.dataset.shop = shop.shop;
    const identity = shop ? make("div", "matrix-shop-heading") : node;
    if (photo) { const img = make("img", "shop-profile-photo"); HKCILoading.image(img, photo); img.alt = ""; identity.append(img); }
    const copy = shop ? make("div", "matrix-shop-copy") : node;
    copy.append(make("strong", null, label));
    const url = HKCI.instagram(profile);
    if (url) { const ig = make("a", "shop-ig", HKCI.handle(url)); ig.href = url; ig.target = "_blank"; ig.rel = "noopener noreferrer"; copy.append(ig); }
    copy.append(shop ? HKCI.addressLink(shop, "rowhead-subtitle") : make("span", null, subtitle));
    if (shop) { identity.append(copy); node.append(identity); }
    if (shop) node.append(shopHours(shop));
    return node;
  }
  function dateColumnHead(date) {
    const info = dateLabel(date);
    const node = columnHead("", "", date === today);
    node.dataset.date = date;
    const [year, month, day] = date.split("-").map(Number);
    const bottom = make("span", "matrix-date-bottom", info.weekday);
    if (date === today) bottom.append(make("span", "matrix-date-today", "今日"));
    node.replaceChildren(make("span", "matrix-date-year", year + "年"),
      make("strong", "matrix-date-label", month + "月" + day + "日"), bottom);
    return node;
  }
  function cornerHead(axis) {
    const corner = make("div", "matrix-corner");
    corner.setAttribute("role", "columnheader");
    const label = make("span", "matrix-corner-label", axis === "dates" ? "CAFE / 日期" : "日期 / CAFE");
    const button = make("button", "matrix-today", "回到今日");
    button.type = "button"; button.id = "matrix-today";
    button.title = "回到今日，保留目前店舖位置";
    corner.append(label, button);
    return corner;
  }
  function cell(shop, date) {
    const node = make("div", "matrix-cell");
    node.setAttribute("role", "cell");
    node.dataset.shop = shop.shop;
    node.dataset.date = date;
    const shifts = HKCI.displayShifts(shop, date);
    const shift = shifts[0];
    const unresolved = (shop.unresolved || []).find((item) => item.date === date);
    if (shift?.booking_placeholder && shifts.length === 1) {
      node.classList.add("booking-cell");
      node.append(HKCI.bookingPlaceholder(shop, date, shift));
      return node;
    }
    if (shift) {
      const arts = [...new Map(shifts.flatMap(item => item.event_arts || (item.event_art ? [item.event_art] : []))
        .map(item => [item.image_path, item])).values()];
      const separateArt = HKCI.separateShiftArt(shifts);
      if (!separateArt) HKCI.eventArt(data, shop, arts.length ? {event_art: arts[0], event_arts: arts} : shift, node);
      let totalCount = 0;
      for (const current of shifts) {
      const block = make("div", "matrix-shift-block");
      if (separateArt) {
        // Keep the separator in its own session's paint layer, above the adjacent poster.
        block.style.position = "relative";
        if (current.is_event) HKCI.eventArt(data, shop, current, block);
      }
      const titles = HKCI.activityTitles(current, shop);
      const booking = titles.some(HKCI.isBookingTitle);
      if (booking) block.append(HKCI.bookingPlaceholder(shop, date, current));
      else for (const title of titles) block.append(make("strong", "matrix-event-name", title));
      let count = 0;
      for (const [, roleGroups] of HKCI.rosterGroups(current, shop.shop)) {
        for (const [role, names, rolesByName] of roleGroups) {
        const people = state.search ? names.filter((name) => HKCI.matchesPerson(data, shop.shop, name, state.search)) : names;
        if (!people.length) continue;
        count += people.length;
        const group = make("div", "matrix-role");
        if (role !== null) group.append(make("span", "matrix-role-label", HKCI.roleLabel(shop.shop, role)));
        const tags = make("div", "matrix-people");
        for (const name of people) {
          const sourceRole = rolesByName?.get(name) ?? role;
          const attendance = current.attendance_records?.find(record => record.name === name && (sourceRole === null ? (!record.role || record.role === current.characters?.[name]) : HKCI.canonicalRole(record.role) === sourceRole)) || {};
          const cancelled = attendance.story_status === "absent" || Boolean(attendance.cancelled);
          const storyLabel = "（已取消）";
          const tag = make("button", `matrix-person${current.review_names?.[name] ? " needs-review" : ""}${cancelled ? " cancelled-person" : ""}`, "");
          tag.type = "button";
          tag.append(make("span", cancelled ? "cancelled-name" : null, HKCI.displayName(name)));
          if (current.person_times?.[name]) tag.append(make("small", "person-time", HKCI.formatPersonTimes(current.person_times[name])));
          HKCI.addCharacter(tag, current.characters?.[name]);
          tag.addEventListener("click", () => window.dispatchEvent(new CustomEvent("hkcafeinfo:person", { detail: { shop: shop.shop, name } })));
          if (current.review_names?.[name]) tag.title = current.review_names[name];
          if (attendance.story_status === 'absent' || attendance.story_status === 'extra') {
            tags.append(HKCI.storyAttendanceTag(tag, attendance.story_status, attendance.story_source, false));
          } else if (cancelled) {
            const marker = make("span", "cancelled-attendance-label", storyLabel);
            const attendanceTag = make("span", "person-attendance"); attendanceTag.append(tag, marker); tags.append(attendanceTag);
          } else tags.append(tag);
        }
        group.append(tags);
        block.append(group);
        }
      }
      if (count || booking) {
        node.classList.add("matrix-cell-roster");
        totalCount += count;
        if (current.notes && !current.notes.includes("貼文列出日程，時段為當日營業時間，個別人員更期未逐一註明")) block.append(make("p", "matrix-note", current.notes));
        const foot = make("div", "matrix-cell-foot");
        if (current.hours || !booking) foot.append(HKCI.appendTimeText(make("span", "matrix-shift-hours"), (current.hours || "時間未註明").replace(/\s*\n\s*/g, " ／ ")));
        const sources = HKCI.rosterSourceLinks(current);
        if (sources) foot.append(sources);
        if (foot.childElementCount) block.append(foot);
      } else {
        if (!current.private_booking_notice) block.append(make("span", "matrix-empty-copy", "—"));
      }
      if (current.private_booking_notice && !current.booking_placeholder) {
        const notice = HKCI.privateBookingNoticeView(current.private_booking_notice);
        block.insertBefore(notice, current.hours ? block.querySelector(".matrix-cell-foot") : null);
      }
      node.append(block);
      }
      if (!totalCount && shifts.every(item => !item.private_booking_notice && !HKCI.isBookingTitle(item.event_name))) node.classList.add("matrix-cell-empty");
    } else if (unresolved && !state.search) {
      node.classList.add("matrix-cell-pending");
      node.append(make("strong", "matrix-status", "待核對名單"), make("p", "matrix-status-copy", unresolved.reason));
      const link = sourceLink(shop, unresolved.source);
      if (link) node.append(link);
    } else {
      node.classList.add("matrix-cell-empty");
      const closed = HKCI.closedForDisplay(shop, date, shift);
      const dated = HKCI.dateNotice(shop, date);
      if (closed) node.append(HKCI.closedNotice(shop));
      else if (dated) node.append(HKCI.dateNoticesView(shop, date));
      else node.append(make("span", "matrix-empty-symbol", "—"), make("span", "matrix-empty-copy", HKCI.missingRosterText(date)));
      if (shop.notice && !closed && !dated) {
        node.title = shop.notice;
        const link = sourceLink(shop);
        if (link) node.append(link);
      }
    }
    return node;
  }
  function capturePosition() {
    if (state.search || state.person) return null;
    const header = matrix.firstElementChild;
    const rows = [...matrix.children].slice(1);
    if (!header?.classList.contains("matrix-header") || !rows.length || !header.children[1]) return null;
    const width = header.children[1].getBoundingClientRect().width;
    const column = header.children[Math.min(header.children.length - 1, Math.floor((viewport.scrollLeft + 1) / width) + 1)];
    const top = controlsBottom() + header.getBoundingClientRect().height;
    let lo = 0, hi = rows.length;
    // scrollY rounds to CSS pixels; a subpixel sliver is not a visible row.
    while (lo < hi) { const mid = (lo + hi) >> 1; if (rows[mid].getBoundingClientRect().bottom <= top + 1) lo = mid + 1; else hi = mid; }
    const row = rows[Math.min(lo, rows.length - 1)];
    // The old table stays connected while a new orientation is built.
    const axis = column.dataset.date ? "dates" : "shops";
    return { axis, intent: scrollIntent, date: axis === "dates" ? column.dataset.date : row.dataset.date,
      shop: axis === "dates" ? row.dataset.shop : column.dataset.shop,
      columnOffset: column.getBoundingClientRect().left - viewport.getBoundingClientRect().left - viewport.clientLeft - header.firstElementChild.getBoundingClientRect().width,
      rowTop: row.getBoundingClientRect().top };
  }
  function restorePosition(position) {
    if (!position || position.axis !== state.across || position.intent !== scrollIntent) return;
    const header = matrix.firstElementChild;
    if (!header) return;
    const horizontal = state.across === "dates" ? "date" : "shop", vertical = state.across === "dates" ? "shop" : "date";
    const column = [...header.children].find(node => node.dataset[horizontal] === position[horizontal]);
    const row = [...matrix.children].find(node => node.dataset[vertical] === position[vertical]);
    if (column) viewport.scrollLeft += column.getBoundingClientRect().left - viewport.getBoundingClientRect().left - viewport.clientLeft - header.firstElementChild.getBoundingClientRect().width - position.columnOffset;
    if (row) {
      const top = position.rowTop ?? (controlsBottom() + header.getBoundingClientRect().height);
      window.scrollTo({ top: window.scrollY + row.getBoundingClientRect().top - top, behavior: "instant" });
    }
    updateSticky(); persist();
  }
  function constrainRangePosition(position) {
    if (position && state.range === "future" && position.date < today) {
      position.date = today;
      if (state.across === "dates") position.columnOffset = 0;
    }
  }
  function replaceTable(content, columns, position) {
    // Keep the connected table intact while async work yields. Clearing it
    // early resets mobile scroll/snap positions before the anchor is restored.
    // If the user moved meanwhile, carry their latest position into the swap.
    if (position && position.intent !== scrollIntent) {
      const latest = capturePosition();
      if (latest) { Object.assign(position, orientPosition(latest, state.across)); constrainRangePosition(position); }
    }
    HKCILoading.clear(matrix);
    matrix.style.setProperty("--columns", String(columns));
    matrix.append(content);
  }
  async function render(position) {
    // Event listeners also call render directly; only a captured table position
    // is an anchor, never the click/input event itself.
    position = position?.axis ? position : null;
    if (!position) rangePosition = null;
    stopProgressive();
    if ($("matrix-view").hidden) return;
    let current = () => false;
    if (position) matrix.style.minHeight = `${matrix.getBoundingClientRect().height}px`;
    else matrix.style.removeProperty("min-height");
    await HKCILoading.render(matrix, async active => {
    const valid = () => active() && !$("matrix-view").hidden;
    current = valid;
    for (const button of $("date-range").querySelectorAll("[data-range]")) {
      const active = button.dataset.range === state.range;
      button.classList.toggle("active", active);
      button.setAttribute("aria-pressed", String(active));
    }
    const previousScroll = firstRender ? (saved.scrollLeft || 0) : viewport.scrollLeft;
    firstRender = false;
    const personMode = Boolean(state.search || state.person);
    // A person's historical month may still need downloading. Do not expose
    // the previous full roster as though clicking the name returned to it.
    if (personMode) {
      HKCILoading.clear(matrix);
      const loading = make('p', 'person-loading', '正在載入人物資料…');
      loading.setAttribute('role', 'status');
      matrix.append(loading);
    }
    document.body.classList.toggle("person-search-mode", personMode && !$("matrix-view").hidden);
    $("matrix-view").classList.toggle("people-card-view", personMode);
    $("person-back").hidden = !personMode;
    fitControls(true);
    const { shownDates, shops: selectedShops } = visible();
    if (!personMode && shownDates.length > 45 && selectedShops.length) {
      await renderProgressive(shownDates, selectedShops, previousScroll, valid, position);
      return;
    }
    matrix.removeAttribute("data-viewport-ready");
    matrix.removeAttribute("data-archive-complete");
    const requestedDates = personMode ? await HKCIData.searchDates(state.search, state.person, state.range, today) : shownDates;
    if (!valid()) return;
    const loadedShops = await HKCIData.shops(requestedDates, valid);
    if (!valid()) return;
    const shops = selectedShops.map(shop => loadedShops.find(item => item.shop === shop.shop));
    if (state.search || state.person) {
      HKCILoading.clear(matrix);
      matrix.removeAttribute("role");
      const groups = new Map();
      // A selected person exists independently of the current date range.
      // Seed their profile from the catalog, even when no shifts match.
      if (state.person) {
        const shop = loadedShops.find(item => item.shop === state.person.shop);
        if (shop) {
          const name = state.person.name;
          groups.set(HKCI.identityKey(data, shop.shop, name), {
            shop, name, personId: data.person_accounts?.[shop.shop]?.[name]?.person_id || "",
            shifts: [], shops: new Set([shop.shop])
          });
        }
      }
      for (const shop of loadedShops) for (const shift of shop.shifts || []) {
        if (state.range !== "all" && shift.date < today) continue;
        for (const [role, names] of Object.entries(shift.groups || {})) for (const name of names) {
          if (state.person && HKCI.identityKey(data, shop.shop, name) !== HKCI.identityKey(data, state.person.shop, state.person.name)) continue;
          if (!state.person && !shop.shop.toLocaleLowerCase().includes(state.search) && !HKCI.matchesPerson(data, shop.shop, name, state.search)) continue;
          const key = HKCI.identityKey(data, shop.shop, name);
          if (!groups.has(key)) groups.set(key, { shop, name, personId: data.person_accounts?.[shop.shop]?.[name]?.person_id || "", shifts: [], shops: new Set() });
          if (groups.get(key).name === groups.get(key).name.toLocaleUpperCase() && name !== name.toLocaleUpperCase()) groups.get(key).name = name;
          groups.get(key).shops.add(shop.shop);
          const attendance = shift.attendance_records?.find((record) => record.name === name && HKCI.canonicalRole(record.role) === HKCI.canonicalRole(role));
          if (!groups.get(key).shifts.some((item) => item.shop.shop === shop.shop && item.shift === shift && item.role === role)) {
            // Keep the name on this roster even when the profile merges aliases.
            groups.get(key).shifts.push({ shop, shift, rosterName: name, role, attendanceType: attendance?.type || "當值",
              cancelled: attendance?.story_status === "absent" || Boolean(attendance?.cancelled), storyStatus: attendance?.story_status, cancellationSource: attendance?.story_source || attendance?.cancellation_source || "" });
          }
        }
      }
      const list = make("div", "person-card-list");
      if (!groups.size) matrix.append(make("p", "matrix-no-dates", "呢個範圍搵唔到當值記錄；可切換「全部更表」睇舊更表。"));
      else matrix.append(list);
      $("matrix-result-count").textContent = `${groups.size} 位女僕`;
      await HKCILoading.batches(list, HKCI.rankSearch([...groups.values()], state.search, p => HKCI.personSearchFields(data, p.shop.shop, p.name), (a,b) => a.name.localeCompare(b.name, "zh-HK") || a.shop.shop.localeCompare(b.shop.shop, "zh-HK")), async person => {
        const card = make("article", "person-card");
        const shopInfo = data.person_accounts?.[person.shop.shop]?.[person.name] || {};
        const sharedInfo = person.personId
          ? data.people_by_id?.[person.personId] || Object.values(data.people || {}).find(info => info.person_id === person.personId) || {}
          : {};
        const info = { ...sharedInfo, ...shopInfo,
          profile_image: shopInfo.profile_image || sharedInfo.profile_image || "" };
        const allNames = new Set([sharedInfo.display_name, ...(sharedInfo.names || []), person.name].filter(Boolean)), allHandles = new Map();
        const addInstagramAccount = (account) => {
          const handle = normalizedInstagramHandle(account?.handle);
          if (!handle) return;
          const existing = allHandles.get(handle);
          if (!existing || (existing.status !== "current" && account.status === "current")) {
            allHandles.set(handle, { ...account, handle });
          }
        };
        for (const account of sharedInfo.instagram_accounts || []) addInstagramAccount(account);
        if (person.personId) {
          for (const [name, candidate] of Object.entries(data.people || {})) if (candidate.person_id === person.personId) {
            allNames.add(name); for (const alias of candidate.names || []) if (alias) allNames.add(alias);
            for (const account of [...(candidate.work_instagram_accounts || []), ...(candidate.instagram_accounts || [])]) addInstagramAccount(account);
          }
          for (const entries of Object.values(data.person_accounts || {})) for (const [name, candidate] of Object.entries(entries || {})) if (candidate.person_id === person.personId) {
            allNames.add(name);
            for (const account of [...(candidate.work_instagram_accounts || []), ...(candidate.instagram_accounts || [])]) addInstagramAccount(account);
          }
        }
        const top = make("div", "person-card-top");
        const profile = make("div", "person-search-profile");
        if (info?.profile_image) {
          const photo = make("img", "person-photo"); HKCILoading.image(photo, info.profile_image); photo.alt = ""; profile.append(photo);
        } else profile.append(make("span", "person-photo-placeholder", "♡"));
        const identity = make("div", "person-identity");
        identity.append(make("strong", null, HKCI.personNames(allNames, [...allHandles.values()]).join(" ／ ")));
        const instagramAccounts = [...(info?.work_instagram_accounts || []), ...(info?.instagram_accounts || [])];
        const links = allHandles.size ? [...allHandles.values()] : instagramAccounts;
        const primaryAccount = HKCI.primaryInstagramAccount(info, links);
        const mainHandle = normalizedInstagramHandle(primaryAccount?.handle);
        links.sort((a, b) => Number(normalizedInstagramHandle(b.handle) === mainHandle) - Number(normalizedInstagramHandle(a.handle) === mainHandle));
        const igList = make("div", "people-ig-list");
        for (const account of links) {
          const url = HKCI.instagram(account.handle?.startsWith("http") ? account.handle : `https://www.instagram.com/${String(account.handle || "").replace(/^@/, "")}/`);
          if (!url) continue;
          const ig = make("a", "people-ig", `${HKCI.handle(url)}${account.status === "former" ? " · 曾用" : ""}`);
          ig.href = url; ig.target = "_blank"; ig.rel = "noopener noreferrer"; igList.append(ig);
        }
        if (igList.childElementCount) identity.append(igList);
        else identity.append(make('span', 'people-account-note', 'IG 尚未確認'));
        profile.append(identity); top.append(profile);
        const report = make("button", "person-report", "回報 IG／錯誤"); report.type = "button";
        report.addEventListener("click", () => HKCI.report(person.shop.shop, HKCI.displayName(person.name)));
        top.append(report); card.append(top);
        const table = make("table", "person-results");
        const head = make("thead"), headings = make("tr");
        for (const label of ["日期", "店舖", "Event", "類型", "來源"]) headings.append(make("th", null, label));
        head.append(headings); table.append(head);
        const body = make("tbody");
        await HKCILoading.each(person.shifts.sort((a,b) => a.shift.date.localeCompare(b.shift.date)), ({ shop, shift, rosterName, role, attendanceType, storyStatus, cancelled, cancellationSource }) => {
          const row = make("tr");
          const addJumpCell = (value, label) => {
            const cell = make("td", "person-roster-jump-cell");
            const button = make("button", "person-roster-jump", value);
            button.type = "button";
            button.setAttribute("aria-label", `在列表查看 ${shift.date} ${shop.shop} ${label}`);
            button.addEventListener("click", () => jumpToRosterCell(shop.shop, shift.date));
            cell.append(button);
            row.append(cell);
            return cell;
          };
          addJumpCell(shift.date, "日期");
          addJumpCell(shop.shop, "店舖");
          addJumpCell(shift.event_name || "—", "活動");
          const typeCell = addJumpCell(attendanceType, "類型");
          typeCell.classList.add('story-attendance-cell');
          const typeTag = typeCell.querySelector('button');
          typeTag.classList.add('story-type-tag');
          if (storyStatus === 'absent' || storyStatus === 'extra') {
            typeCell.replaceChildren(HKCI.storyAttendanceTag(typeTag, storyStatus, cancellationSource, false));
          } else if (cancelled) {
            const marker = make('span', 'cancelled-attendance-label', '（已取消）');
            typeCell.append(marker);
          }
          const source = make("td"); const links = HKCI.rosterSourceLinks(shift, "person-roster-sources", rosterName); if (links) source.append(links); else source.textContent = "—";
          row.append(source); body.append(row);
        }, valid);
        if (!person.shifts.length) {
          const row = make("tr"), cell = make("td", "person-no-shifts");
          cell.colSpan = 5;
          cell.append(make("p", null, state.range === "all" ? "暫未有當值記錄。" : "暫未有接下來的更表。"));
          if (state.range !== "all") {
            const all = make("button", "hybrid-button person-show-all", "查看所有更表");
            all.type = "button";
            all.addEventListener("click", () => $("date-range").querySelector('[data-range="all"]').click());
            cell.append(all);
          }
          row.append(cell); body.append(row);
        }
        table.append(body);
        const results = make("div", "person-results-wrap");
        results.append(table); card.append(results); window.Hybrid?.decoratePerson(card, person); list.append(card);
      }, valid, 8);
      updateSticky();
      return;
    }
    const columns = state.across === "dates" ? shownDates : shops;
    const rows = state.across === "dates" ? shops : shownDates;
    const content = document.createDocumentFragment();
    try {
      if (!columns.length || !rows.length) {
        replaceTable(content, columns.length, position);
        matrix.removeAttribute("role");
        matrix.append(make("div", "matrix-no-dates", "呢個日期範圍暫時冇資料，請選「全部更表」。"));
        $("matrix-result-count").textContent = "0 筆資料";
        return;
      }
      matrix.setAttribute("role", "table");
      const header = make("div", "matrix-row matrix-header");
      header.setAttribute("role", "row");
      header.append(cornerHead(state.across));
      content.append(header);
      await HKCILoading.each(columns, item => {
        if (state.across === "dates") {
          const info = dateLabel(item);
          const heading = dateColumnHead(item);
          heading.dataset.date = item;
          header.append(heading);
        }
        else header.append(columnHead(item.shop, item.address || "地址未提供", false, item.profile_image, item.profile, item));
      }, valid);
      for (const item of rows) {
        const line = make("div", "matrix-row");
        line.setAttribute("role", "row");
        content.append(line);
        if (state.across === "dates") {
          line.dataset.shop = item.shop;
          line.append(rowHead(item.shop, item.address || "地址未提供", item.profile, item.profile_image, item));
          await HKCILoading.each(shownDates, date => line.append(cell(item, date)), valid);
        } else {
          line.dataset.date = item;
          const info = dateLabel(item);
          line.append(rowHead(info.day, info.weekday, null));
          await HKCILoading.each(shops, shop => line.append(cell(shop, item)), valid);
        }
        if (!valid()) return;
        await HKCILoading.turn();
      }
      if (!valid()) return;
      replaceTable(content, columns.length, position);
    } finally {
      // Discard observers for an interrupted build; a committed fragment is empty.
      if (content.childNodes.length) HKCILoading.clear(content);
    }
    requestAnimationFrame(alignRosterFooters);
    $("matrix-result-count").textContent = `${shops.length} 間店 · ${shownDates.length} 日`;
    $("scroll-hint").textContent = state.across === "dates" ? "左右捲動查看更多日期" : "左右捲動查看更多店舖";
    viewport.scrollLeft = previousScroll;
    if (focusTodayOnNextRender && state.across === "dates") {
      focusTodayOnNextRender = false;
      const todayHeading = matrix.querySelector(`.matrix-colhead[data-date="${focusDate}"]`);
      focusDate = today;
      if (todayHeading) {
        const viewportLeft = viewport.getBoundingClientRect().left;
        const rowLabelWidth = matrix.querySelector(".matrix-rowhead")?.getBoundingClientRect().width || 0;
        viewport.scrollLeft += todayHeading.getBoundingClientRect().left - viewportLeft - viewport.clientLeft - rowLabelWidth;
      }
    }
    sticky.replaceChildren(); updateSticky();
    });
    if (current()) {
      matrix.style.removeProperty("min-height");
      if (position) { alignRosterFooters(); restorePosition(position); }
      if (rangePosition === position) rangePosition = null;
    }
  }
  async function renderProgressive(shownDates, shops, previousScroll, active, position) {
    const axis = state.across;
    const weekdayFormat = new Intl.DateTimeFormat("zh-HK", { timeZone: "UTC", weekday: "short" });
    const labelForDate = date => ({day: HKCI.matrixRowDay(date), weekday: weekdayFormat.format(new Date(date))});
    let stopped = false, scheduled = false, backgroundTimer;
    const valid = () => !stopped && active();
    const oldHeights = new Map();
    const oldAxis = matrix.querySelector('.matrix-colhead[data-date]') ? "dates" : "shops";
    if (oldAxis === axis) for (const row of matrix.querySelectorAll(".matrix-row:not(.matrix-header)")) {
      const item = row.querySelector(".matrix-cell");
      if (item) oldHeights.set(axis === "dates" ? item.dataset.shop : item.dataset.date, row.getBoundingClientRect().height);
    }
    const initialColumnWidth = matrix.querySelector(".matrix-colhead")?.getBoundingClientRect().width || 252;
    const focusIndex = shownDates.indexOf(position?.date || (focusTodayOnNextRender ? focusDate : pendingJump));
    const initialIndex = focusIndex >= 0 ? focusIndex : (axis === "dates" ? Math.floor(previousScroll / initialColumnWidth) : 0);
    const seed = shownDates.slice(Math.max(0, initialIndex - 2), initialIndex + Math.ceil(viewport.clientWidth / initialColumnWidth) + 4);
    // Start the foreground download while the inexpensive table shells are built.
    const firstData = HKCIData.shops(seed, valid).then(value => ({ value }), error => ({ error }));
    const content = document.createDocumentFragment();
    matrix.dataset.viewportReady = "false";
    matrix.dataset.archiveComplete = "false";
    matrix.setAttribute("role", "table");
    const columns = axis === "dates" ? shownDates : shops;
    const rows = axis === "dates" ? shops : shownDates;
    const header = make("div", "matrix-row matrix-header"); header.setAttribute("role", "row");
    header.append(cornerHead(axis));
    await HKCILoading.each(columns, item => {
      if (axis === "dates") {
        const node = dateColumnHead(item);
        node.dataset.date = item; header.append(node);
      } else header.append(columnHead(item.shop, item.address || "地址未提供", false, item.profile_image, item.profile, item));
    }, valid);
    content.append(header);
    const slots = new Map(), rowNodes = [];
    const key = (shop, date) => JSON.stringify([shop, date]);
    const placeholder = (shop, date) => {
      const node = make("div", "matrix-cell matrix-cell-empty");
      node.setAttribute("role", "cell"); node.setAttribute("aria-busy", "true");
      node.dataset.shop = shop.shop; node.dataset.date = date;
      node.append(make("span", "matrix-empty-copy cafe-wait", "載入中…"));
      slots.set(key(shop.shop, date), node);
      return node;
    };
    for (const item of rows) {
      if (!valid()) return;
      const row = make("div", "matrix-row"); row.setAttribute("role", "row");
      const height = oldHeights.get(axis === "dates" ? item.shop : item);
      if (height) row.style.minHeight = `${height}px`;
      if (axis === "dates") {
        row.dataset.shop = item.shop;
        row.append(rowHead(item.shop, item.address || "地址未提供", item.profile, item.profile_image, item));
        await HKCILoading.each(shownDates, date => row.append(placeholder(item, date)), valid);
      } else {
        row.dataset.date = item;
        const label = labelForDate(item); row.append(rowHead(label.day, label.weekday, null));
        for (const shop of shops) row.append(placeholder(shop, item));
      }
      content.append(row); rowNodes.push(row);
    }
    if (!valid()) { HKCILoading.clear(content); return; }
    replaceTable(content, columns.length, position);
    viewport.scrollLeft = previousScroll;
    if (axis === "dates" && focusIndex >= 0) {
      const heading = header.children[focusIndex + 1];
      const labelWidth = rowNodes[0]?.firstElementChild.getBoundingClientRect().width || 0;
      viewport.scrollLeft += heading.getBoundingClientRect().left - viewport.getBoundingClientRect().left - viewport.clientLeft - labelWidth;
    }
    if (axis === "dates") focusTodayOnNextRender = false;
    restorePosition(position);
    $("matrix-result-count").textContent = `${shops.length} 間店 · ${shownDates.length} 日`;
    $("scroll-hint").textContent = axis === "dates" ? "左右捲動查看更多日期" : "左右捲動查看更多店舖";
    sticky.replaceChildren(); updateSticky();
    const loaded = new Set(), pending = new Map();
    // Keep the requested cell through every month instead of accumulating
    // rounded offsets. A new gesture immediately takes precedence.
    const activeAnchor = () => position?.rowTop === null && position.intent === scrollIntent
      ? position : capturePosition();
    async function paint(days, payload) {
      const anchor = matrix.dataset.viewportReady === "true" ? activeAnchor() : null;
      const requested = new Set(days.filter(date => !loaded.has(date)));
      for (const shop of payload.filter(item => shops.some(selected => selected.shop === item.shop))) {
        await HKCILoading.each([...requested], date => {
          const id = key(shop.shop, date), current = slots.get(id);
          if (!current?.isConnected) return;
          const node = cell(shop, date); current.replaceWith(node); slots.set(id, node);
        }, valid);
      }
      if (valid()) for (const date of requested) loaded.add(date);
      if (valid()) restorePosition(anchor);
    }
    async function loadDays(days) {
      const required = days.filter(day => !loaded.has(day));
      const fresh = required.filter(day => !pending.has(day));
      if (fresh.length) {
        const task = HKCIData.shops(fresh, valid).then(payload => paint(fresh, payload)).finally(() => {
          for (const day of fresh) pending.delete(day);
        });
        for (const day of fresh) pending.set(day, task);
      }
      await Promise.all([...new Set(required.map(day => pending.get(day)).filter(Boolean))]);
    }
    function nearbyDates() {
      if (axis === "dates") {
        const width = header.children[1].getBoundingClientRect().width;
        const start = Math.max(0, Math.floor(viewport.scrollLeft / width) - 2);
        return shownDates.slice(start, Math.ceil((viewport.scrollLeft + viewport.clientWidth) / width) + 3);
      }
      const top = controlsBottom() - 400;
      // The unchanged rows remain in normal document flow; binary search avoids
      // measuring all five years on each vertical scroll.
      let lo = 0, hi = rowNodes.length;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (rowNodes[mid].getBoundingClientRect().bottom < top) lo = mid + 1; else hi = mid; }
      const result = [];
      for (let i = Math.max(0, lo - 1); i < rowNodes.length; i++) {
        if (result.length && rowNodes[i].getBoundingClientRect().top > innerHeight + 600) break;
        result.push(shownDates[i]);
      }
      return result;
    }
    const failed = error => {
      if (!valid() || error.name === "AbortError") return;
      const target = [...slots.values()].find(node => node.getAttribute("aria-busy") === "true" && node.getBoundingClientRect().top < innerHeight && node.getBoundingClientRect().bottom > 0);
      if (target) { target.replaceChildren(); target.removeAttribute("aria-busy"); HKCILoading.error(target, () => loadDays(nearbyDates()).catch(failed), error); }
    };
    const watch = () => {
      if (scheduled || !valid()) return;
      scheduled = true;
      requestAnimationFrame(() => { scheduled = false; if (valid()) loadDays(nearbyDates()).catch(failed); });
    };
    stopProgressive = () => {
      stopped = true; clearTimeout(backgroundTimer);
      viewport.removeEventListener("scroll", watch); window.removeEventListener("scroll", watch); window.removeEventListener("resize", watch);
    };
    const first = await firstData;
    if (!valid()) return;
    if (first.error) throw first.error;
    await paint(seed, first.value);
    restorePosition(position);
    await loadDays(nearbyDates());
    if (!valid()) return;
    matrix.dataset.viewportReady = "true";
    requestAnimationFrame(alignRosterFooters);
    viewport.addEventListener("scroll", watch, { passive: true });
    window.addEventListener("scroll", watch, { passive: true }); window.addEventListener("resize", watch);
    const months = [...new Set(shownDates.map(date => date.slice(0, 7)))];
    const pivot = shownDates[Math.max(0, initialIndex)]?.slice(0, 7) || months[0];
    const monthOrder = new Map(months.map((month, i) => [month, i]));
    months.sort((a, b) => Math.abs(monthOrder.get(a) - monthOrder.get(pivot)) - Math.abs(monthOrder.get(b) - monthOrder.get(pivot)));
    async function backfill() {
      for (const month of months) {
        if (!valid()) return;
        await loadDays(shownDates.filter(day => day.startsWith(month)));
        await HKCILoading.turn();
      }
      if (!valid()) return;
      const anchor = activeAnchor();
      for (const row of rowNodes) row.style.removeProperty("min-height");
      matrix.dataset.archiveComplete = "finishing";
      alignRosterFooters();
      matrix.dataset.archiveComplete = "true";
      restorePosition(anchor);
      updateSticky();
    }
    backgroundTimer = setTimeout(() => backfill().catch(failed), 50);
  }
  function alignRosterFooters() {
    if (matrix.getAttribute("aria-busy") === "true" || matrix.dataset.archiveComplete === "false") return;
    const rows = [...matrix.querySelectorAll(".matrix-row:not(.matrix-header)")]
      .map(row => ({ row, cells: [...row.querySelectorAll(".matrix-cell-roster")] })).filter(item => item.cells.length);
    // Each grid row sizes independently. Keep the identical height calculation,
    // but clear -> measure -> apply in batches instead of forcing a layout for
    // every one of thousands of rows.
    for (const { cells } of rows) for (const cell of cells) cell.style.removeProperty("min-height");
    const heights = rows.map(({ row }) => Math.ceil(row.getBoundingClientRect().height));
    rows.forEach(({ cells }, index) => {
      if (heights[index]) for (const cell of cells) cell.style.setProperty("min-height", `${heights[index]}px`);
    });
  }
  let observedMatrixSize = "";
  new ResizeObserver(([entry]) => {
    const size = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`;
    if (!entry.contentRect.width || size === observedMatrixSize) return;
    observedMatrixSize = size;
    requestAnimationFrame(alignRosterFooters);
  }).observe(matrix);
  async function jumpToRosterCell(shop, date) {
    state.person = null;
    state.search = "";
    state.range = "all";
    state.focusTarget = { shop, date };
    focusTodayOnNextRender = false;
    pendingJump = date;
    $("name-search").value = "";
    persist();
    window.dispatchEvent(new Event("hkcafeinfo:show-matrix"));
    await render();
    if (pendingJump === date) pendingJump = null;
    requestAnimationFrame(() => {
      const target = [...matrix.querySelectorAll(".matrix-cell")].find((item) => item.dataset.shop === shop && item.dataset.date === date);
      if (!target) return;
      const viewportBounds = viewport.getBoundingClientRect();
      const cellBounds = target.getBoundingClientRect();
      const rowLabelWidth = matrix.querySelector(".matrix-rowhead")?.getBoundingClientRect().width || 0;
      viewport.scrollTo({
        left: viewport.scrollLeft + cellBounds.left - viewportBounds.left - viewport.clientLeft - rowLabelWidth,
        behavior: "smooth",
      });
      const headerHeight = matrix.querySelector(".matrix-header")?.getBoundingClientRect().height || 0;
      const topbarHeight = controlsBottom();
      window.scrollTo({
        top: window.scrollY + cellBounds.top - topbarHeight - headerHeight - 12,
        behavior: "smooth",
      });
      target.classList.add("matrix-cell-focused");
      window.setTimeout(() => target.classList.remove("matrix-cell-focused"), 1800);
    });
  }
  function orientPosition(position, axis) {
    if (!position || position.axis === axis) return position;
    // Pixel offsets belong to the previous axes. Align the same logical
    // cell below the new header once its height is known.
    return { ...position, axis, columnOffset: 0, rowTop: null };
  }
  function setAcross(value) {
    if (value === state.across) return;
    const position = orientPosition(capturePosition(), value);
    state.across = value;
    focusTodayOnNextRender = !position && value === "dates";
    if (position?.date && position.date !== document.querySelector('[data-date-control="matrix"] input[type=date]')?.value) {
      window.dispatchEvent(new CustomEvent("hkcafeinfo:card-range-change", {detail:{date:position.date}}));
    }
    persist();
    for (const [id, active] of [["dates-across", value === "dates"], ["shops-across", value === "shops"]]) {
      $(id).classList.toggle("active", active);
      $(id).setAttribute("aria-pressed", String(active));
    }
    render(position);
  }
  async function selectDate(value) {
    state.person = null; state.search = ""; state.focusTarget = null;
    if (value < today) state.range = "all";
    focusTodayOnNextRender = false;
    pendingJump = value;
    persist();
    await render();
    if (pendingJump !== value) return;
    pendingJump = null;
    requestAnimationFrame(() => {
      if ($("matrix-view").hidden || state.person || pendingJump) return;
      const horizontal = state.across === "dates";
      const target = matrix.querySelector((horizontal ? ".matrix-colhead" : ".matrix-row") + `[data-date="${value}"]`);
      if (!target) return;
      if (horizontal) {
        const label = matrix.querySelector(".matrix-rowhead");
        viewport.scrollLeft += target.getBoundingClientRect().left - viewport.getBoundingClientRect().left - viewport.clientLeft - (label?.getBoundingClientRect().width || 0);
      } else {
        const height = matrix.querySelector(".matrix-header")?.getBoundingClientRect().height || 0;
        window.scrollTo({ top: scrollY + target.getBoundingClientRect().top - controlsBottom() - height, behavior: "instant" });
      }
    });
  }
  function dayChanged(date, followToday) {
    const position = $("matrix-view").hidden || state.person ? null : capturePosition();
    if (position && followToday && position.date === today) position.date = date;
    today = date;
    dates = calendarDays();
    focusDate = today;
    if (!followToday && !state.person) state.range = "all";
    if (position) constrainRangePosition(position);
    render(position);
  }
  window.HybridMatrix = { person: detail => window.dispatchEvent(new CustomEvent("hkcafeinfo:person", {detail})), jump: jumpToRosterCell, range: value => {state.range=value;persist();render();}, date: selectDate, dayChanged };
  window.HybridMatrix.historySnapshot = () => ({ state: { ...state }, anchor: $("matrix-view").hidden ? null : capturePosition(), left: viewport.scrollLeft });
  window.HybridMatrix.historyPosition = value => {
    if (value?.anchor) restorePosition({ ...value.anchor, intent: scrollIntent });
    else if (value) viewport.scrollLeft = value.left || 0;
  };
  window.HybridMatrix.historyRestore = async value => {
    if (!value) return;
    Object.assign(state, value.state); focusTodayOnNextRender = false; pendingJump = null;
    const position = value.anchor ? { ...value.anchor, intent: scrollIntent } : null;
    $("name-search").value = state.search;
    for (const [id, axis] of [["dates-across", "dates"], ["shops-across", "shops"]]) {
      $(id).classList.toggle("active", state.across === axis); $(id).setAttribute("aria-pressed", String(state.across === axis));
    }
    viewport.scrollLeft = value.left || 0;
    await render(position); persist();
  };
  $("name-search").value = state.search;
  $("date-range").addEventListener("click", (event) => {
    const button = event.target.closest("[data-range]");
    if (!button) return;
    const position = rangePosition?.intent === scrollIntent ? rangePosition : capturePosition();
    if (position) position.intent = scrollIntent;
    state.range = button.dataset.range === "all" ? "all" : "future";
    focusTodayOnNextRender = false;
    constrainRangePosition(position);
    rangePosition = position;
    persist(); render(position);
  });
  function goToToday() {
    window.dispatchEvent(new CustomEvent("hkcafeinfo:card-range-change", {detail:{date:today}}));
    const position = rangePosition?.intent === scrollIntent ? rangePosition : capturePosition();
    if (!position) return;
    position.intent = scrollIntent;
    position.date = today;
    if (state.across === "dates") position.columnOffset = 0;
    else position.rowTop = controlsBottom() + (matrix.querySelector(".matrix-header")?.getBoundingClientRect().height || 0);
    focusTodayOnNextRender = false;
    if (matrix.getAttribute("aria-busy") === "true") { rangePosition = position; render(position); }
    else restorePosition(position);
  }
  for (const root of [matrix, sticky]) root.addEventListener("click", event => {
    if (event.target.closest(".matrix-today")) goToToday();
  });
  $("name-search").addEventListener("input", (event) => {
    const wasSearching = Boolean(state.search || state.person);
    state.search = event.target.value.trim().toLocaleLowerCase(); state.person = null;
    if (state.search && !wasSearching) state.range = "all";
    persist(); render();
  });
  window.addEventListener("hkcafeinfo:person", (event) => { state.person = event.detail; state.search = ""; state.range = "future"; $("name-search").value = ""; persist(); render(); requestAnimationFrame(() => $("matrix-view").scrollIntoView({ block: "start", behavior: "smooth" })); });
  window.addEventListener("maid:visibility-change", render);
  window.addEventListener("hkcafeinfo:view-change", () => { if ($("matrix-view").hidden) stopProgressive(); updateSticky(); });
  window.addEventListener("hkcafeinfo:reset-view", event => {
    focusDate = dates.includes(event.detail?.date) ? event.detail.date : today;
    state.search = ""; state.person = null; state.focusTarget = null;
    if (focusDate < today) state.range = "all";
    focusTodayOnNextRender = false;
    $("name-search").value = "";
    persist();
    // The view switch follows this reset synchronously. Render after the
    // matrix becomes visible so its date columns can be aligned to today.
    if (event.detail?.mode === "matrix") requestAnimationFrame(() => selectDate(focusDate));
  });
  $("dates-across").addEventListener("click", () => setAcross("dates"));
  $("shops-across").addEventListener("click", () => setAcross("shops"));
  function move(direction) {
    const column = matrix.querySelector(".matrix-colhead");
    const max = Math.max(0, viewport.scrollWidth - viewport.clientWidth);
    const current = Math.min(max, Math.max(0, viewport.scrollLeft));
    const step = column?.getBoundingClientRect().width || 260;
    const target = Math.min(max, Math.max(0, (Math.round(current / step) + direction) * step));
    if (Math.abs(target - current) > 1) viewport.scrollTo({ left: target, behavior: "smooth" });
  }
  $("matrix-prev").addEventListener("click", () => move(-1));
  $("matrix-next").addEventListener("click", () => move(1));
  $("person-back").addEventListener("click", () => window.dispatchEvent(new Event("hkcafeinfo:return-person")));
  for (const [id, active] of [["dates-across", state.across === "dates"], ["shops-across", state.across === "shops"]]) { $(id).classList.toggle("active", active); $(id).setAttribute("aria-pressed", String(active)); }
  const controlRow = document.querySelector(".matrix-controls-row");
  let lastControlWidth = -1;
  function fitControls(force = false) {
    const width = controlRow.clientWidth;
    if (!width || (!force && width === lastControlWidth)) return;
    lastControlWidth = width;
    window.HKCIFitControls(controlRow);
    window.HKCISticky?.refresh();
  }
  new ResizeObserver(() => fitControls()).observe(controlRow);
  document.fonts?.ready.then(() => fitControls(true));
  window.addEventListener("hkcafeinfo:view-change", () => fitControls(true));
  render();
})();
