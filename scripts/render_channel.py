"""Local daylight reference. Run with Python 3.11, bpy 4.5.3 and Pillow."""

import argparse
import hashlib
import json
from math import radians
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Matrix, Vector

OUT = Path("visual-review/phase6")


def xyz(p):
    """Three.js metres, Y up to imported glTF metres, Z up."""
    x, y, z = p
    return Vector((x, -z, y))


def camera(scene, record, mode):
    view = record["camera"]
    crop = record["crop"]
    width, height = crop["width"], crop["height"]
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    data = bpy.data.cameras.new(view["name"])
    data.sensor_fit = "HORIZONTAL"
    data.lens = data.sensor_width * view["projection"][0] / 2
    data.clip_start, data.clip_end = view["near"], view["far"]
    obj = bpy.data.objects.new(view["name"], data)
    scene.collection.objects.link(obj)
    scene.camera = obj
    up, forward = xyz(view["up"]), xyz(view["forward"])
    obj.matrix_world = Matrix((forward.cross(up), up, -forward)).transposed().to_4x4()
    obj.location = xyz(view["positionM"])
    bpy.context.view_layer.update()
    checks = {}
    for anchor in record["landmarks"]:
        name = anchor["name"]
        if mode == "existing" and name.startswith("proposed/"):
            continue
        mesh = bpy.data.objects[name]
        target = xyz(anchor["positionM"])
        p = min(
            (mesh.matrix_world @ v.co for v in mesh.data.vertices),
            key=lambda v: (v - target).length_squared,
        )
        u, v, depth = world_to_camera_view(scene, obj, p)
        delta = Vector((u * width, (1 - v) * height)) - Vector(anchor["pixel"])
        if depth <= 0 or (p - target).length > 0.001 or delta.length > 0.1:
            raise ValueError(f"Camera mismatch on {name}: {p - target} m, {delta} px")
        checks[name] = {"errorM": (p - target).length, "errorPx": delta.length}
    return checks


