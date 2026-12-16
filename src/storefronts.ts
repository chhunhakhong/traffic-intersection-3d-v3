import * as T from "three";
import type { loadSite } from "./site";
import { randomSequence } from "./finishes";
import type { Lighting } from "./lighting";

type Site = Awaited<ReturnType<typeof loadSite>>;

// A low-frequency strip for the reflected treeline across the road.
// Use the same scale for the silhouettes and the parallax in the panes.
function skyline() {
  const random = randomSequence(343);
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#d0dee8";
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = "#908e7c";
  ctx.fillRect(0, 99, 1024, 29);
  ctx.fillStyle = "#757d57";
  ctx.fillRect(0, 96, 1024, 4);
  for (let i = 0; i < 79; i++) {
    const x = random() * 1024,
      h = 6 + random() ** 2 * 32;
    ctx.fillStyle = "#635d4d";
    ctx.fillRect(x, 96 - h, 1.5, h);
    for (let j = 0; j < 30; j++) {
      ctx.fillStyle = random() > 0.5 ? "#4d593f" : "#626b50";
      ctx.beginPath();
      ctx.arc(
        x + (random() - 0.5) * h * 0.7,
        96 - h * (0.39 + 0.54 * random()),
        h * (0.05 + 0.13 * random()),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.wrapS = T.RepeatWrapping;
  map.colorSpace = T.SRGBColorSpace;
  return map;
}

export function storefronts(site: Site) {
  const awnings = site.canopies;
  const reflection = skyline();
  const sun = { value: new T.Vector3() };
  const intensity = { value: 1 };
  for (const glass of [false, true]) {
    const mesh = site.backdrop.getObjectByName(
      "shared/buildings/" + (glass ? "glass" : "shells"),
    ) as T.Mesh<T.BufferGeometry, T.Material>;
    const mat = mesh.material;
    mat.customProgramCacheKey = () => "west/storefront/" + glass;
    mat.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, {
        awningCentre: { value: awnings.map((a) => a.centre) },
        awningFrame: {
          value: awnings.map(
            (a) =>
              new T.Vector4(a.along.x, a.along.y, a.width / 2, a.depth / 2),
          ),
        },
        lotSun: sun,
        lotLight: intensity,
        lotSky: { value: reflection },
      });
      shader.vertexShader =
        "varying vec3 wallFt;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n wallFt=position;",
        );
      shader.fragmentShader =
        `
        varying vec3 wallFt;
        uniform vec3 awningCentre[${awnings.length}], lotSun;
        uniform vec4 awningFrame[${awnings.length}];
        uniform sampler2D lotSky;
        uniform float lotLight;
      ` +
        shader.fragmentShader.replace(
          "#include <opaque_fragment>",
          `
        #ifdef USE_FOG
        if(wallFt.x < -120. && wallFt.z < 255. && lotLight>0.){
          float cover=0., shade=0.;
          for(int i=0;i<awningCentre.length();++i){
            vec3 q=wallFt-awningCentre[i];
            if(q.y>0.) continue;
            vec4 f=awningFrame[i];
            mat2 local=mat2(f.x,-f.y,f.y,f.x);
            vec2 hit=abs(local*(q.xz-q.y*lotSun.xz/lotSun.y))-f.zw;
            shade=max(shade,1.-smoothstep(-.09,.09,max(hit.x,hit.y)));
            vec2 gap=abs(local*q.xz)-f.zw;
            cover=max(cover,(1.-smoothstep(-.4,1.4,max(gap.x,gap.y)))*exp(.27*q.y));
          }
          outgoingLight-=.92*shade*reflectedLight.directDiffuse;
          outgoingLight*=1.-.53*cover;
          ${
            glass
              ? `
          // Intersect the reflected eye ray with a distant vertical strip.
          // The existing filtered sky supplies the glossy specular lobe.
          vec3 ray=transformNormalByInverseViewMatrix(reflect(-geometryViewDir,geometryNormal),viewMatrix);
          vec3 hit=wallFt+ray*145.;
          vec2 uv=vec2((hit.x+.47*hit.z)/1024.,(hit.y+32.)/128.);
          vec3 street=texture2D(lotSky,uv).rgb;
          float grazing=1.-abs(dot(geometryNormal,geometryViewDir));
          outgoingLight+=lotLight*(1.-.78*cover)*(.087+.14*grazing*grazing)*street*(.66+3.*vColor.g);
          `
              : ""
          }
        }
        #endif
        #include <opaque_fragment>
      `,
        );
    };
    mat.needsUpdate = true;
  }
  return {
    reflection,
    update(preset: Lighting, dir: T.Vector3) {
      sun.value.copy(dir);
      intensity.value = preset === "night" ? 0 : preset === "low" ? 0.65 : 1;
    },
  };
}
