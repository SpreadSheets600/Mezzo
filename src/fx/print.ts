import { B, C, INK, MOTION, R, S, TONE, type Effect } from "./def";

const PAPER = `vec3 paper(vec2 p,vec3 c,float k){ return c*(1.-k*(.10*fbm(p*.12)+.10*noise(p*1.1)-.06)); }\n`;
/** Kuwahara filter: picks the calmest of four neighbourhoods, which reads as a brush dab. */
export const KUWAHARA = `vec3 kuwa(vec2 uv,float r){ vec3 best=vec3(0); float bv=9.; vec2 e=Q(vec2(r/4.)); float lod=log2(max(r/4.*px,1.)); for(int k=0;k<8;k++){ float a=float(k)*TAU/8.; vec2 d=vec2(cos(a),sin(a)),t=vec2(-d.y,d.x); vec3 m=vec3(0),q=vec3(0); float w=0.;
  for(int i=0;i<4;i++)for(int j=-1;j<2;j++){ if(i==0&&j!=0)continue; vec3 c=textureLod(tex,uv+(d*float(i)+t*float(j)*float(i)*.42)*e,lod).rgb; m+=c;q+=c*c;w+=1.; } m/=w;q=abs(q/w-m*m); float v_=q.r+q.g+q.b; if(v_<bv){bv=v_;best=m;} } return best; }\n`;

