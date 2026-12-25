import { B, C, INK, MOTION, R, S, T, TONE, type AuxInput, type AuxOutput, type Effect } from "./def";

export const RAMPS: Record<string, string> = {
  Standard: " .:;-=+xX80S#@",
  Classic: " .:-=+*#%@",
  Dense: " .'`^\",:;Il!i><~+_-?][}{1)(|/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
  Blocks: " ░▒▓█",
  Bars: " ▁▂▃▄▅▆▇█",
  Quadrants: " ▘▝▖▗▚▞▛▜▙▟█",
  Binary: " 01",
  Numeric: " 1742356908",
  Hacker: " .-+*xX10#@",
  Letters: " .:rcvwQOKXAHBMW",
  Bullets: " .·∙○◔◑◕●",
  Shapes: " .·▽△◇▼▲◼◆█",
  Maths: " .·+÷×ΩΨΔΣ#",
  Katakana: " ･ｰﾒｹﾏﾃﾎｱﾘｵﾜｻﾆﾓﾅｼｳﾂﾋﾐﾊ",
};
export const FONTS = ["Mono", "Sans", "Serif", "Typewriter", "Heavy"];
export const FONT_STACKS = [
  '"JetBrains Mono Variable", ui-monospace, monospace',
  '"Instrument Sans Variable", system-ui, sans-serif',
  'Georgia, "Times New Roman", serif',
  '"Courier New", Courier, monospace',
  'Impact, "Arial Black", sans-serif',
];
const EDGES = "-\\|/";
const GW = 48;
const GH = 80;

/** Block elements differ between fonts and leave seams, so draw those by hand. */
function drawBlock(g: CanvasRenderingContext2D, ch: string, x: number): boolean {
  const code = ch.charCodeAt(0);
  const quads: Record<string, number> = { "▘": 1, "▝": 2, "▖": 4, "▗": 8, "▚": 9, "▞": 6, "▛": 7, "▜": 11, "▙": 13, "▟": 14 };
  if (quads[ch]) {
    for (let i = 0; i < 4; i++) if (quads[ch]! & (1 << i)) g.fillRect(x + ((i % 2) * GW) / 2, ((i >> 1) * GH) / 2, GW / 2, GH / 2);
    return true;
  }
  if (code >= 0x2581 && code <= 0x2588) {
    const h = ((code - 0x2580) / 8) * GH;
    g.fillRect(x, GH - h, GW, h);
    return true;
  }
  if (code >= 0x2591 && code <= 0x2593) {
    const r = [2.6, 3.8, 5][code - 0x2591]!;
    for (let j = 0; j < 10; j++) for (let i = 0; i < 6; i++) g.fillRect(x + i * 8 + 4 - r / 1.4, j * 8 + 4 - r / 1.4, r * 1.4, r * 1.4);
    return true;
  }
  return false;
}

function atlas(chars: string[], font: number, weight: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = chars.length * GW;
  canvas.height = GH;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.fillStyle = "#fff";
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  chars.forEach((ch, i) => {
    if (drawBlock(g, ch, i * GW)) return;
    g.font = `${weight} ${GH * 0.8}px ${FONT_STACKS[font]}`;
    const wide = g.measureText(ch).width;
    g.save();
    g.beginPath();
    g.rect(i * GW, 0, GW, GH);
    g.clip();
    g.translate(i * GW + GW / 2, GH * 0.76);
    if (wide > GW) g.scale(GW / wide, 1);
    g.fillText(ch, 0, 0);
    g.restore();
  });
  return canvas;
}

