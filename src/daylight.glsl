// All distances in world metres. Use the same probe field on both sides of
// the median, feathering back to hemisphere fill outside the two openings.
if (bridgeActive) {
  vec3 p = ((vec4(geometryPosition, 1.) - viewMatrix[3]) * viewMatrix).xyz;
  float station = -p.z - .045*p.x;
  float opening = halfSpan - abs(dot(p.xz - bridgeOrigin, bridgeAcross));
  float weight = smoothstep(-8., -2., opening)
               * (1.-smoothstep(45., 56., abs(station)))
               * (1.-smoothstep(6.85, 7.12, p.y));
  #if defined(BRIDGE_OBJECT) && defined(USE_ENVMAP) && defined(ENVMAP_TYPE_PMREM)
    // Project the glossy reflection onto the underside. The filtered sky
    // stays visible through the openings. Widen the edge for rough finishes.
    if (p.y < 5.8 && abs(station) < 54.) {
      vec3 ray = transformNormalByInverseViewMatrix(reflect(-geometryViewDir,geometryNormal),viewMatrix);
      float t = (5.8-p.y)/max(.02,ray.y);
      vec2 hit = p.xz+t*ray.xz;
      float side = halfSpan-abs(dot(hit-bridgeOrigin,bridgeAcross));
      float end = 51.-abs(hit.y+.045*hit.x);
      float blur = .25 + min(t,35.)*material.roughness*material.roughness;
      float cover = smoothstep(-blur,blur,min(side,end))*smoothstep(.02,.14,ray.y);
      // A glossy lobe also sees the bright opening around the deck edge.
      cover *= (1.-smoothstep(41.,54.,abs(station)))*(1.-.65*material.roughness);
      if(cover>0.){
        // The uppermost downward-looking probe gives incident light on
        // the soffit. Approximate its diffuse return to the reflected ray.
        vec2 uv = .5 + (hit-gridCentre.xz)/(gridStep.xz*gridSize.xz);
        vec3 beam = texture(bridgeLight,vec3(uv,(3.-.5/gridSize.y)/6.)).rgb;
        vec3 reflected = .43*RECIPROCAL_PI*1.48*pow(max(4.*beam*beam,vec3(.002)),vec3(.36));
        // Resolve the repeated lower flanges at the reflected hit. Filter
        // toward the mean as the roughness cone covers a complete bay.
        float q = dot(hit-bridgeOrigin,bridgeAcross);
        float across = abs(mod(q+.5*girderPitch,girderPitch)-.5*girderPitch);
        float spread = clamp(blur*.62,.08,.9);
        float flange = 1.-smoothstep(.405-spread,.405+spread,across);
        float detail = 1.-smoothstep(.5,1.6,blur);
        reflected *= mix(1.,.58+1.38*flange,detail);
        radiance = mix(radiance,envMapIntensity*reflected,cover);
      }
    }
  #endif
  if (weight > 0.) {
    #ifdef BRIDGE_COLUMN
      // Retain the direction and variation of the accepted per-face map.
      // Its uv2 charts run from texel 2 to 18 in each 20-texel row.
      float h = (mod(vLightMapUv.y*160.,20.)-2.)/16.;
      float foot = smoothstep(.03,.12,h);
      float head = 1.-smoothstep(.88,1.,h);
      vec3 light = vec3(1.,.96,.87)*pow(irradiance,vec3(.74));
      light *= mix(.39,1.,foot*head);
    #else
      vec3 n = transformNormalByInverseViewMatrix(geometryNormal,viewMatrix);
      vec3 cell = (p-gridCentre)/gridStep + .5*(gridSize+n);
      // Clamp each stack to texel centres so normals never sample a neighbour
      // direction. X,Z index a horizontal slice and Y runs through the stack.
      vec3 uvw = clamp(cell,vec3(.5),gridSize-.5)/gridSize;
      vec3 layer = (vec3(0.,2.,4.) + step(vec3(0.),n) + uvw.y)/6.;
      vec3 xLight = texture(bridgeLight,vec3(uvw.xz,layer.x)).rgb;
      vec3 yLight = texture(bridgeLight,vec3(uvw.xz,layer.y)).rgb;
      vec3 zLight = texture(bridgeLight,vec3(uvw.xz,layer.z)).rgb;
      vec3 w = n*n;
      vec3 light = 4.*(w.x*xLight*xLight + w.y*yLight*yLight + w.z*zLight*zLight);
      // Keep the pilot's shadow curve at the fixed daylight exposure.
      light = 1.48*pow(max(light,vec3(.002)),vec3(.36));
      #ifdef BRIDGE_GROUND
        // Preserve the lift toward the exit after compressing the HDR sky.
        // Leave exposed pavement and the sunlit side of the edge alone.
        light *= 1. + smoothstep(0.,6.,opening)*mix(.13,.36,smoothstep(.42,.93,light.g));
      #endif
      #ifdef BRIDGE_STRUCTURE
        // Pavement bounce warms the sloping banks. Let the abutment
        // fade to the sky beyond the bank, not through its middle.
        float bank = smoothstep(29.,36.,abs(station))*smoothstep(.65,.9,n.y);
        light *= mix(vec3(1.),vec3(1.18,1.07,.96),bank);
        float gap = 100.;
        for(int i=0; i<capLines.length(); ++i) gap=min(gap,abs(station-capLines[i]));
        float seat = 1.-smoothstep(.55,1.65,gap);
        float slab = smoothstep(5.85,6.95,p.y);
        light *= (1.-.56*slab)*(1.-.45*seat*smoothstep(5.3,5.85,p.y));
        light *= mix(.66,1.12,max(0.,-n.y));
        // Cancel illustrative vertex dimming on indirect light alone.
        light /= max(vColor.rgb,vec3(.05));
      #endif
      #ifndef BRIDGE_OBJECT
        // Analytic distance to the square shaft where it meets ground or cap.
        vec2 centre = texture(columnCentres,.5 + p.xz/(2.*vec2(textureSize(columnCentres,0)))).rg;
        vec2 q = max(abs(p.xz-centre)-vec2(.4572),vec2(0.));
        float r = length(q);
        float contact = .51*exp(-r*10.) + .23*(1.-smoothstep(0.,.8,r));
        light *= 1. - contact*abs(n.y)*(1.-smoothstep(5.,5.55,p.y));
      #endif
    #endif
    irradiance = mix(irradiance,light,weight);
    iblIrradiance *= 1.-weight;
  }
}
#include <lights_fragment_end>
