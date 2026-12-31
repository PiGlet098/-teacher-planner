import React from "react";
import { BookOpen, UsersRound, Calculator, FlaskRound } from "lucide-react";

export const subjectMarks = {
  國語: { Icon: BookOpen, shape: "circle", fill: "#E5BBCB" },
  社會: { Icon: UsersRound, shape: "square", fill: "#C8B9DB" },
  數學: { Icon: Calculator, shape: "diamond", fill: "#B9D0B9" },
  自然: { Icon: FlaskRound, shape: "capsule", fill: "#A7BFD8" },
  彈性: { Icon: null, shape: "flower", fill: "#E5E5EA" },
};

export function SubjectMark({
  subject,
  fallback,
}: {
  subject: string;
  fallback?: string;
}) {
  const mark = subjectMarks[subject as keyof typeof subjectMarks];
  if (!mark)
    return (
      <b className="inkSubject" data-sub={subject}>
        {fallback}
      </b>
    );
  const { Icon, shape, fill } = mark;
  return (
    <b
      aria-hidden="true"
      className="inkSubject subjectMark"
      data-sub={subject}
      data-shape={shape}
      style={{ "--fill": fill } as React.CSSProperties}
    >
      {Icon ? <Icon strokeWidth={1.5} /> : <i className="subjectDot" />}
    </b>
  );
}
