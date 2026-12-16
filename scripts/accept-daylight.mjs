// Promote a reviewed pass only when it still matches the captured inputs.
import {
  readFileSync,
  mkdirSync,
  copyFileSync,
  writeFileSync,
  existsSync,
} from "node:fs";
import assert from "node:assert/strict";
import {
  atlasPath,
  manifestPath,
  digest,
  inputs,
  shaftPath,
  shaftManifest,
} from "./daylight-manifest.mjs";

const [, , dir, pass] = process.argv;
assert(
  ["0", "1", "2", "shafts"].includes(pass),
  "Usage: node scripts/accept-daylight.mjs visual-review/LABEL 0|1|2|shafts",
);
const record = JSON.parse(readFileSync(dir + "/bake.json", "utf8"));
const shafts = pass === "shafts";
const required = inputs(shafts);
for (const [path, hash] of Object.entries(required))
  assert.equal(record.inputs[path], hash, path + " changed since baking");
const source = dir + "/" + (shafts ? "shafts" : "pass" + pass) + ".png";
const hash = digest(source);
assert.equal(hash, shafts ? record.shaftHash : record.hashes[pass]);
const output = shafts ? shaftPath : atlasPath;
if (!shafts) mkdirSync("data/daylight", { recursive: true });
if (!existsSync(output) || digest(output) !== hash)
  copyFileSync(source, output);
writeFileSync(
  shafts ? shaftManifest : manifestPath,
  JSON.stringify(
    {
      extraBounces: shafts ? 2 : Number(pass),
      sha256: { ...required, [output]: hash },
    },
    null,
    2,
  ) + "\n",
);
