import { B, C, CENTER, MOTION, R, S, type Effect } from "./def";

/** Shared color-space and paper-ink helpers ported from Zeron's wallpaper shaders (WGSL -> GLSL ES 3.00). */
const PAPER_HELPERS = `
vec3 z_lin(vec3 c){ vec3 x=clamp(c,0.,1.); return mix(pow((x+.055)/1.055,vec3(2.4)),x/12.92,vec3(lessThanEqual(x,vec3(.04045)))); }
vec3 z_srgb(vec3 c){ vec3 x=clamp(c,0.,1.); return mix(1.055*pow(x,vec3(1./2.4))-.055,x*12.92,vec3(lessThanEqual(x,vec3(.0031308)))); }
vec3 z_src(vec2 p,float recede){ vec3 c=T(clamp(Q(p),0.,1.)).rgb; return z_lin(mix(c,u_paperCol,recede)); }
vec3 z_mean(vec2 p,vec2 r,float recede){ vec2 d=r*.25; return .25*(z_src(p-d,recede)+z_src(p+d,recede)+z_src(p+vec2(d.x,-d.y),recede)+z_src(p+vec2(-d.x,d.y),recede)); }
float z_reach(vec3 c,vec3 p){ vec3 up=(c-p)/max(1.-p,1e-4); vec3 dn=(p-c)/max(p,1e-4); vec3 m=max(up,dn); return sat(max(max(m.x,m.y),m.z)); }
void z_split(vec3 c,vec3 p,float k,float push,out vec3 ink,out vec3 gap){
  ink=p+(c-p)*min(1./max(max(k,z_reach(c,p)),1e-4),push);
  gap=(c-k*ink)/max(1.-k,1e-4);
}
vec2 z_over(vec2 x,float w){ vec2 lo=x-.5*w; return sat((x+.5*w-(floor(lo)+1.))/max(w,1e-4)); }
float z_fade(vec2 uv,float amt){ return amt<=0.?1.:mix(1.,smoothstep(0.,1.,1.-uv.y),amt/100.); }
`;

/** 9-level 5x7 bitmap glyph ramp from Zeron's wallpaper ASCII shader (63 packed row bitmasks). */
const Z_RAMP_ROWS = [
  0, 0, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 4, 0,
  0, 4, 0, 0, 4, 0, 0,
  0, 0, 0, 14, 0, 0, 0,
  0, 0, 14, 0, 14, 0, 0,
  0, 4, 4, 31, 4, 4, 0,
  0, 21, 14, 31, 14, 21, 0,
  10, 10, 31, 10, 31, 10, 10,
  14, 17, 23, 21, 23, 16, 14,
];

const Z_RAMP_GLSL = `
const uint Z_RAMP[63]=uint[63](${Z_RAMP_ROWS.map((v) => `${v}u`).join(",")});
const uint Z_RAMP_N=9u;
`;

/** 10-level packed 5x7 bitmap glyph set from Zeron's decode & quiet-field shaders. */
const Z_DECODE_GLYPHS = `
uvec2 z_glyph(uint i){
  if(i==1u) return uvec2(402653184u,12u);
  if(i==2u) return uvec2(1015808u,0u);
  if(i==3u) return uvec2(139432064u,0u);
  if(i==4u) return uvec2(340083712u,17u);
  if(i==5u) return uvec2(581052977u,17u);
  if(i==6u) return uvec2(35078671u,30u);
  if(i==7u) return uvec2(588727854u,14u);
  if(i==8u) return uvec2(597347886u,14u);
  if(i==9u) return uvec2(368409930u,10u);
  if(i==10u) return uvec2(561700398u,15u);
  return uvec2(0u);
}
float z_bit(uint i,uvec2 fp){
  if(fp.x>=5u||fp.y>=7u) return 0.;
  uvec2 g=z_glyph(i);
  uint row=fp.y<6u?(g.x>>(fp.y*5u)):g.y;
  return float((row>>(4u-fp.x))&1u);
}
float z_chash(uvec2 c){
  uint h=c.x*1664525u+c.y*1013904223u+0x9e3779b9u;
  h^=h>>16u; h*=2246822519u; h^=h>>13u; h*=3266489917u; h^=h>>16u;
  return float(h&16777215u)/16777216.;
}
`;

