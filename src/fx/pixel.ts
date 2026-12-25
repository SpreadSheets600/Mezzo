import { B, C, INK, MOTION, R, S, TONE, type Effect } from "./def";

export const pixel: Record<string, Effect> = {
  pixel: {
    id: "pixel",
    params: { size: R("Pixel size", 2, 80, 12), levels: R("Shades per channel", 2, 32, 8), soft: R("Dither", 0, 100, 40), vivid: R("Saturation", 0, 200, 120), gap: R("Gap", 0, 50, 0), outline: R("Outline", 0, 100, 0), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,id=floor(p),f=p-id,c=Q((id+.5)*u_size); vec4 s=M(c,u_size*.8); vec3 k=sat3(s.rgb,u_vivid/100.)*(1.+drift(id));
      float n=u_levels-1.; k=floor(k*n+.5+(b4(id)-.47)*u_soft/100.)/n; if(u_outline>0.) k*=1.-u_outline/100.*smoothstep(.2,.7,length(grad(c,u_size)));
      vec2 g=step(vec2(u_gap/200.),f)*step(f,vec2(1.-u_gap/200.)); return vec4(sat(k)*s.a,s.a)*g.x*g.y; }`,
  },
  mosaic: {
    id: "mosaic",
    params: { size: R("Tile size", 6, 80, 18), gap: R("Grout", 0, 60, 16), grout: C("Grout colour", "#1c1a19"), jitter: R("Colour variation", 0, 100, 40), tilt: R("Uneven tiles", 0, 100, 40), bevel: R("Relief", 0, 100, 50), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,id=floor(p),r=h2(id),f=p-id-.5; vec4 s=M(Q((id+.5)*u_size),u_size); f=rot((r.x-.5)*.35*u_tilt/100.)*f;
      float d=box(f,vec2(.5-u_gap/200.-.03*r.y*u_tilt/100.),.05); vec3 c=s.rgb*(1.+(r.y-.5)*.6*u_jitter/100.+drift(id)); float e=smoothstep(-.16,0.,d); vec2 n=normalize(f+1e-4);
      c*=1.+u_bevel/100.*(e*dot(n,vec2(-.6,-.8))*.7+.12*(r.x-.5)); return vec4(mix(u_grout,sat(c),cover(d*u_size)),1)*s.a; }`,
  },
  lego: {
    id: "lego",
    params: { size: R("Brick size", 8, 80, 24), stud: R("Stud size", 20, 90, 62), levels: R("Colour steps", 3, 32, 10), depth: R("Relief", 0, 100, 70), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,id=floor(p),f=p-id-.5; vec4 s=M(Q((id+.5)*u_size),u_size); float n=u_levels; vec3 c=floor(sat3(s.rgb,1.25)*(1.+drift(id))*n+.5)/n; c=c*.92+.02;
      float e=1.5/(u_size*px),r=u_stud/200.,d=length(f)-r,D=u_depth/100.; vec2 L=normalize(vec2(-.6,-.8));
      float sh=smoothstep(.16,0.,length(f-vec2(.05,.07))-r)*smoothstep(-e,e,d); c*=1.-sh*.4*D;
      float rim=smoothstep(.09,0.,abs(d+.04))*step(d,.0); c*=1.+rim*dot(normalize(f+1e-4),L)*.75*D; c+=smoothstep(e,-e,d)*.04*D;
      float edge=max(abs(f.x),abs(f.y)); c*=1.-smoothstep(.46,.5,edge)*.5*D; c+=smoothstep(.46,.44,edge)*smoothstep(.40,.45,max(-f.x,-f.y))*.12*D; return vec4(sat(c),1)*s.a; }`,
  },
  voxel: {
    id: "voxel",
    params: { size: R("Cube size", 8, 90, 30), light: R("Light", 0, 100, 60), side: S("Light from", ["Top", "Left", "Right"]), line: R("Edge line", 0, 100, 15), vivid: R("Saturation", 0, 200, 120), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size; vec4 h=hex(p); vec4 s=M(Q(h.zw*u_size),u_size*.9); vec3 c=sat3(s.rgb,u_vivid/100.)*(1.1+drift(h.zw)); vec2 q=h.xy;
      float a=atan(q.x,-q.y); float face=abs(a)<PI/3.?0.:a>0.?2.:1.; float k=face==float(u_side)?1.15:face==mod(float(u_side)+1.,3.)?.72:.42; c*=mix(1.,k,u_light/60.);
      float b=mod(a+PI/3.,TAU/3.),r=length(q)*sin(min(b,TAU/3.-b)); float e=min(r,.5-hexd(q)); c*=1.-u_line/100.*(1.-smoothstep(0.,.035,e)); return vec4(sat(c),1)*s.a; }`,
  },
  extrude: {
    id: "extrude",
    params: { size: R("Block size", 5, 60, 14), height: R("Height", 5, 250, 90), light: R("Side shade", 0, 100, 60), inv: B("Raise shadows"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv); float col=floor(p.x/u_size),row=floor(p.y/u_size); int n=int(ceil(u_height/u_size))+1; vec4 res_=vec4(0);
      for(int i=min(n,52);i>=0;i--){ float r=row+float(i); vec2 id=vec2(col,r); vec4 s=M(Q((id+.5)*u_size),u_size); float l=lum(s.rgb); if(u_inv>.5)l=1.-l; float h=sat(l+drift(id)*l)*u_height,y=p.y+h;
        float top=r*u_size,bot=top+u_size; if(y>=top&&y<bot){ vec2 f=vec2(fract(p.x/u_size),(y-top)/u_size); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y)); return vec4(s.rgb*(1.12-.35*(1.-smoothstep(0.,.09,e))),1)*s.a; }
        if(y>=bot&&p.y<bot){ float d=(y-bot)/max(u_height,1.); return vec4(s.rgb*mix(1.,.55-d*.45,u_light/100.)*(.9+.1*step(.08,fract(p.x/u_size))),1)*s.a; } }
      return vec4(0,0,0,1); }`,
  },
  hexmosaic: {
    id: "hexmosaic",
    params: { size: R("Hex size", 5, 90, 20), gap: R("Gap", 0, 60, 8), scale: S("Fill", ["Full", "By brightness"]), bevel: R("Relief", 0, 100, 30), bgCol: C("Backdrop", "#101012"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec4 h=hex(P(uv)/u_size); vec4 s=M(Q(h.zw*u_size),u_size*.9); float l=lum(s.rgb)+drift(h.zw),r=.5*(1.-u_gap/100.)*(u_scale==1?sqrt(sat(l*1.2)):1.),d=hexd(h.xy)-r;
      vec3 c=s.rgb*(1.+u_bevel/100.*smoothstep(-.14,0.,d)*dot(normalize(h.xy+1e-4),vec2(-.6,-.8))*.9); return vec4(mix(u_bgCol,sat(c),cover(d*u_size)),1)*s.a; }`,
  },
  led: {
    id: "led",
    params: { size: R("Pitch", 4, 60, 11, 0.5), dot: R("Lamp size", 20, 100, 72), glow: R("Glow", 0, 100, 55), levels: R("Steps", 2, 32, 12), shape: S("Lamp", ["Round", "Square"]), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,id=floor(p),f=p-id-.5; vec4 s=M(Q((id+.5)*u_size),u_size); vec3 c=floor(sat3(pow(s.rgb,vec3(1.2)),1.35)*(1.+drift(id))*u_levels+.5)/u_levels*1.25;
      float r=u_dot/200.,d=u_shape==0?length(f)-r:box(f,vec2(r),.06),k=cover(d*u_size); vec3 halo=blur(uv,u_size*1.6).rgb; vec3 o=vec3(.02)+.035*k; o=mix(o,c*(1.-.35*smoothstep(0.,r,length(f))),k*step(.02,lum(c)))+halo*u_glow/100.*.42; return vec4(sat(o),1); }`,
  },
  stitch: {
    id: "stitch",
    params: { size: R("Stitch size", 6, 50, 15), levels: R("Thread colours", 3, 32, 9), cloth: C("Cloth", "#efe9dd"), full: B("Leave highlights bare", false), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,id=floor(p),f=p-id-.5; vec4 s=M(Q((id+.5)*u_size),u_size); vec3 c=floor(sat3(s.rgb,1.2)*(1.+drift(id))*u_levels+.5)/u_levels;
      vec2 w=abs(fract(P(uv)/u_size*4.)-.5); vec3 cloth=u_cloth*(.86+.18*smoothstep(.1,.4,min(w.x,w.y))); float hole=length(abs(f)-.5); cloth*=.55+.45*smoothstep(.05,.14,hole); vec3 o=cloth;
      for(int i=0;i<2;i++){ vec2 q=rot(i==0?PI/4.:-PI/4.)*f; float d=box(q,vec2(.62,.15),.14); float tw=.82+.22*sin((q.x*1.6+q.y*3.)*22.); o*=1.-.35*smoothstep(.09,0.,d)*step(0.,d); o=mix(o,c*tw*(1.12-abs(q.y)*2.6),cover(d*u_size)*(u_full>.5?step(lum(s.rgb),.88):1.)); }
      return vec4(sat(o),1)*s.a; }`,
  },
  beads: {
    id: "beads",
    params: { size: R("Bead size", 6, 60, 18), hole: R("Hole", 0, 60, 30), levels: R("Bead colours", 3, 32, 10), base: C("Peg board", "#f4f3f0"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,id=floor(p),f=p-id-.5; vec4 s=M(Q((id+.5)*u_size),u_size); vec3 c=floor(sat3(s.rgb,1.2)*(1.+drift(id))*u_levels+.5)/u_levels*.94+.03; float r=length(f),H=u_hole/100.*.46;
      float a=dot(normalize(f+1e-4),vec2(-.6,-.8)),m=(H+.47)*.5,t=(r-m)/max(.47-H,.01)*2.; c*=1.+a*t*.35; c+=.28*smoothstep(.75,1.,a)*smoothstep(.55,.0,abs(t-.15));
      vec3 b=u_base*(1.-.35*smoothstep(.62,.45,length(f-vec2(.05,.07)))); b=mix(b,c*.45,cover((r-H)*u_size)); return vec4(mix(b,sat(c),cover((r-.47)*u_size)*cover((H-r)*u_size)),1)*s.a; }`,
  },
  lcd: {
    id: "lcd",
    params: { size: R("Pixel size", 4, 60, 15), gap: R("Gap", 0, 60, 25), boost: R("Brightness", 50, 300, 190), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,id=floor(p),f=p-id; vec4 s=M(Q((id+.5)*u_size),u_size); float k=floor(f.x*3.); vec3 m=vec3(k==0.,k==1.,k==2.); vec2 q=vec2((fract(f.x*3.)-.5)/3.,f.y-.5);
      float g=u_gap/100.*.16,d=box(q,vec2(1./6.-g*.6,.5-g),.03); return vec4(sat(s.rgb*(1.+drift(id))*m*u_boost/100.*(.06+cover(d*u_size))+s.rgb*.05),1)*s.a; }`,
  },
  quadtree: {
    id: "quadtree",
    params: { size: R("Largest block", 40, 400, 200), depth: R("Detail levels", 1, 7, 5), limit: R("Sensitivity", 0, 100, 65), look: S("Blocks", ["Square", "Rounded", "Circle"]), line: R("Line", 0, 100, 40), lineCol: C("Line colour", "#0c0c0e"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv); float z=u_size; vec2 id; vec4 s; for(int i=0;i<8;i++){ id=floor(p/z); vec2 c=(id+.5)*z; s=M(Q(c),z); vec3 a=M(Q(c+vec2(-z,-z)*.25),z*.5).rgb,b=M(Q(c+vec2(z,-z)*.25),z*.5).rgb,e=M(Q(c+vec2(-z,z)*.25),z*.5).rgb,g=M(Q(c+z*.25),z*.5).rgb;
        vec3 v=max(max(a,b),max(e,g))-min(min(a,b),min(e,g)); if(i>=int(u_depth)||max(v.r,max(v.g,v.b))*(1.+drift(id)*2.)<mix(.6,.03,u_limit/100.)) break; z*=.5; }
      vec2 f=p-(id+.5)*z; float g=u_line/100.*2.; float d=u_look==2?length(f)-z*.5+g*.5:box(f,vec2(z*.5-g*.5),u_look==1?z*.22:0.); return vec4(mix(u_lineCol,s.rgb,cover(d)),1)*s.a; }`,
  },
  halfblock: {
    id: "halfblock",
    params: { size: R("Size", 6, 60, 18), ...TONE(0, 10), ...INK({ bg: 0 }), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,id=floor(p),f=p-id; vec4 s=M(Q((id+.5)*u_size),u_size); float l=sat(tone(lum(s.rgb))+drift(id)); int k=int(h1(id)*4.); float t=k==0?f.y:k==1?1.-f.y:k==2?f.x:1.-f.x; return paint(uv,s.rgb,cover((t-l)*u_size)*s.a); }`,
  },
};
