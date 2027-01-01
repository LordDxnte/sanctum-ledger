/* The 3D scene behind the header: a sun and moon, with a different world for each oath.
   Plain WebGL 2, no libraries. Returns null where WebGL 2 is missing, and the page
   then falls back to its CSS eclipse. */
(function () {
  const COMMON = `#version 300 es
  precision highp float;
  uniform vec2 uSize, uSun, uMouse;
  uniform float uScale, uR, uGround, uTime, uCover, uOver, uFlare;
  uniform vec3 uDark, uMid, uHot;
  out vec4 outColor;

  float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float noise(vec3 x) {
    vec3 i = floor(x), f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; }
    return v / 0.9375;
  }
  vec3 heat(float h) { return h < 0.5 ? mix(uDark, uMid, h * 2.0) : mix(uMid, uHot, h * 2.0 - 1.0); }
  vec3 spin(vec3 n, float a) { float c = cos(a), s = sin(a); return vec3(c * n.x + s * n.z, n.y, c * n.z - s * n.x); }
  void over(inout vec4 c, vec3 col, float a) { c = vec4(mix(c.rgb, col, a), mix(c.a, 1.0, a)); }
  `;

  // Each world supplies sky() behind the sun, surface() for its skin, and front() for what stands before it
  const MAIN = `
  void corona(inout vec4 c, vec2 p, float r) {
    if (r > 5.0) return;
    vec2 d = p / max(r, 0.001);
    float power = 0.7 + 0.5 * uCover + uFlare;
    float tongues = fbm(vec3(d * 2.6, r * 1.7 - uTime * 0.55)) * 0.65 + fbm(vec3(d * 6.0, r * 3.0 - uTime * 0.9)) * 0.45;
    float flame = smoothstep(0.0, 0.55, tongues * (1.0 + 0.35 * uFlare) - 0.28 - (r - 1.0) * FLAME);
    vec3 tint = mix(uMid, vec3(0.95, 0.07, 0.2), uOver * 0.6);
    c.rgb += heat(flame) * flame * flame * power;
    c.rgb += tint * (exp(-max(r - 1.0, 0.0) * 3.2) * 0.5 + exp(-max(r - 1.0, 0.0) * 1.1) * 0.16) * power;
  }

  void star(inout vec4 c, vec2 p, float r) {
    float edge = 1.5 / uR;
    if (r > 1.0 + edge) return;
    vec3 n = vec3(p, sqrt(max(0.0, 1.0 - r * r)));
    over(c, surface(n), smoothstep(1.0 + edge, 1.0 - edge, r));
  }

  // A cratered ball in front of the sun, lit from behind by it
  void moon(inout vec4 c, vec2 p) {
    vec2 centre = (1.0 - uCover) * vec2(1.24, 0.76);
    vec2 q = (p - centre - uMouse * 0.03) / 0.985;
    float r = length(q), edge = 1.5 / uR;
    if (r > 1.0 + edge) return;
    vec3 n = vec3(q, sqrt(max(0.0, 1.0 - r * r)));
    vec3 rock = spin(n, uTime * 0.02);
    float height = fbm(rock * 3.5);
    vec3 bumped = normalize(n + 0.55 * vec3(fbm(rock * 3.5 + vec3(0.06, 0, 0)) - height, fbm(rock * 3.5 + vec3(0, 0.06, 0)) - height, 0.0) * 9.0);
    vec3 light = normalize(vec3(-centre, -0.12 - uCover * 0.9));
    float lit = max(dot(bumped, light), 0.0);
    vec3 col = vec3(0.022, 0.018, 0.03) * (0.6 + height) + mix(uMid, uHot, 0.35) * pow(lit, 1.3) * (0.15 + 1.25 * height) * 0.75;
    col += uMid * 0.11 * (0.4 + height) * max(dot(bumped, normalize(vec3(-0.5, 0.6, 0.7))), 0.0);
    over(c, col, smoothstep(1.0 + edge, 1.0 - edge, r));
  }

  void main() {
    vec2 px = vec2(gl_FragCoord.x, uSize.y * uScale - gl_FragCoord.y) / uScale;
    vec2 p = (px - uSun - uMouse * vec2(5.0, -3.0)) / uR;
    p.y = -p.y;
    float r = length(p);
    vec4 c = vec4(0.0);
    sky(c, px, p);
    corona(c, p, r);
    star(c, p, r);
    moon(c, p);
    front(c, px, p);
    // Quieter on the left, where the month and its text sit
    c *= mix(0.5, 1.0, smoothstep(0.1, 0.62, px.x / uSize.x));
    outColor = vec4(c.rgb, clamp(c.a, 0.0, 1.0));
  }`;

  const BURNING = `
  vec3 surface(vec3 n) {
    vec3 q = spin(n, uTime * 0.07);
    float warp = fbm(q * 2.2 + uTime * 0.04);
    float cells = fbm(q * 4.5 + warp * 2.6 + vec3(0.0, uTime * 0.1, 0.0));
    float fine = noise(q * 22.0 + warp * 5.0 + uTime * 0.25);
    float h = smoothstep(0.26, 0.74, cells * 0.86 + fine * 0.14);
    return heat(h) * (0.5 + 0.65 * n.z) + uMid * pow(1.0 - n.z, 3.0) * 0.7;
  }`;
  const NO_SKY = 'void sky(inout vec4 c, vec2 px, vec2 p) {}';

  const WORLDS = {
    // A burning star over a field of fire
    oathbreaker: {
      colors: ['#8a1500', '#ff7d12', '#fff3b8'],
      code: '#define FLAME 1.15\n' + BURNING + NO_SKY + `
      void front(inout vec4 c, vec2 px, vec2 p) {
        float h = (uGround + 12.0 - px.y) / 118.0;
        if (h > 1.3) return;
        float x = (px.x + uMouse.x * 9.0) / 100.0;
        float sway = (noise(vec3(x * 0.9, h * 1.2 - uTime * 0.7, 3.0)) - 0.5) * 0.7 * max(h, 0.0);
        float body = fbm(vec3((x + sway) * 2.3, h * 1.25 - uTime * 1.15, uTime * 0.22));
        float lick = fbm(vec3((x + sway) * 6.0, h * 2.6 - uTime * 1.9, uTime * 0.3 + 9.0));
        float f = smoothstep(0.02, 0.5, body * 0.95 + lick * 0.4 - 0.3 - max(h, 0.0) * 0.78);
        f *= smoothstep(-0.55, 0.05, h);
        c.rgb += heat(0.1 + 0.74 * f * smoothstep(0.25, 0.9, body + lick * 0.5)) * f;
        c.a = max(c.a, f * 0.6);
      }`
    },
    // A glossy ball of blood dripping into a red sea
    penitent: {
      colors: ['#2b0009', '#d10f35', '#ffb3bd'],
      code: `#define FLAME 2.1
      vec3 surface(vec3 n) {
        vec3 q = n * 2.1 + vec3(0.0, uTime * 0.22, uTime * 0.05);
        float h = fbm(q);
        vec3 b = normalize(n + vec3(fbm(q + vec3(0.09, 0, 0)) - h, fbm(q + vec3(0, 0.09, 0)) - h, 0.0) * 3.2);
        float key = pow(max(dot(reflect(vec3(0, 0, -1), b), normalize(vec3(-0.5, 0.65, 0.6))), 0.0), 26.0);
        float rim = pow(1.0 - max(b.z, 0.0), 2.2);
        return mix(uDark, uMid, 0.25 + 0.75 * max(dot(b, normalize(vec3(-0.4, 0.6, 0.7))), 0.0)) + uHot * key * 0.9 + uMid * rim * 0.9;
      }` + NO_SKY + `
      void front(inout vec4 c, vec2 px, vec2 p) {
        float horizon = uGround - 40.0;
        for (int i = 0; i < 4; i++) {
          float k = float(i), t = fract(uTime * 0.16 + k * 0.27), x = -0.55 + k * 0.36;
          vec2 top = vec2(x, -sqrt(1.0 - x * x));
          float fall = top.y + 0.06 - t * t * 1.9;
          vec2 d = (p - vec2(x, fall)) / vec2(0.05, 0.05 + t * 0.09);
          float drop = smoothstep(1.0, 0.7, length(d)) * step(px.y, horizon + 6.0);
          over(c, mix(uDark, uMid, 0.8) + uHot * smoothstep(0.5, 0.0, length(d - vec2(-0.3, 0.35))), drop);
        }
        float y = px.y - horizon;
        if (y < 0.0) return;
        float depth = 60.0 / (y + 3.0);
        vec3 w = vec3((px.x - uSun.x) * depth * 0.03, depth * 2.4 + uTime * 0.35, uTime * 0.25);
        float a = fbm(w), b = fbm(w + vec3(0.25, 0.0, 0.0));
        float slope = (b - a) * 4.0;
        float path = exp(-pow((px.x - uSun.x + slope * 75.0) / (uR * (0.8 + y / 45.0)), 2.0));
        float crest = smoothstep(0.56, 0.78, a);
        vec3 sea = mix(uDark * 0.75, uMid * 0.5, clamp(a * 0.55 + slope * 0.5, 0.0, 1.0)) + uMid * path * (0.45 + crest) + uHot * crest * (0.1 + path * 0.7);
        over(c, sea, smoothstep(0.0, 5.0, y) * 0.95);
      }`
    },
    // A dying star inside an accretion ring, bending the grid of space beneath it
    executioner: {
      colors: ['#1a0540', '#8f4dff', '#f6e6ff'],
      code: '#define FLAME 1.8\n' + BURNING + `
      vec4 ring(vec2 p) {
        float s = sin(0.24), k = cos(0.24);
        vec2 q = vec2(k * p.x + s * p.y, k * p.y - s * p.x);
        vec2 disc = vec2(q.x, q.y / 0.24);
        float r = length(disc);
        float band = smoothstep(1.35, 1.6, r) * smoothstep(2.75, 1.9, r);
        if (band <= 0.0) return vec4(0.0, 0.0, 0.0, q.y);
        vec3 flow = spin(vec3(disc.x, 0.0, disc.y), -uTime * 1.5 / r);
        float gas = fbm(vec3(flow.xz * 1.1, r * 3.0)) * 0.6 + 0.4 * noise(vec3(r * 9.0, 1.0, 2.0));
        float beaming = 1.0 - 0.55 * disc.x / r;
        return vec4(mix(uMid, uHot, smoothstep(2.1, 1.4, r) * 0.8) * band * smoothstep(0.22, 0.8, gas) * beaming * 1.7, q.y);
      }
      void sky(inout vec4 c, vec2 px, vec2 p) {
        vec4 g = ring(p);
        c.rgb += g.rgb * step(0.0, g.a);
      }
      void front(inout vec4 c, vec2 px, vec2 p) {
        vec4 g = ring(p);
        if (g.a < 0.0) { float m = clamp(max(g.r, g.b) * 0.9, 0.0, 0.92); c.rgb = c.rgb * (1.0 - m) + g.rgb; c.a = max(c.a, m); }
        float dx = (px.x - uSun.x) / (uR * 2.6);
        float y = px.y - (uGround - 46.0) - 30.0 * exp(-dx * dx);
        if (y < 0.0) return;
        float depth = 70.0 / (y + 4.0);
        vec2 w = vec2((px.x - uSun.x) * depth * 0.022, depth * 2.0 + uTime * 0.3);
        vec2 wide = fwidth(w) * 1.1;
        vec2 line = smoothstep(wide, vec2(0.0), abs(fract(w - 0.5) - 0.5));
        float glow = max(line.x, line.y) * smoothstep(3.0, 34.0, y) * (0.3 + 0.7 * exp(-dx * dx));
        c.rgb += uMid * glow;
        c.a = max(c.a, glow * 0.5);
      }`
    },
    // A blue star above frozen mountains, with stars, aurora and the odd meteor
    stargazer: {
      colors: ['#0b3aa8', '#58a6ff', '#ffffff'],
      code: '#define FLAME 2.3\n' + BURNING + `
      void sky(inout vec4 c, vec2 px, vec2 p) {
        for (int i = 0; i < 3; i++) {
          float k = float(i), cell = 34.0 + k * 26.0;
          vec2 g = (px + vec2(uTime * (1.0 + k * 1.6), 0.0) - uMouse * (4.0 + k * 7.0)) / cell;
          vec2 id = floor(g);
          vec2 at = vec2(hash(vec3(id, k)), hash(vec3(id, k + 9.0))) * 0.8 + 0.1;
          float d = length(fract(g) - at) * cell;
          float shine = 0.55 + 0.45 * sin(uTime * (1.0 + 2.0 * at.x) + at.y * 40.0);
          c.rgb += mix(uMid, uHot, at.y) * (smoothstep(1.1 + k * 0.5, 0.0, d) + 0.16 * exp(-d * 0.5)) * shine * step(0.4, hash(vec3(id, k + 4.0)));
        }
        float x = px.x / 260.0 + uMouse.x * 0.04;
        float fold = fbm(vec3(x * 1.4, uTime * 0.07, 2.0));
        float h = (uGround - 50.0 - px.y) / 190.0 - fold * 0.75 + 0.15;
        float rays = 0.45 + 0.55 * noise(vec3(x * 16.0 + fold * 9.0, uTime * 0.35, 5.0));
        float curtain = smoothstep(0.0, 0.07, h) * exp(-max(h, 0.0) * 3.2) * rays;
        c.rgb += mix(vec3(0.15, 0.95, 0.75), vec3(0.45, 0.35, 1.0), clamp(h * 2.2, 0.0, 1.0)) * curtain * 0.42;
        float r = length(p);
        float spikes = exp(-abs(p.x) * 9.0) * exp(-abs(p.y) * 0.9) + exp(-abs(p.y) * 9.0) * exp(-abs(p.x) * 0.9);
        c.rgb += uHot * spikes * 0.5 * smoothstep(0.7, 1.2, r);
        float t = mod(uTime, 7.0) * 1.4, seed = floor(uTime / 7.0);
        vec2 head = vec2(uSize.x * (0.25 + 0.4 * hash(vec3(seed, 1, 2))) + t * 330.0, 120.0 + 60.0 * hash(vec3(seed, 3, 4)) + t * 95.0);
        vec2 dir = normalize(vec2(330.0, 95.0)), rel = px - head;
        float along = dot(rel, dir), side = abs(dot(rel, vec2(-dir.y, dir.x)));
        c.rgb += uHot * step(along, 0.0) * exp(along / 45.0) * smoothstep(1.7, 0.0, side) * step(t, 1.6);
      }
      float peaks(float x) { float i = floor(x); return mix(hash(vec3(i, 2.3, 4.1)), hash(vec3(i + 1.0, 2.3, 4.1)), x - i); }
      float range(float x) { return peaks(x) * 0.58 + peaks(x * 2.3) * 0.26 + peaks(x * 5.1) * 0.11 + peaks(x * 11.0) * 0.05; }
      void front(inout vec4 c, vec2 px, vec2 p) {
        for (int i = 0; i < 3; i++) {
          float k = float(i), x = (px.x + uMouse.x * (3.0 + k * 8.0)) / (115.0 - k * 18.0) + k * 17.3;
          float top = uGround + 8.0 + k * 13.0 - range(x) * (112.0 - k * 22.0);
          float y = px.y - top;
          if (y < -1.0) continue;
          // Ridges run down from each peak, so the slope is read a little to one side as the face drops
          float lean = x + (noise(vec3(px * 0.06, k)) - 0.5) * y * 0.012;
          float face = (range(lean + 0.07) - range(lean - 0.07)) * 5.0 * sign(uSun.x - px.x);
          float sunward = smoothstep(-0.25, 0.45, -face);
          float snow = smoothstep(34.0, 4.0, y + 26.0 * noise(vec3(px.x * 0.16, px.y * 0.07, k)));
          vec3 rock = mix(vec3(0.035, 0.07, 0.17), vec3(0.01, 0.018, 0.045), k / 2.0) * (0.6 + 0.8 * sunward);
          over(c, rock + mix(uMid, uHot, 0.35) * snow * (0.06 + 0.5 * sunward) * (1.0 - k * 0.24), smoothstep(-1.0, 1.0, y));
        }
      }`
    },
    // A sick green sun in the mist; the grass itself is drawn as geometry below
    whisper: {
      colors: ['#06351c', '#35c46e', '#e6ffb8'],
      grass: true,
      code: '#define FLAME 1.7\n' + BURNING + `
      void sky(inout vec4 c, vec2 px, vec2 p) {
        float h = clamp((uGround + 20.0 - px.y) / 230.0, 0.0, 1.0);
        float mist = fbm(vec3(px.x / 190.0 + uTime * 0.05, px.y / 75.0, uTime * 0.07));
        c.rgb += uMid * smoothstep(0.35, 0.85, mist) * (1.0 - h) * 0.3;
      }
      void front(inout vec4 c, vec2 px, vec2 p) {
        float y = px.y - (uGround - 34.0) + 7.0 * noise(vec3(px.x / 70.0, 1.0, 1.0));
        float near = exp(-pow((px.x - uSun.x) / 230.0, 2.0));
        over(c, mix(vec3(0.008, 0.045, 0.022), uMid * 0.22, near * 0.7), smoothstep(-5.0, 12.0, y));
      }`
    }
  };

  const QUAD = `#version 300 es
  void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4.0 - 1.0, 0.0, 1.0); }`;

  // Every blade is a tapering strip, bent by gusts and pushed aside by the pointer
  const BLADE_STEPS = 6;
  const GRASS_VERTEX = `#version 300 es
  precision highp float;
  layout(location = 0) in vec4 aBlade; // x across, depth (0 far, 1 near), height, random
  uniform vec2 uSize, uSun, uMouse, uPointer;
  uniform float uGround, uTime;
  uniform vec3 uMid, uHot;
  out vec3 vColor;
  void main() {
    float t = float(gl_VertexID >> 1) / ${BLADE_STEPS}.0, side = float(gl_VertexID & 1) * 2.0 - 1.0;
    float near = aBlade.y, size = mix(0.34, 1.0, near);
    vec2 root = vec2(aBlade.x * (uSize.x + 60.0) - 30.0 + uMouse.x * near * 14.0, uGround + mix(-32.0, 34.0, near));
    float tall = mix(38.0, 92.0, aBlade.z) * size;
    float gust = sin(root.x * 0.011 - uTime * 1.3 + near * 2.0) + 0.5 * sin(root.x * 0.027 - uTime * 2.3 + aBlade.w * 2.0);
    float bend = (aBlade.w - 0.5) * 0.9 + gust * 0.24 + 0.05 * sin(uTime * 5.0 + aBlade.w * 40.0);
    vec2 away = root - vec2(0.0, tall * 0.6) - uPointer;
    bend += sign(away.x) * 1.1 * exp(-dot(away, away) / 2600.0);
    vec2 tip = vec2(bend * t * t * tall * 0.75, -tall * t * (1.0 - 0.16 * bend * bend * t));
    float width = mix(1.3, 3.1, near) * (1.0 - t) * (0.8 + 0.5 * aBlade.w);
    vec2 pos = root + tip + vec2(side * width, 0.0);
    float glow = exp(-pow((root.x - uSun.x) / 260.0, 2.0));
    vec3 tint = mix(vec3(0.07, 0.42, 0.18), vec3(0.3, 0.6, 0.14), aBlade.w);
    vColor = tint * (0.12 + t * t * mix(0.95, 0.6, near)) * (0.55 + 0.45 * side * sign(uSun.x - root.x));
    vColor += mix(uMid, uHot, t) * glow * t * t * 0.55;
    vColor += uHot * step(0.965, aBlade.w) * smoothstep(0.7, 1.0, t) * (0.7 + 0.3 * sin(uTime * 2.0 + root.x));
    vColor *= mix(0.5, 1.0, smoothstep(0.1, 0.62, root.x / uSize.x));
    gl_Position = vec4(pos.x / uSize.x * 2.0 - 1.0, 1.0 - pos.y / uSize.y * 2.0, 0.0, 1.0);
  }`;
  const GRASS_FRAGMENT = `#version 300 es
  precision highp float;
  in vec3 vColor;
  out vec4 outColor;
  void main() { outColor = vec4(vColor, 1.0); }`;

  const rgb = (hex) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

  window.createScene = function (canvas) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) return null;

    let programs = {};
    let blades = null;
    let bladeCount = 0;
    let world = 'oathbreaker';
    let quality = 1;
    let slowFrames = 0;
    let lastDraw = 0;
    let place = { width: 1, height: 1, sunX: 0, sunY: 0, radius: 1, ground: 1 };
    const aim = { cover: 0, x: 0, y: 0 };
    const now = { cover: 0, x: 0, y: 0, flare: 0, over: 0 };
    const pointer = [-9999, -9999];

    function build(vertex, fragment) {
      const program = gl.createProgram();
      [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, source]) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
      });
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        if (gl.isContextLost()) return null;
        throw new Error('Scene shader: ' + gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(program));
      }
      const uniforms = {};
      for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
        const { name } = gl.getActiveUniform(program, i);
        uniforms[name] = gl.getUniformLocation(program, name);
      }
      return { program, uniforms };
    }

    // Shaders are compiled the first time their world is shown
    function programFor(name) {
      if (!programs[name]) {
        programs[name] = name === 'grass' ? build(GRASS_VERTEX, GRASS_FRAGMENT) : build(QUAD, COMMON + WORLDS[name].code + MAIN);
      }
      return programs[name];
    }

    function plantGrass() {
      bladeCount = Math.min(4200, Math.round(place.width * 2.6));
      const data = [];
      for (let i = 0; i < bladeCount; i++) data.push(Math.random(), i / bladeCount, Math.random(), Math.random());
      blades = blades || gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, blades);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(0, 1);
    }

    function resize() {
      const scale = Math.min(devicePixelRatio || 1, 1.5) * quality;
      canvas.width = Math.max(1, Math.round(place.width * scale));
      canvas.height = Math.max(1, Math.round(place.height * scale));
      canvas.style.width = place.width + 'px';
      canvas.style.height = place.height + 'px';
    }

    function use({ program, uniforms }, seconds) {
      gl.useProgram(program);
      const colors = WORLDS[world].colors.map(rgb);
      const values = {
        uSize: [place.width, place.height], uSun: [place.sunX, place.sunY], uMouse: [now.x, now.y], uPointer: pointer,
        uScale: [canvas.height / place.height], uR: [place.radius], uGround: [place.ground], uTime: [seconds],
        uCover: [now.cover], uOver: [now.over], uFlare: [now.flare], uDark: colors[0], uMid: colors[1], uHot: colors[2]
      };
      for (const name in uniforms) gl[`uniform${values[name].length}fv`](uniforms[name], values[name]);
    }

    function paint(ms) {
      if (gl.isContextLost()) return;
      const seconds = ms / 1000 % 3600 + 20;
      gl.viewport(0, 0, canvas.width, canvas.height);
      const sky = programFor(world);
      if (!sky) return;
      use(sky, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (WORLDS[world].grass) {
        use(programFor('grass'), seconds);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (BLADE_STEPS + 1) * 2, bladeCount);
      }
    }

    canvas.addEventListener('webglcontextlost', e => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      programs = {};
      blades = null;
      plantGrass();
      paint(performance.now());
    });

    return {
      setWorld(name) { world = WORLDS[name] ? name : 'oathbreaker'; },
      setCover(cover, over) { aim.cover = cover; now.over = over ? 1 : 0; },
      setPlace(next) {
        const replant = next.width !== place.width || !blades;
        place = next;
        resize();
        if (replant) plantGrass();
      },
      setPointer(x, y) {
        pointer[0] = x;
        pointer[1] = y;
        aim.x = x / place.width * 2 - 1;
        aim.y = Math.min(1, y / place.height) * 2 - 1;
      },
      flare(strength) { now.flare = Math.min(1.2, now.flare + strength); },
      // One finished frame, for when animations are off or paused
      still() {
        now.cover = aim.cover;
        now.flare = 0;
        paint(0);
      },
      frame(ms) {
        const gap = ms - lastDraw;
        lastDraw = ms;
        const dt = Math.min(0.1, gap / 1000);
        now.cover += (aim.cover - now.cover) * (1 - Math.exp(-dt * 2.6));
        now.x += (aim.x - now.x) * (1 - Math.exp(-dt * 3));
        now.y += (aim.y - now.y) * (1 - Math.exp(-dt * 3));
        now.flare *= Math.exp(-dt * 1.9);
        // On a slow graphics chip, draw fewer pixels instead of fewer frames
        slowFrames = gap > 26 && gap < 400 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
        if (slowFrames > 40 && quality > 0.4) {
          quality *= 0.7;
          slowFrames = 0;
          resize();
        }
        paint(ms);
      }
    };
  };
})();
