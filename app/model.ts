export const subjects = ["國語", "社會", "數學", "自然", "彈性", "閱讀"],
  grades = ["三年級", "四年級", "五年級", "六年級"],
  phases = ["期中", "期末"],
  types = ["必寫", "一般", "選寫", "排除"],
  week = "一二三四五六日".split("");
export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2);
export const iso = (d: Date) => d.toISOString().slice(0, 10),
  add = (d: string, n: number) => iso(new Date(+new Date(d) + 86400000 * n)),
  wd = (d: string) => (new Date(d).getUTCDay() + 6) % 7,
  monday = (d: string) => add(d, -wd(d)),
  md = (d: string) => (d ? +d.slice(5, 7) + "/" + +d.slice(8) : "未定");
export function range(a, b) {
  let days: string[] = [];
  if (a && b)
    for (let d = a; d <= b && days.length < 370; d = add(d, 1)) days.push(d);
  return days;
}
export function school(name, start = "", dates: string[] = []) {
  return {
    name,
    id: uid(),
    dates: [
      start,
      ...Array.from({ length: 8 }, (_, i) =>
        dates[i] ? "2027-" + dates[i] : "",
      ),
    ],
    events: {},
    notes: {},
    courses: {},
    tentative: name === "龍山國小",
  };
}
export function term(name = "115 學年度 下學期", initial = false) {
  return {
    name,
    id: uid(),
    books: [],
    plans: [],
    schedule: subjects.slice(0, 5),
    schools: ["關埔", "關東", "龍山", "實驗"].map((n, i) => {
      let s = school(
        n + "國小",
        initial ? "2027-02-11" : "",
        initial && i % 2 === 0
          ? [
              "04-14",
              "04-15",
              i ? "06-21" : "06-22",
              i ? "06-22" : "06-23",
              "06-01",
              "06-02",
            ]
          : [],
      );
      if (initial)
        ["03-01", "04-05", "04-06", "04-30", "06-09"].forEach(
          (d, j) =>
            (s.events["2027-" + d] = {
              sub: "休假",
              label: [
                "和平紀念日補假",
                "清明節",
                "兒童節補假",
                "勞動節補假",
                "端午節",
              ][j],
            }),
        );
      return s;
    }),
  };
}
export function period(s, g, p) {
  let [start, m, me, f, fe, h, he, a, b] = s.dates,
    six = !s.upper && g === grades[3];
  let end = p ? (six ? h : f) : m;
  return {
    start: p
      ? (six && b) || a || (m ? add(me || m, 1) : end ? start : "")
      : start,
    end,
    last: p ? (six ? he : fe) : me,
  };
}
export function slot(t, s, g, p, d) {
  let { start, end, last } = period(s, g, p),
    i = wd(d);
  if (p && s.dates[1] && d >= s.dates[1] && d <= (s.dates[2] || s.dates[1]))
    return { sub: "考試", label: "期中考" };
  if (end && d >= end && d <= (last || end))
    return {
      sub: "考試",
      label: p && !s.upper && g === grades[3] ? "畢業考" : phases[p] + "考",
    };
  const club = t.club?.[d],
    type = t.planDates?.[d],
    makeup = type === "補課日";
  if (club?.type === "停排")
    return { sub: "停排", label: club.label || "安親停排" };
  if (type === "國定假日" || type === "全班放假")
    return { sub: "休假", label: type };
  const e = s.events[g + d] || s.events[d];
  if (e && !subjects.includes(e.sub) && !(makeup && e.sub === "休假")) return e;
  const manual = manualSubject(t, p, d);
  const b = planBounds(t, p, g);
  const inCycle = b.from && b.to && d >= b.from && d <= b.to;
  if (
    (i > 4 && !makeup && manual == null) ||
    (!inCycle && (!start || !end || d < start || d >= end))
  )
    return { label: s.activities?.[d] || club?.label };
  if (s.courses[i] && !makeup && club?.type !== "營業" && !e)
    return { sub: "停排", label: s.courses[i] };
  const special = inCycle ? planDay(t, p, g, d, b) : null;
  const sub =
    manual ??
    (e && subjects.includes(e.sub) ? e.sub : (special?.sub ?? t.schedule[i]));
  const label = [
    s.activities?.[d],
    club?.label || club?.type,
    makeup ? "補課日" : e?.label || special?.special,
  ]
    .filter(Boolean)
    .join(" · ");
  return { sub: sub || undefined, label };
}
export function stats(t, s, g, p, today) {
  let { start, end } = period(s, g, p);
  let all = range(start, end && add(end, -1)).filter((d) =>
      [...subjects, "複習"].includes(slot(t, s, g, p, d).sub),
    ),
    left = all.filter((d) => d >= today);
  return {
    all,
    left,
    count: (v) => left.filter((d) => slot(t, s, g, p, d).sub === v).length,
  };
}
export function status(plans, id) {
  let matches = plans.filter((x) => assessmentId(x) === id);
  return matches.some((x) => x.done) ? 2 : matches.length ? 1 : 0;
}

