// The two storeys share materials. Pack their plans side by side, each with a margin
// around the outer walls. R: light on the room, G: ceiling glow, B: blurred tubes.
// The cost per pixel is independent of the number of lamps.
//
// The shade under the tables, chairs and counters and at the foot of the walls and columns: each storey is drawn once
// from above (what stands under a cut plane below the lamps and door heads), its heights blurred into one picture of
// the plan: R the mean height about a spot and G the mean of its square over a wide kernel, B and A the same over a
// narrow one. A face at height h is then lit by the part of the kernel that is not higher than itself
// (variance / (variance + (mean - h)^2), as a variance shadow map read from above): one sample for a floor, the same
// for a wall a little before its face. Where nothing is drawn (beyond the walls) counts as solid.
// That shade lies straight under things, where one seldom sees it. The lamps stand all over the ceiling, so a thing
// also dims the floor beside it, the further the taller it is: a second picture holds, for a spot of the floor, how
// much of an evenly lit ceiling the things about it hide (the horizon each way round, as they rise over the floor
// within 3 m: cos^2 of its height is what is left of that way's light).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { canvas, tex } from './indoorkit.js';

const CUT = [2.25, 2.15], DROP = [3.7, 0.5];   // the cut plane over each storey's floor, how far under the floor is drawn (the stair's hole)
const DIRS = 20, STEPS = 14, GROW = 1.38;      // the floor's picture: ways round, steps out (0.05 m … 3.3 m)
const WIDE = 0.42, TIGHT = 0.075;           // the two kernels' sigma (m)
const STRONG = ['0.8', '0.5', '0.76'];     // how dark each kernel makes what it covers wholly, and the floor's picture

const BLUR = `
  uniform sampler2D tSrc; uniform vec2 uStep, uTexel, uSigma; uniform vec4 uCut; uniform float uFirst; varying vec2 vUv;
  void main() {
    float low = step(0.5, vUv.x);
    vec4 acc = vec4(0.); vec2 sum = vec2(0.);
    for (int i = -TAPS; i <= TAPS; i++) {
      vec2 p = vUv + uStep * float(i);
      p.x = clamp(p.x, low * 0.5 + uTexel.x, low * 0.5 + 0.5 - uTexel.x);
      p.y = clamp(p.y, uTexel.y, 1. - uTexel.y);
      vec4 s = texture2D(tSrc, p);
      if (uFirst > 0.5) {
        // (nothing drawn: solid up to the cut)
        float h = s.r > 0.9995 ? mix(uCut.x, uCut.z, low) : mix(uCut.x, uCut.z, low) - s.r * mix(uCut.y, uCut.w, low);
        s = vec4(h, h * h, h, h * h);
      }
      vec2 w = exp(-float(i * i) / (2. * uSigma * uSigma));
      acc += vec4(s.rg * w.x, s.ba * w.y); sum += w;
    }
    gl_FragColor = vec4(acc.rg / sum.x, acc.ba / sum.y);
  }`;

const FLOOR = `
  uniform sampler2D tSrc; uniform vec2 uTexel, uPx; uniform vec4 uCut; varying vec2 vUv;
  float high(vec2 p, float low) {
    p.x = clamp(p.x, low * 0.5 + uTexel.x, low * 0.5 + 0.5 - uTexel.x);
    p.y = clamp(p.y, uTexel.y, 1. - uTexel.y);
    float d = texture2D(tSrc, p).r, cut = mix(uCut.x, uCut.z, low);
    return d > 0.9995 ? cut : cut - d * mix(uCut.y, uCut.w, low);
  }
  void main() {
    float low = step(0.5, vUv.x), seen = 0.;
    float turn = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    for (int j = 0; j < DIRS; j++) {
      float a = (float(j) + turn) * 6.2831853 / float(DIRS), rise = 0., r = 0.05;
      vec2 dir = vec2(cos(a), sin(a)) * uPx * uTexel;
      for (int i = 0; i < STEPS; i++) {
        rise = max(rise, high(vUv + dir * r, low) / r);
        r *= GROW;
      }
      seen += 1. / (1. + rise * rise);
    }
    gl_FragColor = vec4(1. - seen / float(DIRS));
  }`;

