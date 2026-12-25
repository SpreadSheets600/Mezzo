import { B, C, INK, MOTION, R, S, TONE, type Effect } from "./def";

export const geometric: Record<string, Effect> = {
  lines: {
    id: "lines",
    params: { size: R("Spacing", 3, 50, 9, 0.5), angle: R("Angle", -90, 90, 0), wave: R("Wave", 0, 100, 0), length_: R("Wavelength", 20, 400, 140), push: R("Follow form", 0, 100, 0), ...TONE(0, 20), ...INK(), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ mat2 m=rot(radians(u_angle)); vec2 p=m*P(uv); float o_=sin(p.x*TAU/u_length_+TAU*ph*ceil(u_motion/50.))*u_wave*.25; vec2 q=p; q.y+=o_; if(u_push>0.) q.y+=(lum(blur(uv,14.).rgb)-.5)*u_push*.8; float n=floor(q.y/u_size); vec2 c=vec2(p.x,p.y+((n+.5)*u_size-q.y)); vec4 s=M(Q(c*m),u_size*.6); float l=sat(tone(lum(s.rgb))+drift(vec2(p.x*.03,n))); return paint(uv,s.rgb,cover(abs(q.y-(n+.5)*u_size)-l*u_size*.5)*step(.02,l)*s.a); }`,
  },
  rings: {
    id: "rings",
    params: { size: R("Spacing", 3, 40, 9, 0.5), kind: S("Path", ["Spiral", "Rings", "Rays"]), cx: R("Centre X", 0, 100, 50, 0.5), cy: R("Centre Y", 0, 100, 50, 0.5), ...TONE(0, 25), ...INK({ ink: 1 }), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)-vec2(u_cx,u_cy)/100.*S; float r=length(p),a=atan(p.y,p.x)/TAU; float turn=u_motion>0.?ph*ceil(u_motion/34.):0.; float t=u_kind==2?a*floor(700./u_size)+turn*8.:r/u_size-(u_kind==0?a:0.)-turn; float w=u_kind==2?max(r*TAU/floor(700./u_size),.01):u_size; vec4 s=M(uv,u_size*.7); float l=sat(tone(lum(s.rgb))); return paint(uv,s.rgb,cover((abs(fract(t)-.5)-l*.5)*w)*step(.02,l)*s.a); }`,
  },
  ridges: {
    id: "ridges",
    params: { size: R("Line spacing", 4, 40, 13, 0.5), height: R("Height", 5, 200, 60), width: R("Line width", 0.5, 6, 1.6, 0.1), rough: R("Texture", 0, 100, 25), inv: B("Raise shadows"), tint: S("Line", ["Picture", "One colour"], 1), line: C("Line colour", "#f4f2ee", (p) => p.tint === 1), ground: C("Backdrop", "#0a0a0c"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv); int n=int(u_height/u_size)+2; float row=floor(p.y/u_size); for(int i=min(n,52);i>=-1;i--){ float y=(row+float(i)+.5)*u_size; vec2 c=vec2(p.x,y); vec3 s=M(Q(c),u_size*.55).rgb; float l=lum(s); if(u_inv>.5)l=1.-l; float h=l*u_height*(1.+drift(vec2(p.x*.05,row+float(i)))*1.4)+(noise(vec2(p.x*.35,y))-.5)*l*u_rough*.14;
        float dx=1.; vec3 s2=M(Q(c+vec2(dx,0)),u_size*.55).rgb; float l2=lum(s2); if(u_inv>.5)l2=1.-l2; float sl=(l2-l)*u_height/dx; float d=(p.y-(y-h))/sqrt(1.+sl*sl*.7); if(d>-u_width*.5-.5){ float k=cover(abs(d)-u_width*.5); if(d>u_width*.5||k>.0) return vec4(mix(u_ground,u_tint==0?s*1.3:u_line,k),1); } } return vec4(u_ground,1); }`,
  },
  lowpoly: {
    id: "lowpoly",
    params: { size: R("Facet size", 12, 160, 42), jitter: R("Irregularity", 0, 100, 75), shade: R("Facet shading", 0, 100, 35), line: R("Edge line", 0, 100, 0), vivid: R("Saturation", 50, 220, 125), ...MOTION() },
    glsl: `vec2 vt(vec2 g){ vec2 r=h2(g)-.5; r+=u_motion/100.*.25*vec2(cos(TAU*(ph+r.y)),sin(TAU*(ph+r.x))); return (g+.5+r*u_jitter/100.*.85)*u_size; }
      float cr(vec2 a,vec2 b,vec2 p){ vec2 d=b-a,e=p-a; return (d.x*e.y-d.y*e.x)/max(length(d),.001); }
      vec4 fx(vec2 uv){ vec2 p=P(uv),n=floor(p/u_size-.5); for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=n+vec2(x,y),a=vt(g),b=vt(g+vec2(1,0)),c=vt(g+vec2(1,1)),d=vt(g+vec2(0,1)); for(int k=0;k<2;k++){ vec2 q=k==0?b:c,r=k==0?c:d; float e=cr(a,q,p),f=cr(q,r,p),h=cr(r,a,p); if(min(e,min(f,h))>=-.02){ vec2 m=(a+q+r)/3.; vec4 s=M(clamp(Q(m),0.,1.),u_size*.4); vec3 o=sat3(s.rgb,u_vivid/100.)*(1.+(h1(g*2.+float(k))-.5)*u_shade/80.); o*=1.-u_line/100.*(1.-smoothstep(.2,1.2,min(e,min(f,h)))); return vec4(sat(o),1)*s.a; } } } return T(uv); }`,
  },
  droste: {
    id: "droste",
    params: { scale: R("Inner size", 10, 80, 36), twist: S("Spiral", ["None", "One arm", "Two arms"], 0), frame: R("Frame", 0, 20, 3), cx: R("Centre X", 0, 100, 50, 0.5), cy: R("Centre Y", 0, 100, 50, 0.5), frameCol: C("Frame colour", "#f4f1ea"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 c=vec2(u_cx,u_cy)/100.,p=(uv-c); float k=u_scale/100.,zoom=u_motion>0.?pow(k,-ph):1.; p/=zoom;
      if(u_twist>0){ vec2 q=p*S/max(S.x,S.y)*2.; float r=max(length(q),1e-5),a=atan(q.y,q.x); float lr=log(r)+float(u_twist)*a/TAU*log(1./k); r=exp(lr); p=vec2(cos(a),sin(a))*r*.5*max(S.x,S.y)/S; }
      vec2 lo=-c,hi=1.-c; for(int i=0;i<14;i++){ if(p.x>lo.x*k&&p.x<hi.x*k&&p.y>lo.y*k&&p.y<hi.y*k) p/=k; else break; } for(int i=0;i<14;i++){ if(p.x<lo.x||p.x>hi.x||p.y<lo.y||p.y>hi.y) p*=k; else break; }
      vec2 u=p+c,b=min(u,1.-u)*S; float f=min(b.x,b.y); vec4 s=M(u,1.5); return u_frame>0.?mix(s,vec4(u_frameCol,1),step(f,u_frame*2.)):s; }`,
  },
  truchet: {
    id: "truchet",
    params: { size: R("Tile size", 8, 90, 22), kind: S("Tile", ["Arcs", "Diagonals", "Triangles"]), width: R("Line width", 10, 150, 95), ...TONE(0, 20), ...INK(), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,id=floor(p),f=p-id; vec4 s=M(Q((id+.5)*u_size),u_size); float l=sat(tone(lum(M(uv,u_size*.6).rgb))+drift(id)); if(h1(id)<.5) f.x=1.-f.x; float d; if(u_kind==0) d=min(abs(length(f)-.5),abs(length(f-1.)-.5)); else if(u_kind==1) d=min(abs(f.x+f.y-1.)*.7071,min(length(f),length(1.-f))); else return paint(uv,s.rgb*(f.x>f.y?1.:.45),(f.x>f.y?1.:.6)*s.a*smoothstep(.02,.1,l)); return paint(uv,s.rgb,cover((d-l*.3*u_width/100.)*u_size)*step(.03,l)*s.a); }`,
  },
  flow: {
    id: "flow",
    params: { len: R("Stroke length", 4, 160, 60), scale: R("Curl size", 20, 500, 170), mix_: R("Follow picture", 0, 100, 40), sharp: R("Strand contrast", 0, 100, 65), width: R("Strand width", 1, 12, 2.6, 0.1), ...MOTION() },
    glsl: `vec2 dir(vec2 p){ float a=fbm(p/u_scale+loopv(u_motion/300.))*TAU*1.6; vec2 g=grad(Q(p),8.); vec2 t=vec2(-g.y,g.x); if(t.x<0.)t=-t; return normalize(vec2(cos(a),sin(a))+t*u_mix_/6.+1e-4); }
      vec4 fx(vec2 uv){ vec2 p=P(uv),q=p; vec3 c=vec3(0); float n=0.,w=0.,st=u_len/24.; for(int k=0;k<2;k++){ q=p; for(int i=0;i<12;i++){ q+=dir(q)*st*(k==0?1.:-1.); vec2 u=Q(q); if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)break; float g=1.-float(i)/14.; c+=M(u,st).rgb*g; n+=noise(q/u_width)*g; w+=g; } } if(w<=0.)return T(uv); c/=w;n/=w; n=(n-.5)*4.; return vec4(sat(c*(1.+n*u_sharp/100.*1.1)+n*u_sharp/100.*.06),1)*T(uv).a; }`,
  },
  lattice: {
    id: "lattice",
    params: { size: R("Cell size", 8, 80, 20), warp: R("Pull", 0, 100, 55), node: R("Node size", 0, 100, 45), line: R("Line width", 0, 100, 35), kind: S("Grid", ["Triangles", "Squares"]), ...TONE(0, 20), ...INK(), ...MOTION() },
    glsl: `vec2 nd(vec2 g,out float l,out vec3 c){ vec2 q=(u_kind==0?vec2(g.x+.5*mod(g.y,2.),g.y*.866):g)*u_size; vec4 s=M(clamp(Q(q),0.,1.),u_size); c=s.rgb; l=sat(tone(lum(c))+drift(g)); return q-grad(clamp(Q(q),0.,1.),u_size*.8)*u_warp/100.*u_size*.9; }
      vec4 fx(vec2 uv){ vec2 p=P(uv),n=floor(vec2(p.x,u_kind==0?p.y/.866:p.y)/u_size); float k=0.; vec3 col=vec3(0); float w=0.; for(int y=-1;y<3;y++)for(int x=-1;x<3;x++){ vec2 g=n+vec2(x,y); float a,b; vec3 ca,cb; vec2 A=nd(g,a,ca); float t=cover(length(p-A)-a*u_size*.26*u_node/50.)*step(.02,a); k=max(k,t); col+=ca*t;w+=t; float od=mod(g.y,2.); for(int e=0;e<3;e++){ if(u_kind==1&&e==2)break; vec2 o_=e==0?vec2(1,0):u_kind==1?vec2(0,1):e==1?vec2(od,1):vec2(od-1.,1); vec2 Bp=nd(g+o_,b,cb); float m=min(a,b); t=cover(seg(p,A,Bp)-m*u_size*.11*u_line/50.)*smoothstep(.02,.15,m); k=max(k,t); col+=(ca+cb)*.5*t; w+=t; } } return paint(uv,w>0.?col/w:vec3(0),k*T(uv).a); }`,
  },
  topo: {
    id: "topo",
    params: { count: R("Contours", 3, 40, 14), smooth_: R("Smoothing", 2, 60, 16), width: R("Line width", 0.4, 5, 1.2, 0.1), major: R("Heavy every", 0, 10, 5), fill: S("Fill", ["None", "Picture", "Tint"], 1), line: C("Line", "#f1efe8"), ground: C("Ground", "#1b2a26"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float r=u_smooth_; float h=lum(blur(uv,r).rgb)*u_count+(u_motion>0.?ph*ceil(u_motion/34.):0.); vec2 e=Q(vec2(1.5,0)),f=Q(vec2(0,1.5)); float gx=(lum(blur(uv+e,r).rgb)-lum(blur(uv-e,r).rgb)),gy=(lum(blur(uv+f,r).rgb)-lum(blur(uv-f,r).rgb)); float g=max(length(vec2(gx,gy))*u_count/3.,.004); float d=abs(fract(h+.5)-.5)/g; float id=floor(h+.5); float w=u_width*(u_major>0.&&mod(id,u_major)<.5?1.9:1.); vec3 b=u_fill==0?u_ground:u_fill==1?blur(uv,r).rgb*.62:mix(u_ground,u_line,floor(h)/u_count*.55); return vec4(mix(b,u_line,cover(d-w*.5)*smoothstep(.003,.012,g)),1)*T(uv).a; }`,
  },
  schematic: {
    id: "schematic",
    params: { size: R("Trace spacing", 6, 60, 14), pad: R("Pads", 0, 100, 40), board: C("Board", "#0c3b2e"), copper: C("Copper", "#e2b45c"), tint: R("Picture colour", 0, 100, 0), ...TONE(0, 30), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,id=floor(p),f=p-id-.5; vec4 s=M(Q((id+.5)*u_size),u_size*1.5); float l=sat(tone(lum(s.rgb))); float r=h1(floor(id/3.)+4.); int k=int(r*4.); vec2 q=f; float d; if(k==0)d=abs(q.y);else if(k==1)d=abs(q.x);else{ if(k==3)q.x=-q.x; d=min(abs(q.x+q.y)*.7071,min(length(q-vec2(.5,.5))+.3,length(q+vec2(.5,.5))+.3)); if(h1(floor(id/3.))>.5) d=min(abs(q.x+q.y),min(abs(q.x+q.y-1.),abs(q.x+q.y+1.)))*.7071; }
      float w=.05+.26*l,tr=cover((d-w)*u_size)*smoothstep(.12,.2,l); float hp=step(h1(id+31.),u_pad/250.)*step(.25,l); float pd=length(f); tr=max(tr,cover((pd-.42)*u_size)*hp); float hole=cover((pd-.17)*u_size)*hp; vec3 b=u_board*(.75+.35*l); float pulse=u_motion>0.?smoothstep(.85,1.,sin(TAU*(ph+h1(floor(id/3.))+(id.x+id.y)*.03)))*u_motion/100.:0.; vec3 c=mix(u_copper,s.rgb*1.2,u_tint/100.)*(.6+.5*l+pulse); vec3 o=mix(b*(1.-.4*smoothstep(.12,0.,d-w)),c,tr); return vec4(mix(o,vec3(.02),hole),1)*s.a; }`,
  },
  neongrid: {
    id: "neongrid",
    params: { size: R("Grid size", 8, 90, 26), warp: R("Relief", 0, 150, 70), glow: R("Glow", 0, 100, 60), a: C("Line, low", "#1b6bff"), b: C("Line, high", "#ff5a36"), ground: C("Backdrop", "#07070c"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv); float l=lum(blur(uv,12.).rgb); vec2 q=p+vec2(0,(l-.3)*u_warp*.6)+(u_motion>0.?vec2(0,ph*u_size*ceil(u_motion/25.)):vec2(0)); vec2 g=abs(fract(q/u_size)-.5)*u_size; float d=u_size*.5-max(g.x,g.y); float k=cover(d-.55-l*1.2)*(.18+l*1.3),h=exp(-d/(1.+l*5.))*l*u_glow/70.; vec3 c=mix(u_a,u_b,smoothstep(.15,.8,l)); return vec4(sat(u_ground+c*(k+h)+k*l*l*.6),1); }`,
  },
};
