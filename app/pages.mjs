import { mkdirSync, copyFileSync } from "node:fs";
mkdirSync("docs", { recursive: true });
copyFileSync("planner.html", "docs/index.html");
