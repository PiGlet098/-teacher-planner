import { grades } from "./model";
const digits = "零一二三四五六七八九";
function decimal(s: string) {
  return s
    .normalize("NFKC")
    .toUpperCase()
    .replace(/\s+/g, "")
    .replace(/[〇零一二三四五六七八九十百兩]+/g, (word) => {
      let total = 0,
        current = 0;
      for (const c of word.replaceAll("兩", "二").replaceAll("〇", "零")) {
        if (c === "百" || c === "十") {
          total += (current || 1) * (c === "百" ? 100 : 10);
          current = 0;
        } else current = current * 10 + digits.indexOf(c);
      }
      return String(total + current);
    });
}
export function parseLine(text: string) {
  let s = text.normalize("NFKC").replace(/\s+/g, "");
  const star = s.endsWith("☆");
  if (star) s = s.slice(0, -1);
  const prefix = s.match(/^(全部|[三四五六3-6、,]+(?:年級)?)/)?.[0] || "";
  s = s.slice(prefix.length);
  const ver = ["康軒", "南一", "翰林"].find(
    (v) => s.startsWith(v) || s.startsWith(v[0]),
  );
  if (ver) s = s.slice(s.startsWith(ver) ? 2 : 1);
  const m = decimal(
    s
      .replace(/^([LU]\s*[0-9]+)[.-]/i, "$1第")
      .replace(/^(第?.+?(?:課|單元))([^第].*回)$/, "$1第$2"),
  ).match(
    /^(?:L(\d+)|U(\d+)|第?(\d+)課|第?(\d+)單元)(?:第(\d+)回?|(單元總複習|總複習|複習))$/,
  );
  if (!m) return null;
  return {
    grades: grades.filter(
      (g, i) =>
        !prefix ||
        prefix === "全部" ||
        prefix.includes(g[0]) ||
        prefix.includes(String(i + 3)),
    ),
    ver,
    star,
    unit: Number(m[1] || m[2] || m[3] || m[4]),
    type: m[1] || m[3] ? "L" : "U",
    round: m[5] && Number(m[5]),
    title: m[6],
  };
}
export function fits(x, q) {
  const u = decimal(String(x.unit || "")).match(/^([LU])?第?(\d+)(課|單元)?$/);
  if (
    !u ||
    Number(u[2]) !== q.unit ||
    (u[1] && u[1] !== q.type) ||
    (u[3] && u[3] !== (q.type === "L" ? "課" : "單元"))
  )
    return false;
  if (q.title) return (x.name + " " + x.test).includes(q.title);
  const n = decimal(String(x.num || "")).match(
    /^(?:([LU])(\d+)[.-])?第?(\d+)回?$/,
  );
  return (
    !!n &&
    (!n[1] || (n[1] === q.type && Number(n[2]) === q.unit)) &&
    Number(n[3]) === q.round
  );
}
