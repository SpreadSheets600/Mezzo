import { MAX_PALETTE, type AuxInput, type AuxOutput, type Effect } from "./fx/def";
import { effects } from "./fx";
import { VERT, fragment } from "./fx/glsl";
import type { Crop, Layer } from "./state";

type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };
type Program = { program: WebGLProgram; at: (name: string) => WebGLUniformLocation | null; mips: boolean };
type Aux = { tex: WebGLTexture; info: number[] };
export type Picture = { image: ImageBitmap | HTMLVideoElement | HTMLCanvasElement | VideoFrame; w: number; h: number; live?: boolean };
export type Job = { source: Picture | null; generator: Layer | null; crop: Crop; layers: Layer[]; w: number; h: number; phase: number; units?: number };

const COPY: Effect = { id: "_copy", params: {}, glsl: "vec4 fx(vec2 uv){ return textureLod(tex,uv,info.x); }" };
const FLIP: Effect = { id: "_flip", params: {}, glsl: "vec4 fx(vec2 uv){ return T(vec2(uv.x,1.-uv.y)); }" };
// info: rotation in quarter turns, mirror x, mirror y
const PLACE: Effect = {
  id: "_place",
  params: {},
  glsl: `uniform vec4 crop; vec4 fx(vec2 uv){ uv=crop.xy+uv*crop.zw; if(info.y>.5) uv.x=1.-uv.x; if(info.z>.5) uv.y=1.-uv.y;
    int r=int(info.x); uv=r==1?vec2(uv.y,1.-uv.x):r==2?1.-uv:r==3?vec2(1.-uv.y,uv.x):uv; return texture(aux,uv); }`,
};

const rgb = (hex: string): number[] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Mean distance between each palette colour and its nearest neighbour: how far a dither has to push. */
function spread(colors: number[][]): number {
  let total = 0;
  for (const a of colors) {
    let best = 2;
    for (const b of colors) if (a !== b) best = Math.min(best, Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!));
    total += best;
  }
  return total / colors.length / Math.sqrt(3);
}

export class Renderer {
  readonly canvas = document.createElement("canvas");
  readonly gl: WebGL2RenderingContext;
  readonly maxSize: number;
  private programs = new Map<string, Program>();
  private targets = new Map<string, Target>();
  private auxes = new Map<string, Aux>();
  private scratch: WebGLTexture | null = null;
  private input: WebGLTexture | null = null;
  private inputOf: unknown = null;
  private result!: Target;

