import { dampPavement } from "./damp";
import { presentation } from "./presentation";
import { streetDetails, footings } from "./streetDetails";
import { streetShadows } from "./streetShadows";
import { daylight, nx, ny, nz } from "./daylight";
import { roadsideLots } from "./roadsideLots";
import { foliage } from "./foliage";
import type { Condition, loadSite } from "./site";
import * as T from "three";
import routes from "../data/demo.json";
import type { lighting, Lighting } from "./lighting";
import { roadFt, type Finishes } from "./finishes";
import presentationSky from "./presentation-sky.glsl?raw";
import skyShader from "./crossing-sky.glsl?raw";
import concreteShader from "./crossing-concrete.glsl?raw";

// Vite fingerprints local files, but a checkout without the optional pack
// must build too. The standalone export and probe study skip this module.
declare const __BRIDGE_DAYLIGHT__: boolean;
const urls = import.meta.glob<string>(
  "../data/{crossing,foliage,daylight,presentation}/*.{webp,png}",
  {
    query: "?url",
    import: "default",
    eager: true,
  },
);

async function image(name: string, width: number, height = width) {
  const url = urls["../data/" + name];
  if (!url) return;
  const source = new Image();
  source.src = url;
  try {
    await source.decode();
    if (source.naturalWidth === width && source.naturalHeight === height)
      return source;
  } catch {
    // A partial deployment should still have the generated finishes.
  }
}

