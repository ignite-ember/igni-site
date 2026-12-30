/* ── The Duo, opening, in 3D ──────────────────────────────────────
 *
 * Adapted from https://github.com/akashtdev/iphone-duo-animation, © 2026
 * Akash T, MIT (duo3d.LICENSE): how the cover turns and the inner screen
 * bends at the hinge, and how the screens blur, darken and catch the light
 * on the way. The model comes from there too, cut down to what can be seen
 * from in front. Its origin is not stated there.
 *
 * It draws the body, and the screens while they move. Open, the page's own
 * elements lie on its screen, so their text stays text.
 */
import {
  ACESFilmicToneMapping, CanvasTexture, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial,
  NoToneMapping, OrthographicCamera, PerspectiveCamera, PlaneGeometry, PMREMGenerator, RawShaderMaterial, Scene,
  ShaderMaterial, SRGBColorSpace, Vector2, WebGLRenderTarget, WebGLRenderer, type Texture,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import type { Line } from './terminalRun'

/** The inner screen, in the model's units, and the plane it lies in. */
export const INNER = { w: 15.7987, h: 11.1035, z: 0.24948 }
const OUTER = { w: 7.73936, h: 11.2513 }
/** The middle of the inner screen, up and down. */
const MIDDLE = 0.34562 - 5.8974 + INNER.h / 2
/** From the camera to the open screen. Nearer, the half that lifts looms. */
const AWAY = 54
/** The picture is drawn this much smaller, on black, so its blur runs out. */
const INSET = 0.9

export type DuoPose = {
  /** The hinge and the middle of the phone, in pixels of the canvas. */
  x: number
  y: number
  /** The open screen's width in pixels. */
  width: number
  /** 0 is folded, 1 is open. */
  open: number
  /** The ask on the Lock Screen: 0 is below it, 1 in its place. */
  card: number
}

export type Duo = {
  size(width: number, height: number): void
  paint(pose: DuoPose): void
  lines(lines: Line[], ended: boolean): void
  destroy(): void
}

type Pictures = { model: string; lock: string; ask: string; open: string }

const FOLD = /* glsl */ `
uniform float foldAngle;
vec2 rotateHinge(vec2 p) {
  float c = cos(foldAngle), s = sin(foldAngle);
  p.y -= 0.275454;
  return vec2(c * p.x + s * p.y, -s * p.x + c * p.y + 0.275454);
}
vec2 bendStrip(vec3 p) {
  float halfWidth = 0.35;
  if (p.x >= halfWidth) return p.xz;
  if (p.x <= -halfWidth) return rotateHinge(p.xz);
  float t = (p.x + halfWidth) / (2.0 * halfWidth), t2 = t * t, t3 = t2 * t;
  vec2 a = rotateHinge(vec2(-halfWidth, p.z)), b = vec2(halfWidth, p.z);
  vec2 ta = 2.0 * halfWidth * vec2(cos(foldAngle), -sin(foldAngle)), tb = vec2(2.0 * halfWidth, 0.0);
  return (2.0*t3 - 3.0*t2 + 1.0) * a + (t3 - 2.0*t2 + t) * ta + (3.0*t2 - 2.0*t3) * b + (t3 - t2) * tb;
}
`

const QUAD = /* glsl */ `
in vec2 uv; in vec3 position;
uniform mat4 modelViewMatrix, projectionMatrix;
out vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`

const FRAME = /* glsl */ `
precision highp float;
uniform sampler2D map;
in vec2 vUv; out vec4 fragColor;
void main() {
  vec2 uv = (vUv - 0.5) / ${INSET.toFixed(1)} + 0.5;
  vec2 inside = step(vec2(0.0), uv) * step(uv, vec2(1.0));
  fragColor = vec4(texture(map, uv).rgb * inside.x * inside.y, 1.0);
}
`

const BLUR = /* glsl */ `
precision highp float;
uniform sampler2D map;
uniform float amount, edge;
uniform vec2 bounds;
in vec2 vUv; out vec4 fragColor;
float w0(float a) { return (a*(a*(-a + 3.0) - 3.0) + 1.0) / 6.0; }
float w1(float a) { return (a*a*(3.0*a - 6.0) + 4.0) / 6.0; }
float w2(float a) { return (a*(a*(-3.0*a + 3.0) + 3.0) + 1.0) / 6.0; }
float w3(float a) { return a*a*a / 6.0; }
vec4 bicubic(vec2 uv, float lod) {
  vec2 size = vec2(textureSize(map, int(lod)));
  uv = uv * size + 0.5;
  vec2 i = floor(uv), f = fract(uv);
  vec2 g0 = vec2(w0(f.x) + w1(f.x), w0(f.y) + w1(f.y)), g1 = 1.0 - g0;
  vec2 h0 = -1.0 + vec2(w1(f.x), w1(f.y)) / g0, h1 = 1.0 + vec2(w3(f.x), w3(f.y)) / g1;
  vec2 a = (i + h0 - 0.5) / size, b = (i + h1 - 0.5) / size;
  return g0.y * (g0.x * textureLod(map, a, lod) + g1.x * textureLod(map, vec2(b.x, a.y), lod))
       + g1.y * (g0.x * textureLod(map, vec2(a.x, b.y), lod) + g1.x * textureLod(map, b, lod));
}
void main() {
  float from = (abs(vUv.x - edge) - bounds.x) / (bounds.y - bounds.x);
  float area = clamp(from * amount * 2.5, 0.0, 1.0) / 0.75;
  if (area <= 0.0) { fragColor = textureLod(map, vUv, 0.0); return; }
  float lod = min(area * 8.0, 7.99);
  vec4 soft = mix(bicubic(vUv, floor(lod)), bicubic(vUv, ceil(lod)), fract(lod));
  fragColor = vec4(soft.rgb, 1.0);
}
`

const SCREEN_VERTEX = /* glsl */ `
#include <common>
${FOLD}
varying vec2 vOwn;
varying vec3 vAt;
void main() {
  #ifdef INNER
    vOwn = vec2(position.x / ${INNER.w.toFixed(4)} + 0.5, (position.y - ${MIDDLE.toFixed(4)}) / ${INNER.h.toFixed(4)} + 0.5);
    vec2 f = bendStrip(position);
  #else
    vOwn = vec2((-0.23396 - position.x) / ${OUTER.w.toFixed(4)}, (position.y + 5.8974 - 0.27173) / ${OUTER.h.toFixed(4)});
    vec2 f = rotateHinge(position.xz);
  #endif
  vAt = vec3(f.x, position.y, f.y);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(vAt, 1.0);
}
`

/* The open picture lies flat behind the glass, and the half that lifts is a
 * window on it. The Lock Screen turns with its glass, ask and all. */
const SCREEN_FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform sampler2D sharp;
uniform float foldAngle, lit, amount, edge;
uniform vec2 bounds;
varying vec2 vOwn;
varying vec3 vAt;
void main() {
  vec2 own = vOwn;
  float shut = foldAngle / PI;
  #ifdef INNER
    vec3 eye = vec3(0.0, ${MIDDLE.toFixed(4)}, ${(INNER.z + AWAY).toFixed(4)});
    vec2 flatAt = eye.xy + (vAt.xy - eye.xy) * (${INNER.z.toFixed(5)} - eye.z) / (vAt.z - eye.z);
    if (vAt.x < 0.0) own = vec2(flatAt.x / ${INNER.w.toFixed(4)} + 0.5, (flatAt.y - eye.y) / ${INNER.h.toFixed(4)} + 0.5);
  #endif
  // Sharp where it can be, so the soft picture can be a small one.
  vec2 uv = (own - 0.5) * ${INSET.toFixed(1)} + 0.5;
  float area = clamp((abs(uv.x - edge) - bounds.x) / (bounds.y - bounds.x) * amount * 2.5, 0.0, 1.0) / 0.75;
  vec3 color = mix(texture2D(sharp, uv).rgb, texture2D(map, uv).rgb, smoothstep(0.0, 0.16, area)) * smoothstep(1.3, 0.9, area);
  #ifndef INNER
    float turned = clamp(1.0 - 2.0 * abs(shut - 0.5), 0.0, 1.0);
    color *= 1.0 - clamp(smoothstep(0.0, 1.0, vOwn.x) * turned * 0.75, 0.0, 1.0);
    float along = vOwn.x + (vOwn.y - 0.5) * 0.18;
    float off = along - mix(1.25, -0.25, smoothstep(0.08, 0.8, 1.0 - shut));
    float band = 0.72 * exp(-off * off / 0.02) + 0.28 * exp(-off * off / 0.0016);
    color = mix(color, vec3(1.0, 0.985, 0.96), 0.15 * band * sin(PI * clamp((1.0 - shut) / 0.8, 0.0, 1.0)));
  #endif
  gl_FragColor = vec4(color * lit, 1.0);
  #include <colorspace_fragment>
}
`.replace('uniform sampler2D map;', '#include <common>\nuniform sampler2D map;')

const picture = async (src: string) => {
  const image = new Image()
  image.src = src
  await image.decode()
  return image
}

const canvasOf = (w: number, h: number) => {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext('2d')
  if (!g) throw new Error('No 2D canvas')
  g.imageSmoothingQuality = 'high'
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return { canvas, g, texture }
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (a: number, b: number, v: number) => {
  const x = clamp((v - a) / (b - a))
  return x * x * (3 - 2 * x)
}

/** One screen's picture, softer towards the edge that has furthest to go. */
class Soft {
  private readonly scene = new Scene()
  private readonly camera = new OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0, 1)
  private readonly quad = new Mesh(new PlaneGeometry(1, 1))
  private readonly targets: WebGLRenderTarget[]
  private readonly frame: RawShaderMaterial
  private readonly blur: RawShaderMaterial

  constructor(source: Texture, w: number, h: number, edge: number, bounds: Vector2) {
    this.scene.add(this.quad)
    const target = (share: number) => {
      const t = new WebGLRenderTarget(w * share, h * share, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter })
      t.texture.colorSpace = SRGBColorSpace
      t.texture.anisotropy = 8
      return t
    }
    this.targets = [target(1), target(0.5), target(0.5)]
    const base = { glslVersion: '300 es' as const, vertexShader: QUAD, depthTest: false, depthWrite: false }
    this.frame = new RawShaderMaterial({ ...base, fragmentShader: FRAME, uniforms: { map: { value: source } } })
    this.blur = new RawShaderMaterial({ ...base, fragmentShader: BLUR, uniforms: { map: { value: null }, amount: { value: 0 }, edge: { value: edge }, bounds: { value: bounds } } })
  }

  get texture() {
    return this.targets[2].texture
  }

  /** What the screen's own shader needs, to mix the sharp and the soft. */
  get uniforms() {
    const { amount, edge, bounds } = this.blur.uniforms
    return { map: { value: this.texture }, sharp: { value: this.targets[0].texture }, amount, edge, bounds }
  }

  private draw(renderer: WebGLRenderer, material: RawShaderMaterial, target: WebGLRenderTarget) {
    this.quad.material = material
    renderer.setRenderTarget(target)
    renderer.render(this.scene, this.camera)
  }

  render(renderer: WebGLRenderer, amount: number, fresh: boolean) {
    const tone = renderer.toneMapping
    renderer.toneMapping = NoToneMapping
    if (fresh) this.draw(renderer, this.frame, this.targets[0])
    const u = this.blur.uniforms
    u.amount.value = amount
    if (amount === 0) return void this.end(renderer, tone)
    // Twice, as one pass leaves the grain of its mip levels.
    for (const n of [0, 1]) {
      u.map.value = this.targets[n].texture
      this.draw(renderer, this.blur, this.targets[n + 1])
    }
    this.end(renderer, tone)
  }

  private end(renderer: WebGLRenderer, tone: WebGLRenderer['toneMapping']) {
    renderer.setRenderTarget(null)
    renderer.toneMapping = tone
  }

  dispose() {
    this.targets.forEach((t) => t.dispose())
    this.frame.dispose()
    this.blur.dispose()
    this.quad.geometry.dispose()
  }
}

const COLOURS: Record<Line['kind'], string> = { command: 'black', plain: 'black', added: 'forestgreen', good: 'forestgreen' }

export async function createDuo(canvas: HTMLCanvasElement, src: Pictures): Promise<Duo> {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  const [gltf, lock, ask, open] = await Promise.all([new GLTFLoader().loadAsync(src.model), picture(src.lock), picture(src.ask), picture(src.open)])
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = ACESFilmicToneMapping
  // Checking them waits for the graphics chip.
  renderer.debug.checkShaderErrors = import.meta.env.DEV

  const scene = new Scene()
  const room = new RoomEnvironment()
  const pmrem = new PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(room, 0.04).texture
  scene.environmentIntensity = 0.85
  pmrem.dispose()
  const camera = new PerspectiveCamera(20, 1, 1, 200)
  camera.position.set(0, MIDDLE, INNER.z + AWAY)

  const outside = canvasOf(864, Math.round((864 * OUTER.h) / OUTER.w))
  const inside = canvasOf(1400, 985)
  const soft = {
    inner: new Soft(inside.texture, 2048, 1440, 1, new Vector2(0.45, 1)),
    outer: new Soft(outside.texture, 1024, 1488, 0, new Vector2(0, 0.9)),
  }
  const foldAngle = { value: Math.PI }
  const lit = { value: 0 }

  const root = new Group()
  const screens: ShaderMaterial[] = []
  gltf.scene.traverse((o) => {
    if (!(o instanceof Mesh)) return
    const { part, kind } = o.userData as { part: 'base' | 'cover' | 'flexible'; kind: 'inner' | 'outer' | 'body' }
    let material: ShaderMaterial | MeshStandardMaterial
    if (kind === 'body') {
      material = o.material as MeshStandardMaterial
      if (part !== 'base') {
        const flexible = part === 'flexible'
        material.onBeforeCompile = (shader) => {
          shader.uniforms.foldAngle = foldAngle
          shader.vertexShader = (FOLD + shader.vertexShader)
            .replace('#include <begin_vertex>', `vec2 folded = ${flexible ? 'bendStrip(position)' : 'rotateHinge(position.xz)'};
              vec3 transformed = vec3(folded.x, position.y, folded.y);`)
            .replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal;
              float turn = foldAngle${flexible ? ' * (1.0 - smoothstep(-1.6, 1.6, position.x))' : ''};
              objectNormal.x = cos(turn) * normal.x + sin(turn) * normal.z;
              objectNormal.z = -sin(turn) * normal.x + cos(turn) * normal.z;`)
        }
        material.customProgramCacheKey = () => part
      }
    } else {
      material = new ShaderMaterial({
        vertexShader: SCREEN_VERTEX, fragmentShader: SCREEN_FRAGMENT, toneMapped: false,
        defines: kind === 'inner' ? { INNER: '' } : {},
        uniforms: { ...soft[kind].uniforms, foldAngle, lit: kind === 'inner' ? lit : { value: 1 } },
      })
      screens.push(material)
    }
    const mesh = new Mesh(o.geometry, material)
    mesh.frustumCulled = false
    root.add(mesh)
  })
  scene.add(root)

  let card = -1
  const drawLock = (at: number) => {
    const { g, canvas: c, texture } = outside
    const k = c.width / 432
    g.drawImage(lock, 0, 0, c.width, c.height)
    const h = (396 * ask.naturalHeight) / ask.naturalWidth
    if (at > 0) g.drawImage(ask, 18 * k, (408 + 228 * (1 - at)) * k, 396 * k, h * k)
    g.beginPath()
    g.arc((432 - 27 - 17) * k, (28 + 17) * k, 17 * k, 0, 7)
    g.fill()
    texture.needsUpdate = true
    card = at
  }
  let text: { lines: Line[]; ended: boolean } = { lines: [], ended: true }
  let stale = true
  const drawOpen = () => {
    const { g, canvas: c, texture } = inside
    const k = c.width / 890
    g.drawImage(open, 0, 0, c.width, c.height)
    g.font = `${13 * k}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
    g.textBaseline = 'middle'
    const shown = text.ended ? [...text.lines, { kind: 'command' as const, text: '' }] : text.lines
    shown.forEach((l, n) => {
      const y = c.height * 0.148 + (n + 0.5) * 19 * k
      const words = (l.kind === 'command' ? 'payments-service % ' : l.kind === 'added' ? ' + ' : '') + l.text
      g.fillStyle = COLOURS[l.kind]
      g.globalAlpha = 0.86
      g.fillText(words, c.width * 0.514, y)
      g.globalAlpha = 1
      if (n === shown.length - 1 && l.kind === 'command') {
        g.fillStyle = 'orangered'
        g.fillRect(c.width * 0.514 + g.measureText(words).width, y - 7 * k, 7.8 * k, 14 * k)
      }
    })
    texture.needsUpdate = true
    stale = false
  }

  let w = 0
  let h = 0
  let last = ''
  let drawn = -1
  const duo: Duo = {
    size(width, height) {
      if (width === w && height === h) return
      w = width
      h = height
      renderer.setSize(w, h, false)
      last = ''
    },
    paint(pose) {
      const words = pose.open < 1 && stale
      const key = [pose.x, pose.y, pose.width, pose.open, pose.card].map((v) => v.toFixed(4)).join()
      if (!w || (key === last && !words)) return
      last = key
      const shut = 1 - pose.open
      foldAngle.value = shut * Math.PI
      lit.value = smooth(0.02, 0.2, pose.open)
      const lockMoved = pose.card !== card
      if (lockMoved) drawLock(pose.card)
      if (words) drawOpen()
      // Only the screen that faces us: they pass each other at a right angle.
      if (lockMoved || (shut !== drawn && shut > 0.4)) soft.outer.render(renderer, Math.max(0, 1 - 2 * Math.abs(shut - 0.5)) / 2, lockMoved)
      if (words || (shut !== drawn && shut < 0.99)) soft.inner.render(renderer, shut, words)
      drawn = shut
      // The camera always looks straight at the hinge: where that is on the
      // canvas is a shift of the picture, not a turn of the head.
      const unit = pose.width / INNER.w
      camera.fov = (2 * Math.atan(h / unit / 2 / AWAY) * 180) / Math.PI
      camera.aspect = w / h
      camera.setViewOffset(w, h, w / 2 - pose.x, h / 2 - pose.y, w, h)
      camera.updateProjectionMatrix()
      renderer.render(scene, camera)
    },
    lines(lines, ended) {
      text = { lines, ended }
      stale = true
    },
    destroy() {
      soft.inner.dispose()
      soft.outer.dispose()
      screens.forEach((m) => m.dispose())
      outside.texture.dispose()
      inside.texture.dispose()
      scene.environment?.dispose()
      root.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose()
      })
      renderer.dispose()
    },
  }
  // It moves once, small and unseen: a shader is only built when it is first
  // used, and that would hold up the first frames people see.
  await renderer.compileAsync(scene, camera)
  duo.size(64, 64)
  for (const at of [0, 0.3, 0.5, 0.7, 1]) duo.paint({ x: 32, y: 32, width: 56, open: at, card: 1 - at })
  card = -1
  stale = true
  return duo
}
