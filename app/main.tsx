/// <reference path="./css.d.ts" />
import React, { Fragment } from "react";
import { createRoot } from "react-dom/client";
import { get, update } from "idb-keyval";
import Papa from "papaparse";
import {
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
import { Stamp, Clock, priority, version, monthName } from "./widgets";
const localDate = () =>
  iso(new Date(Date.now() - new Date().getTimezoneOffset() * 60000));
let today = localDate();
let db: any = (await get("planner")) || {
  version: 1,
  terms: [term(undefined, true)],
};
let ti = 0,
  si = 0,
  g = grades[0],
  p = 0,
  page = 4,
  mode = 0,
  date = "",
  modal = "",
  draft: any = {},
  filter = ["", "", "", "", ""],
  selected = new Set(),
  rows: any[] = [],
  saved = "已自動儲存",
  revision = db.revision,
  sequence = 0,
  writes = Promise.resolve();
const root = createRoot(document.getElementById("root")!),
  render = () => root.render(<App key={uid()} />),
  open = (m = "", obj: any = {}) => {
    modal = m;
    draft = structuredClone(obj);
    render();
  },
  save = () => {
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
    open();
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
        className={"tag c" + [...subjects, "休假", "考試", "停排"].indexOf(v)}
      >
        {v[0]}
      </b>
    )
  );
}
function field(label, o, k, type: any = "text", required = false) {
  return (
    <label>
      {label}
      {Array.isArray(type) ? (
        <select defaultValue={o[k]} onChange={(e) => (o[k] = e.target.value)}>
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
    "number",
    null,
    null,
    null,
    "number",
    "number",
    [...phases, "跨階段"],
    types,
  ];
const record = (x) =>
  Object.fromEntries(keys.map((k, i) => [headers[i], x[k] || ""]));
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
    ) && +x.from <= +x.to;
function refreshDay() {
  if (localDate() !== today && !modal) {
    const follow = date === today;
    today = localDate();
    if (follow) date = today;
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
  let t = db.terms[ti],
    s = t.schools[si],
    { start, end, last } = period(s, g, p),
    ready = start && end && start < end;
  if (!date)
    date =
      ready && today >= start && today <= end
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
  let { all, left, count } = stats(t, s, g, p, today),
    days = range(monday(date), add(monday(date), 4)),
    sub = (d) => slot(t, s, g, p, d),
    plans = t.plans.filter((x) => x.school === s.id && x.p === p),
    mine = plans.filter((x) => x.grade === g),
    books = t.books,
    items = books.flatMap((b) =>
      b.items.map((x) => ({ ...b, ...x, book: b.id })),
    ),
    itemMap = new Map<string, any>(items.map((a) => [a.id, a])),
    lookup = (x) => itemMap.get(x.item),
    eligible = (x) =>
      x.kind !== "排除" && [phases[p], "跨階段"].includes(x.phase),
    on = (d, gr = g) => plans.filter((x) => x.grade === gr && x.date === d);
  function reset() {
    date = "";
    selected.clear();
    filter = filter.map(() => "");
    open();
  }
  function home() {
    const list = items.filter(
      (x) => x.grade === g && eligible(x) && types.slice(0, 2).includes(x.kind),
    );
    const executed = new Set(mine.filter((x) => x.done).map((x) => x.item));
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
    const exam = p && g === grades[3] ? "畢業考" : phases[p] + "考";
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
            <h2>{exam}倒數</h2>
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
              <div className="digits">
                {countdown}
                <small>天</small>
              </div>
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
            <Clock />
          </div>
          <div className="remaining">
            <CalendarCheck />
            剩餘評量日<strong>{ready ? left.length : "—"}</strong>天
          </div>
        </section>
        <section className="widget total">
          {title("評量總進度", 3)}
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
                  <span>
                    {n} / {a.length}
                  </span>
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
  function go(i) {
    page = i;
    mode = 0;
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
        <button
          className="outline"
          onClick={() => {
            date = today;
            render();
          }}
        >
          今天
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
                  (v === "停排" ? "closed" : "")
                }
                onClick={() => {
                  date = d;
                  open("日期安排", {
                    ...s.events[d],
                    ...s.events[g + d],
                    sub: v || "停排",
                    label: label || "",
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
        <Clock />
        <h3>距離{p && g === grades[3] ? "畢業" : phases[p]}考</h3>
        <div>
          <em>
            {end
              ? Math.max(
                  0,
                  Math.round((+new Date(end) - +new Date(today)) / 86400000),
                )
              : "—"}
          </em>{" "}
          天
        </div>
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
        {tabs(["月曆", "段考區間", "週計畫"], mode, (i) => {
          mode = i;
          render();
        })}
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
    open("安排評量", {
      id: uid(),
      date: d,
      grade: gr,
      school: s.id,
      p,
      subject: slot(t, s, gr, p, d).sub || "國語",
      item: "",
      custom: "閱讀評量",
    });
  }
  function weekly() {
    return (
      <>
        <div className="toolbar">
          <h3>
            {s.name}　{phases[p]}考　{days[0].slice(0, 4)} 年 {md(days[0])} –{" "}
            {md(days[4])}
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
                    <small>{sub(d).label}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {grades.map((gr) => (
                <tr key={gr}>
                  <th>{gr}</th>
                  {days.map((d) => {
                    let a = slot(t, s, gr, p, d);
                    return (
                      <td
                        key={d}
                        className={
                          wd(d) === Math.min(wd(date), 4) ? "mobileActive" : ""
                        }
                      >
                        {(a.sub !== sub(d).sub || a.label !== sub(d).label) && (
                          <small>{a.label || a.sub || "區間外"}</small>
                        )}
                        {!subjects.includes(a.sub) && on(d, gr).length > 0 && (
                          <small className="red">此日停排，請移動安排</small>
                        )}
                        {on(d, gr).map((x) => {
                          let y = lookup(x);
                          return (
                            <div
                              key={x.id}
                              className={"assignment " + (x.done ? "done" : "")}
                            >
                              <button onClick={() => open("安排評量", x)}>
                                {y ? (
                                  <span>
                                    {version(y.ver)} {y.sub} 第{y.num}回
                                    {types.slice(1, 3).includes(y.kind) &&
                                      "（免）"}
                                    <br />
                                    <small>
                                      {y.name} · {y.test}
                                    </small>
                                    <small>
                                      {y.title} · P.{y.from}–{y.to} ·{" "}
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
                            </div>
                          );
                        })}
                        {subjects.includes(a.sub) && (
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
                {on(draft.date, gr).map((x) => {
                  let y = lookup(x);
                  return (
                    <p key={x.id}>
                      {y
                        ? (boardSubjects.length > 1 ? y.sub + "　" : "") +
                          y.ver +
                          "　第" +
                          y.num +
                          "回" +
                          (types.slice(1, 3).includes(y.kind) ? "（免）" : "")
                        : x.custom}
                    </p>
                  );
                })}
              </section>
            ),
        )}
        {!plans.some((x) => x.date === draft.date) && "當日尚無安排"}
      </div>
    );
  function remove(b, x?) {
    let ids = x ? [x.id] : b.items.map((a) => a.id),
      linked = t.plans.filter((a) => ids.includes(a.item));
    if (
      !confirm(
        "刪除" +
          (x ? "此回評量" : "整本教材") +
          "？將一併移除 " +
          linked.length +
          " 筆週計畫及執行紀錄。",
      )
    )
      return;
    t.plans = t.plans.filter((a) => !linked.includes(a));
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
        let invalid = keys.flatMap((k, i) =>
          i === 12
            ? []
            : !x[k] ||
                (Array.isArray(choices[i]) && !choices[i].includes(x[k])) ||
                (choices[i] === "number" && !/^[1-9]\d*$/.test(x[k]))
              ? [headers[i]]
              : [],
        );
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
    let visible = books.filter((b) =>
      [b.grade, b.sub, b.ver].every((v, i) => !filter[i] || filter[i] === v),
    );
    return (
      <>
        <div className="toolbar">
          <h1>評量目錄</h1>
          <div className="row">
            <button className="outline" onClick={() => open("批次匯入與匯出")}>
              <Upload />
              匯入 / 匯出
            </button>
            <button
              className="dark"
              onClick={() =>
                open("教材資料", {
                  grade: g,
                  sub: "國語",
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
            Array.from(new Set(books.map((x) => x.ver))),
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
            <BookOpen size={36} />
            <h3>沒有符合的教材</h3>
            <button onClick={() => open("批次匯入與匯出")}>
              下載模板或批次匯入 <ArrowRight />
            </button>
          </div>
        )}
        {visible.map((b) => {
          let list = b.items
            .filter(
              (x) =>
                (!filter[3] ||
                  filter[3] === x.phase ||
                  (filter[3] !== "跨階段" && x.phase === "跨階段")) &&
                keys
                  .map((k) => x[k] || b[k])
                  .join(" ")
                  .includes(filter[4]),
            )
            .sort((a, b) => a.num - b.num);
          if (
            !list.length &&
            (filter[3] ||
              (filter[4] &&
                ![b.title, b.ver, b.sub, b.grade]
                  .join(" ")
                  .includes(filter[4])))
          )
            return null;
          return (
            <article key={b.id}>
              <div className="toolbar">
                <h3>
                  {b.grade}　{b.sub} · {version(b.ver)}　{b.title}
                </h3>
                <div className="row">
                  <button onClick={() => open("教材資料", b)}>修改</button>
                  <button onClick={() => remove(b)}>刪除</button>
                  <button
                    className="outline"
                    onClick={() =>
                      open("評量資料", {
                        book: b.id,
                        id: uid(),
                        phase: phases[p],
                        kind: "必寫",
                        num: String(
                          Math.max(0, ...b.items.map((x) => +x.num)) + 1,
                        ),
                      })
                    }
                  >
                    <Plus />
                    新增評量
                  </button>
                </div>
              </div>
              {Array.from(
                new Set<string>(list.map((x) => x.unit + "　" + x.name)),
              ).map((u) => (
                <div className="scroll catalog" key={u}>
                  <h4>{u}</h4>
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
                      {list
                        .filter((x) => x.unit + "　" + x.name === u)
                        .map((x) => (
                          <tr key={x.id}>
                            <td>
                              <input
                                type="checkbox"
                                checked={selected.has(x.id)}
                                onChange={() => {
                                  selected.has(x.id)
                                    ? selected.delete(x.id)
                                    : selected.add(x.id);
                                  render();
                                }}
                              />{" "}
                              第{x.num}回
                            </td>
                            <td>{x.test}</td>
                            <td>
                              P.{x.from}–{x.to}
                            </td>
                            <td>{x.phase}</td>
                            <td>{priority(x.kind)}</td>
                            <td>{x.note}</td>
                            <td>
                              <button
                                onClick={() =>
                                  open("評量資料", { ...x, book: b.id })
                                }
                              >
                                修改
                              </button>
                              <button onClick={() => remove(b, x)}>刪除</button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </article>
          );
        })}
      </>
    );
  }
  function progress() {
    let core = items.filter((x) => x.grade === g && eligible(x)),
      how = (x) => status(mine, x.id);
    return (
      <>
        <div className="toolbar">
          <h1>進度總覽</h1>
          <button
            className="outline"
            onClick={() => open("學校教學進度", s.notes)}
          >
            <PencilLine />
            學校教學進度
          </button>
        </div>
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
                      left.filter((d) => sub(d).sub === "彈性" && !on(d).length)
                        .length,
                    ][i]
                  }
                </h2>
              </div>
            ))}
          </div>
          {!ready && "尚未設定完整考程，天數待確認"}
        </article>
        {!core.length && (
          <button className="outline" onClick={() => go(2)}>
            前往評量目錄建立本階段評量 <ArrowRight />
          </button>
        )}
        {books.map((b) => {
          let list = core.filter((x) => x.book === b.id);
          if (!list.length) return null;
          let { pending, free, gap } = capacity(
            list,
            mine,
            left,
            b.sub,
            (d) => sub(d).sub,
            lookup,
          );
          return (
            <article key={b.id}>
              <h3>
                {g}　{version(b.ver)} {b.sub} · {b.title}
              </h3>
              <p>學校教學進度　{s.notes[g + p + b.sub] || "未標記"}</p>
              {types.slice(0, 3).map((v, i) => {
                let a = list.filter((x) => x.kind === v),
                  n = a.filter((x) => how(x) === 2).length;
                return (
                  <p key={v}>
                    {v}已執行　{n}
                    {i !== 2 && (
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
                  仍需安排必寫 {pending} 回，可用固定{b.sub}日 {free} 天，差{" "}
                  {gap} 個時段，可視教學進度利用彈性日。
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
                已安排待執行　
                {list
                  .filter((x) => how(x) === 1)
                  .map((x) => "第" + x.num + "回")
                  .join("、") || "無"}
              </p>
              <details>
                <summary>查看各回狀態</summary>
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
      case "日期安排": {
        let locked = sub(date).sub === "考試";
        body = (
          <>
            <h3>
              {date}　週{week[wd(date)]}
            </h3>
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
                    ? [...subjects, "休假", "停排"]
                    : ["休假", "停排"],
                )}
                {field("活動或原因", o, "label")}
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
              <button
                type="button"
                key={x.id}
                onClick={() => open("安排評量", x)}
              >
                {lookup(x)?.test || x.custom} · 修改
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
        let existing = plans.find((x) => x.id === o.id),
          list = items.filter(
            (x) => x.grade === o.grade && (eligible(x) || x.id === o.item),
          ),
          y = lookup(o);
        body = (
          <>
            <h3>
              {s.name} · {o.grade} · {phases[p]}考
            </h3>
            <label>
              安排或移動日期
              <input
                type="date"
                required
                value={o.date}
                onChange={(e) => {
                  o.date = e.target.value;
                  o.subject = slot(t, s, o.grade, p, o.date).sub;
                  render();
                }}
              />
            </label>
            <p>預定科目　{slot(t, s, o.grade, p, o.date).sub || "非評量日"}</p>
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
                      Number(b.sub === o.subject) -
                        Number(a.sub === o.subject) ||
                      types.indexOf(a.kind) - types.indexOf(b.kind) ||
                      Number(a.num) - Number(b.num),
                  )
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.sub} {a.ver} {a.title} 第{a.num}回 · {a.name} {a.test}{" "}
                      · P.{a.from}–{a.to} {priority(a.kind)}{" "}
                      {["", "（已安排）", "（已執行）"][status(plans, a.id)]}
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
                {s.notes[o.grade + p + y.sub]}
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
              if (confirm("取消這筆安排及執行紀錄？")) {
                t.plans = t.plans.filter((a) => a.id !== o.id);
                save();
              }
            }}
          >
            取消安排
          </button>
        );
        submit = () => {
          if (!subjects.includes(slot(t, s, o.grade, p, o.date).sub))
            return alertFalse("請選取本階段有效學習日");
          if (
            o.item &&
            plans.some((a) => a.id !== o.id && a.item === o.item) &&
            !confirm("此回已安排，仍要再次複習？")
          )
            return false;
          if (!y && !o.custom) return false;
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
          if (existing) Object.assign(existing, o);
          else t.plans.push(o);
        };
        break;
      }
      case "學期設定": {
        body = (
          <>
            <div className="row">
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
              ].map((v, i) => (
                <div key={v}>{field(v, o.dates, i, "date")}</div>
              ))}
            </div>
            <small>期末準備預設從期中考結束隔天開始。</small>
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
                      {field(headers[i], o, k, choices[i] || "text", i !== 12)}
                    </div>
                  ),
              )}
            </div>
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
          if (book) {
            if (
              !o.ver ||
              !o.title ||
              books.some((a) => a !== b && bookKey(a) === bookKey(o))
            )
              return alertFalse("教材重複或欄位空白");
            if (
              b &&
              b.grade !== o.grade &&
              t.plans.some((x) => b.items.some((y) => y.id === x.item))
            )
              return alertFalse("已有安排，請先取消再更改年級");
            if (b) Object.assign(b, o);
            else books.push(o);
          } else {
            if (
              !valid({ ...b, ...o }) ||
              b.items.some((x) => x.id !== o.id && x.num === o.num)
            )
              return alertFalse("回數重複、欄位空白或頁數有誤");
            let x = b.items.find((a) => a.id === o.id);
            if (x) Object.assign(x, o);
            else b.items.push(o);
          }
        };
        break;
      }
      case "批次分類":
        body = field("改為", o, "kind", types);
        submit = () => {
          if (!confirm("確認修改所選分類？")) return false;
          books.forEach((b) =>
            b.items.forEach((x) => {
              if (selected.has(x.id)) x.kind = o.kind;
            }),
          );
          selected.clear();
        };
        break;
      case "批次匯入與匯出":
        body = (
          <>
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
                              "一",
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
                <button onClick={() => output(items, f)}>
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
            {field("匯入方式", o, "action", [
              "只新增，跳過已有回次",
              "新增並更新已有回次",
            ])}
            <div className="scroll">
              <table>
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
            if (!y) b.items.push({ id: uid(), ...a });
            else if (o.action.startsWith("新增並")) Object.assign(y, a);
          });
          filter.fill("");
        };
        break;
      case "資料備份":
        body = (
          <>
            <p>
              資料僅儲存在此瀏覽器。清除網站資料可能造成遺失，請定期下載完整備份，包含照片、所有學期與週計畫。
            </p>
            <button
              className="dark"
              onClick={() => download("拾頁-" + today + ".json", db)}
            >
              <Download />
              下載完整 JSON 備份
            </button>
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
                          Array.isArray(t.plans) &&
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
                      db = a;
                      ti = si = p = page = mode = 0;
                      date = "";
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
            <h2>{modal}</h2>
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
          <button className="brand" onClick={() => go(4)}>
            <img src="./logo.svg" />
            拾頁<span>備課手帳</span>
          </button>
          <nav>
            {["首頁", "行事曆", "週計畫", "評量目錄", "進度總覽"].map(
              (v, j) => {
                const i = [4, 0, 1, 2, 3][j];
                let Icon = [
                  LayoutGrid,
                  CalendarDays,
                  Columns3,
                  BookOpen,
                  ChartNoAxesColumn,
                ][j];
                return (
                  <button
                    key={v}
                    aria-current={page === i ? "page" : undefined}
                    className={page === i ? "current" : ""}
                    onClick={() => go(i)}
                  >
                    <Icon />
                    {v}
                  </button>
                );
              },
            )}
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
        <div className="context">
          <div className="row">
            {select(
              t.name,
              db.terms.map((a) => a.name),
              (v) => {
                ti = db.terms.findIndex((a) => a.name === v);
                si = 0;
                reset();
              },
              <CalendarRange />,
            )}
            {select(
              s.name,
              t.schools.map((a) => a.name),
              (v) => {
                si = t.schools.findIndex((a) => a.name === v);
                reset();
              },
              <School />,
            )}
            {page !== 2 &&
              select(
                g,
                grades,
                (v) => {
                  g = v;
                  reset();
                },
                <GraduationCap />,
              )}
          </div>
          {page !== 2 && tabs(["期中考", "期末考"], p, changePhase)}
        </div>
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
        <div className="bottom">
          {saved === "已自動儲存" && <Check />}
          <span id="saved">{saved}</span> · 僅限此瀏覽器　
          <button onClick={() => open("資料備份")}>資料備份</button>
        </div>
      </main>
      {modal && dialog()}
    </>
  );
}
render();