// 同一天的不同版本可以並行，已排妥的回次無須再占用一個空白日。
export function capacity(
  list,
  plans,
  left,
  subject,
  subjectAt,
  lookup,
  available = (d) => 1,
) {
  const fixed = left.filter((d) => subjectAt(d) === subject);
  const occupied = plans
    .filter((x) => {
      const y = lookup(x);
      return !y || y.ver === list[0].ver || y.sub !== subject;
    })
    .map((x) => x.date);
  const free = fixed.reduce(
    (total, d) =>
      total +
      Math.max(0, available(d) - occupied.filter((day) => day === d).length),
    0,
  );
  const pending = list.filter(
    (y) => y.kind === "必寫" && !plans.some((x) => assessmentId(x) === y.id),
  ).length;
  return { pending, free, gap: pending - free };
}
export function readingDay(subject, plans, lookup) {
  return (
    subject === "閱讀" ||
    plans.some((x) =>
      x.item || x.quick ? lookup(x)?.sub === "閱讀" : x.custom === "閱讀評量",
    )
  );
}
export const upperName = "115 學年度 上學期";
export const courses = ["國語", "數學", "自然", "社會", "閱讀"];
export const defaultLimits = {
  一般放學: 1,
  半天放學: 1,
  安親複習: 1,
  彈性日: 1,
  考前複習: 1,
};
const upperHolidays = {
  "2026-09-25": "中秋節",
  "2026-09-28": "教師節",
  "2026-10-09": "國慶補假",
  "2026-10-26": "光復節補假",
  "2026-12-25": "行憲紀念日",
  "2027-01-01": "元旦",
};
export function migrate(db) {
  // Only seed once. Never replace a term, school, date, event or plan already supplied by the teacher.
  if (!db.upper115) {
    const upper = db.terms.find((t) =>
      /^115(?:學年度|學年)?(?:上|第一|第1|一)學期/.test(
        t.name.replaceAll(" ", ""),
      ),
    );
    {
      const a = term(upperName);
      a.schools.forEach((s: any, i) => {
        s.tentative = false;
        s.dates[0] = "2026-08-31";
        s.dates[3] = "2027-01-12";
        s.dates[4] = "2027-01-13";
        for (const [d, label] of Object.entries(upperHolidays))
          s.events[d] = { sub: "休假", label };
        s.events["2027-01-20"] = { sub: "停排", label: "休業式" };
        for (const d of range("2027-01-21", "2027-02-10"))
          s.events[d] = { sub: "休假", label: "寒假" };
        if (i === 3) {
          s.dates[1] = "2026-11-04";
          s.dates[2] = "2026-11-05";
          s.events["2026-11-16"] = { sub: "休假", label: "運動會補假" };
          s.activities = {
            "2026-09-12": "親師座談會",
            "2026-11-11": "運動會預演預賽",
            "2026-11-12": "國小運動會",
            "2026-11-14": "全校運動會",
            "2027-01-14": "榮譽卡摸彩",
            "2027-01-15": "中高年級路跑",
          };
        }
      });
      if (!upper) db.terms.push(a);
      else
        for (const seed of a.schools as any[]) {
          const sc = upper.schools.find((x) =>
            x.name.includes(seed.name.slice(0, 2)),
          );
          if (!sc) continue;
          for (const [from, to] of [
            [0, 0],
            [1, 2],
            [3, 4],
          ]) {
            if (!sc.dates[from] && !sc.dates[to]) {
              sc.dates[from] = seed.dates[from];
              sc.dates[to] = seed.dates[to];
            }
          }
          sc.events = { ...seed.events, ...sc.events };
          sc.activities = { ...seed.activities, ...sc.activities };
        }
    }
    db.upper115 = true;
  }
  db.terms.forEach(initTerm);
  db.terms.forEach(syncLinks);
  return db;
}
export function initTerm(t) {
  t.club ??= {};
  t.limits ??= {};
  for (const s of t.schools) {
    s.upper =
      /上學期|第一學期|第1學期|學年上|年度上/.test(
        t.name.replaceAll(" ", ""),
      ) ||
      (!/下學期|第二學期/.test(t.name) && +s.dates[0]?.slice(5, 7) >= 7);
    s.versions ??= {};
    s.activities ??= {};
  }
}
export function locate(db, d, schoolName = "") {
  const choices = db.terms
    .map((t, i) => {
      const s = t.schools.find((s) => s.name === schoolName) || t.schools[0];
      const year = Number(t.name.match(/^\d+/)?.[0]);
      const start =
        s.dates[0] ||
        t.schools.find((a) => a.dates[0])?.dates[0] ||
        (year
          ? String(year + (year < 1000 ? 1911 : 0) + (s.upper ? 0 : 1)) +
            (s.upper ? "-08-01" : "-02-01")
          : "");
      return { start, i, s };
    })
    .filter((x) => x.start)
    .sort((a, b) => a.start.localeCompare(b.start));
  const current = choices.filter((x) => x.start <= d).pop() ||
    choices[0] || { i: 0, s: db.terms[0].schools[0] };
  return { ti: current.i, si: db.terms[current.i].schools.indexOf(current.s) };
}
export function phaseAt(s, g, d) {
  const [, m, me, f, , , , a, b] = s.dates;
  return Number(
    m
      ? d > (me || m)
      : (!s.upper && g === grades[3] && b) || a
        ? d >= period(s, g, 1).start
        : !!(f || period(s, g, 1).end),
  );
}
export function applies(s, x) {
  const v = s.versions?.[x.grade + x.sub]?.ver;
  return !v || x.ver === v;
}
export function limit(t, s, g, p, d) {
  const v = slot(t, s, g, p, d).sub;
  if (!subjects.includes(v)) return 0;
  const custom = t.club?.[d]?.type;
  const type =
    custom && custom !== "營業"
      ? custom
      : v === "彈性"
        ? "彈性日"
        : wd(d) === 2 || (wd(d) === 4 && grades.indexOf(g) < 2)
          ? "半天放學"
          : "一般放學";
  return Number(t.limits?.[g]?.[type] ?? defaultLimits[type] ?? 1);
}
export function nextDate(t, s, x) {
  const b = planBounds(t, x.p, x.grade);
  const { end } = period(s, x.grade, x.p);
  return range(add(x.date, 1), b.to || end).find((d) => {
    const day = planDay(t, x.p, x.grade, d, b);
    return (
      (!b.from || d >= b.from) &&
      !day.special &&
      subjects.includes(slot(t, s, x.grade, x.p, d).sub)
    );
  });
}
export function rank(x, s, p, plans) {
  const note = s.notes[x.grade + p + x.sub] || "";
  const match =
    [x.name, x.test].some(
      (v) => v && (note.includes(v) || (note && v.includes(note))),
    ) ||
    note === x.unit ||
    note === "第" + x.unit + "單元";
  return (
    (status(plans, x.id) ? 10 : 0) + types.indexOf(x.kind) * 2 + (match ? 0 : 1)
  );
}

