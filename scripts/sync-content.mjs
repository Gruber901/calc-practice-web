// Copies the content JSON from the desktop app (the source of truth) into src/content.
// Usage: npm run sync   (DESKTOP=path/to/free_coding_project to override the location)
import { cpSync, rmSync, mkdirSync, existsSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const desktop = resolve(process.env.DESKTOP ?? "../free_coding_project");
const out = resolve("src/content");
if (!existsSync(join(desktop, "app", "lessons", "outline.json"))) {
  console.error(`No desktop app found at ${desktop}`);
  process.exit(1);
}
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(join(desktop, "app", "content"), join(out, "topics"), { recursive: true });
cpSync(join(desktop, "app", "lessons"), join(out, "lessons"), {
  recursive: true,
  filter: (src) => !src.includes("__pycache__"),
});
for (const f of ["icon.png", "icon-300.png"]) {
  cpSync(join(desktop, "assets", f), join("public", f));
}
mkdirSync("src/assets/fonts", { recursive: true });
for (const f of readdirSync(join(desktop, "assets", "fonts"))) {
  cpSync(join(desktop, "assets", "fonts", f), join("src/assets/fonts", f));
}
mkdirSync("public/thumbnails", { recursive: true });
for (const f of readdirSync(join(desktop, "assets", "thumbnails")).filter((f) => f.endsWith(".png"))) {
  cpSync(join(desktop, "assets", "thumbnails", f), join("public/thumbnails", f));
}
console.log(`Synced content from ${desktop}`);
