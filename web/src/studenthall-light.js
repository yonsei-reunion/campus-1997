// The two storeys share materials. Pack their plans side by side, each with a margin
// around the outer walls. R: light on the room, G: ceiling glow, B: blurred tubes.
// The cost per pixel is independent of the number of lamps.
import * as THREE from 'three';
import { canvas, tex } from './indoorkit.js';

export function hallLight(room, basement, ceiling, lowerCeiling, glass, well) {
  const px = room.o.mobile ? 8 : 16, width = 44, depth = 28, start = 12;
  const map = tex(canvas(2 * width * px, depth * px, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.scale(px, px);
    ctx.globalCompositeOperation = 'lighter';
    const pool = (u, v, w, d, color) => {
      ctx.save();
      ctx.translate(u, v);
      ctx.scale(w, d);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, color);
      g.addColorStop(0.5, color + '60');
      g.addColorStop(1, color + '00');
      ctx.fillStyle = g;
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    };
    for (const [u, v, h] of room.fixtures) {
      const x = u - start + (h < 0 ? width : 0);
      pool(x, v, 2.8, 3.2, '#870000');
      pool(x, v, 1.1, 1.65, '#006800');
      pool(x, v, 0.43, 1.12, '#00b0ff');
    }
    // Warm light on the lettering over 보람샘.
    for (const v of [6.72, 7.5, 8.28]) pool(21.12 - start, v, 0.6, 0.72, '#920000');
  }), 1, 1, false);
  map.flipY = false;
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const { x, y, z, c, s } = room.f;
  const uniforms = {
    hallMap: { value: map },
    hallWell: { value: new THREE.Vector4(...well) },
    hallFrame: { value: new THREE.Vector4(x, y, c, s) },
    hallLevels: { value: new THREE.Vector4(z, basement, ceiling, lowerCeiling) },
    hallPlan: { value: new THREE.Vector4(start, width, depth, glass) },
  };
  for (const [name, m] of Object.entries(room.M)) {
    if (!m.isMeshStandardMaterial || ['lamp', 'pane', 'step', 'nosing', 'rail'].includes(name)) continue;
    const mode = name === 'stairWall' ? 'stair' : name === 'ceil' ? 'ceiling' : ['floor', 'floorB', 'top', 'paleTop'].includes(name) ? 'polished' : 'matte';
    m.customProgramCacheKey = () => 'studenthall-' + mode;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 hallPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nhallPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 hallPos;
        uniform sampler2D hallMap;
        uniform vec4 hallFrame, hallLevels, hallPlan, hallWell;
        vec2 hallUV(vec3 p) {
          vec2 d = vec2(p.x, -p.z) - hallFrame.xy;
          return vec2(dot(d, hallFrame.zw), dot(d, vec2(-hallFrame.w, hallFrame.z)));
        }`)
        .replace('#include <opaque_fragment>', `
          vec2 uv = hallUV(hallPos);
          float h = hallPos.y - hallLevels.x;
          float low = step(h, hallLevels.w + 0.01);
          float above = h - low * hallLevels.y;
          float below = mix(hallLevels.z, hallLevels.w, low) - h;
          vec2 scale = vec2(2.0 * hallPlan.y, hallPlan.z);
          vec2 at = uv + vec2(low * hallPlan.y - hallPlan.x, 0.);
          vec3 light = texture2D(hallMap, at / scale).rgb;
          float windowLight = (1.0 - low) * smoothstep(20.95, 21.1, uv.x) *
                              (1.0 - smoothstep(hallPlan.w, hallPlan.w + 6., uv.y));
          vec3 tint = mix(vec3(1., 0.99, 0.96), vec3(0.84, 1.01, 1.09), low);
          ${mode === 'stair' ? `
            // The side walls span both floors. Blend their light across the opening.
            float t = 1. - smoothstep(hallLevels.y, 0., h);
            vec2 upper = (uv - vec2(hallPlan.x, 0.)) / scale;
            light = mix(texture2D(hallMap, upper), texture2D(hallMap, upper + vec2(0.5, 0.)), t).rgb;
            tint = mix(vec3(1., 0.99, 0.96), vec3(0.84, 1.01, 1.09), t);
            float k = (0.38 + 1.68 * light.r) * (1.0 - 0.43 * exp(-abs(h - hallLevels.y) * 6.0));
          ` : mode === 'ceiling' ? `
            float k = 0.46 + 0.45 * light.r + 1.75 * light.g;
          ` : `
            float k = 0.38 + 1.68 * light.r;
            ${mode === 'matte' ? `
              // No floor to cast a shadow across the open stairwell.
              vec2 edge = max(hallWell.xz - uv, uv - hallWell.yw);
              float floorHere = max(low, smoothstep(0., 0.16, max(edge.x, edge.y)));
              k *= (1.0 - 0.43 * floorHere * exp(-abs(above) * 6.0)) * (0.62 + 0.38 * smoothstep(0., 0.55, below));
            ` : ''}
          `}
          outgoingLight *= k * tint + vec3(0.53, 0.64, 0.8) * windowLight;
          ${mode === 'polished' ? `
            // Where the reflected sight line meets the ceiling. Fade before the
            // walls, and suppress reflections from the other half of the atlas.
            vec2 ray = (uv - hallUV(cameraPosition)) * below / max(0.1, cameraPosition.y - hallPos.y);
            vec2 hit = uv + ray;
            float fade = (1. - smoothstep(3., 9., length(ray))) *
                         smoothstep(0., 0.8, min(hit.y - hallPlan.w, 24.5 - hit.y));
            outgoingLight += vec3(0.25, 0.28, 0.3) * fade * texture2D(hallMap, (at + ray) / scale).b;
          ` : ''}
          #include <opaque_fragment>`);
    };
  }
  return map;
}
