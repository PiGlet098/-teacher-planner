import React, { useState } from "react";
import { CalendarDays, X, ChevronRight } from "lucide-react";
import {
  add,
  monday,
  md,
  wd,
  week,
  range,
  grades,
  phases,
  planSubjects,
  semesterStats,
  cycleFor,
  setSubject,
} from "./model";
import "./semester.css";
import { SubjectMark, subjectMarks } from "./SubjectMark";
import { PrintMark } from "./PrintArt";
import { monthName } from "./widgets";

function Dates({ label, pair, change }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="spPair">
        {[0, 1].map((i) => (
          <input
            type="date"
            key={i}
            aria-label={label + (i ? "結束" : "開始")}
            value={pair[i] || ""}
            onChange={(e) => {
              const a = [...pair];
              a[i] = e.target.value;
              change(a);
            }}
          />
        ))}
      </div>
    </fieldset>
  );
}
const valid = ([a, b]) => (!a && !b) || (!!a && !!b && a <= b);
const short = (v) => (v === "複習" ? "複" : v?.[0] || "");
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
  const rows = plan.days.length
    ? range(monday(plan.from), plan.to).filter((d) => wd(d) === 0)
    : [];
  const change = (k) => (value) => set({ ...edit, [k]: value });
  const cycle = () =>
    open("週期與特殊週", {
      span: [plan.from, plan.to],
      intro: plan.intro,
      review: plan.review,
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
  function commit(e) {
    e.preventDefault();
    if (panel === "週期與特殊週") {
      if (!valid(edit.span) || !valid(edit.intro) || !valid(edit.review))
        return warn("請確認起訖日期，停用特殊週可清空這一組日期。");
      const [a, b] = edit.span;
      if (a && add(a, 369) < b) return warn("請確認週期在一年內。");
      if (
        edit.intro[0] &&
        edit.review[0] &&
        edit.intro[1] >= edit.review[0] &&
        edit.review[1] >= edit.intro[0]
      )
        return warn("兩個特殊週的日期不可重疊。");
      const c = cycleDates();
      if (a !== plan.from) c.from = a;
      if (b !== plan.to) c.to = b;
      for (const k of ["intro", "review"])
        if (edit[k].join() !== plan[k].join()) c[k] = edit[k];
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
        <h1>
          學期計畫
          <PrintMark type="cut" />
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
            <span>週次</span>
            {week.map((v) => (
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
          {rows.map((m, i) => {
            const cells = Array.from({ length: 7 }, (_, n) =>
              plan.days.find((x) => x.d === add(m, n)),
            );
            const boundary = cells.find(
              (x) => x && (x.d === plan.from || x.d.endsWith("-01")),
            );
            const labels = [
              ...new Set(
                cells
                  .filter((x) => x?.open && x.special)
                  .map((x) => x!.special),
              ),
            ];
            return (
              <div className={"spLine" + (boundary ? " newMonth" : "")} key={m}>
                <div className="spNo">
                  {boundary && (
                    <div className="monthInk">
                      <PrintMark type="flower" />
                      {monthName(boundary.d)}
                    </div>
                  )}
                  <b>{String(i + 1).padStart(2, "0")}</b>
                  {labels.map((v) => (
                    <small key={v}>{v}</small>
                  ))}
                </div>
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
                      data-sub={x.sub}
                      data-special={x.special}
                      title={tip}
                      aria-label={tip}
                      onClick={() => dayEdit(d)}
                      className={[
                        "spCell",
                        x.special && "spSpecial",
                        !x.open && "spOff",
                        bound && "spBoundary",
                        d === today && "spNow",
                        x.manual != null && "spHand",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <span>{bound ? md(d) : Number(d.slice(-2))}</span>
                      <SubjectMark subject={x.sub} fallback={short(x.sub)} />
                      <em>
                        {x.exams.length && x.sub !== "考試"
                          ? "考"
                          : x.makeup
                            ? "補"
                            : x.breaks.length && !x.closed
                              ? "休"
                              : ""}
                      </em>
                    </button>
                  );
                })}
              </div>
            );
          })}
          <div className="subjectLegend" role="group" aria-label="科目圖例">
            {Object.keys(subjectMarks).map((v) => (
              <span key={v}>
                <SubjectMark subject={v} />
                {v}
              </span>
            ))}
          </div>
          <div className="spKey">
            <span>小字「考、休」為個別學校日程</span>
            <span>補　補課日</span>
            <span>•　手動安排</span>
          </div>
        </section>
        <aside className="spAside">
          <section>
            <h2>
              天數分配
              <PrintMark type="flower" />
            </h2>
            <div className="spTotals">
              {planSubjects.slice(0, 6).map((v) => (
                <div key={v}>
                  <span className="subKey">
                    {v in subjectMarks ? (
                      <SubjectMark subject={v} />
                    ) : (
                      <i className="inkSubject" data-sub={v} />
                    )}
                    {v}
                  </span>
                  <strong>{plan.counts[v]}</strong> 天
                </div>
              ))}
            </div>
            <div className="spSummary">
              {[
                ["一般評量日", plan.ordinary],
                ["考前複習日", plan.counts["複習"]],
                ["未分配彈性日", plan.unassigned],
              ].map(([v, k]) => (
                <div key={v}>
                  <span>{v}</span>
                  <strong>{k}</strong> 天
                </div>
              ))}
            </div>
            <small>一般評量計國、數、社、自。未分配含彈性與留白上課日。</small>
          </section>
          <section className="spTools">
            {[
              ["每週預設科目", defaults],
              ["週期與特殊週", cycle],
              ["放假與補課", () => breaks(plan.from || today)],
              ["各校考試日期", exams],
            ].map(([label, fn]: any) => (
              <button key={label} onClick={fn}>
                {label}
                <ChevronRight />
              </button>
            ))}
          </section>
        </aside>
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
          <form key={panel} role="dialog" aria-label={panel} onSubmit={commit}>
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
            {panel === "單日安排" && selected && (
              <>
                <p>
                  {[selected.type, selected.special, ...selected.notes]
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
                  change={change("intro")}
                />
                <Dates
                  label="考前複習週"
                  pair={edit.review}
                  change={change("review")}
                />
                <small>
                  日期包含首尾。清空特殊週的兩個日期可停用該週。手動指定的科目優先。
                </small>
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
            {panel !== "單日安排" && (
              <footer>
                {["每週預設科目", "週期與特殊週"].includes(panel) && (
                  <button type="button" onClick={reset}>
                    恢復自動設定
                  </button>
                )}
                <button type="button" onClick={() => show("")}>
                  取消
                </button>
                <button className="dark">套用</button>
              </footer>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
