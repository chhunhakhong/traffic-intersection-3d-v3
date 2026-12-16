import * as T from "three";
import { randomSequence } from "./finishes";
import { corridors } from "./corridors";
import survey from "../data/trees.json";
import blocks from "../data/buildings.json";
import type { loadSite } from "./site";
import type { Lighting } from "./lighting";

type Tree = (typeof survey.trees)[number];
type Site = Awaited<ReturnType<typeof loadSite>>;
const ft = 0.3048;

// Short, discontinuous planting beds on the shared grass, and beyond the
// western drawing limit. All coordinates and dimensions below are plan feet.
export function shrubs() {
  const random = randomSequence(914);
  const plants: Tree[] = [];
  for (const [x, y, dx, dy, count] of [
    [-382, 71, 3, 0, 9],
    [-387, 116, 2, -2, 6],
    [-346, 56, 2, 1, 6],
    [-288, -119, 3, 0.35, 12],
    [-225, -156, 2.7, 1.45, 4],
    [-363, -108, 3, 0, 8],
    [-501, 46, -3, 0, 9],
    [-547, -103, -3, -0.2, 14],
    [-640, 37, -3, 0.2, 13],
    [-719, -118, -3, 0, 10],
  ]) {
    for (let i = 0; i < count; i++) {
      const h = 2 + random() * 2.7;
      plants.push({
        x: x + i * dx,
        y: y + i * dy + random() * 2,
        h,
        r: h * 0.88,
      });
    }
  }
  return plants;
}

function forecourts(site: Site) {
  const group = new T.Group();
  group.name = "illustrative/west/lots";
  group.scale.setScalar(ft);
  site.street.add(group);
  const paving = new T.MeshLambertMaterial({
    map: site.materials.grass.map,
    color: 0x716e69,
  });
  const boxes = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshLambertMaterial(),
    80,
  );
  const posts: number[][] = [];
  const matrix = new T.Matrix4();
  let count = 0;
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    color: number,
  ) {
    boxes.setMatrixAt(
      count,
      matrix.makeScale(w, h, d).setPosition(x, z + h / 2, -y),
    );
    boxes.setColorAt(count++, new T.Color(color));
  }
  // The aerial sits 7 cm below the level datum. Keep the lot surface
  // between it and the shell bases, and leave gaps beside the verge.
  for (const [left, right, front, back] of [
    [-666, -403, 51, 129],
    [-745, -417, -101, -169],
  ]) {
    const sign = Math.sign(front);
    const geo = new T.PlaneGeometry(
      right - left,
      Math.abs(back - front),
    ).rotateX(-Math.PI / 2);
    const uv = geo.getAttribute("uv");
    for (let i = 0; i < uv.count; i++)
      uv.setXY(
        i,
        uv.getX(i) * (right - left) * ft,
        uv.getY(i) * (back - front) * ft,
      );
    const pad = new T.Mesh(geo, paving);
    pad.position.set((left + right) / 2, -0.04, -(back + front) / 2);
    group.add(pad);
    for (let x = left + 8; x < right - 5; x += 10) {
      if (x > -549 && x < -503) continue;
      box(x, front + sign * 4, -0.06, 6, 0.74, 0.56, 0xaaa494);
    }
    for (const x of [left + 11, right - 15]) {
      const y = front + sign * 6;
      posts.push([x, y]);
      box(x, y, -0.06, 1.5, 1.5, 2.4, 0x93908b);
      box(x, y, 2.3, 0.39, 0.39, 18, 0x484746);
      box(x, y + sign, 20.1, 1.35, 3, 0.59, 0x413e38);
      box(x, y + sign * 1.45, 20, 1.1, 1.65, 0.12, 0xdad9ce);
    }
  }
  boxes.count = count;
  group.add(boxes);
  return { paving, posts };
}

function grasses(street: T.Group) {
  const random = randomSequence(8234);
  const west = corridors.find((r) => r.id === "west")!;
  const verts: number[] = [],
    colors: number[] = [];
  for (let i = 0; i < 15; i++) {
    const x = random() - 0.5,
      y = random() - 0.5;
    const h = 0.4 + random() * 0.6;
    verts.push(x - 0.048, 0, y, x + 0.048, 0, y + 0.08, x * 1.7, h, y * 1.7);
    colors.push(0.22, 0.21, 0.14, 0.28, 0.3, 0.2, 1, 1, 0.94);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const batch = new T.InstancedMesh(
    geometry,
    new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }),
    3200,
  );
  batch.name = "illustrative/west/grass";
  const obj = new T.Object3D();
  let count = 0;
  function patch(x: number, y: number, base: number) {
    for (let j = 0; j < 20; j++) {
      const size = 0.13 + random() * 0.51;
      obj.position.set((x + random() * 6) * ft, base, (random() * 3 - y) * ft);
      obj.rotation.y = random() * 6.28;
      obj.scale.set(0.25, size * ft, 0.25);
      obj.updateMatrix();
      batch.setMatrixAt(count, obj.matrix);
      batch.setColorAt(
        count++,
        new T.Color().setHSL(
          0.15 + random() * 0.085,
          0.36,
          0.08 + random() * 0.1,
        ),
      );
    }
  }
  for (let i = 0; i < 48; i++) {
    patch(-388 + random() * 53, 44 + random() * 32, 0.153);
    patch(-388 + random() * 162, -96 - random() * 23, 0.153);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 32; i++) {
      const { x, y, radius } = west.section(18 + random() * 280);
      patch(x, y + side * (radius + 5 + random() * 6), 0.1);
    }
  street.add(batch);
}

