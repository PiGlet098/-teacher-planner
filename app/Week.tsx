import { SubjectMark, subjectMarks } from "./SubjectMark";
import { PrintMark } from "./PrintArt";
import React, { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Undo2,
  Info,
  Maximize2,
  Minimize2,
  Ellipsis,
  ArrowLeft,
  Presentation,
  X,
} from "lucide-react";
import {
  grades,
  week,
  subjects,
  phases,
  uid,
  md,
  add,
  monday,
  planDay,
  cycleAt as phase,
  studentVersion,
  schoolVersions,
  versionSchools,
  assessmentId,
  types,
} from "./model";
import {
  catalog,
  collect,
  tracked,
  canRedeem,
  pages,
  stages,
} from "./register";
import "./week.css";

const unique = (xs: any[]) => [...new Set(xs.filter(Boolean))];
const publishers = ["康軒", "翰林", "南一"];
const unit = (x) =>
  String(x.unit || "")
    .normalize("NFKC")
    .trim()
    .replace(/^(第|L|U)\s*(\d+)(單元|課)?$/i, "$2");
const num = (x) => String(x.num || x.name?.match(/^第?(.+?)回$/)?.[1] || "");
function audience(t, g, sub, d) {
  return (t.roster || [])
    .filter((a) => a.grade === g && d >= a.from && (!a.until || d < a.until))
    .map((a) => ({
      ...a,
      ver: studentVersion(
        a,
        t.schools.find((s) => s.id === a.school),
        sub,
      ),
    }));
}
function applicable(t, g, sub, d, items) {
  const mapped = unique(
    t.schools.flatMap((s) => schoolVersions(t, s, g, sub, d)),
  );
  return mapped.length
    ? mapped
    : unique(
        items
          .filter((x) => x.grade === g && x.sub === sub && x.kind !== "排除")
          .map((x) => x.ver),
      );
}
const description = (x) =>
  [
    x.ver,
    num(x) && "第" + num(x) + "回",
    x.unit && "U" + unit(x),
    x.num || !num(x) ? x.name : "",
    x.test,
    pages(x),
    x.kind,
  ]
    .filter(Boolean)
    .join(" · ");
const identity = (p) => JSON.stringify([p.item, p.quick, p.custom, p.redeem]);
function grouped(plans) {
  const groups = new Map<string, any[]>();
  for (const p of plans) {
    const key = identity(p),
      rows = groups.get(key) || [];
    rows.push(p);
    groups.set(key, rows);
  }
  return [...groups.values()];
}
function announcement(t, g, d, sub, plans, items, get) {
  const result: string[] = [];
  for (const subject of unique(plans.map((p) => get(p)?.sub))) {
    const versions = new Map<string, any[]>();
    for (const p of plans) {
      const x = get(p);
      if (x?.sub !== subject) continue;
      const list = versions.get(x.ver) || [];
      list.push({
        lesson: unit(x),
        n: num(x),
        star: canRedeem(p, x),
        key: p.item || x.name,
      });
      versions.set(x.ver, list);
    }
    const all = unique([
      ...applicable(t, g, subject, d, items),
      ...versions.keys(),
    ]);
    const lines = new Map<string, any>();
    for (const [ver, list] of versions) {
      list.sort(
        (a, b) =>
          a.n.localeCompare(b.n, "zh", { numeric: true }) ||
          a.lesson.localeCompare(b.lesson),
      );
      const key = JSON.stringify(
        list.map((a) => [a.lesson || a.key, a.n, a.star]),
      );
      const line = lines.get(key) || {
        vers: [],
        text: list.map((a) => (a.n || "練習") + (a.star ? "☆" : "")).join("、"),
      };
      line.vers.push(ver);
      lines.set(key, line);
    }
    for (const line of lines.values())
      result.push(
        (subject === sub ? "" : subject[0] + " ") +
          (line.vers.length === all.length && all.length > 1
            ? ""
            : line.vers.map((v) => v[0]).join("") + " ") +
          line.text,
      );
  }
  for (const task of unique(plans.map((p) => p.custom)))
    result.push(
      ["閱讀", "複習", "訂正", "補寫", "彈性"].find((v) =>
        String(task).includes(v),
      ) || "活動",
    );
  return result;
}

let undoWeek: any;
// The app remounts on week navigation. Carry display state across that render only.
let nextWeekView:
  { board: boolean; full: boolean; origin?: string } | undefined;
