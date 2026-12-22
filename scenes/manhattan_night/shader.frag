#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uBgTex; // Real 4K helicopter aerial night photo of Midtown Manhattan skyscrapers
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
uniform int uPalette;

float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

// Fast-moving timelapse car light stream along an arbitrary real 2D avenue segment (A -> B) in UV space!
float avenueTraffic(vec2 uv, vec2 a, vec2 b, float width, float speed, float density, float time, float seed) {
    vec2 ab = b - a;
    float len = length(ab);
    vec2 dir = ab / max(len, 0.0001);
    vec2 rel = uv - a;
    float along = dot(rel, dir);
    float across = abs(rel.x * dir.y - rel.y * dir.x);

    // Fade smoothly at ends of avenue
    float endMask = smoothstep(-0.02, 0.06, along) * smoothstep(len + 0.02, len - 0.06, along);
    float laneMask = exp(-pow(across / width, 2.0)) * endMask;
    if (laneMask < 0.002) return 0.0;

    float tPos = (along / len) * density - time * speed;
    float id = floor(tPos);
    float f = fract(tPos);
    float rnd = hash12(vec2(id, seed));
    if (rnd < 0.35) return 0.0;

    float headPos = 0.88;
    float behind = headPos - f;
    float trailLen = mix(0.24, 0.68, rnd);
    float head = exp(-pow((f - headPos) * 28.0, 2.0)) * 1.5;
    float trail = step(0.0, behind) * exp(-behind / trailLen * 4.2) * 0.95;
    return laneMask * (head + trail) * (0.65 + 0.55 * rnd);
}

