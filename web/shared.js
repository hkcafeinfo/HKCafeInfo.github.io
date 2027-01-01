(() => {
  "use strict";
  const key = "hkcafeinfo-person-feedback-v1";
  function matrixRowDay(isoDate) {
    return Number(isoDate.slice(8, 10)) + "/" + Number(isoDate.slice(5, 7));
  }
  function instagram(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && ["instagram.com", "www.instagram.com"].includes(url.hostname) ? url.href : null;
    } catch { return null; }
  }
  function handle(value) {
    const url = instagram(value);
    return url ? `@${new URL(url).pathname.split("/").filter(Boolean)[0]}` : "";
  }
  function cancellationSource(value) {
    const source = String(value || "").trim();
    if (/^data\/cancellation_images\/[A-Za-z0-9._-]+$/i.test(source)) return `/${source}`;
    try { const url = new URL(source); return ["http:", "https:"].includes(url.protocol) ? url.href : ""; }
    catch { return ""; }
  }
  function staffTerm(shop) { return shop === "Itotsuki Cafe" ? "店員" : "女僕"; }
  function roleLabel(shop, role) {
    const label = String(role || "").trim();
    return shop === "Itotsuki Cafe" ? label.replace(/女僕/g, "店員") : label;
  }
  function displayName(name) { return String(name || "").replace(/ ⟦@[^⟧]+⟧$/u, ""); }
  function primaryInstagramAccount(info, accounts = []) {
    const normalize = value => String(value || '').trim().replace(/^https?:\/\/(?:www\.)?instagram\.com\//i, '').replace(/^@+/, '').split(/[/?#]/)[0].toLowerCase();
    const available = accounts.filter(account => account.status !== 'former' && normalize(account.handle));
    const preferred = normalize(info?.primary_instagram);
    return available.find(account => preferred && normalize(account.handle) === preferred)
      || available.find(account => account.status === 'current') || available[0] || null;
  }
  function personNames(values, accounts = []) {
    const handles = new Set(accounts.map(account => handle(instagram(
      String(account.handle || "").startsWith("http") ? account.handle : `https://www.instagram.com/${String(account.handle || "").replace(/^@/, "")}/`
    )).replace(/^@/, "").toLocaleLowerCase()));
    const labels = new Map();
    for (const value of values) {
      const label = displayName(value).trim();
      if (label) labels.set(label.normalize("NFKC").toLocaleLowerCase(), label);
    }
    const names = [...labels.values()].filter(label => !/^@|^https?:\/\//i.test(label) && !(/[._0-9]/.test(label) && handles.has(label.toLocaleLowerCase())));
    return names.length ? names : [...labels.values()].slice(0, 1);
  }
  function formatPersonTimes(value) { return String(value || "").replace(/、\s*/g, "\n"); }
  const roleCategoryOrder = ["限定", "嘉賓", "高級", "正式", "見習", "其他", "廚房"];
  const roleCategoryByShop = {
    "Maid Academy": {
      "限定": [
        "限定學妹",
        "一日交流生"
      ],
      "高級": [
        "校長",
        "學生會總幹事",
        "學生會幹部",
        "學生會"
      ],
      "正式": [
        "女僕研習生",
        "女僕",
        "學妹",
        "學弟"
      ],
      "見習": [
        "女僕實習生"
      ]
    },
    "Maid Clinic": {
      "限定": [
        "限定護士",
        "限定醫生"
      ],
      "正式": [
        "當值護士",
        "當值醫生"
      ],
      "見習": [
        "新生護士"
      ]
    },
    "Elysium Cafe": {
      "限定": [
        "一日限定",
        "限定Dr.",
        "限定Nurse",
        "限定修女",
        "限定修士"
      ],
      "高級": [
        "資深修女",
        "資深修士"
      ],
      "正式": [
        "正式修女",
        "正式修士"
      ],
      "見習": [
        "實習修士",
        "實習修女"
      ],
      "廚房": [
        "廚娘"
      ]
    },
    "Aurelia Garden": {
      "限定": [
        "限定精靈"
      ],
      "正式": [
        "當值精靈",
        "女僕",
        "當值精靈兼花園守護"
      ],
      "廚房": [
        "花園守護"
      ]
    },
    "Maidoll Mirage": {
      "限定": [
        "限定人偶"
      ],
      "正式": [
        "女僕人偶"
      ],
      "見習": [
        "新生人偶"
      ]
    },
    "Maid Planet": {
      "限定": [
        "一日限定侵略者"
      ],
      "正式": [
        "當值人員"
      ],
      "廚房": [
        "廚星人"
      ]
    },
    "Dear Devil": {
      "限定": [
        "限定人偶"
      ],
      "正式": [
        "Butler",
        "女僕",
        "執事"
      ],
      "廚房": [
        "魔域管理員"
      ]
    },
    "Baberu Cafe": {
      "限定": [
        "限定女僕",
        "限定執事",
        "限定月下執事",
        "限定月下夜僕"
      ],
      "正式": [
        "當值女僕"
      ]
    },
    "Maid Eidolon": {
      "限定": [
        "限定幽靈"
      ],
      "正式": [
        "當值幽靈"
      ]
    },
    "The Misty": {
      "限定": [
        "一日限定女僕",
        "一日限定迷霧女僕",
        "限定女僕"
      ],
      "正式": [
        "正式女僕"
      ],
      "見習": [
        "實習女僕",
        "新人女僕"
      ]
    },
    "CosPlace Café": {
      "限定": [
        "限定女僕"
      ],
      "正式": [
        "出勤女僕",
        "活動出演陣容"
      ]
    },
    "Kaizoku House": {
      "限定": [
        "限定女僕",
        "限定活動嘉賓",
        "限定海盜"
      ],
      "高級": [
        "生誕主角"
      ],
      "正式": [
        "Pirate Maid"
      ]
    },
    "Queen’s Garden": {
      "限定": [
        "限定嘉賓",
        "限定居民"
      ],
      "正式": [
        "出沒居民",
        "女僕",
        "當值人員",
        "影子精靈",
        "試煉者"
      ]
    },
    "Comma Cafe": {
      "正式": [
        "女僕"
      ],
      "見習": [
        "見習女僕"
      ]
    },
    "Sugar Factory Cafe": {
      "限定": [
        "特邀魔女"
      ],
      "正式": [
        "參演魔女",
        "當值女僕"
      ]
    },
    "The Manor Cafe": {
      "限定": [
        "一日限定女僕",
        "一日限定表演者",
        "限定女僕"
      ],
      "正式": [
        "女僕"
      ],
      "見習": [
        "試工女僕"
      ]
    },
    "Maid Minori": {
      "限定": [
        "一日限定水色天使",
        "限定天使"
      ],
      "正式": [
        "水色天使"
      ],
      "見習": [
        "一期生測試"
      ],
      "廚房": [
        "廚娘",
        "廚師"
      ],
      "其他": [
        "👩🏻‍🍳"
      ]
    },
    "Mistia Luna": {
      "限定": [
        "限定月亮女神",
        "限定當值女僕"
      ],
      "正式": [
        "當值女僕"
      ],
      "廚房": [
        "當值廚娘"
      ]
    },
    "Kirakira Maido": {
      "限定": [
        "限定魔法使"
      ],
      "高級": [
        "魔法導師"
      ],
      "正式": [
        "魔法使"
      ]
    },
    "Itotsuki Cafe": {
      "限定": [
        "限定キャスト",
        "限定當值"
      ],
      "正式": [
        "出勤予定",
        "女僕"
      ],
      "廚房": [
        "Bartender"
      ]
    },
    "Maid Jinja": {
      "限定": [
        "限定小巫女"
      ],
      "正式": [
        "當值小巫女"
      ]
    }
  };
  function canonicalRole(role) {
    const label = String(role || "").trim();
    return /^guest$/i.test(label) ? "Guest" : label;
  }
  function orderedRoleGroups(groups, shop) {
    const buckets = new Map(roleCategoryOrder.map((label) => [label, []]));
    const explicit = new Map(Object.entries(roleCategoryByShop[shop] || {}).flatMap(([category, roles]) => roles.map((role) => [canonicalRole(role), category])));
    const merged = new Map();
    for (const [rawRole, names] of Object.entries(groups || {})) {
      const role = canonicalRole(rawRole);
      if (!merged.has(role)) merged.set(role, new Set());
      for (const name of names) merged.get(role).add(name);
    }
    for (const [role, names] of merged) {
      const kitchen = /^(廚房|廚房職|廚房人員|廚師|廚娘|當值廚娘|kitchen|chef|bartender)$/i.test(role);
      const category = explicit.get(role) || (kitchen || /^(廚星人|水吧大神)$/.test(role) ? "廚房" : /限定/.test(role) ? "限定" : /嘉賓|主角|^Guest$/.test(role) ? "嘉賓" : role === "店員" ? "正式" : "其他");
      buckets.get(category).push([role, [...names]]);
    }
    buckets.get("嘉賓").sort(([a],[b]) => Number(a === "追加嘉賓") - Number(b === "追加嘉賓"));
    const result = roleCategoryOrder.map((label) => [label, buckets.get(label)]).filter(([, entries]) => entries.length);
    if (![...merged.keys()].some(role => /嘉賓|^Guest$/.test(role))) return result;
    const leads = result.flatMap(([, entries]) => entries.filter(([role]) => /主角/.test(role)));
    if (!leads.length) return result;
    return [["主角", leads], ...result.map(([label, entries]) => [label, entries.filter(([role]) => !/主角/.test(role))]).filter(([, entries]) => entries.length)];
  }
  function personKey(shop, name) { return JSON.stringify([shop, name.trim().toLocaleLowerCase()]); }
  function accountHandle(info) {
    const accounts = [...(info?.work_instagram_accounts || []), ...(info?.instagram_accounts || [])];
    const account = accounts.find((item) => item.status === "current") || accounts[0];
    const value = String(account?.handle || "").trim();
    return (handle(value).replace(/^@/, "") || value.replace(/^@+/, "")).toLocaleLowerCase();
  }
  // Search ranks are lexicographic: exact field, token coverage, match kind,
  // then surplus characters. Attendance/popularity never influence relevance.
  function normalizeSearch(value) {
    return String(value || '').normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('en');
  }
  function searchRank(fields, query) {
    const q = normalizeSearch(query);
    if (!q) return [0, 0, 0, 0];
    const entries = [['name', 0], ['aliases', 1], ['handles', 2], ['related', 6]].flatMap(([key, kind]) =>
      (Array.isArray(fields[key]) ? fields[key] : [fields[key]]).filter(Boolean).map(value => ({
        value: normalizeSearch(value).replace(kind === 2 ? /^@+/u : /$^/u, ''), kind
      })));
    const tokens = [...new Set(q.split(' '))];
    let covered = 0, best = [9, Infinity];
    for (const token of tokens) {
      let matched = false;
      for (const entry of entries) {
        const term = entry.kind === 2 ? token.replace(/^@+/u, '') : token;
        if (!term || !entry.value.includes(term)) continue;
        matched = true;
        const kind = entry.kind === 6 ? 6 : entry.kind === 2 ? 5 : entry.value.startsWith(term) ? 3 : 4;
        const extra = entry.value.length - term.length;
        if (kind < best[0] || kind === best[0] && extra < best[1]) best = [kind, extra];
      }
      if (matched) covered++;
    }
    const exact = entries.filter(e => e.kind < 6 && e.value === (e.kind === 2 ? q.replace(/^@+/u, '') : q));
    if (exact.length) return [Math.min(...exact.map(e => e.kind)), 0, 0, 0];
    return covered ? [3, tokens.length - covered, ...best] : null;
  }
  function compareSearchRanks(a, b) {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  }
  function rankSearch(items, query, fields, tieBreak = () => 0) {
    if (!normalizeSearch(query)) return [...items];
    return items.map((item, index) => ({item, index, rank: searchRank(fields(item), query)}))
      .filter(row => row.rank).sort((a, b) => compareSearchRanks(a.rank, b.rank) || tieBreak(a.item, b.item) || a.index - b.index)
      .map(row => row.item);
  }
  function personSearchFields(data, shop, name) {
    const local = data.person_accounts?.[shop]?.[name] || {};
    const byName = data.people?.[name];
    const shared = data.people_by_id?.[local.person_id] ||
      (!local.person_id || byName?.person_id === local.person_id ? byName : null) || {};
    const accounts = [...(local.work_instagram_accounts || []), ...(local.instagram_accounts || []), ...(shared.instagram_accounts || [])];
    const cafe = data.shops?.find(item => item.shop === shop);
    return { name: shared.display_name || displayName(name), aliases: [displayName(name), ...(shared.names || [])],
      handles: accounts.map(a => a.handle), related: [shop, ...(cafe?.aliases || [])] };
  }
  function matchesPerson(data, shop, name, query) {
    return Boolean(searchRank(personSearchFields(data, shop, name), query));
  }
  let conflicts;
  function personIdentity(data, shop, name) {
    const account = data.person_accounts?.[shop]?.[name];
    const username = accountHandle(account);
    return account?.person_id ? `person:${account.person_id}`
      : (username ? `ig:${username}` : `name:${JSON.stringify([shop, name.trim().toLocaleLowerCase()])}`);
  }
  function identityKey(data, shop, name) {
    const key = personIdentity(data, shop, name);
    // An explicit UID remains one person even when two recorded shifts clash.
    // Keep both dated sources on their card; a schedule conflict is not a new identity.
    if (data.person_accounts?.[shop]?.[name]?.person_id) return key;
    if (data.identity_conflicts) {
      if (!conflicts) conflicts = new Set(data.identity_conflicts);
      return conflicts.has(key) ? `${key}|shop:${shop}` : key;
    }
    if (!conflicts) {
      const appearances = new Map(); conflicts = new Set();
      for (const cafe of data.shops || []) for (const shift of cafe.shifts || [])
        for (const names of Object.values(shift.groups || {})) for (const person of names) {
          const identity = personIdentity(data, cafe.shop, person);
          const dated = `${identity}|${shift.date}`;
          if (appearances.has(dated) && appearances.get(dated) !== cafe.shop) conflicts.add(identity);
          else appearances.set(dated, cafe.shop);
        }
    }
    return conflicts.has(key) ? `${key}|shop:${shop}` : key;
  }
  function missingRosterText(date) {
    const timezone = window.MAID_ROSTERS?.timezone || "Asia/Hong_Kong";
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit"
    }).format(new Date());
    return date > "2026-10-20" && date < today
      ? "老細沒有更新這一天的更表"
      : "未找到更表";
  }
  function dateNotice(shop, date) {
    return (shop.date_notices || []).find((item) => item.date === date);
  }
  function explicitlyOpen(shop, date) {
    const notice = dateNotice(shop, date);
    // A date-specific opening-hours notice is evidence of an opening exception.
    // Event titles alone (and empty event cards) are not.
    return Boolean(notice && /^(?:營業時間|活動時間)$/.test(notice.title || "") && (notice.detail || "").trim());
  }
  function closedForDisplay(shop, date, shift) {
    if (!closed(shop, date) || explicitlyOpen(shop, date)) return false;
    // A dated notice carries its own reason and citation, even on a weekly day off.
    if (dateNotice(shop, date) && dateNoticePlan(shop, date).hasRest) return false;
    // A named roster is a concrete exception. Empty event cards are not.
    return !Object.values(shift?.groups || {}).some((names) => names?.length);
  }
  function displayShifts(shop, date) {
    const shifts = (shop?.shifts || []).filter(item => item.date === date);
    // A theme-week title alone is not a roster. Never cover a real session,
    // pending roster, private booking or attendance with a day-off illustration.
    if (!shifts.length || shifts.some(s => s.is_event || s.private_booking_notice ||
        s.booking_placeholder || isBookingTitle(s.event_name) || s.attendance_records?.length ||
        Object.values(s.groups || {}).some(names => names?.length)) ||
        shop.unresolved?.some(item => item.date === date)) return shifts;
    const notice = dateNoticePlan(shop, date).closure;
    return notice && !notice.partial ? [] : shifts;
  }
  function noticeSource(source, title) {
    const href = instagram(source);
    if (!href) return null;
    const link = document.createElement("a");
    link.className = "closed-source";
    link.href = href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "來源 ↗";
    link.setAttribute("aria-label", (title || "公告") + "，查看來源");
    return link;
  }
  function dateNoticeView(item) {
    if (item.title === "訂場活動告示") return privateBookingNoticeView(item.detail);
    const node = document.createElement("div");
    node.className = "dated-roster-notice";
    for (const text of [item.title, item.detail].filter(Boolean)) {
      const line = document.createElement("div");
      line.textContent = text;
      node.append(line);
    }
    return node;
  }
  function isBookingTitle(title) {
    return /^(?:私人)?(?:訂場|包場|租場)(?:私人)?(?:活動)?[，。]?(?:不對外(?:開放|營業)。?)?$/.test((title || "").replace(/\s/g, ""));
  }
  function activityTitles(shift, shop) {
    const names = [...new Set([...(shift.activity_names || []), shift.event_name,
      ...(shift.attendance_records || []).map(row => row.event_name)].filter(Boolean))];
    const specific = names.filter(name => !isBookingTitle(name));
    if (specific.length) return specific;
    if (names.length || shop.date_notices?.some(n => n.date === shift.date && isBookingTitle(n.title))) return ["訂場活動"];
    return [];
  }
  function bookingPlaceholder(shop, date, shift) {
    const block = document.createElement("div");
    block.className = "booking-placeholder";
    const explicit = shift?.booking_placeholder ? shift.private_booking_notice : "";
    const closed = /不對外(?:開放|營業)/.test(shift?.event_name || "") ||
      shop.date_notices?.some(item => item.date === date && item.title !== "訂場活動告示" &&
        (/^不對外(?:開放|營業)。?$/.test(item.title) || (isBookingTitle(item.title) &&
          (/不對外(?:開放|營業)/.test(item.title) || /^不對外(?:開放|營業)。?$/.test(item.detail)))));
    for (const text of ["訂場活動", explicit || (closed ? "不對外開放" : "")].filter(Boolean)) {
      const line = document.createElement("span");
      line.textContent = text;
      block.append(line);
    }
    return block;
  }
  function privateBookingNoticeView(text) {
    const node = document.createElement("div");
    node.className = "private-booking-callout";
    node.setAttribute("role", "note");
    const parts = (text || "").match(/^([^：:]+[：:])\s*([\s\S]+)$/);
    if (parts) {
      const label = document.createElement("span");
      const body = document.createElement("span");
      label.textContent = parts[1];
      body.textContent = parts[2];
      node.append(label, body);
    } else node.textContent = text || "";
    return node;
  }
  // Group only equivalent facts within one shop/day. Keep all evidence in
  // the original records; choose one public citation per distinct message.
  const restTitles = {regular:"是日公休", rest:"是日休息", closed:"是日休業", paused:"暫停營業"};
  const restPriority = ["rest", "regular", "closed", "paused", "holiday"];
  function classifyClosure(item) {
    const title = (item.title || "").normalize("NFKC").replace(/\s/g, "").replace(/[。!]$/, "").replace(/(?:公告|通知|告示)$/, "");
    const match = title.match(/^(元旦|冬至|聖誕節?|新年|農曆新年|中秋節?|春節|復活節|端午節|除夕|清明節|重陽節|勞動節|國慶日|節日)?(?:是日|本日|今日|本店|全店)?(?:全日|臨時|特別|恆常|恒常|例行)?(休息日?|一次性休息日|休業日?|公休日?|店休日?|休店|休館|休市|定休|暫停開放|暫停營業|暫停服務|不營業|closed|dayoff)(?:一日|一天|全日)?$/i);
    if (!match) return null;
    const [, holiday, word] = match;
    const kind = holiday ? "holiday" : /^暫停/.test(word) ? "paused" :
      /^(?:公休|定休)/.test(word) ? "regular" : /休息|dayoff/i.test(word) ? "rest" : "closed";
    return {kind, holiday, qualified:/臨時|特別/.test(title)};
  }
  function noticeRank(item, rest) {
    const url = instagram(item.source);
    if (!url) return 0;
    const path = new URL(url).pathname;
    const post = /^\/(?:[\w.]+\/)?(?:p|reel)\/[\w-]+\/?$/.test(path);
    return (post ? 6 : path.startsWith("/stories/highlights/") ? 4 : 2) + (rest?.holiday ? 1 : 0);
  }
  function combineClosures(items) {
    // Classify before collapsing equivalent notices. An explicit occasion
    // survives even when another source has a generic all-day title.
    const tagged = items.map(item => ({item, rest:classifyClosure(item)}));
    const reasons = new Set(tagged.map(({rest}) => rest?.holiday).filter(Boolean));
    const groups = new Map();
    for (const {item, rest} of tagged) {
      const detail = (item.detail || "").trim();
      const key = JSON.stringify(!rest || detail || rest.qualified
        ? ["notice", item.title?.trim(), detail]
        : ["closed", reasons.size > 1 ? rest.holiday : ""]);
      const rank = noticeRank(item, rest);
      const group = groups.get(key);
      if (!group) {
        groups.set(key, {primary:item, rank, rest});
        continue;
      }
      // Prefer the original post over a highlight. At equal rank prefer
      // the more specific wording, e.g. 暫停開放 over 休業.
      const specific = rest && restPriority.indexOf(rest.kind) > restPriority.indexOf(group.rest.kind);
      if (rank > group.rank || (rank === group.rank && specific)) {
        group.primary = item;
        group.rank = rank;
        if (!group.rest?.holiday) group.rest = rest;
      }
      if (rest?.holiday) group.rest = rest;
    }
    return [...groups.values()].map(({primary, rest}) => {
      const notice = {...primary, source:instagram(primary.source)};
      if (!rest) return notice;
      const detailed = Boolean(notice.detail?.trim());
      const partial = detailed && /\d{1,2}[:：時點]|半日|上午|下午|晚上|時段|照常營業/.test(notice.detail);
      const title = detailed || rest.qualified ? notice.title :
        rest.holiday ? rest.holiday + "休息" : restTitles[rest.kind];
      return {...notice, closure:true, restKind:rest.kind, partial, title};
    });
  }
  function dateNoticePlan(shop, date) {
    const all = (shop.date_notices || []).filter(item => item.date === date);
    const meaningful = all.filter(item => !/^(?:營業時間|活動時間|治療時間)$/.test(item.title || ""));
    const rows = combineClosures(meaningful.length ? meaningful : all.slice(0, 1));
    const callouts = rows.filter(item => item.title === "訂場活動告示");
    const notices = rows.filter(item => item.title !== "訂場活動告示");
    const closure = rows.length === 1 && rows[0].closure ? rows[0] : null;
    const booking = notices.length > 0 && notices.every(item => isBookingTitle(item.title));
    const messages = booking ? notices.filter(item => item.detail && !/^不對外(?:開放|營業)。?$/.test(item.detail))
      .map(item => ({...item, title:""})) : notices;
    const links = new Map();
    for (const item of notices) {
      if (!item.source) continue;
      const key = new URL(item.source).pathname.replace(/\/$/, "");
      if (!links.has(key)) links.set(key, item);
    }
    const restKind = rows.reduce((best, row) =>
      restPriority.indexOf(row.restKind) > restPriority.indexOf(best) ? row.restKind : best, null);
    return {closure, restKind, hasRest:Boolean(restKind), booking, messages, callouts, sources:[...links.values()]};
  }
  function dateNoticesView(shop, date) {
    const {closure, restKind, booking, messages, callouts, sources} = dateNoticePlan(shop, date);
    if (closure) return closedNotice(shop, closure);
    const node = document.createElement("div");
    node.className = "date-notices-stack";
    if (restKind) node.append(restIllustration(restKind));
    if (booking) node.append(bookingPlaceholder(shop, date));
    for (const item of [...messages, ...callouts]) node.append(dateNoticeView(item));
    if (sources.length) {
      const footer = document.createElement("div");
      footer.className = "notice-sources";
      for (const item of sources) footer.append(noticeSource(item.source, item.title));
      node.append(footer);
    }
    return node;
  }
  function closed(shop, date) {
    const day = new Date(`${date}T12:00:00Z`).getUTCDay();
    return (shop.closed_weekdays || []).includes(day);
  }
  function restIllustration(kind = "regular") {
    const illustration = document.createElement("span");
    illustration.className = "closed-illustration";
    illustration.dataset.restKind = kind;
    illustration.setAttribute("aria-hidden", "true");
    return illustration;
  }
  function closedNotice(shop, closure = null) {
    const node = document.createElement("div");
    node.className = "closed-notice";
    const main = document.createElement("span");
    main.className = "closed-main";
    const title = document.createElement("strong");
    title.textContent = closure?.title || "是日公休";
    main.append(restIllustration(closure?.restKind), title);
    if (closure?.detail?.trim()) {
      const detail = document.createElement("small");
      detail.className = "rest-detail";
      detail.textContent = closure.detail;
      main.append(detail);
    }
    const weekdayNames = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
    const weekdays = [...new Set(shop.closed_weekdays || [])].sort((a, b) => a - b);
    if (!closure && weekdays.length) {
      const ranges = [];
      for (const day of weekdays) {
        const previous = ranges.at(-1);
        if (previous && day === previous[1] + 1) previous[1] = day;
        else ranges.push([day, day]);
      }
      const weekdayText = ranges.map(([start, end]) => start === end
        ? weekdayNames[start]
        : `${weekdayNames[start]}至${weekdayNames[end]}`).join("、");
      const detail = document.createElement("small");
      detail.className = "closed-weekdays";
      detail.textContent = `逢${weekdayText}休息`;
      main.append(detail);
    }
    node.append(main);
    const link = noticeSource(closure ? closure.source : shop.source, title.textContent);
    if (link) node.append(link);
    return node;
  }
  const eventArtTimers = new Map();
  let eventArtCleanupObserver = null;
  // A standalone poster cannot cover a normal or theme-week session on the same date.
  // Two standalone sessions keep the shared five-second rotation.
  function separateShiftArt(shifts) {
    return shifts.length > 1 && shifts.some(s => s.is_event) && shifts.some(s => !s.is_event);
  }
  function eventArt(data, shop, shift, node) {
    const event = shift?.event_name;
    const indexed = shift && Object.hasOwn(shift, "event_art");
    let image = indexed ? shift.event_art : (data.event_images || []).find((item) => item.shop === shop.shop && item.event_name === event);
    const images = indexed && Array.isArray(shift.event_arts) && shift.event_arts.length
      ? shift.event_arts : (image ? [image] : []);
    if (!image && images.length) image = images[0];
    if (images.length > 1 && images.every(item => /^data\/event_images\/[\w.-]+\.(?:jpg|jpeg|png|webp)$/i.test(item.image_path || ""))) {
      node.classList.add("has-event-art", "has-multiple-event-art");
      node.style.setProperty("--event-opacity", String(Math.min(0.24, Math.max(0.04, Number(images[0].opacity) || 0.12))));
      const backdrop = document.createElement("div");
      backdrop.className = "event-art-backdrops";
      backdrop.setAttribute("aria-hidden", "true");
      const photos = [];
      for (const [index, item] of images.entries()) {
        const photo = document.createElement("img");
        photo.className = `event-art-photo${index === 0 ? " is-active" : ""}`;
        HKCILoading.image(photo, item.image_path);
        photo.alt = "";
        backdrop.append(photo);
        photos.push(photo);
      }
      node.prepend(backdrop);
      let index = 0;
      const timer = setInterval(() => {
        index = (index + 1) % photos.length;
        photos.forEach((photo, position) => photo.classList.toggle("is-active", position === index));
      }, 5000);
      eventArtTimers.set(node, timer);
      if (!eventArtCleanupObserver) {
        eventArtCleanupObserver = new MutationObserver(() => {
          for (const [card, activeTimer] of eventArtTimers) {
            if (card.isConnected) continue;
            clearInterval(activeTimer);
            eventArtTimers.delete(card);
          }
        });
        eventArtCleanupObserver.observe(document.documentElement, { childList: true, subtree: true });
      }
      return;
    }
    if (!image || !/^data\/event_images\/[\w.-]+\.(?:jpg|jpeg|png|webp)$/i.test(image.image_path)) return;
    const dates = indexed ? [] : [...new Set((shop.shifts || []).filter((item) => item.event_name === event).map((item) => item.date))].sort();
    let streak = [];
    for (const date of dates) {
      const previous = streak.at(-1);
      if (previous && (Date.parse(`${date}T12:00:00Z`) - Date.parse(`${previous}T12:00:00Z`)) !== 86400000) {
        if (streak.length >= 3 && streak.includes(shift.date)) return;
        streak = [];
      }
      streak.push(date);
    }
    if (streak.length >= 3 && streak.includes(shift.date)) return;
    node.classList.add("has-event-art");
    HKCILoading.background(node, image.image_path);
    node.style.setProperty("--event-opacity", String(Math.min(0.24, Math.max(0.04, Number(image.opacity) || 0.12))));
  }
  function getFeedback() {
    try { return JSON.parse(localStorage.getItem(key) || "[]"); } catch { return []; }
  }
  function report(shop, name) {
    const answer = prompt(`回報 ${name}（${shop}）嘅 Instagram 連結，或者描述資料錯誤：`);
    if (!answer?.trim()) return;
    const item = { shop, person: name, report: answer.trim(), submitted_at: new Date().toISOString(), status: "待審" };
    try { localStorage.setItem(key, JSON.stringify([...getFeedback(), item])); alert("已存喺呢個瀏覽器。請用「匯出回報 CSV」交畀管理員；公開版會再接收件服務。"); }
    catch { alert("呢個瀏覽器無法儲存回報。"); }
  }
  function exportFeedback() {
    const rows = getFeedback();
    if (!rows.length) { alert("暫時冇回報資料。"); return; }
    const fields = ["shop", "person", "report", "submitted_at", "status"];
    const csv = "\ufeff" + [fields.join(","), ...rows.map((row) => fields.map((field) => `"${String(row[field] || "").replaceAll('"', '""')}"`).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "人物資料待審回報.csv"; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function appendTimeText(node, value) {
    const text = String(value || "");
    const pattern = /(?:(?:[A-Za-zＡ-Ｚａ-ｚ0-9一二三四五六七八九十]+場|午場|晚場|早場)\s*)?(?:(?:翌日|次日))?\d{1,2}:\d{2}\s*[–－—-]\s*(?:(?:翌日|次日))?\d{1,2}:\d{2}/g;
    let start = 0;
    for (const match of text.matchAll(pattern)) {
      node.append(document.createTextNode(text.slice(start, match.index)));
      const time = document.createElement("span"); time.className = "hybrid-time-range"; time.textContent = match[0]; node.append(time);
      start = match.index + match[0].length;
    }
    node.append(document.createTextNode(text.slice(start)));
    return node;
  }
  function addressLink(shop, className = "") {
    const node = document.createElement(shop.address ? "a" : "span");
    node.className = className;
    node.textContent = shop.address || "地址待確認";
    if (shop.address) {
      node.classList.add("hybrid-address-link");
      const label = document.createElement("span"); label.className = "hybrid-address-label"; label.textContent = shop.address;
      node.replaceChildren(label);
      node.insertAdjacentHTML("afterbegin", '<svg class="hybrid-map-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>');
      node.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("香港 " + shop.address);
      node.target = "_blank"; node.rel = "noopener noreferrer";
    }
    return node;
  }
  function shopIntro(shop) {
    const card = document.createElement("article"); card.className = "shop-intro";
    const shopHeading = document.createElement("div"); shopHeading.className = "shop-intro-heading";
    if (shop.profile_image) { const img = document.createElement("img"); HKCILoading.image(img, shop.profile_image); img.alt = ""; img.className = "shop-profile-photo"; shopHeading.append(img); }
    const shopCopy = document.createElement("div"); shopCopy.className = "shop-intro-copy";
    const title = document.createElement("h3"); title.textContent = shop.shop; shopCopy.append(title); shopHeading.append(shopCopy); card.append(shopHeading);
    const profileUrl = instagram(shop.profile);
    if (profileUrl) {
      const account = document.createElement("a"); account.className = "shop-intro-ig"; account.href = profileUrl;
      account.textContent = handle(profileUrl); account.target = "_blank"; account.rel = "noopener noreferrer"; shopCopy.append(account);
      account.insertAdjacentHTML('afterbegin', '<svg class="shop-intro-ig-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>');
    }
    const address = document.createElement("p"); address.className = "shop-intro-address"; address.append(addressLink(shop)); shopCopy.append(address);
    const heading = document.createElement("h4"); heading.textContent = "營業時間"; card.append(heading);
    const hours = document.createElement("dl"); hours.className = "opening-hours";
    const openingHourRows = String(shop.opening_hours || "")
      .replace(/\\+n/g, "\n")
      .replace(/(\d{1,2}:\d{2})\s*(?=星期|週|周)/g, "$1\n")
      .split(/[\n;；]+/)
      .map((part) => part.trim())
      .filter(Boolean);
    for (const line of openingHourRows) {
      // Split each day/rule at the first time or closed marker. Older data can
      // omit the space before the time (for example「星期六20:00後…」).
      const match = line.match(/^(.+?)(?=\s*(?:休息|\d{1,2}:\d{2}))\s*(休息|\d{1,2}:\d{2}.*)$/);
      const term = document.createElement("dt"), value = document.createElement("dd");
      term.textContent = match ? match[1].trim() : "營業時間"; appendTimeText(value, match ? match[2].trim() : line);
      const row = document.createElement("div"); row.className = "shop-hours-row";
      row.append(term, value); hours.append(row);
    }
    if (hours.childElementCount) card.append(hours);
    else { const pending = document.createElement("p"); pending.className = "hours-pending"; pending.textContent = "常規營業時間待確認，請查看店舖公告。"; card.append(pending); }
    if (shop.notice) { const note = document.createElement("p"); note.className = "shop-intro-note"; note.textContent = shop.notice; card.append(note); }
    const sourceUrl = instagram(shop.opening_hours_source);
    if (sourceUrl) {
      const footer = document.createElement("div"); footer.className = "shop-intro-source";
      const source = document.createElement("a"); source.href = sourceUrl; source.textContent = "來源 ↗";
      source.target = "_blank"; source.rel = "noopener noreferrer"; footer.append(source); card.append(footer);
    }
    return card;
  }
  function rosterSourceEntries(shift, onlyName = "") {
    const now = Date.now();
    const localEvidencePath = value => {
      const path = String(value || "").replace(/^\/+/, "");
      return /^data\/(?:story_evidence|cancellation_images)\/[A-Za-z0-9_-][A-Za-z0-9._-]*$/i.test(path) ? path : "";
    };
    const sourceTarget = value => instagram(value) || (localEvidencePath(value) ? `/${localEvidencePath(value)}` : "");
    const sourceKey = value => {
      const url = instagram(value);
      if (!url) {
        const path = localEvidencePath(value);
        return path ? `asset:${path}` : "";
      }
      const parsed = new URL(url);
      return `${parsed.hostname.replace(/^www\./, "")}${parsed.pathname.replace(/\/$/, "")}`;
    };
    // Resolve each person before grouping. A weekly post may cover just some
    // of the names on one Story, or replace several expired Stories at once.
    const substitute = row => {
      if (!row?.source_expires_at ||
          !/^https:\/\/(?:www\.)?instagram\.com\/stories\/(?!highlights\/)[\w.]+\/\d+\/?(?:\?.*)?$/.test(row.source)) return "";
      if (row.story_source_backup && sourceKey(row.source) === sourceKey(row.story_source)) return "";
      if (/^https:\/\/(?:www\.)?instagram\.com\/(?:(?:[\w.]+\/)?(?:p|reel)\/[\w-]+|stories\/highlights\/\d+)\/?$/.test(row.source_fallback))
        return row.source_fallback;
      return /^data\/story_evidence\/[a-f0-9]{64}\.(?:jpg|jpeg|png|webp)$/.test(row.source_backup)
        ? `/${row.source_backup}` : "";
    };
    const resolve = row => {
      const source = now >= Date.parse(row?.source_expires_at) && substitute(row);
      if (!source) return row;
      // When the same public addition is also the approved citation for a
      // personal Story, keep one change link with its own expiry and marker.
      if (source === `/${row.story_source_backup}` && row.story_source && row.story_source_expires_at
          && (row.story_status === "extra" || row.story_status === "absent" || row.retain_story_evidence)) {
        return {...row, source:row.story_source, source_expires_at:"", source_fallback:""};
      }
      return {...row, source, source_expires_at:"", source_fallback:"", source_backup:""};
    };
    const original = shift?.attendance_records || [];
    const allRecords = original.map(resolve);
    const records = onlyName ? allRecords.filter(record => record.name === onlyName) : allRecords;
    const facts = record => [record.name, record.role, record.type, record.hours, record.event_name, record.notes]
      .map(value => value || "").join("\u0000");
    const groupBySource = sourceRecords => {
      const grouped = new Map();
      for (const record of sourceRecords) {
        const key = sourceKey(record.source);
        if (key) {
          if (!grouped.has(key)) grouped.set(key, { url: sourceTarget(record.source), facts: new Set(), records: [] });
          grouped.get(key).facts.add(facts(record));
          grouped.get(key).records.push(record);
        }
      }
      return grouped;
    };
    const allBySource = groupBySource(allRecords);
    const bySource = onlyName ? groupBySource(records) : allBySource;
    const primaryIndex = original.findIndex(row => row.source && row.source === shift?.source);
    const primary = sourceTarget(primaryIndex < 0 ? resolve(shift)?.source : allRecords[primaryIndex].source)
      || bySource.values().next().value?.url || "";
    const primaryKey = sourceKey(primary);
    // Decide which post is the main roster from the complete shift. A person-card
    // row is scoped to one name, but that must not make their personal post look
    // like the main roster simply because it is the only source left in scope.
    const sourceCoverage = [...allBySource].map(([key, item]) => [key, new Set(item.records.map(record => record.name).filter(Boolean)).size]);
    const maxCoverage = Math.max(0, ...sourceCoverage.map(([, count]) => count));
    const mainRosterKey = sourceCoverage.find(([key, count]) => key === primaryKey && count === maxCoverage)?.[0]
      || sourceCoverage.find(([, count]) => count === maxCoverage && count > 0)?.[0]
      || primaryKey;
    const primaryFacts = allBySource.get(primaryKey)?.facts || new Set();
    const selected = new Map();
    const add = (url, record, status = "") => {
      const key = sourceKey(url);
      if (!key) return;
      const target = sourceTarget(url);
      if (!selected.has(key)) selected.set(key, { url: target, records: [], statuses: new Set() });
      const entry = selected.get(key);
      if (record && !entry.records.includes(record)) entry.records.push(record);
      if (status) entry.statuses.add(status);
    };
    if (primary && (!onlyName || bySource.has(primaryKey))) {
      const primaryRecords = bySource.get(primaryKey)?.records || records.filter(record => !record.source);
      primaryRecords.forEach(record => add(primary, record));
      if (!primaryRecords.length) add(primary, null);
    }
    for (const [key, item] of bySource) {
      if (key !== primaryKey && [...item.facts].some(fact => !primaryFacts.has(fact))) item.records.forEach(record => add(item.url, record));
    }
    // Story additions, absences, and explicit cancellations are distinct changes,
    // so retain their source even when the base roster source is already listed.
    for (const record of records) {
      const status = record.story_status === "extra" ? "加更" : record.story_status === "absent" ? "缺席" : record.cancelled ? "取消" : "";
      if (!status && record.retain_story_evidence) add(record.story_source, record, "當值");
      if (status) add(record.story_source || record.cancellation_source, record, status);
    }
    const shortNames = names => {
      const unique = [...new Set(names.filter(Boolean).map(displayName))];
      if (!unique.length) return "";
      if (onlyName) return unique[0];
      if (unique.length > 2) return `${unique.length}人`;
      return unique.join("、");
    };
    return [...selected.values()].flatMap(entry => {
      const entryKey = sourceKey(entry.url);
      const categorySet = new Set(entry.records.map(record => {
        const storyKey = sourceKey(record.story_source);
        const cancellationKey = sourceKey(record.cancellation_source);
        if (storyKey === entryKey && record.story_status === "extra") return "加更";
        if (storyKey === entryKey && record.story_status === "absent") return "缺席";
        if (cancellationKey === entryKey && record.cancelled) return "取消";
        const type = String(record.type || "");
        const role = String(record.role || "");
        if (type.includes("限定") || role.includes("限定")) return "限定";
        if (type.includes("活動")) return "活動";
        return "當值";
      }));
      for (const status of entry.statuses) categorySet.add(status);
      const nameText = shortNames(entry.records.map(record => record.name));
      const namesFor = predicate => [...new Set(entry.records.filter(predicate).map(record => displayName(record.name)).filter(Boolean))].join("、");
      const sourceNames = [...new Set(entry.records.filter(record => sourceKey(record.source) === entryKey || (record.retain_story_evidence && sourceKey(record.story_source) === entryKey)).map(record => displayName(record.name)).filter(Boolean))];
      const extraNames = namesFor(record => record.story_status === "extra" && sourceKey(record.story_source) === entryKey);
      const absentNames = namesFor(record => record.story_status === "absent" && sourceKey(record.story_source) === entryKey);
      const markers = [];
      if (extraNames) markers.push(`➕${extraNames}`);
      if (absentNames) markers.push(`➖${absentNames}`);
      const kind = extraNames && absentNames ? "mixed" : extraNames ? "extra" : absentNames ? "absent" : "normal";
      const dutyLabel = entryKey === mainRosterKey ? "當值" : sourceNames.length ? `${sourceNames.join("&")}當值` : "更表";
      const proof = entry.records.find(record => sourceKey(record.story_source) === entryKey
        && record.story_source_backup && record.story_source_expires_at);
      const originalRow = entry.records.find(r=>r.source_expires_at && sourceKey(r.source)===entryKey)
        || (shift?.source_expires_at && sourceKey(shift.source)===entryKey ? shift : null);
      const backupUrl = proof && /^data\/story_evidence\/[A-Za-z0-9._-]+\.(?:jpg|jpeg|png|webp|mp4|mov)$/i.test(proof.story_source_backup)
        ? `/${proof.story_source_backup}` : substitute(originalRow);
      const expiresAt = proof?.story_source_expires_at || originalRow?.source_expires_at || "";
      const expired = expiresAt && now >= Date.parse(expiresAt);
      const storyArchive = entry.url.startsWith("/data/story_evidence/") ||
        Boolean(expired && proof && entry.records.some(r => r.source_backup === proof.story_source_backup));
      const archiveHas = type => storyArchive && (entry.records.length
        ? entry.records.some(record => record.source_backup_kind === type)
        : shift?.source_backup_kind === type);
      const dateConflict = archiveHas("date_conflict");
      const archiveLabel = dateConflict ? "來源日期不符" : archiveHas("excerpt") ? "Story 摘錄" : storyArchive ? "Story 來源" : "";
      const archiveNames = !onlyName && (dateConflict || entryKey !== mainRosterKey) ? nameText : "";
      const marker = markers.join("　");
      const label = storyArchive ? `${[marker || archiveNames, archiveLabel].filter(Boolean).join(" ")} ↗` : `${marker || dutyLabel} ↗`;
      const description = `${archiveLabel ? archiveLabel + "，" : ""}${[...categorySet].join("、") || "更表來源"}${sourceNames.length ? `：${sourceNames.join("、")}` : nameText ? `：${nameText}` : ""}`;
      const unavailable = Boolean(expired && !backupUrl);
      const unavailableLabel = expiresAt === "1970-01-01T00:00:00Z" ? "來源待核" : "來源已過期";
      const button = { url: entry.url, href: expired ? backupUrl : entry.url, unavailable,
        ...(sourceNames.length > 1 && !unavailable && label === sourceNames.join("&") + "當值 ↗"
          ? {dutyNames:sourceNames} : {}),
        ...(storyArchive ? {storyArchive} : {}),
        ...(dateConflict ? {dateConflict} : {}),
        backupUrl, expiresAt, label:unavailable ? unavailableLabel : label, description, kind };
      // A post excerpt is a companion to its exact, visible IG link. Never
      // promote it into a citation or share it with a different person's card.
      if (button.href !== entry.url || !/^https:\/\/www\.instagram\.com\/(?:p|reel)\/[\w-]+\/$/.test(entry.url))
        return [button];
      const cited = entry.records.filter(r => r.source === entry.url && r.post_excerpt_url === entry.url
        && /^data\/story_evidence\/[a-f0-9]{64}\.png$/.test(r.post_excerpt));
      if (!cited.length || cited.some(r => r.post_excerpt !== cited[0].post_excerpt)) return [button];
      const href = `/${cited[0].post_excerpt}`;
      const names = shortNames(cited.map(r => r.name));
      return [button, {url:href, href, postExcerptOf:entry.url, unavailable:false, backupUrl:"", expiresAt:"",
        label:"帖文摘錄 ↗", description:names ? `帖文摘錄：${names}` : "帖文摘錄", kind:"normal"}];
    });
  }
  function rosterSources(shift) {
    return rosterSourceEntries(shift).map(entry => entry.href).filter(Boolean);
  }
  const rebuildSources = new WeakMap();
  let expiryTimer;
  let nextExpiry = Infinity;
  function scheduleExpiry(deadline) {
    if (!Number.isFinite(deadline) || deadline >= nextExpiry) return;
    clearTimeout(expiryTimer);
    nextExpiry = deadline;
    expiryTimer = setTimeout(refreshStoryLinks, Math.min(2147483647, Math.max(0, deadline - Date.now())));
  }
  function refreshStoryLinks() {
    clearTimeout(expiryTimer);
    nextExpiry = Infinity;
    const now = Date.now();
    for (const link of document.querySelectorAll("a[data-story-expires-at]")) {
      const deadline = Date.parse(link.dataset.storyExpiresAt);
      const rebuild = rebuildSources.get(link.parentElement);
      if (now >= deadline && rebuild) { rebuild(); continue; }
      link.href = now >= deadline ? link.dataset.storyBackupUrl : link.dataset.storySourceUrl;
      if (now < deadline) scheduleExpiry(deadline);
    }
  }
  window.addEventListener("pageshow", refreshStoryLinks);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshStoryLinks();
  });
  function rosterSourceLinks(shift, className = "roster-source-links", onlyName = "") {
    const entries = rosterSourceEntries(shift, onlyName);
    if (!entries.length) return null;
    const wrap = document.createElement("span"); wrap.className = className;
    const expiredLabels = new Set();
    entries.forEach(entry => {
      if (entry.unavailable) {
        if (!expiredLabels.has(entry.label)) {
          const expired = document.createElement("small");
          expired.className = "source-unavailable"; expired.textContent = entry.label;
          wrap.append(expired); expiredLabels.add(entry.label);
        }
        return;
      }
      const link = document.createElement("a"); link.href = entry.href;
      link.classList.add(`source-${entry.kind}`);
      link.target = "_blank"; link.rel = "noopener noreferrer";
      if (entry.storyArchive) link.dataset.storyArchive = "true";
      if (entry.expiresAt && entry.href === entry.url) {
        link.dataset.storySourceUrl = entry.url;
        link.dataset.storyBackupUrl = entry.backupUrl;
        link.dataset.storyExpiresAt = entry.expiresAt;
        scheduleExpiry(Date.parse(entry.expiresAt));
        rebuildSources.set(wrap, () => {
          const updated = rosterSourceLinks(shift, className, onlyName);
          if (updated) wrap.replaceWith(updated);
        });
      }
      if (entry.dutyNames) {
        entry.dutyNames.forEach((name, i) => {
          if (i) link.append("&");
          const part = document.createElement("span");
          part.className = "source-duty-name";
          part.textContent = name;
          link.append(part);
        });
        link.append("當值 ↗");
      } else link.textContent = entry.label;
      link.title = entry.description;
      link.setAttribute("aria-label", `${entry.description}，查看來源`);
      wrap.append(link);
    });
    return wrap;
  }
  // Display-only grouping. Keep the original role for attendance and source lookups.
  function rosterGroups(shift, shop) {
    const groups = orderedRoleGroups(shift.groups, shop);
    const cast = [];
    if (shift.characters) {
      for (const [, rows] of groups) for (const row of rows) {
        const [role, names] = row;
        row[1] = names.filter(name => {
          const character = shift.characters[name];
          if (!character || (role && role !== character)) return true;
          cast.push(name);
          return false;
        });
      }
    }
    if (cast.length) {
      const kitchen = groups.findIndex(([category]) => category === "廚房");
      groups.splice(kitchen < 0 ? groups.length : kitchen, 0, ["角色", [[null, cast]]]);
    }
    return groups;
  }

  function addCharacter(tag, character) {
    if (!character) return;
    const ribbon = document.createElement("span");
    ribbon.className = "character-ribbon";
    ribbon.textContent = character;
    const identity = document.createElement("span");
    identity.className = "character-identity";
    identity.append(...tag.childNodes);
    tag.classList.add("with-character");
    tag.append(ribbon, identity);
  }

  function storyAttendanceTag(tag, status, source, linkSource = true) {
    const wrapper = document.createElement('span');
    wrapper.className = 'person-attendance story-linked ' + status;
    const label = status === 'absent' ? '缺席' : '加更';
    const href = linkSource ? cancellationSource(source) : null;
    const marker = document.createElement(href ? 'a' : 'span');
    marker.className = 'story-linked-status';
    marker.textContent = label;
    marker.setAttribute('aria-label', tag.textContent + '：' + label + (href ? '，查看來源' : ''));
    if (href) { marker.href = href; marker.target = '_blank'; marker.rel = 'noopener noreferrer'; }
    wrapper.append(tag, marker);
    return wrapper;
  }
  // Let mobile browsers follow Instagram universal links in the current tab,
  // so iOS / Android can hand them to the installed Instagram app.
  document.addEventListener("click", event => {
    const anchor = event.target.closest?.("a[href]");
    if (!anchor) return;
    const expiresAt = Date.parse(anchor.dataset.storyExpiresAt || "");
    if (Number.isFinite(expiresAt)) {
      if (Date.now() >= expiresAt && !anchor.dataset.storyBackupUrl) {
        event.preventDefault();
        refreshStoryLinks();
        return;
      }
      anchor.href = Date.now() >= expiresAt ? anchor.dataset.storyBackupUrl : anchor.dataset.storySourceUrl;
    }
    const url = instagram(anchor.href);
    const phone = /iPhone|iPod|Android.*Mobile|Mobile.*Android/i.test(navigator.userAgent)
      || (navigator.maxTouchPoints > 1 && /iPad/i.test(navigator.userAgent));
    if (url && phone) {
      anchor.href = url;
      anchor.removeAttribute("target");
    }
  }, true);
  window.HKCI = { rosterGroups, addCharacter, normalizeSearch, searchRank, compareSearchRanks, rankSearch, personSearchFields, canonicalRole, primaryInstagramAccount, appendTimeText, matrixRowDay, staffTerm, roleLabel, storyAttendanceTag, addressLink, shopIntro, instagram, handle, displayName, personNames, matchesPerson, formatPersonTimes, orderedRoleGroups, personKey, identityKey, displayShifts, dateNotice, dateNoticeView, dateNoticesView, dateNoticePlan, combineClosures, activityTitles, isBookingTitle, bookingPlaceholder, privateBookingNoticeView, missingRosterText, rosterSources, rosterSourceLinks, closed, closedForDisplay, closedNotice, separateShiftArt, eventArt, cancellationSource, report, exportFeedback };
})();
// Shared data decisions keep the static and React search views in step.
window.HKCISearch = (() => {
  const labels = {all:'全部', shops:'店舖', people:'人物', events:'活動'};
  const dateText = date => date.replace(/^(\d+)-(\d+)-(\d+)$/, (_,y,m,d)=>y+'年'+Number(m)+'月'+Number(d)+'日');
  const pageSize = 20;
  function find(data, shops, q, today) {
    const { rankSearch, normalizeSearch } = window.HKCI;
    const result = {
      shops: rankSearch(data.shops,q,s=>({name:s.name,aliases:s.aliases,handles:[s.profile?.split('/').filter(Boolean).pop()],related:[s.address]})),
      people: rankSearch(data.people,q,p=>({name:p.name,aliases:p.aliases,handles:p.handles,
        related:p.shops.flatMap(id=>{const s=shops.get(id);return s?[s.name,...s.aliases||[]]:[];})
      }),(a,b)=>a.name.localeCompare(b.name,'zh-HK')),
      events: rankSearch(data.events,q,e=>({name:e.name,related:[shops.get(e.sid)?.name]}),
        (a,b)=>Number(a.date<today)-Number(b.date<today)||a.date.localeCompare(b.date))
    };
    const exact = result.people.filter(p=>[p.name,...p.aliases].some(n=>normalizeSearch(n)===normalizeSearch(q)));
    result.sameName = exact.length>1 ? exact.map(p=>{
      const next=window.HKCIClock.next(p.appearances);
      return {id:p.id,name:p.name,account:p.handles.length?'@'+p.handles[0].replace(/^@/,''):'IG 尚未確認',
        home:p.publicLabel||'無所屬',next:next?[dateText(next.date),shops.get(next.sid)?.name,next.time].filter(Boolean).join(' · '):'暫未有下次見面日'};
    }):[];
    return result;
  }
  function page(found, state, q) {
    const tab=state?.q===q?state.tab:'all';
    const total=found.shops.length+found.people.length+found.events.length;
    const tabs=Object.entries(labels).map(([key,label])=>({key,label,count:key==='all'?total:found[key].length}));
    const result={tab,tabs,more:{},total,sameName:tab==='people'||tab==='all'?found.sameName:[]};
    for(const key of ['shops','people','events']){
      const size=state?.q===q&&state[key]||pageSize;
      result[key]=tab==='all'||tab===key?found[key].slice(0,size):[];
      result.more[key]=result[key].length?Math.min(pageSize,found[key].length-result[key].length):0;
    }
    return result;
  }
  function select(state,q,tab,more) {
    const next=state?.q===q?{...state}:{q,tab:'all'};
    if(tab)next.tab=tab;
    if(more)next[more]=(next[more]||pageSize)+pageSize;
    return next;
  }
  function schedule(person,shops,now=Date.now()){
    const today=window.HKCIClock.today(now);
    const byDate=(a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||'');
    const rows=[...person.appearances].sort(byDate);
    const recent=rows.filter(a=>a.date<today).reverse(),current=rows.filter(a=>a.date>=today);
    return current.concat(recent).slice(0,3).map(a=>({
      sid:a.sid,date:a.date,day:dateText(a.date),shop:shops.get(a.sid)?.name,time:a.time||'個人時段未公布',
      duty:a.cancelled?'取消':a.absent?'缺席':a.extra?'加更':a.limited?'限定':a.event?'活動':'當值',
      event:a.event||''
    }));
  }
  return {find,page,select,schedule,dateText};
})();

