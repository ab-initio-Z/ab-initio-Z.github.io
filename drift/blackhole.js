// 黑洞：Cyu 的 UMBRA V3（https://github.com/1ee-2568/black-hole），旋轉黑洞（Kerr，自旋 0.94）的可見光成像
// 開場時追一次光線，記下每個方向落在吸積盤的哪裡；之後每格只更新氣流，所以很省。
// 光線、溫度、頻移、黑體顏色與感光曲線都照 V3。取第 240 格的鏡頭位置，並放大 SCALE 倍掛在天上。
// 黑體顏色用的 CIE 1931 資料：DOI 10.25039/CIE.DS.xvudnb9b
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

const SCALE = 2.6;    // 天上的大小，1 是 V3 影片裡的視角
const TILT = 26;      // 在天上斜幾度，左低右高；開場的鏡頭看起來約 33 度
const SPEED = 8;      // 吸積盤轉多快，V3 影片是 30
const EXPOSURE = 0.32;
const SPIN = 0.94, MASS = 5e9, MDOT = 0.35, OUTER = 160; // 自旋、質量（太陽）、每年吸積量、吸積盤外緣
const DISTANCE = 85.6, HEIGHT = 4.72, ROLL = 1.5;        // 鏡頭距離、離盤面幾度、歪幾度
const HALF_X = 36 / 68.5 / 2 * 1.5; // V3 鏡頭的半寬，再往外多算一半，盤面才不會被切斷

export const HOLE = { value: null }; // 算好的圖，天空、倒影和拍照模式共用
export const HOLE_SIZE = new THREE.Vector2(HALF_X * SCALE, HALF_X * SCALE * 9 / 16);
const [TILT_COS, TILT_SIN] = [Math.cos, Math.sin].map((f) => f(TILT * Math.PI / 180).toFixed(6));
export const HOLE_GLSL = /* glsl */ `
  uniform sampler2D uHole;
  // rgb 是光，a 是擋住後面多少（1 = 黑洞本身）
  vec4 holeAt(vec3 rd, vec3 sun) {
    float facing = dot(rd, sun);
    if (facing < 0.5) return vec4(0.0);
    vec3 side = normalize(cross(sun, vec3(0, 1, 0)));
    vec2 q = vec2(dot(rd, side), dot(rd, cross(side, sun))) / facing;
    q = vec2(${TILT_COS} * q.x + ${TILT_SIN} * q.y, ${TILT_COS} * q.y - ${TILT_SIN} * q.x) / vec2(${HOLE_SIZE.x.toFixed(6)}, ${HOLE_SIZE.y.toFixed(6)});
    if (max(abs(q.x), abs(q.y)) >= 1.0) return vec4(0.0);
    return textureLod(uHole, q * 0.5 + 0.5, 0.0);
  }
`;

const SPECTRUM = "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";

/* ---------- 吸積盤的溫度（Novikov–Thorne 薄盤），照 Umbra_V3_render.py 的 tables() ---------- */

function diskTables() {
  const N = 2048, a = SPIN;
  const z = 1 + Math.cbrt(1 - a * a) * (Math.cbrt(1 + a) + Math.cbrt(1 - a)), w = Math.sqrt(3 * a * a + z * z);
  const ri = 3 + w - Math.sqrt((3 - z) * (3 + z + 2 * w)); // 最內側的穩定軌道
  const rh = 1 + Math.sqrt(1 - a * a);
  const G = 6.6743e-11, c = 299792458, sun = 1.98847e30;
  const unit = MDOT * sun / 31557600 * c ** 6 / (4 * Math.PI * G * G * (MASS * sun) ** 2);
  const data = new Float32Array(N * 2 * 4);
  let sum = 0, hottest = 0, before, E0, L0;
  for (let i = 0; i < N; i++) {
    const r = ri * (OUTER / ri) ** (i / (N - 1)), root = Math.sqrt(r);
    const den = r ** 0.75 * Math.sqrt(r * root - 3 * root + 2 * a);
    const E = (r * root - 2 * root + a) / den, L = (r * r - 2 * a * root + a * a) / den;
    const om = 1 / (r * root + a), red = E - om * L;
    if (i === 0) [E0, L0] = [E, L];
    else sum += (red + before.red) / 2 * (L - before.L);
    before = { red, L };
    const T = (Math.max(0, unit * 1.5 * root * om * om / (r * red * red) * sum) / 5.670374419e-8) ** 0.25;
    data[i * 4] = T;
    hottest = Math.max(hottest, T);
  }
  // 穩定軌道以內：一邊掉進去一邊轉，剩一點餘熱
  let ta = 0, pa = 0, last;
  for (let i = 0; i < N; i++) {
    const f = i / (N - 1), r = rh + (ri - rh) * Math.min(Math.max(f, 0.0001), 0.999);
    const D = r * r - 2 * r + a * a, P = E0 * (r * r + a * a) - a * L0;
    const ur = -Math.sqrt((1 - E0 * E0) * ((ri - r) / r) ** 3);
    const now = { r, t: ((r * r + a * a) * P / D + a * (L0 - a * E0)) / (r * r) / ur, p: (a * P / D + L0 - a * E0) / (r * r) / ur };
    if (last) {
      ta += (now.t + last.t) / 2 * (r - last.r);
      pa += (now.p + last.p) / 2 * (r - last.r);
    }
    last = now;
    data.set([hottest * (0.03 * 16 * f * f * (1 - f) ** 2) ** 0.25, ta, pa, 0], (N + i) * 4);
  }
  for (const k of [1, 2]) { // 以中間為零點
    const middle = data[(N + N / 2) * 4 + k];
    for (let i = 0; i < N; i++) data[(N + i) * 4 + k] -= middle;
  }
  return { data, N, model: new THREE.Vector4(ri, E0, L0, OUTER) };
}

