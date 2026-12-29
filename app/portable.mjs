import { readFileSync as read, writeFileSync, readdirSync } from "node:fs";
let html = read("dist/index.html", "utf8");
for (let file of readdirSync("dist/assets")) {
  let data = read("dist/assets/" + file, "utf8");
  if (file.endsWith(".js")) {
    for (let img of ["desk", "logo"])
      data = data.replaceAll(
        "./" + img + ".svg",
        "data:image/svg+xml;base64," +
          read("public/" + img + ".svg").toString("base64"),
      );
    html = html.replace(
      /<script [^>]+><\/script>/,
      () =>
        '<script type="module">' +
        data.replaceAll("</script", "<\\/script") +
        "</script>",
    );
  } else if (file.endsWith(".css"))
    html = html.replace(/<link [^>]+>/, () => "<style>" + data + "</style>");
}
html = html.replace(
  "<title>",
  '<link rel="icon" href="data:image/svg+xml;base64,' +
    read("public/logo.svg").toString("base64") +
    '"><title>',
);
writeFileSync("planner.html", "\ufeff" + html);