// Cache a directional projection for the western ground outside the main
// shadow cameras. Never add equipment, paint or either pavement to this map.
export function westLots(site: Site, trees: Tree[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  const mask = new T.CanvasTexture(canvas);
  mask.anisotropy = 4;
  grasses(site.street);
  const { paving, posts } = forecourts(site);
  const surface = (name: string) =>
    (
      site.backdrop.getObjectByName(
        "illustrative/approaches/" + name,
      ) as T.Mesh<T.BufferGeometry, T.Material>
    ).material;
  const verge = surface("verges");
  for (const mat of [
    paving,
    site.materials.grass,
    site.aerial.material,
    surface("aerial"),
    verge,
  ]) {
    const previous = mat.onBeforeCompile;
    const key = mat.customProgramCacheKey();
    const grass = mat === site.materials.grass || mat === verge;
    mat.customProgramCacheKey = () => key + "/west/" + grass;
    mat.onBeforeCompile = (shader, gl) => {
      previous.call(mat, shader, gl);
      shader.uniforms.westShade = { value: mask };
      shader.vertexShader =
        "varying vec2 westUV;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        vec3 pWest=(modelMatrix*vec4(position,1.)).xyz/.3048;
        westUV=vec2(1.+pWest.x/1024.,.5-pWest.z/512.);
      `,
        );
      shader.fragmentShader =
        "varying vec2 westUV; uniform sampler2D westShade;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
        #include <map_fragment>
        #ifdef USE_FOG
          vec2 border=min(westUV,1.-westUV);
          float weight=smoothstep(.0,.055,min(border.x,border.y));
          float shade=texture2D(westShade,westUV).r*weight;
          diffuseColor.rgb*=1.-shade*vec3(.68,.62,.54);
          ${
            grass
              ? `
          float dry=smoothstep(.32,.75,texture2D(map,vMapUv*1.71).r);
          diffuseColor.a=clamp(diffuseColor.a+weight*(dry-.5)*1.35*diffuseColor.a*(1.-diffuseColor.a),0.,1.);
          diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.58,.66,.53),vec3(1.09,.90,.71),dry),weight);
          `
              : ""
          }
        #endif
      `,
        );
    };
    mat.needsUpdate = true;
  }
  function update(preset: Lighting, sun: T.Vector3) {
    ctx.setTransform(2, 0, 0, -2, 2048, 512);
    ctx.fillStyle = "black";
    ctx.fillRect(-1024, -256, 1024, 512);
    mask.needsUpdate = true;
    if (preset === "night") return;
    const dx = -sun.x / sun.y,
      dy = sun.z / sun.y;
    ctx.fillStyle = "white";
    for (const { ringFt: ring, heightFt: h } of blocks.buildings) {
      if (ring[0][0] > 0) continue;
      for (const [i, [x, y]] of ring.entries()) {
        const [a, b] = ring[(i + 1) % ring.length];
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(a, b);
        ctx.lineTo(a + dx * h, b + dy * h);
        ctx.lineTo(x + dx * h, y + dy * h);
        ctx.fill();
      }
    }
    ctx.strokeStyle = "white";
    ctx.lineWidth = 0.55;
    for (const [x, y] of posts) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx * 20, y + dy * 20);
      ctx.stroke();
      ctx.fillRect(x + dx * 20 - 0.7, y + dy * 20 - 1.5, 1.4, 3);
    }
    const random = randomSequence(691);
    ctx.strokeStyle = "#bbb";
    for (const { x, y, r, h } of trees) {
      if (x > 0 || x < -1080) continue;
      ctx.lineWidth = r * 0.085;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx * h * 0.56, y + dy * h * 0.56);
      ctx.stroke();
      for (let i = 0; i < 44; i++) {
        const a = i * 2.4,
          d = random() * 0.72 * r,
          z = h * (0.4 + random() * 0.46);
        ctx.beginPath();
        ctx.arc(
          x + dx * z + d * Math.cos(a),
          y + dy * z + d * Math.sin(a),
          r * (0.12 + random() * 0.24),
          0,
          2 * Math.PI,
        );
        ctx.fill();
      }
    }
  }
  return { update, mask };
}