/* ---------- 追光線：每個方向落在盤上的哪裡 ---------- */

const LOOKUP = /* glsl */ `
  vec4 lookup(sampler2D table, float x, int row) { // 自己內插，不必依賴裝置支援
    int n = textureSize(table, 0).x;
    float at = clamp(x, 0.0, 1.0) * float(n - 1);
    int i = min(int(at), n - 2);
    return mix(texelFetch(table, ivec2(i, row), 0), texelFetch(table, ivec2(i + 1, row), 0), at - float(i));
  }
`;

const RAYS = /* glsl */ `
  uniform sampler2D uThermal;
  uniform vec4 discData;
  uniform vec4 uEye; // 距離、cos θ、自旋、歪斜
  varying vec2 vUv;
  ${LOOKUP}
struct Orbit {float a; float l; float Q; float K; float C; float uh;};
Orbit orbit(float a,float l,float Q){
 return Orbit(a,l,Q,Q+(l-a)*(l-a),a*a-l*l-Q,1./(1.+sqrt(1.-a*a)));
}
vec4 accel(vec4 x,vec4 v,Orbit o){
 float u=x.w,aa=o.a*o.a;
 return vec4(aa*x.z*vec3(0,0,1)-(dot(v.xyz,v.xyz)+aa*x.z*x.z)*x.xyz,
             u*(o.C+u*(3.*o.K-2.*aa*o.Q*u)));
}
void rk(inout vec4 x,inout vec4 v,Orbit o,float h){
 vec4 a=accel(x,v,o),vb=v+(.5*h)*a;
 vec4 b=accel(x+(.5*h)*v,vb,o),vc=v+(.5*h)*b;
 vec4 c=accel(x+(.5*h)*vb,vc,o),vd=v+h*c;
 vec4 d=accel(x+h*vc,vd,o);
 x+=h/6.*(v+2.*(vb+vc)+vd);
 v+=h/6.*(a+2.*(b+c)+d);
}
vec2 rates(vec4 x,Orbit o){
 float u=max(1.e-7,x.w),uu=u*u,aa=o.a*o.a;
 float D=1.-2.*u+aa*uu,P=1.+(aa-o.a*o.l)*uu;
 return vec2((1./uu+aa)*(P/D)+o.a*o.l-aa*(1.-x.z*x.z),o.a*(1.-P/D));
}
vec4 herm(vec4 x,vec4 v,vec4 y,vec4 w,float h,float f){
 return mix(x,y,f*f*(3.-2.*f))+h*f*(1.-f)*mix(v,-w,f);
}
vec4 hermV(vec4 x,vec4 v,vec4 y,vec4 w,float h,float f){
 return 6.*f*(1.-f)*(y-x)/h+v*(1.-f)*(1.-3.*f)+w*f*(3.*f-2.);
}
float stepSize(vec4 x,vec4 v,Orbit o,float base){
 float m=max(abs(v.w),.04);
 float h=min(base,.148*max(.0001,x.w)/m);
 if(v.w<0.&&x.w<1./discData.w)h=base;
 if(v.w>0.)h=min(h,.16*max(.001,o.uh-x.w)/m);
 if(x.z*v.z<0.)h=min(h,max(.22*base,.62*abs(x.z/v.z)));
 return h;
}
  // 溫度乘上頻移、半徑、方位角、時間差
  vec4 disc(float r, float phi, float p, float delay, Orbit o, float ratio) {
    float a = o.a, D = r * r - 2.0 * r + a * a, ut, up, ur = 0.0, T, ri = discData.x;
    if (r >= ri) {
      float root = sqrt(r);
      ut = (r * root + a) / sqrt(r * r * r - 3.0 * r * r + 2.0 * a * r * root);
      up = ut / (r * root + a);
      T = lookup(uThermal, log(r / ri) / log(discData.w / ri), 0).x;
    } else {
      float E = discData.y, L = discData.z, P = E * (r * r + a * a) - a * L;
      ut = ((r * r + a * a) * P / D + a * (L - a * E)) / (r * r);
      up = (a * P / D + L - a * E) / (r * r);
      ur = -sqrt(max(0.0, (1.0 - E * E) * pow((ri - r) / r, 3.0)));
      vec3 adv = lookup(uThermal, (r - 1.0 / o.uh) / (ri - 1.0 / o.uh), 1).xyz;
      T = adv.x;
      delay += adv.y;
      phi -= adv.z;
    }
    return vec4(T * ratio / (ut - o.l * up - p * r * r / D * ur), r, phi, delay);
  }

  vec4 integrate(vec4 x, vec4 v, Orbit o, float ratio) {
    float base = 0.05 / max(1.4, sqrt(o.Q + o.l * o.l + o.a * o.a));
    vec2 clockD = vec2(0.0);
    for (int i = 0; i < 1200; i++) {
      float h = stepSize(x, v, o, base);
      vec4 y = x, w = v;
      rk(y, w, o, h);
      if (y.w > 0.38 && (abs(w.w) > 0.22 || y.w > o.uh - 0.02)) { // 靠近視界時修正誤差
        float u = y.w, aa = o.a * o.a, D = 1.0 - 2.0 * u + aa * u * u;
        float P = 1.0 + (aa - o.a * o.l) * u * u, R = P * P - u * u * D * o.K;
        if (R > 0.00001) w.w = sign(w.w) * sqrt(R);
      }
      if (x.z * y.z <= 0.0) { // 穿過盤面
        float f = clamp(x.z / (x.z - y.z), 0.0, 1.0);
        for (int j = 0; j < 2; j++) f = clamp(f - herm(x, v, y, w, h, f).z / (hermV(x, v, y, w, h, f).z * h), 0.0, 1.0);
        vec4 hp = herm(x, v, y, w, h, f);
        if (hp.w > 1.0 / discData.w && hp.w < o.uh - 0.001) {
          vec2 tm = clockD + h * f / 6.0 * (rates(x, o) + 4.0 * rates(herm(x, v, y, w, h, 0.5 * f), o) + rates(hp, o));
          return disc(1.0 / hp.w, atan(hp.y, hp.x) + tm.y, hermV(x, v, y, w, h, f).w, tm.x, o, ratio);
        }
      }
      if (y.w >= o.uh - 0.001) return vec4(0.0, 1.0, 0.0, 0.0); // 掉進黑洞
      if (y.w <= 0.0) return vec4(0.0); // 飛向遠方
      clockD += h / 6.0 * (rates(x, o) + 4.0 * rates(herm(x, v, y, w, h, 0.5), o) + rates(y, o));
      x = y;
      v = w;
    }
    return vec4(0.0, 1.0, 0.0, 0.0);
  }

  void main() {
    vec2 at = (vUv * 2.0 - 1.0) * vec2(${HALF_X.toFixed(6)}, ${(HALF_X * 9 / 16).toFixed(6)});
    float r = uEye.x, mu = uEye.y, a = uEye.z, s = sqrt(1.0 - mu * mu), c = cos(uEye.w), d = sin(uEye.w);
    vec3 k = normalize(vec3(0, 0, 1) - at.x * vec3(c, d, 0) - at.y * vec3(-d, c, 0));
    float S = r * r + a * a * mu * mu, D = r * r - 2.0 * r + a * a, A = (r * r + a * a) * (r * r + a * a) - a * a * D * s * s;
    float L = s * sqrt(A / S) * k.x, E = sqrt(S * D / A) + 2.0 * a * r / A * L;
    float l = L / E, pt = -sqrt(S) * k.y / E, Q = pt * pt + mu * mu * (l * l / (s * s) - a * a);
    vec3 n = vec3(s, 0, mu), et = vec3(mu, 0, -s), ep = vec3(0, 1, 0);
    gl_FragColor = integrate(vec4(n, 1.0 / r), vec4(-pt * et - l / s * ep, k.z * sqrt(S * D) / (r * r * E)), orbit(a, l, Q), 1.0 / E);
  }
`;

