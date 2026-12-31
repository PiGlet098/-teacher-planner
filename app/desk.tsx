import React, { useState } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Check,
  Plus,
  Users,
  Undo2,
  Presentation,
  ExternalLink,
  ClipboardCheck,
  PenLine,
  ListChecks,
  CalendarDays,
} from "lucide-react";
import {
  grades,
  courses,
  types,
  week,
  wd,
  md,
  add,
  slot,
  phaseAt,
} from "./model";
import { Stamp, monthName, priority } from "./widgets";
import {
  collect,
  retainPast,
  groupKey,
  label,
  pages,
  closed,
  stages,
  applyBatch,
  undo,
  catalog,
  snapshot,
} from "./register";
export const work = {
  mode: -1,
  focus: "",
  filters: {} as Record<string, string>,
  message: "",
};
export function resetDesk() {
  work.mode = -1;
  work.focus = "";
  work.filters = {};
  work.message = "";
}
export function answerLink(url) {
  if (typeof url !== "string" || !/^https?:\/\//i.test(url)) return null;
  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      className="solution"
      href={url}
      onClick={(e) => e.stopPropagation()}
    >
      查看解答 <ExternalLink />
    </a>
  );
}
const modes = ["繳交清點", "集中批改", "訂正確認"];
const steps = [[0, 1, 6], [2], [3]];
const count = (rows) => new Set(rows.map((x) => x.person)).size;
function grouped(rows) {
  const result = new Map<string, any[]>();
  for (const row of rows) {
    const key = groupKey(row);
    if (!result.has(key)) result.set(key, []);
    result.get(key)!.push(row);
  }
  return [...result.entries()].sort(
    ([, a], [, b]) =>
      grades.indexOf(a[0].grade) - grades.indexOf(b[0].grade) ||
      a[0].sub.localeCompare(b[0].sub) ||
      a[0].ver.localeCompare(b[0].ver) ||
      Number(a[0].num) - Number(b[0].num),
  );
}
function Undo({ db, save }) {
  return db.lastBatch?.length ? (
    <div className="undo">
      <span>
        {work.message || "上次登記"} · {db.lastBatch.length} 份
      </span>
      <button
        onClick={() => {
          undo(db);
          work.message = "";
          save();
        }}
      >
        <Undo2 />
        撤銷
      </button>
    </div>
  ) : null;
}
export function Desk({
  db,
  t,
  today,
  history,
  save,
  open,
  redraw,
  fast,
  plan,
  board,
}) {
  const active = collect(t, today);
  const all = db.terms.flatMap((term) =>
    term === t ? active.rows : collect(term, today).rows,
  );
  const due = all.filter((x) => x.date === today);
  const earlier = all.filter((x) => x.date < today && !closed(x));
  const queue = steps.map((step) => all.filter((x) => step.includes(x.state)));
  const go = (i, focus = "") => {
    work.mode = i;
    work.focus = focus;
    redraw();
    window.scrollTo(0, 0);
  };
  const roster = (x?: any) =>
    open("學生管理", {
      school: x?.school || active.current[0]?.p.school || t.schools[0].id,
      grade: x?.grade || active.current[0]?.p.grade || grades[0],
    });
  if (history || work.mode >= 0)
    return <Queue {...{ db, today, history, save, go, redraw, queue, all }} />;
  const registered = t.roster?.some((a) => !a.until);
  const schedule = active.current;
  const subjects = [...new Set(schedule.map(({ y, p }) => y?.sub || p.custom))];
  const outstanding = due.filter((x) => [0, 1].includes(x.state));
  const expected = due.filter((x) => ![5, 6, 7].includes(x.state));
  const focus = queue[2].length ? 2 : queue[1].length ? 1 : 0;
  const total = count(expected);
  const empty = !due.length && schedule.some((x) => x.y);
  const title = schedule.length
    ? subjects.join("、")
    : slot(
        t,
        t.schools[0],
        grades[0],
        phaseAt(t.schools[0], grades[0], today),
        today,
      ).label || "尚無安排";
  const scheduleGroups = grouped(
    schedule.map(({ p, y, sc }) => ({
      ...y,
      term: t.id,
      grade: p.grade,
      schoolName: sc?.name,
      school: p.school,
      plan: p.id,
      custom: p.custom,
      name: y?.name || p.custom,
      sub: y?.sub || p.custom,
    })),
  );
  return (
    <div className="todayDesk">
      <div className="dateLine">
        <div>
          <span className="folio">
            {monthName(today)} {+today.slice(8)}
          </span>
          <span className="dayWord">星期{week[wd(today)]}</span>
          <small>
            {today.slice(0, 4)} 年 {+today.slice(5, 7)} 月 {+today.slice(8)} 日
          </small>
        </div>
        <button className="dark" onClick={fast}>
          <Plus />
          快速安排
        </button>
      </div>
      <div className="spread">
        <section className="paper registerPaper">
          <div className="paperHead">
            <h2>今日評量</h2>
            <button onClick={board}>
              <Presentation />
              黑板模式
            </button>
          </div>
          <div className="headline">
            <strong>{title}</strong>
            <span>{scheduleGroups.length} 項安排</span>
          </div>
          <div className="tally">
            {[
              ["應繳交", total],
              ["未繳交", count(outstanding)],
              ["待批改", count(due.filter((x) => x.state === 2))],
              ["待訂正", count(due.filter((x) => x.state === 3))],
              ["已完成", count(due.filter((x) => x.state === 4))],
            ].map(([name, n], i) => (
              <button key={name} onClick={() => go([3, 0, 1, 2, 4][i])}>
                <b>{empty ? "—" : n}</b>
                {name}
              </button>
            ))}
          </div>
          {due.length > count(due) && (
            <small>依狀態分別計人，同一位學生可能有多份評量。</small>
          )}
          {scheduleGroups.length ? (
            scheduleGroups.map(([key, rows]) => {
              const x = rows[0],
                tasks = due.filter((r) => rows.some((z) => z.plan === r.plan));
              return (
                <button
                  className="scheduleLine"
                  key={key}
                  onClick={() =>
                    tasks.length
                      ? go(3, JSON.stringify(rows.map((z) => z.plan)))
                      : x.ver
                        ? roster(x)
                        : plan()
                  }
                >
                  <Stamp subject={x.sub} />
                  <span>
                    <strong>
                      {x.grade}　{x.sub} {x.ver} {x.ver ? label(x) : ""}
                    </strong>
                    <small>
                      {rows.map((z) => z.schoolName).join("、")}　{pages(x)}{" "}
                      {x.kind && priority(x.kind)}
                    </small>
                  </span>
                  <span>
                    {tasks.length
                      ? count(tasks) + " 人"
                      : x.ver
                        ? "設定名單"
                        : "計畫"}
                  </span>
                  <ChevronRight />
                </button>
              );
            })
          ) : (
            <div className="quiet">
              <CalendarDays />
              <span>今天沒有新評量</span>
            </div>
          )}
          {active.unresolved.size > 0 && (
            <button className="notice" onClick={() => roster()}>
              {active.unresolved.size} 位學生尚未配對版本，請指定科目版本
            </button>
          )}
          <div className="paperFoot">
            {registered ? (
              <button onClick={() => roster()}>
                <Users />
                學生管理
              </button>
            ) : (
              <span />
            )}
            <button onClick={plan}>
              查看計畫 <ArrowUpRight />
            </button>
          </div>
        </section>
        <section className="paper queuePaper">
          <div className="paperHead">
            <h2>待處理</h2>
            <small>含先前未結事項</small>
          </div>
          {modes.map((mode, i) => {
            const Icon = [ClipboardCheck, PenLine, ListChecks][i];
            return (
              <button
                className={
                  "queueEntry " +
                  (i === focus && (queue[i].length || registered) ? "ink" : "")
                }
                key={mode}
                onClick={() => go(i)}
              >
                <Icon />
                <span>
                  {mode}
                  <small>
                    {
                      ["未交、未寫完與延期", "新評量待批改", "訂正後集中確認"][
                        i
                      ]
                    }
                  </small>
                </span>
                <b>{queue[i].length}</b>
                <small>份</small>
                <ChevronRight />
              </button>
            );
          })}
          <button className="backlog" onClick={() => go(5)}>
            之前尚未完成 <b>{earlier.length} 份</b>
            <ChevronRight />
          </button>
          {!registered && (
            <button className="startRoster" onClick={() => roster()}>
              <Users />
              <span>
                學生管理<small>新增學生或批次匯入</small>
              </span>
              <ArrowUpRight />
            </button>
          )}
        </section>
      </div>
      <Undo db={db} save={save} />
    </div>
  );
}
function Queue({ db, today, history, save, go, redraw, queue, all }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const [adjust, setAdjust] = useState(false);
  const [target, setTarget] = useState("");
  const [round, setRound] = useState("");
  const [custom, setCustom] = useState(false);
  const f = work.filters,
    m = work.mode;
  const filters = [
    ["term", "學期"],
    ["grade", "年級"],
    ["sub", "科目"],
    ["ver", "版本"],
    ["round", "回次"],
    ["student", "學生"],
    ["state", "狀態"],
  ];
  const studentNames = new Map<string, string>(
    db.terms.flatMap((t) =>
      (t.roster || []).map((a) => [
        t.id + ":" + a.id,
        a.name ? a.name + " · " + a.code : a.code,
      ]),
    ),
  );
  const display = (x) => studentNames.get(x.term + ":" + x.person) || x.code;
  const value = (x, k) =>
    k === "student"
      ? x.term + ":" + x.person
      : k === "state"
        ? stages[x.state]
        : k === "round"
          ? label(x)
          : k === "term"
            ? db.terms.find((a) => a.id === x.term)?.name
            : x[k];
  const rows = history
    ? all
        .filter((x) =>
          filters.every(
            ([k]) =>
              !f[k] ||
              (k === "state" && f[k] === "尚未完成"
                ? !closed(x)
                : value(x, k) === f[k]),
          ),
        )
        .sort((a, b) => b.date.localeCompare(a.date))
    : m < 3
      ? queue[m]
      : all.filter((x) =>
          m === 5
            ? x.date < today && !closed(x)
            : x.date === today &&
              (m === 4
                ? x.state === 4
                : work.focus
                  ? JSON.parse(work.focus).includes(x.plan)
                  : ![5, 6, 7].includes(x.state)),
        );
  const groups = grouped(rows);
  const single =
    chosen.length === 1 ? rows.find((x) => x.id === chosen[0]) : null;
  const selected = rows.filter((x) => chosen.includes(x.id));
  const choices = single
    ? catalog(db.terms.find((t) => t.id === single.term)).filter(
        (y) =>
          y.grade === single.grade &&
          y.sub === single.sub &&
          y.ver === single.ver &&
          y.kind !== "排除",
      )
    : [];
  function check(list) {
    const ids = list.map((x) => x.id);
    setChosen(
      ids.every((id) => chosen.includes(id))
        ? chosen.filter((id) => !ids.includes(id))
        : [...new Set<string>([...chosen, ...ids])],
    );
    setAdjust(false);
    setTarget("");
    setRound("");
  }
  function change(patch, message) {
    if (!selected.length) return;
    try {
      applyBatch(db, selected, patch, today);
    } catch (e) {
      alert((e as Error).message);
      return;
    }
    work.message = message;
    save();
  }
  function replace() {
    const item = choices.find((x) => x.id === target);
    if (!item && !round.trim()) return;
    const patch = item
      ? { ...snapshot(item), adjustedItem: item.id }
      : {
          num: round.trim(),
          from: "",
          to: "",
          adjustedItem: "manual",
          answer: "",
          test: "",
          name: "",
        };
    if (
      single.state !== 0 &&
      !confirm("更換回次會將這一份改為尚未繳交，確定？")
    )
      return;
    change({ ...patch, state: 0 }, "已調整回次");
  }
  const actions =
    history || m >= 3 || custom
      ? [0, 1, 2, 3, 4, 5, 6]
      : [[2, 1, 5, 6], [4, 3], [4]][m];
  return (
    <div className="queueView">
      <div className="toolbar">
        <h1>
          {history
            ? "紀錄"
            : modes[m] || ["今日清單", "今日已完成", "之前尚未完成"][m - 3]}
        </h1>
        {!history && (
          <button className="outline" onClick={() => go(-1)}>
            <ChevronLeft />
            返回今日
          </button>
        )}
      </div>
      {history ? (
        <div className="filters row">
          {filters.map(([k, v]) => (
            <select
              aria-label={v}
              key={k}
              value={f[k] || ""}
              onChange={(e) => {
                f[k] = e.target.value;
                redraw();
              }}
            >
              <option value="">全部{v}</option>
              {(k === "state"
                ? ["尚未完成", ...stages]
                : Array.from(
                    new Set<string>(
                      all.map((x) => value(x, k)).filter(Boolean),
                    ),
                  ).sort((a, b) =>
                    a.localeCompare(b, "zh-Hant", { numeric: true }),
                  )
              ).map((v) => (
                <option key={v} value={v}>
                  {k === "student"
                    ? studentNames.get(v) ||
                      all.find((x) => value(x, k) === v)?.code
                    : v}
                </option>
              ))}
            </select>
          ))}
          <button
            onClick={() => {
              work.filters = {};
              redraw();
            }}
          >
            清除篩選
          </button>
        </div>
      ) : (
        <div className="tabs steps">
          {modes.map((v, i) => (
            <button
              key={v}
              className={m === i ? "active" : ""}
              onClick={() => go(i)}
            >
              {v} {queue[i].length}
            </button>
          ))}
        </div>
      )}
      <Undo db={db} save={save} />
      <div className="row queueSummary">
        <span>
          {count(rows)} 人 · {rows.length} 份
          {history &&
            " · 已完成 " +
              rows.filter((x) => x.state === 4).length +
              " 份 · 免寫 " +
              rows.filter((x) => x.state === 5).length +
              " 份"}
        </span>
        {rows.length > 0 && (
          <button className="outline" onClick={() => check(rows)}>
            {chosen.length === rows.length ? "取消全選" : "全選"}
          </button>
        )}
      </div>
      {!rows.length && (
        <div className="empty">
          {history ? "沒有符合條件的紀錄" : "目前沒有待處理項目"}
        </div>
      )}
      {groups.map(([key, list], i) => {
        const x = list[0];
        return (
          <details
            className="stack"
            key={key}
            open={i === 0 || groups.length <= 3 || history}
          >
            <summary>
              <Stamp subject={x.sub} />
              <span>
                <strong>
                  {x.grade} · {x.sub} · {x.ver} · {label(x)}
                </strong>
                <small>
                  {x.title} {x.num ? x.name : ""} {x.test} {pages(x)}　
                  {priority(x.kind)}
                </small>
              </span>
              <b>{count(list)} 人</b>
              <ChevronRight />
            </summary>
            <div className="row groupTools">
              <button className="outline" onClick={() => check(list)}>
                {list.every((x) => chosen.includes(x.id))
                  ? "取消選取"
                  : "整組全選"}
              </button>
              {answerLink(x.answer)}
            </div>
            <div className="codeGrid">
              {list.map((x) => (
                <button
                  className="code"
                  aria-pressed={chosen.includes(x.id)}
                  onClick={() => check([x])}
                  key={x.id}
                >
                  <span className="tick">
                    {chosen.includes(x.id) && <Check />}
                  </span>
                  <span>
                    <strong>{display(x)}</strong>　{stages[x.state]}
                    <small>
                      {x.schoolName} · {x.date}
                      {x.changed && history ? " · 更新 " + x.changed : ""}
                    </small>
                  </span>
                </button>
              ))}
            </div>
          </details>
        );
      })}
      {chosen.length > 0 && (
        <div className="batchBar">
          <div className="row">
            <strong>已選 {chosen.length} 份</strong>
            {actions.map((k) => (
              <button
                key={k}
                className={k === actions[0] ? "dark" : "outline"}
                onClick={() => change({ state: k }, "已登記 · " + stages[k])}
              >
                {!history && !custom && m === 0 && k === 2
                  ? "已繳交"
                  : !history && m === 1 && k === 4
                    ? "全對，完成"
                    : !history && m === 2 && k === 4
                      ? "確認完成"
                      : stages[k]}
              </button>
            ))}
            {single && (
              <button onClick={() => setAdjust(!adjust)}>調整回次</button>
            )}
            {!history && m < 3 && (
              <button onClick={() => setCustom(!custom)}>
                {custom ? "收合" : "其他狀態"}
              </button>
            )}
            <button
              onClick={() => {
                setChosen([]);
                setAdjust(false);
              }}
            >
              取消選取
            </button>
          </div>
          {adjust && single && (
            <div className="row replacement">
              <select
                aria-label="更換評量"
                value={target}
                onChange={(e) => setTarget(e.target.value)}
              >
                <option value="">手動指定回次</option>
                {choices.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.title} {label(x)} {x.name} {pages(x)} {x.kind}
                  </option>
                ))}
              </select>
              {!target && (
                <input
                  value={round}
                  inputMode="numeric"
                  placeholder="回數，例 45"
                  onChange={(e) =>
                    setRound(e.target.value.replace(/\D/g, "").slice(0, 5))
                  }
                />
              )}
              <button
                className="dark"
                disabled={!target && !Number(round)}
                onClick={replace}
              >
                套用回次
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
