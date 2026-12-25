import { MAX_PALETTE, type Effect } from "./def";

export const VERT = `#version 300 es
out vec2 v;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); v=p; gl_Position=vec4(p*2.-1.,0,1); }`;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 v; out vec4 o;
uniform sampler2D tex, aux; uniform vec2 res; uniform float px, ph, L_op; uniform int L_blend, L_mask; uniform vec4 info;
#define TAU 6.28318531
#define PI 3.14159265
#define S (res/px)
#define sat(x) clamp(x,0.,1.)
`;

const LIB = `
vec4 T(vec2 u){ return textureLod(tex,u,0.); }
vec2 P(vec2 u){ return u*res/px; }
vec2 Q(vec2 p){ return p*px/res; }
vec4 M(vec2 u,float size){ return textureLod(tex,u,log2(max(size*px,1.))); }
float lum(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
uvec2 pcg(uvec2 q){ q=q*1664525u+1013904223u; q.x+=q.y*1664525u; q.y+=q.x*1664525u; q^=q>>16u; q.x+=q.y*1664525u; q.y+=q.x*1664525u; q^=q>>16u; return q; }
vec2 h2(vec2 p){ return vec2(pcg(uvec2(ivec2(floor(p))+100000)))/4294967295.; }
float h1(vec2 p){ return h2(p).x; }
float noise(vec2 p){ vec2 i=floor(p),f=p-i; f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+1.),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=rot(.6)*p*2.03+7.1; a*=.5; } return s/.97; }
vec2 loopv(float r){ return r*vec2(cos(TAU*ph),sin(TAU*ph)); }
vec3 hsv(vec3 c){ vec3 p=abs(fract(c.xxx+vec3(0,2./3.,1./3.))*6.-3.); return c.z*mix(vec3(1),sat(p-1.),c.y); }
vec3 spectrum(float t){ return .5+.5*cos(TAU*(t+vec3(0,.33,.67))); }
vec3 sat3(vec3 c,float s){ return max(mix(vec3(lum(c)),c,s),0.); }
vec4 blur(vec2 u,float r){ float R=r*px; if(R<.7) return T(u); float l=max(0.,log2(R/4.)); vec4 s=vec4(0); float w=0.;
  for(int i=0;i<40;i++){ float f=(float(i)+.5)/40.,a=float(i)*2.39996,g=exp(-2.5*f); s+=textureLod(tex,u+vec2(cos(a),sin(a))*sqrt(f)*R/res,l)*g; w+=g; } return s/w; }
vec2 grad(vec2 u,float r){ vec2 e=Q(vec2(r)); float l=log2(max(r*px,1.));
  #define G(x,y) lum(textureLod(tex,u+e*vec2(x,y),l).rgb)
  float a=G(-1,-1),b=G(0,-1),c=G(1,-1),d=G(-1,0),f=G(1,0),g=G(-1,1),h=G(0,1),i=G(1,1); return vec2(c+2.*f+i-a-2.*d-g,g+2.*h+i-a-2.*b-c)*.5; }