window.HKCIFitControls = row => {
  const width=row.clientWidth;
  if(!width)return;
  row.classList.add('controls-layout');
  row.classList.remove('is-wrapped','controls-tight','controls-hide-hint','controls-inline');
  const fits=()=>{
    const children=[...row.children].filter(n=>!n.hidden&&n.getBoundingClientRect().width);
    const gap=parseFloat(getComputedStyle(row).columnGap)||0;
    return children.reduce((sum,n)=>sum+n.getBoundingClientRect().width,0)+gap*Math.max(0,children.length-1)<=width+0.5;
  };
  if(!fits())row.classList.add('controls-tight');
  if(!fits())row.classList.add('controls-hide-hint');
  row.classList.toggle('controls-inline',fits());
};

// Both sites use the Hong Kong business date, including while the tab is asleep.
window.HKCIClock = (() => {
  const minute = 60000, day = 1440 * minute;
  const today = (now = Date.now()) => new Date(now + 480 * minute).toISOString().slice(0, 10);
  function shortcuts(date = today()) {
    const base = Date.parse(date + "T00:00:00+08:00");
    const weekday = new Date(date + "T12:00:00Z").getUTCDay();
    return [[date, "今天", "today"], [today(base + day), "明天", "tomorrow"], [today(base + (6 - weekday) * day), "這週末", "weekend"]];
  }
  // A missing personal end time is not evidence of the shop's closing time.
  // Keep those entries for the roster date only. Next-day end times are explicit
  // in the current export, but earlier records can use e.g. 20:00–01:00.
  function nextSlot(item, now) {
    if (item.absent || item.cancelled || item.story_status === "absent") return Infinity;
    const base = Date.parse(item.date + "T00:00:00+08:00");
    if (!Number.isFinite(base) || now >= base + 2 * day) return Infinity;
    const text = String(item.time || "").normalize("NFKC");
    const ranges = text.matchAll(/(次日|翌日)?\s*(2[0-3]|[01]?\d):([0-5]\d)\s*[-–—~至]\s*(次日|翌日)?\s*(2[0-3]|[01]?\d|24):([0-5]\d)/g);
    let found = false, first = Infinity;
    for (const [, nextStart, sh, sm, nextEnd, eh, em] of ranges) {
      if (+eh === 24 && +em) continue;
      const start = base + (nextStart ? day : 0) + (+sh * 60 + +sm) * minute;
      let end = base + (nextEnd || nextStart ? day : 0) + (+eh * 60 + +em) * minute;
      if (end < start) end += day;
      if (end <= start) continue;
      found = true;
      if (now < end) first = Math.min(first, start);
    }
    return !found && now < base + day ? base : first;
  }
  function next(items, now = Date.now()) {
    let best, earliest = Infinity;
    for (const item of items || []) {
      const start = nextSlot(item, now);
      if (start < earliest) { best = item; earliest = start; }
    }
    return best;
  }
  function watch(refresh) {
    let timer, previous = Math.floor(Date.now() / minute);
    function sync() {
      clearTimeout(timer);
      const now = Date.now(), current = Math.floor(now / minute);
      timer = setTimeout(sync, minute - now % minute);
      if (current === previous) return;
      previous = current;
      refresh(today(now));
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
    };
  }
  return { today, shortcuts, next, watch };
})();
