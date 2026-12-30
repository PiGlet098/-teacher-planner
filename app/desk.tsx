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
  uid,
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
  codePattern,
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
const versions = ["康軒", "翰林", "南一"];
export function Roster({ t, o, today, redraw }) {
  const sc = t.schools.find((a) => a.id === o.school);
  const people = o.people.filter(
    (a) => a.school === o.school && a.grade === o.grade && !a.until,
  );
  const options = Array.from(
    new Set<string>([
      ...versions,
      ...t.books.map((b) => b.ver),
      ...t.plans.map((p) => p.quick?.ver).filter(Boolean),
    ]),
  );
  function generate() {
    const count = Number(o.count);
    if (!Number.isInteger(count) || count < 1 || count > 100)
      return alert("請輸入 1 至 100 人");
    const used = new Set(o.people.map((x) => x.code));
    let next = 1;
    o.codes = Array.from({ length: count }, () => {
      while (used.has("A" + String(next).padStart(2, "0"))) next++;
      return "A" + String(next++).padStart(2, "0");
    }).join(" ");
    redraw();
  }
  function addGroup() {
    const codes = o.codes
      .toUpperCase()
      .split(/[，、,\s]+/)
      .filter(Boolean);
    if (!codes.length || codes.some((c) => !codePattern.test(c)))
      return alert("請只用 0–3 個英文字母與 1–6 位數字，例如 A01、A02");
    if (
      new Set(codes).size !== codes.length ||
      codes.some((c) => o.people.some((x) => x.code === c))
    )
      return alert("此學期已有相同代號，請改用其他代號");
    if (!o.from) return alert("請指定起始日");
    o.people.push(
      ...codes.map((code) => ({
        id: uid(),
        code,
        grade: o.grade,
        school: o.school,
        versions: { ...o.defaults },
        from: o.from,
      })),
    );
    o.codes = "";
    redraw();
  }
  return (
    <>
      <p>{t.name} · 只用代號，不填姓名。各科版本預設沿用學校設定。</p>
      <div className="pair">
        <label>
          學校
          <select
            aria-label="名單學校"
            value={o.school}
            onChange={(e) => {
              o.school = e.target.value;
              o.defaults = {};
              redraw();
            }}
          >
            {t.schools.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          年級
          <select
            aria-label="名單年級"
            value={o.grade}
            onChange={(e) => {
              o.grade = e.target.value;
              o.defaults = {};
              redraw();
            }}
          >
            {grades.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="pair">
        <label>
          加入人數
          <input
            type="number"
            min="1"
            max="100"
            defaultValue={o.count}
            onChange={(e) => (o.count = e.target.value)}
          />
        </label>
        <button type="button" className="outline" onClick={generate}>
          產生代號
        </button>
      </div>
      <label>
        匿名代號
        <input
          placeholder="A01 A02 A03"
          defaultValue={o.codes}
          onChange={(e) => (o.codes = e.target.value)}
        />
      </label>
      <label>
        從哪一天開始清點
        <input
          type="date"
          defaultValue={o.from}
          onChange={(e) => (o.from = e.target.value)}
        />
      </label>
      <label>
        指定科目版本（可選）
        <select
          value={o.subject}
          aria-label="代號科目"
          onChange={(e) => {
            o.subject = e.target.value;
            redraw();
          }}
        >
          {courses.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <div className="row">
        <select
          aria-label="新代號版本"
          value={o.defaults[o.subject] || ""}
          onChange={(e) => {
            o.defaults[o.subject] = e.target.value;
            redraw();
          }}
        >
          <option value="">
            依學校 · {sc.versions[o.grade + o.subject]?.ver || "未指定"}
          </option>
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <button type="button" className="outline" onClick={addGroup}>
          加入這一組
        </button>
      </div>
      {people.length > 0 && (
        <>
          <h3>
            {sc.name} · {o.grade} · {people.length} 人
          </h3>
          {people.map((a) => (
            <div className="person" key={a.id}>
              <b>{a.code}</b>
              <select
                aria-label={a.code + o.subject}
                value={a.versions[o.subject] || ""}
                onChange={(e) => {
                  a.versions[o.subject] = e.target.value;
                  redraw();
                }}
              >
                <option value="">{o.subject} · 依學校</option>
                {options.map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  if (
                    confirm(
                      "停止 " +
                        a.code +
                        " 從今日起的新安排？既有登記與過去紀錄保留。",
                    )
                  ) {
                    a.until = today;
                    redraw();
                  }
                }}
              >
                停用
              </button>
            </div>
          ))}
        </>
      )}
      {o.people
        .filter((a) => a.until)
        .map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => {
              delete a.until;
              redraw();
            }}
          >
            恢復 {a.code} · {a.grade}
          </button>
        ))}
    </>
  );
}
export function saveRoster(t, o) {
  if (o.codes.trim()) {
    const codes = o.codes
      .toUpperCase()
      .split(/[，、,\s]+/)
      .filter(Boolean);
    if (
      !o.from ||
      !codes.length ||
      new Set(codes).size !== codes.length ||
      codes.some(
        (c) => !codePattern.test(c) || o.people.some((a) => a.code === c),
      )
    ) {
      alert("請確認日期與代號。代號不能重複，請用 A01 等英數格式。");
      return false;
    }
    o.people.push(
      ...codes.map((code) => ({
        id: uid(),
        code,
        grade: o.grade,
        school: o.school,
        versions: { ...o.defaults },
        from: o.from,
      })),
    );
  }
  t.roster = o.people;
  return true;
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
    open("匿名名單", {
      school: x?.school || active.current[0]?.p.school || t.schools[0].id,
      grade: x?.grade || active.current[0]?.p.grade || grades[0],
      subject: x?.sub || active.current[0]?.y?.sub || "數學",
      people: t.roster || [],
      defaults: {},
      count: 1,
      codes: "",
      from: today,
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
            <small>依狀態分別計人，同一代號可能有多份評量。</small>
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
              {active.unresolved.size} 個代號尚未配對版本，請指定科目版本
            </button>
          )}
          <div className="paperFoot">
            {registered ? (
              <button onClick={() => roster()}>
                <Users />
                匿名名單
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
                設定匿名名單<small>按學校與年級一次建立，自動配對計畫</small>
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
    ["code", "代號"],
    ["state", "狀態"],
  ];
  const value = (x, k) =>
    k === "state"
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
                <option key={v}>{v}</option>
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
                    <strong>{x.code}</strong>　{stages[x.state]}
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
