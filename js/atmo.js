// Atmosphere: height fog with sun in-scatter (global shader patch), sky/horizon blend, cloud layer, colour grading pass.
import * as THREE from 'three';

// Must run before any material is compiled. Uses scene.fog = new THREE.Fog(color, density, heightFalloff).
export function patchFog() {
  const C = THREE.ShaderChunk;
  C.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vFogW;
#endif`;
  C.fog_vertex = `#ifdef USE_FOG
vFogW = transpose( mat3( viewMatrix ) ) * mvPosition.xyz;
#endif`;
  C.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor;
varying vec3 vFogW;
uniform float fogNear;
uniform float fogFar;
#endif`;
  C.fog_fragment = `#ifdef USE_FOG
{
 float fDist = length( vFogW );
 vec3 fRd = vFogW / max( fDist, 1e-3 );
 float fK = fogFar * fRd.y * fDist;
 float fInt = fogNear * exp( -fogFar * clamp( cameraPosition.y, -300.0, 4000.0 ) ) * fDist * ( abs( fK ) > 1e-4 ? ( 1.0 - exp( -fK ) ) / fK : 1.0 );
 float fF = 1.0 - exp( -fInt );
 vec3 fC = fogColor;
 #if defined( RE_Direct ) && NUM_DIR_LIGHTS > 0
  vec3 fS = normalize( transpose( mat3( viewMatrix ) ) * directionalLights[ 0 ].direction );
  float fSd = max( dot( fRd, fS ), 0.0 );
  fC += directionalLights[ 0 ].color * ( 0.03 * pow( fSd, 5.0 ) + 0.06 * pow( fSd, 48.0 ) );
 #endif
 gl_FragColor.rgb = mix( gl_FragColor.rgb, fC, fF );
}
#endif`;
}

// Blend the Preetham sky into the fog colour near the horizon so distant terrain melts into the sky.
export function patchSky(sky) {
  const m = sky.material;
  m.uniforms.uHorizon = { value: new THREE.Color(0.8, 0.85, 0.9) };
  m.uniforms.uHorizonAmt = { value: 1 };
  m.uniforms.uNight = { value: 0 };
  m.fragmentShader = m.fragmentShader
    .replace('uniform vec3 up;', 'uniform vec3 up;\nuniform vec3 uHorizon;\nuniform float uHorizonAmt;\nuniform float uNight;')
    .replace('gl_FragColor = vec4( retColor, 1.0 );', `
  vec3 dN = normalize( vWorldPosition - cameraPosition );
  float hz = smoothstep( 0.16, -0.01, dN.y ) * uHorizonAmt;
  retColor = mix( retColor, uHorizon, hz );
  retColor = mix( retColor, uHorizon * ( 0.6 + 0.5 * smoothstep( 0.4, 0.0, dN.y ) ), uNight * 0.85 );
  gl_FragColor = vec4( retColor, 1.0 );`);
  m.needsUpdate = true;
}

export function makeClouds() {
  const geo = new THREE.PlaneGeometry(90000, 90000, 1, 1);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 }, uCover: { value: 0.5 }, uSun: { value: new THREE.Vector3(0, 1, 0) },
      uSunCol: { value: new THREE.Color(1, 1, 1) }, uSky: { value: new THREE.Color(0.6, 0.7, 0.85) },
      uShade: { value: new THREE.Color(0.55, 0.6, 0.7) }, uNight: { value: 0 }, uHorizon: { value: new THREE.Color(0.8, 0.85, 0.9) }
    },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
uniform float uTime, uCover, uNight; uniform vec3 uSun, uSunCol, uSky, uShade, uHorizon; varying vec3 vW;
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), u.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), u.x), u.y); }
float fbm(vec2 p){ float a = 0.5, s = 0.0; mat2 r = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 6; i++) { s += a * vn(p); p = r * p; a *= 0.5; } return s; }
void main(){
  vec3 rd = normalize(vW - cameraPosition);
  vec2 p = vW.xz / 2600.0 + vec2(uTime * 0.006, uTime * 0.0025);
  float n = fbm(p);
  float c = smoothstep(1.0 - uCover, 1.0 - uCover + 0.28, n);
  vec2 so = normalize(uSun.xz + 1e-4) * 0.06;
  float n2 = fbm(p + so);
  float lit = clamp(0.55 + (n - n2) * 4.0, 0.0, 1.0);
  float sd = max(dot(rd, uSun), 0.0);
  vec3 col = mix(uShade, uSunCol, lit);
  col += uSunCol * pow(sd, 12.0) * 0.6 * (1.0 - c * 0.6);
  col = mix(col, uSky, 0.18);
  float hor = smoothstep(0.02, 0.22, rd.y);
  float a = c * hor * 0.92;
  col = mix(uHorizon, col, smoothstep(0.02, 0.3, rd.y));
  col *= mix(1.0, 0.12, uNight);
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`
  });
  const m = new THREE.Mesh(geo, mat);
  m.frustumCulled = false; m.renderOrder = -5;
  m.userData.alt = 1900;
  return m;
}

export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uVig: { value: 0.32 }, uSat: { value: 1.08 }, uCon: { value: 0.12 },
    uLift: { value: new THREE.Vector3(0.0, 0.004, 0.012) }, uGain: { value: new THREE.Vector3(1.02, 1.0, 0.97) },
    uGrain: { value: 0.012 }, uTime: { value: 0 }, uCA: { value: 0.0012 }
  },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
uniform sampler2D tDiffuse; uniform float uVig, uSat, uCon, uGrain, uTime, uCA; uniform vec3 uLift, uGain; varying vec2 vUv;
void main(){
  vec2 d = vUv - 0.5;
  vec3 c;
  c.r = texture2D(tDiffuse, vUv + d * uCA).r;
  c.g = texture2D(tDiffuse, vUv).g;
  c.b = texture2D(tDiffuse, vUv - d * uCA).b;
  c = mix(c, c * c * (3.0 - 2.0 * c), uCon);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat);
  c = c * uGain + uLift * (1.0 - c);
  c *= 1.0 - uVig * dot(d, d) * 1.9;
  float g = fract(sin(dot(vUv * 1000.0 + uTime, vec2(12.9898, 78.233))) * 43758.5453);
  c += (g - 0.5) * uGrain;
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`
};
