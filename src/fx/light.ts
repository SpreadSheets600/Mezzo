import { B, C, CENTER, MOTION, P, R, S, TONE, type Effect } from "./def";

export const light: Record<string, Effect> = {
  gradientmap: {
    id: "gradientmap",
    params: { pal: P("Colours", ["#141033", "#5b2a86", "#e0526e", "#ffb37c", "#fff4d6"]), shift: R("Shift", 0, 100, 0), repeat: R("Repeat", 1, 6, 1), ...TONE(0, 10), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec4 s=T(uv); float l=tone(lum(s.rgb))*u_repeat+u_shift/100.+(u_motion>0.?ph*2.:0.); if(u_repeat>1.||u_shift>0.||u_motion>0.) l=abs(1.-mod(l+1.,2.)); return vec4(ramp(l)*s.a,s.a); }`,
  },
  duotone: {
    id: "duotone",
    params: { dark: C("Shadows", "#1c1259"), light: C("Highlights", "#ffd9c7"), mid: R("Balance", 0, 100, 50), ...TONE(0, 20) },
    glsl: `vec4 fx(vec2 uv){ vec4 s=T(uv); float l=pow(tone(lum(s.rgb)),exp2((50.-u_mid)/25.)); return vec4(mix(u_dark,u_light,l)*s.a,s.a); }`,
  },
  solarize: {
    id: "solarize",
    params: { point: R("Turning point", 0, 100, 50), mode: S("Colour", ["Picture", "Mono", "Metallic"]), line: R("Edge lines", 0, 100, 25), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec4 s=T(uv); float k=u_point/100.+drift(vec2(1)); vec3 c=s.rgb; if(u_mode>0) c=vec3(lum(c)); c=mix(c,(1.-c)*(k/max(1.-k,.05)),step(k,c)); c=sat(c/max(k,.08)); if(u_mode==2) c=.5-.5*cos(c*PI*3.); return vec4(sat(c+length(grad(uv,1.5))*u_line/100.)*s.a,s.a); }`,
  },
  aberration: {
    id: "aberration",
    params: { amount: R("Amount", 0, 100, 35), hold: R("Sharp centre", 0, 100, 10), ...CENTER(), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 d=uv-vec2(u_cx,u_cy)/100.; float k=u_amount/100.*.16*smoothstep(u_hold/140.,1.,length(d)*1.5)*(u_motion>0.?1.+u_motion/100.*sin(TAU*ph):1.); vec3 c=vec3(0),w=vec3(0); for(int i=0;i<18;i++){ float f=float(i)/17.; vec3 g=max(1.-abs(f*2.-vec3(0,1,2)),0.); c+=T(uv-d*k*(f-.5)*2.).rgb*g; w+=g; } return vec4(c/w,T(uv).a); }`,
  },
  prism: {
    id: "prism",
    params: { amount: R("Spread", 0, 200, 70), angle: R("Angle", 0, 360, 25), facets: R("Facets", 1, 8, 3), mix_: R("Strength", 0, 100, 70), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec3 c=vec3(0),w=vec3(0); float a0=radians(u_angle)+(u_motion>0.?sin(TAU*ph)*u_motion/120.:0.); for(int k=0;k<8;k++){ if(float(k)>=u_facets)break; float a=a0+float(k)*TAU/u_facets; vec2 d=vec2(cos(a),sin(a)); for(int i=0;i<12;i++){ float f=float(i)/11.; vec3 g=max(1.-abs(f*2.-vec3(0,1,2)),0.)+.02; vec3 s=M(uv+Q(d*u_amount*(.35+f*.65)),2.).rgb; c+=s*s*g; w+=g; } } c=sqrt(c/w); vec4 b=T(uv); return vec4(sat(mix(b.rgb,1.-(1.-b.rgb*.75)*(1.-c*.85),u_mix_/100.)),b.a); }`,
  },
  anaglyph: {
    id: "anaglyph",
    params: { amount: R("Depth", 0, 80, 22), depth: S("Nearer is", ["Brighter", "Darker", "Lower"]), mode: S("Glasses", ["Red and cyan", "Green and magenta", "Amber and blue"]), grey: R("Remove colour", 0, 100, 40), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float l=lum(blur(uv,10.).rgb); float z=u_depth==0?l:u_depth==1?1.-l:uv.y; vec2 d=Q(vec2((z-.35)*u_amount*(u_motion>0.?1.+u_motion/100.*sin(TAU*ph):1.),0)); vec3 a=T(uv-d).rgb,b=T(uv+d).rgb; a=mix(a,vec3(lum(a)),u_grey/100.); b=mix(b,vec3(lum(b)),u_grey/100.); vec3 o_=u_mode==0?vec3(a.r,b.gb):u_mode==1?vec3(b.r,a.g,b.b):vec3(a.rg,lum(b)); return vec4(o_,T(uv).a); }`,
  },
  edgeglow: {
    id: "edgeglow",
    params: { width: R("Line width", 0.5, 10, 2, 0.1), gain: R("Strength", 10, 300, 130), glow: R("Glow", 0, 100, 55), tint: S("Colour", ["Picture", "One colour", "Spectrum"], 0), col: C("Line colour", "#ffb48a", (p) => p.tint === 1), back: R("Keep picture", 0, 100, 8), ...MOTION() },
    glsl: `float eg(vec2 u,float r){ return smoothstep(.06,.7,length(grad(u,r))*u_gain/100.); } vec4 fx(vec2 uv){ vec3 b=M(uv,3.).rgb; float e=eg(uv,u_width),g=(eg(uv,u_width*4.)+eg(uv,u_width*9.))*.5; vec2 d=grad(uv,u_width*2.); vec3 c=u_tint==0?sat3(b/max(max(b.r,max(b.g,b.b)),.15),1.3):u_tint==1?u_col:spectrum(atan(d.y,d.x)/TAU+ph*step(1.,u_motion)); float m=1.+drift(floor(P(uv)/30.))*1.5; return vec4(sat(T(uv).rgb*u_back/100.+c*(e+g*u_glow/100.*.7)*m),1); }`,
  },
  kaleidoscope: {
    id: "kaleidoscope",
    params: { count: R("Segments", 2, 24, 6), turn: R("Rotation", 0, 360, 0), zoom: R("Zoom", 30, 300, 100), pick: R("Slice of picture", 0, 360, 40), ...CENTER(), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 d=(uv-.5)*S/min(S.x,S.y); float r=length(d)*100./u_zoom,s=PI/u_count,a=atan(d.y,d.x)+radians(u_turn); a=abs(mod(a,2.*s)-s)+radians(u_pick)+(u_motion>0.?TAU*ph:0.); vec2 u=vec2(u_cx,u_cy)/100.+vec2(cos(a),sin(a))*r*min(S.x,S.y)/S; return M(abs(1.-abs(mod(u,2.)-1.)),1.); }`,
  },
  disco: {
    id: "disco",
    params: { size: R("Mirror size", 8, 80, 26), spark: R("Sparkle", 0, 100, 60), ball: B("On a ball"), scatter: R("Scatter", 0, 200, 70), ...CENTER(), ...MOTION(40) },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv); float sh=1.; if(u_ball>.5){ vec2 d=(p-vec2(u_cx,u_cy)/100.*S)/(min(S.x,S.y)*.46); float r2=dot(d,d); if(r2>1.) return vec4(blur(uv,30.).rgb*.22,1); float z=sqrt(1.-r2); float la=asin(d.y),lo=atan(d.x,z); p=vec2(lo*cos(floor(la*330./u_size+.5)*u_size/330.),la)*330.+S*.5; sh=.25+.85*z; }
      vec2 id=floor(p/u_size),f=p/u_size-id-.5; vec2 r=h2(id)-.5; vec4 s=M(Q((id+.5)*u_size+r*u_scatter),u_size*.5); float tw=.5+.5*sin(TAU*(ph*ceil(u_motion/34.)*step(1.,u_motion)+h1(id+9.)+dot(id,vec2(.06,.09)))); float b=smoothstep(.5,.4,max(abs(f.x),abs(f.y))); float sp=pow(tw,9.)*u_spark/55.; vec3 c=s.rgb*(.5+.8*tw+dot(f,r)*.7)*sh; c+=sp*(.35+s.rgb)*(1.-length(f))*sh; return vec4(sat(mix(vec3(.02),c,b)),1); }`,
  },
  dreamdust: {
    id: "dreamdust",
    params: { glow: R("Soft glow", 0, 100, 55), dust: R("Dust", 0, 100, 55), size: R("Dust size", 1, 14, 5, 0.5), warm: R("Warmth", -100, 100, 25), ...MOTION(30) },
    glsl: `float mote(vec2 p,float g,float s){ vec2 id=floor(p/g); float k=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 q=id+vec2(x,y),r=h2(q+s); vec2 c=(q+r)*g+vec2(cos(TAU*(ph+r.y)),sin(TAU*(ph+r.x)))*g*.3*u_motion/100.; float z=u_size*(.25+pow(h1(q+s+4.),3.)*1.6),d=length(p-c); k+=step(h1(q+s+8.),u_dust/100.)*(smoothstep(z,z*.45,d)*.5+exp(-d*d/(z*z*3.))*.35)*(.35+.65*h1(q+s+2.)); } return k; }
      vec4 fx(vec2 uv){ vec4 s=T(uv); vec3 g=blur(uv,38.).rgb; vec3 c=mix(s.rgb,1.-(1.-s.rgb*.86)*(1.-g*.8),u_glow/100.); vec3 w=mix(vec3(1),u_warm>0.?vec3(1.12,1.,.82):vec3(.84,.98,1.14),abs(u_warm)/100.); float m=mote(P(uv),46.,1.)+mote(P(uv)+17.,95.,40.)*.7; return vec4(sat(c*w+m*w*(.25+g*.9)),1)*s.a; }`,
  },
  lightwind: {
    id: "lightwind",
    params: { len: R("Length", 10, 700, 260), angle: R("Angle", 0, 360, 0), from: R("From brightness", 0, 100, 48), gain: R("Strength", 0, 200, 90), strands: R("Strands", 0, 100, 60), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float a=radians(u_angle); vec2 d=vec2(cos(a),sin(a)),p=P(uv); float n=noise(vec2(dot(p,vec2(-d.y,d.x))*.35,3.+ph*0.)); if(u_motion>0.) n=mix(n,.5+.5*sin(TAU*(ph+n*3.)),u_motion/130.); float L=u_len*mix(1.,n*1.6,u_strands/100.); vec3 c=vec3(0); float w=0.; float j=h1(floor(uv*res)); for(int i=0;i<44;i++){ float f=(float(i)+j)/44.; vec2 u=uv-Q(d*f*L); if(u.x<0.||u.y<0.||u.x>1.||u.y>1.) break; vec3 s=M(u,L/60.).rgb; c+=s*smoothstep(u_from/100.-.08,u_from/100.+.22,lum(s))*(1.-f)*(1.-f); w+=1.; } vec4 b=T(uv); return vec4(1.-(1.-b.rgb)*exp(-c/44.*u_gain/14.),1)*b.a; }`,
  },
  warpbloom: {
    id: "warpbloom",
    params: { amount: R("Warp", 0, 100, 50), glow: R("Bloom", 0, 100, 65), rings: R("Petals", 1, 12, 5), hue: R("Hue", 0, 100, 0), ...CENTER(), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 d=uv-vec2(u_cx,u_cy)/100.,e=d*S/max(S.x,S.y); float r=length(e),a=atan(e.y,e.x); float w=sin(a*u_rings+r*14.-TAU*ph*ceil(u_motion/34.)*step(1.,u_motion)); vec3 c=vec3(0),W=vec3(0); for(int i=0;i<26;i++){ float f=float(i)/25.; vec3 g=max(1.-abs(f*2.-vec3(0,1,2)),0.)+.05; float k=1.-u_amount/100.*f*(.42+.22*w)*smoothstep(0.,.35,r); vec3 s=M(vec2(u_cx,u_cy)/100.+d*k,2.+f*8.).rgb; c+=s*s*g*1.15; W+=g; } c=sqrt(c/W); vec3 h=spectrum(r*1.2+w*.08+u_hue/100.); vec3 b=T(uv).rgb; c=mix(c,c*(.55+h*.95),.55); return vec4(sat(1.-(1.-b*(1.-u_amount/150.))*(1.-c*u_glow/75.)),1); }`,
  },
  petrol: {
    id: "petrol",
    params: { amount: R("Strength", 0, 100, 65), scale: R("Swirl size", 30, 600, 230), bands: R("Colour bands", 1, 10, 3, 0.1), form: R("Follow picture", 0, 100, 55), ...MOTION(30) },
    glsl: `vec4 fx(vec2 uv){ vec4 s=T(uv); vec2 p=P(uv)/u_scale,m=loopv(u_motion/250.); float w=fbm(p+m+2.*vec2(fbm(p*1.3+m),fbm(p*1.3+5.2-m))); float l=lum(blur(uv,5.).rgb),t=w*u_bands*.8+l*u_form/100.*2.; vec3 f=.5+.5*cos(TAU*t*vec3(1.,1.16,1.38)+vec3(0,.7,1.6)); f=sat3(f,1.15); vec3 c=mix(s.rgb,lum(s.rgb)*.45+f*(.22+.75*l),u_amount/100.); return vec4(sat(c),1)*s.a; }`,
  },
  heattint: {
    id: "heattint",
    params: { amount: R("Heat", 0, 200, 100), con: R("Contrast", 0, 100, 40), brush: R("Brushed metal", 0, 100, 40), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec3 s=blur(uv,2.).rgb; float l=sat((lum(s)-.5)*(1.+u_con/50.)+.5),t=l*u_amount/100.+drift(P(uv)*.04)*.5; vec3 c=vec3(.62,.63,.64); c=mix(c,vec3(.86,.72,.4),smoothstep(.05,.25,t)); c=mix(c,vec3(.72,.36,.2),smoothstep(.25,.4,t)); c=mix(c,vec3(.45,.18,.42),smoothstep(.4,.54,t)); c=mix(c,vec3(.14,.25,.6),smoothstep(.54,.7,t)); c=mix(c,vec3(.33,.62,.78),smoothstep(.7,.88,t)); c=mix(c,vec3(.72,.8,.8),smoothstep(.9,1.15,t)); float b=noise(P(uv)*vec2(.05,1.1))-.5; vec2 g=grad(uv,3.); c*=1.+b*u_brush/140.-(g.x+g.y)*.5; return vec4(sat(c*(.5+.75*l)),1)*T(uv).a; }`,
  },
  godrays: {
    id: "godrays",
    params: { len: R("Length", 10, 100, 70), gain: R("Strength", 0, 200, 100), from: R("From brightness", 0, 100, 50), tint: C("Tint", "#ffe3b8"), ...CENTER(50, 25), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 c=vec2(u_cx,u_cy)/100.,d=(uv-c)*u_len/100.; vec3 a=vec3(0); float j=h1(floor(uv*res)); for(int i=0;i<60;i++){ float f=(float(i)+j)/60.; vec3 s=M(uv-d*f,3.+f*5.).rgb; a+=s*smoothstep(u_from/100.-.1,u_from/100.+.25,lum(s))*pow(.965,float(i)); } float t=atan(d.y,d.x); float sh=u_motion>0.?1.+u_motion/130.*sin(TAU*ph+noise(vec2(t*9.,1))*9.):1.; vec4 b=T(uv); return vec4(1.-(1.-b.rgb)*exp(-a/60.*u_tint*u_gain/38.*sh),1)*b.a; }`,
  },
  lightleak: {
    id: "lightleak",
    params: { amount: R("Strength", 0, 100, 65), a: C("First colour", "#ff5a1f"), b: C("Second colour", "#ffc861"), size: R("Spread", 10, 100, 45), side: S("From", ["Right", "Left", "Top", "Bottom", "Corners"]), seed: R("Variation", 0, 100, 20), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float e=u_side==0?1.-uv.x:u_side==1?uv.x:u_side==2?uv.y:u_side==3?1.-uv.y:min(length(uv-vec2(1,0)),length(uv-vec2(0,1))); vec2 p=uv*2.2+u_seed*3.1+loopv(u_motion/160.); float n=fbm(p),k=smoothstep(u_size/100.*(.5+n),0.,e),k2=smoothstep(u_size/180.*(.3+n*1.2),0.,e); vec4 s=T(uv); vec3 c=(u_a*k*k+u_b*k2*.9)*u_amount/80.; return vec4(1.-(1.-s.rgb)*(1.-sat(c)),1)*max(s.a,0.); }`,
  },
  foil: {
    id: "foil",
    params: { amount: R("Strength", 0, 100, 70), pattern: S("Foil", ["Smooth", "Crinkled", "Grid", "Starburst"], 1), scale: R("Scale", 20, 400, 110), tilt: R("Tilt", 0, 100, 30), ...MOTION(50) },
    glsl: `vec4 fx(vec2 uv){ vec4 s=T(uv); vec2 p=P(uv); float t=u_tilt/100.+(u_motion>0.?ph:0.),k,g=1.; if(u_pattern==1){ vec4 v_=voro(p/u_scale*2.,1.); vec2 r=h2(v_.zw)-.5; k=dot(p/u_scale,r*2.)+v_.x*.5; g=.75+.5*fract(h1(v_.zw)+t); } else if(u_pattern==2){ vec2 id=floor(p/u_scale*8.); k=h1(id)*.35+dot(id,vec2(.05,.08)); g=.8+.4*h1(id+4.); } else if(u_pattern==3){ vec2 d=p-S*.5; k=atan(d.y,d.x)*3./TAU*2.+length(d)/u_scale*.2; } else k=dot(p,vec2(.8,.6))/u_scale*.6+fbm(p/u_scale)*.8; float l=lum(s.rgb); vec3 h=spectrum(k+t)*g; float sh=pow(.5+.5*sin(TAU*(k*.7+t)),6.); vec3 c=1.-(1.-s.rgb)*(1.-h*(.2+.5*l)); c+=sh*.28*(.3+l); return vec4(sat(mix(s.rgb,c,u_amount/100.)),1)*s.a; }`,
  },
};