// Match the instanced warning domes in surfaces.ts. Shade their contact
// on the plate only, fading before an individual stud becomes subpixel.
function warnings(
  mat: T.MeshStandardMaterial,
  color: T.Texture,
  active: T.IUniform<number>,
) {
  const previous = mat.onBeforeCompile;
  const cache = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => cache + "/plate";
  mat.onBeforeCompile = (shader, gl) => {
    previous.call(mat, shader, gl);
    shader.uniforms.aggregateColor = { value: color };
    shader.uniforms.streetFinish = active;
    shader.vertexShader =
      `
      uniform float streetFinish;
      varying vec4 plate;
      varying float weight;
    ` +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      // Only plates scale along X and Z. Both meshes have unit Y scale.
      vec2 size = vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz));
      plate = vec4(position.xz * size,size);
      weight = streetFinish * step(.01,abs(size.x-size.y));
    `,
      );
    shader.fragmentShader =
      `
      uniform sampler2D aggregateColor;
      varying vec4 plate;
      varying float weight;
    ` +
      shader.fragmentShader.replace(
        "#include <roughnessmap_fragment>",
        `
      #include <roughnessmap_fragment>
      float pitch = .3048 / 6.;
      vec2 count = floor(plate.zw / pitch);
      vec2 cell = plate.xy / pitch + .5 * (count - 1.);
      vec2 nearest = clamp(floor(cell + .5),vec2(0.),count - 1.);
      float radius = length(cell - nearest) * pitch;
      vec2 edgeM = plate.zw * .5 - abs(plate.xy);
      float rim = 1. - smoothstep(.0,.014,min(edgeM.x,edgeM.y));
      float contact = 1. - smoothstep(.009,.019,radius);
      float strength = weight * (1. - smoothstep(5.,12.,length(vViewPosition)));
      float grain = texture2D(aggregateColor,plate.xy*.5).g;
      diffuseColor.rgb *= 1. + strength * (clamp(grain-.23,-.2,.12) - .46*contact - .24*rim);
      roughnessFactor = mix(roughnessFactor,.55 + .4*grain,strength);
    `,
      );
  };
  mat.needsUpdate = true;
}

// Extend the existing deck and shared gutter treatments. All conditions use
// the same uniforms. Neither geometry nor the GLB materials need extra UVs.
function concrete(
  m: Finishes,
  color: T.Texture,
  relief: T.Texture,
  active: T.IUniform<number>,
) {
  warnings(m.pad, color, active);
  // Signed perpendicular distance in metres to each illustrative through
  // path. The same wear lies beneath both layouts, even with traffic off.
  const tracks = routes.roads.map(({ pathFt: [[x, y], [a, b]] }) => {
    const n = new T.Vector2(y - b, a - x).normalize();
    return new T.Vector3(n.x, n.y, -0.3048 * (x * n.x + y * n.y));
  });
  const { west, south, width, height } = roadFt;
  const bounds = new T.Vector4(west, south, width, height).multiplyScalar(
    0.3048,
  );
  for (const [key, kind] of [
    ["road", "ROAD"],
    ["walk", "WALK"],
    ["ramp", "WALK"],
    ["curb", "CURB"],
    ["white", "PAINT"],
    ["contrast", "PAINT"],
  ] as const) {
    const mat = m[key];
    const previous = mat.onBeforeCompile;
    const cache = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => cache + "/aggregate/" + kind;
    mat.onBeforeCompile = (shader, renderer) => {
      previous.call(mat, shader, renderer);
      shader.uniforms.aggregateColor = { value: color };
      shader.uniforms.tracks = { value: tracks };
      shader.uniforms.siteBoundsM = { value: bounds };
      shader.uniforms.streetFinish = active;
      shader.uniforms.aggregateRelief = { value: relief };
      shader.fragmentShader =
        `#define CROSSING_${kind}
         uniform sampler2D aggregateColor, aggregateRelief;
         uniform vec3 tracks[${tracks.length}];
         uniform vec4 siteBoundsM;
         uniform float streetFinish;
        ` +
        shader.fragmentShader.replace(
          "#include <normal_fragment_maps>",
          concreteShader,
        );
    };
    mat.needsUpdate = true;
  }
}

export function crossing(
  renderer: T.WebGLRenderer,
  lights: ReturnType<typeof lighting>,
  site: Awaited<ReturnType<typeof loadSite>>,
  draw: () => void,
) {
  const sky = lights.sky.material;
  const active = { value: 0 };
  const film = dampPavement(renderer, site.materials);
  const air = presentation(site);
  const finishBases = footings(site);
  const original = sky.fragmentShader;
  let preset: Lighting = "day";
  let started = false,
    disposed = false,
    hasConcrete = false;
  let field: ReturnType<typeof daylight> | undefined;
  let actors: T.Group | undefined;
  let lots: ReturnType<typeof roadsideLots> | undefined;
  let trim: ReturnType<typeof streetDetails> | undefined;
  let shadows: ReturnType<typeof streetShadows> | undefined;
  const maps: T.Texture[] = [];
  function texture(source: HTMLImageElement) {
    const t = new T.Texture(source);
    t.wrapS = T.RepeatWrapping;
    t.needsUpdate = true;
    maps.push(t);
    return t;
  }
  let daytime: T.Texture | undefined, sunrise: T.Texture | undefined;
  let requested = false;
  function domeTexture(source: HTMLImageElement) {
    const map = texture(source);
    map.minFilter = T.LinearFilter;
    map.generateMipmaps = false;
    return map;
  }
  function set(next: Lighting) {
    preset = next;
    const dome = next === "low" ? sunrise : daytime;
    const fragment = !dome
      ? original
      : next === "day"
        ? skyShader
        : presentationSky;
    if (dome) sky.uniforms.radiance = { value: dome };
    else delete sky.uniforms.radiance;
    if (sky.fragmentShader !== fragment || dome) {
      sky.fragmentShader = fragment;
      sky.needsUpdate = true;
    }
    lights.set(next);
    lots?.update(next, sky.uniforms.sunDir.value);
  }
  function requestSunrise() {
    if (requested || preset !== "low") return;
    requested = true;
    void image("presentation/rocky-ridge.webp", 4096, 1024).then((source) => {
      if (!source || disposed) return;
      sunrise = domeTexture(source);
      if (preset === "low") {
        set(preset);
        draw();
      }
    });
  }
  async function load() {
    if (started || disposed) return;
    started = true;
    const [dome, color, relief, branches, indirect] = await Promise.all([
      image("crossing/kloofendal.webp", 4096, 1024),
      image("crossing/aggregate.webp", 1024),
      image("crossing/relief.png", 1024),
      image("foliage/branches.webp", 1024, 512),
      __BRIDGE_DAYLIGHT__
        ? image("daylight/indirect.png", nx, ny * nz * 6)
        : undefined,
    ]);
    if (disposed) return;
    if (color && relief) {
      const a = texture(color),
        b = texture(relief);
      a.colorSpace = T.SRGBColorSpace;
      a.wrapT = b.wrapT = T.RepeatWrapping;
      a.anisotropy = b.anisotropy = 4;
      concrete(site.materials, a, b, active);
      finishBases(a);
      hasConcrete = true;
    }
    if (branches) {
      const atlas = texture(branches);
      atlas.colorSpace = T.SRGBColorSpace;
      lots = roadsideLots(site, foliage(atlas, site.trees, site.street));
      maps.push(lots.mask, lots.reflection);
      if (!dome || preset === "low")
        lots.update(preset, sky.uniforms.sunDir.value);
    }
    if (dome && indirect) {
      field = daylight(site, indirect);
      maps.push(field.atlas, field.centres);
      if (actors) field.traffic(actors);
    }
    if (dome) {
      daytime = domeTexture(dome);
      if (preset !== "low") set(preset);
    }
    trim = streetDetails(site);
    shadows = streetShadows(renderer, site, sky.uniforms.sunDir.value);
    draw();
  }
  return {
    film,
    layout(condition: Condition) {
      shadows?.layout(condition);
    },
    focus(street: boolean, eye: T.Vector3, changes: boolean) {
      active.value = Number(street && !changes);
      air.focus(eye, preset, street && !changes);
      trim?.(street && !changes);
      const day = street && preset === "day" && site.mainlanes.visible;
      shadows?.prepare(eye, street && !changes, preset, actors);
      field?.use(day);
    },
    traffic(group: T.Group) {
      actors = group;
      air.traffic(group);
      field?.traffic(group);
    },
    load() {
      if (!started) void load();
      requestSunrise();
    },
    set(next: Lighting) {
      if (preset !== next) set(next);
    },
    credits() {
      return [
        ...(sky.uniforms.radiance
          ? [
              (preset === "low" ? "Rocky Ridge" : "Sky") +
                " · Greg Zaal and Jarod Guest",
            ]
          : []),
        ...(lots && site.backdrop.visible
          ? ["Trees · Rico Cilliers and Rob Tuytel"]
          : []),
        ...(hasConcrete ? ["Concrete · Rob Tuytel"] : []),
      ];
    },
    dispose() {
      disposed = true;
      film.dispose();
      shadows?.dispose();
      for (const map of maps) map.dispose();
    },
  };
}