export const zeron: Record<string, Effect> = {
  dither: {
    id: "dither",
    params: {
      unit: R("Cell size", 1, 14, 2.5, 0.25),
      contrast: R("Spread", 0, 100, 55),
      curve: R("Curve", 0.5, 2.0, 1.06, 0.02),
      pull: R("Midtone pull", 0, 100, 30),
      strength: R("Strength", 0, 100, 100),
      recede: R("Paper recede", 0, 60, 7),
      paperCol: C("Paper", "#0b0a0e"),
      fade: R("Bottom fade", 0, 100, 0),
    },
    glsl:
      PAPER_HELPERS +
      `
float z_bayer8(ivec2 k){
  uint x=uint(k.x),y=uint(k.y),v=0u;
  for(uint i=0u;i<3u;i++){ v|=(((((x^y)>>i)&1u)<<1u)|((y>>i)&1u))<<(4u-2u*i); }
  return (float(v)+.5)/64.;
}
vec3 z_dcell(ivec2 k,float rec){
  vec3 c=pow(max(z_srgb(z_mean((vec2(k)+.5)*u_unit,vec2(u_unit),rec)),0.),vec3(u_curve));
  float t=z_bayer8(k);
  float share=clamp(mix(dot(c,vec3(.2126,.7152,.0722)),.5,u_pull/100.),.06,.94);
  vec3 room=min((1.-c)/(1.-share),c/share);
  float spread=(u_contrast/100.)*min(min(room.x,room.y),room.z);
  return z_lin(share>t?c+spread*(1.-share):c-spread*share);
}
vec4 fx(vec2 uv){
  vec4 base=T(uv);
  float rec=u_recede/100.;
  vec2 x=P(uv)/u_unit;
  float w=(1./px)/u_unit;
  ivec2 k=ivec2(floor(x-.5*w));
  vec2 o=z_over(x,w);
  vec3 s=z_dcell(k,rec)*(1.-o.x)*(1.-o.y);
  if(o.x>0.) s+=z_dcell(k+ivec2(1,0),rec)*o.x*(1.-o.y);
  if(o.y>0.) s+=z_dcell(k+ivec2(0,1),rec)*(1.-o.x)*o.y;
  if(o.x>0.&&o.y>0.) s+=z_dcell(k+ivec2(1,1),rec)*o.x*o.y;
  vec3 rgb=z_srgb(mix(z_lin(base.rgb),s,u_strength/100.));
  return vec4(rgb,base.a)*z_fade(uv,u_fade);
}`,
  },

  z_ascii: {
    id: "z_ascii",
    params: {
      unit: R("Glyph scale", 0.8, 6, 1.5, 0.1),
      thresh: R("Threshold", 0, 80, 10),
      gamma: R("Gamma", 0.3, 2.0, 0.8, 0.05),
      mix_: R("Glyph blend", 0, 100, 48),
      vivid: R("Vividness", 0, 100, 50),
      lift: R("Highlight lift", 0, 80, 22),
      ground: R("Paper tint", 0, 100, 30),
      light: B("Light paper", false),
      paperCol: C("Paper", "#0b0a0e"),
      fade: R("Bottom fade", 0, 100, 0),
    },
    glsl:
      PAPER_HELPERS +
      Z_RAMP_GLSL +
      `
vec3 z_apix(ivec2 k,float gpx,vec3 paper){
  ivec2 cell=ivec2(floor(vec2(k)/vec2(6.,8.)));
  vec3 c=T(clamp(Q((vec2(cell)+.5)*vec2(6.,8.)*gpx),0.,1.)).rgb;
  float l=dot(c,vec3(.2126,.7152,.0722));
  float t=clamp(u_thresh/100.,0.,.9);
  float lv=pow(sat(((u_light>.5?1.-l:l)-t)/max(1.-t,1e-4)),u_gamma);
  uint idx=min(uint(lv*(float(Z_RAMP_N)-.001)),Z_RAMP_N-1u);
  ivec2 at=k-cell*ivec2(6,8);
  bool lit=false;
  if(idx>0u&&at.x>=0&&at.x<5&&at.y>=0&&at.y<7){
    lit=((Z_RAMP[idx*7u+uint(at.y)]>>uint(4-at.x))&1u)==1u;
  }
  if(lit){
    float peak=max(max(c.r,c.g),max(c.b,.004));
    return mix(mix(c,c/peak,u_vivid/100.),u_light>.5?vec3(0):vec3(1),u_lift/100.);
  }
  vec3 here=T(clamp(Q((vec2(k)+.5)*gpx),0.,1.)).rgb;
  return mix(paper,here*.75,u_ground/100.);
}
vec4 fx(vec2 uv){
  vec4 base=T(uv);
  vec3 paper=u_light>.5&&length(u_paperCol-vec3(.043,.039,.055))<.01?vec3(.969,.961,.945):u_paperCol;
  float gpx=u_unit;
  vec2 x=P(uv)/gpx;
  float w=(1./px)/gpx;
  ivec2 k=ivec2(floor(x-.5*w));
  vec2 o=z_over(x,w);
  vec3 s=z_apix(k,gpx,paper)*(1.-o.x)*(1.-o.y);
  if(o.x>0.) s+=z_apix(k+ivec2(1,0),gpx,paper)*o.x*(1.-o.y);
  if(o.y>0.) s+=z_apix(k+ivec2(0,1),gpx,paper)*(1.-o.x)*o.y;
  if(o.x>0.&&o.y>0.) s+=z_apix(k+ivec2(1,1),gpx,paper)*o.x*o.y;
  vec3 rgb=mix(base.rgb,s,u_mix_/100.);
  return vec4(rgb,base.a)*z_fade(uv,u_fade);
}`,
  },

  halftone: {
    id: "halftone",
    params: {
      pitch: R("Dot pitch", 3, 28, 7, 0.5),
      floor_: R("Min ink", 0, 50, 12),
      most: R("Max ink", 30, 100, 62),
      push: R("Ink push", 1.0, 3.5, 2.2, 0.05),
      recede: R("Paper recede", 0, 60, 7),
      strength: R("Strength", 0, 100, 100),
      paperCol: C("Paper", "#0b0a0e"),
      fade: R("Bottom fade", 0, 100, 0),
    },
    glsl:
      PAPER_HELPERS +
      `
float z_hdot(vec2 x,float k){
  float r=.5*sqrt(max(k,0.)/.9657);
  float c=.4*r;
  return length(max(abs(x)-vec2(r-c),0.))-c;
}
vec4 fx(vec2 uv){
  vec4 base=T(uv);
  float rec=u_recede/100.;
  vec3 paper=z_lin(u_paperCol);
  vec2 s=P(uv)/u_pitch;
  vec2 near=floor(s);
  vec2 b=floor(s-.5);
  float fp=1./px;
  vec3 ink=vec3(0),gap=vec3(0);
  float cov=0.;
  for(int j=0;j<2;j++)for(int i=0;i<2;i++){
    vec2 k=b+vec2(i,j);
    vec3 c=z_mean((k+.5)*u_pitch,vec2(u_pitch*.7),rec);
    float share=mix(u_floor_/100.,u_most/100.,z_reach(c,paper));
    float d=z_hdot(s-(k+.5),share);
    cov=max(cov,sat(.5-d*u_pitch/fp));
    if(all(equal(k,near))) z_split(c,paper,share,u_push,ink,gap);
  }
  vec3 e=mix(gap,ink,cov);
  vec3 rgb=z_srgb(mix(z_lin(base.rgb),e,u_strength/100.));
  return vec4(rgb,base.a)*z_fade(uv,u_fade);
}`,
  },

  scanlines: {
    id: "scanlines",
    params: {
      period: R("Spacing", 2, 24, 4, 0.5),
      band: R("Band width", 10, 95, 55),
      soft: R("Edge softness", 0, 100, 25),
      push: R("Ink push", 1.0, 3.5, 2.2, 0.05),
      recede: R("Paper recede", 0, 60, 7),
      strength: R("Strength", 0, 100, 100),
      paperCol: C("Paper", "#0b0a0e"),
      fade: R("Bottom fade", 0, 100, 0),
    },
    glsl:
      PAPER_HELPERS +
      `
vec4 fx(vec2 uv){
  vec4 base=T(uv);
  vec2 q=P(uv);
  float rec=u_recede/100.;
  vec3 paper=z_lin(u_paperCol);
  float y=q.y/u_period;
  float row=floor(y);
  vec3 c=z_mean(vec2(q.x,(row+.5)*u_period),vec2(u_period*.5,u_period),rec);
  vec3 ink,gap;
  z_split(c,paper,u_band/100.,u_push,ink,gap);
  float d=(abs(y-row-.5)-.5*u_band/100.)*u_period;
  float edge=max(1./px,(u_soft/100.)*u_period);
  vec3 e=mix(gap,ink,sat(.5-d/edge));
  vec3 rgb=z_srgb(mix(z_lin(base.rgb),e,u_strength/100.));
  return vec4(rgb,base.a)*z_fade(uv,u_fade);
}`,
  },

  decode: {
    id: "decode",
    params: {
      progress: R("Reveal", 0, 100, 58),
      band: R("Glyph band", 6, 100, 34),
      rag: R("Scatter", 0, 100, 28),
      unit: R("Glyph scale", 1, 8, 2.4, 0.2),
      tint: C("Glyph tint", "#ccc7ff"),
      bgCol: C("Unrevealed", "#09090b"),
      ...CENTER(),
      ...MOTION(50),
    },
    glsl:
      Z_DECODE_GLYPHS +
      `
vec4 fx(vec2 uv){
  vec2 p=P(uv);
  vec2 cellSz=vec2(6.,8.)*u_unit;
  vec2 cell=floor(p/cellSz);
  vec2 mid=(cell+.5)*cellSz;
  vec2 halfS=S*.5;
  vec2 origin=vec2(u_cx,u_cy)/100.*S;
  vec2 q=abs(p-origin)/halfS; vec2 q4=q*q*q*q;
  vec2 qc=abs(mid-origin)/halfS; vec2 qc4=qc*qc*qc*qc;
  float band=max(u_band/100.,.01);
  uvec2 cid=uvec2(ivec2(max(cell,0.)));
  float sweep=u_progress/100.*1.75;
  if(u_motion>0.) sweep=mix(sweep,0.3+1.45*(.5+.5*sin(TAU*ph)),u_motion/100.);
  float into=(sweep-sqrt(sqrt(qc4.x+qc4.y))+(z_chash(cid)-.5)*u_rag/100.)/band;
  float behind=(sweep-sqrt(sqrt(q4.x+q4.y)))/band;
  vec4 at=T(clamp(Q(mid),0.,1.));
  vec4 own=T(uv);
  float shown=smoothstep(.35,1.35,behind);
  float clean=smoothstep(1.2,2.4,behind);
  float ga=(z_chash(cid+uvec2(77u,13u))<pow(sat(into),.7)?smoothstep(0.,.6,into):0.)*(1.-smoothstep(1.2,2.4,into));
  uint idx=uint(pow(sat((lum(at.rgb)*at.a-.22)/.7),1.4)*10.999);
  if(into<1.){
    uint stepN=uint(max(into,0.)*12.+ph*12.*step(1.,u_motion));
    idx=1u+uint(z_chash(cid+uvec2(stepN*7u+1u,stepN))*9.999);
  }
  uvec2 fp=uvec2(floor((p-cell*cellSz)/u_unit));
  float lit=z_bit(idx,fp);
  float peak=max(at.r,max(at.g,at.b));
  vec3 ink=mix(u_tint,at.rgb/max(peak,.001),smoothstep(.15,.5,peak));
  float k=lit*ga*mix(1.,.65,shown);
  vec3 base=mix(u_bgCol,own.rgb*mix(.88,1.,clean),shown);
  return vec4(mix(base,ink,k),1.);
}`,
  },

  quiet: {
    id: "quiet",
    params: {
      unit: R("Glyph scale", 1, 8, 2.2, 0.2),
      density: R("Density", 5, 100, 36),
      clearing: R("Center clearing", 0, 90, 38),
      ink: C("Ink", "#d8d6e0"),
      bgCol: C("Backdrop", "#08080a"),
      seed: R("Variation", 0, 100, 7),
      ...MOTION(55),
    },
    glsl:
      Z_DECODE_GLYPHS +
      `
vec4 fx(vec2 uv){
  vec2 p=P(uv);
  vec2 cell=vec2(6.,8.)*u_unit;
  vec2 colsRows=floor(S/cell);
  vec2 o=(S-colsRows*cell)*.5;
  vec2 lp=p-o;
  if(lp.x<0.||lp.y<0.||lp.x>=colsRows.x*cell.x||lp.y>=colsRows.y*cell.y) return vec4(u_bgCol,1.);
  vec2 c=floor(lp/cell);
  vec2 mid=(c+.5)*cell+o-S*.5;
  float open=u_clearing<=0.?1.:smoothstep(1.,1.8,length(mid/max(S*(u_clearing/100.)*.55,1.)));
  vec2 drift=loopv(u_motion/100.*1.6);
  float d=u_density/100.+(noise(vec2(c.x*.31+drift.x,c.y*.57+u_seed+drift.y))-.5)*.5;
  d=sat(d*open);
  uint idx=uint(d*10.999);
  uvec2 fp=uvec2(floor((lp-c*cell)/u_unit));
  float lit=z_bit(idx,fp);
  float a=lit*(.5+.5*d);
  return vec4(mix(u_bgCol,u_ink,a),1.);
}`,
  },
};
