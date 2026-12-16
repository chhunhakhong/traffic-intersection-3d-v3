#include <common>
uniform float night;
uniform sampler2D radiance;
uniform vec3 sunDir;
varying vec3 dir;
void main(){
  vec3 d = normalize(dir);
  vec2 axis = normalize(sunDir.xz);
  float yaw = atan(d.z * axis.x - d.x * axis.y, dot(d.xz,axis));
  float angle = asin(clamp(d.y,0.,1.));
  vec3 sky, ground;
  if (night > .5) {
    // Read only cloud structure from Kloofendal. Suppress the solar peak
    // and pick up warm scattered city light on the lower cloud bank.
    vec3 e = texture2D(radiance,vec2(yaw/PI2+.25,angle/PI_HALF)).rgb;
    float cloud = smoothstep(.31,.57,e.r);
    float horizon = exp(-angle*6.);
    sky = mix(vec3(.002,.005,.019),vec3(.038,.041,.071),horizon);
    sky += cloud * mix(vec3(.009,.012,.023),vec3(.065,.033,.018),horizon);
    ground = vec3(.012,.013,.018);
  } else {
    // Rocky Ridge solar peak at (2618,958) of 4096 x 2048. Retain
    // horizon and zenith when lifting the sun a few degrees.
    float sun = asin(sunDir.y);
    float source = (1024.-958.5)*PI/2048.;
    float altitude = angle <= sun ? angle*source/sun
        : mix(source,PI_HALF,(angle-sun)/(PI_HALF-sun));
    vec3 e = texture2D(radiance,vec2(2618.5/4096.+yaw/PI2,altitude/PI_HALF)).rgb;
    sky = 8.*e*e*e*vec3(.81,.69,.62);
    ground = mix(vec3(.21,.14,.09),vec3(.052,.047,.04),smoothstep(-.6,-.06,d.y));
  }
  gl_FragColor=vec4(mix(ground,sky,smoothstep(-.07,.012,d.y)),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