let resumeDay: string | undefined;
import { parseLine, fits } from "./quick";
function Quick({ t, active, items, today, commit, edit, get }) {
  const [text, input] = useState(""),
    [preview, set] = useState<any>(null);
  const d = active.d,
    sub = active.subject;
  function prepare(e) {
    e.preventDefault();
    const q = parseLine(text);
    if (!q)
      return set({
        error:
          "請輸入課次與回次，例如「三四 L11 第一回」或「六年級 U4 總複習」。",
      });
    const records = collect(t, today).rows;
    const rows: any[] = [];
    for (const { g, info } of active.cells) {
      if (!q.grades.includes(g)) continue;
      const p = phase(t, g, d),
        people = audience(t, g, sub, d);
      if (
        q.grades.length === grades.length &&
        !people.length &&
        active.cells.some((c) => audience(t, c.g, sub, d).length)
      )
        continue;
      const warn = (message) => rows.push({ g, info, message });
      if (info.closed || info.sub !== sub) {
        warn("停排或當日科目不同");
        continue;
      }
      const versions = unique(people.map((a) => a.ver)).filter(
        (v) => !q.ver || q.ver === v,
      );
      if (people.some((a) => !a.ver)) warn("有學生未指定版本，請先確認");
      if (!versions.length) {
        if (!people.length || people.every((a) => a.ver))
          warn("沒有適用的學生版本");
        continue;
      }
      for (const v of versions) {
        const students = people.filter((a) => a.ver === v);
        const schools = t.schools.filter(
          (sc) =>
            students.some((a) => a.school === sc.id) &&
            !info.breaks.includes(sc.name) &&
            !info.exams.includes(sc.name),
        );
        if (!schools.length) {
          warn(v + " 當日停排");
          continue;
        }
        const found = items.filter(
          (x) =>
            x.grade === g &&
            x.ver === v &&
            x.sub === sub &&
            x.kind !== "排除" &&
            [phases[p], "跨階段"].includes(x.phase) &&
            fits(x, q),
        );
        if (found.length !== 1) {
          warn(v + (found.length ? " 有多筆符合" : " 查無對應目錄"));
          continue;
        }
        const x = found[0],
          past = t.plans.filter(
            (a) =>
              a.grade === g &&
              (assessmentId(a) === x.id ||
                (a.quick?.ver === v &&
                  a.quick?.sub === sub &&
                  num(a.quick) === num(x))),
          );
        const targets = schools.filter(
          (sc) => !past.some((a) => a.date === d && a.school === sc.id),
        );
        const done = unique(
          records
            .filter(
              (r) =>
                students.some((a) => a.id === r.person) &&
                r.state === 4 &&
                (r.cycle ?? t.plans.find((a) => a.id === r.plan)?.p) === p &&
                (r.adjustedItem
                  ? r.adjustedItem === x.id
                  : r.assessment === x.id ||
                    past.some(
                      (a) => a.id === r.plan && assessmentId(a) === x.id,
                    )),
            )
            .map((r) => r.person),
        );
        const redeem = q.star && canRedeem({ redeem: true }, x);
        const notes = [
          past.length &&
            "曾安排 " + unique(past.map((a) => md(a.date))).join("、"),
          done.length && done.length + " 人已完成",
          q.star && !redeem && "不開放兌換，將不加 ☆",
          targets.length < schools.length && "今日重複的安排會略過",
          students.some((a) => !schools.some((s) => s.id === a.school)) &&
            "略過考試或放假學校",
          t.plans.some(
            (a) =>
              a.grade === g &&
              a.date === d &&
              get(a)?.ver === v &&
              assessmentId(a) !== x.id,
          ) && "當日已有其他安排，將追加",
        ].filter(Boolean);
        rows.push({
          g,
          info,
          message:
            [v, x.unit, x.name, x.test, "第" + num(x) + "回", x.kind]
              .filter(Boolean)
              .join(" · ") + (redeem ? " ☆" : ""),
          notes: notes.join(" · "),
          selected:
            targets.length > 0 &&
            !done.length &&
            !past.length &&
            (!q.star || redeem),
          plans: targets.map((sc) => ({
            school: sc.id,
            grade: g,
            date: d,
            p,
            subject: sub,
            done: false,
            redeem,
            item: x.id,
          })),
        });
      }
    }
    set(rows.length ? { rows } : { error: "請確認年級與課次。" });
  }
  const next =
    preview?.rows?.filter((r) => r.selected).flatMap((r) => r.plans) || [];
  return (
    <>
      <form className="fastLine" onSubmit={prepare}>
        <input
          aria-label="快速安排"
          placeholder="快速安排 · L12 第二回"
          value={text}
          onChange={(e) => {
            input(e.target.value);
            set(null);
          }}
          required
        />
        <button>預覽</button>
      </form>
      {preview?.error && <small role="alert">{preview.error}</small>}
      {preview?.rows && (
        <dialog
          className="fastDialog"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => set(null)}
        >
          <h3>
            {md(d)} · {sub}　安排預覽
          </h3>
          <p>{text}</p>
          {preview.rows.map((r, i) => (
            <div key={i}>
              <label>
                {r.plans?.length ? (
                  <input
                    type="checkbox"
                    checked={r.selected}
                    onChange={() =>
                      set({
                        rows: preview.rows.map((a) =>
                          a === r ? { ...a, selected: !a.selected } : a,
                        ),
                      })
                    }
                  />
                ) : null}
                {r.g}　{r.message}
              </label>
              {r.notes && <small>{r.notes}</small>}
              {!r.plans && !r.info.closed && (
                <button
                  onClick={() => {
                    set(null);
                    edit({ g: r.g, d, info: r.info });
                  }}
                >
                  手動確認
                </button>
              )}
            </div>
          ))}
          <footer>
            <button onClick={() => set(null)}>取消</button>
            <button
              disabled={!next.length}
              className="dark"
              onClick={() => {
                commit([...t.plans, ...next.map((a) => ({ ...a, id: uid() }))]);
                set(null);
                input("");
              }}
            >
              確認安排 {preview.rows.filter((r) => r.selected).length} 組
            </button>
          </footer>
        </dialog>
      )}
    </>
  );
}
export default function Week({
  t,
  date,
  today,
  persist,
  navigate,
  tools,
  changeSubject,
}) {
  const [board, setBoard] = useState(nextWeekView?.board ?? false),
    [cell, edit] = useState<any>(null),
    [, tick] = useState(0);
  const days = week.slice(0, 5).map((_, i) => add(monday(date), i));
  const [picked, selectDay] = useState(
    nextWeekView?.origin || resumeDay || today,
  );
  const selectedDay = days.includes(picked) ? picked : days[0];
  React.useEffect(
    () => () => {
      if (!document.querySelector(".weekView")) resumeDay = undefined;
    },
    [],
  );
  const items = catalog(t),
    index = new Map<string, any>(items.map((x) => [x.id, x])),
    get = (p) => p.quick || index.get(p.item);
  const day = (d, g) => planDay(t, phase(t, g, d), g, d);
  const subset = t.plans.filter((p) => days.includes(p.date));
  const exceptions = unique(
    subset.flatMap((p) =>
      (p.personal || []).map((ex) => {
        const a = t.roster?.find((a) => a.id === ex.person),
          x = index.get(ex.item);
        return (
          "週" +
          week[days.indexOf(p.date)] +
          " ｜ " +
          p.grade[0] +
          "年級 " +
          (a?.code || "—") +
          "　" +
          (ex.mode === "skip"
            ? "免寫第" + num(get(p) || {}) + "回"
            : (ex.mode === "extra" ? "加寫" : "改寫") +
              "第" +
              (x?.num || ex.num || "—") +
              "回") +
          (ex.redeem ? "☆" : "")
        );
      }),
    ),
  );
  const shownExceptions = exceptions.filter(
    (v) => board || v.startsWith("週" + week[days.indexOf(selectedDay)] + " "),
  );
  function commit(plans) {
    undoWeek = { t, before: t.plans, after: plans, register: t.register };
    t.plans = plans;
    persist();
    undoWeek.saved = t.register;
    tick((n) => n + 1);
  }
  const undo = (
    <button
      aria-label="復原"
      title="復原"
      disabled={
        undoWeek?.t !== t ||
        undoWeek?.after !== t.plans ||
        undoWeek?.saved !== t.register
      }
      onClick={() => {
        t.plans = undoWeek.before;
        t.register = undoWeek.register;
        undoWeek = null;
        persist();
        tick((n) => n + 1);
      }}
    >
      <Undo2 size={16} />
    </button>
  );
  const [full, setFull] = useState(nextWeekView?.full ?? false);
  function shiftWeek(offset: number) {
    resumeDay = undefined;
    nextWeekView = { board, full, origin: board ? picked : undefined };
    navigate(add(date, offset));
    window.scrollTo(0, 0);
  }
  React.useLayoutEffect(() => {
    nextWeekView = undefined;
    if (!document.querySelector(".overlay")) resumeDay = undefined;
  }, []);
  React.useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    function closeMenus(event) {
      document
        .querySelectorAll<HTMLDetailsElement>(".wkMenu[open]")
        .forEach((m) => {
          if (
            event.key === "Escape" ||
            (event.type === "click" &&
              !m.querySelector("summary")?.contains(event.target) &&
              !event.target.closest("input"))
          )
            m.open = false;
        });
    }
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("click", closeMenus);
    document.addEventListener("keydown", closeMenus);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("click", closeMenus);
      document.removeEventListener("keydown", closeMenus);
    };
  }, []);
  async function toggleFull() {
    if (full) {
      if (document.fullscreenElement) await document.exitFullscreen();
      setFull(false);
    } else {
      try {
        await document.documentElement.requestFullscreen();
      } catch {
        setFull(true);
      }
    }
  }
  const columns = days.map((d, i) => {
    const subject = day(d, grades[0]).sub;
    const cells = grades.map((g) => {
      const info = day(d, g);
      const rows = grouped(
        subset.filter((p) => p.grade === g && p.date === d),
      ).map((a) => a[0]);
      const lines = announcement(t, g, d, info.sub, rows, items, get);
      const content = (
        <>
          {info.sub !== subject && <small>{info.sub}</small>}
          {lines.map((line, j) => (
            <span key={j}>{line}</span>
          ))}
        </>
      );
      return { g, info, content, empty: !lines.length && info.sub === subject };
    });
    return { d, subject, cells, label: "週" + week[i] };
  });
  const active = columns.find((c) => c.d === selectedDay)!;
  const controls = (
    <div className="weekRange">
      <button aria-label="上一週" onClick={() => shiftWeek(-7)}>
        <ChevronLeft />
      </button>
      <time>
        {days[0].slice(0, 4)}　{md(days[0])} – {md(days[4])}
      </time>
      <button aria-label="下一週" onClick={() => shiftWeek(7)}>
        <ChevronRight />
      </button>
    </div>
  );
  return (
    <section
      className={
        "wk weekView" + (board ? " wkBoard" : "") + (full ? " wkFull" : "")
      }
    >
      {board ? (
        <div className="boardBar">
          <button
            aria-label="退出"
            title="返回每週計畫"
            onClick={() => {
              if (full) void toggleFull();
              if (!days.includes(picked)) {
                nextWeekView = { board: false, full: false, origin: picked };
                navigate(picked);
              } else setBoard(false);
            }}
          >
            <ArrowLeft />
          </button>
          {controls}
          <button
            aria-label={full ? "退出全螢幕" : "全螢幕"}
            onClick={toggleFull}
          >
            {full ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
      ) : (
        <>
          <div className="weekTop">
            <h2>
              <PrintMark type="leaves" />
              每週計畫
            </h2>
            <button
              className="boardSwitch"
              aria-label="黑板模式"
              onClick={() => {
                selectDay(selectedDay);
                setBoard(true);
                window.scrollTo(0, 0);
              }}
            >
              <Presentation />
              黑板
            </button>
          </div>
          <div className="weekActions">
            {controls}

            {undo}
            <button
              aria-label="兌換說明"
              onClick={() => alert("☆ 表示可用點數兌換免寫。")}
            >
              <Info size={17} />
            </button>
            <details className="wkMenu">
              <summary aria-label="更多">
                <Ellipsis />
              </summary>
              <div>
                <input
                  type="date"
                  aria-label="跳至日期"
                  value={date}
                  onChange={(e) => {
                    if (e.target.value) navigate(e.target.value);
                    e.target.closest("details")!.open = false;
                  }}
                />
                <button
                  onClick={() => {
                    resumeDay = today;
                    navigate(today);
                  }}
                >
                  本週
                </button>
                {tools}
              </div>
            </details>
          </div>
          <div className="leafBook">
            <div className="leafIndex" role="group" aria-label="本週日期">
              {columns.map(({ d, subject, label, cells }) => (
                <button
                  data-rest={cells.every((c) => c.info.closed)}
                  key={d}
                  aria-label={md(d) + " " + label + " " + (subject || "未分配")}
                  aria-pressed={active.d === d}
                  style={
                    {
                      "--tab": subjectMarks[subject]?.fill || "#D6D6DB",
                    } as React.CSSProperties
                  }
                  onClick={() => selectDay(d)}
                >
                  <time
                    dateTime={d}
                    aria-current={today === d ? "date" : undefined}
                  >
                    {Number(d.slice(-2))}
                  </time>
                  {!cells.every((c) => c.info.closed) && (
                    <SubjectMark
                      subject={subject}
                      fallback={subject?.[0] || "–"}
                    />
                  )}
                </button>
              ))}
            </div>
            <article className="dayPlan" data-day={active.d}>
              <div className="leafFade" key={active.d}>
                <div className="dayHeading">
                  <div className="leafDate">
                    <time
                      dateTime={active.d}
                      aria-current={today === active.d ? "date" : undefined}
                    >
                      {md(active.d)}
                    </time>{" "}
                    <small>星期{active.label[1]}</small>
                  </div>
                  <div className="daySubject">
                    <SubjectMark
                      subject={active.subject}
                      fallback={active.subject?.[0] || "–"}
                    />
                    {active.subject || "未分配"}
                  </div>
                  <details className="wkMenu">
                    <summary aria-label={md(active.d) + " 當日操作"}>
                      <Ellipsis />
                    </summary>
                    <div
                      onClickCapture={() => {
                        resumeDay = active.d;
                      }}
                    >
                      {changeSubject(active.d, phase(t, grades[0], active.d))}
                    </div>
                  </details>
                </div>
                {!active.cells.every((c) => c.info.closed) && (
                  <Quick {...{ t, active, items, today, commit, edit, get }} />
                )}
                <div className="leafPage">
                  {active.cells.every((c) => c.info.closed) && (
                    <div className="leafRest">
                      {active.cells[0].info.type ||
                        active.cells[0].info.notes.join("、") ||
                        "休假"}
                    </div>
                  )}
                  {active.cells.map(({ g, info, content, empty }) =>
                    info.closed && empty ? null : (
                      <button
                        key={g}
                        className="gradeEntry"
                        aria-label={g + " " + md(active.d)}
                        onClick={() => edit({ g, d: active.d, info })}
                      >
                        <span aria-hidden="true" className="entryGrade">
                          {g[0]}
                        </span>
                        <span className="entryLines">
                          {content}
                          {empty && <small>–</small>}
                        </span>
                      </button>
                    ),
                  )}
                </div>
              </div>
            </article>
          </div>
        </>
      )}
      <div className="wkSheet">
        <table>
          <thead>
            <tr>
              <th scope="col">年級</th>
              {columns.map(({ d, label, subject }) => (
                <th key={d} scope="col">
                  <small>
                    {label} <time>{md(d)}</time>
                  </small>
                  <b
                    style={{
                      backgroundColor:
                        subjectMarks[subject]?.fill || "var(--soft)",
                    }}
                  >
                    {subject || "—"}
                  </b>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grades.map((g, i) => (
              <tr key={g}>
                <th scope="row">{g[0]}</th>
                {columns.map(({ d, cells }) => (
                  <td key={d}>{cells[i].content}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="wkFoot">
        {exceptions.length > 0 && (
          <div>
            <strong className={shownExceptions.length ? "" : "printOnly"}>
              個別任務
            </strong>
            {exceptions.map((v) => (
              <div
                key={v}
                className={shownExceptions.includes(v) ? "" : "printOnly"}
              >
                {v}
              </div>
            ))}
          </div>
        )}
        {board ? <small>☆ 可用點數兌換</small> : null}
      </div>
      {cell && (
        <Editor
          {...{ ...cell, t, today, commit, get, items }}
          close={() => edit(null)}
        />
      )}
    </section>
  );
}

function Editor({
  g,
  d,
  info,
  t: original,
  today,
  commit: savePlans,
  get,
  items,
  close,
}) {
  const [draft, setDraft] = useState<any[]>([original.plans]);
  const t = { ...original, plans: draft[draft.length - 1] };
  const commit = (plans) => setDraft((stack) => [...stack, plans]);
  const undo = (
    <button
      aria-label="復原"
      disabled={draft.length === 1}
      onClick={() => setDraft(draft.slice(0, -1))}
    >
      <Undo2 />
    </button>
  );
  const [sub, setSub] = useState(info.sub || "彈性");
  const p = phase(t, g, d),
    live = t.plans.filter((a) => a.grade === g && a.date === d);
  const pool = items.filter(
    (x) =>
      x.grade === g &&
      x.sub === sub &&
      x.kind !== "排除" &&
      [phases[p], "跨階段"].includes(x.phase),
  );
  const optionsFor = (v) =>
    unique([
      ...applicable(original, g, v, d, items),
      ...original.plans
        .filter((a) => a.grade === g && get(a)?.sub === v && a.date === d)
        .map((a) => get(a)?.ver),
    ]);
  const options = optionsFor(sub);
  const manualOptions = applicable(original, g, sub, d, items).length
    ? options
    : publishers;
  const [selected, choose] = useState(() => optionsFor(sub)),
    [query, search] = useState(""),
    [manual, number] = useState(""),
    [manualVer, setVer] = useState("");
  const records = React.useMemo(
    () => collect(original, today).rows,
    [original, today],
  );
  const planIndex = new Map<string, any>(original.plans.map((a) => [a.id, a]));
  const scheduled = (x) =>
    t.plans.filter((a) => a.p === p && assessmentId(a) === x.id);
  function history(x) {
    const past = original.plans.filter(
        (a) => a.p === p && assessmentId(a) === x.id && a.date !== d,
      ),
      ids = past.map((a) => a.id);
    const other =
      x.phase === "跨階段"
        ? t.plans.filter((a) => a.p !== p && assessmentId(a) === x.id)
        : [];
    const people = audience(t, g, x.sub, d).filter((a) => a.ver === x.ver);
    const rows = records.filter(
      (r) =>
        (planIndex.get(r.plan)?.p ?? r.cycle) === p &&
        r.grade === g &&
        r.sub === x.sub &&
        r.ver === x.ver,
    );
    const adjusted = unique([
      ...past.flatMap((a) =>
        (a.personal || [])
          .filter((e) => e.mode === "replace")
          .map((e) => e.person),
      ),
      ...rows
        .filter((r) => ids.includes(r.plan) && r.adjustedItem && !r.extra)
        .map((r) => r.person),
    ]);
    const hits = rows.filter((r) =>
      r.adjustedItem
        ? !!x.id && r.adjustedItem === x.id
        : ids.includes(r.plan) ||
          r.assessment === x.id ||
          (!r.assessment &&
            x.book &&
            r.book === x.book &&
            String(r.num) === String(x.num)),
    );
    const active = unique([
      ...people.map((a) => a.id),
      ...hits
        .filter((r) =>
          audience(t, g, x.sub, d).some((a) => a.id === r.person && !a.ver),
        )
        .map((r) => r.person),
    ]);
    const completed = active.filter((id) =>
      hits.some((r) => r.person === id && r.state === 4),
    ).length;
    const latest = active
      .map(
        (id) =>
          hits
            .filter((r) => r.person === id)
            .sort((a, b) => b.date.localeCompare(a.date))[0],
      )
      .filter(Boolean);
    const count = (k) => latest.filter((a) => a.state === k).length;
    return [
      other.length &&
        phases[1 - p] +
          "曾安排 " +
          unique(other.map((a) => a.date))
            .sort()
            .map(md)
            .join("、"),
      past.length &&
        "曾安排 " +
          unique(past.map((a) => a.date))
            .sort()
            .map(md)
            .join("、"),
      adjusted.length && adjusted.length + " 人改寫",
      active.length &&
        latest.length &&
        (completed === active.length
          ? "全體已完成"
          : completed + "／" + active.length + " 人完成"),
      ...stages.map(
        (v, i) =>
          i !== 4 &&
          count(i) &&
          count(i) +
            " 人" +
            (["待補寫", "尚未寫完", "已作答待批改", "", "", "兌換免寫"][i] ||
              v),
      ),
      latest.some((r) => r.corrected) &&
        latest.filter((r) => r.corrected).length + " 人已訂正",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const advanced = (x) =>
    /進階|弱點|補強|加強/.test([x.name, x.test, x.note].join(""));
  const scores = new Map(
    pool.map((x) => [
      x.id,
      (scheduled(x).length ? 10 : 0) +
        (advanced(x) ? 4 : types.indexOf(x.kind)),
    ]),
  );
  const rank = (x) => Number(scores.get(x.id));
  const ordered = pool
    .filter((x) => selected.includes(x.ver))
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        unit(a).localeCompare(unit(b), "zh", { numeric: true }) ||
        String(a.num).localeCompare(String(b.num), "zh", { numeric: true }),
    );
  const limit = ["自然", "社會"].includes(sub)
    ? 2
    : ["國語", "數學"].includes(sub)
      ? 1
      : 0;
  const suggested = new Set(
    selected.flatMap((v) =>
      ordered
        .filter((x) => x.ver === v && rank(x) < 2)
        .slice(
          0,
          Math.max(
            0,
            limit -
              grouped(
                live.filter((a) => get(a)?.ver === v && get(a)?.sub === sub),
              ).length,
          ),
        )
        .map((x) => x.id),
    ),
  );
  function matches(x, v) {
    if (v === x.ver) return [x];
    return pool.filter(
      (y) =>
        y.ver === v &&
        unit(x) &&
        unit(x) === unit(y) &&
        String(x.num) === String(y.num),
    );
  }
  function addRound(x, versions = [x.ver]) {
    const next: any[] = [],
      warnings: string[] = [];
    for (const v of versions) {
      const found = matches(x, v);
      if (found.length !== 1) {
        warnings.push(v + (found.length ? "有多筆對應" : "無對應項目"));
        continue;
      }
      const y = found[0];
      if (
        live.some((a) =>
          y.id
            ? assessmentId(a) === y.id
            : a.quick?.ver === v &&
              a.quick.sub === sub &&
              num(a.quick) === num(y),
        )
      ) {
        warnings.push(v + "已安排");
        continue;
      }
      const schools = versionSchools(t, g, sub, v, d).filter(
        (s) => !info.breaks.includes(s.name) && !info.exams.includes(s.name),
      );
      if (!schools.length) {
        warnings.push(v + "無適用學校或當日停排");
        continue;
      }
      for (const sc of schools)
        next.push({
          id: uid(),
          school: sc.id,
          grade: g,
          date: d,
          p,
          subject: sub,
          done: false,
          redeem: false,
          ...(y.id ? { item: y.id } : { quick: y }),
        });
    }
    if (!next.length) return alert(warnings.join("、"));
    if (
      warnings.length &&
      !confirm(warnings.join("、") + "。只安排其餘已核對的版本？")
    )
      return;
    commit([...t.plans, ...next]);
    number("");
  }
  return (
    <dialog
      className="wkEdit leafEdit"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={close}
    >
      <div className="wkBar editTitle">
        <SubjectMark subject={sub} fallback={sub[0]} />
        <strong>
          {g} · {md(d)} · {phases[p]} · {sub}
        </strong>
        {undo}
      </div>
      <div className="pickBody">
        {grouped(live).map((group) => {
          const a = group[0],
            x = a.quick ? { ...a.quick, id: assessmentId(a) } : get(a),
            locked = group.some((z) => z.done || tracked(t, z.id));
          const update = (fn) =>
            commit(t.plans.flatMap((z) => (group.includes(z) ? fn(z) : [z])));
          return (
            <details className="wkRow" key={a.id}>
              <summary>
                {x ? description(x) : a.custom || "原評量已移除"}
                {x && canRedeem(a, x) ? " ☆" : ""}
                {group.some((a) => a.personal?.length) ? " · 個別任務" : ""}
              </summary>
              <div className="wkBar">
                {x?.kind === "一般" && (
                  <label>
                    <input
                      type="checkbox"
                      checked={canRedeem(a, x)}
                      disabled={locked}
                      onChange={() =>
                        update((z) => [{ ...z, redeem: !canRedeem(a, x) }])
                      }
                    />
                    ☆ 開放兌換
                  </label>
                )}
                {locked ? (
                  <small>已有執行或登記紀錄</small>
                ) : (
                  <button onClick={() => update(() => [])}>取消安排</button>
                )}
              </div>
              {x && (
                <>
                  <small>{history(x)}</small>
                  <Personal
                    {...{ group, t, x, d, g, items, get, commit, records }}
                  />
                </>
              )}
            </details>
          );
        })}
        {!info.open ? (
          <p>{info.sub} · 暫停安排</p>
        ) : (
          <>
            <div className="pickVersions">
              {options.map((v) => (
                <button
                  key={v}
                  aria-pressed={selected.includes(v)}
                  onClick={() =>
                    choose(
                      selected.includes(v)
                        ? selected.filter((b) => b !== v)
                        : [...selected, v],
                    )
                  }
                >
                  {v}
                </button>
              ))}
              {!!options.length && (
                <button
                  className="allVer"
                  onClick={() =>
                    choose(selected.length === options.length ? [] : options)
                  }
                >
                  {selected.length === options.length ? "取消全選" : "全選"}
                </button>
              )}
            </div>
            {!options.length ? (
              <p>尚未設定適用版本，可手動新增評量。</p>
            ) : !selected.length ? (
              <p>請選擇出版社</p>
            ) : (
              <>
                <input
                  className="pickSearch"
                  type="search"
                  aria-label="搜尋回數、單元"
                  placeholder="搜尋回數、單元"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </>
            )}
            <details className="manualPick">
              <summary>＋ 手動新增評量</summary>
              <div className="wkBar">
                <select
                  aria-label="科目"
                  value={sub}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSub(v);
                    choose(optionsFor(v));
                    setVer("");
                    search("");
                    number("");
                  }}
                >
                  {unique([sub, ...subjects, "複習"]).map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
                <select
                  aria-label="手動出版社"
                  value={manualOptions.includes(manualVer) ? manualVer : ""}
                  onChange={(e) => setVer(e.target.value)}
                >
                  <option value="">選擇出版社</option>
                  {manualOptions.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  placeholder="手動輸入回數"
                  value={manual}
                  onChange={(e) => number(e.target.value)}
                />
                <button
                  disabled={
                    !manualVer ||
                    !manualOptions.includes(manualVer) ||
                    !Number.isInteger(+manual) ||
                    +manual < 1
                  }
                  onClick={() => {
                    const found = pool.filter(
                      (x) =>
                        x.ver === manualVer &&
                        String(x.num) === String(+manual),
                    );
                    if (found.length > 1)
                      return alert("同回有多份評量，請從目錄選取。");
                    addRound(
                      found[0] || {
                        sub,
                        ver: manualVer,
                        name: "第" + Number(manual) + "回",
                        kind: "必寫",
                      },
                    );
                  }}
                >
                  加入
                </button>
              </div>
            </details>
            {options
              .filter((v) => selected.includes(v))
              .map((v) => {
                const list = ordered.filter(
                  (x) => x.ver === v && description(x).includes(query.trim()),
                );
                return (
                  <section className="pickGroup" key={v}>
                    <h3>{v}</h3>
                    {!list.length && (
                      <small>{query ? "找不到相符評量" : "尚無適用目錄"}</small>
                    )}
                    {list.map((x) => {
                      const taken = live.some((a) => assessmentId(a) === x.id);
                      const others = selected
                        .filter((w) => w !== v)
                        .map((w) => ({ w, found: matches(x, w) }));
                      const past = history(x);
                      return (
                        <div key={x.id} className="pickLine">
                          <button
                            className="wkPick"
                            disabled={taken}
                            aria-pressed={taken}
                            onClick={() => addRound(x)}
                          >
                            <span>
                              {suggested.has(x.id) && <em>建議</em>}第{num(x)}
                              回　{x.unit} {x.name} {x.test}
                            </span>
                            <small>
                              {x.kind}　{pages(x)}
                              {taken ? "　已選" : ""}
                            </small>
                            {past && <small className="pastMark">{past}</small>}
                          </button>
                          {!!others.length && !taken && (
                            <details className="sharedPick">
                              <summary>共選</summary>
                              {others.map(({ w, found }) => (
                                <small key={w}>
                                  {found.length === 1
                                    ? description(found[0]) +
                                      " " +
                                      history(found[0])
                                    : w +
                                      (found.length
                                        ? " 有多筆對應"
                                        : " 無對應項目")}
                                </small>
                              ))}
                              <button onClick={() => addRound(x, selected)}>
                                一起選取
                              </button>
                            </details>
                          )}
                        </div>
                      );
                    })}
                  </section>
                );
              })}
          </>
        )}
      </div>
      <div className="pickActions">
        <span>已選 {grouped(live).length} 回</span>
        <button onClick={close}>取消</button>
        <button
          className="dark"
          onClick={() => {
            if (t.plans !== original.plans) savePlans(t.plans);
            close();
          }}
        >
          確認安排
        </button>
      </div>
    </dialog>
  );
}
function Personal({ group, t, x, d, g, items, get, commit, records }) {
  const people = audience(t, g, x.sub, d).filter(
    (a) => group.some((p) => p.school === a.school) && a.ver === x.ver,
  );
  const [person, select] = useState(""),
    [mode, setMode] = useState("replace"),
    [item, setItem] = useState("");
  const alternatives = items.filter(
    (y) =>
      y.grade === g &&
      y.sub === x.sub &&
      y.ver === x.ver &&
      y.kind !== "排除" &&
      y.id !== x.id,
  );
  const target = people.find((a) => a.id === person),
    plan = group.find((p) => p.school === target?.school);
  const update = (a, list) =>
    commit(t.plans.map((p) => (p === a ? { ...p, personal: list } : p)));
  const locked = (a, id, extra = "") =>
    records.some(
      (r) => r.changed && r.id === a.id + ":" + id + (extra ? ":" + extra : ""),
    );
  return (
    <details>
      <summary>個別任務</summary>
      {group.flatMap((a) =>
        (a.personal || []).map((e) => (
          <div key={e.id} className="wkBar">
            {t.roster.find((b) => b.id === e.person)?.code}{" "}
            {e.mode === "skip"
              ? "不用寫"
              : (e.mode === "extra" ? "加寫" : "改寫") + e.num}
            <button
              disabled={locked(a, e.person, e.mode === "extra" ? e.id : "")}
              onClick={() =>
                update(
                  a,
                  a.personal.filter((b) => b !== e),
                )
              }
            >
              移除
            </button>
          </div>
        )),
      )}
      {!people.length ? (
        <small>尚無對應版本，請到「更多」開啟學生管理設定科目版本。</small>
      ) : (
        <>
          <select
            aria-label="學生代號"
            value={person}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">選擇學生</option>
            {people.map((a) => (
              <option value={a.id} key={a.id}>
                {a.name ? a.name + " · " + a.code : a.code}
              </option>
            ))}
          </select>
          <select
            aria-label="任務方式"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="replace">替換原任務</option>
            <option value="extra">額外安排</option>
            <option value="skip">不用寫</option>
          </select>
          {mode !== "skip" && (
            <select
              aria-label="替代回數"
              value={item}
              onChange={(e) => setItem(e.target.value)}
            >
              <option value="">選擇回數</option>
              {alternatives.map((y) => (
                <option key={y.id} value={y.id}>
                  {description(y)}
                </option>
              ))}
            </select>
          )}
          <button
            disabled={!plan || (mode !== "skip" && !item)}
            onClick={() => {
              const list = plan.personal || [];
              if (mode !== "extra" && locked(plan, person))
                return alert("已有登記紀錄，請在紀錄中調整");
              if (
                list.some(
                  (e) =>
                    e.person === person &&
                    ((mode !== "extra" && e.mode !== "extra") ||
                      (mode !== "skip" && e.item === item)),
                )
              )
                return alert("已有個別安排，請先移除原設定");
              const y =
                mode === "skip"
                  ? null
                  : alternatives.find((a) => a.id === item);
              update(plan, [
                ...list,
                {
                  id: uid(),
                  person,
                  mode,
                  item: y?.id,
                  num: y?.num,
                  redeem: false,
                },
              ]);
            }}
          >
            加入個別任務
          </button>
        </>
      )}
    </details>
  );
}
