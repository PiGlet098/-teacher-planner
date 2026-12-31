import { grades, types, studentVersion, assessmentId } from "./model";
export const stages = [
  "尚未繳交",
  "尚未寫完",
  "待批改",
  "待訂正",
  "已完成",
  "免寫",
  "請假或延期",
  "不用寫",
];
export const codePattern = /^[A-Z]{0,3}[0-9]{1,6}$/;
export const closed = (x) => [4, 5, 7].includes(x.state);
export const canRedeem = (p, y) => y?.kind === "一般" && (p?.redeem ?? true);
export const tracked = (t, id) =>
  Object.values<any>(t.register || {}).some((x) => x.plan === id && x.changed);
export const label = (x) => (x.num ? "第" + x.num + "回" : x.name);
export const pages = (x) => (x.from ? "P." + x.from + "–" + x.to : "");
export const groupKey = (x) =>
  JSON.stringify([
    x.term,
    x.grade,
    x.sub,
    x.ver,
    x.book,
    x.num || x.name,
    x.from,
    x.to,
    x.kind,
    x.answer,
  ]);
export function catalog(t) {
  return t.books.flatMap((b) =>
    b.items.map((x) => ({
      ...x,
      book: b.id,
      title: b.title,
      grade: b.grade,
      sub: b.sub,
      ver: b.ver,
      answer: x.answer || b.answer || "",
    })),
  );
}
export function snapshot(x) {
  const { book, title, sub, ver, num, name, from, to, kind, answer, test } = x;
  return { book, title, sub, ver, num, name, from, to, kind, answer, test };
}
// No fabricated individual completions from the legacy class-level done flag.
export const sheetId = (cycle, person, item) =>
  "sheet:" + JSON.stringify([cycle, person, item]);
