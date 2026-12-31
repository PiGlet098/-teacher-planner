import React from "react";
import { subjects } from "./model";
export function monthName(d: string) {
  return (
    "jan feb mar apr may jun jul aug sep oct nov dec".split(" ")[
      +d.slice(5, 7) - 1
    ] + "."
  );
}
export function version(v: string) {
  return (
    <span className="version">
      <b className={v === "康軒" ? "solid" : v === "翰林" ? "shade" : ""}>
        {v[0]}
      </b>
      {v}
    </span>
  );
}
export const priority = (v: string) =>
  (({ 必寫: "✦ ", 一般: "● ", 選寫: "○ ", 排除: "– " })[v] || "") + v;
export function Stamp({ subject }: { subject: string }) {
  const index = subjects.indexOf(subject);
  return (
    <span className="stamp">
      <svg aria-hidden="true" viewBox="0 0 100 100" fill="currentColor">
        {index === 0 ? (
          <circle cx="50" cy="50" r="46" />
        ) : index === 1 ? (
          <rect x="5" y="5" width="90" height="90" rx="20" />
        ) : index === 2 ? (
          <polygon points="50,0 100,50 50,100 0,50" />
        ) : index === 3 ? (
          <rect x="0" y="16" width="100" height="68" rx="34" />
        ) : index === 4 ? (
          <circle
            cx="50"
            cy="50"
            r="46"
            stroke="currentColor"
            fill="none"
            strokeDasharray="10 6"
            strokeWidth="4"
          />
        ) : index === 5 ? (
          <path d="M5 95V50a45 45 0 0 1 90 0V95Z" />
        ) : (
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
          />
        )}
      </svg>
      <b className={index < 0 || index === 4 ? "hollow" : ""}>
        {subject?.[0] || "–"}
      </b>
    </span>
  );
}
