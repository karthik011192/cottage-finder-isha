// Builds dist/cottage-finder-isha-<version>.zip with only the files the extension loads.
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json")));
if (manifest.key) throw new Error("Remove \"key\" from manifest.json: the Chrome Web Store rejects it.");
const include = ["manifest.json", "background", "config", "content", "icons", "lib", "options", "popup", "sounds"];
fs.mkdirSync(path.join(root, "dist"), { recursive: true });
const out = path.join(root, "dist", `cottage-finder-isha-${manifest.version}.zip`);
fs.rmSync(out, { force: true });
execFileSync("zip", ["-X", "-q", "-r", out, ...include, "-x", "*.DS_Store"], { cwd: root });
console.log(`Built ${path.relative(root, out)}`);
