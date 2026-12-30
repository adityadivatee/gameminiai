import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Grade the linear HDR scene into a sleek Makoto Shinkai / ufotable theatrical anime filmic look.
export function createSpiderVersePass(camera) {
  const SpiderVerseShader = {
    uniforms: {
      tDiffuse: { value: null },
      toneMappingExposure: { value: 1 },
      sceneDepth: { value: null },
      inverseProjection: { value: camera.projectionMatrixInverse },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uSpeedBlur: { value: 0.0 },
      uSeismic: { value: 0.0 },
      uDeadAmount: { value: 0.0 },
      uDeadFlash: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      #include <tonemapping_pars_fragment>
      uniform sampler2D tDiffuse;
      uniform sampler2D sceneDepth;
      uniform mat4 inverseProjection;
      uniform vec2 uResolution;
      uniform float uSpeedBlur;
      uniform float uSeismic;
      uniform float uDeadAmount;
      uniform float uDeadFlash;
      varying vec2 vUv;

      float luma(vec3 c) {
        return dot(c, vec3(0.2126, 0.7152, 0.0722));
      }

      vec3 positionAt(vec2 coord) {
        vec2 c = clamp(coord, 0.001, 0.999);
        vec4 p = inverseProjection * vec4(c * 2.0 - 1.0, texture2D(sceneDepth, c).r * 2.0 - 1.0, 1.0);
        float invW = (p.w >= 0.0 ? 1.0 : -1.0) / max(abs(p.w), 1e-5);
        return p.xyz * invW;
      }

      float viewDepthAt(vec2 coord) {
        return max(0.05, -positionAt(coord).z);
      }

      float contactShade(vec2 coord, vec3 p, float lum) {
        vec3 normal = cross(dFdx(p), dFdy(p));
        if (lum >= 1.5 || -p.z >= 100.0 || dot(normal, normal) < 1e-14) return 1.0;
        normal = normalize(normal);
        float occlusion = 0.0;
        vec2 radius = vec2(inverseProjection[1][1] / max(inverseProjection[0][0], 1e-5), 1.0)
                    * min(0.042, 0.215 / max(0.1, -p.z * inverseProjection[1][1]));
        for (int i = 0; i < 10; i++) {
          float a = float(i) * 2.39996;
          vec2 offset = vec2(cos(a), sin(a)) * radius * (0.12 + 0.088 * float(i));
          vec3 delta = positionAt(coord + offset) - p;
          float dist = length(delta);
          occlusion += max(0.0, dot(normal, delta) / max(0.001, dist) - 0.09)
                     * (1.0 - smoothstep(0.14, 0.95, dist));
        }
        return 1.0 - min(0.28, occlusion * 0.115) * (1.0 - smoothstep(55.0, 100.0, -p.z));
      }

      void main() {
        vec2 uv = vUv;

        // Clean theatrical sampling + 7-tap radial peripheral lens blur during high-speed flight.
        vec3 col = texture2D(tDiffuse, uv).rgb;
        if (uSpeedBlur > 0.005) {
          vec2 dir = uv - 0.5;
          float d = length(dir);
          // Keep center viewport crisp while giving unmistakably visible radial speed streaks along all outer edges!
          float edgeMask = smoothstep(0.24, 0.56, d) * uSpeedBlur;
          if (edgeMask > 0.002) {
            vec3 acc = col * 0.14;
            float w = 0.14;
            for (int i = 1; i <= 7; i++) {
              float t = float(i) * 0.011 * edgeMask;
              float wt = 0.12;
              vec2 sampleUv = clamp(uv - dir * t, 0.001, 0.999);
              acc += texture2D(tDiffuse, sampleUv).rgb * wt;
              w += wt;
            }
            col = acc / w;
          }
        }

        float lum = luma(col);

        // 1. Ultra-subtle, razor-thin, warm-tinted depth-edge refinement (replaces harsh comic ink).
        vec2 px = 1.0 / max(uResolution, vec2(1.0));
        vec3 center = positionAt(uv);
        float dC = max(0.05, -center.z);
        float depthEdge = 0.0;
        if (dC < 95.0 && lum < 2.5) {
        float dL = viewDepthAt(uv + vec2(-px.x, 0.0));
        float dR = viewDepthAt(uv + vec2( px.x, 0.0));
        float dU = viewDepthAt(uv + vec2( 0.0,  px.y));
        float dD = viewDepthAt(uv + vec2( 0.0, -px.y));
        float maxDiff = max(max(abs(dL - dC), abs(dR - dC)), max(abs(dU - dC), abs(dD - dC)));
        float relEdge = maxDiff / max(0.35, dC);
        depthEdge = smoothstep(0.065, 0.22, relEdge)
                        * (1.0 - smoothstep(40.0, 95.0, dC))
                        * (1.0 - smoothstep(1.2, 2.5, lum));
        }

        // 2. Soft contact ambient occlusion for grounded architecture & characters.
        col *= mix(contactShade(uv, center, lum), 1.0, smoothstep(0.65, 1.50, lum));

        // Subtle warm-bronze silhouette refinement (keeps forms crisp without cartoon outlines).
        col *= mix(vec3(1.0), vec3(0.84, 0.78, 0.74), depthEdge * 0.42);

        // 3. Makoto Shinkai / ufotable theatrical color science (linear HDR, pre-ACES):
        // Smooth filmic contrast curve.
        col = max(col, vec3(0.0));
        float gradedLum = luma(col);

        // Rich natural saturation via adaptive vibrance (protects highlights & already-vivid hues).
        float maxC = max(col.r, max(col.g, col.b));
        float minC = min(col.r, min(col.g, col.b));
        float satEst = maxC - minC;
        float vibrance = mix(1.065, 1.0, smoothstep(0.18, 0.65, satEst));
        col = max(vec3(0.0), mix(vec3(gradedLum), col, vibrance));

        // Warm golden sunlit highlight lift.
        float hiMask = smoothstep(0.38, 1.35, gradedLum);
        col *= mix(vec3(1.0), vec3(1.028, 1.012, 0.974), hiMask * 0.68);
        col += vec3(0.016, 0.010, 0.002) * hiMask * (1.0 - smoothstep(1.8, 3.8, gradedLum));

        // Cool indigo / periwinkle shadow depth.
        float shMask = 1.0 - smoothstep(0.02, 0.34, gradedLum);
        col = mix(col, col * vec3(0.92, 0.955, 1.08), shMask * 0.55);
        col += vec3(0.002, 0.003, 0.009) * shMask;

        // Open, airy theatrical lens vignette (+ GTA V monochrome/crimson death grade when uDeadAmount > 0).
        vec2 v = uv - 0.5;
        float vig = dot(v, v);
        col *= 1.0 - 0.16 * vig;

        // Heat and lens separation at the frame edges. Preserve the reticle.
        if(uSeismic>.003){
          float edge=smoothstep(.016,.38,vig);
          vec2 offset=v*edge*uSeismic*.033;
          vec3 fringe=vec3(texture2D(tDiffuse,uv+offset).r,col.g,texture2D(tDiffuse,uv-offset).b);
          col=mix(col,fringe,edge*uSeismic*.5);
          col+=vec3(1.,.29,.055)*uSeismic*(.09+edge*.49);
        }

        if (uDeadAmount > 0.001 || uDeadFlash > 0.001) {
          float deadLum = luma(col);
          // High-contrast GTA V gritty silver-noir monochrome with faint cold steel-crimson shadow tone
          vec3 noir = vec3(pow(max(0.0, deadLum), 1.16) * 1.08);
          noir *= vec3(1.04, 0.94, 0.94);
          col = mix(col, noir, clamp(uDeadAmount * 0.94, 0.0, 0.94));
          // Deep darkened radial cinema vignette closing in around edges
          col *= mix(1.0, max(0.14, 1.0 - vig * 2.15), uDeadAmount);
          // Sharp fatal hit crimson edge & screen pulse
          float edgeBlood = smoothstep(0.08, 0.58, vig);
          col = mix(col, col * vec3(1.55, 0.24, 0.20) + vec3(0.28, 0.015, 0.01) * edgeBlood, uDeadFlash);
        }

        // Same Three.js ACES and sRGB conversion as OutputPass, before FXAA.
        gl_FragColor = sRGBTransferOETF(vec4(ACESFilmicToneMapping(max(col, vec3(0.0))), 1.0));

      }
    `,
  };

  const pass=new ShaderPass(SpiderVerseShader);
  pass.material.toneMapped=false;
  return pass;
}
