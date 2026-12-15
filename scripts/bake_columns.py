"""Bake only diffuse fill on the four vertical faces of each bridge column."""

import argparse
import hashlib
import json
from pathlib import Path

import bpy
import numpy as np
from PIL import Image
from render_channel import OUT, daylight

# Four 4 x 16 patches per shaft. Two texels of gutter on each side.
W, H = 160, 160
PROFILE = json.loads(Path("data/bridge.json").read_text())
CENTERS = (
    np.array([p for bent in PROFILE["bentsFt"].values() for p in bent["columns"]])
    * 0.3048
)


def unwrap(mesh, trial):
    # Locate each imported glTF face geometrically. glTF welding and Blender
    # triangulation need not preserve the vertex ordering in bridge.ts.
    uv = mesh.uv_layers.new(name="Bounce")
    mesh.uv_layers.active = uv
    heights = {}
    patches = []
    for polygon in mesh.polygons:
        x, y, _ = polygon.center
        idx = int(np.argmin(np.sum((CENTERS - [x, y]) ** 2, axis=1)))
        nx, ny, _ = polygon.normal
        face = (3 if nx > 0 else 1) if abs(nx) > 0.9 else (0 if ny > 0 else 2)
        patch = idx * 4 + face
        patches.append(patch)
        heights[idx] = max(
            heights.get(idx, 0), *(mesh.vertices[v].co.z for v in polygon.vertices)
        )
    assert set(patches) == set(range(len(CENTERS) * 4))
    for poly, patch in zip(mesh.polygons, patches):
        idx, face = divmod(patch, 4)
        row, col = divmod(patch, 20)
        for loop in poly.loop_indices:
            x, y, z = mesh.vertices[mesh.loops[loop].vertex_index].co
            dx, dy = (np.array([x, y]) - CENTERS[idx]) / 0.9144
            u = 0.5 + (-dx, -dy, dx, dy)[face]
            assert min(abs(u), abs(1 - u)) < 0.001
            v = z / heights[idx]
            # For the pilot keep the N and C bents bordering the channel opening.
            if trial and not (16 <= idx < 29):
                row = -1
            uv.data[loop].uv = (
                (col * 8 + 2 + round(u) * 4) / W,
                (row * 20 + 2 + v * 16) / H,
            )


def bake(scene, node, kind):
    image = bpy.data.images.new(kind, W, H, float_buffer=True)
    node.image = image
    bpy.ops.object.bake(
        type="DIFFUSE",
        pass_filter={kind},
        margin=2,
        margin_type="EXTEND",
        uv_layer="Bounce",
    )
    return np.array(image.pixels[:], dtype=np.float32).reshape(H, W, 4)[:, :, :3]


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def accept(image, samples):
    path = "data/column-light.png"
    image.save(path)
    inputs = [
        path,
        "data/bridge.json",
        "src/bridge.ts",
        "src/lighting.ts",
        "src/bounce.ts",
        "scripts/bake_columns.py",
        "scripts/render_channel.py",
        "scripts/channel.ts",
    ]
    manifest = {
        "blender": bpy.app.version_string,
        "samples": samples,
        "sha256": {path: digest(path) for path in inputs},
    }
    Path("data/column-light.json").write_text(json.dumps(manifest, indent=2) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--trial", action="store_true")
    mode.add_argument(
        "--accept", action="store_true", help="Replace the viewer map and hashes"
    )
    parser.add_argument("--samples", type=int, default=1024)
    args = parser.parse_args()
    record = json.loads((OUT / "channel.json").read_text())
    for name in [
        "dist/proposed.glb",
        str(OUT / "sky.png"),
        "src/bridge.ts",
        "data/bridge.json",
        "src/lighting.ts",
        "scripts/channel.ts",
    ]:
        if digest(name) != record["sha256"][name]:
            raise ValueError(f"{name} changed. Repeat export and Channel capture.")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    bpy.ops.import_scene.gltf(filepath=str(Path("dist/proposed.glb").resolve()))
    bpy.ops.object.select_all(action="DESELECT")
    for obj in scene.objects:
        obj.hide_render = not (
            obj.name.startswith("shared/bridge/")
            and obj.name.split("/")[-1]
            in {"deck", "shadow", "beam", "column", "fascia", "bank"}
        )
        if not obj.hide_render:
            # Uniform diffuse materials. Exclude the original vertex shading.
            mat = obj.active_material
            level = 0.2 if obj.name.endswith("/bank") else 0.43
            color = (level, level, level, 1)
            mat.use_nodes = False
            mat.diffuse_color = color
            print(obj.name, color)
    bpy.ops.mesh.primitive_plane_add(size=300)
    ground = bpy.context.object
    ground.data.materials.append(bpy.data.materials.new("Neutral concrete"))
    ground.active_material.diffuse_color = (0.21, 0.21, 0.21, 1)
    ground.select_set(False)
    columns = bpy.data.objects["shared/bridge/column"]
    columns.select_set(True)
    bpy.context.view_layer.objects.active = columns
    unwrap(columns.data, args.trial)
    mat = bpy.data.materials.new("Receiver")
    mat.use_nodes = True
    mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (
        0.64,
        0.64,
        0.64,
        1,
    )
    node = mat.node_tree.nodes.new("ShaderNodeTexImage")
    mat.node_tree.nodes.active = node
    columns.active_material = mat
    daylight(scene, record)
    scene.cycles.samples = args.samples
    scene.cycles.diffuse_bounces = 3
    scene.cycles.max_bounces = 4
    scene.cycles.use_denoising = False
    indirect = bake(scene, node, "INDIRECT")
    bpy.data.lights["Daylight"].energy = 0
    sky = bake(scene, node, "DIRECT")
    print("indirect", indirect.mean(), indirect.max(), "sky", sky.mean(), sky.max())
    # Irradiance / pi, square-root encoded. Store Blender's bottom row last.
    # Filter each face separately before extending its outside texels.
    # Filtering across patches would leak the bright entrance into deeper bays.
    data = np.zeros((H, W, 3), dtype=np.uint8)
    for patch in range(len(CENTERS) * 4):
        row, col = divmod(patch, 20)
        x, y = col * 8, row * 20
        pixels = (indirect + sky)[y + 2 : y + 18, x + 2 : x + 6]
        pad = np.pad(pixels, ((1, 1), (1, 1), (0, 0)), mode="edge")
        smooth = (
            4 * pixels + pad[1:-1, :-2] + pad[1:-1, 2:] + pad[:-2, 1:-1] + pad[2:, 1:-1]
        ) / 8
        block = np.pad(smooth, ((2, 2), (2, 2), (0, 0)), mode="edge")
        data[y : y + 20, x : x + 8] = np.rint(255 * np.sqrt(np.clip(block, 0, 1)))
    image = Image.fromarray(data[::-1])
    image.save(OUT / ("pilot.png" if args.trial else "columns.png"))
    if args.accept:
        accept(image, args.samples)


if __name__ == "__main__":
    main()
