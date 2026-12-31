import { SubjectMark } from "./SubjectMark";
import { PaperCut } from "./PrintArt";
import React, { useState, useRef } from "react";
import { Info, Undo2, ChevronLeft, ChevronRight } from "lucide-react";
import { grades, phases, studentVersion, assessmentId, add } from "./model";
import { orderRounds, inPhase } from "./catalog";
import {
  catalog,
  collect,
  closed,
  applyBatch,
  undo,
  snapshot,
  sheetId,
} from "./register";
import "./sheet.css";

const subjects = ["國語", "數學", "社會", "自然"];
const marks = ["", "△", "✓", "✓", "■", "兌", "△", "×"];
const choices = [
  [2, "已書寫"],
  [4, "已訂正"],
  [7, "不用寫"],
  [1, "需要補寫"],
  [5, "兌換免寫"],
  [0, "清除紀錄"],
] as const;
const preference = (key, options) =>
  options.find((v) => v === localStorage.getItem(key)) || options[0];
const keyOf = (person, item) => JSON.stringify([person, item]);
const folded = new Set<string>();
function Mark({ cell, pick, selected, menu, write }) {
  const timer = useRef<any>(null),
    held = useRef(false),
    start = useRef([0, 0]);
  const stop = () => clearTimeout(timer.current);
  React.useEffect(() => stop, []);
  const { row, scheduled } = cell;
  function show() {
    stop();
    held.current = true;
    menu(cell);
  }
  const name = cell.display + " " + (cell.x.num || row.num || row.name);
  return (
    <td className={(scheduled ? "isDue " : "") + (selected ? "picked" : "")}>
      <button
        aria-label={name}
        title={name + " · " + (cell.x.test || cell.x.name || "")}
        aria-description={marks[row.state] || "尚未完成"}
        aria-pressed={pick ? selected : undefined}
        onPointerDown={(e) => {
          stop();
          held.current = false;
          start.current = [e.clientX, e.clientY];
          if (e.button === 0) timer.current = setTimeout(show, 500);
        }}
        onPointerMove={(e) => {
          if (
            Math.hypot(
              e.clientX - start.current[0],
              e.clientY - start.current[1],
            ) > 9
          )
            stop();
        }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onPointerLeave={stop}
        onContextMenu={(e) => {
          e.preventDefault();
          show();
        }}
        onKeyDown={(e) => {
          if (e.key === "F2") show();
        }}
        onClick={(e) => {
          if (held.current && e.detail) {
            held.current = false;
            return;
          }
          if (pick) return pick([cell]);
          if (row.state === 0) write([cell], 2);
          else if ([2, 3].includes(row.state)) write([cell], 4);
          else if (!closed(row)) menu(cell);
        }}
      >
        {marks[row.state]}
      </button>
    </td>
  );
}
export default function RegisterSheet({
  db,
  t,
  today,
  phase,
  setPhase,
  termControl,
  open,
  persist,
  library,
}) {
  const [legend, toggleLegend] = useState(false);
  const [grade, setGrade] = useState(() => preference("sheet-grade", grades));
  const [sub, setSub] = useState(() => preference("sheet-sub", subjects));
  const [date, setDate] = useState(today),
    [batch, setBatch] = useState(false),
    [multi, setMulti] = useState(false);
  const [picked, select] = useState<string[]>([]),
    [menu, show] = useState<any>(null),
    [, render] = useState(0);
  function refresh() {
    render((n) => n + 1);
    select([]);
    show(null);
  }
  function change(k, v) {
    localStorage.setItem("sheet-" + k, v);
    (k === "grade" ? setGrade : setSub)(v);
    refresh();
  }
  const plans = new Map<string, any>(t.plans.map((p) => [p.id, p]));
  const allItems = catalog(t);
  const items = allItems.filter(
    (x) => x.sub === sub && x.kind !== "排除" && inPhase(x, phases[phase]),
  );
  const byId = new Map<string, any>(items.map((x) => [x.id, x]));
  const roster = (t.roster || []).filter(
    (a) =>
      (batch || a.grade === grade) &&
      (!batch || (a.from <= date && (!a.until || date < a.until))),
  );
  const horizon = t.plans.reduce(
    (last, p) => (p.p === phase && p.date > last ? p.date : last),
    today,
  );
  const entries = collect(t, horizon).rows;
  const history = new Map<string, any>(),
    due = new Set<string>(),
    replaced = new Set<string>();
  for (const r of entries) {
    const plan = plans.get(r.plan);
    if (r.sub !== sub || (r.cycle ?? plan?.p) !== phase) continue;
    const base = plan ? assessmentId(plan) : r.assessment;
    const manual = r.adjustedItem === "manual";
    const id = manual ? "manual:" + r.id : r.adjustedItem || base;
    if (manual && !byId.has(id)) {
      const x = {
        ...r,
        id,
        book: "manual",
        name: "個別調整",
        unit: "",
        num: r.num,
      };
      items.push(x);
      byId.set(id, x);
    }
    if (!id) continue;
    if (!byId.has(id) && r.adjustedItem && r.adjustedItem !== "manual") {
      const alt = allItems.find((x) => x.id === id && x.kind !== "排除");
      if (alt) {
        items.push(alt);
        byId.set(id, alt);
      }
    }
    if (!byId.has(id) && plan?.quick && !r.adjustedItem) {
      const x = {
        ...plan.quick,
        id,
        grade: r.grade,
        unit: "快速安排",
        name: r.name,
        book: "quick",
        num: r.name,
      };
      items.push(x);
      byId.set(id, x);
    }
    const k = keyOf(r.person, id);
    if (r.adjustedItem && !r.extra && base) replaced.add(keyOf(r.person, base));
    if (
      r.date === date &&
      plan &&
      !(r.weekDerived && !r.adjustedItem && r.state === 7)
    )
      due.add(k);
    const prev = history.get(k);
    if (
      !prev ||
      (!prev.changed && r.changed) ||
      (!prev.changed && !r.changed && r.date === date) ||
      (!!prev.changed === !!r.changed &&
        prev.date !== date &&
        r.date > prev.date)
    )
      history.set(k, r);
  }
  const groups = new Map<string, any>();
  const missing: string[] = [];
  for (const a of roster) {
    const sc = t.schools.find((s) => s.id === a.school);
    const ver = studentVersion(a, sc, sub);
    if (!ver) {
      if (!a.until) missing.push(a.name || a.code);
      continue;
    }
    const k = JSON.stringify([a.grade, ver]);
    if (!groups.has(k)) groups.set(k, { grade: a.grade, ver, people: [] });
    const list = items.filter((x) => x.grade === a.grade && x.ver === ver);
    if (
      !batch &&
      a.until &&
      !list.some((x) => history.get(keyOf(a.id, x.id))?.changed)
    )
      continue;
    if (batch && !list.some((x) => due.has(keyOf(a.id, x.id)))) continue;
    groups.get(k).people.push({ ...a, sc });
  }
  const cells = new Map<string, any>();
  const blocks = Array.from(groups.values())
    .filter((b) => b.people.length)
    .sort(
      (a, b) =>
        grades.indexOf(a.grade) - grades.indexOf(b.grade) ||
        a.ver.localeCompare(b.ver),
    )
    .map((b) => {
      const all = items
        .filter((x) => x.grade === b.grade && x.ver === b.ver)
        .sort((a, b) =>
          a.book === b.book ? orderRounds(a, b) : a.book.localeCompare(b.book),
        );
      const scheduled = all.map((x) =>
        b.people.some((a) => due.has(keyOf(a.id, x.id))),
      );
      const units = new Map<string, any>();
      all.forEach((x, i) => {
        if (batch && !scheduled[i] && !scheduled[i - 1] && !scheduled[i + 1])
          return;
        const u = JSON.stringify([
          t.id,
          phase,
          b.grade,
          b.ver,
          x.book,
          x.unit,
          x.name,
        ]);
        if (!units.has(u))
          units.set(u, {
            key: u,
            name: [x.unit, x.name].filter(Boolean).join(" "),
            short: x.unit || x.name,
            title: x.title,
            cols: [],
            complete: true,
          });
        const unit = units.get(u);
        const col = { x, due: scheduled[i], cells: [] as any[] };
        for (const a of b.people) {
          const k = keyOf(a.id, x.id),
            existing = history.get(k);
          const row = existing || {
            ...snapshot(x),
            id: sheetId(phase, a.id, x.id),
            term: t.id,
            cycle: phase,
            assessment: x.id,
            person: a.id,
            school: a.school,
            schoolName: a.sc?.name,
            code: a.code,
            grade: a.grade,
            date: batch ? date : today,
            state: replaced.has(k) ? 7 : 0,
          };
          const cell = {
            k,
            row,
            display: a.name || a.code,
            x,
            scheduled: batch && due.has(k),
          };
          if (!closed(row)) unit.complete = false;
          cells.set(k, cell);
          col.cells.push(cell);
        }
        unit.cols.push(col);
      });
      return {
        ...b,
        units: Array.from(units.values()).map((u) => ({
          ...u,
          fold: !batch && u.complete && folded.has(u.key),
        })),
      };
    });
  const chosen = picked.map((k) => cells.get(k)).filter(Boolean);
  function toggle(list) {
    const keys = list.map((c) => c.k);
    select((old) =>
      keys.every((k) => old.includes(k))
        ? old.filter((k) => !keys.includes(k))
        : [...new Set([...old, ...keys])],
    );
  }
  function write(list, state) {
    const changes = list.filter((c) => c.row.state !== state);
    if (!changes.length) return refresh();
    if (list.length > 1 || menu?.many) {
      const count = changes.filter((c) => closed(c.row)).length;
      if (count && !confirm("將覆蓋 " + count + " 筆已結案紀錄，確定繼續？"))
        return;
    }
    try {
      applyBatch(
        db,
        changes.map((c) => ({
          ...c.row,
          kind: c.x.kind,
          assessment: c.x.id,
          cycle: phase,
        })),
        { state, corrected: state === 4 },
        today,
      );
      if (state === 0)
        for (const { row } of changes) {
          if (!row.plan && !replaced.has(keyOf(row.person, row.assessment)))
            delete t.register[row.id];
        }
      persist();
      refresh();
    } catch (e) {
      alert((e as Error).message);
    }
  }
  function rosterEdit() {
    open("學生管理", { school: t.schools[0].id, grade });
  }
  function switchDate(d) {
    if (d) {
      const next = entries.find(
        (r) =>
          r.date === d &&
          r.plan &&
          (r.cycle ?? plans.get(r.plan)?.p) === phase &&
          subjects.includes(r.sub),
      );
      if (
        next &&
        !entries.some(
          (r) =>
            r.date === d &&
            r.plan &&
            r.sub === sub &&
            (r.cycle ?? plans.get(r.plan)?.p) === phase,
        )
      )
        change("sub", next.sub);
      setDate(d);
      refresh();
    }
  }
  const scheduledSubjects = [
    ...new Set(
      entries
        .filter(
          (r) =>
            r.date === date &&
            r.plan &&
            (r.cycle ?? plans.get(r.plan)?.p) === phase,
        )
        .map((r) => r.sub),
    ),
  ];
  return (
    <section className="todayDesk sheet">
      <div className="sheetTools sheetTerm">
        {termControl}
        <div className="tabs">
          {phases.map((v, i) => (
            <button
              key={v}
              className={phase === i ? "active" : ""}
              onClick={() => setPhase(i)}
            >
              {v}
            </button>
          ))}
        </div>
        <button
          className="dark"
          onClick={() => {
            if (!batch && !scheduledSubjects.includes(sub)) {
              const v = subjects.find((v) => scheduledSubjects.includes(v));
              if (v) change("sub", v);
            }
            setMulti(!batch);
            setBatch(!batch);
            refresh();
          }}
        >
          {batch ? "返回一般登記" : "批次登記"}
        </button>
      </div>
      <div className="sheetTools">
        {batch ? (
          <div className="sheetDate">
            <button
              aria-label="前一天"
              onClick={() => switchDate(add(date, -1))}
            >
              <ChevronLeft />
            </button>
            <input
              aria-label="登記日期"
              type="date"
              value={date}
              onChange={(e) => switchDate(e.target.value)}
            />
            <button
              aria-label="後一天"
              onClick={() => switchDate(add(date, 1))}
            >
              <ChevronRight />
            </button>
            <button onClick={() => switchDate(today)}>今天</button>
          </div>
        ) : (
          <div className="tabs gradeTabs">
            {grades.map((v) => (
              <button
                key={v}
                className={grade === v ? "active" : ""}
                onClick={() => change("grade", v)}
              >
                {v}
              </button>
            ))}
          </div>
        )}
        <div className="tabs courseTabs">
          {subjects.map((v) => (
            <button
              key={v}
              className={sub === v ? "active" : ""}
              onClick={() => change("sub", v)}
            >
              <SubjectMark subject={v} />
              {v}
            </button>
          ))}
        </div>
        <button
          className="sheetUndo"
          disabled={
            !db.lastBatch?.length || db.lastBatch.some((x) => x.term !== t.id)
          }
          onClick={() => {
            undo(db);
            persist();
            refresh();
          }}
        >
          <Undo2 size={16} />
          撤銷
        </button>
        <button
          className="sheetInfo"
          aria-label="登記符號說明"
          aria-expanded={legend}
          onClick={() => toggleLegend(!legend)}
        >
          <Info />
        </button>
      </div>
      {legend && (
        <div className="sheetLegend">
          ✓ 已書寫　■ 已訂正　× 不用寫　△ 需補寫　兌 免寫　
          <span>
            {multi ? "點姓名選當日任務，點回數選整欄" : "長按格子修改或清除"}
          </span>
        </div>
      )}
      {missing.length > 0 && (
        <button className="sheetMissing" onClick={rosterEdit}>
          {missing.join("、")} 尚未設定{sub}版本 · 設定名單
        </button>
      )}
      {batch && (
        <div className="sheetTools sheetActions">
          <button
            className="outline"
            onClick={() => {
              setMulti(!multi);
              refresh();
            }}
          >
            {multi ? "切換單格" : "切換多選"}
          </button>
          {multi && (
            <>
              <button
                disabled={!blocks.length}
                onClick={() =>
                  toggle([...cells.values()].filter((c) => c.scheduled))
                }
              >
                選取當日
              </button>
              <button disabled={!chosen.length} onClick={() => select([])}>
                取消選取
              </button>
              <button
                className="dark"
                disabled={!chosen.length}
                onClick={() => show({ many: true })}
              >
                登記 {chosen.length} 格
              </button>
            </>
          )}
        </div>
      )}
      {!blocks.length && (
        <div className="empty">
          <PaperCut />
          <h3>
            {batch
              ? "這天沒有符合的" + sub + "安排"
              : grade + "尚無可顯示的學生"}
          </h3>
          {!batch && <button onClick={rosterEdit}>管理學生與版本</button>}
        </div>
      )}
      {blocks.map((b) => (
        <article
          className="sheetPaper"
          key={b.grade + b.ver + sub + batch + date}
        >
          <h3>
            {b.grade}　{b.ver} · {sub}
          </h3>
          {!b.units.length ? (
            <button onClick={library}>尚無適用回次 · 前往評量目錄</button>
          ) : (
            <div className="sheetScroll">
              <table>
                <thead>
                  <tr>
                    {["姓名", "學校", "版本"].map((v, i) => (
                      <th className={"pin pin" + i} key={v} rowSpan={2}>
                        {v}
                      </th>
                    ))}
                    {b.units.map((u) => (
                      <th
                        key={u.key}
                        colSpan={u.fold ? 1 : u.cols.length}
                        title={[u.title, u.name].filter(Boolean).join(" ")}
                      >
                        {u.complete && !batch ? (
                          <button
                            onClick={() => {
                              if (u.fold) folded.delete(u.key);
                              else folded.add(u.key);
                              refresh();
                            }}
                          >
                            {u.fold ? "＋ " + u.short : "－ " + u.name}
                          </button>
                        ) : (
                          <span>{u.name}</span>
                        )}
                      </th>
                    ))}
                  </tr>
                  <tr>
                    {b.units.map((u) =>
                      u.fold ? (
                        <th key={u.key}>已結案</th>
                      ) : (
                        u.cols.map((c) => (
                          <th
                            key={c.x.id}
                            className={batch && c.due ? "dueHead" : ""}
                            title={c.x.test}
                          >
                            {multi ? (
                              <button
                                title="選取整欄"
                                onClick={() => toggle(c.cells)}
                              >
                                {c.x.num}
                              </button>
                            ) : (
                              c.x.num
                            )}
                          </th>
                        ))
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {b.people.map((a, j) => {
                    const targets = b.units
                      .flatMap((u) => u.cols.map((c) => c.cells[j]))
                      .filter((c) => c.scheduled);
                    return (
                      <tr key={a.id}>
                        <th
                          className="pin pin0"
                          title={a.name ? a.name + " · " + a.code : a.code}
                        >
                          {multi ? (
                            <button
                              title="選取這位學生的當日評量"
                              onClick={() => toggle(targets)}
                            >
                              {a.name || a.code}
                            </button>
                          ) : (
                            a.name || a.code
                          )}
                        </th>
                        <td className="pin pin1" title={a.sc?.name}>
                          {a.sc?.name.replace(/國小$/, "") || "—"}
                        </td>
                        <td className="pin pin2">{b.ver}</td>
                        {b.units.map((u) =>
                          u.fold ? (
                            <td key={u.key}>·</td>
                          ) : (
                            u.cols.map((c) => (
                              <Mark
                                key={c.x.id}
                                cell={c.cells[j]}
                                selected={picked.includes(c.cells[j].k)}
                                pick={multi ? toggle : null}
                                menu={show}
                                write={write}
                              />
                            ))
                          ),
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </article>
      ))}
      {menu && (
        <dialog
          className="sheetMenu"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => show(null)}
        >
          <h3>
            {menu.many
              ? "已選 " + chosen.length + " 格"
              : menu.display + " · " + menu.x.ver + " " + menu.x.num}
          </h3>
          {!menu.many && (
            <p>
              {menu.x.name}　{menu.x.test}
            </p>
          )}
          {choices.map(([state, label]) => (
            <button
              key={state}
              onClick={() => write(menu.many ? chosen : [menu], state)}
            >
              {marks[state]} {label}
            </button>
          ))}
          <button className="outline" onClick={() => show(null)}>
            取消
          </button>
        </dialog>
      )}
    </section>
  );
}
