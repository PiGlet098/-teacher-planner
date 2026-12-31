/// <reference path="./css.d.ts" />
import Progress from "./Progress";
import RegisterSheet from "./RegisterSheet";
import CatalogSummary from "./CatalogSummary";
import {
  catalogKinds,
  categories,
  category,
  classify,
  normalizeKind,
  roundPattern,
  orderRounds,
  groupKey as catalogKey,
  inPhase,
} from "./catalog";
import Week from "./Week";
import { canRedeem } from "./register";
import React, { Fragment } from "react";
import { createRoot } from "react-dom/client";
import { get, update } from "idb-keyval";
import Papa from "papaparse";
import {
  ClipboardCheck,
  History,
  LayoutGrid,
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  Columns3,
  BookOpen,
  ChartNoAxesColumn,
  Settings2,
  Database,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  School,
  GraduationCap,
  CalendarRange,
  Plus,
  X,
  Printer,
  Presentation,
  Check,
  PencilLine,
  ArrowRight,
  Settings,
  Download,
  Upload,
} from "lucide-react";
import {
  subjects,
  grades,
  phases,
  types,
  week,
  uid,
  iso,
  add,
  wd,
  monday,
  md,
  range,
  school,
  term,
  period,
  slot,
  stats,
  status,
  capacity,
  readingDay,
} from "./model";
import "./style.css";
import "./desk.css";
import { Semester } from "./Semester";
import {
  planBounds,
  planDay,
  cycleFor,
  manualSubject,
  setSubject as updateSubject,
} from "./model";
import { Desk, work, resetDesk, Roster, saveRoster, answerLink } from "./desk";
import { tracked, validRegister, retainPast } from "./register";
import {
  migrate,
  initTerm,
  locate,
  limit,
  syncLinks,
  assessmentId,
  versionSchools,
  schoolVersions,
  cycleAt,
  courses,
  nextDate,
  rank,
  defaultLimits,
} from "./model";
import { Stamp, priority, version, monthName } from "./widgets";
import { PrintMark, PaperCut } from "./PrintArt";
import "./printArt.css";
const localDate = () =>
  iso(new Date(Date.now() - new Date().getTimezoneOffset() * 60000));
let today = localDate();
let db: any = (await get("planner")) || {
  version: 1,
  terms: [term(undefined, true)],
};
migrate(db);
let combine = false,
  everyone = false,
  wGrade = "全部年級",
  wSub = "全部科目",
  wVer = "全部版本";
let verified = localStorage.getItem("planner-verified") || "";
let lastBackup = localStorage.getItem("planner-backup-date") || "尚未備份";
let ti = 0,
  si = 0,
  g =
    grades.find((v) => v === localStorage.getItem("planner-grade")) ||
    grades[0],
  p = 0,
  page = 7,
  mode = 0,
  date = "",
  modal = "",
  draft: any = {},
  filter = ["", "", "", "", "", ""],
  selected = new Set(),
  rows: any[] = [],
  saved = "已自動儲存",
  revision = db.revision,
  sequence = 0,
  writes = Promise.resolve();
const collapsed = new Set<string>();
let deskView = false;
let weekOffset = 0;
function locateToday() {
  weekOffset = 0;
  const name = db.terms[ti]?.schools[si]?.name;
  today = localDate();
  ({ ti, si } = locate(db, today, name));
  p = cycleAt(db.terms[ti], g, today);
  date = today;
  mode = 0;
  selected.clear();
  filter.fill("");
}
locateToday();
const root = createRoot(document.getElementById("root")!),
  render = () => {
    const form = document.querySelector("form");
    const top = form?.scrollTop;
    const title = form?.querySelector("h2")?.textContent;
    root.render(<App key={uid()} />);
    if (top && title === modal)
      requestAnimationFrame(() => {
        const el = document.querySelector("form");
        if (el && title === modal) el.scrollTop = top;
      });
  },
  open = (m = "", obj: any = {}) => {
    modal = m;
    draft = structuredClone(obj);
    render();
  },
  save = () => persist(true),
  persist = (refresh) => {
    db.terms.forEach(syncLinks);
    retainPast(db, today);
    saved = "儲存中";
    const ticket = ++sequence,
      snapshot = structuredClone(db);
    writes = writes.then(async () => {
      const conflict = new Error(
        "另一個分頁已更新資料。此分頁的變動尚未儲存，請先下載備份再重新整理。",
      );
      try {
        snapshot.revision = uid();
        await update("planner", (current) => {
          if (current?.revision !== revision) throw conflict;
          return snapshot;
        });
        revision = db.revision = snapshot.revision;
        if (ticket === sequence) saved = "已自動儲存";
      } catch (e) {
        if (ticket === sequence) {
          saved = "未儲存，請備份";
          alert(e === conflict ? conflict.message : "儲存失敗，請立即匯出備份");
        }
      }
      document.querySelector("#saved")?.replaceChildren(saved);
    });
    if (refresh) open();
  };