export const print: Record<string, Effect> = {
  halftone: {
    id: "halftone",
    params: { size: R("Dot pitch", 3, 40, 9, 0.5), angle: R("Angle", 0, 90, 45), shape: S("Dot", ["Round", "Square", "Line", "Diamond", "Ring"]), soft: R("Softness", 0, 100, 0), ...TONE(0, 20), ...INK({ ink: 1, inkCol: "#17161a", bgCol: "#f3efe6" }), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ mat2 m=rot(radians(u_angle)); vec2 p=m*P(uv)/u_size,best=vec2(9,0); vec3 col=T(uv).rgb; float A=T(uv).a;
      for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 id=floor(p)+vec2(x,y),f=p-id-.5; vec4 s=M(Q((id+.5)*u_size*m),u_size*.8); float l=1.-sat(tone(lum(s.rgb))+drift(id)),r=sqrt(l)*.72; float d=u_shape==0?length(f)-r:u_shape==1?max(abs(f.x),abs(f.y))-r*.75:u_shape==2?abs(f.y)-l*.52:u_shape==3?(abs(f.x)+abs(f.y))*.7071-r*.75:abs(length(f)-r*.7)-r*.22; if(l<.015)d=9.; if(d<best.x){best=vec2(d,l);col=s.rgb;} }
      float e=max(u_soft/100.*.35,.5/(u_size*px)); return paint(uv,col,smoothstep(e,-e,best.x)*A); }`,
  },
  cmyk: {
    id: "cmyk",
    params: { size: R("Dot pitch", 3, 40, 10, 0.5), turn: R("Rotate screens", 0, 90, 0), shift: R("Misregister", 0, 12, 0, 0.5), black: R("Black ink", 0, 100, 80), strength: R("Ink strength", 50, 150, 100), paper: C("Paper", "#faf7ef"), ...MOTION() },
    glsl: PAPER + `float scr(vec2 pos,float a,int ch){ mat2 m=rot(radians(a+u_turn)); vec2 p=m*pos/u_size; float o=0.; for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec2 id=floor(p-.5)+vec2(x,y); vec3 c=M(Q((id+.5)*u_size*m),u_size*.8).rgb; float k=(1.-max(c.r,max(c.g,c.b)))*u_black/100.; float v_=ch==3?k:((1.-(ch==0?c.r:ch==1?c.g:c.b))-k)/max(1.-k,.01); v_=sat(v_*u_strength/100.+drift(id)*v_); o=max(o,cover((length(p-id-.5)-sqrt(v_)*.68)*u_size)*step(.01,v_)); } return o; }
      vec4 fx(vec2 uv){ vec2 p=P(uv); vec3 o=paper(p,u_paper,.6); o*=mix(vec3(1),vec3(.0,.66,.92),scr(p+u_shift*vec2(1,.3),15.,0)); o*=mix(vec3(1),vec3(.92,.05,.50),scr(p-u_shift*vec2(.6,.8),75.,1)); o*=mix(vec3(1),vec3(1.,.92,.05),scr(p+u_shift*vec2(-.2,.9),0.,2)); o*=mix(vec3(1),vec3(.09,.08,.09),scr(p,45.,3)); return vec4(o,1)*T(uv).a; }`,
  },
  riso: {
    id: "riso",
    params: { ink1: C("First ink", "#0078bf"), ink2: C("Second ink", "#ff48b0"), ink3: C("Third ink", "#ffe800"), inks: S("Inks", ["Two", "Three"], 1), size: R("Screen pitch", 2, 24, 5, 0.5), shift: R("Misregister", 0, 20, 4, 0.5), grain: R("Ink grain", 0, 100, 50), paper: C("Paper", "#f5f0e4"), ...MOTION() },
    glsl: PAPER + `float ink(vec2 p,float a,float amt){ vec2 q=rot(radians(a))*p*TAU/u_size; float t=.5+.25*(cos(q.x)+cos(q.y)); float e=.09+1./(u_size*px); return smoothstep(t-e,t+e,amt)*(1.-u_grain/100.*.55*smoothstep(.45,.8,noise(p*.9)*.6+noise(p*.23)*.4)); }
      vec4 fx(vec2 uv){ vec2 p=P(uv),d=u_shift*vec2(1,.4)*(1.+drift(vec2(1))); vec3 a=M(uv+Q(d),2.).rgb,b=M(uv-Q(d.yx),2.).rgb,c=M(uv+Q(d*vec2(-.5,1.)),2.).rgb; vec3 o=paper(p,u_paper,.8);
      if(u_inks==1) o*=mix(vec3(1),u_ink3,ink(p,0.,sat((1.-c.b)*1.05))); o*=mix(vec3(1),u_ink2,ink(p,75.,sat((1.-b.g)*.95))); o*=mix(vec3(1),u_ink1,ink(p,15.,sat((1.-a.r)*1.02))); return vec4(o,1)*T(uv).a; }`,
  },
  comic: {
    id: "comic",
    params: { levels: R("Colour steps", 2, 8, 4), dots: R("Dot size", 3, 24, 8, 0.5), dot: R("Dot strength", 0, 100, 45), line: R("Outline", 0, 100, 60), width: R("Line width", 0.5, 6, 1.8, 0.1), vivid: R("Saturation", 50, 250, 160) },
    glsl: KUWAHARA + `vec4 fx(vec2 uv){ vec3 c=kuwa(uv,7.); float l=lum(c); c=sat3(c,u_vivid/100.); float n=u_levels; vec3 q=(floor(c*n)+.5)/n; q=mix(q,vec3(1),.06);
      vec2 g=rot(PI/4.)*P(uv)/u_dots,f=fract(g)-.5; float r=sqrt(sat(1.05-l*1.25))*.5; q*=1.-cover((length(f)-r)*u_dots)*u_dot/100.*step(.12,l)*.75;
      float e=length(grad(uv,u_width)); q*=1.-u_line/100.*smoothstep(.18,.42,e); q*=smoothstep(.04,.13,l)*.94+.06; return vec4(sat(q),1)*T(uv).a; }`,
  },
  sketch: {
    id: "sketch",
    params: { radius: R("Line width", 1, 20, 6, 0.5), dark: R("Darkness", 0, 100, 60), hatch: R("Pencil strokes", 0, 100, 45), color: R("Colour", 0, 100, 0), pencil: C("Pencil", "#26262b"), paper: C("Paper", "#f6f3ec"), ...MOTION() },
    glsl: PAPER + `vec4 fx(vec2 uv){ vec2 p=P(uv); vec2 j=vec2(noise(p*.05+floor(ph*8.)*step(1.,u_motion)*7.),noise(p*.05+40.))-.5; vec2 u=uv+Q(j*(1.5+u_motion*.05)); float l=lum(T(u).rgb),b=1.-lum(blur(u,u_radius).rgb),d=min(l/max(1.-b,.02),1.); d=pow(d,1.+u_dark/20.);
      float tone_=1.-lum(M(u,4.).rgb); float s=noise(vec2(dot(p,vec2(.7,.7))*.05,dot(p,vec2(.7,-.7))*.55)),s2=noise(vec2(dot(p,vec2(.9,-.3))*.05,dot(p,vec2(.3,.9))*.6)); float h=smoothstep(.95,.35,s+(1.-tone_)*.75)*tone_+smoothstep(.95,.4,s2+(1.-tone_)*1.05)*tone_*.8;
      float k=sat((1.-d)+h*u_hatch/100.*.95); k*=.82+.3*noise(p*1.4); vec3 ink=mix(u_pencil,T(u).rgb*.75,u_color/100.); return vec4(mix(paper(p,u_paper,.8),ink,sat(k)),1)*T(uv).a; }`,
  },
  crosshatch: {
    id: "crosshatch",
    params: { size: R("Line spacing", 3, 24, 7, 0.5), width: R("Line width", 10, 100, 45), wobble: R("Hand wobble", 0, 100, 40), edge: R("Outline", 0, 100, 40), ...TONE(5, 15), ...INK({ ink: 1, inkCol: "#1b1a20", bgCol: "#f4efe3" }), ...MOTION() },
    glsl: `float ln(vec2 p,float a,float w){ vec2 q=rot(radians(a))*p; q.y+=(noise(q*.03+a)-.5)*u_wobble*.12; float f=abs(fract(q.y/u_size)-.5)*u_size; return cover(f-w*(.7+.5*noise(q*vec2(.06,.4)))); }
      vec4 fx(vec2 uv){ vec2 p=P(uv); float l=sat(tone(lum(M(uv,4.).rgb))+drift(p*.05)),w=u_size*u_width/100.*.28,k=0.; for(int i=0;i<5;i++){ float t=.86-float(i)*.17,a=float(i)*37.+38.; k=max(k,ln(p,a,w*(.5+1.1*smoothstep(t+.02,t-.22,l)))*smoothstep(t+.02,t-.03,l)); }
      k=max(k,smoothstep(.25,.6,length(grad(uv,1.6)))*u_edge/100.); return paint(uv,T(uv).rgb,k*T(uv).a); }`,
  },
  engraving: {
    id: "engraving",
    params: { size: R("Line spacing", 3, 24, 7, 0.5), angle: R("Angle", -90, 90, 25), bend: R("Follow form", 0, 100, 45), cross: B("Second direction", true), ...TONE(5, 20), ...INK({ ink: 1, inkCol: "#1d2a24", bgCol: "#eee9da" }), ...MOTION() },
    glsl: `float en(vec2 uv,float a,float l,float sh){ vec2 p=rot(radians(a))*P(uv); p.y+=(lum(blur(uv,16.).rgb)-.5)*u_bend*.7+sin(p.x*.02+TAU*ph)*u_motion*.06; float f=abs(fract(p.y/u_size)-.5); return cover((f-sat(1.-l-sh)*.5)*u_size)*step(.02,1.-l-sh); }
      vec4 fx(vec2 uv){ vec4 s=T(uv); float l=tone(lum(M(uv,2.).rgb)),k=en(uv,u_angle,l,0.); if(u_cross>.5) k=max(k,en(uv,u_angle+62.,l,.52)); return paint(uv,s.rgb,k*s.a); }`,
  },
  stipple: {
    id: "stipple",
    params: { size: R("Dot size", 1, 12, 2.4, 0.1), density: R("Density", 10, 100, 70), vary: R("Vary size", 0, 100, 35), ...TONE(5, 20), ...INK({ ink: 1, inkCol: "#17171b", bgCol: "#f5f1e8" }), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float z=u_size*1.25; vec2 p=P(uv)/z,n=floor(p); float k=0.; vec3 col=T(uv).rgb; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=n+vec2(x,y),r=h2(g),c=g+.5+(r-.5)*.85; float l=1.-sat(tone(lum(M(Q(c*z),z*2.).rgb))+drift(g*.2)); float on=step(fract(b16(g)+h1(g+9.)*.22),pow(l,1.35)*u_density/70.*.95); float d=(length(p-c)-.4*(1.+(r.x-.5)*u_vary/60.))*z; float q=cover(d)*on; if(q>k){k=q;} } return paint(uv,col,k*T(uv).a); }`,
  },
  mezzotint: {
    id: "mezzotint",
    params: { size: R("Grain size", 1, 12, 2.6, 0.1), look: S("Grain", ["Dots", "Strokes", "Worms"], 1), ...TONE(0, 15), ...INK({ ink: 1, inkCol: "#efe9dc", bgCol: "#131216" }), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size; float s=floor(ph*12.)*step(1.,u_motion)*13.; float l=tone(lum(M(uv,2.).rgb)),t=u_look==0?noise(p+s):u_look==1?noise(rot(.6)*p*vec2(.22,1.5)+s):1.-abs(noise(p*.6+s)*2.-1.); t=u_look==2?t:smoothstep(.12,.88,t); float e=.5/(u_size*px)+.03; return paint(uv,T(uv).rgb,smoothstep(t-e,t+e,l)*T(uv).a); }`,
  },
  pointillize: {
    id: "pointillize",
    params: { size: R("Dab size", 3, 50, 11, 0.5), jitter: R("Colour variation", 0, 100, 45), vivid: R("Saturation", 50, 220, 140), paper: C("Canvas", "#efe8da"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec3 o=u_paper; for(int k=0;k<4;k++){ float z=u_size*(1.25-float(k)*.17); vec2 p=rot(float(k)*.9)*P(uv)/z+float(k)*17.3,n=floor(p); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=n+vec2(x,y),r=h2(g+float(k)*91.),c=g+.5+(r-.5)*.8+.12*u_motion/100.*vec2(cos(TAU*(ph+r.x)),sin(TAU*(ph+r.y))); vec2 src=(c-float(k)*17.3)*z*rot(float(k)*.9); vec3 s=sat3(M(Q(src),z*.8).rgb,u_vivid/100.); s*=1.+(r.y-.5)*u_jitter/70.; s+=(vec3(r.x,r.y,fract(r.x+r.y))-.5)*u_jitter/260.; o=mix(o,sat(s),cover((length(p-c)-.34-.12*r.x)*z)); } } return vec4(o,1)*T(uv).a; }`,
  },
  warhol: {
    id: "warhol",
    params: { grid: R("Panels per side", 1, 5, 2), steps: R("Contrast", 0, 100, 60), hue: R("Shift colours", 0, 100, 0), dots: R("Screen dots", 0, 100, 25), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 g=uv*u_grid,id=floor(g),f=fract(g); float l=lum(M(f,u_grid*1.5).rgb); l=(l-.5)*(1.+u_steps/50.)+.5; float n=id.x+id.y*u_grid,h=fract(n*.381+u_hue/100.+(u_motion>0.?ph:0.));
      vec3 a=hsv(vec3(fract(h+.55),.85,.26)),b=hsv(vec3(h,.82,.95)),c=hsv(vec3(fract(h+.16),.72,1.)),d=hsv(vec3(fract(h+.45),.18,1.)); vec2 q=rot(PI/4.)*P(uv)/7.; l+=(.25*(cos(q.x*TAU)+cos(q.y*TAU)))*u_dots/100.*.35; float e=.03; vec3 o=mix(a,b,smoothstep(.26-e,.26+e,l)); o=mix(o,c,smoothstep(.52-e,.52+e,l)); o=mix(o,d,smoothstep(.78-e,.78+e,l)); return vec4(o,1)*T(f).a; }`,
  },
  cyanotype: {
    id: "cyanotype",
    params: { deep: C("Shadow", "#0a2744"), light: C("Paper", "#e9efe9"), con: R("Contrast", 0, 100, 40), brush: R("Brushed border", 0, 100, 55), wash: R("Uneven coating", 0, 100, 45) },
    glsl: PAPER + `vec4 fx(vec2 uv){ vec2 p=P(uv); float l=lum(T(uv).rgb); l=sat((l-.5)*(1.+u_con/60.)+.5); vec3 mid=mix(u_deep,vec3(.13,.42,.66),.75); vec3 c=l<.5?mix(u_deep,mid,l*2.):mix(mid,u_light,l*2.-1.); c*=1.-u_wash/100.*.28*(fbm(p*.012)-.35);
      vec2 b=min(p,S-p); float d=min(b.x,b.y),w=u_brush*.75,st=noise(vec2(p.x*.012,p.y*.3))*step(b.x,b.y)+noise(vec2(p.x*.3,p.y*.012))*step(b.y,b.x); float m=u_brush<1.?1.:smoothstep(-3.,3.,d-w*(.35+.9*st)); return vec4(mix(paper(p,u_light,1.),paper(p,c,.7),m),1)*T(uv).a; }`,
  },
  blueprint: {
    id: "blueprint",
    params: { line: R("Line strength", 0, 100, 70), width: R("Line width", 0.5, 5, 1.4, 0.1), grid: R("Grid size", 0, 100, 40), fill: R("Shading", 0, 100, 35), bgCol2: C("Paper", "#123a7a"), lineCol: C("Line", "#e8f1ff"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv); float e=smoothstep(.10,.34,length(grad(uv,u_width)))*u_line/70.,l=lum(M(uv,3.).rgb); vec3 o=u_bgCol2*(.88+.2*fbm(p*.02)); float h=cover(abs(fract((p.x+p.y)/7.)-.5)*7.-.55)*smoothstep(.62,.2,l); o=mix(o,u_lineCol,h*u_fill/100.*.7);
      if(u_grid>4.){ vec2 g=abs(fract(p/u_grid+.5)-.5)*u_grid,G=abs(fract(p/u_grid/5.+.5)-.5)*u_grid*5.; o=mix(o,u_lineCol,.13*cover(min(g.x,g.y)-.35)+.16*cover(min(G.x,G.y)-.6)); } float pulse=u_motion>0.?.6+.4*sin(TAU*(ph-(p.x+p.y)/600.))*u_motion/100.:1.; return vec4(mix(o,u_lineCol,sat(e*pulse)),1)*T(uv).a; }`,
  },
  woodblock: {
    id: "woodblock",
    params: { levels: R("Blocks", 2, 8, 5), line: R("Key line", 0, 100, 65), grain: R("Wood grain", 0, 100, 45), fade: R("Printed fade", 0, 100, 40), ink: C("Key ink", "#1a2338"), paper: C("Paper", "#f0e4cb") },
    glsl: KUWAHARA + PAPER + `vec4 fx(vec2 uv){ vec2 p=P(uv); vec3 c=kuwa(uv,10.); float l=lum(c); float n=u_levels,q=(floor(l*n)+.5)/n; c=sat3(c/max(l,.04)*q,.72); c=mix(c,c*u_paper*1.15,.75); c=mix(c,u_paper,smoothstep(.62,.95,q)*.7); c=mix(c,u_ink*1.5,smoothstep(.3,.0,q)*.65);
      float g=noise(vec2(p.x*.008+fbm(p*.01)*1.5,p.y*.35)); c=mix(c,mix(c,u_paper,.45),smoothstep(.55,.8,g)*u_grain/100.); c*=1.-u_fade/100.*.55*smoothstep(.35,0.,uv.y); float e=smoothstep(.16,.36,length(grad(uv,2.))); c=mix(c,u_ink,e*u_line/100.); return vec4(paper(p,sat(c),.7),1)*T(uv).a; }`,
  },
  posterize: {
    id: "posterize",
    params: { levels: R("Steps", 2, 16, 4), smooth_: R("Smooth shapes", 0, 30, 6), mode: S("Colour", ["Per channel", "By brightness"], 1), vivid: R("Saturation", 0, 250, 130), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec4 s=blur(uv,u_smooth_); float n=u_levels; vec3 c=sat3(s.rgb,u_vivid/100.); if(u_mode==0) c=floor(min(c+drift(vec2(1))*.2,.999)*n)/(n-1.); else { float l=lum(c),q=floor(min(l+drift(P(uv)*.02)*.2,.999)*n)/(n-1.); c=c/max(l,.03)*mix(q,l,.08); } return vec4(sat(c),1)*T(uv).a; }`,
  },
  crumple: {
    id: "crumple",
    params: { size: R("Fold size", 30, 400, 150), depth: R("Depth", 0, 100, 60), wear: R("Wear", 0, 100, 40), warp: R("Bend picture", 0, 100, 35), paper: C("Paper", "#ece6d8") },
    glsl: `float hf(vec2 p){ p/=u_size; float a=0.,w=.6; for(int i=0;i<4;i++){ vec4 q=voro(p,1.); a+=w*(q.y-q.x)*.9+w*.25*h1(q.zw+float(i))*dot(fract(p)-.5,vec2(.6,.8)); p=rot(1.1)*p*1.9+3.; w*=.5; } return a; }
      vec4 fx(vec2 uv){ vec2 p=P(uv); float e=u_size*.014,h=hf(p); vec2 g=vec2(hf(p+vec2(e,0))-h,hf(p+vec2(0,e))-h)/.014*.5; vec3 c=T(uv+Q(g*u_warp*.1)).rgb; float sh=dot(g,vec2(.6,.8)); float crease=smoothstep(.09,.0,h); c=mix(c,u_paper,sat(crease*1.2+.1)*u_wear/100.*smoothstep(.3,.6,noise(p*.4)+crease*.4)); c=mix(c,c*u_paper,.8); c*=1.+sh*u_depth/100.*.55; return vec4(sat(c),1)*T(uv).a; }`,
  },
  photocopy: {
    id: "photocopy",
    params: { con: R("Contrast", 0, 100, 65), bri: R("Exposure", -100, 100, 5), noise_: R("Toner noise", 0, 100, 45), bands: R("Streaks", 0, 100, 30), ink: C("Toner", "#161618"), paper: C("Paper", "#f1f0ec"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv); float s=floor(ph*10.)*step(1.,u_motion)*31.; float l=lum(T(uv).rgb)-lum(blur(uv,30.).rgb)*.35+.17; l=(l-.5+u_bri/200.)*(1.+u_con/12.)+.5; l+=(noise(p*1.3+s)-.5)*u_noise_/55.+(noise(p*.2+s)-.5)*u_noise_/160.; l+=(noise(vec2(p.x*.25,s))-.5)*u_bands/110.; float k=1.-smoothstep(.36,.64,l); k=max(k*(.8+.2*noise(p*.8)),step(.9965,h1(floor(p/1.6)+s))*u_noise_/100.); return vec4(mix(u_paper,u_ink,k),1)*T(uv).a; }`,
  },
};
