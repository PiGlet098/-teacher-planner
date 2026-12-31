import { PrintMark } from "./PrintArt";
import React, { useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { overview, rates, rateFor, rateKey } from "./progress";
import { md, phases } from "./model";
import "./progress.css";
const pct = (n) => (n == null ? "—" : Number(n.toFixed(1)) + "%");
const labels = {
  ok: "正常",
  watch: "略微落後",
  behind: "明顯落後",
  unknown: "",
};
function Forecast({ row }) {
  const f = row.forecast;
  if (!f) return <small>學期日期未完整設定</small>;
  const note =
    f.severity === 2 ? "時間不足" : f.severity === 1 ? "時間緊迫" : "時間充足";
  return (
    <div className="pgForecast">
      <b>{note}</b> ·{" "}
      {f.spare < 0
        ? "缺 " + -f.spare + " 回"
        : f.slack
          ? "可剩 " + f.slack + " 天"
          : "餘 " + f.spare + " 回"}
      {row.worst && (
        <small>
          {row.worst.grade} · {row.worst.ver}
        </small>
      )}
      {f.overflow > 0 && <small>部分日期超出容量 {f.overflow} 回</small>}
      {f.severity === 2 && <small>可利用彈性日或調整一般評量</small>}
    </div>
  );
}
function Line({ row, depth, edit }) {
  const [expanded, toggle] = useState(false);
  const hasChildren = !!row.children?.length;
  const hint = row.pace === "ok" && row.lagging;
  const content = (
    <>
      <div className="pgName">
        {hasChildren && <ChevronDown size={16} />}
        <b>{row.label}</b>
      </div>
      {!row.required ? (
        <span className="pgEmpty">尚無資料</span>
      ) : (
        <>
          <div className="pgMeter">
            <div className="pgNumbers">
              <strong>{pct(row.current)}</strong>
              <span>{labels[row.pace]}</span>
              <small>建議 {pct(row.target)}</small>
            </div>
            <div
              className="pgTrack"
              role="progressbar"
              aria-label={row.label + "共同排程進度"}
              aria-valuenow={row.current}
            >
              <div style={{ width: row.current + "%" }} />
              {row.target != null && <i style={{ left: row.target + "%" }} />}
            </div>
            <div className="pgCounts">
              <span>
                截至今日 {row.count} / {row.required}
              </span>
              <span>未來已排 {row.future}</span>
              <span>未排 {row.unplanned}</span>
            </div>
            {hint && (
              <small className="pgHint">
                {hint.grade} {hint.ver} {labels[hint.pace]}
              </small>
            )}
          </div>
          <div className="pgDays">
            {row.valid ? (
              <>
                <span>
                  已過 {row.elapsed} / {row.total} 天
                </span>
                <small>剩餘 {row.remaining} 天</small>
              </>
            ) : (
              "日期未定"
            )}
          </div>
          <Forecast row={row} />
        </>
      )}
    </>
  );
  return (
    <div className={"pgRow depth" + depth + " " + row.pace}>
      {hasChildren ? (
        <button
          className="pgLine"
          aria-expanded={expanded}
          onClick={() => toggle(!expanded)}
        >
          {content}
        </button>
      ) : (
        <div className="pgLine">{content}</div>
      )}
      {expanded &&
        row.children.map((x) => (
          <Line key={x.label} row={x} depth={depth + 1} edit={edit} />
        ))}
      {row.ver && row.required > 0 && (
        <button className="pgRate" onClick={() => edit(row)}>
          {row.rate} 回／天 · 調整
        </button>
      )}
    </div>
  );
}
export default function Progress({
  t,
  p,
  today,
  term,
  phaseControl,
  save,
  legacy,
}) {
  const [editing, edit] = useState<any>(null);
  const { rows, flex } = overview(t, p, today);
  const settings = t.practiceRates?.[p] || {};
  const specific = editing?.ver;
  const key = specific ? rateKey(editing.grade, editing.sub, editing.ver) : "";
  return (
    <section className="pg">
      <div className="toolbar">
        <h1>
          <PrintMark type="burst" />
          進度總覽
        </h1>
        <div className="row">
          <button className="outline" onClick={legacy}>
            各校明細
          </button>
          <button className="dark" onClick={() => edit({})}>
            <SlidersHorizontal size={16} />
            每日容量
          </button>
        </div>
      </div>
      <div className="context">
        <div className="row">{term}</div>
        {phaseControl}
      </div>
      <article className="pgSheet">
        <div className="pgTop">
          <span>截至 {md(today)} · 必寫排程</span>
          <span>剩餘彈性日 {flex} 天</span>
        </div>
        {rows.map((row) => (
          <Line key={row.label} row={row} depth={0} edit={edit} />
        ))}
      </article>
      <small className="pgNote">
        虛線為建議進度。時間預測以最緊迫的版本為準，剩餘 1
        天以內視為緊迫。不同年級天數不一時顯示範圍。
      </small>
      {editing && (
        <dialog
          className="pgDialog"
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => edit(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const fields = new FormData(e.currentTarget);
              t.practiceRates ??= {};
              t.practiceRates[p] = {
                ...settings,
                ...Object.fromEntries(
                  Array.from(fields, ([k, v]) => [k, Number(v)]),
                ),
              };
              save();
              edit(null);
            }}
          >
            <h2>{phases[p]} · 每日容量</h2>
            <p>
              {specific
                ? editing.grade + " " + editing.ver
                : "各科預設回數，個別版本可在明細調整。"}
            </p>
            {(specific ? [editing.sub] : Object.keys(rates)).map((sub) => (
              <label key={sub}>
                {sub}
                <input
                  name={specific ? key : sub}
                  type="number"
                  required
                  min={1}
                  step={1}
                  defaultValue={specific ? editing.rate : rateFor(t, p, sub)}
                />{" "}
                回／天
              </label>
            ))}
            {specific && settings[key] != null && (
              <button
                type="button"
                onClick={() => {
                  delete settings[key];
                  save();
                  edit(null);
                }}
              >
                恢復科目預設
              </button>
            )}
            <footer>
              <button type="button" onClick={() => edit(null)}>
                取消
              </button>
              <button className="dark">儲存</button>
            </footer>
          </form>
        </dialog>
      )}
    </section>
  );
}