function select(value, options, change, icon?: any) {
  return (
    <span className="select">
      {icon}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      <ChevronDown size={14} />
    </span>
  );
}
function tabs(options, i, fn) {
  return (
    <div className="tabs">
      {options.map((x, j) => (
        <button
          key={j}
          aria-pressed={i === j}
          className={i === j ? "active" : ""}
          onClick={() => fn(j)}
        >
          {x}
        </button>
      ))}
    </div>
  );
}
function badge(v) {
  return (
    v && (
      <b
        title={v}
        data-sub={v}
        className={
          "inkSubject tag c" + [...subjects, "休假", "考試", "停排"].indexOf(v)
        }
      >
        {v === "複習" ? "複" : v[0]}
      </b>
    )
  );
}
function field(label, o, k, type: any = "text", required = false) {
  return (
    <label>
      {label}
      {Array.isArray(type) ? (
        <select
          aria-label={label}
          defaultValue={o[k]}
          onChange={(e) => (o[k] = e.target.value)}
        >
          {type.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : (
        <input
          type={type}
          min={type === "number" ? 1 : undefined}
          required={required}
          defaultValue={o[k]}
          onChange={(e) => (o[k] = e.target.value.trim())}
        />
      )}
    </label>
  );
}
function download(name, data) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([typeof data === "string" ? data : JSON.stringify(data, null, 2)]),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
const keys = [
    "grade",
    "sub",
    "ver",
    "title",
    "num",
    "unit",
    "name",
    "test",
    "from",
    "to",
    "phase",
    "kind",
    "note",
  ],
  headers =
    "年級 科目 課本版本 教材名稱 回數 單元編號 單元名稱 評量名稱 起始頁 結束頁 階段 分類 備註".split(
      " ",
    ),
  choices = [
    grades,
    subjects.slice(0, 4).concat("閱讀"),
    null,
    null,
    "text",
    null,
    null,
    null,
    "number",
    "number",
    [...phases, "跨階段"],
    catalogKinds,
  ];
const record = (x) =>
  Object.fromEntries(
    keys.map((k, i) => [headers[i], k === "kind" ? category(x) : x[k] || ""]),
  );
const bookKey = (x) => JSON.stringify(keys.slice(0, 4).map((k) => x[k])),
  valid = (x) =>
    keys.every(
      (k, i) =>
        i === 12 ||
        (!!x[k] &&
          (Array.isArray(choices[i])
            ? choices[i].includes(x[k])
            : choices[i] === "number"
              ? /^[1-9]\d*$/.test(x[k])
              : true)),
    ) &&
    roundPattern.test(x.num) &&
    +x.from <= +x.to;
function refreshDay() {
  if (localDate() !== today && !modal) {
    const follow = date === today;
    today = localDate();
    if (follow || page === 7) locateToday();
    render();
  }
}
window.addEventListener("focus", refreshDay);
setInterval(refreshDay, 60000);
window.addEventListener("beforeunload", (e) => {
  if (saved !== "已自動儲存") {
    e.preventDefault();
    e.returnValue = true;
  }
});
function App() {
  const semester = page === 0 && mode === 1;
  let t = db.terms[ti],
    s = t.schools[si],
    { start, end, last } = period(s, g, p),
    ready = start && end && start < end;
  if (!date)
    date =
      ready && today >= start && today <= (last || end)
        ? today
        : ready
          ? add(
              start,
              Math.min(
                28,
                Math.floor((+new Date(end) - +new Date(start)) / 172800000),
              ),
            )
          : start || s.dates[0] || today;
  function applies(sc, x, day = date) {
    const choices = schoolVersions(t, sc, x.grade, x.sub, day);
    return !choices.length || choices.includes(x.ver);
  }
  let { all, left, count } = stats(t, s, g, p, today),
    days = range(monday(date), add(monday(date), 4)),
    sub = (d) => {
      if (page === 1 && everyone) {
        const grade = wGrade === "全部年級" ? g : wGrade;
        const b = planBounds(t, p, grade);
        if (d >= b.from && b.from && d <= b.to) {
          const day = planDay(t, p, grade, d, b);
          return {
            sub: day.sub || undefined,
            label: day.special || day.type || "",
          };
        }
      }
      return slot(t, s, g, p, d);
    },
    books = t.books,
    items = books.flatMap((b) =>
      b.items.map((x) => ({ ...b, ...x, book: b.id })),
    ),
    itemMap = new Map<string, any>(items.map((a) => [a.id, a])),
    lookup = (x) => x.quick || itemMap.get(x.item),
    isWeek =
      page === 1 ||
      (page === 0 && mode === 2) ||
      ([5, 7].includes(page) && modal === "黑板"),
    across = isWeek && everyone,
    schools = across ? t.schools : [s],
    schoolOf = (x) => t.schools.find((a) => a.id === x.school),
    bySchool = (a, cycle = p) =>
      t.plans.filter((x) => x.school === a.id && x.p === cycle),
    plans = t.plans.filter(
      (x) =>
        (x.p === p || ([5, 7].includes(page) && modal === "黑板")) &&
        (across || x.school === s.id) &&
        (!isWeek ||
          ((wGrade === "全部年級" || wGrade === x.grade) &&
            (wSub === "全部科目" || lookup(x)?.sub === wSub) &&
            (wVer === "全部版本" || lookup(x)?.ver === wVer))),
    ),
    mine = bySchool(s).filter((x) => x.grade === g),
    quick = mine.filter((x) => x.quick && !x.linkedItem),
    allowed = (a, gr, d) =>
      subjects.includes(slot(t, a, gr, cycleAt(t, gr, d), d).sub),
    weekGrades = grades.filter((gr) => wGrade === "全部年級" || wGrade === gr),
    expired = end && today > (last || end),
    inExam = end && today >= end && !expired,
    upperSix = p && !s.upper && g === grades[3],
    calendarStatus = expired ? "考試已結束" : inExam ? "考試進行中" : "",
    dayMatrix = (
      <div
        className="dayMatrix"
        title={"剩餘有效評量日 · " + left.length + " 天"}
      >
        {week.slice(0, 5).map((v, i) => (
          <div key={v}>
            <b>{ready ? left.filter((d) => wd(d) === i).length : "–"}</b>
            <small>{v}</small>
          </div>
        ))}
      </div>
    ),
    eligible = (x, cycle = p) =>
      x.kind !== "排除" && [phases[cycle], "跨階段"].includes(x.phase),
    on = (d, gr = g) => plans.filter((x) => x.grade === gr && x.date === d);
  function reset() {
    date = "";
    selected.clear();
    filter = filter.map(() => "");
    open();
  }
  function home() {
    const list = items.filter(
      (x) =>
        x.grade === g &&
        applies(s, x) &&
        eligible(x) &&
        types.slice(0, 2).includes(x.kind),
    );
    const executed = new Set(mine.filter((x) => x.done).map(assessmentId));
    const completed = (xs) => xs.filter((x) => executed.has(x.id)).length;
    const done = completed(list),
      ratio = list.length ? done / list.length : 0;
    const first = date.slice(0, 7) + "-01",
      lastDay = add(add(first, 32).slice(0, 7) + "-01", -1);
    const title = (label, i) => (
      <div className="widgetTitle">
        <h2>{label}</h2>
        <button
          className="jump"
          title="進度總覽"
          aria-label={label + "，查看進度總覽"}
          onClick={() => go(i)}
        >
          <ArrowUpRight />
        </button>
      </div>
    );
    const exam = upperSix ? "畢業考" : phases[p] + "考";
    const countdown = end
      ? Math.max(0, Math.round((+new Date(end) - +new Date(today)) / 86400000))
      : "—";
    return (
      <div className="home">
        <section className="widget pocket">
          <div className="widgetTitle">
            <button className="monthword" onClick={() => go(0)}>
              {monthName(date)} <small>{date.slice(0, 4)}</small>
            </button>
            <div className="row">
              <button aria-label="上個月" onClick={() => shift(-1)}>
                <ChevronLeft />
              </button>
              <button aria-label="下個月" onClick={() => shift(1)}>
                <ChevronRight />
              </button>
            </div>
          </div>
          <div className="pocketGrid">
            {week.map((w) => (
              <small key={w}>{w}</small>
            ))}
            {range(monday(first), lastDay).map((d) =>
              d < first ? (
                <span key={d} />
              ) : (
                <button
                  key={d}
                  title={d + " " + (sub(d).label || sub(d).sub || "")}
                  className={
                    (d === date ? "chosen " : "") +
                    (d === today ? "now " : "") +
                    (sub(d).sub === "考試" ? "exam " : "") +
                    (on(d).length ? "booked" : "")
                  }
                  onClick={() => {
                    date = d;
                    go(0);
                  }}
                >
                  {+d.slice(8)}
                </button>
              ),
            )}
          </div>
        </section>
        <section className="widget countdown">
          <div className="widgetTitle">
            <h2>
              <PrintMark type="burst" />
              {exam}倒數
            </h2>
            <button
              aria-label="設定考程"
              className="jump"
              onClick={() => open("學期設定", s)}
            >
              <Settings2 />
            </button>
          </div>
          <div className="countFace">
            <div>
              {calendarStatus ? (
                <h3>{calendarStatus}</h3>
              ) : (
                <div className="digits">
                  {countdown}
                  <small>天</small>
                </div>
              )}
              <p>
                {end
                  ? end.replaceAll("-", ".") +
                    (last && last !== end
                      ? " – " + last.slice(5).replace("-", ".")
                      : "")
                  : "考程未定"}
                {s.tentative ? " 暫定" : ""}
              </p>
            </div>
          </div>
          {dayMatrix}
          <div className="remaining">
            <CalendarCheck />
            剩餘評量日<strong>{ready ? left.length : "—"}</strong>天
          </div>
        </section>
        <section className="widget total">
          {title("評量總進度", 3)}
          {!list.length ? (
            <div className="noCatalog">
              <PrintMark type="leaves" />
              <h3>
                {items.some(
                  (x) => x.grade === g && eligible(x) && applies(s, x),
                )
                  ? "無必寫或一般評量"
                  : "未建立目錄"}
              </h3>
              <p>
                簡易評量 · 已執行 {quick.filter((x) => x.done).length}{" "}
                回，待執行 {quick.filter((x) => !x.done).length} 回
              </p>
              <button className="outline" onClick={() => go(2)}>
                建立或匯入目錄 <ArrowRight />
              </button>
            </div>
          ) : (
            <>
              <div className="totalNumbers">
                <strong>
                  {Math.round(ratio * 100)}
                  <small>%</small>
                </strong>
                <span>
                  已執行 {done} / {list.length} 回
                </span>
              </div>
              <div className="matrix" aria-hidden="true">
                {Array.from({ length: 40 }, (_, i) => (
                  <i
                    className={i < Math.round(ratio * 40) ? "filled" : ""}
                    key={i}
                  />
                ))}
              </div>
              <div className="split">
                {types.slice(0, 2).map((k) => {
                  const a = list.filter((x) => x.kind === k);
                  return (
                    <span key={k}>
                      {priority(k)}　{completed(a)} / {a.length}
                    </span>
                  );
                })}
              </div>
              {quick.length > 0 && (
                <small>僅統計目錄 · 另有簡易評量 {quick.length} 回</small>
              )}
            </>
          )}
        </section>
        <section className="widget five">
          <div className="widgetTitle">
            <h2>
              {days.includes(today) || monday(today) === days[0]
                ? "本週計畫"
                : "週計畫"}
              <small>
                {md(days[0])} – {md(days[4])}
              </small>
            </h2>
            <div className="row">
              <button
                aria-label="上一週"
                onClick={() => {
                  date = add(date, -7);
                  render();
                }}
              >
                <ChevronLeft />
              </button>
              <button
                aria-label="下一週"
                onClick={() => {
                  date = add(date, 7);
                  render();
                }}
              >
                <ChevronRight />
              </button>
              <button
                className="jump"
                aria-label="編輯週計畫"
                onClick={() => go(1)}
              >
                <ArrowUpRight />
              </button>
            </div>
          </div>
          <div className="fiveDays">
            {days.map((d) => {
              const a = on(d),
                { sub: v, label } = sub(d),
                actual = Array.from(
                  new Set<string>(
                    a.map(
                      (x) =>
                        lookup(x)?.sub ||
                        (x.custom === "閱讀評量" ? "閱讀" : x.custom),
                    ),
                  ),
                );
              const subject = actual[0] || v;
              return (
                <button
                  key={d}
                  className={
                    (d === today ? "currentDay " : "") +
                    (d === date ? "selectedDay" : "")
                  }
                  onClick={() => {
                    date = d;
                    if (a.length || !subjects.includes(v)) go(1);
                    else task(d, g);
                  }}
                >
                  <span>
                    週{week[wd(d)]} <b>{+d.slice(8)}</b>
                  </span>
                  <Stamp subject={subject} />
                  <small>
                    {a.length
                      ? a.every((x) => x.done)
                        ? "✓ 已執行"
                        : "已排 " + a.length + " 項"
                      : label || (v === "彈性" ? "彈性安排" : v || "區間外")}
                  </small>
                </button>
              );
            })}
          </div>
        </section>
        <section className="widget courses">
          {title("各科進度", 3)}
          {["國語", "數學", "自然", "社會", "閱讀"]
            .filter((v) => v !== "閱讀" || list.some((x) => x.sub === v))
            .map((v) => {
              const a = list.filter((x) => x.sub === v),
                n = completed(a);
              return (
                <div className="meter" key={v}>
                  <Stamp subject={v} />
                  {v}
                  <progress value={n} max={a.length || 1} />
                  <span>{a.length ? n + " / " + a.length : "—"}</span>
                </div>
              );
            })}
        </section>
      </div>
    );
  }
  function changePhase(i) {
    p = i;
    reset();
  }
  function go(i, view = 0) {
    deskView = false;
    if (i === 5 || i === 7) {
      locateToday();
      work.mode = -1;
      work.focus = "";
    }
    if (i === 1 && [5, 7].includes(page)) {
      locateToday();
      everyone = true;
      wGrade = "全部年級";
      wSub = "全部科目";
      wVer = "全部版本";
    }
    page = i;
    mode = view;
    window.scrollTo(0, 0);
    open();
  }
  function shift(n) {
    if (page === 1 || mode === 2) date = add(date, n * 7);
    else {
      let a = new Date(date.slice(0, 7) + "-01");
      a.setUTCMonth(a.getUTCMonth() + n);
      date = iso(a);
    }
    render();
  }
  function nav(weekly = false) {
    return (
      <div className="row nav">
        <h1>
          {weekly ? (
            md(days[0]) + " – " + md(days[4])
          ) : (
            <>
              {monthName(date)}
              <small>
                {date.slice(0, 4)} 年 {+date.slice(5, 7)} 月
              </small>
            </>
          )}
        </h1>
        <button aria-label="上一期" onClick={() => shift(-1)}>
          <ChevronLeft />
        </button>
        <button aria-label="下一期" onClick={() => shift(1)}>
          <ChevronRight />
        </button>
      </div>
    );
  }
  function month(a, mini = false) {
    let first = a.slice(0, 7) + "-01",
      next = add(first, 32).slice(0, 7) + "-01",
      final = add(next, -1);
    return (
      <div key={first} className={mini ? "mini" : ""}>
        {mini && <h3>{first.slice(0, 7).replace("-", " 年 ")} 月</h3>}
        <div className="grid">
          {week.map((w, i) => (
            <strong key={i} className={i > 4 ? "off" : ""}>
              {mini ? w : "週" + w}
            </strong>
          ))}
          {range(monday(first), add(final, 6 - wd(final))).map((d) => {
            let outside = d < first || d > final,
              { sub: v, label } = outside ? {} : sub(d),
              i = wd(d),
              half =
                (i === 2 || (i === 4 && grades.indexOf(g) < 2)) &&
                subjects.includes(v);
            return (
              <button
                key={d}
                disabled={outside}
                title={d + " " + (label || v || "")}
                className={
                  "day " +
                  (outside ? "muted " : i > 4 ? "off " : "") +
                  (half ? "half " : "") +
                  (v === "休假" || v === "考試" ? "red " : "") +
                  (today === d ? "today " : "") +
                  (!outside && date === d ? "chosen " : "") +
                  (["停排", "休息日", "訂正日", "補寫日"].includes(v)
                    ? "closed"
                    : "")
                }
                onClick={() => {
                  date = d;
                  open("日期安排", {
                    ...s.events[d],
                    ...s.events[g + d],
                    sub:
                      (s.events[g + date] || s.events[date])?.sub ||
                      slot({ ...t, club: {} }, s, g, p, d).sub ||
                      "停排",
                    label: (s.events[g + date] || s.events[date])?.label || "",
                    activity: s.activities[date] || "",
                    only: !!s.events[g + d],
                  });
                }}
              >
                <span>{+d.slice(8)}</span>
                {!outside && on(d).length > 0 && (
                  <i className={on(d).every((x) => x.done) ? "complete" : ""} />
                )}
                <div>
                  {badge(v)}
                  {!mini && label && <small>{label}</small>}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  let sidebar = (
    <aside>
      <div className="hero">
        <h3>
          {calendarStatus || "距離" + (upperSix ? "畢業" : phases[p]) + "考"}
        </h3>
        {!calendarStatus && (
          <div>
            <em>
              {end
                ? Math.round((+new Date(end) - +new Date(today)) / 86400000)
                : "—"}
            </em>
            天
          </div>
        )}
        <small>
          {end
            ? end.replaceAll("-", ".") +
              (last ? " – " + last.slice(5).replace("-", ".") : "")
            : "考程尚未確認"}
          {s.tentative ? "（暫定）" : ""}
        </small>
      </div>
      <div className="summary">
        <h3>
          剩餘有效學習日{" "}
          <span>
            {ready ? left.length : "—"} <small>天</small>
          </span>
        </h3>
        <div className="weekday">
          {week.slice(0, 5).map((w, i) => (
            <div key={w}>
              週{w}
              <b>{left.filter((d) => wd(d) === i).length}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="summary">
        <h3>
          剩餘評量日
          <button
            title="修改固定課表"
            onClick={() => open("固定課表", t.schedule)}
          >
            <Settings2 />
          </button>
        </h3>
        {subjects
          .filter((v) => v !== "閱讀" || count(v))
          .map((v) => (
            <div className="line" key={v}>
              {badge(v)}
              {v === "彈性" ? "彈性安排" : v}
              <span>
                {count(v)} <small>天</small>
              </span>
            </div>
          ))}
      </div>
    </aside>
  );
  let calendar = (
    <>
      <div className="toolbar">
        {mode === 1 ? (
          <h2>
            {phases[p]}考準備期間　{md(start)} –{" "}
            {end ? md(add(end, -1)) : "未定"}
          </h2>
        ) : (
          nav(mode === 2)
        )}
      </div>
      {mode === 2 ? (
        weekly()
      ) : (
        <div className={mode === 1 ? "layout period" : "layout"}>
          <section>
            {!ready && (
              <button className="notice" onClick={() => open("學期設定", s)}>
                準備區間未定，請設定考程 <ArrowRight />
              </button>
            )}
            {mode === 0 ? (
              month(date)
            ) : (
              <div className="months">
                {Array.from(
                  new Set(range(start, last || end).map((d) => d.slice(0, 7))),
                ).map((m) => month(m, true))}
              </div>
            )}
            <div className="legend">
              <span>● 已安排</span>
              <span>✓ 已執行</span>
              {[...subjects, "考試", "休假"].map((v) => (
                <span key={v}>
                  {badge(v)}
                  {v}
                </span>
              ))}
              <span>
                <b />
                半天放學
              </span>
            </div>
          </section>
          {sidebar}
        </div>
      )}
    </>
  );
  function task(d, gr) {
    const dest = schools.find((a) => allowed(a, gr, d)) || s;
    if (!items.some((x) => x.grade === gr && eligible(x)))
      return fast(d, gr, dest);

    open("安排評量", {
      id: uid(),
      date: d,
      grade: gr,
      school: dest.id,
      p,
      subject: slot(t, dest, gr, p, d).sub || "國語",
      item: "",
      custom: "閱讀評量",
    });
  }
  function versions() {
    const map = {};
    for (const sc of t.schools)
      for (const gr of grades)
        for (const v of courses)
          map[sc.id + gr + v] = { ver: "", count: "", ...sc.versions[gr + v] };
    open("教材版本對照", { map, gr: g });
  }
  function fast(d, gr, chosen?: any) {
    const first = chosen || schools.find((a) => allowed(a, gr, d)) || s;
    const scheduled = slot(t, first, gr, cycleAt(t, gr, d), d).sub;
    const sub =
      courses.includes(wSub) && isWeek
        ? wSub
        : courses.includes(scheduled)
          ? scheduled
          : "數學";
    if (!chosen && page !== 7) {
      const version = schoolVersions(t, first, gr, sub, d)[0];
      open("選回次", {
        grade: gr,
        sub,
        date: d,
        ver: ["翰林", "康軒", "南一"].includes(version)
          ? version
          : ["翰林", "康軒", "南一"].find((v) =>
              books.some((b) => b.grade === gr && b.sub === sub && b.ver === v),
            ) || "翰林",
        item: "",
        num: "",
      });
      return;
    }
    open("快速安排", {
      date: d,
      grade: gr,
      targets: [first.id],
      quick: {
        sub,
        ver:
          schoolVersions(t, first, gr, sub, d)[0] ||
          (isWeek && wVer !== "全部版本" ? wVer : "康軒"),
        kind: "必寫",
      },
    });
  }
  function batch(d = date, gr = wGrade) {
    open("批次安排", {
      date: d,
      targets: schools.map((a) => a.id),
      ids: [],
      gr,
      sub: wSub,
    });
  }
  function move(rows, next, target) {
    if (!rows.length) return alertFalse("請選取尚未執行的評量");
    if (rows.some((x) => tracked(t, x.id)))
      return alertFalse("已有個別登記，請在紀錄中標記延期，保留原日期。");
    const dest = rows.map((x) => (next ? nextDate(t, schoolOf(x), x) : target));
    const i = rows.findIndex(
      (x, i) => x.done || !dest[i] || !allowed(schoolOf(x), x.grade, dest[i]),
    );
    if (i !== -1)
      return alertFalse(
        schoolOf(rows[i]).name +
          " · " +
          rows[i].grade +
          " 沒有可用的目標日，未移動任何安排",
      );
    rows.forEach((x, i) => {
      x.date = dest[i];
      x.p = cycleAt(t, x.grade, x.date);
    });
    date = dest[0];
    return true;
  }
  function targets(o) {
    return (
      <div>
        <h4>適用學校</h4>
        <div className="row">
          {t.schools.map((a) => (
            <label key={a.id}>
              <input
                type="checkbox"
                checked={o.targets.includes(a.id)}
                onChange={() => {
                  toggle(o.targets, a.id);
                  if (o.quick && o.targets.length === 1) {
                    const single = t.schools.find(
                      (sc) => sc.id === o.targets[0],
                    );
                    o.quick.ver =
                      schoolVersions(
                        t,
                        single,
                        o.grade,
                        o.quick.sub,
                        o.date,
                      )[0] || o.quick.ver;
                  }
                  render();
                }}
              />{" "}
              {a.name}
            </label>
          ))}
        </div>
      </div>
    );
  }
  function toggle(ids, id) {
    if (ids.includes(id)) ids.splice(ids.indexOf(id), 1);
    else ids.push(id);
  }
  function pick(label, options, value, fn) {
    return (
      <label>
        {label}
        <select
          aria-label={label}
          value={value}
          onChange={(e) => {
            fn(e.target.value);
            render();
          }}
        >
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    );
  }
  function description(x) {
    const y = lookup(x);
    return y
      ? y.sub +
          " " +
          y.ver +
          " " +
          (x.quick ? y.name : "第" + y.num + "回 " + y.name) +
          (y.from ? " P." + y.from + "–" + y.to : "")
      : x.custom;
  }
  function group(rows) {
    const grouped = new Map();
    for (const x of rows) {
      const a = schoolOf(x),
        y = lookup(x);
      const key = JSON.stringify([
        x.grade,
        x.item || x.quick || x.custom,
        canRedeem(x, lookup(x)),
        ...(page === 5
          ? []
          : [
              a.dates,
              slot(t, a, x.grade, p, x.date).sub,
              a.notes[x.grade + p + y?.sub],
              x.done,
            ]),
      ]);
      const prev = grouped.get(key);
      if (prev && !prev.some((z) => z.school === x.school)) prev.push(x);
      else grouped.set(prev ? x.id : key, [x]);
    }
    return [...grouped.values()];
  }
  function edit(x) {
    if (x.quick) open("快速安排", { ...x, targets: [x.school] });
    else open("安排評量", x);
  }
  function weekly() {
    return (
      <>
        <div className="toolbar weekTools">
          <h3>
            {across ? "全部學校" : s.name}　{phases[p]}考　{days[0].slice(0, 4)}{" "}
            年 {md(days[0])} – {md(days[4])}
          </h3>
          {page === 0 ? (
            <button className="dark" onClick={() => go(1)}>
              編輯每週計畫 <ArrowRight />
            </button>
          ) : (
            <div className="row">
              <button className="outline" onClick={() => window.print()}>
                <Printer />
                列印整週
              </button>
              <button
                className="dark"
                onClick={() =>
                  open("黑板", { date: wd(date) > 4 ? days[0] : date })
                }
              >
                <Presentation />
                黑板模式
              </button>
            </div>
          )}
        </div>
        <div className="row weekFilters">
          {across && (
            <label>
              <input
                type="checkbox"
                checked={combine}
                onChange={(e) => {
                  combine = e.target.checked;
                  render();
                }}
              />
              合併相同安排
            </label>
          )}
          {select(wSub, ["全部科目", ...courses], (v) => {
            wSub = v;
            render();
          })}
          {select(
            wVer,
            [
              "全部版本",
              ...Array.from(
                new Set([
                  "康軒",
                  "翰林",
                  "南一",
                  ...books.map((b) => b.ver),
                  ...t.plans.map((x) => x.quick?.ver).filter(Boolean),
                ]),
              ),
            ],
            (v) => {
              wVer = v;
              render();
            },
          )}
          <small>
            待執行{" "}
            {plans.filter((x) => days.includes(x.date) && !x.done).length} 筆 ·
            預設建議 1 回
          </small>
        </div>
        <div className="scroll">
          <div className="phoneDays">
            {days.map((d, i) => (
              <button
                className={wd(d) === Math.min(wd(date), 4) ? "dark" : ""}
                key={d}
                onClick={() => {
                  date = d;
                  render();
                }}
              >
                週{week[i]}
                <span>{md(d)}</span>
                {badge(sub(d).sub)}
              </button>
            ))}
          </div>
          <div className="mobileSubject">
            {md(days[Math.min(wd(date), 4)])}{" "}
            {changeSubject(days[Math.min(wd(date), 4)])}
          </div>
          <table className="weekly">
            <thead>
              <tr>
                <th>年級</th>
                {days.map((d) => (
                  <th
                    key={d}
                    className={
                      wd(d) === Math.min(wd(date), 4) ? "mobileActive" : ""
                    }
                  >
                    {md(d)} 週{week[wd(d)]}　{badge(sub(d).sub)}
                    {changeSubject(d)}
                    <small>{sub(d).label}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {weekGrades.map((gr) => (
                <tr key={gr}>
                  <th>{gr}</th>
                  {days.map((d) => {
                    let a = slot(t, s, gr, p, d);
                    const stops = schools.filter((sc) => !allowed(sc, gr, d));
                    const caps = schools
                      .filter((sc) => allowed(sc, gr, d))
                      .map((sc) => limit(t, sc, gr, p, d));

                    return (
                      <td
                        key={d}
                        className={
                          wd(d) === Math.min(wd(date), 4) ? "mobileActive" : ""
                        }
                      >
                        {across
                          ? schools
                              .filter(
                                (sc) =>
                                  slot(t, sc, gr, p, d).sub !== sub(d).sub,
                              )
                              .map((sc) => (
                                <small key={sc.id}>
                                  {sc.name} ·{" "}
                                  {slot(t, sc, gr, p, d).sub || "未開放"}
                                </small>
                              ))
                          : (a.sub !== sub(d).sub ||
                              a.label !== sub(d).label) && (
                              <small>{a.label || a.sub || "區間外"}</small>
                            )}
                        {caps.some((n) => n !== 1) && (
                          <small className="quota">
                            建議 {Array.from(new Set(caps)).join("／")} 回
                          </small>
                        )}
                        {(across && combine
                          ? group(on(d, gr))
                          : on(d, gr).map((x) => [x])
                        ).map((rows) => {
                          const x = rows[0],
                            y = lookup(x);
                          if (rows.length > 1)
                            return (
                              <div key={x.id} className="assignment joined">
                                <strong>
                                  {description(x)}
                                  {y && canRedeem(x, y) ? "（免）" : ""}
                                </strong>
                                {rows.map((z) => (
                                  <div key={z.id}>
                                    <button onClick={() => edit(z)}>
                                      {schoolOf(z).name}
                                    </button>
                                    <button
                                      onClick={() => {
                                        z.done = !z.done;
                                        save();
                                      }}
                                    >
                                      {z.done ? "已執行" : "確認執行"}
                                    </button>
                                  </div>
                                ))}
                              </div>
                            );
                          return (
                            <div
                              key={x.id}
                              className={"assignment " + (x.done ? "done" : "")}
                            >
                              {across && <small>{schoolOf(x).name}</small>}
                              {!allowed(schoolOf(x), gr, d) && (
                                <small>此日停排，請移動安排</small>
                              )}
                              <button onClick={() => edit(x)}>
                                {y ? (
                                  <span>
                                    {version(y.ver)} {y.sub}{" "}
                                    {x.quick ? y.name : "第" + y.num + "回"}
                                    {canRedeem(x, y) && "（免）"}
                                    <br />
                                    <small>
                                      {x.quick
                                        ? y.note
                                        : y.name + " · " + y.test}
                                    </small>
                                    <small>
                                      {y.title && y.title + " · "}
                                      {y.from &&
                                        "P." + y.from + "–" + y.to + " ·"}{" "}
                                      {priority(y.kind)}
                                    </small>
                                  </span>
                                ) : (
                                  x.custom
                                )}
                              </button>
                              <button
                                onClick={() => {
                                  x.done = !x.done;
                                  save();
                                }}
                              >
                                <Check size={14} />
                                {x.done ? "已執行" : "確認執行"}
                              </button>
                              {!x.done && (
                                <button
                                  className="delay"
                                  onClick={() => {
                                    if (move([x], true, null)) save();
                                  }}
                                >
                                  延至下個有效日
                                </button>
                              )}
                            </div>
                          );
                        })}
                        {stops.length < schools.length && (
                          <button
                            aria-label="安排評量"
                            className="add"
                            onClick={() => task(d, gr)}
                          >
                            <Plus />
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }
  const boardSubjects = [
    ...new Set(
      plans
        .filter((x) => x.date === draft.date)
        .map(
          (x) =>
            lookup(x)?.sub ||
            (x.custom === "閱讀評量"
              ? "閱讀"
              : x.custom === "錯題複習"
                ? x.custom
                : ""),
        )
        .filter(Boolean),
    ),
  ];
  if (modal === "黑板")
    return (
      <div className="board">
        <div className="row">
          <input
            type="date"
            value={draft.date}
            onChange={(e) => {
              draft.date = e.target.value || date;
              render();
            }}
          />

          <button aria-label="離開黑板" onClick={() => open()}>
            <X />
          </button>
          <button
            onClick={() => {
              locateToday();
              if (page !== 7) page = 1;
              open("黑板", { date: today });
            }}
          >
            今天
          </button>
        </div>
        <h1>
          {boardSubjects.join("、") ||
            (plans.some((x) => x.date === draft.date)
              ? ""
              : sub(draft.date).sub)}
          　{md(draft.date)}
        </h1>
        {grades.map(
          (gr) =>
            on(draft.date, gr).length > 0 && (
              <section key={gr}>
                <h2>{gr}</h2>
                {group(on(draft.date, gr)).map((rows) => {
                  const x = rows[0],
                    y = lookup(x);
                  return (
                    <p key={x.id}>
                      {across && page !== 5 && (
                        <small>
                          {rows.map((z) => schoolOf(z).name).join("、")}　
                        </small>
                      )}
                      {y ? (
                        <>
                          {boardSubjects.length > 1 ? y.sub + "　" : ""}
                          {y.ver}　{x.quick ? y.name : "第" + y.num + "回"}
                          {canRedeem(x, y) ? "（免）" : ""}
                          {y.from && "　P." + y.from + "–" + y.to}
                        </>
                      ) : (
                        x.custom
                      )}
                    </p>
                  );
                })}
              </section>
            ),
        )}
        {!plans.some((x) => x.date === draft.date) && "當日尚無安排"}
      </div>
    );
  function inUse(id) {
    return (
      t.plans.some(
        (a) => assessmentId(a) === id || a.personal?.some((e) => e.item === id),
      ) ||
      Object.values<any>(t.register || {}).some(
        (r) => r.assessment === id || r.adjustedItem === id,
      )
    );
  }
  function remove(b, x?) {
    let ids = x ? [x.id] : b.items.map((a) => a.id),
      linked = t.plans.filter((a) => ids.includes(a.item));
    if (
      t.plans.some(
        (a) =>
          !linked.includes(a) && a.personal?.some((e) => ids.includes(e.item)),
      )
    )
      return alert("個別任務仍在使用這回評量，請先調整每週計畫。");
    if (
      linked.length ||
      t.plans.some((a) => ids.includes(a.linkedItem)) ||
      Object.values<any>(t.register || {}).some(
        (r) =>
          ids.includes(r.assessment) ||
          ids.includes(r.adjustedItem) ||
          (r.book === b.id && (!x || String(r.num) === String(x.num))),
      )
    )
      return alert("這份教材仍有排程或登記紀錄，已保留原資料。");
    if (
      !confirm("刪除" + (x ? "此回評量" : "整本教材") + "？這項操作無法復原。")
    )
      return;
    ids.forEach((id) => selected.delete(id));
    if (x) b.items = b.items.filter((a) => a !== x);
    else t.books = books.filter((a) => a !== b);
    save();
  }
  function output(list, format) {
    let data = list.map(record);
    download(
      "教材." + format,
      format === "csv"
        ? "\ufeff" +
            Papa.unparse({
              fields: headers,
              data: data.map((x) => Object.values(x)),
            })
        : data,
    );
  }
  async function read(file) {
    if (!file) return;
    try {
      let raw = (await file.text()).replace(/^\uFEFF/, "");
      let data;
      if (file.name.toLowerCase().endsWith(".json")) data = JSON.parse(raw);
      else {
        let result = Papa.parse(raw, {
          header: true,
          skipEmptyLines: "greedy",
        });
        if (result.errors.length) throw Error();
        data = result.data;
      }
      if (!Array.isArray(data) || !data.length) throw Error();
      let seen = new Set();
      rows = data.map((r) => {
        let x = Object.fromEntries(
            keys.map((k, i) => [k, String(r[headers[i]] ?? r[k] ?? "").trim()]),
          ),
          key = bookKey(x) + x.num,
          b = books.find((a) => bookKey(a) === bookKey(x)),
          old = b?.items.find((y) => y.num === x.num);
        x.kind = normalizeKind(x.kind);
        let invalid = keys.flatMap((k, i) =>
          i === 12
            ? []
            : !x[k] ||
                (Array.isArray(choices[i]) && !choices[i].includes(x[k])) ||
                (choices[i] === "number" && !/^[1-9]\d*$/.test(x[k]))
              ? [headers[i]]
              : [],
        );
        if (!roundPattern.test(x.num)) invalid.push("回數");
        if (+x.from > +x.to) invalid.push("起訖頁順序");
        let msg = !valid(x)
          ? "欄位錯誤 · " + invalid.join("、")
          : seen.has(key)
            ? "檔內重複"
            : old
              ? "已有此回"
              : b
                ? "既有教材"
                : "新增";
        seen.add(key);
        return { x, msg };
      });
      open("匯入預覽", { action: "只新增，跳過已有回次" });
    } catch {
      alert("無法讀取，請檢查檔案格式及模板欄位");
    }
  }
  function index() {
    const groups = new Map<string, any[]>();
    for (const b of books) {
      if (
        ![b.grade, b.sub, b.ver].every((v, i) => !filter[i] || filter[i] === v)
      )
        continue;
      const list = b.items
        .filter(
          (x) =>
            inPhase(x, filter[3]) &&
            (!filter[5] || category(x) === filter[5]) &&
            keys
              .map((k) => x[k] || b[k])
              .join(" ")
              .includes(filter[4]),
        )
        .sort(orderRounds);
      if (
        !list.length &&
        (filter[5] || filter[4] || (filter[3] && b.items.length))
      )
        continue;
      const k = catalogKey(b);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push({ b, list });
    }
    const visible = [...groups.values()];
    const shown = new Set(
      visible.flatMap((group) =>
        group.flatMap(({ list }) => list.map((x) => x.id)),
      ),
    );
    for (const id of selected) if (!shown.has(id)) selected.delete(id);
    return (
      <>
        <div className="toolbar">
          <h1>
            <PrintMark type="index" />
            評量目錄
          </h1>
          <div className="row">
            <button className="outline" onClick={() => open("批次匯入與匯出")}>
              <Upload />
              匯入 / 匯出
            </button>
            <button
              className="dark"
              onClick={() =>
                open("教材資料", {
                  grade: filter[0] || g,
                  sub: filter[1] || "國語",
                  ver: filter[2] || "",
                  id: uid(),
                  items: [],
                })
              }
            >
              <Plus />
              新增教材
            </button>
          </div>
        </div>
        <div className="row filters">
          {[
            grades,
            choices[1],
            Array.from(
              new Set(["康軒", "翰林", "南一", ...books.map((x) => x.ver)]),
            ),
            choices[10],
          ].map((opts: any, i) => {
            let a = ["所有年級", "所有科目", "所有版本", "所有階段"][i];
            return (
              <React.Fragment key={i}>
                {select(filter[i] || a, [a, ...opts], (v) => {
                  filter[i] = v === a ? "" : v;
                  render();
                })}
              </React.Fragment>
            );
          })}
          {select(
            filter[5] || "所有分類",
            [
              "所有分類",
              ...categories,
              ...["選寫", "排除"].filter((v) =>
                items.some((x) => category(x) === v),
              ),
            ],
            (v) => {
              filter[5] = v === "所有分類" ? "" : v;
              render();
            },
          )}
          <input
            placeholder="搜尋教材、單元或回數"
            defaultValue={filter[4]}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                filter[4] = e.currentTarget.value;
                render();
              }
            }}
            onChange={(e) => (filter[4] = e.target.value)}
          />
          <button className="outline" onClick={render}>
            搜尋
          </button>
          {selected.size > 0 && (
            <button
              className="dark"
              onClick={() => open("批次分類", { kind: "必寫" })}
            >
              修改所選 {selected.size} 回
            </button>
          )}
        </div>
        {!visible.length && (
          <div className="empty">
            <PaperCut book />
            <h3>沒有符合的教材</h3>
            <button onClick={() => open("批次匯入與匯出")}>
              下載模板或批次匯入 <ArrowRight />
            </button>
          </div>
        )}
        {visible.map((group) => (
          <article className="catLayout" key={catalogKey(group[0].b)}>
            <div>
              {group.map(({ b, list }) => (
                <section className="catBook" key={b.id}>
                  <div className="toolbar">
                    <h3>
                      {b.grade}　{b.sub} · {version(b.ver)}　{b.title}
                    </h3>
                    <div className="row">
                      {answerLink(b.answer)}
                      <button onClick={() => open("教材資料", b)}>修改</button>
                      <button onClick={() => remove(b)}>刪除</button>
                      <button
                        className="outline"
                        onClick={() =>
                          open("評量資料", {
                            book: b.id,
                            id: uid(),
                            phase: filter[3] || phases[p],
                            kind: "必寫",
                            num: String(
                              Math.max(0, ...b.items.map((x) => +x.num || 0)) +
                                1,
                            ),
                          })
                        }
                      >
                        <Plus />
                        新增評量
                      </button>
                    </div>
                  </div>
                  {!list.length && <p>尚無評量，請新增或匯入回次。</p>}
                  {Array.from(
                    new Set<string>(list.map((x) => x.unit + "　" + x.name)),
                  ).map((u) => {
                    const unitKey = JSON.stringify([t.id, b.id, u]),
                      unitRows = list.filter(
                        (x) => x.unit + "　" + x.name === u,
                      );
                    return (
                      <details
                        key={unitKey}
                        open={!collapsed.has(unitKey)}
                        onToggle={(e) => {
                          if (e.currentTarget.open) collapsed.delete(unitKey);
                          else collapsed.add(unitKey);
                        }}
                      >
                        <summary>
                          {u}
                          <small>{unitRows.length} 回</small>
                        </summary>
                        <div className="scroll catalog">
                          <table>
                            <thead>
                              <tr>
                                {[
                                  "回數",
                                  "評量名稱",
                                  "頁數",
                                  "階段",
                                  "分類",
                                  "備註",
                                  "操作",
                                ].map((v) => (
                                  <th key={v}>{v}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {unitRows.map((x) => (
                                <tr key={x.id}>
                                  <td>
                                    <input
                                      aria-label={
                                        "選取 " + b.title + " " + x.num
                                      }
                                      type="checkbox"
                                      checked={selected.has(x.id)}
                                      onChange={() => {
                                        selected.has(x.id)
                                          ? selected.delete(x.id)
                                          : selected.add(x.id);
                                        render();
                                      }}
                                    />{" "}
                                    {/^\d+$/.test(x.num)
                                      ? "第" + x.num + "回"
                                      : x.num}
                                  </td>
                                  <td>
                                    {x.test} {answerLink(x.answer || b.answer)}
                                  </td>
                                  <td>
                                    P.{x.from}–{x.to}
                                  </td>
                                  <td>{x.phase}</td>
                                  <td>
                                    <span
                                      className="inkKind"
                                      data-kind={x.kind}
                                    >
                                      {category(x).replace("選寫・", "")}
                                    </span>
                                  </td>
                                  <td>{x.note}</td>
                                  <td>
                                    <button
                                      onClick={() =>
                                        open("評量資料", {
                                          ...x,
                                          kind: category(x),
                                          book: b.id,
                                        })
                                      }
                                    >
                                      修改
                                    </button>
                                    <button onClick={() => remove(b, x)}>
                                      刪除
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    );
                  })}
                </section>
              ))}
            </div>
            <CatalogSummary t={t} b={group[0].b} phase={filter[3]} />
          </article>
        ))}
      </>
    );
  }
  function changeSubject(d, cycle = p) {
    return (
      <button
        className="changeDay"
        title={md(d) + " 更改科目"}
        onClick={() => open("更改單日科目", { d, cycle })}
      >
        <PencilLine />
        換科
      </button>
    );
  }
  function notebook() {
    const rows = t.plans
      .filter((x) => x.date === today)
      .sort((a, b) => grades.indexOf(a.grade) - grades.indexOf(b.grade));
    const clusters = new Map<string, any[]>();
    for (const x of rows) {
      const key = JSON.stringify([
        x.grade,
        x.item || x.quick || x.custom,
        canRedeem(x, lookup(x)),
        !!x.done,
      ]);
      const group = clusters.get(key);
      if (!group) clusters.set(key, [x]);
      else if (group.some((a) => a.school === x.school))
        clusters.set(x.id, [x]);
      else group.push(x);
    }
    const grouped = [...clusters.values()];
    const pending = rows.filter((x) => !x.done);
    const done = grouped.filter((a) => a[0].done).length;
    const fixed = sub(today);
    const subject =
      [
        ...new Set(rows.map((x) => lookup(x)?.sub || x.custom).filter(Boolean)),
      ].join("、") ||
      fixed.sub ||
      fixed.label ||
      "自由安排";
    const jump = (d) => {
      go(1);
      date = d;
      p = cycleAt(t, g, d);
    };
    const dates = t.schools
      .map((sc) => ({ ...period(sc, grades[0], p), sc }))
      .filter((x) => x.end)
      .sort((a, b) => a.end.localeCompare(b.end));
    const next = dates.filter((x) => (x.last || x.end) >= today);
    const first = next[0],
      lastDay = next.at(-1)?.end;
    const span = (ns: number[]) =>
      Math.min(...ns) === Math.max(...ns)
        ? String(ns[0])
        : Math.min(...ns) + "–" + Math.max(...ns);
    const remaining =
      first && first.end > today
        ? span(
            next.map((x) =>
              Math.round((Date.parse(x.end) - Date.parse(today)) / 86400000),
            ),
          )
        : null;
    const schoolDays = next.flatMap((x) =>
      grades
        .slice(0, p && !x.sc.upper ? 3 : 4)
        .map((gr) => stats(t, x.sc, gr, p, today).left.length),
    );
    const early = dates.filter((x) => x.end < dates.at(-1).end);
    const grad = p
      ? t.schools
          .filter((sc) => !sc.upper)
          .map((sc) => period(sc, grades[3], 1).end)
          .filter(Boolean)
          .sort()[0]
      : null;
    const days = Array.from({ length: 5 }, (_, i) =>
      add(monday(today), weekOffset * 7 + i),
    );
    const shiftStrip = (n) => {
      weekOffset += n;
      render();
    };
    let startX = 0,
      startY = 0;
    return (
      <div className="todayDesk">
        <div className="dateLine">
          <div>
            <span className="folio">
              {monthName(today)} {+today.slice(8)}
            </span>
            <span className="dayWord">星期{week[wd(today)]}</span>
            <small>
              {today.slice(0, 4)} 年 {md(today)}
            </small>
          </div>
          <button className="dark" onClick={() => fast(today, g)}>
            <Plus />
            快速安排
          </button>
        </div>
        <div className="spread">
          <section className="paper daySheet">
            <div className="paperHead">
              <div className="row">
                <h2>
                  今日{(manualSubject(t, p, today) && fixed.sub) || subject}
                </h2>
                {wd(today) < 5 && changeSubject(today)}
              </div>
              <button
                onClick={() => {
                  everyone = true;
                  wGrade = "全部年級";
                  wSub = "全部科目";
                  wVer = "全部版本";
                  open("黑板", { date: today });
                }}
              >
                <Presentation />
                黑板模式
              </button>
            </div>
            {manualSubject(t, p, today) &&
              rows.length > 0 &&
              subject !== fixed.sub && (
                <small>
                  已有安排保留為 {subject}，可用「延後安排」移至下一個有效日。
                </small>
              )}
            {rows.length ? (
              <>
                {grades.map((gr) => {
                  const set = grouped.filter((a) => a[0].grade === gr);
                  return set.length ? (
                    <div className="gradeLine" key={gr}>
                      <b>{gr}</b>
                      <div>
                        {set.map((group) => {
                          const x = group[0],
                            y = lookup(x);
                          return (
                            <div className="roundLine" key={x.id}>
                              <button
                                aria-label={x.done ? "取消已執行" : "確認執行"}
                                aria-pressed={!!x.done}
                                onClick={() => {
                                  const value = !x.done;
                                  group.forEach((z) => (z.done = value));
                                  save();
                                }}
                              >
                                {x.done && <Check />}
                              </button>
                              <span>
                                {y ? (
                                  <>
                                    {y.ver}　
                                    {rows.some((a) => lookup(a)?.sub !== y.sub)
                                      ? y.sub + " "
                                      : ""}
                                    {x.quick ? y.name : "第" + y.num + "回"}
                                    {canRedeem(x, y) ? "（免）" : ""}
                                  </>
                                ) : (
                                  x.custom
                                )}
                                <small>
                                  {y?.num && y.name}
                                  {y?.from &&
                                    (y.num ? " · " : "") +
                                      "P." +
                                      y.from +
                                      "–" +
                                      y.to}
                                </small>
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ) : null;
                })}
                <div className="row finish">
                  <small>
                    已執行 {done} / {grouped.length}
                  </small>
                  {pending.length ? (
                    <>
                      <button
                        onClick={() => {
                          if (
                            confirm(
                              "將今天尚未執行的 " +
                                (grouped.length - done) +
                                " 項安排延至各自下一個有效日？",
                            ) &&
                            move(pending, true, null)
                          ) {
                            date = today;
                            save();
                          }
                        }}
                      >
                        延後安排
                      </button>
                      <button
                        className="dark"
                        onClick={() => {
                          pending.forEach((x) => (x.done = true));
                          save();
                        }}
                      >
                        <Check />
                        確認今日已執行
                      </button>
                    </>
                  ) : (
                    <b>今天已全部執行 ✦</b>
                  )}
                </div>
              </>
            ) : (
              <div className="blankDay">
                <svg viewBox="0 0 140 96" aria-hidden="true">
                  <g
                    stroke="currentColor"
                    strokeWidth="3"
                    fill="white"
                    strokeLinejoin="round"
                  >
                    <path d="M15 30Q44 19 70 35Q94 20 125 30V83Q95 75 70 89Q42 76 15 83Z" />
                    <path d="M70 35V89M25 44L55 45M25 55L55 57M25 66L45 67M85 62L112 54M85 72L105 66" />
                  </g>
                  <path d="M95 1Q95 25 72 27Q95 29 95 52Q98 29 119 27Q98 25 95 1M51 0Q51 13 38 14Q51 15 51 28Q53 15 64 14Q53 13 51 0" />
                </svg>
                <h3>今天尚未安排評量</h3>
                <button
                  className="outline"
                  onClick={() => {
                    if (!books.length) return go(2);
                    wSub = "全部科目";
                    batch(today, "全部年級");
                  }}
                >
                  {books.length ? "從評量庫安排" : "建立評量庫"} <ArrowRight />
                </button>
              </div>
            )}
            <div className="paperFoot">
              <button onClick={() => go(3)}>
                查看進度 <ArrowUpRight />
              </button>
              <button onClick={() => go(1)}>
                {rows.length ? "調整安排" : "查看週計畫"} <ArrowUpRight />
              </button>
            </div>
          </section>
          <div className="notes">
            <section className="paper bloom">
              <div>
                <button onClick={() => go(4)}>
                  {phases[p]}考 {first && md(first.end)}
                  {first && first.end !== lastDay ? "–" + md(lastDay) : ""}{" "}
                  <ArrowUpRight />
                </button>
                <h2>
                  {!dates.length
                    ? "考程未定"
                    : !first
                      ? "考試已結束"
                      : remaining === null
                        ? "考試進行中"
                        : "還有 " + span(schoolDays) + " 個上課日"}
                </h2>
                {early.map((x) => (
                  <small key={x.sc.id}>
                    {x.sc.name} {md(x.end)} 先考
                    <br />
                  </small>
                ))}
                {grad && (
                  <small>
                    六年級畢業考 {md(grad)}
                    <br />
                  </small>
                )}
                {dates.length < t.schools.length && dates.length > 0 && (
                  <small>部分考程未定</small>
                )}
              </div>
              <svg viewBox="0 0 132 132" aria-label="考前自然日倒數">
                <path
                  d={
                    Array.from({ length: 12 }, (_, i) => {
                      const point = (a, r) =>
                        [
                          66 + r * Math.cos((a * Math.PI) / 6),
                          66 + r * Math.sin((a * Math.PI) / 6),
                        ].join(" ");
                      return (
                        (i ? "" : "M" + point(-0.5, 54)) +
                        " Q" +
                        point(i, 73) +
                        " " +
                        point(i + 0.5, 54)
                      );
                    }).join("") + "Z"
                  }
                  fill="white"
                  stroke="currentColor"
                  strokeWidth="3"
                />
                <text
                  x="66"
                  y="78"
                  fontSize={(remaining?.length || 0) > 3 ? 28 : 42}
                  fontWeight="700"
                >
                  {remaining ?? "✦"}
                </text>
                {remaining !== null && (
                  <text x="66" y="101" fontSize="14">
                    天後
                  </text>
                )}
                <circle cx="66" cy="28" r="4" />
              </svg>
            </section>
            <section
              className="paper strip"
              onTouchStart={(e) => {
                startX = e.touches[0].clientX;
                startY = e.touches[0].clientY;
              }}
              onTouchEnd={(e) => {
                const dx = e.changedTouches[0].clientX - startX;
                if (
                  Math.abs(dx) > 45 &&
                  Math.abs(dx) >
                    Math.abs(e.changedTouches[0].clientY - startY) * 1.4
                )
                  shiftStrip(dx < 0 ? 1 : -1);
              }}
            >
              <div className="paperHead">
                <h2>
                  {weekOffset ? (
                    <button onClick={() => shiftStrip(-weekOffset)}>
                      回本週
                    </button>
                  ) : (
                    "本週"
                  )}
                </h2>
                <div className="row stripNav">
                  <button aria-label="上一週" onClick={() => shiftStrip(-1)}>
                    <ChevronLeft />
                  </button>
                  <button onClick={() => jump(days[0])}>
                    {md(days[0])} – {md(days[4])}
                  </button>
                  <button aria-label="下一週" onClick={() => shiftStrip(1)}>
                    <ChevronRight />
                  </button>
                </div>
              </div>
              <div>
                {days.map((d) => {
                  const preview = slot(t, s, g, cycleAt(t, g, d), d),
                    a = t.plans.filter((x) => x.date === d),
                    v = [...new Set(a.map((x) => lookup(x)?.sub || x.custom))];
                  return (
                    <button
                      key={d}
                      onClick={() => jump(d)}
                      className={d === today ? "marked" : ""}
                      title={v.join("、") || preview.label || preview.sub}
                    >
                      <small>{week[wd(d)]}</small>
                      <Stamp
                        subject={
                          (manualSubject(t, p, d) && preview.sub) ||
                          (v.length > 1 ? "多科" : v[0] || preview.sub || "休")
                        }
                      />
                      <small>{+d.slice(-2)}</small>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </div>
    );
  }
  function progress() {
    let core = items.filter(
        (x) =>
          x.grade === g && (applies(s, x) || status(mine, x.id)) && eligible(x),
      ),
      how = (x) => status(mine, x.id);
    return (
      <>
        <div className="toolbar">
          <button className="outline" onClick={() => go(3)}>
            返回進度總覽
          </button>
          <h1>各校明細</h1>
          <button
            className="outline"
            onClick={() => open("學校教學進度", s.notes)}
          >
            <PencilLine />
            學校教學進度
          </button>
        </div>
        <details className="compare">
          <summary>全部學校 · {g}排程比較</summary>
          {t.schools.map((a, i) => {
            const rows = bySchool(a).filter((x) => x.grade === g),
              cat = items.filter(
                (y) =>
                  eligible(y) &&
                  (applies(a, y) || status(rows, y.id)) &&
                  y.grade === g,
              );
            const quick = rows.filter((x) => x.quick && !x.linkedItem);
            return (
              <button
                key={a.id}
                onClick={() => {
                  si = i;
                  render();
                }}
              >
                <b>{a.name}</b>
                <span>
                  {cat.length
                    ? types
                        .slice(0, 3)
                        .map((k) => {
                          const f = cat.filter((y) => y.kind === k);
                          return (
                            k +
                            " " +
                            f.filter((y) => status(rows, y.id)).length +
                            (k === "選寫" ? " 回" : "/" + f.length)
                          );
                        })
                        .join("　")
                    : "未建立目錄"}
                </span>
                <span>未連結目錄的快速安排 {quick.length} 筆</span>
                <ArrowRight />
              </button>
            );
          })}
        </details>
        <details className="compare">
          <summary>考前容量與統計</summary>
          <article>
            <h3>
              {s.name}　{g} · {phases[p]}考容量規劃
            </h3>
            <div className="capacity">
              {[
                "全期有效日",
                "預定必寫",
                "預定一般",
                "預留閱讀日",
                "剩餘空白彈性日",
              ].map((v, i) => (
                <div key={v}>
                  {v}
                  <h2>
                    {
                      [
                        all.length,
                        ...types
                          .slice(0, 2)
                          .map(
                            (k) =>
                              core.filter((x) => x.kind === k && how(x)).length,
                          ),
                        all.filter((d) => readingDay(sub(d).sub, on(d), lookup))
                          .length,
                        left.filter(
                          (d) => sub(d).sub === "彈性" && !on(d).length,
                        ).length,
                      ][i]
                    }
                  </h2>
                </div>
              ))}
            </div>
            {!ready ? (
              "尚未設定完整考程，天數待確認"
            ) : (
              <p>
                剩餘有效日 {left.length} 天 · 建議容量{" "}
                {left.reduce((n, d) => n + limit(t, s, g, p, d), 0)}{" "}
                回（含彈性日）
              </p>
            )}
            {p === 1 && !s.dates[1] && !s.dates[7] && ready && (
              <small>
                期中日期未定，全期天數暫從開學計算，可在學期設定指定期末準備起日。
              </small>
            )}
            {core.length > 0 ? (
              <p>
                目錄已安排 {core.filter((x) => how(x) > 0).length} 回 ·
                其中待執行 {core.filter((x) => how(x) === 1).length} 回 ·
                未安排必寫{" "}
                {core.filter((x) => x.kind === "必寫" && !how(x)).length} 回
              </p>
            ) : (
              <p>本階段未建立適用目錄</p>
            )}
            {core.some((x) => x.kind === "必寫") &&
              core.every((x) => x.kind !== "必寫" || how(x) > 0) && (
                <p className="notice">✓ 本階段必寫目錄已全部安排</p>
              )}
          </article>
        </details>
        {quick.length > 0 && (
          <article>
            <h3>快速安排 · 尚未連結目錄</h3>
            {[
              ...new Set<string>(
                quick.map((x) => x.quick.sub + " · " + x.quick.ver),
              ),
            ].map((k) => {
              const set = quick
                .filter((x) => x.quick.sub + " · " + x.quick.ver === k)
                .sort((a, b) => a.date.localeCompare(b.date));
              return (
                <p key={k}>
                  <b>{k}</b>　已安排 {set.length} 筆 · 最近{" "}
                  {set.at(-1)?.quick.name}
                </p>
              );
            })}
          </article>
        )}
        {!core.length && (
          <button className="outline" onClick={() => go(2)}>
            前往評量目錄建立本階段評量 <ArrowRight />
          </button>
        )}
        {books.map((b) => {
          let list = core.filter((x) => x.book === b.id);
          if (!list.length) return null;
          const lastItem = mine
            .filter((a) => list.some((x) => assessmentId(a) === x.id))
            .sort((a, b) => a.date.localeCompare(b.date))
            .at(-1);
          const suggestion = list
            .filter((x) => !how(x))
            .sort(
              (a, b) =>
                types.indexOf(a.kind) - types.indexOf(b.kind) ||
                Number(how(b)) - Number(how(a)) ||
                orderRounds(a, b),
            )[0];
          let { pending, free, gap } = capacity(
            list,
            mine,
            left,
            b.sub,
            (d) => sub(d).sub,
            lookup,
            (d) => limit(t, s, g, p, d),
          );
          return (
            <article key={b.id}>
              <h3>
                {g}　{version(b.ver)} {b.sub} · {b.title}
              </h3>
              <p className="lastRound">
                最近安排　
                <b>
                  {lastItem
                    ? "第" +
                      list.find((x) => x.id === assessmentId(lastItem))?.num +
                      "回"
                    : "—"}
                </b>
                　
                {suggestion
                  ? "下一回建議　第" +
                    suggestion.num +
                    "回 · " +
                    suggestion.kind
                  : "已無未安排回次"}
              </p>
              <p>
                未安排必寫{" "}
                {list.filter((x) => x.kind === "必寫" && !how(x)).length} 回{" "}
                {ready && " · 剩餘固定" + b.sub + "日 " + count(b.sub) + " 天"}
              </p>
              {types.slice(0, 3).map((v, i) => {
                let a = list.filter((x) => x.kind === v),
                  n = a.filter((x) => how(x) > 0).length;
                return (
                  <p key={v}>
                    {v}已安排　{n}
                    {i !== 2 && a.length > 0 && (
                      <>
                        {" "}
                        / {a.length}　<progress max={a.length || 1} value={n} />
                      </>
                    )}{" "}
                    回
                  </p>
                );
              })}
              {ready && gap > 0 && (
                <p className="notice">
                  尚差 {gap} 個時段，可視教學進度利用彈性日。
                </p>
              )}
              <details>
                <summary>查看各回狀態</summary>
                <p>學校教學進度　{s.notes[g + p + b.sub] || "未標記"}</p>
                {ready && (
                  <p>
                    固定時段尚可用 {free} 回 · 需安排 {pending} 回 ·{" "}
                    {gap > 0 ? "不足" : "餘裕"} {Math.abs(gap)} 回
                  </p>
                )}
                <p>
                  未安排必寫　
                  {list
                    .filter((x) => !how(x) && x.kind === "必寫")
                    .map((x) => "第" + x.num + "回")
                    .join("、") || "無"}
                </p>
                <p>
                  其中待執行　
                  {list
                    .filter((x) => how(x) === 1)
                    .map((x) => "第" + x.num + "回")
                    .join("、") || "無"}
                </p>

                {list.map((x) => (
                  <p key={x.id}>
                    第{x.num}回 · {x.test}　{x.kind}　
                    {["尚未安排", "已安排", "已執行"][how(x)]}
                  </p>
                ))}
              </details>
            </article>
          );
        })}
      </>
    );
  }
  function dialog() {
    let o = draft,
      body: any,
      submit: any,
      extra: any;
    switch (modal) {
      case "更改單日科目": {
        const d = o.d,
          p = o.cycle,
          current = manualSubject(t, p, d);
        const setSubject = (v) => {
          updateSubject(t, p, d, v || undefined);
          save();
        };
        body = (
          <>
            <p>
              {md(d)}（週{week[wd(d)]}） · 全班預定科目
            </p>
            <div className="subjectGrid">
              {subjects.map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={
                    (current ??
                      cycleFor(t, p).week?.[wd(d)] ??
                      t.schedule[wd(d)]) === v
                  }
                  onClick={() => setSubject(v)}
                >
                  <Stamp subject={v} />
                  {v}
                </button>
              ))}
            </div>
            <p>只改這一天。已排評量、各校例外、假日與考試維持原設定。</p>
            {current != null && (
              <button
                type="button"
                className="outline"
                onClick={() => setSubject("")}
              >
                恢復固定課表（
                {cycleFor(t, p).week?.[wd(d)] || t.schedule[wd(d)]}）
              </button>
            )}
          </>
        );
        break;
      }
      case "匿名名單":
        body = <Roster t={t} o={o} today={today} redraw={render} />;
        submit = () => {
          db.terms.forEach(syncLinks);
          retainPast(db, today);
          return saveRoster(t, o);
        };
        break;

      case "教材版本對照": {
        body = (
          <>
            <p>{t.name} · 未指定時適用所有版本，人數選填。</p>
            {pick("年級", grades, o.gr, (v) => (o.gr = v))}
            {t.schools.map((a) => (
              <div key={a.id}>
                <h4>{a.name}</h4>
                {courses.map((v) => {
                  const entry = o.map[a.id + o.gr + v];
                  return (
                    <div className="matchrow" key={v}>
                      {v}
                      <select
                        aria-label={a.name + v}
                        value={entry.ver}
                        onChange={(e) => {
                          entry.ver = e.target.value;
                          render();
                        }}
                      >
                        <option value="">未指定</option>
                        {Array.from(
                          new Set<string>(
                            [
                              "康軒",
                              "翰林",
                              "南一",
                              ...books.map((b) => b.ver),
                              entry.ver,
                            ].filter(Boolean),
                          ),
                        ).map((k) => (
                          <option key={k}>{k}</option>
                        ))}
                      </select>
                      <input
                        type="number"
                        aria-label={a.name + v + "人數"}
                        min="0"
                        placeholder="人數"
                        defaultValue={entry.count}
                        onChange={(e) => (entry.count = e.target.value)}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </>
        );
        submit = () => {
          for (const a of t.schools)
            for (const gr of grades)
              for (const v of courses)
                a.versions[gr + v] = o.map[a.id + gr + v];
        };
        break;
      }
      case "每日容量": {
        body = (
          <>
            <p>各年級的建議回數，僅供規劃。要禁止安排請在日曆設為停排。</p>
            {grades.map((gr) => (
              <div key={gr}>
                <h4>{gr}</h4>
                <div className="pair">
                  {Object.keys(defaultLimits).map((v) => (
                    <label key={v}>
                      {v}
                      <input
                        type="number"
                        min="0"
                        required
                        defaultValue={o[gr][v]}
                        onChange={(e) => (o[gr][v] = Number(e.target.value))}
                      />
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </>
        );
        submit = () => (t.limits = o);
        break;
      }
      case "安親班日程": {
        body = (
          <>
            <p>套用至本學期全部學校。營業日仍會排除學校假日及考試日。</p>
            {field("起日", o, "date", "date", true)}
            {field("迄日（單日可留白）", o, "until", "date")}
            {field("時段類型", o, "type", [
              "依原課表",
              "營業",
              "停排",
              ...Object.keys(defaultLimits),
            ])}
            {field("說明", o, "label")}
          </>
        );
        submit = () => {
          if (o.until && (o.until < o.date || o.until > add(o.date, 366)))
            return alertFalse("請確認起迄日");
          const ds = range(o.date, o.until || o.date);
          if (
            ds.some((d) => t.club[d] || t.plans.some((x) => x.date === d)) &&
            !confirm("將變更安親日程，原週計畫會保留。確定繼續？")
          )
            return false;
          for (const d of ds)
            if (o.type === "依原課表") delete t.club[d];
            else t.club[d] = { type: o.type, label: o.label };
        };
        break;
      }
      case "選回次": {
        const list = items
          .filter(
            (x) =>
              x.grade === o.grade &&
              x.sub === o.sub &&
              x.ver === o.ver &&
              eligible(x, cycleAt(t, o.grade, o.date)),
          )
          .sort((a, b) => orderRounds(a, b));
        const chosen = list.find((x) => x.id === o.item);
        const change = (k, v) => {
          o[k] = v;
          o.item = "";
          o.num = "";
          render();
        };
        const options = (k, values) => (
          <div className="fastOptions">
            {values.map((v) => (
              <button
                type="button"
                key={v}
                aria-pressed={o[k] === v}
                onClick={() => change(k, v)}
              >
                {v}
              </button>
            ))}
          </div>
        );
        body = (
          <div className="fastForm">
            <div className="row">
              <strong>{md(o.date)}</strong>
              {select(o.sub, courses, (v) => change("sub", v))}
            </div>
            {options("grade", grades)}
            {options("ver", ["翰林", "康軒", "南一"])}
            {list.length ? (
              <label>
                回數
                <select
                  aria-label="回數"
                  value={o.item}
                  onChange={(e) => {
                    o.item = e.target.value;
                    render();
                  }}
                >
                  <option value="">選擇回數</option>
                  {list.map((x) => (
                    <option key={x.id} value={x.id}>
                      第{x.num}回 · {x.name}
                      {new Set(list.map((y) => y.book)).size > 1
                        ? " · " + x.title
                        : ""}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                {field("回數", o, "num", "number", true)}
                <small>本階段沒有適用目錄，直接填回數即可。預設必寫。</small>
              </>
            )}
            {chosen && (
              <div className="lastRound">
                <b>
                  第{chosen.num}回　{chosen.name}
                </b>
                <p>
                  {chosen.test} · P.{chosen.from}–{chosen.to} ·{" "}
                  {priority(chosen.kind)}
                </p>
              </div>
            )}
            <button
              type="button"
              className="moreEntry"
              onClick={() => {
                fast(o.date, o.grade, s);
                draft.quick.sub = o.sub;
                draft.quick.ver = o.ver;
              }}
            >
              其他安排與手動輸入 <ArrowRight />
            </button>
          </div>
        );
        submit = () => {
          if (list.length && !chosen) return alertFalse("請選擇回數");
          if (!chosen && !/^[1-9]\d*$/.test(o.num))
            return alertFalse("請輸入回數");
          const dest = versionSchools(t, o.grade, o.sub, o.ver, o.date).filter(
            (sc) => allowed(sc, o.grade, o.date),
          );
          if (!dest.length)
            return alertFalse(
              "當天沒有可安排此版本的班級，請確認日期與版本設定。",
            );
          const name = "第" + o.num + "回";
          if (
            t.plans.some(
              (x) =>
                x.p === cycleAt(t, o.grade, o.date) &&
                dest.some((a) => a.id === x.school) &&
                x.grade === o.grade &&
                (chosen
                  ? assessmentId(x) === chosen.id
                  : x.quick?.name === name &&
                    x.quick.sub === o.sub &&
                    x.quick.ver === o.ver),
            ) &&
            !confirm("這回已安排過，仍要再次安排？")
          )
            return false;
          for (const sc of dest)
            t.plans.push({
              id: uid(),
              date: o.date,
              grade: o.grade,
              school: sc.id,
              p: cycleAt(t, o.grade, o.date),
              subject: o.sub,
              done: false,
              ...(chosen
                ? { item: chosen.id }
                : {
                    quick: {
                      name,
                      sub: o.sub,
                      ver: o.ver,
                      kind: "必寫",
                      from: "",
                      to: "",
                    },
                  }),
            });
          g = o.grade;
          localStorage.setItem("planner-grade", g);
          if (!dest.includes(s)) si = t.schools.indexOf(dest[0]);
          date = o.date;
          wGrade = "全部年級";
          wSub = "全部科目";
          wVer = "全部版本";
          everyone = true;
          combine = true;
        };
        break;
      }
      case "快速安排": {
        const q = o.quick,
          prev = t.plans.find((x) => x.id === o.id);
        function prefer() {
          const a = t.schools.find((a) => o.targets.includes(a.id));
          q.ver =
            (a && schoolVersions(t, a, o.grade, q.sub, o.date)[0]) || q.ver;
        }
        body = (
          <>
            {!prev && (
              <button
                type="button"
                className="outline"
                onClick={() =>
                  open("安排評量", {
                    id: uid(),
                    date: o.date,
                    grade: o.grade,
                    school: o.targets[0] || s.id,
                    p,
                    subject: q.sub,
                    item: "",
                    custom: "閱讀評量",
                  })
                }
              >
                從目錄選取／自訂任務
              </button>
            )}
            {prev ? (
              <h3>
                {schoolOf(prev).name} · {o.grade}
              </h3>
            ) : (
              targets(o)
            )}
            <div className="pair">
              {prev
                ? null
                : pick("年級", grades, o.grade, (v) => {
                    o.grade = v;
                    prefer();
                  })}
              {pick("科目", courses, q.sub, (v) => {
                q.sub = v;
                prefer();
              })}
              {field(
                "教材版本",
                q,
                "ver",
                Array.from(
                  new Set([
                    "康軒",
                    "翰林",
                    "南一",
                    q.ver,
                    ...books.map((b) => b.ver),
                  ]),
                ),
              )}
              {field("分類", q, "kind", types.slice(0, 3))}
            </div>
            {field("單元或回次", q, "name", "text", true)}
            <div className="pair">
              {field("起始頁", q, "from", "number", !prev || !!q.to)}
              {field("結束頁", q, "to", "number", !prev || !!q.from)}
            </div>
            {field("安排日期", o, "date", "date", true)}
            {field("備註（選填）", q, "note")}
            <details>
              <summary>解答連結</summary>
              {field("解答網址", q, "answer", "url")}
            </details>
            {prev && !prev.done && (
              <button
                type="button"
                className="outline"
                onClick={() => {
                  if (move([prev], true, null)) save();
                }}
              >
                移至下一個有效日
              </button>
            )}
          </>
        );
        extra = prev && (
          <button
            type="button"
            onClick={() => {
              if (
                confirm("取消此筆安排與班級紀錄？已登記的個別狀態仍會保留。")
              ) {
                t.plans = t.plans.filter((x) => x !== prev);
                save();
              }
            }}
          >
            取消安排
          </button>
        );
        submit = () => {
          if (
            !q.name ||
            !q.ver ||
            !!q.from !== !!q.to ||
            +q.from > +q.to ||
            !o.targets.length
          )
            return alertFalse("請確認學校、名稱及頁數");
          const dest = t.schools.filter((a) => o.targets.includes(a.id));
          const invalid = dest.find((a) => !allowed(a, o.grade, o.date));
          if (invalid)
            return alertFalse(invalid.name + " 此日不可安排，請選擇有效評量日");
          if (
            dest.some((a) => !applies(a, { ...q, grade: o.grade }, o.date)) &&
            !confirm("與指定版本不同，仍要安排？")
          )
            return false;
          if (
            t.plans.some(
              (x) =>
                x.id !== o.id &&
                x.p === cycleAt(t, o.grade, o.date) &&
                o.targets.includes(x.school) &&
                x.grade === o.grade &&
                x.quick &&
                ["sub", "ver", "name", "from", "to"].every(
                  (k) => x.quick[k] === q[k],
                ),
            ) &&
            !confirm("已有相同安排，仍要複習？")
          )
            return false;
          const changed =
            prev &&
            (prev.date !== o.date ||
              ["sub", "ver", "name", "from", "to"].some(
                (k) => prev.quick[k] !== q[k],
              ));
          if (changed && tracked(t, prev.id))
            return alertFalse(
              "此安排已有個別登記，請從紀錄調整個別回次或延期。",
            );
          if (
            prev?.done &&
            changed &&
            !confirm("修改會重設本次已執行紀錄，確定？")
          )
            return false;
          for (const a of dest) {
            const row = {
              grade: o.grade,
              date: o.date,
              school: a.id,
              p: cycleAt(t, o.grade, o.date),
              quick: q,
              subject: q.sub,
              done: changed ? false : prev?.done || false,
            };
            if (prev) Object.assign(prev, row);
            else t.plans.push({ ...row, id: uid() });
          }
          if (!o.targets.includes(s.id)) si = t.schools.indexOf(dest[0]);
          date = o.date;
          g = o.grade;
          if (wGrade !== "全部年級") wGrade = g;
          wVer = "全部版本";
          wSub = "全部科目";
        };
        break;
      }
      case "批次安排": {
        const dest = t.schools.filter((a) => o.targets.includes(a.id));
        const cycle = (x) => cycleAt(t, x.grade, o.date);
        const relevant = (x) => dest.filter((a) => applies(a, x, o.date));
        const score = (x) =>
          Math.min(
            ...relevant(x).map((a) =>
              rank(x, a, cycle(x), bySchool(a, cycle(x))),
            ),
          );
        const list = items
          .filter(
            (x) =>
              eligible(x, cycle(x)) &&
              (o.gr === "全部年級" || x.grade === o.gr) &&
              (o.sub === "全部科目" || x.sub === o.sub) &&
              relevant(x).length,
          )
          .sort((a, b) => score(a) - score(b) || orderRounds(a, b));
        body = (
          <>
            {targets(o)}
            {field("安排日期", o, "date", "date", true)}
            <div className="pair">
              {pick("年級", ["全部年級", ...grades], o.gr, (v) => (o.gr = v))}
              {pick(
                "科目",
                ["全部科目", ...courses],
                o.sub,
                (v) => (o.sub = v),
              )}
            </div>
            <small>
              同日安排，僅配對適用版本。已選 {o.ids.length}{" "}
              回，切換篩選會保留選取。
            </small>
            {!list.length && "沒有符合的教材，請檢查學校或版本。"}
            {list.map((x) => (
              <label className="choice" key={x.id}>
                <input
                  type="checkbox"
                  checked={o.ids.includes(x.id)}
                  onChange={() => {
                    toggle(o.ids, x.id);
                    render();
                  }}
                />
                {x.grade} {x.sub} {x.ver} {x.title} 第{x.num}回 · {x.name}{" "}
                {priority(x.kind)}
                <small>
                  {relevant(x)
                    .map(
                      (a) =>
                        a.name +
                        (status(bySchool(a, cycle(x)), x.id) ? "（已排）" : ""),
                    )
                    .join("、")}
                </small>
              </label>
            ))}
          </>
        );
        submit = () => {
          const rows = o.ids.flatMap((id) => {
            const item = itemMap.get(id);
            if (!item || !eligible(item, cycle(item))) return [];
            return relevant(item).map((a) => ({
              id: uid(),
              grade: item.grade,
              item: id,
              subject: item.sub,
              school: a.id,
              date: o.date,
              p: cycleAt(t, item.grade, o.date),
              done: false,
            }));
          });
          if (
            !rows.length ||
            o.ids.some((id) => !rows.some((x) => x.item === id))
          )
            return alertFalse("請選擇有適用學校的評量");
          const invalid = rows.find(
            (x) => !allowed(schoolOf(x), x.grade, x.date),
          );
          if (invalid)
            return alertFalse(
              schoolOf(invalid).name +
                " " +
                invalid.grade +
                " 當日不可排，整批尚未儲存",
            );
          const dup = rows.filter((x) =>
            status(bySchool(schoolOf(x), x.p), x.item),
          ).length;
          if (
            !confirm(
              "共 " +
                rows.length +
                " 筆" +
                (dup ? "，其中 " + dup + " 筆為重複複習" : "") +
                "。確定安排？",
            )
          )
            return false;
          t.plans.push(...rows);
          date = o.date;
          everyone = dest.length > 1;
          si = t.schools.indexOf(dest[0]);
          wGrade = "全部年級";
          wSub = "全部科目";
          wVer = "全部版本";
        };
        break;
      }
      case "調整週計畫": {
        const rows = plans.filter((x) => days.includes(x.date) && !x.done);
        const copy = o.action === "複製上週科目";
        body = (
          <>
            {pick(
              "操作",
              ["下一個有效日", "移到指定日", "取消所選", "複製上週科目"],
              o.action,
              (v) => (o.action = v),
            )}
            {copy ? (
              <p>
                {schools.map((a) => a.name).join("、")} · {wGrade}
                ，只複製固定及單日科目至當週，略過休假、考試和停排日。保留既有安排。
              </p>
            ) : (
              <>
                {o.action === "移到指定日" &&
                  field("指定日期", o, "target", "date", true)}
                <button
                  type="button"
                  onClick={() => {
                    o.ids =
                      o.ids.length === rows.length ? [] : rows.map((x) => x.id);
                    render();
                  }}
                >
                  全選／取消全選 · 待執行 {rows.length} 筆
                </button>
                {rows.map((x) => (
                  <label key={x.id}>
                    <input
                      type="checkbox"
                      checked={o.ids.includes(x.id)}
                      onChange={() => {
                        toggle(o.ids, x.id);
                        render();
                      }}
                    />
                    {md(x.date)} {schoolOf(x).name} {x.grade} {description(x)}
                  </label>
                ))}
              </>
            )}
          </>
        );
        submit = () => {
          if (copy) {
            const changes: any[] = [];
            for (const a of schools)
              for (const gr of weekGrades)
                for (const d of days) {
                  const sub = slot(t, a, gr, p, add(d, -7)).sub;
                  if (subjects.includes(sub) && allowed(a, gr, d))
                    changes.push({ a, gr, d, sub });
                }
            if (!changes.length) return alertFalse("沒有可複製的有效科目");
            if (
              !confirm(
                "更新 " +
                  changes.length +
                  " 個年級日課表？不複製評量與執行紀錄。",
              )
            )
              return false;
            changes.forEach(
              ({ a, gr, d, sub }) =>
                (a.events[gr + d] = {
                  ...(a.events[gr + d] || a.events[d]),
                  sub,
                  only: true,
                }),
            );
            return;
          }
          const chosen = rows.filter((x) => o.ids.includes(x.id));
          if (o.action === "取消所選") {
            if (chosen.some((x) => tracked(t, x.id)))
              return alertFalse("已登記的評量不能整批取消，請單獨確認。");
            if (
              !chosen.length ||
              !confirm("取消 " + chosen.length + " 筆安排？")
            )
              return false;
            t.plans = t.plans.filter((x) => !chosen.includes(x));
            return;
          }
          return move(chosen, o.action === "下一個有效日", o.target);
        };
        break;
      }
      case "日期安排": {
        let locked = sub(date).sub === "考試";
        body = (
          <>
            <h3>
              {date}　週{week[wd(date)]}
            </h3>
            <button
              type="button"
              className="outline"
              onClick={() =>
                open("安親班日程", { date, type: "依原課表", ...t.club[date] })
              }
            >
              安親班日程 · {t.club[date]?.type || "依原課表"}
            </button>
            <small>以下為 {s.name} 的學校日曆設定</small>
            {locked ? (
              <button type="button" onClick={() => open("學期設定", s)}>
                考試日 · 修改考程
              </button>
            ) : (
              <>
                {field(
                  "當日安排",
                  o,
                  "sub",
                  ready && date >= start && date < end && wd(date) < 5
                    ? [
                        ...subjects,
                        "補寫日",
                        "訂正日",
                        "休息日",
                        "休假",
                        "停排",
                      ]
                    : ["休假", "停排"],
                )}
                {field("活動或原因", o, "label")}
                {field("校內活動（僅提示）", o, "activity")}
                <label>
                  <input
                    type="checkbox"
                    defaultChecked={o.only}
                    onChange={(e) => (o.only = e.target.checked)}
                  />{" "}
                  僅套用至{g}
                </label>
              </>
            )}
            {on(date).map((x) => (
              <button type="button" key={x.id} onClick={() => edit(x)}>
                {description(x)} · 修改
              </button>
            ))}
            {subjects.includes(sub(date).sub) && (
              <button
                className="outline"
                type="button"
                onClick={() => task(date, g)}
              >
                <Plus />
                安排評量
              </button>
            )}
            <button type="button" onClick={() => go(1)}>
              前往每週計畫 <ArrowRight />
            </button>
          </>
        );
        if (!locked) {
          if (
            (date < start || date >= end || !ready || wd(date) > 4) &&
            subjects.includes(o.sub)
          )
            o.sub = "停排";
          extra = (
            <button
              type="button"
              onClick={() => {
                if (confirm("移除目前日期設定？")) {
                  if (!o.only) delete s.activities[date];
                  delete s.events[(o.only ? g : "") + date];
                  save();
                }
              }}
            >
              移除例外
            </button>
          );
          submit = () => {
            if (
              t.plans.some((x) => x.date === date && x.school === s.id) &&
              !confirm("當日已有週計畫，將保留原安排，是否繼續？")
            )
              return false;
            if (!o.only && s.events[g + date]) {
              if (!confirm("改為全年級並移除此年級原例外？")) return false;
              delete s.events[g + date];
            }
            s.activities[date] = o.activity || "";
            delete o.activity;
            s.events[(o.only ? g : "") + date] = o;
          };
        }
        break;
      }
      case "固定課表":
        body = (
          <>
            <p>全學期共用，保留單日例外及已建立的週計畫。</p>
            {week.slice(0, 5).map((w, i) => (
              <div key={i}>{field("星期" + w, o, i, subjects)}</div>
            ))}
          </>
        );
        submit = () => (t.schedule = o);
        break;
      case "學校教學進度":
        body = (
          <>
            <p>
              {s.name} · {g} · {phases[p]}考
            </p>
            {choices[1] instanceof Array &&
              choices[1].map((v) => (
                <div key={v}>{field(v, o, g + p + v)}</div>
              ))}
          </>
        );
        submit = () => (s.notes = o);
        break;
      case "安排評量": {
        const sc = schoolOf(o),
          cycle = cycleAt(t, o.grade, o.date),
          own = bySchool(sc, cycle);
        let existing = t.plans.find((x) => x.id === o.id),
          list = items.filter(
            (x) =>
              x.grade === o.grade && (eligible(x, cycle) || x.id === o.item),
          ),
          y = lookup(o);
        const score = (x) =>
          (applies(sc, x, o.date) ? 0 : 100) +
          (x.sub === o.subject ? 0 : 30) +
          rank(x, sc, cycle, own);
        const suggestion = list
          .filter(
            (x) =>
              applies(sc, x, o.date) &&
              !status(own, x.id) &&
              (o.subject === "彈性" || x.sub === o.subject),
          )
          .sort((a, b) => score(a) - score(b) || orderRounds(a, b))[0];

        body = (
          <>
            <h3>
              {sc.name} · {o.grade} · {phases[p]}考
            </h3>
            <label>
              安排或移動日期
              <input
                type="date"
                required
                value={o.date}
                onChange={(e) => {
                  o.date = e.target.value;
                  o.subject = slot(t, sc, o.grade, cycle, o.date).sub;
                  render();
                }}
              />
            </label>
            {!existing && (
              <div className="row">
                {across &&
                  pick(
                    "學校",
                    t.schools.map((a) => a.name),
                    sc.name,
                    (v) => {
                      o.school = t.schools.find((a) => a.name === v).id;
                      o.item = "";
                    },
                  )}
                <button
                  type="button"
                  className="outline"
                  onClick={() => fast(o.date, o.grade, sc)}
                >
                  簡易評量
                </button>
                <button
                  type="button"
                  className="outline"
                  onClick={() => batch(o.date, o.grade)}
                >
                  批次安排
                </button>
              </div>
            )}
            {existing && !existing.done && (
              <button
                type="button"
                className="outline"
                onClick={() => {
                  if (move([existing], true, null)) save();
                }}
              >
                移至下一個有效日
              </button>
            )}
            {suggestion && !existing && (
              <button
                className="choice"
                type="button"
                onClick={() => {
                  o.item = suggestion.id;
                  render();
                }}
              >
                建議 · {suggestion.sub} {suggestion.ver} 第{suggestion.num}回{" "}
                {suggestion.name} {suggestion.kind}
              </button>
            )}
            <p>
              預定科目　{slot(t, sc, o.grade, cycle, o.date).sub || "非評量日"}
            </p>
            <label>
              從教材選取
              <select
                value={o.item}
                onChange={(e) => {
                  o.item = e.target.value;
                  render();
                }}
              >
                <option value="">自訂任務</option>
                {list
                  .sort(
                    (a, b) =>
                      score(a) - score(b) || Number(a.num) - Number(b.num),
                  )
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {!applies(sc, a, o.date) && "其他版本 · "}
                      {a.sub} {a.ver} {a.title} 第{a.num}回 · {a.name} {a.test}{" "}
                      · P.{a.from}–{a.to} {priority(a.kind)}{" "}
                      {["", "（已安排）", "（已執行）"][status(own, a.id)]}
                    </option>
                  ))}
              </select>
            </label>
            {!y ? (
              <>
                <div className="row">
                  {["閱讀評量", "錯題複習", "其他"].map((v) => (
                    <button
                      type="button"
                      key={v}
                      onClick={() => {
                        o.custom = v === "其他" ? "" : v;
                        render();
                      }}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                {field("任務內容", o, "custom", "text", true)}
              </>
            ) : (
              <p>
                {y.kind} · {y.kind === "必寫" ? "不可免寫" : "20 點可免寫"}　
                {sc.notes[o.grade + p + y.sub]}
              </p>
            )}
            {!list.length && (
              <button type="button" onClick={() => go(2)}>
                此年級尚無適用教材，前往建檔 <ArrowRight />
              </button>
            )}
          </>
        );
        extra = existing && (
          <button
            type="button"
            onClick={() => {
              if (
                confirm(
                  "取消這筆安排及班級執行紀錄？已登記的個別狀態仍會保留。",
                )
              ) {
                t.plans = t.plans.filter((a) => a.id !== o.id);
                save();
              }
            }}
          >
            取消安排
          </button>
        );
        submit = () => {
          if (!subjects.includes(slot(t, sc, o.grade, cycle, o.date).sub))
            return alertFalse("請選取本階段有效學習日");
          if (
            o.item &&
            own.some((a) => a.id !== o.id && assessmentId(a) === o.item) &&
            !confirm("此回已安排，仍要再次複習？")
          )
            return false;
          if (!y && !o.custom) return false;
          if (
            existing &&
            tracked(t, existing.id) &&
            (existing.date !== o.date || existing.item !== o.item)
          )
            return alertFalse("已有個別登記，請在紀錄調整回次或延期。");
          if (
            existing?.item !== o.item ||
            existing?.date !== o.date ||
            (!o.item && existing?.custom !== o.custom)
          )
            o.done = false;
          if (
            existing?.done &&
            !o.done &&
            !confirm("更改日期或內容將重設這筆已執行紀錄，確定修改？")
          )
            return false;
          if (o.item) o.custom = "";
          date = o.date;
          if (!existing || existing.date !== o.date)
            o.p = cycleAt(t, o.grade, o.date);
          if (existing) Object.assign(existing, o);
          else t.plans.push(o);
        };
        break;
      }
      case "學期設定": {
        body = (
          <>
            <button type="button" className="outline" onClick={() => go(7)}>
              個別清點與紀錄
            </button>
            <div className="row">
              <button
                type="button"
                className="outline"
                onClick={() =>
                  open(
                    "每日容量",
                    Object.fromEntries(
                      grades.map((gr) => [
                        gr,
                        { ...defaultLimits, ...t.limits[gr] },
                      ]),
                    ),
                  )
                }
              >
                每日容量
              </button>
              <button
                type="button"
                className="outline"
                onClick={() =>
                  open("安親班日程", {
                    date,
                    type: "依原課表",
                    ...t.club[date],
                  })
                }
              >
                安親班日程
              </button>
              <button
                type="button"
                className="outline"
                onClick={() =>
                  open("匿名名單", {
                    school: s.id,
                    grade: g,
                    subject: "數學",
                    people: t.roster || [],
                    defaults: {},
                    count: 1,
                    codes: "",
                    from: today,
                  })
                }
              >
                匿名名單
              </button>
              <button
                type="button"
                className="outline"
                onClick={() => open("新增學期", term(""))}
              >
                ＋ 新增學期
              </button>
              <button
                type="button"
                className="outline"
                onClick={() => open("新增學校", school(""))}
              >
                ＋ 新增學校
              </button>
              <button
                type="button"
                className="outline"
                onClick={() => open("固定課表", t.schedule)}
              >
                固定課表
              </button>
            </div>
            {field("學期名稱", o, "termName", "text")}
            <small>目前為 {t.name}，留白不變更</small>
            {field("學校名稱", o, "name", "text", true)}
            {o.name === "實驗國小" && o.upper && (
              <a
                href="https://www.nehs.hc.edu.tw/?p=15742"
                target="_blank"
                rel="noreferrer"
              >
                竹科實中國小部 · 官方行事曆
              </a>
            )}
            <label>
              <input
                type="checkbox"
                defaultChecked={o.tentative}
                onChange={(e) => (o.tentative = e.target.checked)}
              />{" "}
              考程暫定
            </label>
            <div className="pair">
              {[
                "開學",
                "期中考開始",
                "期中考結束",
                "期末考開始",
                "期末考結束",
                "畢業考開始",
                "畢業考結束",
                "期末準備起日",
                "六年級期末準備起日",
              ].map(
                (v, i) =>
                  !(s.upper && [5, 6, 8].includes(i)) && (
                    <div key={v}>{field(v, o.dates, i, "date")}</div>
                  ),
              )}
            </div>
            <small>
              期末準備從期中考後開始。期中日期未定但已知期末考時，暫從開學日起計，可自訂準備起日。
            </small>
            <h3>固定課程 · 暫停評量</h3>
            <div className="pair">
              {week.slice(0, 5).map((w, i) => (
                <div key={w}>{field("週" + w, o.courses, i)}</div>
              ))}
            </div>
            <p>假日與特殊活動請點選月曆日期調整。</p>
          </>
        );
        extra = t.schools.length > 1 && (
          <button
            type="button"
            onClick={() => {
              if (confirm("移除此校及其全部週計畫與紀錄？")) {
                t.schools.splice(si, 1);
                t.plans = t.plans.filter((a) => a.school !== s.id);
                si = 0;
                date = "";
                save();
              }
            }}
          >
            移除學校
          </button>
        );
        submit = () => {
          let d = o.dates;
          if (
            !o.name ||
            t.schools.some((a) => a !== s && a.name === o.name) ||
            db.terms.some((a) => a !== t && a.name === o.termName)
          )
            return alertFalse("名稱空白或重複");
          if (
            [d[7], d[8]].some((v) => v && d[1] && v <= (d[2] || d[1])) ||
            [1, 3, 5].some((i) => d[i + 1] && (!d[i] || d[i + 1] < d[i])) ||
            grades.some((gr) =>
              [0, 1].some((q) => {
                let a = period(o, gr, q);
                return a.end && a.start && a.start >= a.end;
              }),
            )
          )
            return alertFalse("請檢查日期順序");
          if (
            t.plans.some(
              (x) =>
                x.school === s.id &&
                subjects.includes(slot(t, s, x.grade, x.p, x.date).sub) &&
                !subjects.includes(slot(t, o, x.grade, x.p, x.date).sub),
            ) &&
            !confirm(
              "新設定會使部分週計畫落在停排日或區間外，將保留原計畫，是否繼續？",
            )
          )
            return false;
          if (o.termName) t.name = o.termName;
          delete o.termName;
          t.schools[si] = o;
          initTerm(t);
          date = "";
        };
        break;
      }
      case "新增學期":
      case "新增學校": {
        let schoolMode = modal === "新增學校",
          a = schoolMode ? t.schools : db.terms;
        body = field(
          schoolMode ? "學校名稱" : "學年度及學期（例如 116 學年度 上學期）",
          o,
          "name",
          "text",
          true,
        );
        submit = () => {
          if (!o.name || a.some((x) => x.name === o.name))
            return alertFalse("名稱空白或重複");
          a.push(o);
          initTerm(schoolMode ? t : o);
          if (schoolMode) si = a.length - 1;
          else {
            ti = a.length - 1;
            si = p = 0;
          }
          date = "";
          filter.fill("");
          selected.clear();
        };
        break;
      }
      case "教材資料":
      case "評量資料": {
        let book = modal === "教材資料",
          b = books.find((a) => a.id === (book ? o.id : o.book));
        body = (
          <>
            <div className="pair">
              {keys.map(
                (k, i) =>
                  i < 4 === book && (
                    <div key={k}>
                      {field(
                        headers[i],
                        o,
                        k,
                        k === "kind"
                          ? [
                              ...categories,
                              ...(o.kind === "選寫" ? ["選寫"] : []),
                              "排除",
                            ]
                          : choices[i] || "text",
                        i !== 12,
                      )}
                    </div>
                  ),
              )}
            </div>
            {field("解答連結（選填，https://）", o, "answer", "url")}
            {!book &&
              !b.items.some((x) => x.id === o.id) &&
              field("同列連續回次", o, "span", [
                "單回",
                "連續 2 回",
                "連續 3 回",
              ])}
            {book &&
              ["封面", "目錄"].map((v) => (
                <label key={v}>
                  {v}照片（選填）
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      let f = e.target.files?.[0];
                      if (f) {
                        let r = new FileReader();
                        r.onload = () => {
                          o[v] = r.result;
                          render();
                        };
                        r.readAsDataURL(f);
                      }
                    }}
                  />
                  {o[v] && (
                    <>
                      <img style={{ width: "100%" }} src={o[v]} />
                      <button
                        type="button"
                        onClick={() => {
                          delete o[v];
                          render();
                        }}
                      >
                        移除圖片
                      </button>
                    </>
                  )}
                </label>
              ))}
          </>
        );
        submit = () => {
          if (o.answer && !answerLink(o.answer))
            return alertFalse("請使用 http 或 https 連結");
          if (book) {
            if (
              !o.ver ||
              !o.title ||
              books.some((a) => a !== b && bookKey(a) === bookKey(o))
            )
              return alertFalse("教材重複或欄位空白");
            if (
              b &&
              (b.grade !== o.grade || b.sub !== o.sub || b.ver !== o.ver) &&
              b.items.some((y) => inUse(y.id))
            )
              return alertFalse("已有安排或登記，請保留原年級、科目與版本");
            if (b) Object.assign(b, o);
            else {
              books.push(o);
              filter.fill("");
              selected.clear();
            }
          } else {
            if (
              !valid({ ...b, ...o }) ||
              b.items.some((x) => x.id !== o.id && x.num === o.num)
            )
              return alertFalse("回數重複、欄位空白或頁數有誤");
            let x = b.items.find((a) => a.id === o.id);
            if (!/^\d+$/.test(o.num) && o.span && o.span !== "單回")
              return alertFalse("編碼回數請逐回輸入或批次匯入");
            if (
              x &&
              inUse(x.id) &&
              (x.num !== o.num || x.phase !== o.phase || o.kind === "排除")
            )
              return alertFalse(
                "已有安排或登記，請保留原回數與考試階段，且不可排除。",
              );
            const label = o.kind;
            classify(o, label);
            if (x) {
              Object.assign(x, o);
              classify(x, label);
            } else {
              const { span, ...item } = o;
              const additions = Array.from(
                {
                  length:
                    span === "連續 3 回" ? 3 : span === "連續 2 回" ? 2 : 1,
                },
                (_, i) => ({
                  ...item,
                  id: i ? uid() : o.id,
                  num: i ? String(+o.num + i) : o.num,
                }),
              );
              if (
                additions.some((row) =>
                  b.items.some((x) => String(x.num) === String(row.num)),
                )
              )
                return alertFalse("已有相同回數，請確認範圍");
              b.items.push(...additions);
            }
          }
        };
        break;
      }
      case "批次分類":
        body = field("改為", o, "kind", [...categories, "排除"]);
        submit = () => {
          if (o.kind === "排除" && [...selected].some(inUse))
            return alertFalse("請先取消勾選已有安排或登記的回次。");
          if (!confirm("確認修改所選分類？")) return false;
          books.forEach((b) =>
            b.items.forEach((x) => {
              if (selected.has(x.id)) classify(x, o.kind);
            }),
          );
          selected.clear();
        };
        break;
      case "批次匯入與匯出":
        body = (
          <>
            <p>
              匯入至 {t.name}。分類可填 {categories.join("、")}。回數可填 1 或
              U3-1。
            </p>
            <p>
              以年級、科目、課本版本、教材名稱與回數辨識重複。備註可空白，圖片另存於完整備份。
            </p>
            {["csv", "json"].map((f) => (
              <div className="row" key={f}>
                <button
                  className="outline"
                  onClick={() =>
                    output(
                      [
                        Object.fromEntries(
                          keys.map((k, i) => [
                            k,
                            [
                              "三年級",
                              "數學",
                              "康軒",
                              "範例教材",
                              "1",
                              "U1",
                              "整數",
                              "練習",
                              "1",
                              "2",
                              "期中",
                              "必寫",
                              "",
                            ][i],
                          ]),
                        ),
                      ],
                      f,
                    )
                  }
                >
                  下載 {f.toUpperCase()} 模板
                </button>
                <button type="button" onClick={() => output(items, f)}>
                  匯出 {f.toUpperCase()}
                </button>
              </div>
            ))}
            <label>
              選擇 CSV 或 JSON
              <input
                type="file"
                accept=".csv,.json"
                onChange={(e) => read(e.target.files?.[0])}
              />
            </label>
          </>
        );
        break;
      case "匯入預覽":
        body = (
          <>
            <p>
              {t.name} · {rows.length} 回
            </p>
            <small>
              {catalogKinds
                .map((v) => v + " " + rows.filter((r) => r.x.kind === v).length)
                .join("　")}
            </small>
            {field("匯入方式", o, "action", [
              "只新增，跳過已有回次",
              "新增並更新已有回次",
            ])}
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>檢查結果</th>
                    {headers.map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ x, msg }, i) => (
                    <tr key={i}>
                      <td>
                        {i + 1} · {msg}
                      </td>
                      {keys.map((k) => (
                        <td key={k}>{x[k]}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p>共 {rows.length} 回，欄位錯誤及檔內重複會阻止匯入。</p>
          </>
        );
        submit = () => {
          if (
            rows.some(
              (r) => r.msg.startsWith("欄位錯誤") || r.msg === "檔內重複",
            )
          )
            return alertFalse("請修正後重新匯入");
          if (
            o.action.startsWith("新增並") &&
            rows.some(({ x }) => {
              const b = books.find((a) => bookKey(a) === bookKey(x)),
                old = b?.items.find((y) => y.num === x.num);
              return (
                old &&
                inUse(old.id) &&
                (x.phase !== old.phase || x.kind === "排除")
              );
            })
          )
            return alertFalse(
              "已有安排或登記的回次不可更改階段或排除。可改用「只新增」。",
            );
          if (!confirm(o.action + "，確認匯入至 " + t.name + "？"))
            return false;
          rows.forEach(({ x }) => {
            let { grade, sub, ver, title, ...a } = x,
              b = books.find((b) => bookKey(b) === bookKey(x));
            if (!b) {
              b = { id: uid(), grade, sub, ver, title, items: [] };
              books.push(b);
            }
            let y = b.items.find((y) => y.num === a.num);
            if (!y) {
              y = { id: uid(), ...a };
              b.items.push(y);
            } else if (o.action.startsWith("新增並")) Object.assign(y, a);
            else return;
            classify(y, a.kind);
          });
          selected.clear();
          filter.fill("");
        };
        break;
      case "資料備份":
        body = (
          <>
            <p>
              上次下載備份　{lastBackup}
              。請確認檔案已存妥。資料僅儲存在此瀏覽器。清除網站資料可能造成遺失，請定期下載完整備份，包含照片、所有學期與週計畫。
            </p>
            <button
              className="dark"
              onClick={() => {
                download("拾頁-" + today + ".json", db);
                lastBackup = localDate();
                verified = "";
                localStorage.removeItem("planner-verified");
                localStorage.setItem("planner-backup-date", lastBackup);
                render();
              }}
            >
              <Download />
              下載完整 JSON 備份
            </button>
            <details>
              <summary>
                驗證備份 · {verified ? "最近成功 " + verified : "尚未驗證"}
              </summary>
              <label>
                選取剛下載的完整備份，不會還原或上傳
                <input
                  type="file"
                  accept=".json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const copy = JSON.parse(await file.text());
                      const same = (value) =>
                        JSON.stringify({ ...value, revision: undefined });
                      if (same(copy) !== same(db))
                        return alert(
                          "檔案與目前資料不同，請重新下載或確認是否已修改。",
                        );
                      verified = localDate();
                      localStorage.setItem("planner-verified", verified);
                      alert("備份完整，與本機資料一致。");
                      render();
                    } catch {
                      alert("無法驗證此檔案");
                    }
                  }}
                />
              </label>
            </details>
            <label>
              從備份還原
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  try {
                    let f = e.target.files?.[0];
                    if (!f) return;
                    let a = JSON.parse(await f.text());
                    if (
                      a.version !== 1 ||
                      !a.terms?.length ||
                      !a.terms.every(
                        (t) =>
                          t.schools.length &&
                          t.schools.every(
                            (s) =>
                              s.events &&
                              s.notes &&
                              s.courses &&
                              s.dates.length === 9 &&
                              s.dates.every(
                                (d) => !d || iso(new Date(d)) === d,
                              ),
                          ) &&
                          t.schedule.length === 5 &&
                          validRegister(t) &&
                          Array.isArray(t.plans) &&
                          t.plans.every(
                            (x) =>
                              x.id &&
                              t.schools.some((sc) => sc.id === x.school) &&
                              grades.includes(x.grade) &&
                              [0, 1].includes(x.p) &&
                              iso(new Date(x.date)) === x.date &&
                              (!x.quick ||
                                [
                                  x.quick.name,
                                  x.quick.ver,
                                  x.quick.sub,
                                  x.quick.kind,
                                ].every((v) => typeof v === "string" && v)),
                          ) &&
                          t.books.every((b) =>
                            b.items.every((x) => valid({ ...b, ...x })),
                          ),
                      )
                    )
                      throw Error();
                    if (
                      confirm(
                        "將以 " +
                          a.terms.length +
                          " 個學期的備份覆蓋現有全部資料，確定還原？",
                      )
                    ) {
                      const restored = migrate(a);
                      if (!Array.isArray(restored.lastBatch))
                        delete restored.lastBatch;
                      db = restored;
                      ti = si = p = mode = 0;
                      page = 7;
                      resetDesk();
                      locateToday();
                      everyone = false;
                      wGrade = "全部年級";
                      wSub = "全部科目";
                      wVer = "全部版本";
                      selected.clear();
                      filter.fill("");
                      save();
                    }
                  } catch {
                    alert("不是有效的完整備份");
                  }
                }}
              />
            </label>
          </>
        );
        break;
    }
    return (
      <div
        className="overlay"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) open();
        }}
      >
        <form
          role="dialog"
          onSubmit={(e) => {
            e.preventDefault();
            if (submit && submit() !== false) save();
          }}
        >
          <div className="toolbar">
            <h2>{modal === "選回次" ? "快速安排" : modal}</h2>
            <button type="button" aria-label="關閉" onClick={() => open()}>
              <X />
            </button>
          </div>
          {body}
          {submit && (
            <footer>
              {extra}
              <button type="button" onClick={() => open()}>
                取消
              </button>
              <button className="dark">
                {modal === "匯入預覽" ? "確認匯入" : "儲存"}
              </button>
            </footer>
          )}
        </form>
      </div>
    );
  }
  function alertFalse(msg) {
    alert(msg);
    return false;
  }
  return (
    <>
      <header>
        <div className="wrap">
          <button className="brand" onClick={() => go(7)}>
            <img src="./logo.svg" />
            拾頁<span>備課手帳</span>
          </button>
          <nav className="mainDock" aria-label="主要導覽">
            {["登記", "每週", "進度", "目錄", "學期"].map((v, j) => {
              const i = [7, 1, 3, 2, 0][j];
              const active =
                page === i ||
                (i === 7 && page === 6) ||
                (i === 0 && page === 4);
              const Icon = [
                ClipboardCheck,
                CalendarDays,
                ChartNoAxesColumn,
                BookOpen,
                CalendarRange,
              ][j];
              return (
                <button
                  key={v}
                  aria-current={active ? "page" : undefined}
                  className={active ? "current" : ""}
                  onClick={() => go(i, i === 0 ? 1 : 0)}
                >
                  <Icon />
                  {v}
                </button>
              );
            })}
          </nav>
          <div className="row tools">
            <button
              title="資料備份"
              aria-label="資料備份"
              onClick={() => open("資料備份")}
            >
              <Database />
            </button>
            <button
              aria-label="學期設定"
              title="學期設定"
              onClick={() => open("學期設定", s)}
            >
              <Settings />
            </button>
          </div>
        </div>
      </header>
      <main className={"wrap view" + page}>
        {page === 7 || page === 6 ? (
          <>
            <div className="toolbar">
              <h1>
                <PrintMark type="flower" />
                評量登記
              </h1>
              {page === 7 && (
                <button
                  className="outline"
                  onClick={() => {
                    deskView = !deskView;
                    work.mode = -1;
                    render();
                  }}
                >
                  {deskView ? "返回表格" : "清點批改"}
                </button>
              )}
              {page === 6 ? (
                <button className="outline" onClick={() => go(7)}>
                  返回登記
                </button>
              ) : (
                <button className="outline" onClick={() => go(6)}>
                  歷史紀錄
                </button>
              )}
            </div>
            {page === 7 && !deskView ? (
              <RegisterSheet
                db={db}
                t={t}
                today={today}
                phase={p}
                setPhase={changePhase}
                open={open}
                library={() => go(2)}
                persist={() => persist(false)}
                termControl={select(
                  t.name,
                  db.terms.map((a) => a.name),
                  (v) => {
                    ti = db.terms.findIndex((a) => a.name === v);
                    si = 0;
                    p = cycleAt(db.terms[ti], g, today);
                    reset();
                  },
                  <CalendarRange />,
                )}
              />
            ) : (
              <Desk
                db={db}
                t={t}
                today={today}
                history={page === 6}
                save={save}
                open={open}
                redraw={render}
                fast={() => fast(today, g)}
                plan={() => go(1)}
                board={() => {
                  everyone = true;
                  wGrade = "全部年級";
                  wSub = "全部科目";
                  wVer = "全部版本";
                  open("黑板", { date: today });
                }}
              />
            )}
          </>
        ) : (
          <>
            {(page === 0 || page === 4) && (
              <div className="planNav">
                {tabs(
                  ["週期表", "月曆", "考前規劃"],
                  semester ? 0 : page === 4 ? 2 : 1,
                  (i) => go(i === 2 ? 4 : 0, i === 0 ? 1 : 0),
                )}
              </div>
            )}
            {page === 3 && mode !== 3 ? (
              <Progress
                t={t}
                today={today}
                p={p}
                save={() => persist(false)}
                legacy={() => go(3, 3)}
                phaseControl={tabs(["期中考", "期末考"], p, changePhase)}
                term={select(
                  t.name,
                  db.terms.map((a) => a.name),
                  (v) => {
                    ti = db.terms.findIndex((a) => a.name === v);
                    si = 0;
                    p = cycleAt(db.terms[ti], g, today);
                    reset();
                  },
                  <CalendarRange />,
                )}
              />
            ) : page === 1 ? (
              <Week
                t={t}
                date={date}
                today={today}
                persist={() => persist(false)}
                navigate={(d) => {
                  date = d;
                  ({ ti, si } = locate(db, d, s.name));
                  p = cycleAt(db.terms[ti], g, d);
                  render();
                }}
                changeSubject={changeSubject}
                tools={
                  <>
                    <button onClick={() => versions()}>教材版本</button>
                    <button
                      onClick={() =>
                        open("匿名名單", {
                          school: s.id,
                          grade: g,
                          subject: "數學",
                          people: t.roster || [],
                          defaults: {},
                          count: 1,
                          codes: "",
                          from: today,
                        })
                      }
                    >
                      匿名名單
                    </button>
                    <button onClick={() => batch()}>批次安排</button>
                    <button
                      onClick={() =>
                        open("調整週計畫", {
                          ids: [],
                          target: date,
                          action: "下一個有效日",
                        })
                      }
                    >
                      調整週計畫
                    </button>
                    <button onClick={() => fast(date, g)}>快速安排</button>
                    <button onClick={() => window.print()}>列印</button>
                  </>
                }
              />
            ) : semester ? (
              <Semester
                t={t}
                p={p}
                g={g}
                today={today}
                save={save}
                onPhase={changePhase}
                onGrade={(v) => {
                  g = v;
                  render();
                }}
                termControl={select(
                  t.name,
                  db.terms.map((a) => a.name),
                  (v) => {
                    ti = db.terms.findIndex((a) => a.name === v);
                    si = 0;
                    p = cycleAt(db.terms[ti], g, today);
                    everyone = false;
                    reset();
                  },
                  <CalendarRange />,
                )}
              />
            ) : (
              <>
                <div className="context">
                  <div className="row">
                    {select(
                      t.name,
                      db.terms.map((a) => a.name),
                      (v) => {
                        ti = db.terms.findIndex((a) => a.name === v);
                        si = 0;
                        p = cycleAt(db.terms[ti], g, today);
                        everyone = false;
                        reset();
                      },
                      <CalendarRange />,
                    )}
                    {page !== 2 &&
                      select(
                        across ? "全部學校" : s.name,
                        [
                          ...(isWeek ? ["全部學校"] : []),
                          ...t.schools.map((a) => a.name),
                        ],
                        (v) => {
                          everyone = v === "全部學校";
                          if (!everyone)
                            si = t.schools.findIndex((a) => a.name === v);
                          if (isWeek) render();
                          else {
                            if (date === today) p = cycleAt(t, g, date);
                            render();
                          }
                        },
                        <School />,
                      )}
                    {page !== 2 &&
                      select(
                        isWeek ? wGrade : g,
                        isWeek ? ["全部年級", ...grades] : grades,
                        (v) => {
                          if (isWeek) {
                            wGrade = v;
                            render();
                            return;
                          }
                          g = v;
                          localStorage.setItem("planner-grade", g);
                          render();
                        },
                        <GraduationCap />,
                      )}
                  </div>
                  {page !== 2 && tabs(["期中考", "期末考"], p, changePhase)}
                </div>
                {page !== 2 && page !== 3 && (
                  <div className="actionbar">
                    <button
                      className="dark"
                      onClick={() =>
                        fast(date, isWeek && wGrade !== "全部年級" ? wGrade : g)
                      }
                    >
                      <Plus />
                      快速安排
                    </button>
                    <button
                      className="outline"
                      onClick={() => {
                        locateToday();
                        open();
                      }}
                    >
                      回到今天
                    </button>
                    <button
                      className="outline versionButton"
                      onClick={() => versions()}
                    >
                      教材版本
                    </button>
                    {isWeek && (
                      <>
                        <button className="outline" onClick={() => batch()}>
                          批次安排
                        </button>
                        <button
                          className="outline"
                          onClick={() =>
                            open("調整週計畫", {
                              ids: [],
                              target: date,
                              action: "下一個有效日",
                            })
                          }
                        >
                          調整週計畫
                        </button>
                      </>
                    )}
                  </div>
                )}
                {page === 0 &&
                  !isWeek &&
                  p === 1 &&
                  !s.dates[1] &&
                  !s.dates[7] &&
                  ready && (
                    <small>
                      期中考程未定 ·
                      暫從開學計算，可在學期設定指定期末準備起日。
                    </small>
                  )}
                {page === 4 ? (
                  home()
                ) : page === 0 ? (
                  calendar
                ) : page === 1 ? (
                  <>
                    {nav(true)}
                    {weekly()}
                  </>
                ) : page === 2 ? (
                  index()
                ) : (
                  progress()
                )}
              </>
            )}
          </>
        )}
        <div className="bottom">
          {saved === "已自動儲存" && <Check />}
          <span id="saved" role="status">
            {saved}
          </span>{" "}
          · 本機 ·{" "}
          {verified ? "備份已驗證 " + verified : "上次下載 " + lastBackup}　
          <button onClick={() => open("資料備份")}>資料備份</button>
        </div>
      </main>
      {modal && dialog()}
    </>
  );
}
render();