export function collect(t, day) {
  const items = new Map<string, any>(catalog(t).map((x) => [x.id, x]));
  const current = t.plans
    .filter((p) => p.date <= day)
    .map((p) => ({
      p,
      y: p.quick || items.get(p.item),
      sc: t.schools.find((a) => a.id === p.school),
    }));
  const plans = new Map<string, any>(current.map(({ p }) => [p.id, p]));
  const entries = new Map<string, any>();
  const unresolved = new Set<string>();
  const key = (p, y) => [p.school, p.grade, p.date, y.sub].join("|");
  const versions = new Map<string, Set<string>>();
  for (const { p, y } of current)
    if (y && y.kind !== "排除") {
      const k = key(p, y);
      if (!versions.has(k)) versions.set(k, new Set());
      versions.get(k)!.add(y.ver);
    }
  for (const row of Object.values<any>(t.register || {})) {
    if (
      row.changed ||
      (!row.weekDerived &&
        row.date < day &&
        plans.get(row.plan)?.date === row.date)
    )
      entries.set(row.id, row);
  }
  for (const { p, y, sc } of current) {
    if (!sc || !y || y.kind === "排除") continue;
    const k = key(p, y);
    for (const person of t.roster || []) {
      if (
        person.school !== p.school ||
        person.grade !== p.grade ||
        p.date < person.from ||
        (person.until && p.date >= person.until)
      )
        continue;
      const id = p.id + ":" + person.id;
      const prior = entries.get(sheetId(p.p, person.id, assessmentId(p)));
      if (entries.has(id) || prior?.plan === p.id) continue;
      const ver = studentVersion(person, sc, y.sub);
      if (
        !ver &&
        (person.versions?.[y.sub] === null || versions.get(k)!.size > 1)
      ) {
        if (p.date === day) unresolved.add(person.code);
        continue;
      }
      if (ver && ver !== y.ver) continue;
      // Reuse a mark entered from the catalog before a common plan existed.
      if (
        prior &&
        !prior.plan &&
        !p.personal?.some((e) => e.person === person.id && e.mode !== "extra")
      ) {
        entries.set(prior.id, { ...prior, plan: p.id, date: p.date });
        continue;
      }
      entries.set(id, {
        id,
        term: t.id,
        school: p.school,
        schoolName: sc.name,
        grade: p.grade,
        plan: p.id,
        cycle: p.p,
        assessment: assessmentId(p),
        person: person.id,
        code: person.code,
        date: p.date,
        state: 0,
        ...snapshot(y),
      });
    }
  }
  for (const row of [...entries.values()]) {
    const plan = plans.get(row.plan);
    if (!plan || row.extra) continue;
    for (const ex of plan.personal || []) {
      if (ex.person !== row.person) continue;
      const extra = ex.mode === "extra",
        id = extra ? row.id + ":" + ex.id : row.id;
      if (entries.get(id)?.changed) continue;
      const alt = items.get(ex.item);
      if (!alt && ex.mode !== "skip") continue;
      entries.set(id, {
        ...row,
        ...(alt ? snapshot(alt) : {}),
        id,
        extra,
        weekDerived: true,
        originalItem: assessmentId(plan),
        adjustedItem: ex.item,
        redeem: !!ex.redeem,
        state: alt ? 0 : 7,
        changed: undefined,
      });
    }
  }
  const rows = Array.from(entries.values()).map((row) => {
    const parent = plans.get(row.plan);
    const latest = items.get(
      row.adjustedItem || (parent && assessmentId(parent)),
    );
    if (latest) return { ...row, answer: latest.answer };
    const q = plans.get(row.plan)?.quick;
    return q && !row.adjustedItem ? { ...row, answer: q.answer } : row;
  });
  return {
    rows,
    unresolved,
    current: current.filter(({ p }) => p.date === day),
  };
}
export function retainPast(db, day) {
  for (const t of db.terms) {
    if (!t.roster?.length && !t.register) continue;
    t.register = Object.fromEntries(
      collect(t, day)
        .rows.filter((x) => x.changed || x.date < day)
        .map((x) => [x.id, x]),
    );
  }
}
export function applyBatch(db, rows, patch, date) {
  if (!rows.length) return;
  const changes = rows.map((row) => {
    const t = db.terms.find((a) => a.id === row.term);
    const value = { ...row, ...patch, changed: date };
    if (value.state === 4 && row.state === 3) value.corrected = true;
    if (value.state !== 4) delete value.corrected;
    if (
      value.state === 5 &&
      !canRedeem(
        row.weekDerived ? row : t.plans.find((p) => p.id === row.plan),
        value,
      )
    )
      throw Error("這份評量未開放點數兌換。");
    return { t, id: row.id, value, before: t.register?.[row.id] || null };
  });
  db.lastBatch = changes.map(({ t, id, before }) => ({
    term: t.id,
    id,
    before,
  }));
  for (const { t, id, value } of changes) {
    t.register ??= {};
    t.register[id] = value;
  }
}
export function undo(db) {
  for (const { id, term, before } of db.lastBatch || []) {
    const t = db.terms.find((a) => a.id === term);
    if (!t?.register) continue;
    if (before) t.register[id] = before;
    else delete t.register[id];
  }
  delete db.lastBatch;
}
export function validRegister(t) {
  return (
    (!t.roster ||
      (Array.isArray(t.roster) &&
        t.roster.every(
          (a) =>
            a.id &&
            codePattern.test(a.code) &&
            (a.name == null || typeof a.name === "string") &&
            a.versions &&
            grades.includes(a.grade),
        ))) &&
    (!t.register ||
      Object.entries<any>(t.register).every(
        ([id, x]) =>
          x.id === id &&
          x.term === t.id &&
          codePattern.test(x.code) &&
          grades.includes(x.grade) &&
          Number.isInteger(x.state) &&
          !!stages[x.state] &&
          types.includes(x.kind) &&
          !(x.kind === "必寫" && x.state === 5),
      ))
  );
}