def daylight(scene, record):
    sun = record["sun"]
    data = bpy.data.lights.new("Daylight", "SUN")
    data.energy, data.color = sun["strength"], sun["color"]
    data.angle = radians(0.53)
    obj = bpy.data.objects.new("Daylight", data)
    scene.collection.objects.link(obj)
    obj.rotation_euler = xyz(sun["direction"]).to_track_quat("Z", "Y").to_euler()

    world = scene.world = bpy.data.worlds.new("Channel sky")
    world.use_nodes = True
    nodes, links = world.node_tree.nodes, world.node_tree.links
    env = nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(str((OUT / "sky.png").resolve()))
    env.image.colorspace_settings.name = "Non-Color"
    square = nodes.new("ShaderNodeVectorMath")
    square.operation = "MULTIPLY"
    for i in (0, 1):
        links.new(env.outputs[0], square.inputs[i])
    bg = nodes["Background"]
    links.new(square.outputs[0], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 16


def load(record, mode):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    for path in (Path("dist") / (mode + ".glb"), OUT / "context.glb"):
        bpy.ops.import_scene.gltf(filepath=str(path.resolve()))
    for obj in scene.objects:
        # The raster offset prevents z-fighting. It is not a raised edge.
        if "/paint/" in obj.name and not obj.name.endswith("/markers"):
            obj.visible_shadow = False
        if obj.type == "MESH" and (
            obj.name.startswith("shared/bridge/") or obj.name.endswith("/curb")
        ):
            for attr in obj.data.color_attributes:
                for v in attr.data:
                    v.color = (1, 1, 1, 1)
    daylight(scene, record)
    return scene


def render_tiles(scene):
    """Limit peak denoising memory. Keep the full camera and crop overlapping borders."""
    render = scene.render
    width, height = render.resolution_x, render.resolution_y
    frame = np.empty((height, width, 4), dtype=np.float32)
    render.use_border = render.use_crop_to_border = True
    render.image_settings.file_format = "OPEN_EXR"
    render.image_settings.color_depth = "32"
    render.image_settings.color_mode = "RGBA"
    with TemporaryDirectory() as temp:
        render.filepath = str(Path(temp) / "tile.exr")
        for x in (0, width // 2):
            for y in (0, height // 2):
                # Give the denoiser neighbours across the two centre lines.
                x1, y1 = x + width // 2, y + height // 2
                l, b = max(0, x - 64), max(0, y - 64)
                r, t = min(width, x1 + 64), min(height, y1 + 64)
                render.border_min_x, render.border_min_y = (
                    (l + 0.1) / width,
                    (b + 0.1) / height,
                )
                render.border_max_x, render.border_max_y = (
                    min(1, (r + 0.1) / width),
                    min(1, (t + 0.1) / height),
                )
                bpy.ops.render.render(write_still=True)
                tile = bpy.data.images.load(render.filepath)
                pixels = np.empty((t - b, r - l, 4), dtype=np.float32)
                tile.pixels.foreach_get(pixels.ravel())
                frame[y:y1, x:x1] = pixels[y - b : y1 - b, x - l : x1 - l]
                bpy.data.images.remove(tile)
    render.use_border = render.use_crop_to_border = False
    # Composite in scene-linear space. Apply the display transform and credits once.
    scene.use_nodes = True
    tree = scene.node_tree
    tree.nodes.clear()
    source = tree.nodes.new("CompositorNodeImage")
    source.image = bpy.data.images.new("Channel", width, height, float_buffer=True)
    source.image.pixels.foreach_set(frame.ravel())
    source.image.update()
    end = tree.nodes.new("CompositorNodeComposite")
    tree.links.new(source.outputs["Image"], end.inputs["Image"])


def stamp(render, mode):
    render.use_stamp = True
    for key in render.bl_rna.properties.keys():  # noqa: SIM118 - Blender RNA collection
        if key.startswith("use_stamp_"):
            setattr(render, key, False)
    render.use_stamp_note = True
    render.stamp_font_size = 28
    render.stamp_background = (0.005, 0.012, 0.023, 0.9)
    render.stamp_note_text = (
        f"  SH 249 × Spring Cypress Rd  /  {mode.title()}  /  Channel   ·   Independent illustration"
        "   ·   TxDOT 0720-03-153   ·   USGS 3DEP   ·   USDA NAIP"
        "   ·   © OpenStreetMap contributors   ·   openstreetmap.org/copyright  "
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "mode", choices=["existing", "proposed"], default="proposed", nargs="?"
    )
    parser.add_argument("--samples", type=int, default=12)
    parser.add_argument("--uhd", action="store_true")
    args = parser.parse_args()
    record = json.loads((OUT / "channel.json").read_text())
    # Frozen capture. Only these binary inputs are reopened by Cycles.
    for path in [
        "dist/" + args.mode + ".glb",
        str(OUT / "context.glb"),
        str(OUT / "sky.png"),
    ]:
        sha = record["sha256"][path]
        if hashlib.sha256(Path(path).read_bytes()).hexdigest() != sha:
            raise ValueError(f"{path} changed. Repeat export and Channel capture.")
    scene = load(record, args.mode)
    checks = camera(scene, record, args.mode)
    name = args.mode
    if args.uhd:
        name += "-4k"
        scene.render.resolution_x, scene.render.resolution_y = 3840, 2160
        scene.camera.data.sensor_fit = "VERTICAL"
        scene.camera.data.lens = (
            scene.camera.data.sensor_height * record["camera"]["projection"][5] / 2
        )
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.cycles.denoising_prefilter = "FAST"
    scene.cycles.denoising_input_passes = "RGB_ALBEDO"
    scene.cycles.max_bounces = 5
    scene.cycles.diffuse_bounces = 3
    scene.cycles.transparent_max_bounces = 16
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    if args.uhd:
        render_tiles(scene)
        stamp(scene.render, args.mode)
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_depth = "8"
    scene.render.filepath = str((OUT / (name + ".png")).resolve())
    result = dict(
        record,
        condition=args.mode,
        checks=checks,
        blender=bpy.app.version_string,
        samples=args.samples,
        width=scene.render.resolution_x,
        height=scene.render.resolution_y,
        display=scene.view_settings.look,
        sunDiameterDeg=0.53,
        surfaces="GLB PBR with bridge and curb vertex shade removed",
    )
    result.update(
        sensorFit=scene.camera.data.sensor_fit,
        lensMm=scene.camera.data.lens,
        denoising="Cycles RGB and albedo, fast prefilter",
        credits="Independent illustration. TxDOT 0720-03-153, USGS 3DEP, USDA NAIP, © OpenStreetMap contributors. See credits.txt.",
    )
    bpy.ops.render.render(write_still=True)
    (OUT / (name + ".json")).write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