/* ---------- 盤上的紋路：四種先畫好，輪流交疊 ---------- */

const RANGE = /* glsl */ `
  const float LOW = 0.69, HIGH = 5.08; // 紋路圖涵蓋的 log(半徑)
`;
const PATTERN = /* glsl */ `
  uniform float uSeed;
  varying vec2 vUv;
  ${RANGE}
float hashCell(ivec3 i){
 uint n=uint(i.x)*1597334677u+uint(i.y)*3812015801u+uint(i.z)*2798796415u;
 n=(n^(n>>16))*0x7feb352du;n=(n^(n>>15))*0x846ca68bu;
 return float(n^(n>>16))*2.3283064e-10;
}
float cellField(vec3 p){
 ivec3 k=ivec3(floor(p));vec3 f=fract(p);f=f*f*(3.-2.*f);
 float s=0.;
 for(int j=0;j<8;j++){
  ivec3 b=ivec3(j&1,(j>>1)&1,j>>2);
  vec3 h=mix(1.-f,f,vec3(b));
  s+=h.x*h.y*h.z*(hashCell(k+b)-.5);
 }
 vec3 fac=f*f+(1.-f)*(1.-f);
 return s*inversesqrt(fac.x*fac.y*fac.z/12.);
}
// Lognormal heating; modes at m=3..90 with independent phases.
float pattern(float lr,float phi,float seed){
 float z=0.,norm=0.;
 for(int k=0;k<36;k++){
  float scale=exp(float(k)*.097);
  float m=floor(3.*scale+.5);
  float radial=scale*(4.+12.*hashCell(ivec3(k,17,25)));
  float phase=6.2831853*hashCell(ivec3(k,71,int(seed)));
  float amp=.21*pow(scale,-1./3.);
  z+=amp*cos(m*phi+radial*lr+phase);
  norm+=.25*amp*amp-.015625*amp*amp*amp*amp;
 }
 vec3 pos=vec3(cos(phi),sin(phi),lr)*14.+seed*64.;
 float localZ=.56*cellField(pos)+.36*cellField(pos*2.14)+.24*cellField(pos*4.11)+.15*cellField(pos*8.23);
 return 1.+.22*tanh(z+localZ);
}
  void main() {
    float phi = vUv.x * 6.2831853, lr = mix(LOW, HIGH, vUv.y);
    gl_FragColor = vec4(equal(vec4(uSeed), vec4(0, 1, 2, 3))) * (pattern(lr, phi, uSeed) - 0.75) * 2.0;
  }
`;

