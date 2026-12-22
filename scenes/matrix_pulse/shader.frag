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

float glyph(vec2 uv, float seed) {
    vec2 g = floor(uv * vec2(3.0, 4.0));
    float on = step(0.45, hash12(g + seed * 17.3));
    vec2 f = fract(uv * vec2(3.0, 4.0));
    float seg = step(0.18, f.x) * step(f.x, 0.82) * step(0.18, f.y) * step(f.y, 0.82);
    return on * seg;
}

void main() {
    float aspect = uResolution.x / max(uResolution.y, 1.0);
    vec2 p = vec2((vUv.x - 0.5) * aspect, vUv.y);
    vec2 shift = uTilt * 0.06 + vec2((uScroll - 0.5) * 0.12, 0.0);

    vec3 mainCol = vec3(0.14, 0.96, 0.54);
    vec3 headCol = vec3(0.86, 1.00, 0.92);
    if (uPalette == 1) {
        mainCol = vec3(0.18, 0.76, 1.00);
        headCol = vec3(0.88, 0.97, 1.00);
    } else if (uPalette == 2) {
        mainCol = vec3(0.95, 0.22, 0.72);
        headCol = vec3(1.00, 0.86, 0.96);
    } else if (uPalette == 3) {
        mainCol = vec3(1.00, 0.76, 0.28);
        headCol = vec3(1.00, 0.96, 0.84);
    }

    vec3 col = vec3(0.0); // True pitch-black AMOLED background

    vec2 touchP = vec2((uTouch.x - 0.5) * aspect, uTouch.y);
    float tDist = length(p - touchP);
    float tWave = exp(-pow((tDist - (1.0 - uTouchStrength) * 0.35) * 16.0, 2.0)) * uTouchStrength;

    // 2 parallax depth layers of crisp digital glyph rain
    for (int layer = 0; layer < 2; layer++) {
        float fl = float(layer);
        float cols = (layer == 0) ? 26.0 : 42.0;
        vec2 uv = (p + shift * (0.5 + fl * 0.5)) * vec2(cols, cols * 0.82);
        float colId = floor(uv.x);
        float speed = (1.6 + hash12(vec2(colId, fl + 3.0)) * 3.4) * (1.0 - fl * 0.3);
        float offset = hash12(vec2(colId, fl + 9.0)) * 20.0;

        float streamY = uv.y + uTime * speed + offset;
        float rowId = floor(streamY);
        float tail = fract(streamY * 0.085);

        float head = smoothstep(0.92, 1.0, tail);
        float trail = pow(tail, 3.2) * step(0.15, tail);
        float charSeed = floor(uTime * 5.0 + hash12(vec2(colId, rowId)) * 30.0);
        float g = glyph(fract(vec2(uv.x, streamY)), charSeed);

        vec3 streamCol = mix(mainCol, headCol, head);
        col += streamCol * g * (trail * 0.85 + head * 1.4) * (1.0 - fl * 0.45) * uIntensity;
    }

    col += headCol * tWave * 0.85;
    col *= uBrightness * mix(1.0, 0.78, uNightFactor);
    col = col / (1.0 + col * 0.20);
    fragColor = vec4(col, 1.0);
}
