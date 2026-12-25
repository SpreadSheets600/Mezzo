import { B, C, MOTION, P, R, S, type Effect } from "./def";

const LOOPN = `float ln(vec2 p,float r){ return fbm(p+loopv(r*u_motion/100.)); }\n`;

/** Pictures made from nothing, used in place of a photo. */
export const sources: Record<string, Effect> = {
  mesh: {
    id: "mesh",
    params: { pal: P("Colours", ["#12203a", "#2f6f8f", "#f0c9a0", "#e4572e", "#5a1a34"]), scale: R("Scale", 20, 300, 100), warp: R("Warp", 0, 100, 60), seed: R("Variation", 0, 100, 8), ...MOTION(50) },
    glsl: LOOPN + `vec4 fx(vec2 uv){ vec2 p=P(uv)/900.*100./u_scale+u_seed*3.7; vec2 m=loopv(u_motion/160.); vec2 q=p+(vec2(noise(p*1.6+m),noise(p*1.6+8.-m))-.5)*u_warp/45.; vec3 c=vec3(0); float w=0.; for(int i=0;i<u_pal_n*2;i++){ vec2 r=h2(vec2(i,u_seed)),a=vec2(cos(TAU*(ph+r.x)),sin(TAU*(ph+r.y)))*u_motion/500.; vec2 o_=(r*1.3-.15)*S/900.*100./u_scale+u_seed*3.7+a; float d=length(q-o_),g=exp(-d*d*7.); c+=u_pal[i%u_pal_n]*g; w+=g; } return vec4(c/max(w,1e-4),1); }`,
  },
  clouds: {
    id: "clouds",
    params: { pal: P("Colours", ["#0c1220", "#33415e", "#b9a79a", "#fff3df"]), scale: R("Scale", 40, 800, 300), warp: R("Swirl", 0, 100, 55), seed: R("Variation", 0, 100, 3), ...MOTION(40) },
    glsl: LOOPN + `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_scale+u_seed*5.; vec2 q=vec2(ln(p,.5),ln(p+5.2,.5)); float f=ln(p+q*u_warp/22.,.35); f+=(noise(P(uv)*.9)-.5)*.03; return vec4(ramp((f-.22)*1.75),1); }`,
  },
  sphere: {
    id: "sphere",
    params: { pal: P("Colours", ["#08080c", "#31405c", "#d98c5f", "#fff0d8"]), kind: S("Surface", ["Smooth", "Planet", "Ridged"], 1), size: R("Size", 10, 150, 74), angle: R("Light", 0, 360, 215), rim: R("Atmosphere", 0, 100, 35), ...MOTION(50) },
    glsl: `vec4 fx(vec2 uv){ vec2 d=(P(uv)-S*.5)/(min(S.x,S.y)*u_size/200.); float r=length(d),a=radians(u_angle); vec3 L=normalize(vec3(cos(a),sin(a),.75)); vec3 bg=u_pal[0]*(1.+.6*exp(-r*1.2)); float at=exp(-max(r-1.,0.)*9.)*u_rim/100.*sat(dot(normalize(d+1e-4),L.xy)*.7+.4); if(r>1.) return vec4(bg+ramp(.8)*at*.6*step(r,3.),1); vec3 n=vec3(d,sqrt(1.-r*r)); float lo=atan(n.x,n.z)+(u_motion>0.?TAU*ph:0.),la=n.y; vec3 q=vec3(sin(lo)*sqrt(1.-la*la),la,cos(lo)*sqrt(1.-la*la)); float h=0.; if(u_kind==1){ h=fbm(q.xy*2.2+q.z*1.7+4.)*.6+fbm(vec2(q.z,q.x)*2.6+q.y*2.+9.)*.4; h=(h-.5)*1.5; } if(u_kind==2) h=.35*sin(la*34.+3.*fbm(q.xy*2.+q.z)); float l=pow(sat(dot(n,L)),.85)*(.95+h)+.03+pow(sat(dot(reflect(-L,n),vec3(0,0,1))),24.)*(u_kind==1?.1:.45); l+=pow(1.-n.z,3.)*u_rim/100.*sat(dot(n,L)+.25)*.7; return mix(vec4(bg,1),vec4(ramp(l),1),cover((r-1.)*min(S.x,S.y)*u_size/200.)); }`,
  },
  donut: {
    id: "donut",
    params: { pal: P("Colours", ["#0a0a0d", "#444b57", "#c9c2b4", "#ffffff"]), kind: S("Object", ["Donut", "Cube", "Knot", "Capsules"]), size: R("Size", 40, 160, 100), tilt: R("Tilt", 0, 180, 55), spin: R("Turn", 0, 360, 30), ...MOTION(50) },
    glsl: `mat2 A,Bm; float sdf(vec3 p){ p.yz=A*p.yz; p.xz=Bm*p.xz; if(u_kind==0){ vec2 q=vec2(length(p.xy)-1.,p.z); return length(q)-.42; } if(u_kind==1){ vec3 q=abs(p)-.78; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-.08; } if(u_kind==2){ float a=atan(p.y,p.x),r=length(p.xy); vec2 q=vec2(r-1.,p.z); q=rot(a*1.5)*q; q.y=abs(q.y)-.33; return (length(q)-.2)*.6; } vec3 q=p; float d=9.; for(int i=0;i<3;i++){ q=q.yzx; float h=clamp(q.y,-.85,.85); d=min(d,length(vec3(q.x,q.y-h,q.z))-.26); } return d; }
      vec4 fx(vec2 uv){ float t=u_motion>0.?TAU*ph:0.; A=rot(radians(u_tilt)+(u_kind==0?t:0.)); Bm=rot(radians(u_spin)+t); vec2 d=(P(uv)-S*.5)/min(S.x,S.y)*3.6*100./u_size; vec3 ro=vec3(d,-4.),rd=normalize(vec3(d*.12,1)); float z=2.; bool hit=false; for(int i=0;i<90;i++){ float s=sdf(ro+rd*z); if(s<.002){hit=true;break;} z+=s; if(z>8.)break; } if(!hit) return vec4(u_pal[0]*(1.+.8*exp(-dot(d,d)*.4)),1); vec3 p=ro+rd*z; vec2 e=vec2(.003,0); vec3 n=normalize(vec3(sdf(p+e.xyy)-sdf(p-e.xyy),sdf(p+e.yxy)-sdf(p-e.yxy),sdf(p+e.yyx)-sdf(p-e.yyx))); vec3 L=normalize(vec3(-.6,-.8,-.7)); float l=.08+.72*sat(dot(n,L))+.35*pow(sat(dot(reflect(rd,n),L)),22.)+.18*pow(1.-sat(-dot(n,rd)),3.); return vec4(ramp(l),1); }`,
  },
  blobs: {
    id: "blobs",
    params: { pal: P("Colours", ["#101225", "#5b2b6e", "#f06a4f", "#ffe2b0"]), count: R("Blobs", 2, 14, 7), size: R("Size", 20, 200, 90), seed: R("Variation", 0, 100, 5), ...MOTION(60) },
    glsl: `float F(vec2 p){ float f=0.; for(int i=0;i<14;i++){ if(float(i)>=u_count)break; vec2 r=h2(vec2(i,u_seed)),q=h2(vec2(i,u_seed+9.)); vec2 c=(.18+r*.64)*S+vec2(cos(TAU*(ph+q.x)),sin(TAU*(ph+q.y)))*(60.+120.*q)*u_motion/100.; float R=u_size*(.6+q.x*.9); vec2 d=p-c; f+=R*R/(dot(d,d)+R*R*.12); } return f; } vec4 fx(vec2 uv){ vec2 p=P(uv); float f=F(p); vec2 g=vec2(F(p+vec2(2,0))-F(p-vec2(2,0)),F(p+vec2(0,2))-F(p-vec2(0,2))); vec3 n=normalize(vec3(-g*7.,1.)); float in_=smoothstep(.97,1.03,f/1.15); float l=.42+.5*dot(n,normalize(vec3(-.5,-.7,.5)))+.4*pow(sat(dot(n,normalize(vec3(-.4,-.6,.75)))),30.)+(f-1.)*.03; return vec4(mix(u_pal[0]*(1.+f*.25),ramp(max(l,.22)),in_),1); }`,
  },
  dunes: {
    id: "dunes",
    params: { pal: P("Colours", ["#141029", "#6d2b4c", "#e2733d", "#ffd98f"]), layers: R("Ridges", 3, 16, 8), rough: R("Roughness", 0, 100, 40), sun: B("Sun", true), seed: R("Variation", 0, 100, 11), ...MOTION(40) },
    glsl: `vec4 fx(vec2 uv){ float t=1.-uv.y; vec3 c=ramp(1.-t*.55); if(u_sun>.5){ vec2 d=(uv-vec2(.64,.3))*S/min(S.x,S.y); c=mix(c,u_pal[u_pal_n-1]*1.1,smoothstep(.135,.125,length(d))); c+=ramp(.8)*exp(-length(d)*5.)*.3; } for(int i=0;i<16;i++){ if(float(i)>=u_layers)break; float f=float(i)/u_layers,x=P(uv).x/mix(520.,190.,f)+u_seed*7.+float(i)*13.; vec2 m=loopv(u_motion/300.*(1.+f)); float h=noise(vec2(x,float(i))+m)+(fbm(vec2(x*3.,float(i)*3.))-.5)*u_rough/90.; float y=.46+f*.52-h*.2; float k=cover((y-uv.y)*S.y); float s=(uv.y-y)*3.; c=mix(c,ramp((1.-f)*.72-s*.35),k); } return vec4(sat(c),1); }`,
  },
  tunnel: {
    id: "tunnel",
    params: { pal: P("Colours", ["#06070d", "#1d3d6b", "#e8623d", "#ffe9c4"]), kind: S("Shape", ["Round", "Square", "Hexagon"]), rings: R("Rings", 2, 30, 9), twist: R("Twist", -100, 100, 25), ...MOTION(50) },
    glsl: `vec4 fx(vec2 uv){ vec2 d=(uv-.5)*S/min(S.x,S.y)*2.; float r0=length(d); d=rot(log(r0+.02)*u_twist/60.)*d; float r=u_kind==0?length(d):u_kind==1?max(abs(d.x),abs(d.y)):hexd(d); float z=-log(r+1e-3)*u_rings/3.+(u_motion>0.?ph*ceil(u_motion/34.)*2.:0.); float a=atan(d.y,d.x)/TAU; float id=floor(z),f=fract(z); float l=(.35+.65*h1(vec2(mod(id,2.),3)))*(.55+.45*sin(f*PI)); l*=.75+.25*sin(a*TAU*3.+id); return vec4(ramp(l*smoothstep(0.,.55,r0)+.03),1); }`,
  },
  ripples: {
    id: "ripples",
    params: { pal: P("Colours", ["#0b1417", "#1f5c62", "#9fd0c3", "#fbf7e6"]), count: R("Drops", 1, 9, 4), wave: R("Wavelength", 10, 200, 55), seed: R("Variation", 0, 100, 2), ...MOTION(50) },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv); float h=0.; for(int i=0;i<9;i++){ if(float(i)>=u_count)break; vec2 c=h2(vec2(i,u_seed+3.))*S; float r=length(p-c); h+=sin(TAU*(r/u_wave-(u_motion>0.?ph*ceil(u_motion/34.):0.)))*exp(-r/700.); } h/=sqrt(u_count); return vec4(ramp(.5+h*.42),1); }`,
  },
  cells: {
    id: "cells",
    params: { pal: P("Colours", ["#15121c", "#3f5f8a", "#8fc1b5", "#f4e8c1"]), size: R("Cell size", 20, 400, 120), look: S("Look", ["Shaded", "Flat", "Veins"]), seed: R("Variation", 0, 100, 6), ...MOTION(50) },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size+u_seed*11.; vec2 n=floor(p); float a=9.,b=9.; vec2 id=n; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=n+vec2(x,y),r=h2(g); vec2 c=g+.5+(r-.5)*.6+vec2(cos(TAU*(ph+r.x)),sin(TAU*(ph+r.y)))*.2*u_motion/100.; float d=length(c-p); if(d<a){b=a;a=d;id=g;}else if(d<b)b=d; } float t=u_look==0?h1(id)*.45+.55*(1.-a*1.1):u_look==1?h1(id):1.-smoothstep(0.,.35,b-a); return vec4(ramp(t),1); }`,
  },
  gradient: {
    id: "gradient",
    params: { pal: P("Colours", ["#11131a", "#ffffff"]), kind: S("Shape", ["Linear", "Radial", "Conic", "Bars"]), angle: R("Angle", 0, 360, 90), bars: R("Bars", 1, 24, 7, 1, (p) => p.kind === 3), wave: R("Wave", 0, 100, 0), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float a=radians(u_angle); vec2 d=uv-.5; d+=sin(d.yx*TAU*1.5+TAU*ph*step(1.,u_motion))*u_wave/500.; float t=dot(d,vec2(cos(a),sin(a)))+.5; if(u_kind==1) t=length(d*S/max(S.x,S.y))*1.6; if(u_kind==2) t=abs(fract(atan(d.y,d.x)/TAU+u_angle/360.+ph*step(1.,u_motion))*2.-1.); if(u_kind==3) t=fract(t*u_bars+ph*step(1.,u_motion)); return vec4(ramp(t),1); }`,
  },
  solid: {
    id: "solid",
    params: { col: C("Colour", "#17171b") },
    glsl: `vec4 fx(vec2 uv){ return vec4(u_col,1); }`,
  },
};
