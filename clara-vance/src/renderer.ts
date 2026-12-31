import * as THREE from 'three';
import { createScene, SceneApi } from './scene';
import { createBattle } from './battle';
import { createPaper } from './paper';
import { createPromo } from './promo';
import { createSea } from './sea';
import { createSyracuse } from './syracuse';

// Each video frame is the average of many cheap renders. Between them the lamp, the sky direction,
// the lens position and the shutter time all move, which gives soft shadows, ambient occlusion,
// depth of field and motion blur without any post-process fakery.
const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export class Accumulator {
  r: THREE.WebGLRenderer; api: SceneApi; rt: THREE.WebGLRenderTarget; acc: THREE.WebGLRenderTarget;
  quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); qs = new THREE.Scene(); qc = new THREE.Camera(); add: THREE.ShaderMaterial; out: THREE.ShaderMaterial;
  constructor(canvas: HTMLCanvasElement, public w: number, public h: number, sim: Float32Array, shot: string, public blur = 0.5) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.r.setPixelRatio(1); this.r.setSize(w, h, false); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.toneMapping = THREE.NoToneMapping;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
    this.acc = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    this.api = shot.startsWith('p-') ? createPromo(this.r, sim, w / h, shot.slice(2)) : shot.startsWith('s-') ? createSyracuse(this.r, w / h, shot.slice(2)) : shot.startsWith('c-') ? createBattle(this.r, w / h, shot.slice(2)) : shot.startsWith('m-') ? createPaper(this.r, w / h, shot.slice(2)) : shot === 'sea' || shot === 'cut' || shot.startsWith('t-') ? createSea(this.r, w / h, shot.replace('t-', '')) : createScene(this.r, sim, w / h, shot);
    this.add = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(min(texture2D(t, vUv).rgb, vec3(12.)) * k, 1.); }', uniforms: { t: { value: this.rt.texture }, k: { value: 1 } }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, depthTest: false, depthWrite: false, transparent: true });
    this.out = new THREE.ShaderMaterial({
      vertexShader: VERT, depthTest: false, uniforms: { t: { value: this.acc.texture }, f: { value: 0 }, raw: { value: shot.endsWith('-matte') ? 2 : (this.api as { raw?: boolean }).raw ? 1 : 0 }, asp: { value: w / h }, ex: { value: 1 } },
      fragmentShader: /* glsl */ `
        uniform sampler2D t; uniform float f, asp, ex, raw; varying vec2 vUv;
        float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        vec3 film(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
        void main(){
          vec3 c = texture2D(t, vUv).rgb;
          vec2 p = (vUv - .5) * vec2(asp * 1.25, 1.); c *= mix(1., .42, smoothstep(.22, .78, length(p)) * (1. - raw));
          c = film(c * 0.86 * ex);
          c = pow(c, vec3(1. / 2.2));
          c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1.06);
          c += (hash(gl_FragCoord.xy + f * 17.) - .5) * .022 * (1. - raw);
          if (raw > 1.5) c = pow(clamp(texture2D(t, vUv).rgb, 0., 1.), vec3(1. / 2.2)); // how much of the pixel is covered
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.qs.add(this.quad); this.quad.frustumCulled = false;
  }
  render(frame: number, samples: number) {
    const { r, api, rt, acc } = this, { camera, key, dome, scene } = api;
    r.autoClear = true; r.setRenderTarget(acc); r.setClearColor(0, 1); r.clear();
    const right = new THREE.Vector3(), up = new THREE.Vector3(), base = new THREE.Vector3();
    for (let i = 0; i < samples; i++) {
      const u = halton(i + 1, 2), v = halton(i + 1, 3), a = halton(i + 1, 5), b = halton(i + 1, 7), c = halton(i + 1, 11), d = halton(i + 1, 13);
      const { focus, exposure } = api.update(frame + ((i + 0.5) / samples - 0.5) * this.blur);
      // sub-pixel shift + thin lens
      const rad = Math.sqrt(a) * (api.lens ?? 0.075), ang = b * Math.PI * 2, lx = Math.cos(ang) * rad, ly = Math.sin(ang) * rad;
      this.out.uniforms.ex.value = exposure; base.copy(camera.position); right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
      camera.position.addScaledVector(right, lx).addScaledVector(up, ly); camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      const e = camera.projectionMatrix.elements;
      e[8] += ((u - 0.5) * 2) / this.w - (lx / focus) * e[0]; e[9] += ((v - 0.5) * 2) / this.h - (ly / focus) * e[5];
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      // lamp is a disc, sky is a hemisphere
      const la = c * Math.PI * 2, lr = Math.sqrt(d) * 0.75;
      const [kx, ky, kz] = api.keyAt ?? [-6.6, 9.2, 5.2]; key.position.set(kx + Math.cos(la) * lr, ky + Math.sin(la) * lr * 0.5, kz + Math.sin(la) * lr);
      const sa = u * Math.PI * 2, sr = Math.sqrt(v) * 0.96;
      dome.position.set(Math.cos(sa) * sr, Math.sqrt(1 - sr * sr), Math.sin(sa) * sr).multiplyScalar(14);
      r.setRenderTarget(rt); r.render(scene, camera);
      this.add.uniforms.k.value = 1 / samples; this.quad.material = this.add; r.autoClear = false; r.setRenderTarget(acc); r.render(this.qs, this.qc); r.autoClear = true;
      camera.position.copy(base);
    }
    this.out.uniforms.f.value = frame; this.quad.material = this.out; r.setRenderTarget(null); r.render(this.qs, this.qc);
    r.getContext().finish();
  }
}
