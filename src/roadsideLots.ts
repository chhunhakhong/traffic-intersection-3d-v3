import { storefronts } from "./storefronts";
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
    [-494, 43, 3, 0.2, 8],
    [-452, 45, 3, -0.5, 7],
    [-616, -96, -3, 0.2, 7],
    [-553, -96, -3, -0.2, 14],
    [-640, 37, -3, 0.2, 13],
    [-719, -118, -3, 0, 10],
    // Northbound lots. Break the low beds at the storefronts.
    [236, 112, 2.8, -0.2, 9],
    [278, 98, 3, 0.6, 6],
    [355, 101, 3, 0.2, 8],
    [436, 132, 3, 0, 11],
    [354, -110, 1.4, -2.2, 7],
    [404, -181, 1.5, -2.4, 10],
    [467, -120, 2.8, 0.4, 8],
    [388, -57, 3, 0.35, 8],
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
    128,
  );
  const posts: number[][] = [];
  const edges: number[][] = [];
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
    if (z < 0) edges.push([x, y, w, d, h]);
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
    // Break the perimeter at the existing gaps between wheel stops.
    // Embed the returns below the aerial. All dimensions are in feet.
    for (const [a, b] of [
      [left, -549],
      [-503, right],
    ]) {
      box((a + b) / 2, front, -0.26, b - a, 1, 0.87, 0xb8b29f);
      box(
        (a + b) / 2,
        front + sign * 0.92,
        -0.06,
        b - a,
        0.85,
        0.045,
        0x908b7f,
      );
    }
    for (const x of [left, right])
      box(x, front + sign * 13, -0.26, 1, 25, 0.87, 0xb8b29f);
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
  boxes.name = "illustrative/west/lot-edges";
  boxes.count = count;
  group.add(boxes);
  return { paving, posts, edges };
}

function grasses(street: T.Group) {
  const random = randomSequence(8234);
  const west = corridors.find((r) => r.id === "west")!;
  const verts: number[] = [],
    colors: number[] = [];
  // Short, narrow blades with independent lean. Light the stand as a
  // surface rather than turning every back-facing blade into a black edge.
  const normals: number[] = [];
  for (let i = 0; i < 8; i++) {
    const x = random() - 0.5,
      z = random() - 0.5;
    const lean = random() - 0.5;
    verts.push(
      x - 0.014,
      0,
      z,
      x + 0.014,
      0,
      z + 0.01,
      x + lean * 0.38,
      0.4 + random() * 0.6,
      z + random() * 0.21,
    );
    colors.push(0.32, 0.34, 0.24, 0.48, 0.5, 0.34, 1, 0.96, 0.76);
    for (let j = 0; j < 3; j++) normals.push(lean, 1, 0.18);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("normal", new T.Float32BufferAttribute(normals, 3));
  const blades = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  blades.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "#include <normal_fragment_begin>\n normal *= faceDirection;",
    );
  };
  const batch = new T.InstancedMesh(geometry, blades, 8000);
  batch.name = "illustrative/lots/grass";
  const obj = new T.Object3D();
  let count = 0;
  const tint = new T.Color();
  function plant(x: number, y: number, base: number) {
    const growth =
      0.5 +
      0.25 * Math.sin(x * 0.27 + y * 0.19) +
      0.25 * Math.cos(x * 0.12 - y * 0.43);
    obj.position.set(x * ft, base, -y * ft);
    obj.rotation.y = random() * Math.PI * 2;
    obj.scale.set(
      0.34,
      (0.11 + growth * 0.24) * (0.4 + random() * 0.6) * ft,
      0.34,
    );
    obj.updateMatrix();
    batch.setMatrixAt(count, obj.matrix);
    batch.setColorAt(
      count++,
      tint.setHSL(0.16 + growth * 0.066, 0.32, 0.115 + random() * 0.1),
    );
  }
  // Disperse individual instances over shared turf. Keep the south run
  // inside the diagonal grass boundary and away from the café entrance.
  for (let i = 0; i < 2000; i++) {
    plant(-391 + random() * 55, 41 + random() * 42, 0.154);
    const x = -391 + random() * 158;
    const span = Math.min(34, -0.68 * x - 130);
    plant(x, -94 - random() * span, 0.154);
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 400; i++) {
      const { x, y, radius } = west.section(15 + random() * 325);
      plant(x, y + side * (radius + 4 + random() * 7), 0.085);
    }
  for (let i = 0; i < 1600; i++) {
    plant(229 + random() * 66, 95 + random() * 28, 0.154);
    const x = 344 + random() * 113;
    plant(x, -76 - random() * Math.min(90, 39 + (x - 344) * 1.5), 0.154);
  }
  batch.count = count;
  street.add(batch);
}

