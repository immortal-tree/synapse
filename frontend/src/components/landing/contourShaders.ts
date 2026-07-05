export const contourVertexShader = /* glsl */ `
attribute float aPhase;
attribute float aAmplitude;

uniform float uTime;
uniform vec2 uProbe;
uniform float uProbeRadius;
uniform float uProbeStrength;
uniform float uIdleEnabled;

varying float vAlpha;
varying float vGlow;

void main() {
  vec3 instancePos = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);

  float bob = sin(uTime * 0.6 + aPhase) * aAmplitude * uIdleEnabled;

  vec2 toInstance = instancePos.xz - uProbe;
  float dist = length(toInstance);
  float falloff = smoothstep(uProbeRadius, 0.0, dist);
  vec2 pushDir = dist > 0.0001 ? normalize(toInstance) : vec2(0.0);
  vec2 push = pushDir * falloff * uProbeStrength;
  float lift = falloff * uProbeStrength * 0.5;

  vec4 worldPos = instanceMatrix * vec4(position, 1.0);
  worldPos.y += bob + lift;
  // taller fragments (higher local y) lean further, giving a magnetic-sway feel
  float leanFactor = 1.0 + position.y * 0.6;
  worldPos.x += push.x * leanFactor;
  worldPos.z += push.y * leanFactor;

  vAlpha = 0.28 + falloff * 0.55;
  vGlow = falloff;

  gl_Position = projectionMatrix * modelViewMatrix * worldPos;
}
`;

export const contourFragmentShader = /* glsl */ `
precision mediump float;

uniform vec3 uColor;
varying float vAlpha;
varying float vGlow;

void main() {
  vec3 color = uColor + vGlow * 0.4;
  gl_FragColor = vec4(color, vAlpha * 0.55);
}
`;
