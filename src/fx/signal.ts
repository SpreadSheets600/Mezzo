import { B, C, CENTER, MOTION, P, R, S, type AuxInput, type AuxOutput, type Effect } from "./def";

/** Sorts each run of pixels whose brightness sits inside [lo, hi]. */
export function sortRuns(data: Uint8ClampedArray<ArrayBuffer>, w: number, h: number, vertical: boolean, reverse: boolean, lo: number, hi: number, longest: number) {
  const source = new Uint32Array(data.buffer).slice();
  const out = new Uint32Array(data.buffer);
  const n = vertical ? h : w;
  const keys = new Uint32Array(n);
  const luma = (i: number) => (data[i * 4]! * 77 + data[i * 4 + 1]! * 150 + data[i * 4 + 2]! * 29) >> 8;
  const line = new Uint8Array(n);
  for (let k = 0; k < (vertical ? w : h); k++) {
    const at = (j: number) => (vertical ? j * w + k : k * w + j);
    for (let j = 0; j < n; j++) line[j] = luma(at(j));
    let start = 0;
    while (start < n) {
      if (line[start]! < lo || line[start]! > hi) {
        start++;
        continue;
      }
      let end = start;
      while (end < n && end - start < longest && line[end]! >= lo && line[end]! <= hi) {
        keys[end] = (line[end]! << 16) | end;
        end++;
      }
      const run = keys.subarray(start, end).sort();
      for (let j = start; j < end; j++) out[at(j)] = source[at(run[reverse ? end - 1 - j : j - start]! & 0xffff)]!;
      start = end;
    }
  }
}

const GLITCH = `float bl(float y,float n,float s){ return h1(vec2(floor(y*n),s)); }\n`;