// Class-wide calendar. School exam dates and closures remain in the original school records.
export const planSubjects = [
  "國語",
  "數學",
  "社會",
  "自然",
  "閱讀",
  "彈性",
  "複習",
];
export function examIndex(sc, g, p) {
  return p ? (!sc.upper && g === grades[3] ? 5 : 3) : 1;
}
export function planBounds(t, p, g) {
  const base = t.cycles?.[p] || {};
  const config =
    p === 1 && g === grades[3] && !t.schools[0].upper
      ? { ...base.six, week: base.week }
      : base;
  const records = t.schools.map((sc) => period(sc, g, p));
  const dates = (xs: string[]) => xs.filter(Boolean).sort();
  const opening = dates(t.schools.map((sc) => sc.dates[0]))[0];
  const afterMid = dates(t.schools.map((sc) => sc.dates[2] || sc.dates[1])).at(
    -1,
  );
  const explicit = dates(
    t.schools.map((sc) =>
      g === grades[3] && !sc.upper ? sc.dates[8] || sc.dates[7] : sc.dates[7],
    ),
  )[0];
  const firstExam = dates(records.map((r) => r.end))[0];
  const from =
    config.from ||
    (p ? explicit || (afterMid && add(afterMid, 1)) : opening) ||
    "";
  const to =
    config.to || dates(records.map((r) => r.last || r.end)).at(-1) || "";
  const anchor =
    firstExam && firstExam >= from && firstExam <= to ? firstExam : to;
  const intro =
    config.intro ??
    (!p && opening ? [opening, add(monday(opening), 6)] : ["", ""]);
  const review =
    config.review ?? (anchor ? [add(anchor, -7), add(anchor, -1)] : ["", ""]);
  return { from, to, intro, review, config, firstExam };
}
export function cycleFor(t, p, write = false) {
  if (write) {
    t.cycles ??= {};
    t.cycles[p] ??= {};
    t.cycles[p].days ??= {};
  }
  return t.cycles?.[p] || {};
}
export function manualSubject(t, p, d) {
  const days = cycleFor(t, p).days;
  return days && Object.hasOwn(days, d) ? days[d] : t.daySubjects?.[d];
}
export function setSubject(t, p, d, v) {
  const c = cycleFor(t, p, true);
  if (v === undefined) {
    if (t.daySubjects?.[d]) c.days[d] = null;
    else delete c.days[d];
  } else c.days[d] = v;
}
export function planDay(t, p, g, d, b = planBounds(t, p, g)) {
  const day = wd(d),
    type = t.planDates?.[d],
    makeup = type === "補課日";
  const exams: string[] = [],
    breaks: string[] = [],
    notes: string[] = [];
  const manual = manualSubject(t, p, d);
  const includes = ([a, z]) => !!a && a <= d && d <= z;
  const special = includes(b.review)
    ? "考前複習週"
    : includes(b.intro)
      ? "閱讀・預習週"
      : "";
  for (const sc of t.schools) {
    for (const n of [1, examIndex(sc, g, 1)]) {
      const f = sc.dates[n],
        l = sc.dates[n + 1] || f;
      if (f && f <= d && d <= l) {
        exams.push(sc.name);
        notes.push(
          sc.name + " " + (n === 1 ? "期中考" : n === 5 ? "畢業考" : "期末考"),
        );
      }
    }
    const event = sc.events[g + d] || sc.events[d];
    if (event && ["休假", "停排", "休息日"].includes(event.sub)) {
      breaks.push(sc.name);
      notes.push(sc.name + " " + (event.label || event.sub));
    }
  }
  const closed =
    type === "國定假日" ||
    type === "全班放假" ||
    t.club?.[d]?.type === "停排" ||
    (!makeup && breaks.length === t.schools.length);
  const weekend = day > 4 && !makeup;
  const exam = new Set(exams).size === t.schools.length;
  const defaults = b.config.week || t.schedule;
  const ordinary = day < 5 ? defaults[day] : "彈性";
  const defaultSub =
    special === "考前複習週" ? "複習" : special ? "閱讀" : ordinary;
  const sub = closed
    ? "休假"
    : exam && !manual
      ? "考試"
      : (manual ?? (weekend ? "" : defaultSub));
  return {
    d,
    sub,
    exams,
    breaks,
    notes,
    manual,
    closed,
    special: manual == null && !closed && !weekend && !exam ? special : "",
    type,
    weekend,
    makeup,
    open: !closed && (!weekend || !!manual) && sub !== "考試",
  };
}
export function semesterStats(t, p, g) {
  const b = planBounds(t, p, g),
    days = range(b.from, b.to).map((d) => planDay(t, p, g, d, b));
  const counts = Object.fromEntries(
    planSubjects.map((v) => [
      v,
      days.filter((x) => x.open && x.sub === v).length,
    ]),
  );
  return {
    ...b,
    days,
    counts,
    ordinary: planSubjects.slice(0, 4).reduce((n, k) => n + counts[k], 0),
    unassigned: days.filter((x) => x.open && (!x.sub || x.sub === "彈性"))
      .length,
  };
}

