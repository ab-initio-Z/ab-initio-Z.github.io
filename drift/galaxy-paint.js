export const COMMON_GLSL = /* glsl */ `
// 四個格點一起混合；先折回橫向座標，讓每一層雜訊都能跨過接縫。
vec4 gpHash(uvec4 h) {
    h ^= h >> 16u;
    h *= 0x7feb352du;
    h ^= h >> 15u;
    h *= 0x846ca68bu;
    h ^= h >> 16u;
    return vec4(h >> 8u) * (1.0 / 16777216.0);
}

float gpNoise(vec2 p, int period) {
    ivec2 cell = ivec2(floor(p));
    uvec4 x = uvec4((cell.x + ivec4(0,1,0,1)) & (period - 1));
    uvec4 y = uvec4(cell.y + ivec4(0,0,1,1));
    vec4 h = gpHash(x * 0x9e3779b9u + y * 0x85ebca6bu + 719u);
    vec2 f = fract(p);
    f = f*f*(3.0 - 2.0*f);
    vec2 row = mix(h.xz, h.yw, f.x);
    return mix(row.x, row.y, f.y) - 0.5;
}

float gpCloud(vec2 p, int period) {
    float sum = 0.0, weight = 1.0;
    for (int i = 0; i < 6; ++i) {
        sum += weight * gpNoise(p, period);
        p = p * 2.0 + vec2(17.31, 6.73);
        period *= 2;
        weight *= 0.65;
    }
    return sum;
}

float gpBell(float x) { return exp2(-x*x); }

// 每格保留邊距，星核用次像素高斯分布，亮星另外加一層柔暈。
vec3 gpStars(vec2 pixel, int width, float pitch, float density, uint seed) {
    vec2 cell = floor(pixel / pitch);
    uint id = uint(int(cell.x) & (int(float(width)/pitch)-1)) * 0x9e3779b9u
            + uint(int(cell.y)) * 0x85ebca6bu + seed;
    vec4 h = gpHash(id + uvec4(31u, 739u, 1733u, 3917u));
    float pad = clamp(pitch*0.26, 1.38, 4.0);
    vec2 delta = mod(pixel,pitch) - mix(vec2(pad), vec2(pitch-pad), h.xy);
    float d = dot(delta,delta);
    float bright = h.z*h.z;
    bright *= bright;
    float core = exp2(-d * mix(2.95, 1.35, bright));
    float halo = exp2(-d * 0.19) * bright * bright * 0.082 * step(8.0,pitch);
    float light = (core + halo) * (0.13 + 1.68 * bright) * step(h.w, density);
    light *= 1.0-smoothstep(0.56*pad*pad,pad*pad,d);
    return mix(vec3(0.49,0.76,1.0), vec3(1.0,0.95,0.83), h.x) * light;
}

vec3 gpBalance(vec3 c) {
    c.g = max(c.g, min(c.r, c.b));
    return c;
}
`;

export const BAND_GLSL = /* glsl */ `
vec3 paintBand(vec2 p) {
    vec2 q = vec2(fract(p.x)*8.0, p.y);
    float haze = gpCloud(q + vec2(1.63,8.7), 8);
    float mass = gpCloud(q*2.0 + vec2(3.2,13.4), 16);
    float fold = gpCloud(q*4.0 + vec2(7.3,2.8), 32);
    vec2 warp = vec2(mass,fold);
    vec2 w = q + 0.105*warp;
    float cloud = gpCloud(w*8.0,64);
    float fray = gpCloud(w*32.0 + 3.5,256);
    float grit = gpNoise(q*256.0,2048);
    float y = q.y + 0.24*haze + 0.12*mass;
    float offset = (q.x-4.0)*0.58;
    float bulge = gpBell((q.x-4.0)*1.43) + 0.35*(gpBell(offset)+gpBell(offset-4.64)+gpBell(offset+4.64));
    float field = gpBell(y/(0.26+0.07*bulge)) * (0.27+0.41*bulge);
    float gas = exp2(1.8*mass + 1.32*cloud + 1.04*fray + 0.68*grit);
    vec3 light = vec3(0.0006,0.015,0.041)*gpBell(q.y*1.75)*exp2(1.1*haze);
    light += vec3(0.009,0.045,0.099)*field*exp2(cloud+0.65*fray);
    vec3 cloudColor = mix(vec3(0.43,0.68,0.91),vec3(1.0,0.93,0.81),
                          smoothstep(-0.54,0.72,haze+0.38*cloud+0.24*bulge));
    light += cloudColor * field * gas * (0.035+0.115*bulge)*exp2(-1.3*y);

    // 三條不同尺度的塵帶交錯，吸收背後的雲光與遠星。
    float lane = y + 0.27*fold + 0.119*cloud + 0.058*fray + 0.014*grit - 0.053;
    float split = y - 0.25*mass - 0.12*fold + 0.092*fray;
    float dust = gpBell(lane*12.0) + 0.57*gpBell(split*15.0)
               + 0.5*gpBell((lane+0.28*cloud-0.16)*22.0);
    dust *= exp2(1.64*fray + 1.23*fold + 0.56*grit + 1.4*mass);
    vec2 pixel = q*512.0;
    light += gpStars(pixel,4096,4.0,clamp(0.06+field*gas*0.56,0.0,0.96),1747u)
           * (0.10+0.25*field);
    light *= exp2(-vec3(2.42,2.56,2.73)*dust);
    // 亮星不畫在貼圖上：靠近時會放大糊掉，改由 sky.js 的 riverStars 畫
    return gpBalance(light) * (1.0-smoothstep(0.59,1.0,abs(p.y)));
}
`;