// room.shadeHide(o): what is left out of the drawing from above (panes, the walker)
function hallShade(room, basement, start, width, depth, v0) {
  const r = room.o.renderer;
  if (!r || !(r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float'))) return null;
  const px = room.o.mobile ? 12 : 24, W = Math.round(2 * width * px), H = Math.round(depth * px);
  const near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false };
  const seen = new THREE.WebGLRenderTarget(W, H, { ...near, depthTexture: new THREE.DepthTexture(W, H) });
  seen.depthTexture.minFilter = seen.depthTexture.magFilter = THREE.NearestFilter;
  const soft = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false };
  const a = new THREE.WebGLRenderTarget(W, H, soft), b = new THREE.WebGLRenderTarget(W, H, soft);
  const plain = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false };
  const rough = new THREE.WebGLRenderTarget(W, H, plain), floor = new THREE.WebGLRenderTarget(W, H, plain);
  const flat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  const { c, s, z } = room.f, cam = new THREE.OrthographicCamera(-width / 2, width / 2, depth / 2, -depth / 2, 0, 1);
  const [x, y] = room.cxy(start + width / 2, v0 + depth / 2);
  cam.up.set(-s, 0, -c);                    // (the picture's s along u, its t along v)
  const blur = new THREE.ShaderMaterial({
    defines: { TAPS: Math.ceil(2.6 * WIDE * px) },
    uniforms: { tSrc: { value: null }, uStep: { value: new THREE.Vector2() }, uTexel: { value: new THREE.Vector2(1 / W, 1 / H) },
      uSigma: { value: new THREE.Vector2(WIDE * px, TIGHT * px) }, uFirst: { value: 1 },
      uCut: { value: new THREE.Vector4(CUT[0], CUT[0] + DROP[0], CUT[1], CUT[1] + DROP[1]) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: BLUR, depthTest: false, depthWrite: false,
  });
  const gather = new THREE.ShaderMaterial({
    defines: { DIRS: room.o.mobile ? 12 : DIRS, STEPS, GROW: GROW.toFixed(2) },
    uniforms: { tSrc: { value: seen.depthTexture }, uTexel: blur.uniforms.uTexel, uPx: { value: new THREE.Vector2(px, px) }, uCut: blur.uniforms.uCut },
    vertexShader: blur.vertexShader, fragmentShader: FLOOR, depthTest: false, depthWrite: false,
  });
  const quad = new FullScreenQuad(blur);
  return {
    texture: b.texture, floor: floor.texture,
    bake() {
      const scene = room.scene, hidden = [], was = { rt: r.getRenderTarget(), auto: r.autoClear, over: scene.overrideMaterial, bg: scene.background };
      scene.traverse((o) => { if (o.visible && (o.isLight || room.shadeHide(o))) { hidden.push(o); o.visible = false; } });
      scene.overrideMaterial = flat; scene.background = null; r.autoClear = true;
      seen.scissorTest = true;
      [0, basement].forEach((floor, k) => {
        cam.position.set(x, z + floor + CUT[k], -y);
        cam.lookAt(x, z + floor, -y);
        cam.far = CUT[k] + DROP[k]; cam.updateProjectionMatrix();
        seen.viewport.set(k * W / 2, 0, W / 2, H); seen.scissor.copy(seen.viewport);
        r.setRenderTarget(seen);
        r.render(scene, cam);
      });
      scene.overrideMaterial = was.over; scene.background = was.bg;
      for (const o of hidden) o.visible = true;
      const u = blur.uniforms;
      u.tSrc.value = seen.depthTexture; u.uFirst.value = 1; u.uStep.value.set(1 / W, 0);
      r.setRenderTarget(a); quad.render(r);
      u.tSrc.value = a.texture; u.uFirst.value = 0; u.uStep.value.set(0, 1 / H);
      r.setRenderTarget(b); quad.render(r);
      // (the floor's picture, then its grain blurred away: the narrow kernel's half, B)
      quad.material = gather;
      r.setRenderTarget(rough); quad.render(r);
      quad.material = blur;
      u.tSrc.value = rough.texture; u.uStep.value.set(1 / W, 0);
      r.setRenderTarget(a); quad.render(r);
      u.tSrc.value = a.texture; u.uStep.value.set(0, 1 / H);
      r.setRenderTarget(floor); quad.render(r);
      r.setRenderTarget(was.rt); r.autoClear = was.auto;
    },
    dispose() { seen.depthTexture.dispose(); seen.dispose(); a.dispose(); b.dispose(); rough.dispose(); floor.dispose(); flat.dispose(); blur.dispose(); gather.dispose(); quad.dispose(); },
  };
}

// o: { basement, ceiling, lowerCeiling: the storeys' levels; glass: the front's glass (v); wing: [u, v], south of u the
// glass stands at v (남쪽 낮은 동); shut, shut2: the stretches of the front (u0, u1) with a room and no glass behind them
// (보람샘; the way from 하얀샘 to 맛나샘 behind the stalls); start, width: the plan along u, v0, depth: along v (m);
// far: the wall opposite the glass (v); gift: the warm light on 보람샘's letters }
export function hallLight(room, o) {
  const { basement, ceiling, lowerCeiling, glass, wing = [1e6, 0], shut = [0, 0], shut2 = [0, 0], start, width, v0, depth, far = 24.5 } = o;
  const well = [1e6, 1e6 + 1, 1e6, 1e6 + 1];       // (no stair's hole in a floor now)
  const px = room.o.mobile ? 8 : 16;
  const map = tex(canvas(Math.round(2 * width * px), Math.round(depth * px), (ctx) => {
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
      pool(x, v - v0, 2.8, 3.2, '#870000');
      pool(x, v - v0, 1.1, 1.65, '#006800');
      pool(x, v - v0, 0.43, 1.12, '#00b0ff');
    }
    // Warm light on the lettering over 보람샘.
    if (o.gift) for (const v of [6.72, 7.5, 8.28]) pool(21.12 - start, v - v0, 0.6, 0.72, '#920000');
  }), 1, 1, false);
  map.flipY = false;
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const { x, y, z, c, s } = room.f;
  const shade = hallShade(room, basement, start, width, depth, v0);
  const uniforms = {
    hallShade: { value: shade?.texture ?? null },
    hallFloor: { value: shade?.floor ?? null },
    hallCut: { value: new THREE.Vector4(CUT[0], CUT[1], shade ? 1 : 0, 0) },
    hallMap: { value: map },
    hallWell: { value: new THREE.Vector4(...well) },
    hallFrame: { value: new THREE.Vector4(x, y, c, s) },
    hallLevels: { value: new THREE.Vector4(z, basement, ceiling, lowerCeiling) },
    hallPlan: { value: new THREE.Vector4(start, width, depth, glass) },
    hallShut: { value: new THREE.Vector4(...shut, ...shut2) },
    hallWing: { value: new THREE.Vector4(wing[0], wing[1], v0, far) },
  };
  const PARS = `
        varying vec3 hallPos;
        uniform sampler2D hallMap, hallShade, hallFloor;
        uniform vec4 hallFrame, hallLevels, hallPlan, hallWell, hallCut;
        uniform vec4 hallShut, hallWing;
        vec2 hallUV(vec3 p) {
          vec2 d = vec2(p.x, -p.z) - hallFrame.xy;
          return vec2(dot(d, hallFrame.zw), dot(d, vec2(-hallFrame.w, hallFrame.z)));
        }
        // how much of the light from above reaches a face at the plan's spot 'at', 'above' its storey's floor, turned
        // 'out' (its normal in the plan): x under the wide kernel, y under the narrow one
        vec2 hallLit(vec2 at, vec2 scale, float above, float low, vec2 out2) {
          vec2 lo = vec2(low * hallPlan.y + 0.05, 0.05), hi = vec2((low + 1.) * hallPlan.y - 0.05, hallPlan.z - 0.05);
          vec4 w = texture2D(hallShade, clamp(at + out2 * 0.36, lo, hi) / scale);
          vec4 t = texture2D(hallShade, clamp(at + out2 * 0.11, lo, hi) / scale);
          float h = above + 0.04;
          float vw = max(w.g - w.r * w.r, 0.0004), dw = max(w.r - h, 0.);
          float vt = max(t.a - t.b * t.b, 0.0004), dt = max(t.b - h, 0.);
          float cut = mix(hallCut.x, hallCut.y, low), on = hallCut.z * (1. - smoothstep(cut - 0.6, cut - 0.1, above));
          return mix(vec2(1.), vec2(vw / (vw + dw * dw), vt / (vt + dt * dt)), on);
        }`;
  const HERE = `
          vec2 uv = hallUV(hallPos);
          float h = hallPos.y - hallLevels.x;
          float low = step(h, hallLevels.w + 0.01);
          float above = h - low * hallLevels.y;
          float below = mix(hallLevels.z, hallLevels.w, low) - h;
          vec2 scale = vec2(2.0 * hallPlan.y, hallPlan.z);
          vec2 at = uv + vec2(low * hallPlan.y - hallPlan.x, -hallWing.z);
          float glassV = uv.x > hallWing.x ? hallWing.y : hallPlan.w;
          vec3 wn = inverseTransformDirection(normal, viewMatrix);
          vec2 pn = vec2(wn.x, -wn.z);
          vec2 lit = hallLit(at, scale, above, low, vec2(dot(pn, hallFrame.zw), dot(pn, vec2(-hallFrame.w, hallFrame.z))));
          // (on the floor and a little over it: what the things about it hide of the ceiling; higher, what stands over it)
          float floorK = hallCut.z * (1. - smoothstep(0.02, 0.45, above));
          float shadeK = mix(1., lit.x, ${STRONG[0]} * (1. - 0.6 * floorK)) * mix(1., lit.y, ${STRONG[1]} * (1. - 0.6 * floorK))
            * (1. - ${STRONG[2]} * floorK * texture2D(hallFloor, clamp(at, vec2(low * hallPlan.y + 0.05, 0.05), vec2((low + 1.) * hallPlan.y - 0.05, hallPlan.z - 0.05)) / scale).b);`;
  const vertex = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 hallPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nhallPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  };
  // a person's material (characters.js) taking the same shade: those frozen on their chairs (studenthall.js fill)
  const people = [];
  const person = (src) => {
    const m = src.clone();
    people.push(m);
    m.onBeforeCompile = (sh, renderer) => {
      src.onBeforeCompile?.(sh, renderer);
      Object.assign(sh.uniforms, uniforms);
      vertex(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + PARS)
        .replace('#include <opaque_fragment>', `{${HERE}
          float pool = texture2D(hallMap, at / scale).r;
          outgoingLight *= shadeK * (0.82 + 0.3 * pool);
        }
        #include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => (src.customProgramCacheKey?.() ?? '') + '-studenthall';
    return m;
  };
  for (const [name, m] of Object.entries(room.M)) {
    if (!m.isMeshStandardMaterial || ['lamp', 'pane', 'step', 'nosing', 'rail'].includes(name)) continue;
    const mode = name === 'stairWall' ? 'stair' : name === 'ceil' ? 'ceiling' : ['floor', 'floorB', 'top', 'paleTop'].includes(name) ? 'polished' : 'matte';
    m.customProgramCacheKey = () => 'studenthall-' + mode;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uniforms);
      vertex(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + PARS)
        .replace('#include <opaque_fragment>', `${HERE}
          vec3 light = texture2D(hallMap, at / scale).rgb;
          float windowLight = (1.0 - low) * (1.0 - smoothstep(hallShut.x - 0.15, hallShut.x, uv.x) * (1.0 - smoothstep(hallShut.y, hallShut.y + 0.15, uv.x))) *
                              (1.0 - smoothstep(hallShut.z, hallShut.z + 0.15, uv.x) * (1.0 - smoothstep(hallShut.w - 0.15, hallShut.w, uv.x))) *
                              (1.0 - smoothstep(glassV, glassV + 6., uv.y));
          vec3 tint = mix(vec3(1., 0.99, 0.96), vec3(0.84, 1.01, 1.09), low);
          ${mode === 'stair' ? `
            // The side walls span both floors. Blend their light across the opening.
            float t = 1. - smoothstep(hallLevels.y, 0., h);
            vec2 upper = (uv - vec2(hallPlan.x, hallWing.z)) / scale;
            light = mix(texture2D(hallMap, upper), texture2D(hallMap, upper + vec2(0.5, 0.)), t).rgb;
            tint = mix(vec3(1., 0.99, 0.96), vec3(0.84, 1.01, 1.09), t);
            float k = (0.38 + 1.68 * light.r) * (1.0 - 0.43 * exp(-abs(h - hallLevels.y) * 6.0));
          ` : mode === 'ceiling' ? `
            float k = 0.36 + 0.36 * light.r + 1.3 * light.g;
          ` : `
            float k = 0.38 + 1.68 * light.r;
            ${mode === 'matte' ? `
              // No floor to cast a shadow across the open stairwell.
              vec2 edge = max(hallWell.xz - uv, uv - hallWell.yw);
              float floorHere = max(low, smoothstep(0., 0.16, max(edge.x, edge.y)));
              k *= (1.0 - 0.43 * floorHere * exp(-abs(above) * 6.0)) * (0.62 + 0.38 * smoothstep(0., 0.55, below));
            ` : ''}
          `}
          ${mode === 'matte' || mode === 'polished' ? 'k *= shadeK;' : ''}
          outgoingLight *= k * tint + vec3(0.53, 0.64, 0.8) * windowLight${mode === 'ceiling' ? '' : ' * shadeK'};
          ${mode === 'polished' ? `
            // Where the reflected sight line meets the ceiling. Fade before the
            // walls, and suppress reflections from the other half of the atlas.
            vec2 ray = (uv - hallUV(cameraPosition)) * below / max(0.1, cameraPosition.y - hallPos.y);
            vec2 hit = uv + ray;
            float fade = (1. - smoothstep(3., 9., length(ray))) *
                         smoothstep(0., 0.8, min(hit.y - glassV, hallWing.w - hit.y));
            outgoingLight += vec3(0.25, 0.28, 0.3) * fade * lit.x * texture2D(hallMap, (at + ray) / scale).b;
          ` : ''}
          #include <opaque_fragment>`);
    };
  }
  return { bake: () => shade?.bake(), shaded: !!shade, person, dispose() { map.dispose(); shade?.dispose(); for (const m of people) m.dispose(); } };
}