// Resolve dates for new plans only. Saved phase assignments remain historical facts.
export function cycleAt(t, g, d) {
  for (const p of [1, 0]) {
    const b = planBounds(t, p, g);
    if (b.from && d >= b.from && (!b.to || d <= b.to)) return p;
  }
  return phaseAt(t.schools[0], g, d);
}
export function studentVersion(person, sc, sub) {
  // null is explicitly unassigned. Legacy empty strings still inherit school defaults.
  if (person.versions?.[sub] === null) return undefined;
  return person.versions?.[sub] || sc?.versions?.[person.grade + sub]?.ver;
}
export function schoolVersions(t, sc, g, sub, d) {
  const students = (t.roster || []).filter(
    (a) =>
      a.school === sc.id &&
      a.grade === g &&
      a.from <= d &&
      (!a.until || d < a.until),
  );
  const versions = students.length
    ? students.map((a) => studentVersion(a, sc, sub))
    : [sc.versions?.[g + sub]?.ver];
  return [...new Set<string>(versions.filter(Boolean))];
}
export function versionSchools(t, g, sub, v, d) {
  const pairs = t.schools.map((sc) => ({
    sc,
    versions: schoolVersions(t, sc, g, sub, d),
  }));
  const match = pairs.filter((a) => a.versions.includes(v));
  return (match.length ? match : pairs.filter((a) => !a.versions.length)).map(
    (a) => a.sc,
  );
}
export const assessmentId = (p) =>
  p.item || p.linkedItem || (p.quick ? "quick:" + p.id : undefined);
