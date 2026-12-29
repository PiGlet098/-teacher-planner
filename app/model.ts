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
    six = g === grades[3];
  let end = p ? (six ? h : f) : m;
  return {
    start: p ? (six && b) || a || (m && add(me || m, 1)) : start,
    end,
    last: p ? (six ? he : fe) : me,
  };
}
export function slot(t, s, g, p, d) {
  let { start, end, last } = period(s, g, p),
    i = wd(d);
  if (end && d >= end && d <= (last || end))
    return {
      sub: "考試",
      label: p && g === grades[3] ? "畢業考" : phases[p] + "考",
    };
  let e = s.events[g + d] || s.events[d];
  if (e && !subjects.includes(e.sub)) return e;
  if (i > 4 || !start || !end || d < start || d >= end) return {};
  if (e) return e;
  return s.courses[i]
    ? { sub: "停排", label: s.courses[i] }
    : { sub: t.schedule[i] };
}
export function stats(t, s, g, p, today) {
  let { start, end } = period(s, g, p);
  let all = range(start, end && add(end, -1)).filter(
      (d) => wd(d) < 5 && subjects.includes(slot(t, s, g, p, d).sub),
    ),
    left = all.filter((d) => d >= today);
  return {
    all,
    left,
    count: (v) => left.filter((d) => slot(t, s, g, p, d).sub === v).length,
  };
}
export function status(plans, id) {
  let matches = plans.filter((x) => x.item === id);
  return matches.some((x) => x.done) ? 2 : matches.length ? 1 : 0;
}

// 同一天的不同版本可以並行，已排妥的回次無須再占用一個空白日。
export function capacity(list, plans, left, subject, subjectAt, lookup) {
  const fixed = left.filter((d) => subjectAt(d) === subject);
  const occupied = new Set(
    plans
      .filter((x) => {
        const y = lookup(x);
        return !y || y.ver === list[0].ver || y.sub !== subject;
      })
      .map((x) => x.date),
  );
  const free = fixed.filter((d) => !occupied.has(d)).length;
  const pending = list.filter(
    (y) =>
      y.kind === "必寫" &&
      !plans.some((x) => x.item === y.id && (x.done || left.includes(x.date))),
  ).length;
  return { pending, free, gap: pending - free };
}
export function readingDay(subject, plans, lookup) {
  return (
    subject === "閱讀" ||
    plans.some((x) =>
      x.item ? lookup(x)?.sub === "閱讀" : x.custom === "閱讀評量",
    )
  );
}
