#include <common>
// Kloofendal upper hemisphere. The source sun is at (2455,593) on
// the 4096 x 2048 sphere. Keep the horizon and zenith fixed.
uniform sampler2D radiance;
uniform vec3 sunDir;
varying vec3 dir;
void main() {
  vec3 d = normalize(dir);
  vec2 axis = normalize(sunDir.xz);
  float yaw = atan(d.z * axis.x - d.x * axis.y, dot(d.xz,axis));
  float sun = asin(sunDir.y);
  float sourceSun = (1024. - 593.5) * PI / 2048.;
  float elevation = asin(clamp(d.y,0.,1.));
  float warp = smoothstep(.23,sun,elevation) * (1. - smoothstep(sun,PI_HALF,elevation));
  float altitude = elevation - warp * (sun - sourceSun);
  vec2 uv = vec2(2455.5 / 4096. + yaw / (2. * PI), altitude * 2. / PI);
  vec3 encoded = texture2D(radiance, uv).rgb;
  vec3 sky = 8. * encoded * encoded * encoded;
  #ifdef INDIRECT_CAPTURE
    // Limit the solar core. A separate directional light illuminates the road.
    sky *= min(1.,2./max(.001,max(sky.r,max(sky.g,sky.b))));
  #endif
  // Preserve detail looking toward the brighter bank of clouds. Keep the
  // same fixed display exposure and white point on both sides of Compare.
  sky *= mix(vec3(.76,1.,1.25),vec3(.77,.79,.82),smoothstep(.26,1.,sky.g));
  sky = mix(vec3(.77,.99,1.42),sky,smoothstep(-.03,.185,d.y));
  vec3 ground = mix(vec3(.26,.235,.21),vec3(.055,.07,.066),smoothstep(-.55,-.08,d.y));
  gl_FragColor = vec4(mix(ground,sky,smoothstep(-.08,.025,d.y)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
