import React from "react";
import { analysis } from "./catalog";
import { phases } from "./model";
import "./catalog.css";
export default function CatalogSummary({ t, b, phase }) {
  return (
    <aside className="catStats">
      {phases.map((v, p) => {
        if (phases.includes(phase) && phase !== v) return null;
        const { total, rows, days, rate, capacity, remaining, high } = analysis(
          t,
          b,
          p,
        );
        return (
          <section key={v}>
            <h3>
              {v} · {b.sub}
              <span>{total} 回</span>
            </h3>
            <div className="catCount catLegend">
              <span>分類</span>
              <span>回數</span>
              <span>占比</span>
              <span>參考</span>
            </div>
            {rows.map(({ v, count, pct, target }) =>
              v === "選寫" && !count ? null : (
                <div className="catCount" key={v}>
                  <span>
                    {v === "選寫" ? "選寫待細分" : v.replace("選寫・", "")}
                  </span>
                  <b>{count}</b>
                  <span>{total ? pct + "%" : "—"}</span>
                  <span className="catLegend">
                    {target == null ? "—" : target + "%"}
                  </span>
                </div>
              ),
            )}
            <hr />
            {capacity === null ? (
              <small>請先設定學期計畫日期</small>
            ) : (
              <>
                <div>
                  練習日
                  <span>
                    {days} 天 × {rate} 回
                  </span>
                </div>
                <div>
                  預估容量<b>{capacity} 回</b>
                </div>
                <div>
                  排完必寫後
                  <b>
                    {remaining! < 0
                      ? "不足 " + Math.abs(remaining!)
                      : "剩 " + remaining}{" "}
                    回
                  </b>
                </div>
              </>
            )}
            {high && <p>必寫占比達 40% 或以上，可檢視分類。</p>}
            {remaining != null && remaining < 0 && (
              <p>必寫超出容量，可調整練習日。</p>
            )}
          </section>
        );
      })}
    </aside>
  );
}
