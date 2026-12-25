import { B, C, CENTER, MOTION, R, S, type Effect } from "./def";

export const GLASSES = ["Frosted", "Fluted", "Cross reeded", "Hammered", "Diamond", "Hexagon", "Ripple", "Ice crackle", "Chevron", "Seedy bubbles", "Glass pixels", "Jello", "Lens dots", "Waves"];

export const glass: Record<string, Effect> = {
  glass: {
    id: "glass",
    params: { kind: S("Pattern", GLASSES, 1), size: R("Pattern size", 5, 160, 34), bend: R("Refraction", 0, 150, 60), frost: R("Frost", 0, 100, 6), split: R("Dispersion", 0, 100, 20), light: R("Light", 0, 100, 35), angle: R("Angle", 0, 180, 0), tint: C("Tint", "#ffffff"), tinted: R("Tint strength", 0, 100, 0), ...MOTION() },
    glsl: `float H(vec2 p){ p/=u_size; p+=u_motion>0.&&u_kind!=0?loopv(u_motion/220.):vec2(0); vec2 f=fract(p)-.5; int k=u_kind;
        if(k==0) return (noise(p*9.)+noise(p*19.)*.5)*.16; if(k==1) return sqrt(max(.26-f.x*f.x,0.)); if(k==2) return sqrt(max(.26-f.x*f.x,0.))*.5+sqrt(max(.26-f.y*f.y,0.))*.5;
        if(k==3){ vec4 v_=voro(p,1.); return .5*smoothstep(0.,.9,v_.x); } if(k==4){ p=rot(PI*.25)*p; f=fract(p)-.5; return .5-max(abs(f.x),abs(f.y)); } if(k==5) return .5-hexd(hex(p).xy);
        if(k==6) return .25*sin(length(p-S/u_size*.5)*TAU*.8); if(k==7){ vec4 v_=voro(p*.7,1.); return dot(h2(v_.zw)-.5,p*.7-v_.zw)*.6+smoothstep(.08,0.,v_.y-v_.x)*.12; }
        if(k==8){ float t=p.y+abs(f.x)*1.4; return .5-abs(fract(t)-.5); } if(k==9){ float s=0.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=floor(p)+vec2(x,y),r=h2(g); float R=.08+.3*r.x*r.y; vec2 d=p-g-.25-r*.5; s=max(s,sqrt(max(R*R-dot(d,d),0.))*step(.35,h1(g+3.))); } return s*1.3+noise(p*.6)*.08; }
        if(k==10) return .5-pow(pow(abs(f.x)*1.1,6.)+pow(abs(f.y)*1.1,6.),1./6.); if(k==11) return .35*noise(p*1.1)+.2*noise(p*2.3+4.); if(k==12) return sqrt(max(.23-dot(f,f),0.)); return .25*sin((p.x+.5*sin(p.y*1.7))*TAU)*.8; }
      vec4 fx(vec2 uv){ mat2 m=rot(radians(u_angle)); vec2 p=m*P(uv); float e=max(.8,u_size*.025); vec2 g=vec2(H(p+vec2(e,0))-H(p-vec2(e,0)),H(p+vec2(0,e))-H(p-vec2(0,e)))/(2.*e)*u_size; g=clamp(g,-4.,4.); vec2 n=g*m; vec2 d=Q(n*u_bend*u_size*.008); float fr=u_frost*.35+u_split*.02; vec3 c; float sp=u_split/100.*.35; vec4 a=blur(uv+d,fr);
        c=u_split>0.?vec3(blur(uv+d*(1.-sp),fr).r,a.g,blur(uv+d*(1.+sp),fr).b):a.rgb; vec3 N=normalize(vec3(-g*.6,1)); float s=pow(max(dot(N,normalize(vec3(-.45,-.6,.75))),0.),26.); c*=1.+(N.y*-.5-N.x*.35)*u_light/120.; c+=s*u_light/100.*.38; c=mix(c,c*u_tint*1.1,u_tinted/100.); return vec4(sat(c),a.a); }`,
  },
  tinted: {
    id: "tinted",
    params: { a: C("Tint", "#2f7d6b"), b: C("Second tint", "#e08a3c"), dens: R("Density", 0, 100, 65), angle: R("Angle", 0, 360, 60), frost: R("Frost", 0, 100, 10), edge: R("Reflection", 0, 100, 35), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float a=radians(u_angle)+(u_motion>0.?sin(TAU*ph)*u_motion/120.:0.); float t=dot(uv-.5,vec2(cos(a),sin(a)))+.5; vec4 s=blur(uv,u_frost*.4); vec3 g=mix(u_a,u_b,smoothstep(.1,.9,t)); vec3 c=mix(s.rgb,(s.rgb*.85+.1*lum(s.rgb))*(g*1.5+.08),u_dens/100.); float r=smoothstep(.09,0.,abs(fract(dot(uv,vec2(.8,.35))+.12)-.45))+.6*smoothstep(.02,0.,abs(fract(dot(uv,vec2(.8,.35))+.12)-.62)); return vec4(sat(c+r*u_edge/100.*.16),s.a); }`,
  },
  shatter: {
    id: "shatter",
    params: { size: R("Shard size", 20, 300, 95), bend: R("Displace", 0, 100, 35), crack: R("Crack width", 0, 20, 2.4, 0.1), light: R("Glint", 0, 100, 55), burst: R("From impact", 0, 100, 70), split: R("Dispersion", 0, 100, 25), ...CENTER(), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv),c=vec2(u_cx,u_cy)/100.*S,d=p-c; float r=length(d); vec2 q=mix(p,vec2(atan(d.y,d.x)/TAU*floor(1500./u_size),log(r/40.+1.)*330./u_size*1.4)*u_size*.6,step(.5,u_burst)*0.); float z=mix(u_size,u_size*(.35+r/420.),u_burst/100.); z=u_size*exp2(floor(log2(z/u_size)*2.+.5)/2.); vec4 v_=voro(p/z,1.); vec2 h=h2(v_.zw+z)-.5; float a=h1(v_.zw+z+3.); if(u_motion>0.) h*=1.+u_motion/60.*sin(TAU*(ph+a)); vec2 o_=Q(h*u_bend*1.8); float k=u_split/100.*.4; vec4 s=T(uv+o_); vec3 col=vec3(T(uv+o_*(1.-k)).r,s.g,T(uv+o_*(1.+k)).b); float e=(v_.y-v_.x)*z; col*=1.+(a-.5)*u_light/90.; col+=smoothstep(u_crack*3.+1.,0.,e)*u_light/100.*.35*(h.x-h.y+.5); col=mix(col,vec3(.96),cover(e-u_crack*.5)*.55*step(.05,u_crack)); return vec4(sat(col),s.a); }`,
  },
  stained: {
    id: "stained",
    params: { size: R("Pane size", 12, 160, 42), lead: R("Lead width", 0, 14, 3, 0.1), vivid: R("Saturation", 50, 300, 180), light: R("Light through", 0, 100, 50), leadCol: C("Lead", "#121113"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size; float a=9.,b=9.; vec2 id,c1,c2; vec2 n=floor(p); for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){ vec2 g=n+vec2(x,y),c=g+.5+(h2(g)-.5)*.95; float d=length(c-p); if(d<a){b=a;c2=c1;a=d;id=g;c1=c;}else if(d<b){b=d;c2=c;} } float e=dot(p-(c1+c2)*.5,normalize(c2-c1)); e=abs(e)*u_size; vec4 s=M(Q(c1*u_size),u_size*.7); vec3 c=sat3(s.rgb,u_vivid/100.); c=c*(.75+.5*h1(id+2.))+.03; float g=noise(P(uv)*.06+id*7.)*.5+noise(P(uv)*.3)*.18; c*=1.+(g-.32+drift(id))*u_light/70.; c*=1.+u_light/220.*(1.-a*1.4); c=mix(c,u_leadCol*(1.+.8*smoothstep(u_lead*.5,0.,e)),cover(e-u_lead*.5)*step(.05,u_lead)); return vec4(sat(c),1)*s.a; }`,
  },
  vitrine: {
    id: "vitrine",
    params: { panes: R("Panes across", 1, 12, 4), gap: R("Frame", 0, 20, 3, 0.5), bend: R("Refraction", 0, 100, 45), round: R("Corner", 0, 50, 12), light: R("Reflection", 0, 100, 45), frame: C("Frame colour", "#0d0d10"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float w=S.x/u_panes,rows=max(1.,floor(S.y/w+.5)); vec2 z=vec2(w,S.y/rows),p=P(uv),id=floor(p/z),f=p-(id+.5)*z; float d=box(f,z*.5-u_gap*.5,min(u_round,min(z.x,z.y)*.45)),e=-d; float k=smoothstep(min(z.x,z.y)*.22,0.,e); vec2 n=normalize(f/z+1e-4); vec2 o_=-n*k*k*u_bend*.9+(h2(id)-.5)*u_bend*.35; vec4 s; vec2 u=Q(o_); s.r=T(uv+u*.92).r; s.g=T(uv+u).g; s.b=T(uv+u*1.08).b; s.a=1.; float g=smoothstep(.16,0.,abs(fract((f.x+f.y*.6)/z.x*.6+h1(id)*.5+.5+(u_motion>0.?ph:0.))-.5)); vec3 c=s.rgb*(1.+(h1(id+5.)-.5)*.16); c+=g*u_light/100.*.12+k*k*k*u_light/100.*.3*(.5-n.y*.5); return vec4(sat(mix(u_frame,c,cover(d))),1); }`,
  },
  orb: {
    id: "orb",
    params: { radius: R("Radius", 5, 150, 70), ...CENTER(), bend: R("Refraction", 0, 100, 60), split: R("Dispersion", 0, 100, 30), light: R("Reflection", 0, 100, 65), back: R("Blur behind", 0, 60, 12), flip: B("Turn upside down"), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float R=u_radius/100.*min(S.x,S.y)*.5; vec2 c=vec2(u_cx,u_cy)/100.*S; if(u_motion>0.) c.y+=sin(TAU*ph)*u_motion*.25; vec2 d=(P(uv)-c)/R; float r=length(d); vec4 b=blur(uv,u_back); float sh=smoothstep(1.5,.7,length((P(uv)-c-vec2(0,R*.95))/R*vec2(1.,3.2))); b.rgb*=1.-.45*sh; if(r>1.02) return b; float z=sqrt(max(1.-r*r,0.)); float k=mix(1.,pow(r,2.2)*1.6+.35,u_bend/100.); if(u_flip>.5) k=-k; vec3 col; for(int i=0;i<3;i++){ float f=1.+(float(i)-1.)*u_split/100.*.16*r*r; col[i]=T(clamp(Q(c+d*R*k*f),0.,1.))[i]; } vec3 N=vec3(d,z); float fr=pow(1.-z,3.); float hi=pow(max(dot(N,normalize(vec3(-.5,-.62,.6))),0.),60.); float win=smoothstep(.1,.0,abs(length(d+vec2(.12,.16))-.78))*smoothstep(.1,-.5,d.x+d.y); col*=1.-.4*fr; col+=(hi*.95+win*.22+fr*.32*smoothstep(-.2,.9,d.y))*u_light/70.; return mix(b,vec4(sat(col),1),cover((r-1.)*R)); }`,
  },
};