const sorted = new Map<string, string[]>();
/** Characters from least to most ink as actually drawn, so any typed ramp works in any order. */
export function rampOf(text: string, font: number, weight: number): string[] {
  const key = `${font}|${weight}|${text}`;
  const known = sorted.get(key);
  if (known) return known;
  const chars = [...new Set([...(text || " .:-=+*#%@")])].slice(0, 90);
  const pixels = atlas(chars, font, weight).getContext("2d")!.getImageData(0, 0, chars.length * GW, GH).data;
  const ink = chars.map((_, i) => {
    let sum = 0;
    for (let y = 0; y < GH; y += 2) for (let x = 0; x < GW; x += 2) sum += pixels[(y * chars.length * GW + i * GW + x) * 4 + 3]!;
    return sum;
  });
  const out = chars.map((_, i) => i).sort((a, b) => ink[a]! - ink[b]!).map((i) => chars[i]!);
  sorted.set(key, out);
  return out;
}
export const forgetRamps = () => sorted.clear();

export const rampText = (p: Record<string, unknown>) => (p.ramp === rampNames.length ? (p.custom as string) : RAMPS[rampNames[p.ramp as number]!]!);
const rampNames = Object.keys(RAMPS);
const FONT = { font: S("Font", FONTS), bold: B("Bold", true) };
const weightOf = (p: AuxInput["p"]) => (p.bold ? 700 : 400);
const rampAux: Effect["aux"] = {
  key: ({ p }) => `${rampText(p)}|${p.font}|${p.bold}`,
  make: ({ p }): AuxOutput => {
    const ramp = rampOf(rampText(p), p.font as number, weightOf(p));
    return { image: atlas([...ramp, ...EDGES], p.font as number, weightOf(p)), info: [ramp.length, ramp.length + 4] };
  },
};
const phraseAux: Effect["aux"] = {
  key: ({ p }) => `${p.text}|${p.font}|${p.bold}`,
  make: ({ p }): AuxOutput => {
    const chars = [...((p.text as string) || " ")].slice(0, 80);
    return { image: atlas(chars, p.font as number, weightOf(p)), info: [chars.length, chars.length] };
  },
};
const GLYPH = `float glyph(float g,vec2 f,float size){ float l=clamp(log2(${GH}./max(size*px,1.)),0.,3.); f=clamp(f,.03,.97); return textureLod(aux,vec2((g+f.x)/info.y,f.y),l).a; }\n`;
const RAMP = {
  ramp: S("Characters", [...rampNames, "Custom"]),
  custom: T("Custom characters", " .oO@", (p) => p.ramp === rampNames.length),
};

const DOT_SHAPES = ["Circle", "Square", "Cross", "Diamond", "Triangle", "Ring", "Star", "Mixed"];
/** Signed distance of shape k with radius r. */
export const SHAPE = `float shape(int k,vec2 f,float r){
  if(k==0) return length(f)-r; if(k==1) return max(abs(f.x),abs(f.y))-r;
  if(k==2){ vec2 a=abs(f); if(a.y>a.x)a=a.yx; return box(a,vec2(r,r*.32),0.); }
  if(k==3) return (abs(f.x)+abs(f.y)-r*1.25)*.7071;
  if(k==4){ f.y+=r*.2; return max(abs(f.x)*.866-f.y*.5,f.y)-r*.62; }
  if(k==5) return abs(length(f)-r*.8)-r*.22;
  float a=atan(f.x,-f.y),s=TAU/5.; a=abs(mod(a+s*.5,s)-s*.5); return length(f)*(cos(a)+sin(a)*1.4)-r*.72; }\n`;

