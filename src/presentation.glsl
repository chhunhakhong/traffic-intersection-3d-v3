// World metres. Restrict scattered light to the air below the bridge.
// The cached sun map already contains the girders, caps and columns.
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && defined(SHADOWMAP_TYPE_PCF)
uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
uniform float shaftStrength;
uniform vec2 deckNormal;
uniform float deckHalfWidth;
vec3 scatter(vec3 viewPosition) {
  if (shaftStrength <= 0.) return vec3(0.);
  vec3 ray = transformNormalByInverseViewMatrix(-normalize(viewPosition),viewMatrix);
  float forward = max(0.,dot(-normalize(viewPosition),directionalLights[0].direction));
  float metres = min(28.,length(viewPosition));
  float stepM = metres / 20.;
  vec3 stride = ray*stepM;
  vec3 p = cameraPosition + stride*interleavedGradientNoise(gl_FragCoord.xy);
  vec3 q = (directionalShadowMatrix[0]*vec4(p,1.)).xyz;
  vec3 dq = mat3(directionalShadowMatrix[0])*stride;
  float lit = 0.;
  for(int i=0;i<20;i++){
    float gap = deckHalfWidth - abs(dot(p.xz,deckNormal));
    float air = smoothstep(-1.,4.,gap)*(1.-smoothstep(4.9,6.,p.y));
    lit += air * texture(directionalShadowMap[0],q);
    p += stride;
    q += dq;
  }
  return vec3(1.,.53,.23)*shaftStrength*(.00045+.0038*pow(forward,6.))*lit*stepM;
}
#else
vec3 scatter(vec3 viewPosition) { return vec3(0.); }
#endif
