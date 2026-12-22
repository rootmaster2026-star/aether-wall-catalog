#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uTilt;
uniform float uScroll;
uniform vec2 uTouch;
uniform float uTouchStrength;
uniform float uIntensity;
uniform float uBrightness;
uniform float uNightFactor;
uniform int uPalette;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
        mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
        u.y
    );
}

float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) {
        v += a * vnoise(p);
        p = p * 2.05 + vec2(3.1, 7.4);
        a *= 0.5;
    }
    return v;
}

void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y);
    vec2 cam = uTilt * 0.04 + vec2((uScroll - 0.5) * 0.07, 0.0);

    vec3 stormCol = vec3(0.06, 0.16, 0.28);
    vec3 beamCol  = vec3(1.00, 0.92, 0.72);
    vec3 seaCol   = vec3(0.03, 0.10, 0.18);
    if (uPalette == 1) {
        stormCol = vec3(0.14, 0.10, 0.30);
        beamCol  = vec3(0.72, 0.92, 1.00);
        seaCol   = vec3(0.05, 0.06, 0.18);
    } else if (uPalette == 2) {
        stormCol = vec3(0.03, 0.20, 0.18);
        beamCol  = vec3(0.65, 1.00, 0.86);
        seaCol   = vec3(0.02, 0.12, 0.12);
    } else if (uPalette == 3) {
        stormCol = vec3(0.22, 0.12, 0.08);
        beamCol  = vec3(1.00, 0.82, 0.45);
        seaCol   = vec3(0.10, 0.06, 0.05);
    }

    float horizon = 0.34;
    float stormCycle = mod(uTime * 0.55, 6.2);
    float lightning = clamp(exp(-stormCycle * 10.0) * (0.5 + 0.5 * sin(uTime * 42.0)) + uTouchStrength * 0.85, 0.0, 1.0);

    // 1. Dark stormy sky with rolling clouds & lightning illumination
    float clouds = fbm(vec2(p.x * 2.6 + uTime * 0.08 + cam.x, vUv.y * 3.4));
    vec3 col = vec3(0.008, 0.012, 0.020);
    col += stormCol * clouds * (0.65 + 1.45 * lightning) * smoothstep(0.96, horizon, vUv.y) * uIntensity;

    // 2. Sweeping volumetric Lighthouse beam rotating in 3D across the mist!
    vec2 lampPos = vec2(0.12, 0.46) - cam * 0.4;
    vec2 toLamp = p - lampPos;
    float sweep = sin(uTime * 0.85);
    vec2 beamDir = normalize(vec2(sweep * 1.15 - 0.15, 0.10 + cos(uTime * 0.85) * 0.06));
    float along = dot(toLamp, beamDir);
    float perp = abs(toLamp.x * beamDir.y - toLamp.y * beamDir.x);
    float cone = exp(-perp / max(0.025, 0.018 + max(0.0, along) * 0.22)) * step(0.0, along) * exp(-along * 1.6);
    float lampGlow = exp(-length(toLamp) * 28.0);
    float beamVis = 0.45 + 0.55 * abs(cos(uTime * 0.85));
    col += beamCol * (cone * 0.65 * beamVis + lampGlow * 1.6) * uIntensity;

    // 3. Cliff & Lighthouse silhouette
    vec2 lp = p + cam * 0.4;
    float tower = step(abs(lp.x - 0.12), mix(0.018, 0.010, clamp((lp.y - 0.34) / 0.13, 0.0, 1.0)))
                * step(0.32, lp.y) * step(lp.y, 0.465);
    float cliff = smoothstep(0.005, -0.005, lp.y - (0.31 + 0.05 * exp(-pow((lp.x - 0.14) * 9.0, 2.0))));
    if (vUv.y >= horizon - 0.04) {
        col = mix(col, vec3(0.01, 0.012, 0.018), max(tower, cliff));
    }

    // 4. Turbulent rolling storm ocean waves below horizon
    if (vUv.y < horizon) {
        float depth = (horizon - vUv.y) / horizon;
        float w1 = sin(p.x * 16.0 / (0.25 + depth) + uTime * 2.2 + fbm(vec2(p.x * 6.0, depth * 8.0 - uTime)) * 3.0);
        float foam = smoothstep(0.72, 0.98, w1 * 0.5 + 0.5) * (0.25 + 0.65 * depth);
        vec3 water = seaCol * (0.65 + 0.85 * (w1 * 0.5 + 0.5) + lightning * 1.1);
        // Lighthouse beam reflection shimmering across waves
        float refBeam = exp(-pow((p.x - (lampPos.x + sweep * 0.22)) * 5.5, 2.0)) * (0.4 + 0.6 * w1);
        water += beamCol * max(0.0, refBeam) * 0.32 * beamVis * uIntensity;
        water += vec3(0.70, 0.82, 0.92) * foam * 0.22 * (1.0 + lightning);
        col = water;
    }

    // Slanted storm rain streaks
    vec2 rUv = vec2(p.x + p.y * 0.18, p.y) * vec2(22.0, 3.2);
    rUv.y += uTime * 5.8;
    float rRnd = hash12(floor(rUv));
    float rain = exp(-abs(fract(rUv.x) - 0.5) * 32.0) * step(0.65, rRnd) * 0.25;
    col += vec3(0.75, 0.88, 1.0) * rain * uIntensity;

    col *= uBrightness * mix(1.0, 0.78, uNightFactor);
    col = col / (1.0 + col * 0.22);
    fragColor = vec4(col, 1.0);
}
