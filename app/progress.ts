import {
  grades,
  phases,
  semesterStats,
  schoolVersions,
  assessmentId,
} from "./model";

export const rates = { 國語: 1, 數學: 1, 社會: 2, 自然: 2 };
export const thresholds = { watch: 5, behind: 15 };
export function pace(actual, target) {
  if (actual == null || target == null) return "unknown";
  const lag = target - actual + 1e-9;
  return lag >= thresholds.behind
    ? "behind"
    : lag >= thresholds.watch
      ? "watch"
      : "ok";
}
export const rateKey = (grade, sub, ver) => JSON.stringify([grade, sub, ver]);
export function rateFor(t, phase, sub, grade = "", ver = "") {
  const settings = t.practiceRates?.[phase];
  return settings?.[rateKey(grade, sub, ver)] ?? settings?.[sub] ?? rates[sub];
}
const unique = (a: any[]) => [...new Set(a)];
export function span(values: number[]) {
  if (!values.length) return "—";
  const min = Math.min(...values),
    max = Math.max(...values);
  return min === max ? String(min) : min + "–" + max;
}
// Plans are stored per school. A shared assignment consumes one slot per
// version on its date, while later reviews consume time but earn no extra credit.
function version(t, p, today, grade, sub, ver, items, calendar, plans) {
  const rate = rateFor(t, p, sub, grade, ver);
  const required = new Set(
    items.filter((x) => x.kind === "必寫").map((x) => x.id),
  );
  const past = new Set(),
    booked = new Set(),
    loads = new Map<string, Set<string>>();
  for (const { plan, id } of plans) {
    const { date } = plan;
    if (calendar.valid && !calendar.open.has(date)) continue;
    if (required.has(id)) {
      booked.add(id);
      if (date <= today) past.add(id);
    }
    if (date <= today) continue;
    if (!loads.has(date)) loads.set(date, new Set());
    loads.get(date)!.add(id);
  }
  const remaining = calendar.fixed.filter((d) => d > today);
  const free = remaining.reduce(
    (n, d) => n + Math.max(0, rate - (loads.get(d)?.size || 0)),
    0,
  );
  const overflow = remaining.reduce(
    (n, d) => n + Math.max(0, (loads.get(d)?.size || 0) - rate),
    0,
  );
  const unplanned = required.size - booked.size;
  const spare = free - unplanned - overflow;
  const slack = Math.floor(spare / rate);
  const forecast =
    !calendar.valid || !required.size
      ? null
      : {
          spare,
          slack,
          overflow,
          free,
          severity: spare < 0 ? 2 : slack <= 1 || overflow ? 1 : 0,
        };
  const total = calendar.fixed.length,
    elapsed = total - remaining.length;
  const current = required.size ? (100 * past.size) / required.size : null;
  const target = total ? (100 * elapsed) / total : null;
  return {
    grade,
    sub,
    ver,
    label: ver,
    rate,
    required: required.size,
    count: past.size,
    future: booked.size - past.size,
    unplanned,
    total,
    elapsed,
    remaining: remaining.length,
    current,
    target,
    pace: pace(current, target),
    forecast,
    valid: calendar.valid,
  };
}
function summarize(label, leaves, children) {
  const active = leaves.filter((x) => x.required);
  const sum = (k) => active.reduce((a, x) => a + x[k], 0);
  const required = sum("required"),
    count = sum("count");
  const current = required ? (100 * count) / required : null;
  const target =
    required && active.every((x) => x.target != null)
      ? active.reduce((a, x) => a + x.target * x.required, 0) / required
      : null;
  const worst = active
    .filter((x) => x.forecast)
    .sort(
      (a, b) =>
        b.forecast.severity - a.forecast.severity ||
        a.forecast.slack - b.forecast.slack ||
        a.forecast.spare - b.forecast.spare,
    )[0];
  const lagging = active
    .filter((x) => ["behind", "watch"].includes(x.pace))
    .sort((a, b) => b.target - b.current - (a.target - a.current))[0];
  const days = (k) => span(active.filter((x) => x.valid).map((x) => x[k]));
  return {
    label,
    children,
    current,
    target,
    required,
    count,
    unplanned: sum("unplanned"),
    future: sum("future"),
    pace: pace(current, target),
    lagging,
    forecast:
      active.some((x) => !x.valid) && !worst?.forecast.severity
        ? null
        : worst?.forecast,
    worst,
    total: days("total"),
    elapsed: days("elapsed"),
    remaining: days("remaining"),
    valid: active.some((x) => x.valid),
  };
}
export function overview(t, p, today) {
  const books = t.books,
    byId = new Map<string, any>();
  for (const b of books)
    for (const x of b.items)
      byId.set(x.id, { ...x, grade: b.grade, sub: b.sub, ver: b.ver });
  const plans = t.plans
    .filter((a) => a.p === p)
    .map((plan) => {
      const key = assessmentId(plan),
        x = byId.get(key) || plan.quick;
      const id =
        !plan.linkedItem && plan.quick
          ? JSON.stringify([x.sub, x.ver, x.name, x.from || "", x.to || ""])
          : key;
      return { plan, id, x };
    })
    .filter(
      ({ x }) =>
        x &&
        x.kind !== "排除" &&
        (!x.phase || [phases[p], "跨階段"].includes(x.phase)),
    );
  const calendars = grades.map((g) => {
    const stats = semesterStats(t, p, g);
    const days = stats.days.filter(
      (x) => x.open && !x.exams.length && !x.special,
    );
    return {
      valid: stats.days.length > 0,
      days,
      open: new Set(days.map((x) => x.d)),
      flex: days.filter((x) => x.sub === "彈性" && x.d > today).length,
    };
  });
  const rows = Object.keys(rates).map((sub) => {
    const all: any[] = [],
      children: any[] = [];
    for (const [i, grade] of grades.entries()) {
      const calendar = calendars[i];
      const fixed = calendar.days.filter((x) => x.sub === sub).map((x) => x.d);
      const matches = plans.filter(
        (a) => a.plan.grade === grade && a.x.sub === sub,
      );
      const mapped = unique(
        t.schools.flatMap((sc) => schoolVersions(t, sc, grade, sub, today)),
      );
      const applicable = books.filter(
        (b) =>
          b.grade === grade &&
          b.sub === sub &&
          (!mapped.length ||
            mapped.includes(b.ver) ||
            matches.some((a) => a.x.ver === b.ver)),
      );
      const versions = unique(applicable.map((b) => b.ver)).map((ver) => {
        const items = applicable
          .filter((b) => b.ver === ver)
          .flatMap((b) => b.items)
          .filter((x) => [phases[p], "跨階段"].includes(x.phase));
        return version(
          t,
          p,
          today,
          grade,
          sub,
          ver,
          items,
          { ...calendar, fixed },
          matches.filter((a) => a.x.ver === ver),
        );
      });
      all.push(...versions);
      children.push(summarize(grade, versions, versions));
    }
    return summarize(sub, all, children);
  });
  return {
    rows,
    flex: span(calendars.filter((c) => c.valid).map((c) => c.flex)),
  };
}
