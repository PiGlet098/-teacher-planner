import assert from "node:assert/strict";
import {
  term,
  migrate,
  syncLinks,
  status,
  assessmentId,
  cycleAt,
  schoolVersions,
  versionSchools,
} from "./model.ts";
const t = term(undefined, true);
const db = migrate({ terms: [t] });
const sc = t.schools[0],
  grade = "五年級",
  sub = "數學",
  date = "2027-03-11",
  ver = "翰林";
sc.versions[grade + sub] = { ver: "康軒" };
sc.versions[grade + "國語"] = { ver: "南一" };
t.roster = [
  { id: "P", grade, school: sc.id, versions: { 數學: ver }, from: date },
];
assert.deepEqual(schoolVersions(t, sc, grade, sub, date), [ver]);
assert.deepEqual(schoolVersions(t, sc, grade, "國語", date), ["南一"]);
assert.deepEqual(versionSchools(t, grade, sub, ver, date), [sc]);
const q = {
  id: "Q",
  quick: { name: "第8回", sub, ver, from: "12", to: "13" },
  p: 0,
  grade,
  school: sc.id,
  date,
};
t.plans = [q];
syncLinks(t);
assert.equal(assessmentId(q), "quick:Q");
const book = {
  id: "B",
  sub,
  grade,
  ver,
  items: [
    { num: "8", phase: "期中", id: "R", from: "12", to: "13", kind: "一般" },
  ],
};
t.books = [book, { ...book, id: "C", items: [{ ...book.items[0], id: "S" }] }];
syncLinks(t);
assert.equal(assessmentId(q), "quick:Q");
t.books[1].items[0].phase = "期末";
syncLinks(t);
assert.equal(assessmentId(q), "R");
assert.equal(status(t.plans, "R"), 1);
assert.equal(status(t.plans, "S"), 0);
const copy = migrate(JSON.parse(JSON.stringify(db))).terms.find(
  (a) => a.id === t.id,
);
assert.equal(assessmentId(copy.plans[0]), "R");
assert.equal(copy.plans[0].quick.name, "第8回");
assert.equal(cycleAt(t, grade, date), 0);
assert.equal(cycleAt(t, grade, "2027-05-01"), 1);
t.cycles = { 1: { from: "2027-03-10", to: "2027-04-20" } };
assert.equal(cycleAt(t, grade, date), 1);
assert.equal(q.p, 0);
console.log("links passed");
