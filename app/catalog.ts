import { phases, semesterStats } from "./model";
export const categories = ["必寫", "一般", "選寫・弱點加強", "選寫・進階練習"];
export const catalogKinds = [...categories, "選寫", "排除"];
export const category = (x) =>
  x.kind === "選寫" && categories.slice(2).includes(x.elective)
    ? x.elective
    : x.kind;
export function classify(x, value) {
  x.kind = categories.slice(2).includes(value) ? "選寫" : value;
  if (x.kind === "選寫" && value !== "選寫") x.elective = value;
  else delete x.elective;
}
export function normalizeKind(v) {
  const label = v.replace(/^選寫[・·．、\s]*/, "");
  return ["弱點加強", "進階練習"].includes(label) ? "選寫・" + label : v;
}
export const roundPattern = /^(?:[1-9]\d*|[UL][1-9]\d*-[1-9]\d*)$/;
export const orderRounds = (a, b) =>
  String(a.num).localeCompare(String(b.num), "en", { numeric: true });
export const groupKey = (b) => JSON.stringify([b.grade, b.sub, b.ver]);
export const inPhase = (x, v) => !v || x.phase === v || x.phase === "跨階段";
const targets = {
  國語: [30, 40, 20, 10],
  數學: [35, 35, 15, 15],
  社會: [25, 45, 25, 5],
  自然: [25, 40, 25, 10],
};
export function analysis(t, b, p) {
  const list = t.books
    .filter((y) => groupKey(b) === groupKey(y))
    .flatMap((y) => y.items)
    .filter((x) => x.kind !== "排除" && inPhase(x, phases[p]));
  const total = list.length;
  const rows = catalogKinds.slice(0, -1).map((v, i) => {
    const count = list.filter((x) => category(x) === v).length;
    return {
      v,
      count,
      pct: total ? +((100 * count) / total).toFixed(1) : 0,
      target: targets[b.sub]?.[i],
    };
  });
  const stats = semesterStats(t, p, b.grade),
    days = stats.days.length ? stats.counts[b.sub] : undefined;
  const rate = ["社會", "自然"].includes(b.sub) ? 2 : 1;
  const capacity = days == null ? null : days * rate;
  return {
    rows,
    total,
    days,
    rate,
    capacity,
    remaining: capacity == null ? null : capacity - rows[0].count,
    high: total > 0 && rows[0].count * 5 >= total * 2,
  };
}
