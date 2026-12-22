#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBgTex; // Stacked 2048x2048: top half = NASA Blue Marble day, bottom half = NASA night city lights
uniform vec2 uBgSize;
uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uTilt;
uniform float uScroll;
uniform vec2 uTouch;
uniform float uTouchStrength;
uniform float uIntensity;
uniform float uBrightness;
uniform float uNightFactor;
uniform float uDayProgress; // 0.0..1.0 real local time of day
uniform int uPalette;

const float PI = 3.14159265359;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.xx + p3.yz) * p3.zy);
}

float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
}

float vnoise3(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    vec3 u = f * f * (3.0 - 2.0 * f);
    float n000 = hash13(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash13(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash13(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash13(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash13(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash13(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash13(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash13(i + vec3(1.0, 1.0, 1.0));
    return mix(
        mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
        mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y),
        u.z
    );
}

float fbm3(vec3 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) {
        v += a * vnoise3(p);
        p = p * 2.06 + vec3(7.1, 11.3, 5.9);
        a *= 0.5;
    }
    return v;
}

mat3 rotY(float a) {
    float c = cos(a), s = sin(a);
    return mat3(c, 0.0, s, 0.0, 1.0, 0.0, -s, 0.0, c);
}

mat3 rotX(float a) {
    float c = cos(a), s = sin(a);
    return mat3(1.0, 0.0, 0.0, 0.0, c, -s, 0.0, s, c);
}

void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y - 0.5);

    vec2 center = vec2(0.0, -0.04) + uTilt * 0.032 + vec2((uScroll - 0.5) * 0.05, 0.0);
    vec2 d = p - center;
    float radius = min(aspect * 0.44, 0.35);
    float dist = length(d);

    // Real-time Sun orbit based on local clock (plus touch horizontal scrub!)
    // Palette 1/2/3 let user also lock dramatic Sunrise / Dusk / Night orbit if desired
    float timePhase = uDayProgress;
    if (uPalette == 1) timePhase = 0.73; // Eternal Golden Sunset Terminator
    else if (uPalette == 2) timePhase = 0.27; // Eternal Dawn Crescent
    else if (uPalette == 3) timePhase = 0.92; // Deep Night City Lights

    float sunAngle = (timePhase - 0.5) * 6.2831853 + (uTouch.x - 0.5) * uTouchStrength * 2.4;
    vec3 sunDir = normalize(vec3(sin(sunAngle), 0.24 * sin(sunAngle * 0.5 + 0.7), cos(sunAngle)));

    // Pitch-black AMOLED starfield
    vec3 col = vec3(0.0);
    vec2 sUv = (p + uTilt * 0.06) * 16.0;
    vec2 sId = floor(sUv);
    vec2 sRnd = hash22(sId);
    float sD = length(fract(sUv) - 0.5 - (sRnd - 0.5) * 0.72);
    float twinkle = 0.65 + 0.35 * sin(uTime * (1.8 + sRnd.y * 3.5) + sRnd.x * 42.0);
    float star = smoothstep(0.052 * (0.4 + sRnd.x * 0.8), 0.0, sD) * step(0.77, sRnd.x) * twinkle;
    col += mix(vec3(0.76, 0.86, 1.0), vec3(1.0, 0.90, 0.76), sRnd.y) * star * 0.85;

    vec3 atmoBlue = vec3(0.24, 0.62, 1.00);
    vec3 sunsetCol = vec3(1.00, 0.46, 0.14);

    if (dist >= radius) {
        // Outer luminous Rayleigh atmospheric halo
        float edge = (dist - radius) / radius;
        vec3 outerN = normalize(vec3(d / max(dist, 0.0001), 0.0));
        float sunSide = smoothstep(-0.32, 0.72, dot(outerN, sunDir));
        float halo = exp(-edge * 15.0) * (0.12 + 0.88 * sunSide) * uIntensity;
        float softHalo = exp(-edge * 4.8) * 0.16 * sunSide * uIntensity;
        col += atmoBlue * (halo * 1.15 + softHalo);
    } else {
        vec2 nXY = d / radius;
        float nZ = sqrt(max(0.0, 1.0 - dot(nXY, nXY)));
        vec3 N = normalize(vec3(nXY, nZ));
        vec3 V = vec3(0.0, 0.0, 1.0);

        // Rotate globe smoothly (centered initially around Europe/Eurasia, slowly spinning)
        mat3 spin = rotX(0.32 - uTilt.y * 0.25) * rotY(-0.55 + uTime * 0.032 + uTilt.x * 0.35);
        vec3 sp = spin * N;

        // Spherical equirectangular UV
        float lon = atan(sp.x, sp.z); // -PI..PI
        float lat = asin(clamp(sp.y, -1.0, 1.0)); // -PI/2..PI/2
        float u = fract(lon / (2.0 * PI) + 0.5);
        float vLat = clamp(0.5 - lat / PI, 0.002, 0.998);

        // Sample REAL NASA Blue Marble (top half) & REAL NASA Black Marble night lights (bottom half)
        vec3 dayTex = texture(uBgTex, vec2(u, vLat * 0.496 + 0.002)).rgb;
        vec3 nightTex = texture(uBgTex, vec2(u, 0.502 + vLat * 0.496)).rgb;

        // Detect oceans vs continents from real NASA colors for ocean sun specular glint
        float oceanMask = smoothstep(0.06, 0.24, dayTex.b - max(dayTex.r, dayTex.g) * 0.85);

        // Soft drifting swirling 3D cloud deck
        vec3 cloudP = rotY(uTime * 0.015) * sp;
        vec3 swirl = vec3(fbm3(cloudP * 2.8), fbm3(cloudP * 2.8 + vec3(4.3)), fbm3(cloudP * 2.8 + vec3(8.7)));
        float clouds = fbm3(cloudP * 3.8 + (swirl - 0.5) * 1.25);
        float cloudAlpha = smoothstep(0.51, 0.80, clouds) * 0.72;

        // Solar diffuse lighting & sunset terminator band
        float NdotL = dot(N, sunDir);
        float diffuse = max(0.0, NdotL);
        float dayFactor = smoothstep(-0.08, 0.20, NdotL);
        float nightMask = smoothstep(0.08, -0.20, NdotL);
        float terminator = exp(-pow((NdotL - 0.01) * 8.0, 2.0));

        // Specular sunlight reflection on real Earth oceans
        vec3 H = normalize(sunDir + V);
        float spec = pow(max(0.0, dot(N, H)), 46.0) * oceanMask * (1.0 - cloudAlpha) * dayFactor;

        // Day surface + real clouds
        vec3 dayCol = dayTex * (0.02 + diffuse * 1.32) + vec3(0.95, 0.98, 1.0) * spec * 0.55;
        dayCol *= (1.0 - cloudAlpha * 0.22 * diffuse);
        vec3 cloudCol = mix(vec3(0.96, 0.98, 1.0), sunsetCol * 1.15, terminator * 0.78) * (0.015 + diffuse * 1.15);
        vec3 planet = mix(dayCol, cloudCol, cloudAlpha);

        // Warm golden sunset atmospheric glow along terminator
        planet += sunsetCol * terminator * (0.24 + 0.20 * cloudAlpha) * uIntensity;

        // REAL NASA Golden City Lights illuminating Europe, Russia, Asia, Americas at night!
        float cityLuma = max(nightTex.r, max(nightTex.g, nightTex.b));
        float cityGlow = smoothstep(0.16, 0.75, cityLuma);
        vec3 warmCity = mix(vec3(1.0, 0.62, 0.18), vec3(1.0, 0.92, 0.66), cityGlow) * cityGlow * 1.85;
        planet += warmCity * nightMask * (1.0 - cloudAlpha * 0.55) * uIntensity;

        // Inner Fresnel blue atmospheric rim
        float fresnel = pow(1.0 - max(0.0, N.z), 3.6);
        planet += atmoBlue * fresnel * (0.06 + 0.95 * smoothstep(-0.24, 0.45, NdotL)) * 1.2 * uIntensity;

        // Crisp anti-aliased sphere edge
        float edgeAA = smoothstep(radius, radius - 0.004, dist);
        col = mix(col, planet, edgeAA);
    }

    col *= uBrightness * mix(1.0, 0.86, uNightFactor);
    col = col / (1.0 + col * 0.20);
    fragColor = vec4(col, 1.0);
}
