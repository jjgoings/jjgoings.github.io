/* What the graphics card runs. The place is drawn small and lit softly, and then `post` brings it down to the colors that
   the screen's allowed, in ordered dots. */

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2DArray;
precision highp sampler3D;
`;

/** Walls, floors, furniture: everything that's made of triangles. */
const room = [
  `
in vec3 p;                    // where
in vec3 t;                    // texture: across, down, and which one
in vec4 n;                    // which way it faces (x, z), its shade, and which light it belongs to
uniform mat4 vp;
uniform vec4 at;              // an object's place and size
uniform vec2 rot;             // and which way it's turned
out vec3 T, P, N;
flat out float E;
void main() {
  vec3 q = p * at.w;
  q = vec3(q.x * rot.x + q.z * rot.y, q.y, -q.x * rot.y + q.z * rot.x) + at.xyz;
  T = t;
  P = q;
  N = vec3(n.x * rot.x + n.y * rot.y, -n.x * rot.y + n.y * rot.x, n.z);
  E = n.w;
  gl_Position = vp * vec4(q, 1.);
}`,
  `
in vec3 T, P, N;
flat in float E;              // 0 steady, 1 to 3 the lights that flicker, 4 always lit, 5 always lit and seen through fog
uniform sampler2DArray tex;   // the surfaces
uniform sampler2D atlas;      // painted signs
uniform sampler2D live;       // things that change: the camera's picture, the number over the elevator
uniform sampler2D light;      // baked: steady light, and three channels that flicker
uniform highp sampler3D air;  // indoors: the light in every box of air, once for each way a surface can face
uniform vec4 boxes;           // how far one meter is in there, and how many layers, and how tall they are
uniform float half_, bright, flicker, haze;
uniform vec4 flick;
uniform vec3 fog, lamp, shade, eye, tint;
uniform float fogd, clip, still, follow, power;   // still: 1 for the building, and 0 for anything that moves about in it
out vec4 o;
vec4 falling(vec3 q, float face) {
  float y = clamp(q.y / boxes.w, .5, boxes.z - .5);
  vec4 v = textureLod(air, vec3((q.xz + .5) * boxes.xy, (y + face * boxes.z) / (boxes.z * 6.)), 0.);
  return v * v * 4.;
}
void main() {
  if (P.y * clip < -.001) discard;            // only what's above the water is reflected in it
  vec4 c;
  float a;                                    // how much it shines by itself
  if (T.z < -1.5) {
    c = texture(live, T.xy);
    a = 1.;
  } else if (T.z < -.5) {
    c = texture(atlas, T.xy);
    if (c.a < .4) discard;
    a = E > 3.5 ? 1. : .5;
  } else {
    c = texture(tex, T);
    if (c.a < .3) discard;
    a = c.a;
  }
  vec3 b = c.rgb * tint;
  float f = E < .5 ? power : E < 1.5 ? flick.x * power : E < 2.5 ? flick.y * power : E < 3.5 ? flick.z : 1.;
  // in the stacks, the lights follow you
  float near = follow > 0. ? 1. - smoothstep(follow, follow + 5., length(P.xz - eye.xz)) : 1.;
  f *= near;
  float d = length((P - eye) * vec3(1., .6, 1.));
  float mist = (1. - exp(-d * d * fogd)) * (E > 4.5 ? .25 : 1.);
  vec3 col;
  if (boxes.z > 0.) {
    vec3 n = normalize(cross(dFdx(P), dFdy(P)));
    if (dot(n, eye - P) < 0.) n = -n;
    vec3 q = P + n * vec3(half_, boxes.w * .5, half_), w = n * n;
    vec4 e = w.x * falling(q, n.x > 0. ? 0. : 1.) + w.y * falling(q, n.y > 0. ? 2. : 3.) + w.z * falling(q, n.z > 0. ? 4. : 5.);
    vec3 there = (e.rgb * power + e.a * lamp * flicker) * mix(.05, 1., near) + .004;
    vec3 s = pow(b, vec3(2.2));
    col = s * (there * bright + smoothstep(.62, .95, a) * f * 2.6);
    col = mix(col, pow(fog, vec3(2.2)) * haze, mist);
    col = col * (1. + col * .12) / (col * .86 + .62);   // film
    col = pow(col, vec3(1. / 2.2));
  } else {
    vec4 m = texture(light, (P.xz + .5 + N.xy * .22) / 192.);
    float L = m.r * mix(.35, 1., near) * power + (m.g * flick.x * power + m.b * flick.y * power + m.a * flick.z) * near;
    col = b * mix(shade * mix(.2, 1., power), lamp, clamp(L * N.z * 1.25, 0., 1.15));
    col = mix(col, b * 1.12, smoothstep(.62, .95, a) * f);
    col = mix(col, fog, mist);
  }
  o = vec4(col, still);
}`,
];

/** The pool: a reflection, and the tiles at the bottom, both seen through ripples. */
const water = [
  `
in vec3 p;
uniform mat4 vp;
out vec3 P;
out vec4 C;
void main() {
  P = p;
  C = vp * vec4(p, 1.);
  gl_Position = C;
}`,
  `