vec4 hex(vec2 p){ vec2 r=vec2(1,1.7320508),h=r*.5,a=mod(p,r)-h,b=mod(p-h,r)-h,g=dot(a,a)<dot(b,b)?a:b; return vec4(g,p-g); }
float hexd(vec2 p){ p=abs(p); return max(dot(p,vec2(.5,.8660254)),p.x); }
float box(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*sat(dot(p-a,d)/max(dot(d,d),1e-6))); }
/* Coverage of a shape whose signed distance d is in units. */
float cover(float d){ return sat(.5-d*px); }
/* x nearest, y second nearest, zw cell of nearest */
vec4 voro(vec2 p,float j){ vec2 n=floor(p); float a=9.,b=9.; vec2 id=n; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=n+vec2(x,y); float d=length(g+.5+(h2(g)-.5)*j-p); if(d<a){b=a;a=d;id=g;}else if(d<b)b=d; } return vec4(a,b,id); }
float b2(vec2 a){ a=floor(a); return fract(a.x/2.+a.y*a.y*.75); }
float b4(vec2 a){ return b2(.5*a)*.25+b2(a); }
float b8(vec2 a){ return b4(.5*a)*.25+b2(a); }
float b16(vec2 a){ return b8(.5*a)*.25+b2(a); }
`;

const TONE = `float tone(float l){ l=sat((l-.5)*(1.+u_con/100.*(u_con>0.?3.:1.))+.5+u_bri/100.); return u_inv>.5?1.-l:l; }`;
const INK = `vec4 paint(vec2 u,vec3 c,float k){ c=u_ink==1?u_inkCol:min(c*1.2+.02,1.);
  vec4 b=u_bg==0?vec4(u_bgCol,1):u_bg==1?vec4(blur(u,34.).rgb*.5,1):u_bg==2?T(u):vec4(0); return mix(b,vec4(c,1),sat(k)); }`;
const MOTION = `float drift(vec2 id){ return u_motion<=0.?0.:u_motion/100.*.4*sin(TAU*(ph+noise(id*.09)*2.)); }`;
const PALETTE = `vec3 ramp(float t){ t=sat(t)*float(u_pal_n-1); int i=min(int(t),u_pal_n-2); return u_pal_n<2?u_pal[0]:mix(u_pal[i],u_pal[i+1],t-float(i)); }`;

const MAIN = `
vec3 mixmode(vec3 b,vec3 c){
  if(L_blend==1) return b*c; if(L_blend==2) return 1.-(1.-b)*(1.-c);
  if(L_blend==3) return mix(2.*b*c,1.-2.*(1.-b)*(1.-c),step(.5,b));
  if(L_blend==4) return mix(b-(1.-2.*c)*b*(1.-b),b+(2.*c-1.)*(sqrt(b)-b),step(.5,c));
  if(L_blend==5) return max(b,c); if(L_blend==6) return min(b,c); if(L_blend==7) return b+c; if(L_blend==8) return abs(b-c);
  if(L_blend==9) return sat(c+lum(b)-lum(c)); if(L_blend==10) return sat(b+lum(c)-lum(b)); return c; }
void main(){
  vec4 b=T(v),c=fx(v); c.a=sat(c.a); c.rgb=clamp(c.rgb,0.,c.a);
  if(L_blend>0) c.rgb=mix(c.rgb,min(max(mixmode(b.rgb,c.rgb),0.),c.a),b.a);
  float m=L_op;
  if(L_mask>0){ float l=lum(b.rgb),r=length((v-.5)*vec2(1.2,1.2));
    m*=L_mask==1?1.-smoothstep(.3,.45,l):L_mask==2?smoothstep(.2,.35,l)*(1.-smoothstep(.65,.8,l)):L_mask==3?smoothstep(.5,.65,l):L_mask==4?1.-smoothstep(.32,.42,r):L_mask==5?smoothstep(.32,.42,r):L_mask==6?step(v.x,.5):step(.5,v.x); }
  o=mix(b,c,m); }`;

export const BLENDS = ["Normal", "Multiply", "Screen", "Overlay", "Soft light", "Lighten", "Darken", "Add", "Difference", "Colour", "Luminosity"];
export const MASKS = ["Everywhere", "Shadows", "Midtones", "Highlights", "Centre", "Edges of frame", "Left half", "Right half"];

export function fragment(fx: Effect): string {
  const uniforms = Object.entries(fx.params).map(([key, p]) => {
    if (p.type === "range" || p.type === "bool") return `uniform float u_${key};`;
    if (p.type === "select") return `uniform int u_${key};`;
    if (p.type === "color") return `uniform vec3 u_${key};`;
    if (p.type === "palette") return `uniform vec3 u_${key}[${MAX_PALETTE}]; uniform int u_${key}_n; uniform float u_${key}_s;`;
    return "";
  });
  const has = (key: string) => key in fx.params;
  return [
    HEAD, uniforms.join("\n"), LIB,
    has("con") && has("inv") ? TONE : "",
    has("bgCol") && has("inkCol") ? INK : "",
    has("motion") ? MOTION : "",
    has("pal") ? PALETTE : "",
    fx.glsl, MAIN,
  ].join("\n");
}
