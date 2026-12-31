import React, { useState } from "react";
import {
  CalendarDays,
  X,
  ChevronRight,
  Info,
  SlidersHorizontal,
} from "lucide-react";
import {
  add,
  monday,
  md,
  wd,
  week,
  grades,
  phases,
  planSubjects,
  semesterStats,
  cycleFor,
  setSubject,
} from "./model";
import "./semester.css";
import { subjectMarks } from "./SubjectMark";

function Dates({
  label,
  pair,
  change,
  enabled = true,
  toggle = null as null | (() => void),
}) {
  return (
    <fieldset>
      <legend>
        {label}
        {toggle && (
          <button
            type="button"
            role="switch"
            aria-label={label}
            aria-checked={enabled}
            onClick={toggle}
          >
            <i />
          </button>
        )}
      </legend>
      {enabled && (
        <div className="spPair">
          {[0, 1].map((i) => (
            <React.Fragment key={i}>
              {i === 1 && <span>—</span>}
              <input
                type="date"
                aria-label={label + (i ? "結束" : "開始")}
                value={pair[i] || ""}
                onChange={(e) => {
                  const a = [...pair];
                  a[i] = e.target.value;
                  change(a);
                }}
              />
            </React.Fragment>
          ))}
        </div>
      )}
    </fieldset>
  );
}
const palette = Object.keys(subjectMarks);
function dateError(edit) {
  for (const k of ["span", "intro", "review"]) {
    if (k !== "span" && !edit.enabled[k]) continue;
    const [a, b] = edit[k];
    if (!a || !b) return "請填寫完整的起訖日期。";
    if (b < a) return "結束日不可早於開始日。";
    if (k === "span" && add(a, 369) < b) return "請確認週期在一年內。";
  }
  if (
    edit.enabled.intro &&
    edit.enabled.review &&
    edit.intro[1] >= edit.review[0] &&
    edit.review[1] >= edit.intro[0]
  )
    return "兩個特殊週的日期不可重疊。";
  return "";
}
const displayWeek = [week[6], ...week.slice(0, 6)];
function DateShape({ sub }: { sub: string }) {
  if (!sub || sub === "休假") return null;
  const shape = {
    國語: <circle cx="20" cy="20" r="18" />,
    社會: <rect x="3.5" y="3.5" width="33" height="33" rx="9" />,
    數學: (
      <path d="M15 2.7 Q20 0 25 2.7 L33.6 7.6 Q38 10 38 15 V25 Q38 30 33.6 32.4 L25 37.3 Q20 40 15 37.3 L6.4 32.4 Q2 30 2 25 V15 Q2 10 6.4 7.6Z" />
    ),
    自然: (
      <path d="M20 1 C26 1 31 9 36 19 C44 35 37 37 20 37 C3 37 -4 35 4 19 C9 9 14 1 20 1Z" />
    ),
    彈性: (
      <path d="M13 7 C14 -1 26 -1 27 7 C36 4 42 14 35 20 C42 26 36 36 27 33 C26 41 14 41 13 33 C4 36 -2 26 5 20 C-2 14 4 4 13 7Z" />
    ),
    閱讀: <rect x="1" y="6" width="38" height="28" rx="14" fill="#F2F2F4" />,
    複習: (
      <>
        <circle cx="20" cy="20" r="18" />
        <circle
          cx="20"
          cy="20"
          r="15"
          fill="none"
          stroke="#aaaab1"
          strokeWidth=".85"
        />
      </>
    ),
    考試: (
      <circle
        cx="20"
        cy="20"
        r="17.5"
        fill="none"
        stroke="#555559"
        strokeWidth="1.25"
      />
    ),
  }[sub];
  return shape ? (
    <svg
      className="dateShape"
      data-sub={sub}
      aria-hidden="true"
      viewBox="0 0 40 40"
      fill={subjectMarks[sub]?.fill || "#E5E5EA"}
    >
      {shape}
    </svg>
  ) : null;
}
export function Semester({
  t,
  p,
  g,
  today,
  save,
  termControl,
  onGrade,
  onPhase,
}) {
  const plan = semesterStats(t, p, g);
  const cycleDates = () => {
    const c = cycleFor(t, p, true);
    return p === 1 && g === grades[3] && !t.schools[0].upper
      ? (c.six ??= {})
      : c;
  };
  const [panel, show] = useState("");
  const [day, pick] = useState("");
  const [edit, set] = useState<any>({});
  const [error, warn] = useState("");
  const open = (name, data = {}) => {
    warn("");
    set(structuredClone(data));
    show(name);
  };
  const selected = plan.days.find((x) => x.d === day);
  // Rotate only the displayed dates. Scheduling and week calculations stay Monday-based.
  const offset = plan.days.length ? (wd(plan.from) + 1) % 7 : 0;
  const rows = Array.from(
    { length: Math.ceil((offset + plan.days.length) / 7) },
    (_, i) =>
      Array.from({ length: 7 }, (_, n) => plan.days[i * 7 + n - offset]),
  );
  const change = (k) => (value) => set({ ...edit, [k]: value });
  const cycle = () =>
    open("週期與特殊週", {
      span: [plan.from, plan.to],
      intro: plan.intro,
      review: plan.review,
      enabled: {
        intro: plan.intro.some(Boolean),
        review: plan.review.some(Boolean),
      },
    });
  const exams = () =>
    open("各校考試日期", { dates: t.schools.map((sc) => sc.dates) });
  const defaults = () =>
    open("每週預設科目", { week: plan.config.week || t.schedule });
  const dayEdit = (d) => {
    pick(d);
    open("單日安排");
  };
  const breaks = (d) =>
    open("放假與補課", {
      date: d,
      type: t.planDates?.[d] || "",
      schools: t.schools.map((sc) => sc.events[d]?.sub === "休假"),
    });
  const choose = (v) => {
    setSubject(t, p, day, v);
    save();
  };
  const issue = panel === "週期與特殊週" ? dateError(edit) : "";
  const mini = ["學期設定", "行事曆標記", "天數計算"].includes(panel);
  function toggleWeek(k) {
    const enabled = !edit.enabled[k];
    const [from, to] = edit.span;
    const exam =
      plan.firstExam && plan.firstExam >= from && plan.firstExam <= to
        ? plan.firstExam
        : to;
    let dates = edit[k];
    if (enabled && !dates.some(Boolean)) {
      if (k === "intro" && from) dates = [from, add(monday(from), 6)];
      if (k === "review" && exam) dates = [add(exam, -7), add(exam, -1)];
    }
    set({ ...edit, [k]: dates, enabled: { ...edit.enabled, [k]: enabled } });
  }
  function commit(e) {
    e.preventDefault();
    if (mini || issue) return;
    if (panel === "週期與特殊週") {
      const [a, b] = edit.span;
      const c = cycleDates();
      if (a !== plan.from) c.from = a;
      if (b !== plan.to) c.to = b;
      for (const k of ["intro", "review"]) {
        const pair = edit.enabled[k] ? edit[k] : ["", ""];
        if (pair.join() !== plan[k].join()) c[k] = pair;
      }
    } else if (panel === "每週預設科目") {
      cycleFor(t, p, true).week = edit.week;
    } else if (panel === "各校考試日期") {
      for (const dates of edit.dates) {
        for (const n of [1, 3, 5]) {
          if (
            (!dates[n] && dates[n + 1]) ||
            (dates[n + 1] && dates[n + 1] < dates[n])
          )
            return warn("考試請先填開始日，結束日不可早於開始日。");
        }
        if (
          [3, 5].some(
            (n) => dates[n] && dates[1] && dates[n] <= (dates[2] || dates[1]),
          )
        )
          return warn("期末或畢業考應晚於期中考。");
      }
      t.schools.forEach((sc, i) => (sc.dates = edit.dates[i]));
    } else if (panel === "放假與補課") {
      const d = edit.date;
      t.planDates ??= {};
      if (edit.type) t.planDates[d] = edit.type;
      else delete t.planDates[d];
      t.schools.forEach((sc, i) => {
        const prev = sc.events[d];
        if (edit.schools[i] && prev?.sub !== "休假")
          sc.events[d] = { sub: "休假", label: "學校放假", previous: prev };
        else if (!edit.schools[i] && prev?.sub === "休假") {
          if (prev.previous) sc.events[d] = prev.previous;
          else delete sc.events[d];
        }
      });
    }
    save();
  }
  const reset = () => {
    const c = panel === "每週預設科目" ? cycleFor(t, p, true) : cycleDates();
    if (panel === "每週預設科目") delete c.week;
    else for (const k of ["from", "to", "intro", "review"]) delete c[k];
    save();
  };
  return (
    <div className="sp">
      <div className="spHead">
        <h1 aria-label="學期計畫">
          學期計畫
          <button
            aria-label="學期計畫設定"
            title="學期計畫設定"
            onClick={() => open("學期設定")}
          >
            <SlidersHorizontal />
          </button>
        </h1>
        {termControl}
        <div className="tabs">
          {phases.map((v, i) => (
            <button
              key={v}
              aria-pressed={p === i}
              className={p === i ? "active" : ""}
              onClick={() => onPhase(i)}
            >
              {v}
            </button>
          ))}
        </div>
        <button className="spRange" onClick={cycle}>
          <CalendarDays />
          {plan.from && plan.to
            ? md(plan.from) + " – " + md(plan.to)
            : "設定起訖日期"}
        </button>
        {p === 1 && !t.schools[0].upper && (
          <select
            aria-label="考試年級"
            value={g === grades[3] ? g : grades[0]}
            onChange={(e) => onGrade(e.target.value)}
          >
            <option value={grades[0]}>三至五年級</option>
            <option>{grades[3]}</option>
          </select>
        )}
      </div>
      <div className="spSpread">
        <section
          className="spSheet"
          style={{ "--weeks": Math.max(1, rows.length) } as React.CSSProperties}
        >
          <div className="spLine spHeader">
            {displayWeek.map((v) => (
              <span key={v}>{v}</span>
            ))}
          </div>
          {!rows.length && (
            <div className="spEmpty">
              <p>尚未設定完整週期</p>
              <button className="dark" onClick={cycle}>
                設定起訖日期
              </button>
              <button onClick={exams}>設定各校考試</button>
            </div>
          )}
          {rows.map((cells, i) => (
            <div className="spLine" key={i}>
              {cells.map((x, n) => {
                if (!x) return <span key={n} className="spOutside" />;
                const d = x.d,
                  bound = d === plan.from || d.endsWith("-01");
                const tip = [
                  d,
                  x.sub || "未分配",
                  x.type,
                  ...x.notes,
                  x.special,
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <button
                    key={n}
                    type="button"
                    data-date={d}
                    aria-current={d === today ? "date" : undefined}
                    data-sub={x.sub}
                    data-special={x.special}
                    title={tip}
                    aria-label={tip}
                    onClick={() => dayEdit(d)}
                    className={[
                      "spCell",
                      x.special && "spSpecial",
                      !x.open && "spOff",
                      (x.closed ||
                        (x.weekend && !x.open && x.sub !== "考試")) &&
                        "spRest",
                      bound && "spBoundary",
                      d === today && "spNow",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <span data-length={bound ? md(d).length : undefined}>
                      {bound ? md(d) : Number(d.slice(-2))}
                    </span>
                    {!x.closed && <DateShape sub={x.sub} />}
                  </button>
                );
              })}
            </div>
          ))}
          <div className="subjectLegend" role="group" aria-label="科目圖例">
            {Object.keys(subjectMarks).map((v) => (
              <span key={v}>
                <DateShape sub={v} />
                {v}
              </span>
            ))}
            <button aria-label="行事曆標記" onClick={() => open("行事曆標記")}>
              <Info />
            </button>
          </div>
        </section>
        <section className="spDistribution">
          <div className="spCaption">
            <h2>天數分配</h2>

            <button aria-label="天數計算" onClick={() => open("天數計算")}>
              <Info />
            </button>
          </div>
          <div className="dayDots">
            {palette.map((v) => (
              <div key={v}>
                <span>{v}</span>
                <div aria-hidden="true">
                  {Array.from(
                    { length: Math.max(...palette.map((k) => plan.counts[k])) },
                    (_, i) => (
                      <i
                        key={i}
                        style={{
                          background:
                            i < plan.counts[v]
                              ? subjectMarks[v].fill
                              : "#f4f4f6",
                        }}
                      />
                    ),
                  )}
                </div>
                <span>{plan.counts[v]}</span>
              </div>
            ))}
          </div>
          <div className="spSummary">
            {[
              ["一般評量日", plan.ordinary],
              ["閱讀", plan.counts["閱讀"]],
              ["考前複習", plan.counts["複習"]],
              ["未分配", plan.days.filter((x) => x.open && !x.sub).length],
            ].map(([v, k]) => (
              <span key={v}>
                {v} <strong>{k}</strong> 天
              </span>
            ))}
          </div>
        </section>
      </div>
      {panel && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) show("");
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") show("");
          }}
        >
          <form
            className={
              mini ? "spMini" : panel === "週期與特殊週" ? "spCycle" : ""
            }
            key={panel}
            role="dialog"
            aria-label={panel}
            onSubmit={commit}
          >
            <div className="toolbar">
              <h2>
                {panel === "單日安排"
                  ? md(day) + "　星期" + week[wd(day)]
                  : panel}
              </h2>
              <button type="button" aria-label="關閉" onClick={() => show("")}>
                <X />
              </button>
            </div>
            {panel === "學期設定" && (
              <div className="spTools">
                {[
                  ["週期與特殊週", cycle],
                  ["每週預設科目", defaults],
                  ["放假與補課", () => breaks(plan.from || today)],
                  ["各校考試日期", exams],
                ].map(([label, fn]: any) => (
                  <button type="button" key={label} onClick={fn}>
                    {label}
                    <ChevronRight />
                  </button>
                ))}
              </div>
            )}
            {panel === "行事曆標記" && (
              <>
                <div className="spGuide">
                  <p>
                    <DateShape sub="閱讀" />
                    閱讀・預習
                  </p>
                  <p>
                    <DateShape sub="複習" />
                    考前複習
                  </p>
                  <p>
                    <DateShape sub="考試" />
                    考試
                  </p>
                  <p>
                    淡灰日期為休假或週末。點日期可查看各校考試、休假及補課資訊。
                  </p>
                </div>
              </>
            )}
            {panel === "天數計算" && (
              <>
                <p>
                  一般評量日合計國語、社會、數學和自然。色條依這四科與彈性日的天數比例分配。
                </p>
                <p>未分配只計入尚未指定科目的上課日，不含彈性日。</p>
              </>
            )}
            {panel === "單日安排" && selected && (
              <>
                <p>
                  {[
                    selected.sub,
                    selected.type,
                    selected.special,
                    ...selected.notes,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "選擇當天科目"}
                </p>
                {selected.closed ? (
                  <p>全班放假或停排，這天不計入統計。</p>
                ) : (
                  <>
                    <div className="spChoices">
                      {[...planSubjects, ""].map((v) => (
                        <button
                          type="button"
                          key={v}
                          aria-pressed={selected.sub === v}
                          onClick={() => choose(v)}
                        >
                          {v || "清除"}
                        </button>
                      ))}
                    </div>
                    <button type="button" onClick={() => choose(undefined)}>
                      恢復預設安排
                    </button>
                  </>
                )}
                <div className="row">
                  <button
                    className="outline"
                    type="button"
                    onClick={() => breaks(day)}
                  >
                    放假與補課
                  </button>
                  <button type="button" className="outline" onClick={exams}>
                    各校考試日期
                  </button>
                </div>
              </>
            )}
            {panel === "週期與特殊週" && (
              <>
                <Dates
                  label={phases[p] + "週期"}
                  pair={edit.span}
                  change={change("span")}
                />
                <Dates
                  label="閱讀・預習週"
                  pair={edit.intro}
                  enabled={edit.enabled.intro}
                  toggle={() => toggleWeek("intro")}
                  change={change("intro")}
                />
                <Dates
                  label="考前複習週"
                  pair={edit.review}
                  enabled={edit.enabled.review}
                  toggle={() => toggleWeek("review")}
                  change={change("review")}
                />
                {issue && <small role="alert">{issue}</small>}
              </>
            )}
            {panel === "每週預設科目" && (
              <>
                <p>只套用到{phases[p]}，保留手動安排與特殊週。</p>
                {edit.week.map((v, i) => (
                  <label key={i}>
                    星期{week[i]}
                    <select
                      aria-label={"星期" + week[i]}
                      value={v}
                      onChange={(e) =>
                        change("week")(
                          edit.week.map((x, j) =>
                            i === j ? e.target.value : x,
                          ),
                        )
                      }
                    >
                      {planSubjects.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </>
            )}
            {panel === "各校考試日期" && (
              <>
                <p>單日考試只填開始日，清空兩欄可刪除。未確認的日期請留白。</p>
                {t.schools.map((sc, i) => (
                  <section key={sc.id} className="spExam">
                    <h3>
                      {sc.name}
                      {sc.tentative ? "（暫定）" : ""}
                    </h3>
                    {[1, 3, ...(sc.upper ? [] : [5])].map((n) => (
                      <Dates
                        key={n}
                        label={
                          n === 1
                            ? "期中考"
                            : n === 3
                              ? "期末考"
                              : "六年級畢業考"
                        }
                        pair={edit.dates[i].slice(n, n + 2)}
                        change={(v) => {
                          const dates = structuredClone(edit.dates);
                          dates[i].splice(n, 2, ...v);
                          change("dates")(dates);
                        }}
                      />
                    ))}
                  </section>
                ))}
              </>
            )}
            {panel === "放假與補課" && (
              <>
                <label>
                  日期
                  <input
                    type="date"
                    value={edit.date}
                    onChange={(e) => {
                      if (e.target.value) breaks(e.target.value);
                    }}
                  />
                </label>
                <label>
                  全班日程
                  <select
                    value={edit.type}
                    onChange={(e) => change("type")(e.target.value)}
                  >
                    <option value="">一般日程</option>
                    {["國定假日", "全班放假", "補課日"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <h3>學校放假日</h3>
                {t.schools.map((sc, i) => (
                  <label key={sc.id}>
                    <input
                      type="checkbox"
                      checked={edit.schools[i]}
                      onChange={() =>
                        change("schools")(
                          edit.schools.map((x, j) => (i === j ? !x : x)),
                        )
                      }
                    />
                    {sc.name}　
                    {sc.events[edit.date]?.sub === "休假"
                      ? sc.events[edit.date].label
                      : ""}
                  </label>
                ))}
                <small>全校都放假時不排課。補課日可在週末指定科目。</small>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            {!mini && panel !== "單日安排" && (
              <footer>
                {["每週預設科目", "週期與特殊週"].includes(panel) && (
                  <button type="button" onClick={reset}>
                    恢復自動設定
                  </button>
                )}
                <button type="button" onClick={() => show("")}>
                  取消
                </button>
                <button disabled={!!issue} className="dark">
                  套用
                </button>
              </footer>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
