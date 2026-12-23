/* =============================================================================
 * figgl.js  —  the match players and the ball, drawn live on the GPU (v413)
 * -----------------------------------------------------------------------------
 * pixelart.js builds every footballer from the same few solids: ellipsoids,
 * tapered capsules and rounded boxes. It used to paint them pixel by pixel into
 * a cached picture for each player x animation frame x angle x size, during the
 * match. Here exactly the same solids (same sizes, same joints, same kit) go to
 * WebGL as instances instead:
 *   - nothing is baked while you play, so no hitches;
 *   - poses and turning are continuous and blend into each other;
 *   - each player has one texture page (shirt, number, face, hair) painted once;
 *   - cloth, skin, hair and boots each get their own shading;
 *   - shadows are the real moving silhouette, and the ball is a real sphere.
 * Drawing only: it never touches the simulation. Without WebGL2 (or with
 * localStorage rut_figgl = '0') engine.js falls back to the painted sprites.
 * ========================================================================== */
window.RUT = window.RUT || {};
(function () {
  'use strict';
  const F = 24, MAXI = 5200, MAXP = 48, PW = 512, PH = 320, LAYERS = 34;
  let S = null, dead = false;
  try { dead = localStorage.getItem('rut_figgl') === '0'; } catch (e) { /* keep on */ }

  /** True when the browser has no real GPU behind WebGL (it is emulated on the processor): everything then runs at a smaller size. */
  let soft = null;
  function software() {
    if (soft !== null) return soft; soft = false;
    try { const g = document.createElement('canvas').getContext('webgl2'); if (g) { const e = g.getExtension('WEBGL_debug_renderer_info'); soft = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER))); const l = g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); } } catch (e) { /* assume a GPU */ }
    return soft;
  }

  const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aP;      // sphere: direction + which end | box: corner sign xy, corner normal zw
layout(location=1) in vec3 aQ;      // box: end, bevel fraction, cap centre
layout(location=2) in vec4 i0;      // a.xyz, kind
layout(location=3) in vec4 i1;      // b.xyz, figure
layout(location=4) in vec4 i2;      // radii, bevel, yaw
layout(location=5) in vec4 i3;      // colour, material
layout(location=6) in vec4 i4;      // tile
layout(location=7) in vec4 i5;      // layer, pitch, skin, bump seed
uniform vec4 uP[${MAXP}];           // screen x, y, px per unit, depth slab
uniform vec4 uQ[${MAXP}];           // roll, offset x, offset y, highlight
uniform vec4 uW[${MAXP}];           // v419: the whole body tipped over sideways (a keeper's dive): facing angle, how far over, hip height, lift
uniform vec2 uSize; uniform float uN, uMode, uLine, uTilt;
out vec3 vL, vN, vCol; out vec2 vBox; flat out vec4 vTile; flat out vec4 vM; flat out vec3 vD; out float vT;
vec3 skull(vec3 l, vec3 q){ float jaw = 1. - smoothstep(-.95, .05, l.y), f = smoothstep(-.2, .8, l.z), lo = 1. - smoothstep(-.95, -.45, l.y), lp = 1. - smoothstep(-.95, -.35, l.y), cor = exp(-pow((l.y + .62) / .36, 2.)), crown = exp(-pow((l.y - .62) / .3, 2.));
  return vec3(l.x * (.92 - (.16 - .05 * q.x) * jaw + (.085 + .07 * q.x) * cor - .1 * max(0., q.y) * lp + .05 * crown + .045 * (1. - smoothstep(0., .45, abs(l.y + .12))) * f - .035 * q.z), l.y * (l.y < 0. ? 1.11 + .07 * q.z + .02 * max(0., q.y) : 1.01 + .03 * q.z), l.z * (l.z < 0. ? 1.03 - .3 * jaw : .95 - .08 * jaw) + (.09 + .02 * q.x) * lo * f); }
