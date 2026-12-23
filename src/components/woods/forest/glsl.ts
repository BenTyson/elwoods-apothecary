// Shared GLSL for the forest. Colours are authored in display (sRGB) space and the
// canvas runs with tone mapping and colour management off, so what we write is
// what shows.

export const PATH_JS = (z: number) => Math.sin(z * 0.045) * 3.2 + Math.sin(z * 0.013 + 1.3) * 5.0;

/** A creek winds across the trail near the end of the walk; the trail crosses it on an old bridge. */
export const CREEK_Z0 = -116;
export const CREEK_JS = (x: number) => CREEK_Z0 + Math.sin(x * 0.07 + 0.5) * 3.5 + Math.sin(x * 0.19 + 2.0) * 1.2;
export const CREEK_HALF_JS = (x: number) => 2.0 + Math.sin(x * 0.13) * 0.4;

export const common = /* glsl */ `
uniform float uTime;
uniform vec3 uFogColor;
uniform vec3 uSunColor;
uniform vec3 uSunDir;
uniform float uFogDensity;
uniform vec3 uAmbient;
uniform float uWinter;
uniform float uMagic;

float pathX(float z) { return sin(z * 0.045) * 3.2 + sin(z * 0.013 + 1.3) * 5.0; }
float creekZ(float x) { return -116.0 + sin(x * 0.07 + 0.5) * 3.5 + sin(x * 0.19 + 2.0) * 1.2; }
float creekHalf(float x) { return 2.0 + sin(x * 0.13) * 0.4; }

float hash21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }

float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0)), c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
}

// 2D simplex noise (Ashima / Ian McEwan), returns -1..1
vec3 permute3(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute3(permute3(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m; m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

// fractal noise, 0..1, octaves rotated to hide grid artefacts
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  mat2 r = mat2(0.8, -0.6, 0.6, 0.8);
  for (int i = 0; i < 4; i++) { v += a * (snoise(p) * 0.5 + 0.5); p = r * p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
  return v;
}
float sn01(vec2 p) { return snoise(p) * 0.5 + 0.5; }

// Wind: slow gusts that roll across the forest floor, plus a constant flutter.
float gust(vec2 p) {
  float g = sn01(p * 0.018 + vec2(-uTime * 0.085, uTime * 0.021));
  return smoothstep(0.32, 0.88, g);
}
vec2 windAt(vec2 p, float phase) {
  float g = gust(p);
  float amp = 0.3 + 0.9 * g;
  float flutter = sin(uTime * 1.05 + phase) * 0.55 + sin(uTime * 2.3 + phase * 1.7) * 0.25;
  return vec2(0.45 * g + flutter * 0.5, cos(uTime * 0.8 + phase * 1.3) * 0.35) * amp;
}

vec3 fogColorFor(vec3 dir) {
  float s = pow(max(dot(dir, uSunDir), 0.0), 5.0);
  float s2 = pow(max(dot(dir, uSunDir), 0.0), 40.0);
  return uFogColor + uSunColor * (s * 0.45 + s2 * 0.35);
}

vec3 applyFog(vec3 col, vec3 worldPos) {
  vec3 v = worldPos - cameraPosition;
  float d = length(v);
  vec3 dir = v / max(d, 0.0001);
  float hf = exp(-max(worldPos.y, 0.0) * 0.045);
  float f = 1.0 - exp(-pow(d * uFogDensity, 1.25) * (0.55 + 0.9 * hf));
  return mix(col, fogColorFor(dir), clamp(f, 0.0, 1.0));
}
`;

export const commonUniforms = () => ({
  uTime: { value: 0 },
  uFogColor: { value: null as unknown },
  uSunColor: { value: null as unknown },
  uSunDir: { value: null as unknown },
  uFogDensity: { value: 0.03 },
  uAmbient: { value: null as unknown },
  uWinter: { value: 0 },
});