in vec3 P;
in vec4 C;
uniform sampler2D refl;
uniform sampler2DArray tex;
uniform float time, deep, fogd;
uniform vec3 eye, fog;
out vec4 o;
void main() {
  vec2 r = vec2(
    sin(P.x * 2.1 + time * .9) + sin(P.z * 3.3 - time * .7 + P.x) + .5 * sin(P.x * 7. + P.z * 5. + time * 1.7),
    cos(P.z * 2.4 + time * .8) + sin(P.x * 2.9 + time * .6 - P.z) + .5 * cos(P.z * 8. - P.x * 4. + time * 1.9));
  vec2 uv = C.xy / C.w * .5 + .5;
  vec3 v = normalize(P - eye);
  vec3 above = texture(refl, uv + r * .006).rgb;
  vec2 g = P.xz + v.xz / max(.12, -v.y) * 1.3 + r * .05;
  vec3 below = textureGrad(tex, vec3(g, deep), dFdx(g), dFdy(g)).rgb * (.72 + .1 * (r.x + r.y));
  vec3 c = mix(below, above, mix(.22, .93, pow(1. - max(0., -v.y), 2.2)));
  c += smoothstep(1.7, 2.3, r.x + r.y) * .16;
  float d = length(P - eye);
  o = vec4(mix(c, fog, 1. - exp(-d * d * fogd)), 1.);
}`,
];

/** The sky, where there is one: three colors, and then a sun with bars, stars, clouds, or hills. */
const sky = [
  `
in vec2 p;
out vec2 V;
void main() {
  V = p;
  gl_Position = vec4(p, .9999, 1.);
}`,
  `
in vec2 V;
uniform vec4 view;            // yaw, pitch, and the tangents of half the width and height
uniform vec2 lens;
uniform vec3 a, b, c, land;   // overhead, lower down, at the horizon; and the far hills
uniform float sun, stars, clouds, time;
out vec4 o;
float rnd(vec2 i) {           // goes all the way around without a seam
  i.x = mod(i.x, 32.);
  return fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5);
}
float soft(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(rnd(i), rnd(i + vec2(1, 0)), f.x), mix(rnd(i + vec2(0, 1)), rnd(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 s = (V + lens) * view.zw;
  float ang = atan(s.x) + view.x;
  float h = (s.y * cos(view.y) + sin(view.y)) / sqrt(1. + s.x * s.x);
  vec3 col = mix(b, a, clamp(h * 1.7, 0., 1.));
  col = mix(col, c, exp(-abs(h) * 7.));
  if (sun > 0.) {
    float x = mod(ang + 3.14159, 6.28318) - 3.14159;
    vec2 q = vec2(x, h - .13) / .23;
    float bars = step(0., sin(q.y * 26. + 1.2) + .75 + q.y * 1.4);
    if (length(q) < 1. && h > 0.) col = mix(col, mix(vec3(1., .36, .6), vec3(1., .85, .5), q.y * .5 + .5), q.y > .15 ? 1. : bars);
  }
  if (stars > 0.) {
    vec2 k = vec2(ang, h) * 60.;
    float t = fract(sin(dot(floor(k), vec2(127.1, 311.7))) * 43758.5);
    if (t > .985 && h > .12) col += stars * .55 * step(length(fract(k) - .5), .22) * (.6 + .4 * sin(time * 2. + t * 90.));
  }
  if (clouds > 0. && h > 0.) {
    vec2 q = vec2(ang * 5.09296 + time * .012, h * 15.);
    float n = soft(q) * .55 + soft(q * vec2(2., 2.3) + 7.) * .3 + soft(q * vec2(4., 4.7) + 3.) * .15;
    float body = smoothstep(.5, .64, n + .12 - abs(h - .3) * .55);
    float lit = smoothstep(.45, .85, soft(q + vec2(-.35, .5)) * .5 + n * .6);
    col = mix(col, mix(mix(b, a, .35) * .97, mix(c, vec3(1.), .55), lit), body * clouds);
  }
  if (land.r >= 0.) {
    float ridge = .026 + .017 * sin(ang * 3.) + .011 * sin(ang * 7. + 1.) + .005 * sin(ang * 19.);
    if (h < ridge) col = mix(land, c, clamp(1. - h * 26., 0., .55));
  }
  o = vec4(col, 1.);
}`,
];

/** Last of all: darker corners, fades, and down to the colors in the lookup table, with an 8 by 8 pattern of dots. */
const post = [
  `
in vec2 p;
out vec2 V;
void main() {
  V = p * .5 + .5;
  gl_Position = vec4(p, 0., 1.);
}`,
  `
in vec2 V;
uniform sampler2D src, was;    // now, and in the light there was before
uniform sampler3D lut;
uniform float fade, spread, wash, turned;
uniform vec3 to;
out vec4 o;
float bayer(ivec2 q) {
  int v = 0;
  for (int i = 0; i < 3; i++) {
    int a = (q.x >> i) & 1, b = (q.y >> i) & 1;
    v |= ((a ^ b) << (5 - 2 * i)) | (b << (4 - 2 * i));
  }
  return (float(v) + .5) / 64.;
}
void main() {
  vec4 now = texture(src, V);
  vec3 c = now.rgb;
  if (turned < 1.) {
    vec4 then = texture(was, V);
    if (min(now.a, then.a) > .99) c = mix(then.rgb, c, turned);   // or anything that's moved would be in two places
  }
  vec2 e = V - .5;
  c *= 1. - dot(e, e) * .5;
  c = mix(c, to, fade);
  c = mix(c, vec3(dot(c, vec3(.33))) * vec3(1.02, .96, 1.06) + .03, wash);
  c += (bayer(ivec2(gl_FragCoord.xy)) - .5) * spread;
  o = vec4(texelFetch(lut, ivec3(clamp(c, 0., 1.) * 31. + .5), 0).rgb, 1.);
}`,
];

export const SHADERS = Object.fromEntries(
  Object.entries({ room, water, sky, post }).map(([name, pair]) => [name, pair.map((source) => HEAD + source)]),
);
