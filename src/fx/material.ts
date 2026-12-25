import { B, C, MOTION, P, R, S, TONE, type Effect } from "./def";
import { KUWAHARA } from "./print";

/** `lit(n)`: a studio-like environment for metal, brighter towards the top with a dark horizon. */
const ENV = `float env(vec3 n){ vec3 r=reflect(vec3(0,0,-1),n); float y=-r.y; float e=mix(.16,.95,smoothstep(-.05,.6,y))+.5*smoothstep(.1,0.,abs(y+.25))-.25*smoothstep(-.1,-.9,y); e+=.55*pow(max(dot(n,normalize(vec3(-.5,-.6,.62))),0.),30.); return e+.12*sin(r.x*7.); }
vec3 nrm(vec2 uv,float r,float k){ vec2 g=grad(uv,r)*k; return normalize(vec3(-g,1)); }\n`;

export const material: Record<string, Effect> = {
  oil: {
    id: "oil",
    params: { radius: R("Brush size", 2, 24, 9, 0.5), relief: R("Paint relief", 0, 100, 45), vivid: R("Saturation", 50, 220, 125), canvas: R("Canvas weave", 0, 100, 25) },
    glsl: KUWAHARA + `vec4 fx(vec2 uv){ vec3 c=kuwa(uv,u_radius); vec2 g=grad(uv,u_radius*.5),p=P(uv); vec2 t=normalize(vec2(-g.y,g.x)+vec2(.06,.03)); float b=noise(vec2(dot(p,t)*.09,dot(p,vec2(-t.y,t.x))*.9)/sqrt(u_radius)*2.6)-.5; c=sat3(c,u_vivid/100.); c*=1.+b*u_relief/120.-(g.x+g.y)*u_relief/260.; c*=1.+(sin(p.x*1.9)*sin(p.y*1.9))*u_canvas/900.; return vec4(sat(c),1)*T(uv).a; }`,
  },
  watercolor: {
    id: "watercolor",
    params: { radius: R("Wash size", 2, 24, 11, 0.5), bleed: R("Bleed", 0, 100, 45), edge: R("Edge darkening", 0, 100, 55), pale: R("Dilution", 0, 100, 35), grain: R("Paper grain", 0, 100, 50), paper: C("Paper", "#fbf8f0") },
    glsl: KUWAHARA + `vec4 fx(vec2 uv){ vec2 p=P(uv),w=vec2(fbm(p/38.),fbm(p/38.+9.))-.5; vec2 u=uv+Q(w*u_bleed*.6); vec3 c=kuwa(u,u_radius),n=blur(u,u_radius*1.6).rgb; float e=length(grad(u,u_radius*.45)); c=mix(c,sqrt(c),u_pale/130.); float pg=fbm(p/70.+3.); vec3 d=pow(max(1.-c,0.),vec3(1.15)); d*=.72+pg*.7; d*=1.+smoothstep(.12,.6,e)*u_edge/70.+max(lum(n)-lum(c),0.)*u_edge/30.; float g=noise(p*.55)+noise(p*1.3)*.5-.75; d*=1.+g*u_grain/160.; float m=min(min(uv.x*S.x,S.x-uv.x*S.x),min(uv.y*S.y,S.y-uv.y*S.y)); d*=smoothstep(8.,24.,m+(fbm(p/24.)-.5)*34.); return vec4(sat(u_paper*(1.-sat(d)*.95)),1); }`,
  },
  chrome: {
    id: "chrome",
    params: { soft: R("Smoothness", 1, 40, 9, 0.5), depth: R("Depth", 5, 150, 60), pal: P("Metal", ["#0b0c10", "#5d6470", "#c3c9d2", "#ffffff"]), tint: R("Picture colour", 0, 100, 0), ...MOTION() },
    glsl: ENV + `vec4 fx(vec2 uv){ vec3 n=nrm(uv,u_soft,u_depth/14.); vec3 b=blur(uv,u_soft*1.4).rgb; float l=lum(b); float e=env(n)*.72+.24*sin(l*10.+n.x*4.+TAU*ph*step(1.,u_motion))*(.5+.5*u_motion/100.)+l*.12; vec3 c=ramp(e); return vec4(mix(c,c*b*1.8,u_tint/100.),1)*T(uv).a; }`,
  },
  molten: {
    id: "molten",
    params: { pal: P("Heat", ["#080304", "#4a0c05", "#d3360b", "#ff9a1f", "#fff2b8"]), scale: R("Flow size", 30, 500, 170), warp: R("Flow", 0, 100, 50), crust: R("Crust", 0, 100, 50), ...MOTION(35) },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_scale,m=loopv(u_motion/200.); vec2 w=vec2(fbm(p*1.4+m),fbm(p*1.4+7.7-m))-.5; float l=lum(blur(uv+Q(w*u_warp*1.6),4.).rgb); float r=1.-abs(2.*fbm(p*2.2+w*3.+m)-1.); float h=l*.95+(pow(r,3.)-.3)*u_crust/180.; vec2 g=grad(uv+Q(w*u_warp*1.6),4.); h+=(g.x*-.3-g.y*.4)*.4; return vec4(sat(ramp(h)+pow(max(h-.75,0.),2.)*1.4),1)*T(uv).a; }`,
  },
  thinfilm: {
    id: "thinfilm",
    params: { thick: R("Film thickness", 50, 900, 380), vary: R("Variation", 0, 100, 60), form: R("Follow form", 0, 100, 70), mix_: R("Strength", 0, 100, 80), ...MOTION(30) },
    glsl: ENV + `vec4 fx(vec2 uv){ vec2 p=P(uv)/190.; vec3 s=T(uv).rgb,b=blur(uv,7.).rgb; vec3 n=nrm(uv,7.,2.2); float t=u_thick*(.55+lum(b)*u_form/75.)+(fbm(p+loopv(u_motion/220.))-.5)*u_vary*9.+(1.-n.z)*500.; vec3 k=2.*TAU*1.33*t/vec3(650.,540.,450.)*n.z; vec3 f=pow(.5-.5*cos(k),vec3(1.3)); vec3 c=f*(.3+.8*lum(b))+env(n)*.18; return vec4(sat(mix(s,c,u_mix_/100.)),1)*T(uv).a; }`,
  },
  marble: {
    id: "marble",
    params: { pal: P("Stone", ["#26292e", "#8b8d90", "#d9d6d0", "#f7f5f1"]), vein: R("Veins", 0, 100, 60), scale: R("Vein size", 40, 600, 220), relief: R("Carving", 0, 100, 60), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_scale; vec2 q=vec2(fbm(p+loopv(u_motion/300.)),fbm(p+5.2)); float v1=1.-abs(2.*fbm(p*1.1+q*2.4)-1.),v2=1.-abs(2.*fbm(p*2.6+q*3.+4.)-1.); float l=lum(blur(uv,3.).rgb); vec2 g=grad(uv,4.); float t=.42+l*.55-(g.x*.5+g.y*.7)*u_relief/100.; t-=(pow(v1,9.)*.75+pow(v2,14.)*.3)*u_vein/100.; t+=(fbm(p*5.)-.5)*.08; vec3 c=ramp(t); float s=pow(sat(1.-abs(uv.x*.7+uv.y*.6-.55-(g.x+g.y)*.3)*2.),8.); return vec4(sat(c+s*.07),1)*T(uv).a; }`,
  },
  crystallize: {
    id: "crystallize",
    params: { size: R("Crystal size", 5, 120, 24), facet: R("Facets", 0, 100, 45), line: R("Edge line", 0, 100, 0), vivid: R("Saturation", 50, 200, 115), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size; if(u_motion>0.) p+=(vec2(noise(p*.4+loopv(.5)),noise(p*.4+9.+loopv(.5)))-.5)*u_motion/80.; vec4 v_=voro(p,1.); vec2 c=v_.zw+.5+(h2(v_.zw)-.5); vec4 s=M(clamp(Q(c*u_size),0.,1.),u_size*.5); vec2 d=p-c,n=h2(v_.zw+7.)-.5; float a=floor(atan(d.y,d.x)/TAU*6.+h1(v_.zw)); vec3 o_=sat3(s.rgb,u_vivid/100.)*(1.+(h1(v_.zw+a*3.)-.5+dot(d,n)*1.5)*u_facet/130.); o_*=1.-u_line/100.*smoothstep(.09,.0,v_.y-v_.x); return vec4(sat(o_),1)*s.a; }`,
  },
  emboss: {
    id: "emboss",
    params: { depth: R("Depth", 0, 300, 120), radius: R("Radius", 0.5, 16, 2.5, 0.5), angle: R("Light angle", 0, 360, 225), mode: S("Surface", ["Grey", "Picture", "Paper", "Leather"]), col: C("Material", "#e8e2d6", (p) => (p.mode as number) > 1), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float a=radians(u_angle)+(u_motion>0.?TAU*ph:0.); vec2 g=grad(uv,u_radius),L=vec2(cos(a),sin(a)); vec2 p=P(uv); if(u_mode==3){ float e=1.; vec4 v0=voro(p/9.,1.); float hx=voro((p+vec2(e,0))/9.,1.).x-v0.x,hy=voro((p+vec2(0,e))/9.,1.).x-v0.x; g+=vec2(hx,hy)*-1.1; } if(u_mode==2) g+=(vec2(noise(p*.8),noise(p*.8+40.))-.5)*.05; float s=-dot(g,L)*u_depth/100.; vec4 b=T(uv); vec3 c=u_mode==0?vec3(.5+s):u_mode==1?b.rgb*(1.+s*1.4)+max(s,0.)*.25:u_col*(.86+s*.85)+pow(max(s,0.),2.)*.4; return vec4(sat(c),1)*b.a; }`,
  },
  wavesurf: {
    id: "wavesurf",
    params: { size: R("Wave size", 20, 400, 120), bend: R("Refraction", 0, 100, 45), light: R("Light", 0, 100, 55), rough: R("Choppiness", 0, 100, 50), tint: C("Water", "#1f7f92"), depth: R("Water depth", 0, 100, 25), ...MOTION(50) },
    glsl: `float H(vec2 p){ float h=0.,a=1.,f=TAU/u_size; for(int i=0;i<6;i++){ float t=float(i)*2.4+.4; vec2 d=vec2(cos(t),sin(t)); h+=a*sin(dot(p,d)*f+sin(dot(p,d.yx)*f*.4)+TAU*ph*step(1.,u_motion)*(i%2==0?1.:-1.)*ceil(u_motion/50.)); f*=1.62; a*=mix(.35,.72,u_rough/100.); } return h; }
      vec4 fx(vec2 uv){ vec2 p=P(uv); vec2 n=vec2(H(p+vec2(1,0))-H(p-vec2(1,0)),H(p+vec2(0,1))-H(p-vec2(0,1)))*u_size/14.; vec4 s=M(uv+Q(n*u_bend*.35),1.5); vec3 N=normalize(vec3(-n*.7,1)); float c=pow(max(1.-abs(H(p)*.42),0.),6.); vec3 o_=mix(s.rgb,s.rgb*u_tint*1.6+u_tint*.2,u_depth/100.); o_+=pow(max(dot(N,normalize(vec3(-.4,-.6,.7))),0.),28.)*u_light/100.*.55+c*u_light/100.*.12; o_*=1.-n.y*.12; return vec4(sat(o_),s.a); }`,
  },
  knit: {
    id: "knit",
    params: { size: R("Stitch size", 6, 60, 16), wool: R("Fluff", 0, 100, 50), levels: R("Yarn colours", 3, 32, 10), vivid: R("Saturation", 50, 200, 120), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 cs=vec2(u_size,u_size*.82),p=P(uv)/cs; p.x+=(noise(P(uv)*.5)-.5)*u_wool/900.; float best=0.; vec3 col=vec3(.03); vec2 id=floor(p); for(int k=-1;k<2;k++){ vec2 g=vec2(id.x,id.y+float(k)),f=vec2(fract(p.x)-.5,p.y-g.y-.5); float sd=sign(f.x); vec2 q=vec2(abs(f.x)-.25,f.y); q=rot(-.62)*q; float d=length(q*vec2(2.05,.98)); if(d<.66){ float h=1.-d/.66+float(k)*.001; float sh=sqrt(max(1.-d*d/.4356,0.)); if(sh>best){ best=sh; vec4 s=M(Q((g+.5)*cs),u_size); vec3 c=sat3(floor(s.rgb*(u_levels-1.)+.5+drift(g))/(u_levels-1.),u_vivid/100.); float tw=.5+.5*sin((q.x*1.6+q.y*sd*0.+q.y)*22.); col=c*(.3+.75*sh)*(.82+.22*tw)+h*0.; } } } col*=1.+(noise(P(uv)*1.8)-.5)*u_wool/160.; return vec4(sat(col),1)*T(uv).a; }`,
  },
  halftonemetal: {
    id: "halftonemetal",
    params: { size: R("Rivet pitch", 6, 60, 18), depth: R("Depth", 0, 100, 65), metal: C("Metal", "#c9ccd1"), tint: R("Picture colour", 0, 100, 35), stag: B("Stagger", true), ...TONE(5, 15), ...MOTION() },
    glsl: ENV + `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size; if(u_stag>.5) p.x+=.5*mod(floor(p.y),2.); vec2 id=floor(p),f=p-id-.5,q=id+.5; if(u_stag>.5) q.x-=.5*mod(id.y,2.); vec4 s=M(Q(q*u_size),u_size); float l=sat(tone(lum(s.rgb))+drift(id)); float r=.12+.36*l,d=length(f)/r; vec3 b=u_metal*(.3+.06*noise(P(uv)*vec2(.05,1.4))); float sh=smoothstep(1.7,.9,length(f-vec2(.05,.09))/r); b*=1.-sh*u_depth/160.; vec3 N=vec3(f/r*u_depth/100.,sqrt(max(1.-d*d*.9,0.))+.05); vec3 c=mix(u_metal,s.rgb*1.35,u_tint/100.)*(.25+.85*env(normalize(N))); return vec4(sat(mix(b,c,cover((length(f)-r)*u_size))),1)*s.a; }`,
  },
};
