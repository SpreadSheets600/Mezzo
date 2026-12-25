import { B, CENTER, MOTION, R, RADIUS, S, type Effect } from "./def";

const LENS = `vec2 mid(){ return vec2(u_cx,u_cy)/100.*S; } float rad(){ return u_radius/100.*min(S.x,S.y)*.5; }\n`;
const AMP = `float amp(){ return u_motion>0.?mix(1.,.5+.5*sin(TAU*ph),u_motion/100.):1.; }\n`;

export const distort: Record<string, Effect> = {
  pinch: {
    id: "pinch",
    params: { amount: R("Amount", -150, 150, 70), ...RADIUS(80), ...CENTER(), ...MOTION() },
    glsl: LENS + AMP + `vec4 fx(vec2 uv){ vec2 d=P(uv)-mid(); float r=length(d)/rad(); if(r<1.) d*=pow(sin(PI*.5*max(r,1e-4)),-u_amount/100.*.8*amp()*(1.-r*r)); return T(Q(d+mid())); }`,
  },
  spherize: {
    id: "spherize",
    params: { amount: R("Amount", -100, 150, 90), ...RADIUS(80), ...CENTER(), ...MOTION() },
    glsl: LENS + AMP + `vec4 fx(vec2 uv){ vec2 d=P(uv)-mid(); float r=length(d)/rad(); if(r<1.){ float k=r<1e-4?1.:asin(r)/(r*PI*.5); d*=mix(1.,k,u_amount/100.*amp()); } return T(Q(d+mid())); }`,
  },
  twirl: {
    id: "twirl",
    params: { amount: R("Turn", -300, 300, 130), ...RADIUS(90), ...CENTER(), ...MOTION() },
    glsl: LENS + AMP + `vec4 fx(vec2 uv){ vec2 d=P(uv)-mid(); float r=length(d)/rad(); if(r<1.) d=rot(radians(u_amount*1.5)*amp()*(1.-r)*(1.-r))*d; return T(Q(d+mid())); }`,
  },
  zigzag: {
    id: "zigzag",
    params: { amount: R("Amount", 0, 100, 40), wave: R("Wavelength", 5, 300, 60), angle: R("Angle", 0, 180, 0), soft: S("Shape", ["Sharp", "Smooth", "Steps"]), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ mat2 m=rot(radians(u_angle)); vec2 p=m*P(uv); float t=p.y/u_wave+(u_motion>0.?ph*ceil(u_motion/34.):0.); float w=u_soft==1?sin(t*TAU):abs(fract(t)*2.-1.)*2.-1.; if(u_soft==2) w=sign(fract(t)-.5); p.x+=w*u_amount*.5; return T(Q(p*m)); }`,
  },
  ripple: {
    id: "ripple",
    params: { amount: R("Amount", 0, 100, 35), wave: R("Wavelength", 5, 200, 45), light: R("Light", 0, 100, 40), ...RADIUS(120), ...CENTER(), ...MOTION(50) },
    glsl: LENS + `vec4 fx(vec2 uv){ vec2 d=P(uv)-mid(); float r=length(d),k=smoothstep(rad(),rad()*.2,r); float a=TAU*(r/u_wave-(u_motion>0.?ph*ceil(u_motion/34.):0.)); vec4 c=T(uv+Q(normalize(d+1e-4)*sin(a)*u_amount*.35*k)); c.rgb*=1.+cos(a)*k*u_light/100.*u_amount/120.; return c; }`,
  },
  polar: {
    id: "polar",
    params: { mode: S("Direction", ["Flat to round", "Round to flat"]), turn: R("Rotation", 0, 100, 0), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ float t=u_turn/100.+(u_motion>0.?ph:0.); if(u_mode==0){ vec2 d=(uv-.5)*S/min(S.x,S.y)*2.; float a=fract(atan(d.x,-d.y)/TAU+.5+t); a=abs(a*2.-1.); return M(vec2(a,1.-min(length(d)/1.42,1.)),1.); } float a=(uv.x+t)*TAU; return T(.5+vec2(sin(a),-cos(a))*(1.-uv.y)*.5*min(S.x,S.y)/S); }`,
  },
  shear: {
    id: "shear",
    params: { amount: R("Amount", -100, 100, 35), period: R("Period", 25, 600, 300), mode: S("Shape", ["Curve", "Slant"]), wrap: B("Wrap around", true), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 u=uv; float t=u_motion>0.?ph*ceil(u_motion/50.):0.; u.x+=u_amount/100.*.5*(u_mode==0?sin(TAU*(P(uv).y/u_period+t)):(uv.y-.5)*2.); if(u_wrap>.5) u.x=fract(u.x); else if(u.x<0.||u.x>1.) return vec4(0); return T(u); }`,
  },
  smudge: {
    id: "smudge",
    params: { amount: R("Length", 0, 200, 80), size: R("Finger size", 5, 200, 45), angle: R("Angle", 0, 360, 20), rough: R("Swirl", 0, 100, 40), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv); float a=radians(u_angle)+(fbm(p/u_size/3.+loopv(u_motion/250.))-.5)*u_rough*.09; vec2 d=vec2(cos(a),sin(a)); float n=noise(vec2(dot(p,d)*.15,dot(p,vec2(-d.y,d.x)))/u_size*4.)*.7+.3*noise(p/3.); vec4 s=vec4(0); float w=0.; for(int i=0;i<24;i++){ float f=float(i)/23.,g=1.-f*.8; s+=M(uv-Q(d*f*n*u_amount),u_amount/30.)*g; w+=g; } return s/w; }`,
  },
  slices: {
    id: "slices",
    params: { size: R("Slice size", 4, 300, 60), amount: R("Shift", 0, 100, 30), angle: R("Angle", 0, 180, 0), order: S("Shift", ["Random", "Alternate", "Staircase"]), gap: R("Gap", 0, 20, 0), ...MOTION() },
    glsl: `vec4 fx(vec2 uv){ mat2 m=rot(radians(u_angle)); vec2 p=m*P(uv); float n=floor(p.y/u_size),k=u_order==0?h1(vec2(n,5))*2.-1.:u_order==1?mod(n,2.)*2.-1.:fract(n*.125)*2.-1.; if(u_motion>0.) k*=mix(1.,sin(TAU*(ph+h1(vec2(n,9))*.5)),u_motion/100.); p.x+=k*u_amount*3.; float f=fract(p.y/u_size)*u_size; if(min(f,u_size-f)<u_gap*.5) return vec4(0); vec2 u=Q(p*m); return T(1.-abs(mod(u,2.)-1.)); }`,
  },
  liquify: {
    id: "liquify",
    params: { amount: R("Amount", 0, 200, 70), size: R("Scale", 20, 600, 220), detail: R("Detail", 0, 100, 30), ...MOTION(40) },
    glsl: `vec4 fx(vec2 uv){ vec2 p=P(uv)/u_size,o_=loopv(u_motion/200.); vec2 q=vec2(noise(p*2.+o_),noise(p*2.+o_+31.)); vec2 r=vec2(noise(p*3.+q*4.+7.),noise(p*3.+q*4.+19.)); vec2 d=mix(q,q*.5+r,u_detail/100.)-mix(.5,.75,u_detail/100.); return T(uv+Q(d*u_amount*2.)); }`,
  },
  mirror: {
    id: "mirror",
    params: { mode: S("Mirror", ["Left to right", "Right to left", "Top to bottom", "Bottom to top", "Four ways"]), pos: R("Position", 10, 90, 50, 0.5) },
    glsl: `vec4 fx(vec2 uv){ float k=u_pos/100.; vec2 u=uv; if(u_mode==0&&u.x>k||u_mode==4&&u.x>k)u.x=2.*k-u.x; if(u_mode==1&&u.x<k)u.x=2.*k-u.x; if(u_mode==2&&u.y>k||u_mode==4&&u.y>k)u.y=2.*k-u.y; if(u_mode==3&&u.y<k)u.y=2.*k-u.y; return T(abs(1.-abs(1.-u))); }`,
  },
  motionblur: {
    id: "motionblur",
    params: { amount: R("Length", 0, 400, 90), angle: R("Angle", 0, 180, 0), curve: R("Curve", -100, 100, 0), hold: R("Keep subject", 0, 100, 0) },
    glsl: `vec4 fx(vec2 uv){ vec4 s=vec4(0); float w=0.; for(int i=0;i<48;i++){ float f=(float(i)+h1(floor(uv*res)))/48.-.5; float a=radians(u_angle)+f*u_curve/40.; s+=M(uv+Q(vec2(cos(a),sin(a))*f*u_amount),u_amount/60.); w+=1.; } return mix(s/w,T(uv),u_hold/100.*smoothstep(.55,.1,length((uv-.5)*vec2(1.1,.9)))); }`,
  },
  tiltshift: {
    id: "tiltshift",
    params: { amount: R("Blur", 0, 100, 40), band: R("Sharp band", 0, 100, 22), fade: R("Falloff", 1, 100, 35), angle: R("Angle", -90, 90, 0), vivid: R("Saturation", 50, 200, 125), ...CENTER(50, 60) },
    glsl: `vec4 fx(vec2 uv){ vec2 d=P(uv)-vec2(u_cx,u_cy)/100.*S; float t=abs((rot(radians(u_angle))*d).y)/S.y,k=smoothstep(u_band/200.,u_band/200.+u_fade/100.,t); vec4 s=blur(uv,k*u_amount); return vec4(sat3(s.rgb,u_vivid/100.),s.a); }`,
  },
  blur: {
    id: "blur",
    params: { amount: R("Radius", 0, 150, 18, 0.5), kind: S("Shape", ["Soft", "Lens", "Progressive"]), angle: R("Direction", 0, 360, 90, 1, (p) => p.kind === 2), boost: R("Highlights", 0, 100, 50, 1, (p) => p.kind === 1) },
    glsl: `vec4 fx(vec2 uv){ if(u_kind==0) return blur(uv,u_amount); if(u_kind==2){ float a=radians(u_angle); return blur(uv,u_amount*sat(dot(uv-.5,vec2(cos(a),sin(a)))+.5)); } vec4 s=vec4(0); float w=0.; for(int i=0;i<90;i++){ float f=sqrt((float(i)+.5)/90.),a=float(i)*2.39996; float k=cos(PI/6.)/cos(mod(a,PI/3.)-PI/6.); vec4 c=M(uv+Q(vec2(cos(a),sin(a))*f*k*u_amount),u_amount/7.); float g=1.+pow(lum(c.rgb),5.)*u_boost*.6; s+=c*g; w+=g; } return s/w; }`,
  },
  radialblur: {
    id: "radialblur",
    params: { kind: S("Kind", ["Zoom", "Spin"]), amount: R("Amount", 0, 100, 30), hold: R("Sharp centre", 0, 100, 15), ...CENTER() },
    glsl: `vec4 fx(vec2 uv){ vec2 c=vec2(u_cx,u_cy)/100.,d=(uv-c)*S; float r=length(d)/max(S.x,S.y)*2.,k=u_amount/100.*smoothstep(u_hold/200.,u_hold/200.+.35,r); vec4 s=vec4(0); for(int i=0;i<44;i++){ float f=(float(i)+h1(floor(uv*res)))/44.; vec2 q=u_kind==0?d*(1.-f*k*.7):rot((f-.5)*k*1.2)*d; s+=M(c+q/S,k*r*9.); } return s/44.; }`,
  },
};
