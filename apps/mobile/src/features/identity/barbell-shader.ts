// The sign-in barbell (Task 1074), drawn by one Skia fragment shader: a ray-marched barbell in a small light studio, its
// shadow, its reflection and the washes of colour under it. Nothing is loaded: no model, no texture, no network.
// The shape is round about its own axis, so its distance field needs only the place along the bar and the radius.
import { Skia } from '@shopify/react-native-skia';

const SOURCE = `
uniform float2 size;      // the canvas
uniform float pixel;      // one device pixel, in canvas units
uniform float yaw;        // the camera's turn about the bar
uniform float lift;       // 0 on the floor, 1 lifted
uniform float travel;     // 0 when the person asked for less motion: plates stay in place and only change colour
uniform float3 grip;      // the e-mail: name, @ and domain, each 0 to 1
uniform float collar;     // the address is valid
uniform float3 left;      // the plates of the left side, inner to outer, 0 to 1
uniform float3 right;
uniform float sheen;      // a light running along the bar while the app waits; outside 0 to 1 it is off
uniform float bad;        // a refused address or code
uniform float dark;
uniform float3 brand;
uniform float3 accent;
uniform float3 fresh;
uniform float3 error;

// 1 up to 'near', 0 from 'far' on. smoothstep with its edges reversed is undefined on a phone's GPU.
float falloff(float far, float near, float x) { return 1.0 - smoothstep(near, far, x); }

const float FLOOR = -0.66;
const float3 KEY = float3(0.32, 0.80, -0.51);

float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(float2 p) {
  float2 i = floor(p);
  float2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + float2(1, 0)), f.x), mix(hash(i + float2(0, 1)), hash(i + float2(1, 1)), f.x), f.y);
}
float wash(float2 p) { return 0.6 * noise(p) + 0.28 * noise(p * 2.3 + 7.1) + 0.12 * noise(p * 5.1 + 3.7); }

float slab(float2 q, float2 b, float k) {
  float2 d = abs(q) - b + k;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - k;
}
// A bumper plate: a raised rim, a thinner web and a steel hub.
float plate(float x, float r, float R, float t) {
  float rim = slab(float2(x, r - 0.9 * R), float2(t, 0.1 * R), 0.018);
  float web = slab(float2(x, r - 0.52 * R), float2(t * 0.6, 0.42 * R), 0.01);
  float hub = slab(float2(x, r - 0.16 * R), float2(t * 0.94, 0.09 * R), 0.012);
  return min(rim, min(web, hub));
}
// Where the three plates and the clamp sit: loose on the sleeve, then home.
float4 places(float3 load) {
  return float4(1.11, 1.275, 1.41, 1.53) + travel * float4(0.05, 0.13, 0.2, 0.25) * (1.0 - float4(load, load.z));
}
float steel(float ax, float r, float clampAt) {
  float shaft = slab(float2(ax, r), float2(1.0, 0.046), 0.01);
  float sleeve = slab(float2(ax - 1.47, r), float2(0.49, 0.074), 0.014);
  float flange = slab(float2(ax - 0.985, r), float2(0.036, 0.125), 0.016);
  float clamp1 = slab(float2(ax - clampAt, r), float2(0.05, 0.135), 0.02);
  return min(min(shaft, sleeve), min(flange, clamp1));
}
float field(float x, float r) {
  float ax = abs(x);
  float4 at = places(x < 0.0 ? left : right);
  float d = steel(ax, r, at.w);
  d = min(d, plate(ax - at.x, r, 0.62, 0.088));
  d = min(d, plate(ax - at.y, r, 0.52, 0.070));
  return min(d, plate(ax - at.z, r, 0.41, 0.056));
}
float map(float3 p) { return field(p.x, length(p.yz)); }

float3 normalAt(float3 p) {
  float r = max(length(p.yz), 1e-4);
  float e = 0.0015;
  float gx = field(p.x + e, r) - field(p.x - e, r);
  float gr = field(p.x, r + e) - field(p.x, r - e);
  return normalize(float3(gx, gr * p.yz / r));
}

// The studio: a long softbox overhead, a side box, a dark horizon that gives metal its contrast, and tinted ends.
float3 studio(float3 d, float rough) {
  float soft = 0.05 + rough;
  float up = d.y * 0.5 + 0.5;
  float3 room = mix(float3(0.50, 0.53, 0.58), float3(0.86, 0.90, 0.97), up);
  room = mix(room, mix(float3(0.030, 0.036, 0.06), float3(0.10, 0.12, 0.19), up), dark);
  room *= mix(0.22, 1.0, smoothstep(0.0, 0.32 + rough, abs(d.y + 0.04)));
  float2 s = d.xz / max(d.y, 0.04);
  float over = falloff(2.6 + soft, 2.6 - soft, abs(s.x)) * falloff(0.42 + soft, 0.42 - soft, abs(s.y + 0.55));
  over *= smoothstep(0.02, 0.2, d.y);
  float side = falloff(0.2 + soft, 0.2 - soft, abs(d.y - 0.25)) * smoothstep(0.45 - soft, 0.6 + soft, -d.z);
  float3 ends = brand * smoothstep(0.35, 1.0, -d.x) + fresh * smoothstep(0.35, 1.0, d.x);
  return room + over * mix(2.9, 2.2, dark) + side * mix(0.5, 0.35, dark) + ends * mix(0.35, 0.8, dark);
}

float shadow(float3 p) {
  float lit = 1.0;
  float t = 0.03;
  for (int i = 0; i < 12; i++) {
    float d = map(p + KEY * t);
    lit = min(lit, 7.0 * d / t);
    t += clamp(d, 0.03, 0.16);
  }
  return clamp(lit, 0.0, 1.0);
}

float span(float x, float from, float to) { return smoothstep(from - 0.012, from, x) * falloff(to + 0.012, to, x); }
// The light in the bar: the name fills the left grip, the @ is the middle ring, the domain fills the right grip.
float3 barLight(float x) {
  float3 c = brand * span(x, -0.86, -0.86 + 0.68 * grip.x) * step(0.01, grip.x);
  c += accent * span(x, -0.075, 0.075) * grip.y;
  c += fresh * span(x, 0.18, 0.18 + 0.68 * grip.z) * step(0.01, grip.z);
  return mix(c, error * step(abs(x), 0.9), bad);
}

// The same light with soft ends, for the air around the bar.
float3 barGlow(float x) {
  float3 c = brand * grip.x * smoothstep(-1.05, -0.75, x) * falloff(0.05, -0.25, x + 0.68 * (1.0 - grip.x));
  c += accent * grip.y * exp(-x * x * 30.0);
  c += fresh * grip.z * smoothstep(-0.05, 0.25, x) * falloff(1.05, 0.75, x + 0.68 * (1.0 - grip.z));
  float side = abs(x) - 0.99;
  return mix(c + fresh * collar * exp(-side * side * 60.0), error * falloff(1.2, 0.9, abs(x)), bad);
}
// A colour as light: the dark inks of the light theme shine as much as the bright ones, and the pale inks of the dark
// theme get their hue back.
float3 vivid(float3 c) {
  float top = max(c.r, max(c.g, c.b));
  return pow(c / max(top, 1e-3), float3(1.0 + dark)) * min(top * 3.0, 1.0);
}

float3 shade(float3 p, float3 rd, bool full) {
  float3 n = normalAt(p);
  float r = length(p.yz);
  float ax = abs(p.x);
  float3 load = p.x < 0.0 ? left : right;
  float4 at = places(load);
  float metal = steel(ax, r, at.w);
  float d1 = plate(ax - at.x, r, 0.62, 0.088);
  float d2 = plate(ax - at.y, r, 0.52, 0.070);
  float d3 = plate(ax - at.z, r, 0.41, 0.056);
  float rubber = min(d1, min(d2, d3));
  float ao = clamp(0.35 + 0.65 * map(p + n * 0.11) / 0.11, 0.0, 1.0);
  float lit = full ? shadow(p + n * 0.01) : 1.0;
  float facing = clamp(dot(n, -rd), 0.0, 1.0);
  float rimLight = pow(1.0 - facing, 5.0);

  float R = 0.62; float amount = load.x; float3 ink = brand; float seed = 1.0;
  if (d2 <= d1 && d2 <= d3) { R = 0.52; amount = load.y; ink = accent; seed = 5.0; }
  if (d3 < d1 && d3 < d2) { R = 0.41; amount = load.z; ink = fresh; seed = 9.0; }

  if (metal < rubber || r < 0.27 * R) {
    float a = atan(p.z, p.y);
    float grips = span(ax, 0.18, 0.86) * step(metal, rubber);
    // Knurling: two crossed threads cut into the grips.
    float cut = sin(p.x * 150.0 + a * 9.0) * sin(p.x * 150.0 - a * 9.0);
    n = normalize(n + grips * 0.22 * cut * float3(1.0, 0.0, 0.0));
    float rough = mix(0.10, 0.34, grips);
    float3 c = studio(reflect(rd, n), rough) * mix(float3(0.74, 0.77, 0.82), float3(1.0), rimLight);
    c *= ao * mix(0.55, 1.0, lit);
    if (metal < rubber) {
      float3 glow = ax < 0.94 ? barLight(p.x) : float3(0.0);
      float ring = span(ax, 0.945, 1.03) + span(ax, at.w - 0.055, at.w + 0.055);
      glow += mix(fresh, error, bad) * ring * collar;
      glow = vivid(glow);
      float on = max(glow.r, max(glow.g, glow.b));
      c = mix(c, c * 0.45 * glow + glow * (0.55 + 0.75 * facing), on * 0.9);
      float run = abs(p.x - mix(-2.1, 2.1, sheen));
      c += mix(brand, float3(1.0), 0.6) * 1.6 * exp(-run * run * 40.0) * step(0.001, sheen) * step(sheen, 0.999);
    }
    return c;
  }

  // Rubber: pale and unpainted, then the plate's own pigment runs out from the hub, darker where it pools at its edge.
  float turn = travel * (1.0 - amount) * 2.4 * sign(p.x);
  float2 q = float2(p.y * cos(turn) - p.z * sin(turn), p.y * sin(turn) + p.z * cos(turn));
  float grain = wash(q * 5.5 + seed);
  float front = amount * 1.55 - r / R - 0.45 * grain;
  float wet = smoothstep(0.0, 0.05, front) * (1.0 - 0.75 * bad);
  float pool = wet * falloff(0.22, 0.0, front) * 0.45;
  float3 bare = mix(float3(0.66, 0.70, 0.76), float3(0.085, 0.10, 0.15), dark);
  ink = pow(ink, float3(1.0 + 0.9 * dark));
  float3 paint = ink * mix(0.72, 1.35, grain) * (1.0 - pool);
  paint = mix(paint, paint * 1.1 + 0.03, dark);
  float3 body = mix(bare, paint, wet);
  float face = smoothstep(0.9, 0.99, abs(n.x));
  float band = face * falloff(0.018, 0.006, abs(r / R - 0.79));
  float diffuse = clamp(dot(n, KEY), 0.0, 1.0) * lit;
  float3 ambient = mix(float3(0.60), float3(0.42), dark) + 0.22 * n.y;
  float3 c = body * (ambient * ao + diffuse * mix(0.95, 1.25, dark));
  c += studio(reflect(rd, n), 0.5) * (0.045 + 0.5 * rimLight) * ao;
  c = mix(c, c * 0.72, band * (1.0 - wet));
  c += ink * band * wet * mix(0.9, 1.6, dark);
  return c;
}

float2 slabs(float3 ro, float3 rd, float3 b) {
  float3 m = 1.0 / (abs(rd) + 1e-5) * (float3(1.0) - 2.0 * step(rd, float3(0.0)));
  float3 k = abs(m) * b;
  float3 a = -m * ro - k;
  float3 z = -m * ro + k;
  return float2(max(max(a.x, a.y), a.z), min(min(z.x, z.y), z.z));
}
// The place a ray meets the barbell in x, and in y how much of the pixel it covers.
float2 march(float3 ro, float3 rd, float cone) {
  float2 near = slabs(ro, rd, float3(1.97, 0.63, 0.63));
  if (near.x > near.y || near.y < 0.0) return float2(0.0);
  float t = max(near.x, 0.0);
  float best = 1e3;
  float at = t;
  for (int i = 0; i < 52; i++) {
    float d = map(ro + rd * t);
    float s = d / max(t * cone, 1e-5);
    if (s < best) { best = s; at = t; }
    if (s < 0.15 || t > near.y) break;
    t += d * 0.95;
  }
  return float2(at, clamp(1.15 - best, 0.0, 1.0));
}

float3 tone(float3 c) {
  c = c * (1.0 + c * 0.16) / (1.0 + c * 0.55);
  return pow(clamp(c, 0.0, 1.0), float3(0.4545));
}

// Water colour on the paper under the bar: each lit part leaves its own stain.
float4 stain(float3 f) {
  float edge = wash(f.xz * 3.2) * 0.8;
  float across = abs(f.z) * 1.05 + edge;
  float3 sum = float3(0.0);
  float a = 0.0;
  float w = grip.x * falloff(1.0, 0.35, across + 0.9 * abs(f.x + 0.52)); sum += brand * w; a += w;
  w = grip.y * falloff(0.85, 0.3, across + 1.5 * abs(f.x)); sum += accent * w; a += w;
  w = grip.z * falloff(1.0, 0.35, across + 0.9 * abs(f.x - 0.52)); sum += fresh * w; a += w;
  float3 load = f.x < 0.0 ? left : right;
  float side = abs(f.z) * 0.85 + edge;
  float ax = abs(f.x);
  w = load.x * falloff(1.15, 0.3, side + 1.5 * abs(ax - 1.05)); sum += brand * w; a += w;
  w = load.y * falloff(1.15, 0.3, side + 1.5 * abs(ax - 1.35)); sum += accent * w; a += w;
  w = load.z * falloff(1.15, 0.3, side + 1.5 * abs(ax - 1.65)); sum += fresh * w; a += w;
  float3 c = sum / max(a, 1e-3);
  // A refusal dries them: red stains on the floor would read as something else.
  return float4(c, min(a, 1.0) * (1.0 - bad));
}

half4 main(float2 xy) {
  float2 uv = (xy - 0.5 * size) / size.x;
  float cy = cos(yaw);
  float sy = sin(yaw);
  float dist = 6.0;
  float pitch = 0.20;
  float3 back = float3(sy * cos(pitch), sin(pitch), -cy * cos(pitch));
  float3 fw = -back;
  float3 rt = normalize(float3(cy, 0.0, sy));
  float3 upv = cross(fw, rt);
  // The near end is drawn larger, so the view moves towards it.
  float3 ro = back * dist + rt * sy * 0.34 + float3(0.0, -0.13, 0.0);
  float focal = 1.36;
  float3 rd = normalize(fw * focal + rt * uv.x - upv * uv.y);
  float cone = pixel / size.x / focal;

  // The barbell rises and the floor stays.
  float3 raised = float3(0.0, lift * 0.24, 0.0);

  float4 outc = float4(0.0);
  if (rd.y < -0.01) {
    float t = (FLOOR - ro.y) / rd.y;
    float3 f = ro + rd * t;
    float fade = falloff(2.3, 1.5, abs(f.x)) * falloff(1.7, 0.7, abs(f.z));
    fade *= smoothstep(0.0, 0.07, 0.5 - abs(uv.x)) * smoothstep(0.0, 0.10, 0.5 - abs(xy.y / size.y - 0.5));
    float gap = map(f + float3(0.0, 0.02, 0.0) - raised);
    float shade1 = (0.55 * exp(-gap * 9.0) + 0.22 * exp(-gap * 2.6)) * (1.0 - 0.45 * lift);
    float4 wet = stain(f);
    float a = wet.a * fade * mix(0.42, 0.34, dark);
    outc = float4(pow(wet.rgb, float3(0.4545)) * a, a);
    float sh = shade1 * fade * mix(0.8, 1.0, dark);
    float3 shadowInk = mix(float3(0.10, 0.13, 0.26), float3(0.0, 0.0, 0.02), dark);
    outc = float4(shadowInk * sh, sh) + outc * (1.0 - sh);
    float3 up = float3(rd.x, -rd.y, rd.z);
    float2 m = march(f - raised, up, cone * 2.0);
    if (m.y > 0.0) {
      float3 p = f - raised + up * m.x;
      float k = m.y * fade * mix(0.26, 0.34, dark) * falloff(1.3, 0.0, p.y - FLOOR);
      outc = float4(tone(shade(p, up, false)) * k, k) + outc * (1.0 - k);
    }
  }
  // The lit parts of the bar glow into the air around them.
  float3 eye = ro - raised;
  float3 by = eye - rd * dot(eye.yz, rd.yz) / dot(rd.yz, rd.yz);
  float3 glow = vivid(barGlow(by.x));
  float away = length(by.yz);
  float halo = max(glow.r, max(glow.g, glow.b)) * mix(0.36, 0.5, dark) * exp(-away * 8.0);
  outc = float4(tone(glow) * halo, halo) + outc * (1.0 - halo);
  float2 hit = march(eye, rd, cone);
  if (hit.y > 0.0) {
    float3 c = tone(shade(eye + rd * hit.x, rd, true));
    outc = float4(c * hit.y, hit.y) + outc * (1.0 - hit.y);
  }
  return half4(outc);
}
`;

/** Null when this phone cannot compile it: the sign-in form then shows without its barbell. */
export const BARBELL = compile();

function compile() {
  try {
    return Skia.RuntimeEffect.Make(SOURCE);
  } catch {
    return null;
  }
}
