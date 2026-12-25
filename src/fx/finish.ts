import { B, C, CENTER, MOTION, R, S, T, type AuxInput, type CurveSet, type Effect, type Points } from "./def";
import { FONTS, FONT_STACKS } from "./ascii";

/** Monotone cubic through the points, so a curve never overshoots. Returns 256 values, 0 to 255. */
export function curveTable(points: Points): number[] {
  const n = points.length;
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) slope.push((points[i + 1]![1] - points[i]![1]) / Math.max(points[i + 1]![0] - points[i]![0], 1e-6));
  const m = points.map((_, i) => {
    const a = slope[i - 1] ?? slope[i]!;
    const b = slope[i] ?? a;
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return Array.from({ length: 256 }, (_, k) => {
    const x = k / 255;
    if (x <= points[0]![0]) return points[0]![1] * 255;
    if (x >= points[n - 1]![0]) return points[n - 1]![1] * 255;
    const i = points.findIndex((q) => q[0] > x) - 1;
    const [x0, y0] = points[i]!;
    const [x1, y1] = points[i + 1]!;
    const h = x1 - x0;
    const t = (x - x0) / h;
    const y = y0 * (1 + 2 * t) * (1 - t) ** 2 + h * m[i]! * t * (1 - t) ** 2 + y1 * t * t * (3 - 2 * t) + h * m[i + 1]! * t * t * (t - 1);
    return Math.min(1, Math.max(0, y)) * 255;
  });
}

const straight = (): Points => [[0, 0], [1, 1]];
const UNMULT = `vec3 um(vec4 s){ return s.a>0.?s.rgb/s.a:vec3(0); }\n`;

export const finish: Record<string, Effect> = {
  adjust: {
    id: "adjust",
    params: { exposure: R("Exposure", -100, 100, 0), contrast: R("Contrast", -100, 100, 0), sat_: R("Saturation", -100, 100, 0), hue: R("Hue", -180, 180, 0), warm: R("Temperature", -100, 100, 0), green: R("Tint", -100, 100, 0), shadows: R("Shadows", -100, 100, 0), highs: R("Highlights", -100, 100, 0), invert_: B("Invert colours") },
    glsl: UNMULT + `vec4 fx(vec2 uv){ vec4 s=T(uv); vec3 c=um(s); c*=exp2(u_exposure/50.); c*=1.+vec3(u_warm*.25+u_green*.1,-u_green*.22,-u_warm*.3+u_green*.1)/100.; float l=lum(c); c+=c*(u_shadows/100.)*exp(-l*5.)*1.6; c+=(u_highs/100.)*smoothstep(.45,1.,l)*(u_highs>0.?(1.-c)*.8:c*.45); c=(c-.5)*(1.+u_contrast/100.*(u_contrast>0.?1.5:.9))+.5; if(u_hue!=0.){ float a=radians(u_hue),k=.57735; vec3 v_=vec3(k); c=c*cos(a)+cross(v_,c)*sin(a)+v_*dot(v_,c)*(1.-cos(a)); } c=sat3(c,1.+u_sat_/100.*(u_sat_>0.?1.5:1.)); if(u_invert_>.5) c=1.-c; return vec4(sat(c)*s.a,s.a); }`,
  },
  levels: {
    id: "levels",
    params: { black: R("Black point", 0, 254, 0), gamma: R("Midtones", 0.2, 3, 1, 0.01), white: R("White point", 1, 255, 255), oblack: R("Output black", 0, 255, 0), owhite: R("Output white", 0, 255, 255) },
    glsl: UNMULT + `vec4 fx(vec2 uv){ vec4 s=T(uv); vec3 c=sat((um(s)*255.-u_black)/max(u_white-u_black,1.)); c=pow(c,vec3(1./u_gamma)); return vec4(mix(vec3(u_oblack),vec3(u_owhite),c)/255.*s.a,s.a); }`,
  },
  curves: {
    id: "curves",
    params: { curve: { type: "curve", label: "Curve", def: { rgb: straight(), r: straight(), g: straight(), b: straight() } } },
    glsl: UNMULT + `vec4 fx(vec2 uv){ vec4 s=T(uv); vec3 c=sat(um(s))*(255./256.)+.5/256.; return vec4(vec3(texture(aux,vec2(c.r,.5)).r,texture(aux,vec2(c.g,.5)).g,texture(aux,vec2(c.b,.5)).b)*s.a,s.a); }`,
    aux: {
      key: ({ p }) => JSON.stringify(p.curve),
      make: ({ p }) => {
        const set = p.curve as CurveSet;
        const all = curveTable(set.rgb);
        const channels = [set.r, set.g, set.b].map(curveTable);
        const image = new ImageData(256, 1);
        for (let i = 0; i < 256; i++) {
          channels.forEach((table, c) => (image.data[i * 4 + c] = table[Math.round(all[i]!)]!));
          image.data[i * 4 + 3] = 255;
        }
        return { image };
      },
    },
  },
  overlay: {
    id: "overlay",
    params: { a: C("Colour", "#ff6a3d"), b: C("Second colour", "#2a1a5e"), kind: S("Fill", ["Solid", "Linear", "Radial"], 1), angle: R("Angle", 0, 360, 90, 1, (p) => p.kind === 1), amount: R("Strength", 0, 100, 60), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec4 s=T(uv); float a=radians(u_angle)+(u_motion>0.?TAU*ph:0.); float t=u_kind==0?0.:u_kind==1?dot(uv-.5,vec2(cos(a),sin(a)))+.5:length((uv-.5)*S/max(S.x,S.y))*1.6; vec3 c=mix(u_a,u_b,smoothstep(0.,1.,t)); return vec4(mix(s.rgb,c,u_amount/100.)*mix(1.,s.a,step(s.a,.999)),s.a); }`,
  },
  vignette: {
    id: "vignette",
    params: { amount: R("Amount", 0, 100, 55), size: R("Size", 0, 100, 45), soft: R("Softness", 1, 100, 65), round: R("Roundness", 0, 100, 60), col: C("Colour", "#000000"), ...CENTER() },
    glsl: `vec4 fx(vec2 uv){ vec4 s=T(uv); vec2 d=uv-vec2(u_cx,u_cy)/100.; d=mix(d*2.,d*2.*S/min(S.x,S.y),u_round/200.); float p=mix(6.,2.,u_round/100.); float r=pow(pow(abs(d.x),p)+pow(abs(d.y),p),1./p); float a=u_size/100.*1.4; float k=smoothstep(a,a+u_soft/100.*1.4,r)*u_amount/100.; return vec4(mix(s.rgb,u_col*s.a,k),s.a); }`,
  },
  bloom: {
    id: "bloom",
    params: { amount: R("Strength", 0, 200, 80), from: R("From brightness", 0, 100, 45), radius: R("Radius", 5, 200, 60), tint: C("Tint", "#ffffff") },
    glsl: `vec3 hi(vec2 u,float r){ vec4 s=vec4(0); float w=0.; float l=log2(max(r*px/3.5,1.)); for(int i=0;i<32;i++){ float f=(float(i)+.5)/32.,a=float(i)*2.39996,g=exp(-2.4*f); vec4 c=textureLod(tex,u+Q(vec2(cos(a),sin(a))*sqrt(f)*r),l); s+=c*g*smoothstep(u_from/100.-.1,u_from/100.+.25,max(c.r,max(c.g,c.b))); w+=g; } return s.rgb/w; }
      vec4 fx(vec2 uv){ vec4 s=T(uv); vec3 g=(hi(uv,u_radius*.3)*.45+hi(uv,u_radius)*.65+hi(uv,u_radius*2.2)*.4)*u_tint*u_amount/90.; vec3 c=1.-(1.-s.rgb)*exp(-g*1.4); return vec4(c,max(s.a,max(c.r,max(c.g,c.b)))); }`,
  },
  grain: {
    id: "grain",
    params: { amount: R("Amount", 0, 100, 35), size: R("Size", 0.5, 8, 1.6, 0.1), kind: S("Grain", ["Film", "Colour", "Coarse"]), mids: R("Midtones only", 0, 100, 60), ...MOTION() },
    glsl: `float gn(vec2 p){ return (noise(p)+noise(p*1.9+13.)-1.)*1.1; } vec4 fx(vec2 uv){ vec4 s=T(uv); vec2 p=P(uv)/u_size+floor(ph*12.)*step(1.,u_motion)*vec2(37,91); vec3 n=u_kind==1?vec3(gn(p),gn(p+50.),gn(p+90.)):vec3(gn(p)); if(u_kind==2) n=vec3(sign(gn(p*.7))*.6); float l=lum(s.rgb); return vec4(sat(s.rgb+n*u_amount/170.*mix(1.,4.*l*(1.-l),u_mids/100.))*s.a,s.a); }`,
  },
  noise: {
    id: "noise",
    params: { amount: R("Amount", 0, 100, 25), size: R("Pixel size", 1, 12, 2, 0.5), mono: B("One colour", true), sparse: R("Sparse", 0, 100, 0), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec4 s=T(uv); vec2 id=floor(P(uv)/u_size)+floor(ph*12.)*step(1.,u_motion)*vec2(41,17); vec3 n=u_mono>.5?vec3(h1(id)):vec3(h1(id),h1(id+33.),h1(id+77.)); float k=step(u_sparse/100.,h1(id+5.)); return vec4(sat(s.rgb+(n-.5)*u_amount/70.*k)*s.a,s.a); }`,
  },
  sharpen: {
    id: "sharpen",
    params: { amount: R("Amount", 0, 300, 100), radius: R("Radius", 0.5, 20, 2, 0.1), clarity: R("Local contrast", 0, 100, 0) },
    glsl: `vec4 fx(vec2 uv){ vec4 s=T(uv); vec3 c=s.rgb+(s.rgb-blur(uv,u_radius).rgb)*u_amount/100.; if(u_clarity>0.) c+=(s.rgb-blur(uv,45.).rgb)*u_clarity/110.; return vec4(sat(c)*step(.001,s.a),s.a); }`,
  },
  denoise: {
    id: "denoise",
    params: { radius: R("Radius", 0.5, 12, 3, 0.1), keep: R("Keep edges", 0, 100, 65) },
    glsl: `vec4 fx(vec2 uv){ vec4 c=T(uv),s=c; float w=1.,k=mix(4.,90.,u_keep/100.); for(int i=0;i<48;i++){ float f=(float(i)+.5)/48.,a=float(i)*2.39996; vec4 q=T(uv+Q(vec2(cos(a),sin(a))*sqrt(f)*u_radius)); vec3 d=q.rgb-c.rgb; float g=exp(-dot(d,d)*k*2.-f); s+=q*g; w+=g; } return s/w; }`,
  },
  diffuse: {
    id: "diffuse",
    params: { amount: R("Amount", 0, 100, 18), size: R("Grain", 0.5, 12, 1.5, 0.1), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 id=floor(P(uv)/u_size)+floor(ph*12.)*step(1.,u_motion)*13.; return T(uv+Q((h2(id)-.5)*u_amount)); }`,
  },
  threshold: {
    id: "threshold",
    params: { level: R("Level", 0, 100, 48), soft: R("Softness", 0, 100, 2), smooth_: R("Smooth shapes", 0, 30, 0, 0.5), dark: C("Dark", "#101012"), light: C("Light", "#f4f1ea"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec4 s=blur(uv,u_smooth_); float t=u_level/100.+drift(P(uv)*.05)*.4,w=u_soft/200.+.004; return vec4(mix(u_dark,u_light,smoothstep(t-w,t+w,lum(s.rgb))),1)*T(uv).a; }`,
  },
  fragment: {
    id: "fragment",
    params: { amount: R("Offset", 0, 80, 14), copies: R("Copies", 2, 8, 4), angle: R("Angle", 0, 90, 45), mode: S("Mix", ["Average", "Lighten", "Darken"]), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec4 a=vec4(0),l=vec4(0),d=vec4(1); for(int i=0;i<8;i++){ if(float(i)>=u_copies)break; float t=radians(u_angle)+float(i)*TAU/u_copies+(u_motion>0.?TAU*ph:0.); vec4 s=T(uv+Q(vec2(cos(t),sin(t))*u_amount)); a+=s; l=max(l,s); d=min(d,s); } return u_mode==0?a/u_copies:u_mode==1?l:d; }`,
  },
  dust: {
    id: "dust",
    params: { dust: R("Dust", 0, 100, 45), hair: R("Hairs", 0, 100, 35), scratch: R("Scratches", 0, 100, 35), size: R("Size", 20, 200, 100), dark: B("Dark marks"), seed: R("Variation", 0, 100, 4), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec4 s=T(uv); vec2 p=P(uv)*100./u_size; float z=u_seed+floor(ph*10.)*step(1.,u_motion)*7.,k=0.; vec2 g=floor(p/38.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 q=g+vec2(x,y),r=h2(q+z*3.); if(h1(q+z+5.)<u_dust/160.){ vec2 d=p-(q+r)*38.; float w=.5+pow(r.x,4.)*3.2; k=max(k,smoothstep(w,w*.5,length(d+(noise(p*.9)-.5)*w))*(.35+.6*r.y)); } }
      g=floor(p/190.); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 q=g+vec2(x,y),r=h2(q+z*5.+70.); if(h1(q+z+71.)<u_hair/150.){ vec2 d=rot(r.x*TAU)*(p-(q+r)*190.); float L=18.+r.y*34.; float e=abs(d.y-sin(d.x*.06+r.x*9.)*6.)-.45; k=max(k,smoothstep(.7,0.,e)*step(abs(d.x),L)*.75); } }
      float c=floor(p.x/60.),r=h1(vec2(c,z+9.)); if(r<u_scratch/130.){ float x=(c+h1(vec2(c,z+12.)))*60.+(noise(vec2(p.y*.02,c))-.5)*5.; k=max(k,smoothstep(.75,.1,abs(p.x-x))*smoothstep(.35,.6,noise(vec2(p.y*.012,c+z)))*.6); } return vec4(mix(s.rgb,vec3(u_dark>.5?.04:.96)*s.a,k),s.a); }`,
  },
  text: {
    id: "text",
    params: { text: T("Text", "Hello"), size: R("Size", 10, 400, 130), font: S("Font", FONTS, 1), bold: B("Bold", true), italic: B("Italic"), upper: B("Capitals"), track: R("Letter spacing", -20, 80, -2), leading: R("Line height", 70, 200, 100), turn: R("Rotation", -180, 180, 0), col: C("Colour", "#ffffff"), outline: B("Outline only"), back: B("Background"), backCol: C("Background colour", "#111114", (p) => p.back === true), ...CENTER(50, 82) },
    glsl: `vec4 fx(vec2 uv){ vec4 t=texture(aux,uv); return t+T(uv)*(1.-t.a); }`,
    aux: { key: ({ p, w, h }) => `${w}x${h}${JSON.stringify(p)}`, make: (c) => ({ image: drawText(c) }) },
  },
  frame: {
    id: "frame",
    params: { width: R("Margin", 0, 200, 45), bottom: R("Extra below", 0, 200, 0), round: R("Corner", 0, 150, 0), col: C("Colour", "#f6f3ec"), line: R("Inner line", 0, 10, 0, 0.5), lineCol: C("Line colour", "#1a1a1c"), clear: B("Transparent") },
    glsl: `vec4 fx(vec2 uv){ vec2 lo=vec2(u_width),hi=S-vec2(u_width,u_width+u_bottom),c=(lo+hi)*.5,h=max((hi-lo)*.5,vec2(1)); vec2 p=P(uv)-c; float k=max(h.x/S.x,h.y/S.y)*2.; vec2 u=.5+p/(S*k); float d=box(p,h,min(u_round,min(h.x,h.y))); vec4 b=u_clear>.5?vec4(0):vec4(u_col,1); b=mix(b,vec4(u_lineCol,1),cover(d-u_line)*step(.01,u_line)); return mix(b,M(u,k),cover(d)); }`,
  },
};

function drawText({ p, w, h, px }: AuxInput): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext("2d")!;
  const size = (p.size as number) * px;
  const raw = p.text as string;
  const lines = (p.upper ? raw.toUpperCase() : raw).split("\n");
  g.font = `${p.italic ? "italic " : ""}${p.bold ? 700 : 400} ${size}px ${FONT_STACKS[p.font as number]}`;
  g.letterSpacing = `${((p.track as number) / 100) * size}px`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.translate(((p.cx as number) / 100) * w, ((p.cy as number) / 100) * h);
  g.rotate(((p.turn as number) * Math.PI) / 180);
  const step = (size * (p.leading as number)) / 100;
  const top = (-step * (lines.length - 1)) / 2;
  if (p.back) {
    const wide = Math.max(...lines.map((line) => g.measureText(line).width));
    g.fillStyle = p.backCol as string;
    g.fillRect(-wide / 2 - size * 0.25, top - step / 2 - size * 0.1, wide + size * 0.5, step * lines.length + size * 0.2);
  }
  g.fillStyle = g.strokeStyle = p.col as string;
  g.lineWidth = Math.max(1, size * 0.025);
  g.lineJoin = "round";
  lines.forEach((line, i) => (p.outline ? g.strokeText(line, 0, top + i * step) : g.fillText(line, 0, top + i * step)));
  return canvas;
}
