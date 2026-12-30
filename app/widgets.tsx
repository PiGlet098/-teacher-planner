import React, { useEffect, useState } from "react";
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
function scallop(n: number, depth: number) {
  return Array.from({ length: 360 }, (_, i) => {
    const a = (i * Math.PI) / 180,
      r = 49 - (depth * (1 - Math.cos(a * n))) / 2;
    return (
      (50 + r * Math.cos(a)).toFixed(2) +
      "," +
      (50 + r * Math.sin(a)).toFixed(2)
    );
  }).join(" ");
}
const flower = scallop(12, 5),
  petals = scallop(8, 9);
export function Clock() {
  const [now, tick] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => tick(new Date()), 15000);
    return () => clearInterval(timer);
  }, []);
  return (
    <svg
      className="clock"
      viewBox="0 0 100 100"
      role="img"
      aria-label={"現在時間 " + now.toLocaleTimeString()}
    >
      <polygon points={flower} fill="currentColor" />
      {[0, 90, 180, 270].map((n) => (
        <circle
          key={n}
          fill="white"
          cx="50"
          cy="10"
          r="1.55"
          transform={"rotate(" + n + " 50 50)"}
        />
      ))}
      {[now.getHours() * 30 + now.getMinutes() / 2, now.getMinutes() * 6].map(
        (angle, i) => (
          <path
            key={i}
            stroke="white"
            strokeWidth="4"
            strokeLinecap="round"
            d={"M50 50V" + (i ? 18 : 29)}
            transform={"rotate(" + angle + " 50 50)"}
          />
        ),
      )}
    </svg>
  );
}
export function Stamp({ subject }: { subject: string }) {
  const index = subjects.indexOf(subject);
  return (
    <span className="stamp">
      <svg aria-hidden="true" viewBox="0 0 100 100" fill="currentColor">
        {index === 0 ? (
          <polygon points={petals} />
        ) : index === 1 ? (
          <rect x="5" y="5" width="90" height="90" rx="20" />
        ) : index === 2 ? (
          <circle cx="50" cy="50" r="48" />
        ) : index === 3 ? (
          <path d="M50 7C94 -13 115 39 92 51C112 92 67 110 50 92C15 113 -10 72 8 51C-13 15 28 -9 50 7" />
        ) : index === 4 ? (
          <path d="M50 0 Q62 32 100 50 Q62 69 50 100 Q35 66 0 50 Q37 32 50 0" />
        ) : index === 5 ? (
          <polygon points={flower} />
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
      <b className={index < 0 ? "hollow" : ""}>{subject?.[0] || "–"}</b>
    </span>
  );
}