export const signal: Record<string, Effect> = {
  crt: {
    id: "crt",
    params: { size: R("Line pitch", 2, 20, 5, 0.5), scan: R("Scan lines", 0, 100, 55), mask: R("Phosphor mask", 0, 100, 45), curve: R("Curvature", 0, 100, 30), glow: R("Glow", 0, 100, 50), shift: R("Convergence", 0, 20, 2, 0.5), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 d=uv*2.-1.; float C=u_curve/100.*.28; d*=1.+C*dot(d.yx,d.yx)*vec2(.6,.8); d/=1.+C*.62; vec2 u=d*.5+.5; vec2 e=smoothstep(vec2(0),vec2(.004),min(u,1.-u)); float in_=u_curve>0.?e.x*e.y:1.; vec2 s=Q(vec2(u_shift,0)); vec3 c=vec3(M(u+s,u_size*.5).r,M(u,u_size*.5).g,M(u-s,u_size*.5).b); vec2 p=P(u); float l=lum(c); float y=fract(p.y/u_size+(u_motion>0.?ph*4.:0.)); c*=1.-u_scan/100.*(1.-exp(-pow((y-.5)/(.2+.22*l),2.)))*.92; float k=floor(mod(p.x/u_size*3.,3.)); vec3 m=mix(vec3(1),vec3(k==0.,k==1.,k==2.)*1.9+.25,u_mask/100.); c*=m; c+=blur(u,16.).rgb*u_glow/100.*.55; c*=1.15*(1.-.35*dot(d,d)*.5); if(u_motion>0.) c*=1.-u_motion/900.*(1.+sin(TAU*(ph*8.+u.y))); return vec4(sat(c)*in_,1); }`,
  },
  crtcurve: {
    id: "crtcurve",
    params: { amount: R("Curve", 0, 100, 40), edge: R("Dark edge", 0, 100, 50), back: C("Surround", "#000000") },
    glsl: `vec4 fx(vec2 uv){ vec2 d=uv*2.-1.; float C=u_amount/100.*.35; d*=1.+C*dot(d.yx,d.yx)*vec2(.6,.8); d/=1.+C*.55; vec2 u=d*.5+.5; vec2 e=smoothstep(vec2(0),vec2(.005),min(u,1.-u)); vec4 s=M(u,1.); s.rgb*=1.-u_edge/100.*pow(sat(dot(d,d)*.5),2.); return mix(vec4(u_back,1),s,e.x*e.y); }`,
  },
  scanlines: {
    id: "scanlines",
    params: { size: R("Spacing", 2, 40, 6, 0.5), width: R("Thickness", 5, 95, 45), amount: R("Strength", 0, 100, 50), angle: R("Angle", 0, 90, 0), col: C("Colour", "#000000"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec4 s=T(uv); float y=(rot(radians(u_angle))*P(uv)).y/u_size+(u_motion>0.?ph*ceil(u_motion/12.):0.); float k=cover((abs(fract(y)-.5)-u_width/200.)*u_size); return vec4(mix(s.rgb,u_col*s.a,k*u_amount/100.),s.a); }`,
  },
  scanimate: {
    id: "scanimate",
    params: { size: R("Line spacing", 3, 40, 8, 0.5), shift: R("Displace", 0, 200, 70), col: C("Beam", "#7dffb0"), tint: R("Picture colour", 0, 100, 0), glow: R("Glow", 0, 100, 50), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv); float k=0.; vec3 col=vec3(0); float r=floor(p.y/u_size); int n=int(u_shift*.5/u_size)+1; for(int i=-1;i<=min(n,40);i++){ float y=(r+float(i)+.5)*u_size; vec3 s=M(Q(vec2(p.x,y)),u_size*.5).rgb; float l=lum(s); float d=abs(p.y-(y-l*u_shift*.5+sin(p.x*.02+TAU*ph)*u_motion*.05)); float a=(cover(d-.6-l*.7)+exp(-d*.5)*u_glow/100.*.35)*(.12+l*1.1); k+=a; col+=mix(u_col,s*1.4,u_tint/100.)*a; } return vec4(sat(col+vec3(.012,.016,.014)),1); }`,
  },
  pixelsort: {
    id: "pixelsort",
    params: { lo: R("From brightness", 0, 100, 25), hi: R("To brightness", 0, 100, 85), length_: R("Longest run", 10, 1000, 400), dir: S("Direction", ["Down", "Up", "Right", "Left"]), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ return texture(aux,uv); }`,
    aux: {
      key: () => null,
      make: ({ p, w, h, px, phase, read }: AuxInput): AuxOutput => {
        const k = Math.min(1, 1600 / Math.max(w, h));
        const sw = Math.round(w * k);
        const sh = Math.round(h * k);
        const data = read(sw, sh);
        const sway = ((p.motion as number) / 100) * 60 * Math.sin(phase * Math.PI * 2);
        sortRuns(data, sw, sh, (p.dir as number) < 2, p.dir === 1 || p.dir === 3, (p.lo as number) * 2.55 + sway, (p.hi as number) * 2.55, Math.max(2, (p.length_ as number) * px * k));
        return { image: new ImageData(data, sw, sh) };
      },
    },
  },
  glitch: {
    id: "glitch",
    params: { amount: R("Amount", 0, 100, 45), slice: R("Slices", 2, 80, 22), rgb: R("Colour split", 0, 100, 45), block: R("Blocks", 0, 100, 35), seed: R("Variation", 0, 100, 7), ...MOTION() },
    glsl: GLITCH + `vec4 fx(vec2 uv){ float s=u_seed+floor(ph*14.)*step(1.,u_motion)*7.; float A=u_amount/100.; float r=bl(uv.y,u_slice,s),r2=bl(uv.y,u_slice*3.7,s+5.); float o_=(r>1.-A*.6?(bl(uv.y,u_slice,s+2.)-.5)*.5*A:0.)+(r2>1.-A*.25?(r2-.9)*A:0.); vec2 g=floor(uv*vec2(14.,S.y/S.x*22.)); float b=h1(g+s*3.); vec2 u=uv+vec2(o_,0); if(b<u_block/100.*.16*(A+.3)) u+=(h2(g+s)-.5)*.35; u=fract(u); float k=u_rgb/100.*(.012+abs(o_)*.12); vec4 c=vec4(T(fract(u+vec2(k,0))).r,T(u).g,T(fract(u-vec2(k,0))).b,T(u).a); if(b>1.-u_block/100.*.03) c.rgb=c.gbr*1.3; c.rgb+=(.06*A)*step(.97,h1(vec2(floor(uv.y*S.y/2.),s))); return c; }`,
  },
  datamosh: {
    id: "datamosh",
    params: { amount: R("Smear", 0, 200, 90), block: R("Block size", 6, 80, 22), bleed: R("Colour bleed", 0, 100, 45), keep: R("Keep detail", 0, 100, 35), seed: R("Variation", 0, 100, 12), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv),id=floor(p/u_block); vec2 c=(id+.5)*u_block; float n=fbm(id*.09+u_seed+loopv(u_motion/160.)); float a=n*TAU*2.; vec2 d=vec2(cos(a),sin(a)*.6)*smoothstep(.38,.72,noise(id*.13+u_seed*3.)); vec2 q=p; vec4 s=vec4(0); for(int i=0;i<9;i++){ q-=d*u_amount*.22; vec2 g=floor(q/u_block); q+=(h2(g+u_seed)-.5)*length(d)*u_block*.4; s=i==0?T(Q(q)):mix(s,M(Q(q),u_block*.12),.35); } float k=length(d); vec4 o_=mix(T(uv),s,smoothstep(.04,.3,k)*(1.-u_keep/100.*step(.55,h1(id+u_seed)))); vec3 ch=M(Q(c-d*u_amount*1.6),u_block).rgb; o_.rgb=mix(o_.rgb,o_.rgb-lum(o_.rgb)+0.+lum(o_.rgb)+(ch-lum(ch))*1.4,u_bleed/100.*smoothstep(.02,.35,k)); o_.a=1.; return o_*T(uv).a; }`,
  },
  lofi: {
    id: "lofi",
    params: { size: R("Resolution", 2, 24, 6), squash: R("Compression", 0, 100, 60), noise_: R("Noise", 0, 100, 35), cast: S("Camera", ["Phone", "Webcam", "Camcorder", "Security"]), fade: R("Washed out", 0, 100, 35), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv),id=floor(p/u_size),u=Q((id+.5)*u_size); float s=floor(ph*12.)*step(1.,u_motion)*17.; vec3 c=M(u,u_size).rgb; vec2 b8_=floor(id/8.),bc=Q((b8_+.5)*8.*u_size); vec3 lo=M(bc,u_size*8.).rgb,chr=M(Q((floor(id/4.)+.5)*4.*u_size),u_size*4.).rgb; float K=u_squash/100.; float n=mix(32.,9.,K); float l=lum(c),dl=l-lum(lo); dl=floor(dl*n+.5)/n; float keep=smoothstep(.02,.14*K+.02,abs(l-lum(lo))); l=mix(l,lum(lo)+dl*mix(1.,keep,K),K); c=l+(chr-lum(chr))*mix(1.,.85,K); vec2 f=fract(id/8.); c+=(f.x<.1||f.y<.1?-.012:.0)*K*2.;
      c=mix(c,vec3(.5),u_fade/250.)+u_fade/1400.; if(u_cast==0)c*=vec3(1.04,1.,.9); if(u_cast==1)c*=vec3(.92,1.02,1.06); if(u_cast==2)c=sat3(c,1.25)*vec3(1.05,.98,1.04); if(u_cast==3)c=vec3(lum(c))*vec3(.88,1.,.9); c+=(vec3(h1(id+s),h1(id+s+7.),h1(id+s+13.))-.5)*u_noise_/330.; return vec4(sat(c),1)*T(uv).a; }`,
  },
  rgbsplit: {
    id: "rgbsplit",
    params: { amount: R("Offset", 0, 80, 9, 0.5), angle: R("Angle", 0, 360, 0), radial: R("From centre", 0, 100, 0), ...CENTER(), mode: S("Channels", ["Red and blue", "Cyan and red", "All three"]), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float a=radians(u_angle)+(u_motion>0.?TAU*ph:0.); vec2 d=vec2(cos(a),sin(a)),r=(uv-vec2(u_cx,u_cy)/100.)*2.; d=Q(mix(d,r*1.4,u_radial/100.)*u_amount); vec4 A=T(uv-d),m=T(uv),b=T(uv+d); if(u_mode==1) return vec4(A.r,b.g,b.b,max(A.a,b.a)); if(u_mode==2){ vec4 q=T(uv+vec2(-d.y,d.x)); return vec4(A.r,q.g,b.b,max(A.a,max(q.a,b.a))); } return vec4(A.r,m.g,b.b,max(m.a,max(A.a,b.a))); }`,
  },
  vhs: {
    id: "vhs",
    params: { bleed: R("Colour bleed", 0, 100, 55), wobble: R("Tracking", 0, 100, 40), noise_: R("Tape noise", 0, 100, 45), soft: R("Softness", 0, 100, 45), seed: R("Variation", 0, 100, 3), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float s=u_seed+floor(ph*12.)*step(1.,u_motion)*11.; float y=P(uv).y,W=u_wobble/100.; float w=(noise(vec2(y*.02,s))-.5)*7.*W+(noise(vec2(y*.35,s+3.))-.5)*2.5*W; float bar=smoothstep(.055,0.,abs(uv.y-fract(.86+s*.013))); w+=bar*(noise(vec2(floor(y/2.),s))-.5)*90.*W; vec2 u=uv+Q(vec2(w,0)); float l=0.; vec3 ch=vec3(0); for(int i=0;i<8;i++){ float f=float(i)/7.; l+=lum(T(u+Q(vec2((f-.5)*u_soft*.07,0))).rgb); ch+=M(u+Q(vec2(f*-u_bleed*.35+u_bleed*.05,1.5)),3.).rgb; } l/=8.; ch/=8.; vec3 c=l+(ch-lum(ch))*1.35; float ln=floor(y/2.),n=h1(vec2(floor(P(uv).x/7.+h1(vec2(ln,s))*40.),ln+s)); c+=step(1.-u_noise_/100.*(.006+bar*.3),n)*.55; c+=(h1(floor(P(uv)/1.6)+s)-.5)*u_noise_/600.; c=c*.94+.035; c*=.96+.04*sin(y*PI); return vec4(sat(c),1)*T(uv).a; }`,
  },
  thermal: {
    id: "thermal",
    params: { pal: P("Scale", ["#05010f", "#3b0a7a", "#b01a8c", "#f4552a", "#ffc02e", "#fffbe0"]), soft: R("Softness", 0, 40, 8), size: R("Sensor pixels", 0, 20, 0), con: R("Contrast", 0, 100, 40), invert_: B("Swap hot and cold"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 u=uv; if(u_size>1.) u=Q((floor(P(uv)/u_size)+.5)*u_size); float l=lum(blur(u,max(u_soft,u_size*.5)).rgb)*.8+lum(M(u,2.).rgb)*.2; l=(l-.5)*(1.+u_con/50.)+.5+drift(P(u)*.05)*.3; if(u_invert_>.5)l=1.-l; return vec4(ramp(l),1)*T(uv).a; }`,
  },
  night: {
    id: "night",
    params: { gain: R("Gain", 50, 300, 150), noise_: R("Noise", 0, 100, 45), scope: R("Scope", 0, 100, 60), col: C("Phosphor", "#7dff8a"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float s=floor(ph*12.)*step(1.,u_motion)*23.; float l=lum(M(uv,1.5).rgb); l=pow(l,.75)*u_gain/130.+lum(blur(uv,14.).rgb)*.3; l+=(noise(P(uv)*.9+s)-.5)*u_noise_/110.; vec2 d=(uv-.5)*S/min(S.x,S.y)*2.; float v_=mix(1.,smoothstep(1.08,.78,length(d)),step(.5,u_scope)*u_scope/100.); return vec4(sat(u_col*l*(.88+.12*sin(P(uv).y*PI*.8))+max(l-.9,0.)*.6)*v_,1); }`,
  },
  beacon: {
    id: "beacon",
    params: { size: R("Ring spacing", 6, 120, 34), reveal: R("Sweep width", 5, 100, 55), base: R("Picture between rings", 0, 100, 25), col: C("Pulse", "#ff5533"), ...CENTER(), ...MOTION(50) },
    glsl: `vec4 fx(vec2 uv){ vec2 d=P(uv)-vec2(u_cx,u_cy)/100.*S; vec3 c=T(uv).rgb; float l=lum(c),r=length(d)+l*26.; float t=fract(r/u_size-(u_motion>0.?ph*ceil(u_motion/34.):0.)); float k=pow(t,mix(12.,1.4,u_reveal/100.)); float a=smoothstep(.72,.1,length(d)/max(S.x,S.y)); vec3 o_=c*u_base/100.+(c*.55+u_col*(.25+l))*k*(l*1.5+.08)*a; return vec4(sat(o_),1); }`,
  },
};