vec3 back(vec3 l, float ch, float sh, float cp, float sp){ float y = l.y * cp - l.z * sp, z = l.y * sp + l.z * cp; return vec3(l.x * ch + z * sh, y, -l.x * sh + z * ch); }
void main(){
  int pi = int(i1.w + .5); vec4 p = uP[pi], q = uQ[pi];
  vec3 a = i0.xyz, b = i1.xyz, P, N; float grow = uMode == 1. ? uLine / p.z : uMode == 3. ? (uLine + q.w * 1.7) / p.z : 0.;
  vL = vec3(0.); vBox = vec2(1.); vT = 0.; float hq = abs(i5.w) - 1.; vec3 HQ = hq < 0. ? vec3(0.) : (vec3(mod(hq, 16.), mod(floor(hq / 16.), 16.), floor(hq / 256.)) - 8.) / 7.;      // v457: his own skull
  if (i0.w < .5) {
    vec3 r = vec3(i2.x, i2.y, i2.x); P = a + aP.xyz * (r + grow); N = normalize(aP.xyz / r);
    float ch = cos(i2.w), sh = sin(i2.w), cp = cos(i5.y), sp = sin(i5.y); vec3 n = aP.xyz;
    float lx = n.x * ch - n.z * sh, lz = n.x * sh + n.z * ch; vL = vec3(lx, n.y * cp + lz * sp, -n.y * sp + lz * cp);
    if (i5.z < -.5) {                                                            // the hair cap: thick on top, tapering into the skin at the hairline (same formula as thick() in pixelart.js)
      vec3 l = vL, H = b; float hl = l.z > 0. ? mix(H.y, H.z, l.z) : mix(H.y, H.x, -l.z), h = l.y - hl; vec4 k = i3;
      float t = .12 + k.x * smoothstep(0., .55, h) * mix(k.y, 1., smoothstep(.1, .95, l.y)) + k.z * smoothstep(.2, .75, l.z) * smoothstep(.35, .7, l.y) + i2.z * smoothstep(.2, .8, -l.z) * smoothstep(-.5, .2, h);
      P = a + back(skull(vL, HQ) * r + vL * (t + grow), ch, sh, cp, sp); }
    if (i5.w > .5) {                                                             // the head: a skull, turned with the face; its normal from two small steps along the surface
      vec3 l = normalize(vL), t1 = normalize(cross(l, abs(l.y) > .9 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), t2 = cross(l, t1); vec3 s0 = skull(l, HQ) * r, d1 = skull(normalize(l + t1 * .06), HQ) * r - s0, d2 = skull(normalize(l + t2 * .06), HQ) * r - s0, g = normalize(cross(d1, d2)); if (dot(g, l) < 0.) g = -g;
      P = a + back(s0 + l * grow, ch, sh, cp, sp); N = back(g, ch, sh, cp, sp); }
  } else if (i0.w < 1.5) {
    vec3 ax = b - a; float l = length(ax); ax = l > 1e-3 ? ax / l : vec3(0., 1., 0.);
    vec3 up = abs(ax.y) > .985 ? vec3(0., 0., 1.) : vec3(0., 1., 0.), sd = normalize(cross(ax, up)), u2 = cross(sd, ax);
    N = sd * aP.x + ax * aP.y + u2 * aP.z; P = mix(a, b, aP.w) + N * (mix(i2.x, i2.y, aP.w) + grow); vL = vec3(aP.x, aP.z, aP.y); vT = aP.w;
  } else {
    vec3 ax = b - a; float l = max(length(ax), 1e-3); ax /= l;
    float c = cos(i2.w), s = sin(i2.w); vec3 X = vec3(c, 0., -s), Z = vec3(s, 0., c), X2 = X - ax * dot(X, ax), Z2 = Z - ax * dot(Z, ax);
    if (dot(Z2, Z2) > dot(X2, X2)) { Z2 = normalize(Z2); X2 = cross(ax, Z2); if (dot(X2, X) < 0.) X2 = -X2; }
    else { X2 = normalize(X2); Z2 = cross(X2, ax); if (dot(Z2, Z) < 0.) Z2 = -Z2; }
    float rr = min(i2.x, i2.y) * .4, e = aQ.y * i2.z, k = i2.z > 0. ? 1. - aQ.y : 0., f = sqrt(1. - k * k * .6) * (1. - aQ.z);
    vec2 cs = (aP.xy * (i2.xy - rr) + aP.zw * rr) * f; float t = aQ.x < .5 ? e / l : 1. - e / l;
    float en = (aQ.x < .5 ? -1. : 1.) * (aQ.z > .5 ? 1. : k * .8);
    N = normalize((X2 * aP.z + Z2 * aP.w) * (1. - aQ.z) + ax * en);
    P = mix(a, b, t) + X2 * cs.x + Z2 * cs.y + N * grow; vL = vec3(cs, t); vBox = i2.xy; vT = t;
  }
  vec3 O = P; vec4 w = uW[pi];
  if (w.y != 0.) { vec3 F = vec3(sin(w.x), 0., cos(w.x)), L = vec3(cos(w.x), 0., -sin(w.x)); float cw = cos(w.y), sw = sin(w.y), l = dot(P, L), f = dot(P, F), y = P.y - w.z; P = F * f + L * (l * cw + y * sw - 10. * sw); P.y = y * cw - l * sw + w.z + w.w; l = dot(N, L); f = dot(N, F); y = N.y; N = F * f + L * (l * cw + y * sw); N.y = y * cw - l * sw; }
  float cr = cos(q.x), sr = sin(q.x); P.xy = vec2(P.x * cr - P.y * sr, P.x * sr + P.y * cr) + q.yz; N.xy = vec2(N.x * cr - N.y * sr, N.x * sr + N.y * cr);
  float ct = cos(uTilt), st = sin(uTilt); if (uMode != 2. && i3.w < 8.5) { P.yz = vec2(P.y * ct - P.z * st, P.z * ct + P.y * st); N.yz = vec2(N.y * ct - N.z * st, N.z * ct + N.y * st); }   // looked down on from the match camera: shoulders, chest and head tops show as he turns
  if (uMode == 1.) P.z -= i3.w > 8.5 ? 1.2 : 3.4;
  if (uMode == 3.) { P.z = -43.; if (q.w < .02) P.xy = vec2(1e5); }      // v420: the man a pass is going to: a white line behind his whole body, so only its rim shows
  float z = (p.w + .5 - clamp(P.z, -44., 44.) / 90.) / uN;
  if (uMode == 2.) { float h = max(P.y, 0.); P.xy = vec2(P.x + h * .34 + .8, -P.z * .34 + h * .13); z = .9999; }   // flattened on the turf, falling away from the floodlights
  if (uMode == 2. && i3.w > 8.5) P.xy = vec2(1e5);      // the ball's shadow is drawn by engine.js
  vec2 sc = p.xy + vec2(P.x, -P.y) * p.z;
  gl_Position = vec4(sc.x / uSize.x * 2. - 1., 1. - sc.y / uSize.y * 2., z * 2. - 1., 1.);
  vN = N; vCol = i5.z < -.5 ? vec3(.12) : i3.rgb; vTile = i4; vM = vec4(i3.w, i5.x, i5.z, i0.w); vD = vec3(p.z, i2.x, q.w); 
}`;
  const FS = `#version 300 es
precision highp float; precision highp sampler2DArray;
in vec3 vL, vN, vCol; in vec2 vBox; flat in vec4 vTile; flat in vec4 vM; flat in vec3 vD; in float vT;
uniform sampler2DArray uTex; uniform float uMode; uniform mat3 uBall;
out vec4 o;
const vec3 LD = vec3(-.6028, .6229, .5023);
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1., 0.)), f.x), mix(h2(i + vec2(0., 1.)), h2(i + vec2(1., 1.)), f.x), f.y); }
vec3 grade(vec3 c){ c = c / (1. + .09 * c * c); c = (c - .5) * 1.08 + .5; float g = dot(c, vec3(.299, .587, .114)); return clamp(mix(vec3(g), c, 1.16), 0., 1.); }
vec3 ball(vec3 n){
  vec3 q = transpose(uBall) * vec3(n.x, n.z, -n.y); float m1 = -9., m2 = -9., pent = 0.; vec3 pc = q;     // the nearest and second nearest panel of a 32-panel ball
  const float G = 1.618034;
  for (int i = 0; i < 12; i++) { float s1 = (i & 1) == 0 ? 1. : -1., s2 = (i & 2) == 0 ? 1. : -1.; int g = i / 4; vec3 v = vec3(0., s1, s2 * G); v = g == 0 ? v : g == 1 ? v.zxy : v.yzx; float d = dot(q, v) / 1.902113 / 2.3274; if (d > m1) { m2 = m1; m1 = d; pent = 1.; pc = v / 1.902113; } else if (d > m2) m2 = d; }
  for (int i = 0; i < 20; i++) { vec3 v; if (i < 8) v = vec3((i & 1) == 0 ? 1. : -1., (i & 2) == 0 ? 1. : -1., (i & 4) == 0 ? 1. : -1.);
    else { int j = i - 8; float s1 = (j & 1) == 0 ? 1. : -1., s2 = (j & 2) == 0 ? 1. : -1.; int g = j / 4; v = vec3(0., s1 * G, s2 / G); v = g == 0 ? v : g == 1 ? v.zxy : v.yzx; }
    float d = dot(q, v) / 1.7320508 / 2.2673; if (d > m1) { m2 = m1; m1 = d; pent = 0.; pc = v / 1.7320508; } else if (d > m2) m2 = d; }
  float gap = (m1 - m2) * 2.3, seam = 1. - smoothstep(.0, .035, gap), trim = pent * (1. - smoothstep(.06, .1, gap));
  vec3 c = mix(vec3(.985, .985, 1.), vec3(.09, .17, .5), pent); c = mix(c, vec3(.95, .72, .2), trim);
  c *= .97 + .05 * ns(q.xy * 40. + q.z * 31.); c = mix(c, vec3(.12, .13, .2), seam * .85); c *= 1. - .1 * (1. - smoothstep(.03, .16, gap));
  vec3 w = uBall * normalize(q + (q - pc) * (.35 + .9 * seam)); n = normalize(vec3(w.x, -w.z, w.y));     // every panel is slightly domed and dips into its seam
  float d = dot(n, LD), rim = pow(1. - max(n.z, 0.), 3.), sp = pow(max(dot(reflect(-LD, n), vec3(0., 0., 1.)), 0.), 40.);
  c *= .36 + .8 * smoothstep(-.5, .82, d); c += vec3(.05, .12, .02) * max(-n.y, 0.); c += sp * .75 * (1. - seam); c *= 1. - .5 * rim;      // v455: deeper light and shade, so it reads as a sphere at any size
  return c;
}
void main(){
  if (uMode == 2.) { o = vec4(0., 0., 0., .36); return; }
  if (vM.z < -.5) {                                                            // the hair cap: open below the hairline
    if (vN.z < 0.) discard; vec3 k = normalize(vL); vec2 u = clamp(vec2((k.x * .485 + .5) * .5 + (k.z >= 0. ? 0. : .5), .5 - k.y * .485), .004, .996);
    if (textureLod(uTex, vec3(vTile.xy + u * vTile.zw, vM.y), 0.).a > .5) discard; }
  if (uMode == 1.) { vec3 c = vCol * .16 + vec3(.03, .025, .06); o = vec4(c, 1.); return; }
  if (uMode == 3.) { o = vec4(1.); return; }
  vec3 n = normalize(vN), c = vCol; float mat = floor(vM.x + .5), skin = vM.z, px = vD.x;
  if (mat == 9.) { o = vec4(clamp(ball(n), 0., 1.), 1.); return; }
  vec2 uv = vec2(0.); vec3 L = vL;
  if (vM.w < .5) { L = normalize(L); }
  if (vTile.z > 0.) {
    float tw;
    if (vM.w < .5) { float bk = L.z >= 0. ? 0. : .5; uv = vec2((L.x * .485 + .5) * .5 + bk, .5 - L.y * .485); tw = .25; }
    else if (vM.w < 1.5) { uv = vec2(atan(L.y, L.x) / 6.2831853 + .5, vT); tw = .3; }
    else { vec2 p = L.xy / vBox; float m = max(max(abs(p.x), abs(p.y)), 1e-3); p /= m;
      uv.x = p.y >= .9999 ? (p.x * .5 + .5) * .375 : p.x >= .9999 ? .375 + (.5 - p.y * .5) * .125 : p.y <= -.9999 ? .5 + (.5 - p.x * .5) * .375 : .875 + (p.y * .5 + .5) * .125; uv.y = vT; tw = .19; }
    vec2 ts = vTile.zw * vec2(${PW}., ${PH}.); uv = clamp(uv, 1. / ts, 1. - 1. / ts);
    float lod = clamp(log2(ts.x * tw / (vD.y * px)) - .75, 0., 3.);
    vec4 t = textureLod(uTex, vec3(vTile.xy + uv * vTile.zw, vM.y), lod); c = t.rgb; c = clamp(c + (c - textureLod(uTex, vec3(vTile.xy + uv * vTile.zw, vM.y), lod + 1.5).rgb) * .6, 0., 1.);       // v418: crisp eyes, numbers, stripes and badges
    skin = vM.z < -.5 ? 0. : t.a;      // v457: this line was lost in the comment above it, so faces were lit like cloth, with folds
  }
  float fine = smoothstep(.9, 2.2, px), mid = smoothstep(.35, .85, px);      // fine surface detail fades in as the player gets bigger on screen
  float gloss = .06, pw = 10., tex = 1.;
  bool hair = mat >= 3. && mat <= 5.;
  if (hair && skin < .5) {                                                     // hair: strands fan out from the crown, curls are small clumps, locs run down
    float a = atan(L.x, L.z + .15), ph = acos(clamp(L.y, -1., 1.)), st;
    if (vM.w > .5) st = ns(vec2(atan(L.y, L.x) * 2.5 + vCol.r * 90., vT * .7));
    else if (mat == 3.) st = .62 * ns(vec2(a * 9. + sin(ph * 5.) * .8, ph * 2.2)) + .38 * ns(vec2(a * 23., ph * 5.));
    else if (mat == 4.) { vec3 k = L * 8.5; st = ns(k.xy + k.z * 1.7) * .55 + ns(k.yz * 1.9 - k.x) * .45; }
    else st = .5 + .5 * sin(a * 13. + sin(ph * 9.) * .5);
    float amt = mix(.32, .72, mid); tex = 1. + (st - .5) * amt; n = normalize(n + vec3((st - .5) * .5, (st - .5) * .35, 0.) * mid);
    float band = exp(-pow((n.y * .8 - n.x * .45 - .62) * 4.2, 2.));           // the soft ring of light across the top of the head
    c += (c * .55 + .035) * band * (.35 + st) * (mat == 3. ? .8 : .3); gloss = .03;
  } else if (skin > .5) {
    float f = ns(L.xy * 5. + L.z * 3.); tex = 1. + (f - .5) * .06 * mid; gloss = .13; pw = 13.;
  } else if (mat == 2.) { gloss = .42; pw = 26.; }
  else if (vM.w < .5) { gloss = .04; }                                          // beard, brows and lips: no folds
  else {                                                                       // kit: soft folds that follow the body, a knit you can see up close
    vec2 k = vM.w < .5 ? L.xy * 4. : vec2(L.x + L.y * .7, vT * 9.);
    float fo = ns(vec2(k.x * .55 + k.y * .5, k.y * .42 - k.x * .2) + vM.y * 3.7) - .5; n = normalize(n + vec3(fo * .6, -fo * .42, 0.) * mid);
    float kn = sin((L.x - L.y) * 9.) * sin(k.y * 9.); tex = 1. + fo * .15 + kn * .05 * fine; gloss = .05;
  }
  float d = dot(n, LD), hf = d * .5 + .5;
  float ramp = .46 * smoothstep(-.35, .75, d) + .3 * smoothstep(.12, .3, d) + .24 * smoothstep(-.32, -.1, d);    // soft light with a hint of the cartoon steps
  vec3 sh = skin > .5 ? vec3(.74, .55, .52) : vec3(.56, .58, .72);              // skin shadows stay warm, cloth shadows go cool
  vec3 r = c * tex * mix(sh, vec3(1.03, 1.015, .98), ramp);
  r += c * vec3(.05, .13, .03) * max(-n.y, 0.);                                // light bounced off the grass
  float fr = pow(1. - clamp(n.z, 0., 1.), 2.6); r += (c * .35 + .07) * fr * smoothstep(-.1, .7, dot(n, normalize(vec3(-.55, .8, -.2)))) * .85;   // floodlight rim
  r += pow(max(dot(reflect(-LD, n), vec3(0., 0., 1.)), 0.), pw) * gloss;
  o = vec4(grade(r), 1.);
}`;

  /** Unit sphere split at its equator so it can stretch into a capsule: xyz = direction, w = end (0 = a, 1 = b). */
  function sphere(seg, half) {
    const v = [], ix = [], rows = [];
    for (let e = 0; e < 2; e++) for (let j = 0; j <= half; j++) { const th = e ? j / half * Math.PI / 2 : -Math.PI / 2 + j / half * Math.PI / 2; rows.push(v.length / 4); for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; v.push(Math.cos(th) * Math.cos(a), Math.sin(th), Math.cos(th) * Math.sin(a), e); } }
    for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < seg; i++) { const p = rows[r] + i, q = rows[r + 1] + i; ix.push(p, q, p + 1, p + 1, q, q + 1); }
    return { v: new Float32Array(v), w: null, ix: new Uint16Array(ix) };
  }
  function box(cs) {
    const v = [], w = [], ix = [], ring = [];
    const C = [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]], R = [[0, 0, 1], [0, 0, 0], [0, 0.4, 0], [0, 1, 0], [1, 1, 0], [1, 0.4, 0], [1, 0, 0], [1, 0, 1]], n = 4 * (cs + 1);
    R.forEach(q => { ring.push(v.length / 4); C.forEach(([x, z, k]) => { for (let i = 0; i <= cs; i++) { const th = (k + i / cs) * Math.PI / 2; v.push(x, z, Math.cos(th), Math.sin(th)); w.push(q[0], q[1], q[2]); } }); });
    for (let r = 0; r < R.length - 1; r++) for (let i = 0; i < n; i++) { const p = ring[r] + i, p1 = ring[r] + (i + 1) % n, q = ring[r + 1] + i, q1 = ring[r + 1] + (i + 1) % n; ix.push(p, q, p1, p1, q, q1); }
    return { v: new Float32Array(v), w: new Float32Array(w), ix: new Uint16Array(ix) };
  }

  function init() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 16;
    const gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: !software(), depth: true, stencil: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    const U = {}; ['uP', 'uQ', 'uW', 'uSize', 'uN', 'uMode', 'uLine', 'uTilt', 'uTex', 'uBall'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
    const mesh = m => {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      if (m.w) { const c = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, c); gl.bufferData(gl.ARRAY_BUFFER, m.w, gl.STATIC_DRAW); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0); }
      const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.ix, gl.STATIC_DRAW);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
      for (let k = 0; k < 6; k++) { gl.enableVertexAttribArray(2 + k); gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, F * 4, k * 16); gl.vertexAttribDivisor(2 + k, 1); }
      return { vao, ib, n: m.ix.length, data: new Float32Array(1024 * F), c: 0 };
    };
    const B = [mesh(sphere(10, 4)), mesh(sphere(24, 10)), mesh(box(2)), mesh(sphere(6, 2)), mesh(sphere(6, 2)), mesh(box(1))];   // near limbs, close-ups and heads, boxes, far limbs, and small details (locks, fingers) that need no outline or shadow of their own
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 4, gl.RGBA8, PW, PH, LAYERS);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); S = null; });
    return { cv, gl, pr, U, B, tex, looks: new Map(), free: Array.from({ length: LAYERS }, (_, i) => i), P: new Float32Array(MAXP * 4), Q: new Float32Array(MAXP * 4), W: new Float32Array(MAXP * 4), np: 0, ballM: new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), tick: 0, baked: 0 };
  }

  // ---- one texture page per player, painted once ------------------------------------------------
  const hx = {}, rgb = h => hx[h] || (hx[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
  const HAIRMAT = { afro: 4, curly: 4, curlfade: 4, dreads: 5 };
  function perim(u) { return u < 0.375 ? [u / 0.375 * 2 - 1, 1] : u < 0.5 ? [1, 1 - (u - 0.375) / 0.125 * 2] : u < 0.875 ? [1 - (u - 0.5) / 0.375 * 2, -1] : [-1, (u - 0.875) / 0.125 * 2 - 1]; }
  function paint(L) {
    const PA = RUT.PixelArt, prims = [], face = [[], []];
    PA.trace(L, { bake: true, prim: (k, a) => prims.push([k, a]), face: (x, y, h) => face[0].push([x, y, h]) }, 'idle_st', 0.1, 0);
    PA.trace(L, { bake: true, prim: () => {}, face: (x, y, h) => face[1].push([x, y, h]) }, 'up', 0.25, 0);
    const img = new Uint8Array(PW * PH * 4), big = [[0, 0], [256, 0], [0, 128]], small = [], shellAt = [256, 128];
    for (let y = 128; y < 256; y += 32) for (let x = y < 192 ? 384 : 256; x < 512; x += 64) small.push([x, y]);
    for (let y = 256; y < 320; y += 32) for (let x = 0; x < 512; x += 64) small.push([x, y]);
    const skins = new Set([L.skin, L.skinL, L.skinD, PA.shade(L.skin, -0.12), PA.shade(L.skin, -0.1), PA.shade(L.skin, -0.2)]), boots = new Set([L.boots, L.bootsL, L.bootsD]);
    const fill = (x0, y0, w, h, fn, cut) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c0 = fn((x + 0.5) / w, (y + 0.5) / h), c = c0 || L.hair, r = rgb(c), o = ((y0 + y) * PW + x0 + x) * 4; img[o] = r[0]; img[o + 1] = r[1]; img[o + 2] = r[2]; img[o + 3] = cut ? (c0 ? 0 : 255) : skins.has(c) ? 255 : 0; } };
    const out = prims.map(([k, a]) => {
      const id = a.id, col = a.col, at = k === 0
        ? (u, v) => { const bk = u >= 0.5, x = ((bk ? u - 0.5 : u) * 2 - 0.5) / 0.485, y = (0.5 - v) / 0.485, d = x * x + y * y, m = d > 0.999 ? Math.sqrt(0.999 / d) : 1; return col({ x: x * m, y: y * m, z: (bk ? -1 : 1) * Math.sqrt(Math.max(0, 1 - Math.min(d, 0.999))) }); }
        : k === 1 ? (u, v) => { const ph = (u - 0.5) * Math.PI * 2; return col(v, { x: Math.cos(ph), y: Math.sin(ph), z: 0 }); }
          : (u, v) => { const p = perim(u); return col(p[0] * a.r1 * 0.985, p[1] * a.r2 * 0.985, v); };
      let first = null, flat = true; for (let i = 0; i < 24 && flat; i++) for (let j = 0; j < 24; j++) { const c = at((i + 0.5) / 24, (j + 0.5) / 24); if (first === null) first = c; else if (c !== first) { flat = false; break; } }
      const hairy = id === 8 && first !== L.band, HM = L.cut ? ({ cornrows: 5, locs: 5, twists: 5, curly: 4, curlfade: 4, curlfringe: 4, afro: 4 }[L.cut] || 3) : (HAIRMAT[L.style] || 3), mat = hairy ? HM : id === 7 ? HM : boots.has(first) || false ? 2 : 1;
      const head = a.head === 1, q = { c: rgb(first || L.hair).map(v => v / 255), mat, skin: skins.has(first) ? 1 : 0, t: [0, 0, 0, 0], t2: null };
      if (flat && !head) return q;
      const torso = k === 2 && id === 1 && a.r3 > 1.5, slot = head || torso ? big.shift() : a.shell ? shellAt : small.shift(), w = head || torso ? 256 : a.shell ? 128 : 64, h = head || torso ? 128 : a.shell ? 64 : 32;
      if (!slot) return q;
      fill(slot[0], slot[1], w, h, at, a.shell); if (a.shell) q.skin = -1; q.t = [slot[0] / PW, slot[1] / PH, w / PW, h / PH];
      if (head) {
        const s2 = big.shift(); fill(s2[0], s2[1], w, h, at); q.t2 = [s2[0] / PW, s2[1] / PH, w / PW, h / PH];
        const Q = 4, FN = 128 * Q; [slot, s2].forEach((s, i) => { const fine = new Int32Array(FN * FN).fill(-1); face[i].forEach(([x, y, c]) => { const X = Math.floor((x * 0.485 + 0.5) * FN), Y = Math.floor((0.5 - y * 0.485) * FN), v = parseInt(c.slice(1), 16); for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) if (X + a >= 0 && Y + b >= 0 && X + a < FN && Y + b < FN) fine[(Y + b) * FN + X + a] = v; });
          for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { let n = 0, r = 0, g = 0, b = 0; for (let v = 0; v < Q; v++) for (let u = 0; u < Q; u++) { const c = fine[(y * Q + v) * FN + x * Q + u]; if (c < 0) continue; n++; r += c >> 16; g += (c >> 8) & 255; b += c & 255; } if (!n) continue; const o = ((s[1] + y) * PW + s[0] + x) * 4, k = n / (Q * Q); img[o] = img[o] * (1 - k) + r / n * k; img[o + 1] = img[o + 1] * (1 - k) + g / n * k; img[o + 2] = img[o + 2] * (1 - k) + b / n * k; if (k > 0.5) img[o + 3] = 255; } });
      }
      return q;
    });
    return { img, out };
  }
  function pageFor(L) {
    let g = S.looks.get(L.key); if (g) { g.used = S.tick; return g; }
    if (S.baked >= 2) return null;                                             // two new players a frame at most: the rest wait a moment as sprites
    S.baked++;
    let layer = S.free.pop();
    if (layer == null) { let old = null; S.looks.forEach((v, k) => { if (!old || v.used < old[1].used) old = [k, v]; }); if (old[1].used >= S.tick - 1) return null; S.looks.delete(old[0]); layer = old[1].layer; }
    const p = paint(L), gl = S.gl; gl.bindTexture(gl.TEXTURE_2D_ARRAY, S.tex);
    let im = p.img, w = PW, h = PH;                                            // mip levels by hand: only this page, not the whole array
    for (let l = 0; l < 4; l++) {
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, l, 0, 0, layer, w, h, 1, gl.RGBA, gl.UNSIGNED_BYTE, im);
      const nw = w >> 1, nh = h >> 1, n = new Uint8Array(nw * nh * 4); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) for (let k = 0; k < 4; k++) { const i = (y * 2 * w + x * 2) * 4 + k; n[(y * nw + x) * 4 + k] = (im[i] + im[i + 4] + im[i + w * 4] + im[i + w * 4 + 4] + 2) >> 2; } im = n; w = nw; h = nh;
    }
    g = { layer, prims: p.out, used: S.tick }; S.looks.set(L.key, g); return g;
  }

  // ---- a frame ------------------------------------------------------------------------------------
  const push = (m, a, b, kind, pi, r1, r2, r3, yaw, c, mat, t, layer, pitch, skin, sq) => {
    if ((m.c + 1) * F > m.data.length) { if (m.c >= MAXI) return; const d = new Float32Array(m.data.length * 2); d.set(m.data); m.data = d; }
    const d = m.data; let o = m.c++ * F;
    d[o++] = a.x; d[o++] = a.y; d[o++] = a.z; d[o++] = kind; d[o++] = b.x; d[o++] = b.y; d[o++] = b.z; d[o++] = pi; d[o++] = r1; d[o++] = r2; d[o++] = r3; d[o++] = yaw;
    d[o++] = c[0]; d[o++] = c[1]; d[o++] = c[2]; d[o++] = mat; d[o++] = t[0]; d[o++] = t[1]; d[o++] = t[2]; d[o++] = t[3]; d[o++] = layer; d[o++] = pitch; d[o++] = skin; d[o++] = sq || 0;
  };
  const slot = (x, y, s, slab, roll, ox, oy, hl) => { const i = S.np++, P = S.P, Q = S.Q; P[i * 4] = x; P[i * 4 + 1] = y; P[i * 4 + 2] = s; P[i * 4 + 3] = slab; Q[i * 4] = roll; Q[i * 4 + 1] = ox; Q[i * 4 + 2] = oy; Q[i * 4 + 3] = hl; S.W[i * 4 + 1] = 0; if (hl > 0.02) S.hl = 1; return i; };

  RUT.FigGL = {
    /** Start a frame of w x h device pixels. False when the GPU path is not available. */
    begin(w, h) {
      if (dead) return false;
      if (!S) { try { S = init(); } catch (e) { if (window.console) console.warn('GPU players unavailable, using sprites', e); S = null; } if (!S) { dead = true; return false; } }
      if (S.cv.width !== w || S.cv.height !== h) { S.cv.width = w; S.cv.height = h; }
      S.np = 0; S.hl = 0; S.tick++; S.baked = 0; S.B.forEach(b => { b.c = 0; }); return true;
    },
    /** One footballer at feet (x, y) in device pixels, s = pixels per body unit, depth = 0 for the nearest. False: not ready yet, draw the sprite. */
    figure(L, pose, yaw, x, y, s, depth, o) {
      if (S.np >= MAXP) return false;
      const g = pageFor(L); if (!g) return false;
      const pi = slot(x, y, s, depth, o && o.roll || 0, o && o.ox || 0, o && o.oy || 0, o && o.hl || 0), pr = g.prims, open = !!(o && o.open); let i = 0; if (o && o.dive) { const w = o.dive; for (let j = 0; j < 4; j++) S.W[pi * 4 + j] = w[j]; }
      RUT.PixelArt.trace(L, { bake: false, prim: (k, a) => {
        const q = pr[i++]; if (!q) return; if (a.shell) { const h = a.hl, s4 = a.hs; push(S.B[s > 1.4 ? 1 : 0], a.a, { x: h[0], y: h[1], z: h[2] }, 0, pi, a.r1, a.r2, s4[3], a.yaw, s4, q.mat, q.t, g.layer, a.pitch, -1, a.sk ? -a.sk : 0); return; }
        const R = Math.max(a.r1, a.r2) * s; const small = Math.max(a.r1, a.r2) < 1.7; if (R < (small ? 1.05 : 0.6)) return;     // what would be smaller than a pixel is skipped
        push(k === 2 ? (small && s < 5 ? S.B[5] : S.B[2]) : small && s < 5 ? S.B[4] : S.B[a.head && s > 1.4 || R > 9 ? 1 : R > 3.4 ? 0 : 3], a.a, a.b || a.a, k, pi, a.r1, a.r2, a.r3 || 0, a.yaw || 0, q.c, q.mat, open && q.t2 ? q.t2 : q.t, g.layer, a.pitch || 0, q.skin, a.head ? (L.hq ? L.hq.e : 1) : 0);
      } }, null, 0, yaw, pose);
      return true;
    },
    ball(x, y, r, depth, M, z) { const pi = slot(x, y, r, depth, 0, 0, 0, 0), O = { x: 0, y: 0, z: z || 0 }; for (let i = 0; i < 9; i++) S.ballM[i] = M[i]; push(S.B[1], O, O, 0, pi, 1, 1, 0, 0, [1, 1, 1], 9, [0, 0, 0, 0], 0, 0, 0); },
    /** Draw everything handed in since begin(): shadows, outlines, bodies. Returns the canvas. */
    end(n, tilt) {
      const { gl, U, B, cv } = S;
      gl.viewport(0, 0, cv.width, cv.height); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.CULL_FACE); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.useProgram(S.pr); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, S.tex); gl.uniform1i(U.uTex, 0);
      gl.uniform4fv(U.uP, S.P); gl.uniform4fv(U.uQ, S.Q); gl.uniform4fv(U.uW, S.W); gl.uniform2f(U.uSize, cv.width, cv.height); gl.uniform1f(U.uTilt, tilt || 0); gl.uniform1f(U.uN, Math.max(1, n)); gl.uniform1f(U.uLine, Math.max(0.75, cv.height / 900)); gl.uniformMatrix3fv(U.uBall, false, S.ballM);
      B.forEach(b => { if (!b.c) return; gl.bindBuffer(gl.ARRAY_BUFFER, b.ib); gl.bufferData(gl.ARRAY_BUFFER, b.data.subarray(0, b.c * F), gl.DYNAMIC_DRAW); });
      (S.hl ? [2, 0, 1, 3] : [2, 0, 1]).forEach(m => { gl.uniform1f(U.uMode, m); if (m === 2) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else gl.disable(gl.BLEND); B.forEach((b, i) => { if (!b.c || (i >= 4 && m)) return; gl.bindVertexArray(b.vao); gl.drawElementsInstanced(gl.TRIANGLES, b.n, gl.UNSIGNED_SHORT, 0, b.c); }); });
      gl.bindVertexArray(null); return cv;
    },
    ready: () => !dead, software, off: () => { dead = true; }, on: () => { dead = false; }, stats: () => S && { figures: S.np, solids: S.B.map(b => b.c), pages: S.looks.size },
  };
})();
