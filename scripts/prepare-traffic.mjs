// Raw downloads stay in the ignored review directory. Emit one self-contained
// text glTF per asset so an incomplete pack has no dangling dependencies.
import { NodeIO } from "@gltf-transform/core";
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
} from "@gltf-transform/extensions";
import {
  joinPrimitives,
  prune,
  quantize,
  reorder,
} from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer/encoder";
import { mkdir, writeFile } from "node:fs/promises";
import { digest } from "./daylight-manifest.mjs";
import assert from "node:assert/strict";

const inputs = {
  "executive-sedan":
    "ebee0b15f33ea53442b8f0b803cceacba636f935bdc89b78220f4d18671b408c",
  "crew-cab-pickup":
    "3e6b82e1ab3d26f1ef4c0d0cbeaa3a4d7f5e8a67cda488c9ca4a1f5d20b9c33a",
  "woman-in-denim-jacket":
    "873ef1d415080b21d52231c71d3cbb87865d349397295d86db5fd6669f8febe5",
  "luxury-suv":
    "40990c9f7c06e5407d8f52186ec2a393322e339acfaf88cd8a50e382daa5f8b8",
  "man-with-backpack":
    "88292dc193081277463ebdef3dc4a20213b0dceb2f0e068c02c73093d29229e7",
};

// Batch untextured trim by finish. Keep independent glazing, lamps, painted
// panels and UV-mapped surfaces. Wheels still share one mesh at four pivots.
function batch(doc, mesh) {
  const groups = new Map();
  for (const part of mesh.listPrimitives()) {
    const mat = part.getMaterial();
    if (
      mat.getBaseColorTexture() ||
      mat.getAlphaMode() !== "OPAQUE" ||
      /^(Paint_|LED|Mirror$)/.test(mat.getName())
    )
      continue;
    const metal = mat.getMetallicFactor() > 0.45;
    const finish = metal
      ? "metal"
      : mat.getRoughnessFactor() < 0.4
        ? "gloss"
        : "matte";
    if (!groups.has(finish)) groups.set(finish, []);
    groups.get(finish).push(part);
  }
  for (const [finish, parts] of groups) {
    if (parts.length < 2) continue;
    const material = doc
      .createMaterial(finish)
      .setMetallicFactor(finish === "metal" ? 0.78 : 0.03)
      .setRoughnessFactor(finish === "matte" ? 0.76 : 0.29);
    for (const part of parts) {
      const pos = part.getAttribute("POSITION");
      const color = part.getMaterial().getBaseColorFactor().slice(0, 3);
      const rgb = new Float32Array(pos.getCount() * 3);
      for (let i = 0; i < rgb.length; i += 3) rgb.set(color, i);
      part
        .setMaterial(material)
        .setAttribute(
          "COLOR_0",
          doc
            .createAccessor()
            .setBuffer(pos.getBuffer())
            .setType("VEC3")
            .setArray(rgb),
        );
    }
    mesh.addPrimitive(joinPrimitives(parts));
    for (const part of parts) part.dispose();
  }
}

await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });
await mkdir("data/traffic", { recursive: true });
for (const [id, hash] of Object.entries(inputs)) {
  const path = (process.argv[2] ?? "visual-review/actors") + "/" + id + ".glb";
  assert.equal(digest(path), hash, path);
  const doc = await io.read(path);
  const root = doc.getRoot();
  assert.equal(root.getAsset().extras.license, "CC BY 4.0");
  // Use the crossing's distance-based gait in place of time-based clips.
  for (const clip of root.listAnimations()) clip.dispose();
  if (!root.listSkins().length)
    for (const mesh of root.listMeshes()) batch(doc, mesh);
  // Retain metre-space pivots and inverse bind matrices. Round positions
  // to a common 1/8192 m grid instead of scaling the individual nodes.
  for (const mesh of root.listMeshes())
    for (const part of mesh.listPrimitives()) {
      const p = part.getAttribute("POSITION").getArray();
      for (let i = 0; i < p.length; i++) p[i] = Math.round(p[i] * 8192) / 8192;
    }
  await doc.transform(
    prune({ keepSolidTextures: true }),
    reorder({ encoder: MeshoptEncoder, target: "size" }),
    quantize({ pattern: /^(?!POSITION)/, quantizeNormal: 12 }),
  );
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  const { json, resources } = await io.writeJSON(doc);
  json.asset.extras.changes =
    "Trim batched or clips removed, attributes quantized and compressed for the SH 249 traffic demo.";
  for (const item of [...json.buffers, ...json.images]) {
    if (!item.uri) continue;
    const data = Buffer.from(resources[item.uri]);
    item.uri =
      "data:" +
      (item.mimeType ?? "application/octet-stream") +
      ";base64," +
      data.toString("base64");
  }
  const output = JSON.stringify(json) + "\n";
  await writeFile("data/traffic/" + id + ".gltf", output);
  console.log(
    id,
    output.length,
    json.meshes.map((m) => m.primitives.length),
  );
}