export function syncLinks(t) {
  const index = new Map<string, any[]>();
  for (const b of t.books) {
    for (const x of b.items) {
      if (x.kind === "排除") continue;
      const k = JSON.stringify([b.grade, b.sub, b.ver, String(x.num)]);
      const list = index.get(k) || [];
      list.push(x);
      index.set(k, list);
    }
  }
  for (const p of t.plans) {
    if (!p.quick || p.item) {
      delete p.linkedItem;
      continue;
    }
    const q = p.quick,
      n = String(q.name || "")
        .normalize("NFKC")
        .trim()
        .match(/^(?:第\s*)?([1-9]\d*)\s*回$/)?.[1];
    const sameRound =
      index.get(JSON.stringify([p.grade, q.sub, q.ver, n])) || [];
    // An existing link survives a correction to catalog page numbers.
    if (
      sameRound.some(
        (x) =>
          x.id === p.linkedItem && [phases[p.p], "跨階段"].includes(x.phase),
      )
    )
      continue;
    const candidates = sameRound.filter(
      (x) =>
        [phases[p.p], "跨階段"].includes(x.phase) &&
        (!q.from || Number(q.from) === Number(x.from)) &&
        (!q.to || Number(q.to) === Number(x.to)),
    );
    const linked = candidates.length === 1 ? candidates[0] : null;
    if (linked) p.linkedItem = linked.id;
    else delete p.linkedItem;
  }
}