void main() {
    float screenAspect = uResolution.x / max(uResolution.y, 1.0);
    float bgAspect = uBgSize.x / max(uBgSize.y, 1.0);

    vec2 uv = vUv - 0.5;
    if (bgAspect > screenAspect) {
        uv.x *= screenAspect / bgAspect;
    } else {
        uv.y *= bgAspect / screenAspect;
    }

    // Smooth helicopter drift + 3D gyroscope aerial parallax
    float breath = 0.935 - 0.012 * sin(uTime * 0.38);
    vec2 parallax = clamp(uTilt * 0.032 + vec2((uScroll - 0.5) * 0.024, 0.0), vec2(-0.036), vec2(0.036));
    vec2 imgUv = uv * breath + parallax;
    vec2 sampleUv = clamp(vec2(imgUv.x + 0.5, 0.5 - imgUv.y), 0.002, 0.998);

    // Real photograph of Manhattan skyscrapers at night
    vec3 col = texture(uBgTex, sampleUv).rgb;

    // Optional subtle color grading via palettes
    vec3 headCol = vec3(1.00, 0.92, 0.72); // Warm realistic headlights
    vec3 tailCol = vec3(1.00, 0.14, 0.08); // Vivid crimson taillights
    if (uPalette == 1) { // Cyberpunk Cool Blue Tint
        col *= vec3(0.84, 0.94, 1.15);
        headCol = vec3(0.45, 0.92, 1.00);
        tailCol = vec3(1.00, 0.18, 0.65);
    } else if (uPalette == 2) { // Emerald Night
        col *= vec3(0.85, 1.06, 0.98);
        headCol = vec3(0.55, 1.00, 0.82);
        tailCol = vec3(1.00, 0.42, 0.12);
    } else if (uPalette == 3) { // Deep Golden Noir
        col *= vec3(1.08, 0.96, 0.82);
        headCol = vec3(1.00, 0.88, 0.58);
        tailCol = vec3(0.96, 0.20, 0.10);
    }

    // Subtle organic twinkling on existing bright skyscraper window lights in the real photo!
    float luma = dot(col, vec3(0.299, 0.587, 0.114));
    vec2 winCell = floor(sampleUv * vec2(180.0, 360.0));
    float winRnd = hash12(winCell);
    float twinkle = 0.88 + 0.24 * sin(uTime * (2.0 + winRnd * 5.0) + winRnd * 60.0);
    col *= mix(1.0, twinkle, smoothstep(0.42, 0.88, luma) * 0.55 * uIntensity);

    // Traffic speed boosts smoothly when touching the screen!
    float tTraffic = uTime * (1.0 + uTouchStrength * 0.65);

    // REAL-TIME TIMELAPSE CAR LIGHT TRAILS calibrated pixel-accurately onto Manhattan's real avenues in bg.jpg!
    // (sampleUv: x=0..1 left-to-right, y=0..1 top-to-bottom)
    // 1. Fifth Avenue (wide glowing avenue right of Empire State: (0.61, 0.99) -> (0.97, 0.45))
    float ave5Head = avenueTraffic(sampleUv, vec2(0.628, 0.99), vec2(0.975, 0.46), 0.0095, 1.45, 7.0, tTraffic, 1.1)
                   + avenueTraffic(sampleUv, vec2(0.642, 0.99), vec2(0.985, 0.47), 0.0075, 1.95, 5.5, tTraffic, 1.2) * 0.85;
    float ave5Tail = avenueTraffic(sampleUv, vec2(0.955, 0.45), vec2(0.602, 0.99), 0.0095, 1.35, 7.0, tTraffic, 1.3)
                   + avenueTraffic(sampleUv, vec2(0.942, 0.44), vec2(0.590, 0.99), 0.0075, 1.80, 5.5, tTraffic, 1.4) * 0.85;

    // 2. 34th Street West segment (glowing street left of Empire State: (0.04, 0.68) -> (0.28, 0.74))
    float st34WHead = avenueTraffic(sampleUv, vec2(0.04, 0.692), vec2(0.28, 0.745), 0.0085, 1.55, 4.5, tTraffic, 2.1);
    float st34WTail = avenueTraffic(sampleUv, vec2(0.28, 0.732), vec2(0.04, 0.678), 0.0085, 1.45, 4.5, tTraffic, 2.2);

    // 3. 34th Street East segment (crossing Fifth Ave to right edge: (0.72, 0.81) -> (0.99, 0.88))
    float st34EHead = avenueTraffic(sampleUv, vec2(0.72, 0.815), vec2(0.99, 0.888), 0.0085, 1.50, 4.5, tTraffic, 3.1);
    float st34ETail = avenueTraffic(sampleUv, vec2(0.99, 0.874), vec2(0.72, 0.802), 0.0085, 1.40, 4.5, tTraffic, 3.2);

    // 4. 33rd Street (running right below Empire State base into Fifth Ave: (0.28, 0.85) -> (0.68, 0.96))
    float st33Head = avenueTraffic(sampleUv, vec2(0.28, 0.855), vec2(0.68, 0.962), 0.0080, 1.30, 5.0, tTraffic, 4.1);
    float st33Tail = avenueTraffic(sampleUv, vec2(0.68, 0.950), vec2(0.28, 0.842), 0.0080, 1.25, 5.0, tTraffic, 4.2);

    float totalHead = (ave5Head + st34WHead + st34EHead + st33Head) * uIntensity;
    float totalTail = (ave5Tail + st34WTail + st34ETail + st33Tail) * uIntensity;

    col += headCol * totalHead * 1.25;
    col += tailCol * totalTail * 1.45;

    // Blinking red aviation beacon at the exact tip of the Empire State Building spire!
    float spireDist = length((sampleUv - vec2(0.492, 0.125)) * vec2(1.0, 2.0));
    float beacon = smoothstep(0.15, 0.95, sin(uTime * 3.1));
    col += vec3(1.0, 0.16, 0.10) * exp(-spireDist * 55.0) * beacon * 1.3;

    // Subtle touch golden light-wave ripple
    vec2 touchP = vec2((uTouch.x - 0.5) * screenAspect, uTouch.y - 0.5);
    float tDist = length(uv - touchP);
    col += mix(headCol, tailCol, 0.45) * exp(-tDist * 6.5) * uTouchStrength * 0.24;

    // Clean AMOLED dark upper vignette for crisp status bar & clock legibility
    float topDark = smoothstep(1.0, 0.74, vUv.y);
    float vig = 1.0 - smoothstep(0.50, 1.18, length(uv));
    col *= mix(0.62, 1.0, topDark) * mix(0.80, 1.0, vig);
    col *= uBrightness * mix(1.0, 0.78, uNightFactor);
    col = col / (1.0 + col * 0.18);
    fragColor = vec4(col, 1.0);
}
