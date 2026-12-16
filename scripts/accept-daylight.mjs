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
} from "./daylight-manifest.mjs";

const [, , dir, pass] = process.argv;
assert(
  ["0", "1", "2"].includes(pass),
  "Usage: node scripts/accept-daylight.mjs visual-review/LABEL 0|1|2",
);
const record = JSON.parse(readFileSync(dir + "/bake.json", "utf8"));
assert.deepEqual(record.inputs, inputs(), "Inputs changed since baking");
const source = dir + "/pass" + pass + ".png";
const hash = digest(source);
assert.equal(hash, record.hashes[pass]);
mkdirSync("data/daylight", { recursive: true });
if (!existsSync(atlasPath) || digest(atlasPath) !== hash)
  copyFileSync(source, atlasPath);
writeFileSync(
  manifestPath,
  JSON.stringify(
    {
      extraBounces: Number(pass),
      sha256: { ...record.inputs, [atlasPath]: hash },
    },
    null,
    2,
  ) + "\n",
);