// Cache a directional projection for the ground on both approaches outside the main
// shadow cameras. Never add equipment, paint or either pavement to this map.
export function roadsideLots(site: Site, trees: Tree[]) {
  const canvas = document.createElement("canvas");
  canvas.width = 4096;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d")!;
  const mask = new T.CanvasTexture(canvas);
  mask.anisotropy = 4;
  grasses(site.street);
  const { paving, posts, edges } = forecourts(site);
  const shops = storefronts(site);
  const surface = (name: string) =>
    (
      site.backdrop.getObjectByName(
        "illustrative/approaches/" + name,
      ) as T.Mesh<T.BufferGeometry, T.Material>
    ).material;
  const verge = surface("verges");
  const extension = surface("pavement");
  const blend = surface("aerial");
  for (const mat of [
    paving,
    site.materials.grass,
    site.aerial.material,
    blend,
    extension,
    verge,
  ]) {
    const previous = mat.onBeforeCompile;
    const key = mat.customProgramCacheKey();
    const grass = mat === site.materials.grass || mat === verge;
    const road = mat === extension;
    mat.customProgramCacheKey = () =>
      key + "/lots/" + grass + "/" + road + "/" + (mat === blend);
    mat.onBeforeCompile = (shader, gl) => {
      previous.call(mat, shader, gl);
      shader.uniforms.lotShade = { value: mask };
      shader.vertexShader =
        "varying vec2 lotUV;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          `
        #include <begin_vertex>
        vec3 lotPosition=(modelMatrix*vec4(position,1.)).xyz/.3048;
        lotUV=vec2(.5+lotPosition.x/2048.,.5-lotPosition.z/512.);
      `,
        );
      shader.fragmentShader =
        "varying vec2 lotUV; uniform sampler2D lotShade;\n" +
        shader.fragmentShader.replace(
          "#include <map_fragment>",
          `
        #include <map_fragment>
        #ifdef USE_FOG
          vec2 border=min(lotUV,1.-lotUV);
          float weight=smoothstep(.0,.055,min(border.x,border.y));
          float shade=texture2D(lotShade,lotUV).r*weight;
          diffuseColor.rgb*=1.-shade*vec3(.68,.62,.54);
          ${
            mat === blend
              ? `
          // Hold turf detail almost to the west limit at street height.
          float westEdge=smoothstep(-400.,-393.,(lotUV.x-.5)*2048.);
          float northLot=smoothstep(24.,40.,(lotUV.y-.5)*512.);
          diffuseColor.a*=mix(1.,.17+.83*(1.-westEdge),northLot);
          `
              : ""
          }
          ${
            road
              ? `
          // Subtle longitudinal wear on the unmarked west extension only.
          vec2 feet=(lotUV-.5)*vec2(2048.,512.);
          float crown=abs(feet.y+25.-.056*(feet.x+400.));
          float west=smoothstep(400.,460.,-feet.x)*(1.-smoothstep(42.,47.,crown));
          float wheel=abs(abs(mod(crown,11.7)-5.85)-2.65);
          float wear=1.-smoothstep(.25,2.35,wheel);
          float grain=texture2D(map,vMapUv*vec2(.23,1.36)).r;
          diffuseColor.rgb*=1.-west*(.11*wear+.13*(.65-grain)+.09*smoothstep(35.,44.,crown));
          `
              : ""
          }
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
    shops.update(preset, sun);
    ctx.setTransform(2, 0, 0, -2, 2048, 512);
    ctx.fillStyle = "black";
    ctx.fillRect(-1024, -256, 2048, 512);
    mask.needsUpdate = true;
    if (preset === "night") return;
    const dx = -sun.x / sun.y,
      dy = sun.z / sun.y;
    ctx.fillStyle = "white";
    for (const { ringFt: ring, heightFt: h } of blocks.buildings) {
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
    for (const { centre, along, width, depth } of site.canopies) {
      ctx.save();
      ctx.translate(centre.x + dx * centre.y, -centre.z + dy * centre.y);
      ctx.rotate(-Math.atan2(along.y, along.x));
      ctx.fillRect(-width / 2, -depth / 2, width, depth);
      ctx.restore();
    }
    // Contact and short directional shadows on the paving.
    for (const [x, y, w, d, h] of edges) {
      ctx.fillRect(x - w / 2 - 0.25, y - d / 2 - 0.25, w + 0.5, d + 0.5);
      ctx.fillRect(x + dx * h - w / 2, y + dy * h - d / 2, w, d);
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
      if (Math.abs(x) > 1080 || Math.abs(y) > 360) continue;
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
  return { update, mask, reflection: shops.reflection };
}
