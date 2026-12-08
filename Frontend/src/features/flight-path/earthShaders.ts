// GLSL for the globe.

// Day on the sunlit side, city lights on the dark side, a soft edge between them.
export const EARTH_SHADER = {
  vertexShader: `
    varying vec2 vUv;
    varying vec3 vDirection;
    void main() {
      vUv = uv;
      vDirection = normalize(position);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D dayMap;
    uniform sampler2D nightMap;
    uniform vec3 sun;
    uniform float daylight;
    varying vec2 vUv;
    varying vec3 vDirection;
    void main() {
      float height = dot(normalize(vDirection), sun);
      vec3 day = texture2D(dayMap, vUv).rgb;
      vec3 lights = texture2D(nightMap, vUv).rgb;
      vec3 lit = day * (0.55 + 0.75 * max(height, 0.0));
      vec3 dark = lights * 1.5 + day * 0.07;
      vec3 colour = mix(dark, lit, smoothstep(-0.12, 0.18, height));
      colour += vec3(0.12, 0.05, 0.0) * (1.0 - smoothstep(0.0, 0.1, abs(height))); // twilight tint
      // Light theme: a bright planet whose night side is only gently shaded, never black.
      vec3 bright = pow(day, vec3(0.65)) + vec3(0.03, 0.08, 0.14);
      vec3 gentle = mix(bright * 0.7 + lights * 0.4, bright * (1.0 + 0.25 * max(height, 0.0)), smoothstep(-0.12, 0.18, height));
      gl_FragColor = vec4(mix(colour, gentle, daylight), 1.0);
    }`,
};

// Blue glow around the planet, drawn on a slightly larger sphere seen from inside.
export const GLOW_SHADER = {
  vertexShader: `
    varying vec3 vNormal;
    void main() {
      vNormal = normalize(normalMatrix * normal);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    varying vec3 vNormal;
    void main() {
      float intensity = pow(max(0.0, 0.65 - dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.0);
      gl_FragColor = vec4(0.3, 0.6, 1.0, 1.0) * intensity;
    }`,
};
