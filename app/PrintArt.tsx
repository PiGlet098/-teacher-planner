import React from "react";
const spark = "M50 0Q53 46 100 50Q54 53 50 100Q47 54 0 50Q46 46 50 0";
export function PrintMark({ type }: { type: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className={"printMark " + type}
      fill="currentColor"
    >
      {type === "flower" ? (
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
          {Array.from({ length: 16 }, (_, i) => (
            <path
              key={i}
              d="M45 1H55L52 46H48Z"
              transform={"rotate(" + i * 22.5 + " 50 50)"}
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
          <path d="M33 27L111 44L130 102L48 81Z" fill="#aaa9a5" />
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
            fill="#aaa9a5"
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