const COLOR = /* glsl */ `
  uniform sampler2D uRays;
  uniform sampler2D uPattern;
  uniform sampler2D uSpectrum;
  uniform vec4 discData;
  uniform float uClock;
  varying vec2 vUv;
  ${LOOKUP}
  ${RANGE}
  float flow(float lr, float phi, float j, float lod) {
    vec4 p = textureLod(uPattern, vec2(phi / 6.2831853, (lr - LOW) / (HIGH - LOW)), lod);
    return dot(p, vec4(equal(vec4(mod(j, 4.0)), vec4(0, 1, 2, 3)))) * 0.5 + 0.75;
  }
  vec3 film(vec3 c) { // 感光曲線，照 Umbra_V3_sensor.glsl
    c = max(c, vec3(0.0)) * ${EXPOSURE.toFixed(3)};
    float y = dot(c, vec3(0.2126729, 0.7151522, 0.072175)), target = 1.0 - exp(-pow(y, 1.35));
    c *= target / max(y, 1e-12);
    float peak = max(c.r, max(c.g, c.b));
    return peak > 1.0 ? mix(vec3(target), c, (1.0 - target) / (peak - target)) : c;
  }
  void main() {
    vec4 ray = texelFetch(uRays, ivec2(gl_FragCoord.xy), 0);
    float r = ray.y, lr = log(max(r, 1.0)), phi = ray.z, t = uClock - ray.w;
    vec3 place = vec3(cos(phi), sin(phi), lr), change = max(abs(dFdx(place)), abs(dFdy(place)));
    if (r < 0.5) { gl_FragColor = vec4(0.0); return; }
    if (ray.x <= 0.0) { gl_FragColor = vec4(0, 0, 0, 1); return; }
    float shade;
    if (r >= discData.x) {
      float tau = 54.0, j = floor(t / tau), age = t - tau * j, omega = 1.0 / (r * sqrt(r) + ${SPIN});
      vec2 size = vec2(textureSize(uPattern, 0));
      float lod = max(log2(max(max(change.x, change.y) * size.x / 6.2831853, change.z * size.y / (HIGH - LOW))) - 0.5, 0.0);
      shade = mix(flow(lr, phi - omega * age, j, lod), flow(lr, phi - omega * (age - tau), j + 1.0, lod), smoothstep(0.0, tau, age));
    } else shade = 1.0 + 0.14 * cos(3.0 * phi - 0.37 * t) + 0.08 * cos(7.0 * phi - 0.73 * t);
    float T = ray.x * pow(max(shade, 0.001), 0.25);
    vec3 light = film(lookup(uSpectrum, log(max(T, 300.0) / 300.0) / log(2000000.0 / 300.0), 0).rgb);
    vec2 edge = smoothstep(vec2(1.0), vec2(0.45), abs(vUv * 2.0 - 1.0)); // 圖的邊緣淡出，接到天空
    float fade = edge.x * edge.y;
    gl_FragColor = vec4(light * fade, 0.9 * fade * (1.0 - smoothstep(35.0, 120.0, r)));
  }
`;

