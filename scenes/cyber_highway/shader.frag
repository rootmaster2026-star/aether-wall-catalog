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

void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y);
    vec2 cam = uTilt * 0.05 + vec2((uScroll - 0.5) * 0.08, 0.0);

    vec3 neonGrid = vec3(1.00, 0.18, 0.62);
    vec3 neonRoad = vec3(0.18, 0.92, 1.00);
    vec3 sunTop   = vec3(1.00, 0.85, 0.30);
    vec3 sunBot   = vec3(1.00, 0.18, 0.52);

    if (uPalette == 1) {
        neonGrid = vec3(0.22, 0.62, 1.00);
        neonRoad = vec3(0.68, 0.32, 1.00);
        sunTop   = vec3(0.65, 0.94, 1.00);
        sunBot   = vec3(0.24, 0.36, 1.00);
    } else if (uPalette == 2) {
        neonGrid = vec3(0.12, 0.95, 0.62);
        neonRoad = vec3(0.18, 0.82, 1.00);
        sunTop   = vec3(0.72, 1.00, 0.80);
        sunBot   = vec3(0.06, 0.62, 0.52);
    } else if (uPalette == 3) {
        neonGrid = vec3(1.00, 0.72, 0.28);
        neonRoad = vec3(1.00, 0.92, 0.68);
        sunTop   = vec3(1.00, 0.96, 0.82);
        sunBot   = vec3(0.88, 0.42, 0.12);
    }

    float horizon = 0.46 + cam.y * 0.4;
    vec3 col = vec3(0.008, 0.006, 0.016);

    if (vUv.y >= horizon) {
        // Starry AMOLED upper sky + glowing synthwave sun
        float skyH = vUv.y - horizon;
        col += mix(neonGrid, vec3(0.03, 0.01, 0.08), smoothstep(0.0, 0.38, skyH)) * 0.22 * uIntensity;

        vec2 sunCenter = vec2(cam.x * 0.6, horizon + 0.14);
        float sunR = min(aspect * 0.30, 0.19);
        float dSun = length(p - sunCenter);
        float sunMask = smoothstep(sunR + 0.004, sunR - 0.004, dSun);
        // Retro horizontal scanline slices on lower half of sun
        float sliceY = (p.y - (sunCenter.y - sunR)) / (sunR * 2.0);
        float stripes = smoothstep(0.18, 0.25, fract(sliceY * 12.0 - uTime * 0.35)) + smoothstep(0.45, 0.62, sliceY);
        vec3 sunCol = mix(sunBot, sunTop, clamp(sliceY, 0.0, 1.0));
        col += sunCol * sunMask * clamp(stripes, 0.0, 1.0) * 1.15;
        col += sunBot * exp(-dSun * 4.5) * 0.45 * uIntensity;

        // Stars above horizon
        vec2 stUv = (p + cam * 0.2) * 16.0;
        float stRnd = hash12(floor(stUv));
        float star = smoothstep(0.05, 0.0, length(fract(stUv) - 0.5)) * step(0.84, stRnd) * (1.0 - sunMask);
        col += vec3(0.90, 0.94, 1.0) * star * 0.7;

        // Wireframe jagged horizon mountains
        float mX = (p.x + cam.x) * 6.5;
        float ridge = horizon + (0.04 + 0.08 * vnoise(vec2(mX, 2.1))) * smoothstep(0.04, 0.22, abs(p.x));
        if (vUv.y < ridge) {
            float edge = smoothstep(0.012, 0.0, ridge - vUv.y);
            col = vec3(0.012, 0.008, 0.022) + neonGrid * edge * 1.2 * uIntensity;
        }
    } else {
        // Infinite 3D perspective neon grid & rushing cyber highway
        float z = 0.26 / max(horizon - vUv.y, 0.004);
        float x = (p.x + cam.x * 1.2) * z;
        float speedZ = z + uTime * (4.8 + uTouchStrength * 3.5);

        float fog = exp(-z * 0.085);

        // Glowing terrain grid outside highway
        vec2 g = abs(fract(vec2(x * 0.55, speedZ * 0.45) - 0.5) - 0.5) / max(0.015, z * 0.014);
        float gridLine = 1.0 - min(min(g.x, g.y), 1.0);
        gridLine = smoothstep(0.1, 0.95, gridLine);

        float roadW = 1.35;
        float onRoad = smoothstep(roadW + 0.15, roadW - 0.05, abs(x));
        float roadEdge = exp(-abs(abs(x) - roadW) * 14.0);
        float centerDash = exp(-abs(x) * 18.0) * step(0.45, fract(speedZ * 0.32));

        col = vec3(0.010, 0.008, 0.018);
        col += neonGrid * gridLine * (1.0 - onRoad) * 0.95 * fog * uIntensity;
        col += neonRoad * (roadEdge * 1.35 + centerDash * 0.95) * fog * uIntensity;

        // Horizon neon reflection glow
        col += mix(neonGrid, sunBot, 0.5) * exp(-(horizon - vUv.y) * 18.0) * 0.55 * uIntensity;
    }

    // Touch speed shockwave
    vec2 touchP = vec2((uTouch.x - 0.5) * aspect, uTouch.y);
    float tDist = length(p - touchP);
    col += neonRoad * exp(-pow((tDist - (1.0 - uTouchStrength) * 0.3) * 18.0, 2.0)) * uTouchStrength * 0.75;

    col *= uBrightness * mix(1.0, 0.78, uNightFactor);
    col = col / (1.0 + col * 0.22);
    fragColor = vec4(col, 1.0);
}
