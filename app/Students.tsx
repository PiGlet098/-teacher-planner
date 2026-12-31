import React, { useState } from "react";
import Papa from "papaparse";
import {
  X,
  UsersRound,
  Ellipsis,
  Download,
  Plus,
  Upload,
  ChevronRight,
} from "lucide-react";
import { SubjectMark, subjectMarks } from "./SubjectMark";
import { grades, studentVersion, uid } from "./model";
import "./students.css";

const courses = ["國語", "數學", "社會", "自然"];
const versions = ["康軒", "翰林", "南一"];
const fields = [
  "姓名",
  "學校",
  "年級",
  ...courses.map((v) => v + "版本"),
  "開始登記日期",
];
const normalize = (v) =>
  String(v ?? "")
    .normalize("NFKC")
    .trim();
function preview(text: string, json: boolean, t) {
  let data;
  if (json) data = JSON.parse(text.replace(/^\uFEFF/, ""));
  else {
    const parsed = Papa.parse(text, {
      header: true,
      skipEmptyLines: "greedy",
      transformHeader: normalize,
    });
    if (
      parsed.errors.length ||
      Object.keys(parsed.meta.renamedHeaders || {}).length
    )
      throw Error("CSV 欄數或標題重複，請對照範本。");
    data = parsed.data;
  }
  if (!Array.isArray(data) || !data.length)
    throw Error("請提供學生資料列，JSON 請使用陣列。");
  const seen = new Set(
    (t.roster || []).map((a) =>
      [normalize(a.name), a.school, a.grade].join("|"),
    ),
  );
  return data.map((r, i) => {
    const errors: string[] = [];
    const values = fields.map((k) => normalize(r?.[k]));
    const [name, school, gradeText, , , , , date] = values;
    const sc = t.schools.filter((s) => normalize(s.name) === school);
    const grade = grades.find((v, j) =>
      [v, v[0], String(j + 3), j + 3 + "年級"].includes(gradeText),
    );
    if (!name || typeof r?.姓名 !== "string") errors.push("缺少姓名");
    if (sc.length !== 1) errors.push(school ? "學校無法對應" : "缺少學校");
    if (!grade) errors.push(gradeText ? "年級錯誤" : "缺少年級");
    const from = date.replaceAll("/", "-").replace(/-(\d)(?=-|$)/g, "-0$1");
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
      !Number.isFinite(Date.parse(from)) ||
      new Date(from).toISOString().slice(0, 10) !== from
    )
      errors.push(date ? "日期錯誤" : "缺少開始登記日期");
    const map = {};
    courses.forEach((v, j) => {
      const raw = values[j + 3],
        ver = versions.find((x) => x === raw || x[0] === raw);
      if (raw && !ver) errors.push(v + "版本錯誤");
      map[v] = ver || null;
    });
    const key = [name, sc[0]?.id, grade].join("|");
    if (name && seen.has(key)) errors.push("可能重複");
    if (!errors.length) seen.add(key);
    return {
      i,
      values,
      errors,
      person: { name, school: sc[0]?.id, grade, from, versions: map },
    };
  });
}
// Anonymous codes remain available for old records and the classroom board.
function append(roster, people) {
  const used = new Set(roster.map((a) => a.code));
  let n = 0;
  return [
    ...roster,
    ...people.map((person) => {
      let code;
      do {
        code = "S" + String(++n).padStart(3, "0");
      } while (used.has(code));
      used.add(code);
      return { ...person, id: uid(), code };
    }),
  ];
}
export function RegisterActions({ manage, history, desk, back }) {
  const menu = React.useRef<HTMLDetailsElement>(null);
  React.useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (menu.current && !menu.current.contains(e.target as Node))
        menu.current.open = false;
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  return (
    <div className="registerActions">
      <button aria-label="學生管理" title="學生管理" onClick={manage}>
        <UsersRound />
      </button>
      <details
        ref={menu}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.open = false;
        }}
      >
        <summary aria-label="更多登記功能">
          <Ellipsis />
        </summary>
        <div>
          <button onClick={history}>歷史紀錄</button>
          <button onClick={desk}>{back ? "返回表格" : "清點批改"}</button>
        </div>
      </details>
    </div>
  );
}
export function Students({ t, today, initial, save, close, download }) {
  const [people, update] = useState<any[]>(t.roster || []);
  const [mode, view] = useState("list");
  const [group, by] = useState("grade");
  const [person, set] = useState<any>({});
  const [rows, load] = useState<any[]>([]);
  const [message, notify] = useState("");
  const valid = rows.filter((r) => !r.errors.length);
  const school = (id) => t.schools.find((sc) => sc.id === id);
  function enter(v) {
    view(v);
    notify("");
    load([]);
  }
  function edit(a?) {
    enter("edit");
    set(
      a
        ? { ...a, versions: { ...a.versions } }
        : {
            name: "",
            school: initial.school || t.schools[0].id,
            grade: initial.grade || grades[0],
            from: today,
            versions: {},
          },
    );
  }
  function write(list) {
    save(list);
    update(list);
  }
  function store(next) {
    const name = (person.name || "").trim();
    if (!name || !person.from || !school(person.school))
      return notify("請填寫姓名、學校和開始登記日期。");
    if (
      people.some(
        (a) =>
          a.id !== person.id &&
          normalize(a.name) === normalize(name) &&
          a.grade === person.grade &&
          a.school === person.school,
      ) &&
      !confirm("已有同校、同年級的同名學生，仍要儲存為不同學生嗎？")
    )
      return;
    const record = { ...person, name };
    write(
      person.id
        ? people.map((a) => (a.id === person.id ? record : a))
        : append(people, [record]),
    );
    if (!next) return enter("list");
    set({ ...person, name: "" });
    notify("已儲存，可繼續新增。");
    requestAnimationFrame(() =>
      document.querySelector<HTMLInputElement>(".studentName")?.focus(),
    );
  }
  const groups = new Map<string, any[]>();
  for (const a of people) {
    const label =
      (a.until ? "已停用 · " : "") +
      (group === "grade" ? a.grade : school(a.school)?.name || "未指定");
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label)!.push(a);
  }
  const title =
    mode === "list"
      ? "學生管理"
      : mode === "import"
        ? "匯入學生"
        : person.id
          ? "編輯學生"
          : "新增學生";
  return (
    <div
      className="overlay"
      onKeyDown={(e) => {
        if (e.key === "Escape") mode === "list" ? close() : enter("list");
      }}
    >
      <form
        className="students"
        role="dialog"
        aria-label={title}
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          if (mode === "edit") store(false);
        }}
      >
        <div className="toolbar">
          <h2>{title}</h2>
          <button type="button" aria-label="關閉" onClick={close}>
            <X />
          </button>
        </div>
        <small>
          {t.name} · 姓名與紀錄僅存於此瀏覽器。完整備份含姓名，請妥善保管。
        </small>
        {mode === "list" ? (
          <>
            <div className="stuRow">
              <select
                aria-label="分組方式"
                value={group}
                onChange={(e) => by(e.target.value)}
              >
                <option value="grade">依年級</option>
                <option value="school">依學校</option>
              </select>
              <button type="button" onClick={() => enter("import")}>
                <Upload />
                批次匯入
              </button>
              <button type="button" className="dark" onClick={() => edit()}>
                <Plus />
                新增學生
              </button>
            </div>
            {!people.length && <p>本學期尚無學生</p>}
            {[...groups]
              .sort(([a], [b]) => a.localeCompare(b, "zh-Hant"))
              .map(([label, list]) => (
                <section key={label}>
                  <h3>
                    {label} · {list.length}
                  </h3>
                  {list.map((a) => (
                    <button
                      type="button"
                      className="stuItem"
                      key={a.id}
                      onClick={() => edit(a)}
                    >
                      <span>
                        {a.name || a.code}
                        <small>
                          {a.name && a.code}　
                          {group === "grade" ? school(a.school)?.name : a.grade}
                        </small>
                      </span>
                      <ChevronRight />
                    </button>
                  ))}
                </section>
              ))}
          </>
        ) : mode === "edit" ? (
          <>
            <label>
              學生姓名 {person.id && " · " + person.code}
              <input
                className="studentName"
                value={person.name || ""}
                required
                onChange={(e) => {
                  set({ ...person, name: e.target.value });
                  notify("");
                }}
              />
            </label>
            <div className="stuPair">
              <label>
                學校
                <select
                  value={person.school}
                  onChange={(e) =>
                    set({ ...person, school: e.target.value, versions: {} })
                  }
                >
                  {t.schools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                年級
                <select
                  value={person.grade}
                  onChange={(e) =>
                    set({ ...person, grade: e.target.value, versions: {} })
                  }
                >
                  {grades.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              {courses.map((v) => {
                const current = studentVersion(
                  person,
                  school(person.school),
                  v,
                );
                return (
                  <div
                    key={v}
                    className="stuVersions"
                    role="group"
                    aria-label={v}
                  >
                    <SubjectMark subject={v} />
                    {v}
                    {Array.from(
                      new Set([...versions, ...(current ? [current] : [])]),
                    ).map((ver) => (
                      <button
                        type="button"
                        aria-label={v + ver}
                        key={ver}
                        aria-pressed={current === ver}
                        style={
                          {
                            "--chosen": subjectMarks[v].fill,
                          } as React.CSSProperties
                        }
                        onClick={() =>
                          set({
                            ...person,
                            versions: { ...person.versions, [v]: ver },
                          })
                        }
                      >
                        {ver[0]}
                      </button>
                    ))}
                    <button
                      aria-label={v + "未指定"}
                      type="button"
                      aria-pressed={!current}
                      onClick={() =>
                        set({
                          ...person,
                          versions: { ...person.versions, [v]: null },
                        })
                      }
                    >
                      未指定
                    </button>
                  </div>
                );
              })}
            </div>
            <label>
              開始登記日期
              <input
                type="date"
                required
                value={person.from}
                onChange={(e) => set({ ...person, from: e.target.value })}
              />
            </label>
            {person.id && (
              <button
                type="button"
                onClick={() => {
                  if (
                    !person.until &&
                    !confirm("從今天起停用這位學生？既有紀錄會保留。")
                  )
                    return;
                  write(
                    people.map((a) =>
                      a.id === person.id
                        ? { ...a, until: a.until ? undefined : today }
                        : a,
                    ),
                  );
                  enter("list");
                }}
              >
                {person.until ? "恢復登記" : "停用學生"}
              </button>
            )}
          </>
        ) : (
          <>
            <div className="stuRow">
              {["CSV", "JSON"].map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() =>
                    download(
                      "學生匯入." + v.toLowerCase(),
                      v === "CSV"
                        ? "\uFEFF" + fields.join(",") + "\r\n"
                        : [Object.fromEntries(fields.map((k) => [k, ""]))],
                    )
                  }
                >
                  <Download />
                  {v} 空白範本
                </button>
              ))}
            </div>
            <small>
              日期填
              YYYY-MM-DD。版本可留空，留空會設為未指定。姓名、學校與年級相同會標為可能重複並略過。
            </small>
            <input
              type="file"
              aria-label="選擇名單檔案"
              accept=".csv,.json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                load([]);
                notify("");
                if (!file) return;
                try {
                  load(
                    preview(await file.text(), /\.json$/i.test(file.name), t),
                  );
                } catch (err) {
                  notify(
                    err instanceof SyntaxError ? "JSON 格式錯誤" : String(err),
                  );
                }
              }}
            />
            {!!rows.length && (
              <div className="stuPreview">
                <strong>
                  可新增 {valid.length} 人 · 略過 {rows.length - valid.length}{" "}
                  筆
                </strong>
                {rows.map((r) => (
                  <div key={r.i}>
                    {r.i + 1}. {r.values.slice(0, 3).join("　")}
                    <small>
                      國／數／社／自　
                      {r.values
                        .slice(3, 7)
                        .map((v) => v || "—")
                        .join("／")}
                      　{r.values[7]}
                    </small>
                    {r.errors.length > 0 && <span>{r.errors.join("、")}</span>}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
        {message && <small role="status">{message}</small>}
        {mode !== "list" && (
          <footer>
            <button type="button" onClick={() => enter("list")}>
              取消
            </button>
            {mode === "import" ? (
              <button
                type="button"
                className="dark"
                disabled={!valid.length}
                onClick={() => {
                  write(
                    append(
                      people,
                      valid.map((r) => r.person),
                    ),
                  );
                  enter("list");
                  notify("已新增 " + valid.length + " 人");
                }}
              >
                確認匯入
              </button>
            ) : (
              <>
                {!person.id && (
                  <button type="button" onClick={() => store(true)}>
                    儲存並新增下一位
                  </button>
                )}
                <button className="dark" type="submit">
                  儲存
                </button>
              </>
            )}
          </footer>
        )}
      </form>
    </div>
  );
}