  constructor() {
    const gl = this.canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" });
    if (!gl) throw new Error("WebGL 2 is not available");
    this.gl = gl;
    this.maxSize = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE), 16384);
    this.canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
    this.canvas.addEventListener("webglcontextrestored", () => this.forget());
  }

  private forget() {
    this.programs.clear();
    this.targets.clear();
    this.auxes.clear();
    this.scratch = this.input = this.inputOf = null;
  }

  /** Drop cached glyph atlases, for when a font finishes loading. */
  dropAux() {
    for (const a of this.auxes.values()) this.gl.deleteTexture(a.tex);
    this.auxes.clear();
  }

  program(fx: Effect): Program {
    const known = this.programs.get(fx.id);
    if (known) return known;
    const { gl } = this;
    const compile = (type: number, src: string) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      return shader;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, fragment(fx));
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`${fx.id}: ${gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(program)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    const locations = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      return locations.get(name)!;
    };
    const entry = { program, at, mips: /\b(M|blur|grad|textureLod)\(/.test(fx.glsl) || "bgCol" in fx.params };
    this.programs.set(fx.id, entry);
    return entry;
  }

  private target(w: number, h: number, slot: string): Target {
    const key = `${w}x${h}${slot}`;
    const known = this.targets.get(key);
    if (known) {
      this.targets.delete(key);
      this.targets.set(key, known);
      return known;
    }
    if (this.targets.size >= 10) {
      const [oldest, t] = this.targets.entries().next().value!;
      this.drop(t);
      this.targets.delete(oldest);
    }
    const { gl } = this;
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, gl.RGBA8, w, h);
    this.sampling(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const made = { tex, fbo, w, h };
    this.targets.set(key, made);
    return made;
  }

  private drop(t: Target) {
    this.gl.deleteTexture(t.tex);
    this.gl.deleteFramebuffer(t.fbo);
  }

  /** Free buffers of a size that will not be used again, such as a finished export. */
  release(w: number, h: number) {
    for (const [key, t] of this.targets) {
      if (t.w !== w || t.h !== h) continue;
      this.drop(t);
      this.targets.delete(key);
    }
  }

  private sampling(min: number, mag: number) {
    const { gl } = this;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private upload(tex: WebGLTexture, image: TexImageSource, premultiply: boolean) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiply);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  }

  private aux(fx: Effect, c: AuxInput): Aux {
    const { gl } = this;
    const made = fx.aux!.key(c);
    const key = made === null ? null : `${fx.id}|${made}`;
    const known = key && this.auxes.get(key);
    if (known) return known;
    const { image, info = [], nearest }: AuxOutput = fx.aux!.make(c);
    let tex: WebGLTexture;
    if (key === null) tex = this.scratch ??= gl.createTexture()!;
    else {
      tex = gl.createTexture()!;
      if (this.auxes.size >= 24) {
        const [oldest, a] = this.auxes.entries().next().value!;
        gl.deleteTexture(a.tex);
        this.auxes.delete(oldest);
      }
    }
    this.upload(tex, image, !(image instanceof ImageData));
    if (nearest) this.sampling(gl.NEAREST, gl.NEAREST);
    else {
      gl.generateMipmap(gl.TEXTURE_2D);
      this.sampling(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
    }
    const entry = { tex, info: [info[0] ?? 0, info[1] ?? 0, info[2] ?? 0, info[3] ?? 0] };
    if (key !== null) this.auxes.set(key, entry);
    return entry;
  }

  private draw(p: Program, to: Target | null, w: number, h: number, input: WebGLTexture | null, px: number, phase: number) {
    const { gl } = this;
    gl.useProgram(p.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, input);
    gl.uniform1i(p.at("tex"), 0);
    gl.uniform1i(p.at("aux"), 1);
    gl.uniform2f(p.at("res"), w, h);
    gl.uniform1f(p.at("px"), px);
    gl.uniform1f(p.at("ph"), phase);
    gl.bindFramebuffer(gl.FRAMEBUFFER, to?.fbo ?? null);
    gl.viewport(0, 0, w, h);
    // One huge draw can trip the driver's watchdog, so big exports go through in bands.
    const band = w * h > 6e6 ? 512 : h;
    gl.enable(gl.SCISSOR_TEST);
    for (let y = 0; y < h; y += band) {
      gl.scissor(0, y, w, band);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (band < h) gl.flush();
    }
    gl.disable(gl.SCISSOR_TEST);
  }

  private plain(p: Program, info: number[]) {
    const { gl } = this;
    gl.useProgram(p.program);
    gl.uniform1f(p.at("L_op"), 1);
    gl.uniform1i(p.at("L_blend"), 0);
    gl.uniform1i(p.at("L_mask"), 0);
    gl.uniform4f(p.at("info"), info[0] ?? 0, info[1] ?? 0, info[2] ?? 0, info[3] ?? 0);
  }

  private mipmaps(t: Target) {
    this.gl.bindTexture(this.gl.TEXTURE_2D, t.tex);
    this.gl.generateMipmap(this.gl.TEXTURE_2D);
  }

  private readFrom(from: Target, w: number, h: number): Uint8ClampedArray<ArrayBuffer> {
    const { gl } = this;
    const to = this.target(w, h, "r");
    const p = this.program(COPY);
    this.plain(p, [Math.max(0, Math.log2(from.w / w))]);
    this.draw(p, to, w, h, from.tex, 1, 0);
    const out = new Uint8ClampedArray(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, out);
    return out;
  }

  private pass(layer: Layer, from: Target, to: Target, px: number, phase: number) {
    const { gl } = this;
    const fx = effects[layer.fx]!;
    const p = this.program(fx);
    if (p.mips || fx.aux) this.mipmaps(from);
    let info = [0, 0, 0, 0];
    if (fx.aux) {
      gl.activeTexture(gl.TEXTURE0);
      const aux = this.aux(fx, { p: layer.p, w: from.w, h: from.h, px, phase, read: (w, h) => this.readFrom(from, w, h) });
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, aux.tex);
      gl.activeTexture(gl.TEXTURE0);
      info = aux.info;
    }
    this.plain(p, info);
    gl.uniform1f(p.at("L_op"), layer.opacity / 100);
    gl.uniform1i(p.at("L_blend"), layer.blend);
    gl.uniform1i(p.at("L_mask"), layer.mask);
    for (const [key, param] of Object.entries(fx.params)) {
      const value = layer.p[key];
      const loc = p.at(`u_${key}`);
      if (param.type === "range" || param.type === "bool") gl.uniform1f(loc, Number(value));
      else if (param.type === "select") gl.uniform1i(loc, value as number);
      else if (param.type === "color") gl.uniform3fv(loc, rgb(value as string));
      else if (param.type === "palette") {
        const colors = (value as string[]).slice(0, MAX_PALETTE).map(rgb);
        gl.uniform3fv(p.at(`u_${key}[0]`), colors.flat());
        gl.uniform1i(p.at(`u_${key}_n`), colors.length);
        gl.uniform1f(p.at(`u_${key}_s`), spread(colors));
      }
    }
    this.draw(p, to, from.w, from.h, from.tex, px, phase);
  }

  render(job: Job) {
    const { gl } = this;
    const { w, h } = job;
    const px = Math.max(w, h) / (job.units ?? 1000);
    let from = this.target(w, h, "a");
    let to = this.target(w, h, "b");
    if (job.generator) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      this.pass(job.generator, to, from, Math.max(w, h) / 1000, job.phase);
    } else if (job.source) {
      const { source, crop } = job;
      if (!this.input) this.input = gl.createTexture()!;
      gl.activeTexture(gl.TEXTURE1);
      if (source.live || this.inputOf !== source.image) {
        this.upload(this.input, source.image, true);
        gl.generateMipmap(gl.TEXTURE_2D);
        this.sampling(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR);
        this.inputOf = source.image;
      }
      gl.bindTexture(gl.TEXTURE_2D, this.input);
      const p = this.program(PLACE);
      this.plain(p, [crop.turn, +crop.flipX, +crop.flipY]);
      gl.uniform4f(p.at("crop"), crop.x, crop.y, crop.w, crop.h);
      this.draw(p, from, w, h, to.tex, px, 0);
    }
    for (const layer of job.layers) {
      if (!layer.on) continue;
      this.pass(layer, from, to, px, job.phase);
      [from, to] = [to, from];
    }
    this.result = from;
  }

  /** Copy the last render to `canvas`. Use the canvas before yielding: its buffer is not preserved. */
  present(): HTMLCanvasElement {
    const { w, h, tex } = this.result;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const p = this.program(FLIP);
    this.plain(p, []);
    this.draw(p, null, w, h, tex, 1, 0);
    return this.canvas;
  }

  /** Last render as pixels, optionally averaged down. Premultiplied. */
  read(w = this.result.w, h = this.result.h) {
    if (w !== this.result.w) this.mipmaps(this.result);
    return this.readFrom(this.result, w, h);
  }
}
