import React from "react";
const spark =
  "M44 10Q50 -4 56 10Q61 37 90 44Q104 50 90 56Q62 61 56 90Q50 104 44 90Q38 62 10 56Q-4 50 10 44Q38 38 44 10";
export function PrintMark({ type }: { type: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox={type === "cut" ? "0 0 170 100" : "0 0 100 100"}
      className={"printMark " + type}
      fill="currentColor"
    >
      {type === "cut" ? (
        <>
          <path
            fill="var(--pebble)"
            d="M5 76Q-9 29 39 36Q34 5 72 12Q90 19 68 44Q95 70 59 90Q23 105 5 76"
          />
          <path d="M17 91Q36 43 83 56Q66 97 17 91" />
          <path d="M93 43C51 3 113 -13 116 29C144 -13 174 37 136 48C189 61 142 108 122 71C122 118 66 94 96 65C56 83 54 34 93 43" />
          <circle cx="112" cy="51" r="10" fill="white" />
          <path d={spark} transform="translate(0 0) scale(.32)" />
        </>
      ) : type === "flower" ? (
        <>
          {Array.from({ length: 6 }, (_, i) => (
            <ellipse
              key={i}
              cx="50"
              cy="24"
              rx="16"
              ry="24"
              transform={"rotate(" + (i * 60 + 12) + " 50 50)"}
            />
          ))}
          <circle cx="50" cy="50" r="10" fill="var(--paper)" />
        </>
      ) : type === "burst" ? (
        <>
          {Array.from({ length: 10 }, (_, i) => (
            <path
              key={i}
              d="M40 44L42 12A8 8 0 0 1 58 12L60 44Z"
              transform={"rotate(" + i * 36 + " 50 50)"}
            />
          ))}
          <circle cx="50" cy="50" r="13" />
        </>
      ) : type === "leaves" ? (
        <path d="M0 0Q50 0 50 50Q0 50 0 0M50 50Q50 0 100 0Q100 50 50 50M50 50Q100 50 100 100Q50 100 50 50M50 50Q50 100 0 100Q0 50 50 50" />
      ) : type === "index" ? (
        <path d="M0 4H100L76 30H0ZM0 37H85L61 63H0ZM0 70H70L46 96H0Z" />
      ) : (
        <path d={spark} />
      )}
    </svg>
  );
}
export function PaperCut({ book = false }) {
  return (
    <svg
      className="paperCut"
      viewBox="0 0 240 108"
      aria-hidden="true"
      fill="currentColor"
    >
      {book ? (
        <>
          <path d="M33 27L111 44L130 102L48 81Z" fill="var(--pebble)" />
          <path d="M53 17Q99 18 122 39L127 98Q96 75 56 77Z" />
          <path d="M126 39Q148 13 196 11L189 75Q145 80 131 98Z" />
          <path
            d="M141 48L178 33M141 60L166 50"
            stroke="white"
            strokeWidth="3"
          />
        </>
      ) : (
        <>
          <path
            d="M43 88Q30 39 75 48Q61 11 104 20L118 68Q91 104 43 88Z"
            fill="var(--pebble)"
          />
          <path d="M110 82Q99 55 124 57Q90 48 107 28Q119 17 136 35Q131 4 153 6Q173 8 160 34Q186 12 195 31Q202 51 171 51Q205 66 185 83Q171 96 154 68Q158 104 135 101Q116 98 132 70Q119 86 110 82" />
          <circle cx="149" cy="52" r="9" fill="white" />
          <path d="M44 92Q80 62 98 65Q77 100 44 92" />
        </>
      )}
      <path d={spark} transform="translate(14 8) scale(.34)" />
      <path d={spark} transform="translate(196 63) scale(.28)" />
    </svg>
  );
}