export function createHole(renderer, weak) {
  const [w, h] = weak ? [960, 540] : [1920, 1080];
  const nearest = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false };
  const type = renderer.extensions.has("EXT_color_buffer_float") ? THREE.FloatType : THREE.HalfFloatType;
  const rays = new THREE.WebGLRenderTarget(w, h, { ...nearest, type });
  const pattern = new THREE.WebGLRenderTarget(weak ? 1024 : 2048, 2048, {
    depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping,
  });
  const image = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
  HOLE.value = image.texture;

  const table = (data, width, height) => {
    const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType);
    texture.needsUpdate = true;
    return texture;
  };
  const { data, N, model } = diskTables();
  const thermal = table(data, N, 2);
  const spectrum = table(new Float32Array(Uint8Array.from(atob(SPECTRUM), (c) => c.charCodeAt(0)).buffer), 512, 1);
  const pass = (fragmentShader, uniforms = {}) => new FullScreenQuad(new THREE.ShaderMaterial({
    vertexShader: "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
  }));
  const draw = (quad, target) => {
    const before = renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    quad.render(renderer);
    renderer.setRenderTarget(before);
  };

  const degrees = Math.PI / 180;
  // 以下只算這一次
  const tracing = pass(RAYS, { uThermal: { value: thermal }, discData: { value: model }, uEye: { value: new THREE.Vector4(DISTANCE, Math.sin(HEIGHT * degrees), SPIN, ROLL * degrees) } });
  draw(tracing, rays);
  const drawing = pass(PATTERN, { uSeed: { value: 0 } });
  Object.assign(drawing.material, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
  const auto = renderer.autoClear;
  renderer.autoClear = false;
  for (let i = 0; i < 4; i++) { // 一個顏色頻道放一種；分開畫，著色器編譯才快
    drawing.material.uniforms.uSeed.value = i;
    drawing.material.blendDst = i ? THREE.OneFactor : THREE.ZeroFactor; // 第一次直接蓋掉，之後疊上去
    draw(drawing, pattern);
  }
  renderer.autoClear = auto;
  for (const quad of [tracing, drawing]) {
    quad.material.dispose();
    quad.dispose();
  }
  thermal.dispose();

  const color = pass(COLOR, {
    uRays: { value: rays.texture }, uPattern: { value: pattern.texture }, uSpectrum: { value: spectrum }, discData: { value: model }, uClock: { value: 0 },
  });
  draw(color, image);
  image.scissorTest = true; // 之後每格輪流更新上半和下半，省一半
  let half = 0;
  return function update(t) {
    color.material.uniforms.uClock.value = (t * SPEED) % (54 * 400) + 1000;
    half = 1 - half;
    image.scissor.set(0, half * h / 2, w, h / 2);
    draw(color, image);
  };
}
