// vNormalMapUv follows each surface in metres. Site UVs stay continuous
// through changes in grain direction and along the viewer's split.
#include <normal_fragment_maps>
vec2 siteM = vRoughnessMapUv * siteBoundsM.zw + siteBoundsM.xy;
// Fade with the eye, so the finish stays continuous between junctions.
float influence = streetFinish * (1. - smoothstep(14.,34.,length(vViewPosition)));
vec2 tile = vNormalMapUv * .5;
vec3 stone = texture2D(aggregateColor,tile).rgb;
vec3 relief = texture2D(aggregateRelief,tile).rgb;
// A second, sparse scale breaks up the otherwise repeated stone pattern.
// Neutralise the brown cast relative to the existing pavement.
vec2 broad = mat2(.8,.6,-.6,.8) * siteM * .073;
float coarse = textureLod(aggregateColor,broad,3.2).g;
float mottling = clamp((coarse - .16)*3.,-.32,.46);
vec3 grain = clamp(stone / vec3(.198,.161,.108),.12,3.);
float rough = clamp((relief.b - .525)*2.5,-.25,.32);
vec2 slope = (relief.rg - vec2(.494,.493)) * 2.;
#if defined(CROSSING_ROAD) || defined(CROSSING_PAINT)
  // Soft wheel paths, broken up by the underlying aggregate. No change
  // to marking coverage. Suppress the effect at shared curb edges.
  float track = 0.;
  for(int i=0;i<tracks.length();++i) {
    float across = abs(dot(tracks[i],vec3(siteM,1.)));
    float d = abs(across - .81 + .21*mottling);
    track = max(track,1.-smoothstep(.06,.53,d));
  }
  track *= clamp(.88 - mottling - .24*grain.g,.08,1.) * texelRoughness.a;
#endif
#ifdef CROSSING_ROAD
  float verge = (1. - texelRoughness.a) * (255./160.);
  float fleck = 1. - smoothstep(.35,.84,grain.g + mottling);
  float dirt = verge * (.10 + .50 * fleck);
  vec3 tint = mix(vec3(1.),grain,.27) * (1. + .64 * mottling);
  tint *= vec3(.95,.93,.91) - dirt * vec3(.82,.90,1.);
  diffuseColor.rgb *= mix(vec3(1.),tint*(1.-.29*track),influence);
  roughnessFactor = mix(roughnessFactor, clamp(.69 + rough + .21 * verge - .09*track,.46,1.), influence*.74);
  slope *= .98;
#elif defined(CROSSING_PAINT)
  // Vary the top coat without modifying coverage or drawing outlines.
  diffuseColor.rgb *= 1. + influence * clamp((grain.g-1.)*.13 + mottling*.22-.23*track,-.32,.06);
  roughnessFactor = mix(roughnessFactor,clamp(.41 + rough + mottling*.26,.27,.64),influence);
  slope *= .30;
#else
  vec3 tint = mix(vec3(1.),grain,.20) * (.97 + .50*mottling);
  diffuseColor.rgb *= mix(vec3(1.),tint,influence);
  roughnessFactor = mix(roughnessFactor,.78 + rough*.65,influence*.78);
  slope *= .73;
  #ifdef CROSSING_CURB
    // Side UVs start at .75 m. Roll the last 18 mm of the 6 in face
    // toward the sky. Only the shading normal changes.
    vec3 up = mat3(viewMatrix) * vec3(0.,1.,0.);
    float side = 1. - smoothstep(.1,.9,abs(dot(nonPerturbedNormal,up)));
    float height = vNormalMapUv.y - .75;
    float lip = smoothstep(.1344,.1524,height);
    float toe = 1. - smoothstep(.0,.084,height);
    normal = normalize(normal + up * (2.4*lip*side*influence));
    diffuseColor.rgb *= 1. + side*influence*(.21*lip - toe*(.36 - mottling));
  #endif
#endif
normal = normalize(normal + influence * (tbn[0]*slope.x + tbn[1]*slope.y));