export const SPIRAL_GLSL = /* glsl */ `
vec2 gpTwist(vec2 p, float angle) {
    vec2 axis = cos(angle - vec2(0.0,1.570796327));
    return mat2(axis,vec2(-axis.y,axis.x))*p;
}

vec3 paintSpiral(vec2 p) {
    float r = length(p);
    if (r >= 0.95) return vec3(0.0);
    float spin = 4.1*log(1.0+5.6*r);
    vec2 q = gpTwist(p,spin);
    float knots = gpCloud(p*10.0+4.2,256);
    float stream = gpCloud(q*7.0+9.6,256);
    vec2 shear = gpTwist(p,spin*0.72+0.16*knots);
    float wisps = gpCloud(shear*23.0,256);
    float grain = gpCloud(p*96.0,512);
    float speck = gpNoise(p*612.0,2048);
    float angle = atan(q.y,q.x+1e-7) + 0.24*stream + 0.18*knots + 0.09*wisps;
    float phase = 3.0*angle + 0.78*cos(angle+0.4) + 0.78*knots + 0.52*grain;
    float ridge = exp2(3.2*(cos(phase)-1.0));
    float feather = exp2(5.1*(cos(phase*2.0 + 1.7*stream + 1.9*wisps)-1.0));
    float arms = (0.15 + ridge + 0.61*feather) * exp2(1.8*knots+1.65*wisps+1.18*grain);
    float disk = gpBell(r*2.35);
    float outer = smoothstep(0.13,0.66,r);
    float scatter = exp2(1.72*grain + 1.5*speck);
    vec3 gold = vec3(1.0,0.70,0.36);
    vec3 young = vec3(0.44,0.71,1.0);
    vec3 light = vec3(0.034,0.052,0.083)*gpBell(r*1.89);
    light += gold * (0.135*disk + 0.33*gpBell(r*6.2));
    light += mix(vec3(1.0,0.83,0.58),young,outer) * arms
           * gpBell(r*1.98) * (0.16+0.072*scatter);
    vec2 pixel = p*1024.0;
    light += gpStars(pixel,2048,4.0,min(0.94,0.055+disk*0.5+arms*0.21),691u)
           * (0.36+0.67*disk);

    float lane = phase+0.78+0.84*wisps+0.47*grain;
    float dust = exp2(8.0*(cos(lane)-1.0)) + 0.52*exp2(11.0*(cos(2.0*lane+1.6*stream)-1.0));
    dust = (dust + 0.14) * exp2(2.35*grain+1.39*wisps+1.13*speck)
         * smoothstep(0.045,0.22,r);
    light *= exp2(-vec3(1.3,1.91,2.54)*dust);
    float clusters = smoothstep(0.23,0.52,r)*gpBell((r-0.51)*3.5)
                   * arms * smoothstep(0.14,0.82,knots+grain+speck);
    light += young * min(0.75,clusters*0.16);
    light += gpStars(pixel,2048,8.0,min(0.86,0.11+0.31*arms),1537u)*1.2;
    light += gpStars(pixel+13.0,2048,16.0,0.37,401u)*1.35;
    light *= 1.0-smoothstep(0.57,0.95,r);
    light += vec3(1.0,0.935,0.77)*(0.56*gpBell(r*12.0)+0.81*gpBell(r*37.0));
    return gpBalance(min(light,vec3(2.08))) * (1.0-smoothstep(0.91,0.95,r));
}
`;