export const ascii: Record<string, Effect> = {
  ascii: {
    id: "ascii",
    params: {
      size: R("Size", 5, 60, 15, 0.5),
      mode: S("Render", ["Glyphs", "Cutout", "Cell bg"]),
      ...RAMP,
      ...FONT,
      edge: R("Trace edges", 0, 100, 0),
      keep: R("Coverage", 0, 100, 100),
      ...TONE(0, 15),
      ...INK({ ink: 1, inkCol: "#f2efe8", bgCol: "#0c0c0d" }),
      ...MOTION(),
    },
    glsl: GLYPH + `vec4 fx(vec2 uv){ vec2 cs=vec2(u_size*.6,u_size),p=P(uv),id=floor(p/cs),c=Q((id+.5)*cs); vec4 s=M(c,u_size*.85);
      float rawL=lum(s.rgb),curved=u_inv>.5?rawL:pow(max(rawL,0.),.78),l=tone(curved)+drift(id)*curved;
      float g=floor(clamp(l,0.,.999)*info.x);
      if(u_edge>0.){ vec2 d=grad(c,u_size*.5); if(length(d)>mix(.7,.06,u_edge/100.)){ float a=mod(atan(d.y,d.x)+PI*.5,PI)/PI*4.; g=info.x+mod(floor(a+.5),4.); } }
      float k=glyph(g,p/cs-id,u_size)*step(h1(id+3.),u_keep/100.);
      vec3 inkC=u_ink==1?u_inkCol:sat3(min(s.rgb*1.42+.04,1.),1.18);
      vec4 bgC=u_bg==0?vec4(u_bgCol,1):u_bg==1?vec4(blur(uv,34.).rgb*.42,1):u_bg==2?T(uv):vec4(0);
      if(u_mode==1){ return mix(bgC,vec4(inkC,1),sat(1.-k)*s.a); }
      if(u_mode==2){ vec3 cellBg=mix(bgC.rgb,s.rgb*.28,s.a); vec3 fg=u_ink==1?u_inkCol:sat3(min(s.rgb*1.32+.06,1.),1.15); return vec4(mix(cellBg,fg,sat(k)),max(bgC.a,s.a)); }
      return mix(bgC,vec4(inkC,1),sat(k*s.a)); }`,
    aux: rampAux,
  },
  typeset: {
    id: "typeset",
    params: { text: T("Text", "TYPE YOUR OWN WORDS "), size: R("Size", 6, 60, 15, 0.5), ...FONT, fade: R("Fade shadows", 0, 100, 85), ...TONE(0, 30), ...INK(), ...MOTION() },
    glsl: GLYPH + `vec4 fx(vec2 uv){ vec2 cs=vec2(u_size*.6,u_size),p=P(uv),id=floor(p/cs); float cols=ceil(S.x/cs.x); vec4 s=M(Q((id+.5)*cs),u_size*.8);
      float l=tone(lum(s.rgb))+drift(id),g=mod(id.x+id.y*cols,info.x),k=glyph(g,p/cs-id,u_size);
      return paint(uv,s.rgb,k*s.a*mix(1.,smoothstep(.02,.85,l),u_fade/100.)); }`,
    aux: phraseAux,
  },
  rain: {
    id: "rain",
    params: { size: R("Size", 6, 40, 14, 0.5), ...RAMP, ...FONT, trail: R("Trail", 10, 100, 60), reveal: R("Picture", 0, 100, 65), col: C("Colour", "#3dff7a"), speed: R("Speed", 1, 4, 1), ...TONE(0, 20) },
    glsl: GLYPH + `vec4 fx(vec2 uv){ vec2 cs=vec2(u_size*.6,u_size),p=P(uv),id=floor(p/cs); float rows=ceil(S.y/cs.y); vec4 s=M(Q((id+.5)*cs),u_size); float l=tone(lum(s.rgb));
      vec2 r=h2(vec2(id.x,7.)); float d=fract(ph*u_speed*(1.+floor(r.y*2.))+r.x-id.y/rows*.8),t=exp(-(1.-d)*mix(16.,2.,u_trail/100.));
      float g=floor(h1(id+floor(ph*12.+h1(id)*12.)*vec2(17,31))*info.x*.999),k=glyph(max(g,1.),p/cs-id,u_size);
      vec3 c=u_col*(l*u_reveal/100.*(.35+.65*t)+t*(1.-u_reveal/100.*.6))+vec3(.7)*smoothstep(.985,1.,d);
      return vec4(c*k+u_col*.035*l,1); }`,
    aux: { ...rampAux },
  },
  keycaps: {
    id: "keycaps",
    params: { size: R("Size", 14, 80, 30), ...RAMP, ...FONT, depth: R("Depth", 0, 100, 60), ...TONE(5, 10), ...MOTION() },
    glsl: GLYPH + `vec4 fx(vec2 uv){ vec2 p=P(uv),id=floor(p/u_size),f=(p/u_size-id-.5); vec4 s=M(Q((id+.5)*u_size),u_size); float l=tone(lum(s.rgb))+drift(id);
      float base=box(f,vec2(.47),.12),top=box(f+vec2(0,.05),vec2(.35,.34),.1),e=1./(u_size*px); vec3 c=s.rgb*.9+.06;
      vec3 side=c*mix(1.,.42+.5*smoothstep(.45,-.45,f.y),u_depth/100.); vec3 col=mix(vec3(.035),side,smoothstep(e,-e,base)); col=mix(col,c*(1.08-f.y*.25),smoothstep(e,-e,top));
      float g=max(1.,floor(clamp(l,0.,.999)*info.x)),k=glyph(g,(f+vec2(0,.05))*vec2(2.3,1.55)+.5,u_size*.6)*step(abs(f.x),.2)*step(abs(f.y+.05),.31);
      return vec4(mix(col,lum(c)>.45?vec3(.05):vec3(.96),k*.9),1)*s.a; }`,
    aux: rampAux,
  },
  shapes: {
    id: "shapes",
    params: { size: R("Size", 4, 60, 12, 0.5), shape: S("Shape", DOT_SHAPES), fill: R("Scale", 20, 160, 100), angle: R("Angle", 0, 90, 0), offset: B("Stagger rows", false), even: B("Same size", false), ...TONE(0, 20), ...INK(), ...MOTION() },
    glsl: SHAPE + `vec4 fx(vec2 uv){ mat2 m=rot(radians(u_angle)); vec2 p=m*P(uv)/u_size; if(u_offset>.5)p.x+=.5*mod(floor(p.y),2.); vec2 id=floor(p),q=id+.5; if(u_offset>.5)q.x-=.5*mod(id.y,2.);
      vec4 s=M(Q(q*u_size*m),u_size*.9); float l=sat(tone(lum(s.rgb))+drift(id)); int k=u_shape==7?int(h1(id)*7.):u_shape;
      float r=(u_even>.5?.42:sqrt(l)*.52)*u_fill/100.,d=shape(k,p-id-.5,r)*u_size; return paint(uv,s.rgb,(r<.04?0.:cover(d))*s.a); }`,
  },
  braille: {
    id: "braille",
    params: { size: R("Size", 8, 60, 16, 0.5), dot: R("Dot size", 20, 100, 74), blank: B("Show empty dots", false), ...TONE(0, 28), ...INK({ ink: 1, inkCol: "#f2efe8", bgCol: "#0c0c0d" }), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float d=u_size/4.6; vec2 cs=vec2(d*2.6,d*4.6),p=P(uv),id=floor(p/cs),f=p-id*cs-vec2(d*.3); vec2 k=clamp(floor(f/d),vec2(0),vec2(1,3)),q=id*cs+d*.3+(k+.5)*d;
      vec4 s=M(Q(q),d); float l=tone(lum(s.rgb))+drift(id); float on=step(b8(k+id*vec2(2,4))*.9+.05,l),r=d*.5*u_dot/100.;
      return paint(uv,s.rgb,s.a*max(cover(length(p-q)-r)*on,u_blank>.5?cover(length(p-q)-r*.5)*.22:0.)); }`,
  },
  tracking: {
    id: "tracking",
    params: { count: R("Markers", 1, 60, 16), find: S("Find", ["Bright spots", "Dark spots", "Detail"], 2), look: S("Marker", ["Box", "Corners", "Cross", "Circle"], 1), size: R("Marker size", 10, 160, 60), link: S("Links", ["None", "Chain", "Nearest"], 1), label: S("Labels", ["None", "Position", "Number"], 1), dim: R("Dim picture", 0, 100, 25), col: C("Colour", "#ffffff") },
    glsl: `vec4 fx(vec2 uv){ vec4 t=texture(aux,uv),b=T(uv); b.rgb*=1.-u_dim/100.*.85; return t+b*(1.-t.a); }`,
    aux: { key: () => null, make: (c) => ({ image: drawTracking(c) }) },
  },
};

function drawTracking({ p, w, h, px, read }: AuxInput): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d")!;
  const gw = Math.max(8, Math.round(w / px / 16));
  const gh = Math.max(8, Math.round(h / px / 16));
  const data = read(gw, gh);
  const lum = (x: number, y: number) => {
    const i = (Math.min(gh - 1, Math.max(0, y)) * gw + Math.min(gw - 1, Math.max(0, x))) * 4;
    return data[i]! * 0.3 + data[i + 1]! * 0.59 + data[i + 2]! * 0.11;
  };
  const cells: { x: number; y: number; s: number }[] = [];
  for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      const l = lum(x, y);
      const s = p.find === 0 ? l : p.find === 1 ? 255 - l : Math.abs(l - lum(x + 1, y)) + Math.abs(l - lum(x, y + 1)) + Math.abs(l - lum(x - 1, y)) + Math.abs(l - lum(x, y - 1));
      cells.push({ x, y, s });
    }
  }
  cells.sort((a, b) => b.s - a.s);
  const size = (p.size as number) * px;
  const picked: { x: number; y: number; r: number; s: number }[] = [];
  for (const c of cells) {
    if (picked.length >= (p.count as number)) break;
    const x = ((c.x + 0.5) / gw) * w;
    const y = ((c.y + 0.5) / gh) * h;
    if (picked.some((q) => Math.hypot(q.x - x, q.y - y) < size * 1.05)) continue;
    picked.push({ x, y, r: size * (0.32 + 0.3 * (((c.x * 7 + c.y * 13) % 10) / 10)), s: c.s });
  }
  g.strokeStyle = g.fillStyle = p.col as string;
  g.lineWidth = Math.max(1, 1.2 * px);
  g.font = `500 ${11 * px}px ${FONT_STACKS[0]}`;
  g.globalAlpha = 0.6;
  g.beginPath();
  picked.forEach((a, i) => {
    let b: (typeof picked)[number] | undefined;
    if (p.link === 1) b = picked[i + 1];
    if (p.link === 2) b = picked.filter((q) => q !== a).sort((m, n) => Math.hypot(m.x - a.x, m.y - a.y) - Math.hypot(n.x - a.x, n.y - a.y))[0];
    if (!b) return;
    g.moveTo(a.x, a.y);
    g.lineTo(b.x, b.y);
  });
  g.stroke();
  g.globalAlpha = 1;
  picked.forEach(({ x, y, r }, i) => {
    g.save();
    g.globalCompositeOperation = "destination-out";
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();
    g.beginPath();
    const c = r * 0.45;
    if (p.look === 0) g.rect(x - r, y - r, r * 2, r * 2);
    if (p.look === 1) {
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
        g.moveTo(x + sx * r, y + sy * (r - c));
        g.lineTo(x + sx * r, y + sy * r);
        g.lineTo(x + sx * (r - c), y + sy * r);
      }
    }
    if (p.look === 2) {
      g.moveTo(x - r, y);
      g.lineTo(x + r, y);
      g.moveTo(x, y - r);
      g.lineTo(x, y + r);
    }
    if (p.look === 3) g.arc(x, y, r, 0, 7);
    g.stroke();
    g.fillRect(x - 1.5 * px, y - 1.5 * px, 3 * px, 3 * px);
    const text = p.label === 1 ? `${Math.round(x / px)},${Math.round(y / px)}` : String(i + 1).padStart(2, "0");
    if (p.label) g.fillText(text, x - r, y - r - 4 * px);
  });
  return canvas;
}
