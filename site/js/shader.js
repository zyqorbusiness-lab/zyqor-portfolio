// Liquid jelly renderer: one raymarched body, loose droplets, goo strands and the background.
export const PARTS = 12, DROPS = 18, STRANDS = 6;

export const vertexShader = /* glsl */`
void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const fragmentShader = /* glsl */`
precision highp float;
#define PARTS ${PARTS}
#define DROPS ${DROPS}
#define STRANDS ${STRANDS}
uniform vec2 uRes, uCenter, uSquash, uWipeAt, uPull, uGrab;
uniform float uTime, uScale, uK, uWob, uYaw, uPitch, uWipe, uStrandR, uBound, uWordA, uWordY, uWordScale;
uniform vec3 uBg, uBgNext;
uniform vec4 uA[PARTS], uB[PARTS], uC[PARTS];   // pos+radius, halfsize+angle, colour+ring
uniform vec4 uD[DROPS]; uniform vec3 uDC[DROPS]; // droplets: pos+radius
uniform vec4 uS[STRANDS];                        // strands: start.xy end.xy
uniform vec4 uFace;                              // x, y, size, visible
uniform vec4 uEye;                               // open, lookX, lookY, mouthOpen
uniform sampler2D uWord;
uniform vec2 uGaze;                              // what every small face is looking at
uniform float uHappy, uPaneOn, uPaneR, uPaneWob;
uniform vec4 uPane;                              // glass slab: centre.xy, half size.zw

float smin(float a, float b, float k){
  float h = clamp(0.5 + 0.5*(b-a)/k, 0.0, 1.0);
  return mix(b, a, h) - k*h*(1.0-h);
}
vec3 toLocal(vec3 p){
  p.xy -= uCenter; p /= uScale;
  float c = cos(uYaw), s = sin(uYaw);   p.xz = mat2(c,-s,s,c)*p.xz;
  c = cos(uPitch); s = sin(uPitch);     p.yz = mat2(c,-s,s,c)*p.yz;
  vec2 g = p.xy - uGrab;
  p.xy -= uPull * exp(-dot(g,g)*0.55);
  p.xy /= uSquash;
  p.x += sin(p.y*2.6 + uTime*5.0)*0.07*uWob;
  p.y += sin(p.x*3.1 + uTime*4.3)*0.06*uWob;
  return p;
}
float partDist(vec3 q, int i){
  vec3 p = q - uA[i].xyz;
  float a = uB[i].w, c = cos(a), s = sin(a);
  p.xy = mat2(c,-s,s,c)*p.xy;
  vec3 e = max(abs(p) - uB[i].xyz, 0.0);
  float ring = uC[i].w;
  if(ring > 0.001) return length(vec2(length(e.xy) - ring, e.z)) - uA[i].w;
  return length(e) - uA[i].w;
}
float bodyDist(vec3 p){
  vec3 q = toLocal(p);
  float d = 1e3;
  for(int i=0;i<PARTS;i++){
    if(uA[i].w < 0.02) continue;
    d = smin(d, partDist(q,i), uK);
  }
  return d * uScale * min(uSquash.x, uSquash.y);
}
float segDist(vec3 p, vec2 a, vec2 b){
  vec3 pa = p - vec3(a,0.0), ba = vec3(b-a,0.0);
  float h = clamp(dot(pa,ba)/max(dot(ba,ba),1e-4), 0.0, 1.0);
  // thinner in the middle, like stretched jelly
  return length(pa - ba*h) - uStrandR*(1.0 - 0.6*sin(h*3.14159));
}
float map(vec3 p){
  float d = bodyDist(p);
  if(uStrandR > 0.01) for(int i=0;i<STRANDS;i++) d = smin(d, segDist(p,uS[i].xy,uS[i].zw), 0.3);
  for(int i=0;i<DROPS;i++){
    if(uD[i].w < 0.01) continue;
    d = smin(d, length(p - uD[i].xyz) - uD[i].w, 0.22);
  }
  return d;
}
vec3 normalAt(vec3 p){
  vec2 e = vec2(1.0,-1.0)*0.012;
  return normalize(e.xyy*map(p+e.xyy) + e.yyx*map(p+e.yyx) + e.yxy*map(p+e.yxy) + e.xxx*map(p+e.xxx));
}
vec3 colourAt(vec3 p){
  vec3 q = toLocal(p);
  vec3 col = vec3(0.0); float total = 0.0;
  for(int i=0;i<PARTS;i++){
    if(uA[i].w < 0.02) continue;
    float w = exp(-max(partDist(q,i),-0.02)*22.0) * (i==0 ? 1.0 : 1.6);
    col += uC[i].rgb*w; total += w;
  }
  float bd = bodyDist(p);
  float bw = exp(-max(bd,0.0)*14.0);
  col = total > 1e-5 ? col/total : uC[0].rgb;
  col *= bw; total = bw;
  for(int i=0;i<DROPS;i++){
    if(uD[i].w < 0.01) continue;
    float w = exp(-max(length(p-uD[i].xyz)-uD[i].w,0.0)*14.0);
    col += uDC[i]*w; total += w;
  }
  return total > 1e-4 ? col/total : uC[0].rgb;
}
vec3 background(vec2 p){
  float aa = 14.0/uRes.y;
  vec2 d = p - uWipeAt;
  float a = atan(d.y,d.x);
  float edge = uWipe*(1.0 + 0.09*sin(a*5.0+uTime*7.0) + 0.05*sin(a*9.0-uTime*5.0));
  vec3 col = mix(uBg, uBgNext, uWipe > 0.0 ? smoothstep(edge+aa, edge-aa, length(d)) : 0.0);
  vec2 wsize = vec2(24.0, 6.0)*uWordScale;
  vec2 w = (p - vec2(0.0,uWordY))/wsize + 0.5;
  w.y += sin(w.x*9.0 + uTime*1.6)*0.012;
  if(uWordA > 0.0 && all(greaterThan(w,vec2(0.0))) && all(lessThan(w,vec2(1.0))))
    col = mix(col, vec3(1.0), texture2D(uWord, w).a * uWordA);
  return col;
}
void eyes(inout vec3 col, vec2 f, vec2 look, float open, float mouth, float alpha){
  vec3 ink = vec3(0.09,0.02,0.14);
  float aa = 0.035;
  for(float s=-1.0; s<2.0; s+=2.0){
    vec2 e = f - vec2(0.36*s, 0.08) - look*0.11;
    float m = 1.0 - smoothstep(1.0-aa*5.0, 1.0, length(e/vec2(0.135, 0.19*max(open,0.08))));
    // happy eyes close into two little arches
    float arc = (1.0 - smoothstep(0.03, 0.055, abs(length(e + vec2(0.0,0.06)) - 0.13))) * smoothstep(-0.03, 0.01, e.y);
    col = mix(col, ink, mix(m, arc, uHappy)*alpha);
    float hi = 1.0 - smoothstep(0.038,0.055,length(e - (vec2(0.04,0.07) - look*0.025)*open));
    float hi2 = 1.0 - smoothstep(0.016,0.028,length(e + vec2(0.05,0.07)*open));
    col = mix(col, vec3(1.0), max(hi,hi2)*alpha*step(0.4,open)*(1.0-uHappy));
    float cheek = exp(-dot(f-vec2(0.68*s,-0.16), f-vec2(0.68*s,-0.16))*40.0);
    col = mix(col, vec3(1.0,0.55,0.65), cheek*0.55*alpha);
  }
  vec2 m = f - vec2(0.0,-0.2) - look*0.07;
  float smile = 1.0 - smoothstep(0.022,0.045, abs(length(m - vec2(0.0,0.09)) - 0.14));
  smile *= smoothstep(-0.0,-0.04, m.y);
  float o = 1.0 - smoothstep(0.85,1.0, length((m+vec2(0.0,0.03))/vec2(0.13, 0.04+0.11*mouth)));
  col = mix(col, ink, mix(smile, o, step(0.15,mouth))*alpha);
}
vec3 shade(vec3 p, vec3 rd, vec2 sp){
  vec3 n = normalAt(p);
  vec3 base = colourAt(p);
  float thick = clamp(-map(p - n*0.55*uScale)*1.8, 0.0, 1.0);
  vec3 through = background(sp - n.xy*1.1) * (base*1.15 + 0.06);
  vec3 col = mix(through, base*mix(1.08,0.86,thick), 0.55 + 0.4*thick);
  vec3 L = normalize(vec3(-0.5,0.75,0.55));
  float dif = dot(n,L);
  col *= 0.82 + 0.26*smoothstep(-0.4,1.0,dif);
  // light that passed through the jelly collects at the far side
  col += (base*0.75+0.12) * pow(clamp(dot(n, normalize(vec3(0.35,-0.85,0.3))),0.0,1.0), 3.0) * 0.55;
  float fres = pow(1.0 - clamp(dot(n,-rd),0.0,1.0), 2.6);
  col = mix(col, base*0.55 + 0.5, fres*0.62);
  vec3 r = reflect(rd,n);
  col += smoothstep(0.935,0.975, dot(r,L)) * 0.95;
  col += smoothstep(0.988,0.996, dot(r, normalize(vec3(0.6,0.2,0.75)))) * 0.8;
  float strip = smoothstep(0.55,0.62,r.y) * smoothstep(0.86,0.76,r.y) * smoothstep(0.05,0.2,r.x) * smoothstep(0.75,0.55,r.x);
  col += strip*0.4;
  // faces
  vec3 q = toLocal(p);
  if(uFace.w > 0.01 && q.z > 0.0 && bodyDist(p) < 0.1)
    eyes(col, (q.xy - uFace.xy)/uFace.z, uEye.yz, uEye.x, uEye.w, uFace.w);
  for(int i=0;i<STRANDS;i++){
    if(uD[i].w < 0.34) continue;
    vec2 f = (p.xy - uD[i].xy)/(uD[i].w*1.15);
    if(dot(f,f) < 1.0 && p.z > uD[i].z){
      vec2 to = uGaze - uD[i].xy;
      eyes(col, f, to/length(vec3(to, 2.2)), max(uEye.x, 0.9), 0.0, 1.0);
    }
  }
  return col;
}
vec3 scene(vec2 sp){
  float px = 10.0/uRes.y;
  vec3 col = background(sp);
  if(length(sp - uCenter) < uBound){
    // soft coloured shadow cast behind the body
    float sh = map(vec3(sp + vec2(-0.45,0.75), 0.0));
    col *= mix(vec3(1.0), uC[0].rgb*0.45+0.5, (1.0-smoothstep(-0.3,0.8,sh))*0.55);
    vec3 ro = vec3(0.0,0.0,18.0);
    vec3 rd = normalize(vec3(sp,0.0) - ro);
    float t = 10.0, best = 1e3, bestT = 10.0;
    bool hit = false;
    for(int i=0;i<56;i++){
      float d = map(ro + rd*t);
      if(d < best){ best = d; bestT = t; }
      if(d < 0.006){ hit = true; break; }
      t += d*0.85;
      if(t > 26.0) break;
    }
    float alpha = hit ? 1.0 : 1.0 - smoothstep(0.006, px*1.6, best);
    if(alpha > 0.01) col = mix(col, shade(ro + rd*(hit ? t : bestT), rd, sp), alpha);
  }
  return col;
}
float paneDist(vec2 p){
  vec2 q = abs(p - uPane.xy) - uPane.zw + uPaneR;
  float d = length(max(q,0.0)) + min(max(q.x,q.y),0.0) - uPaneR;
  float a = atan(p.y - uPane.y, p.x - uPane.x);
  return d + uPaneWob*0.11*sin(a*6.0 + uTime*11.0);
}
void main(){
  vec2 sp = (gl_FragCoord.xy - 0.5*uRes)/uRes.y*10.0;
  if(uPaneOn < 0.01){ gl_FragColor = vec4(scene(sp), 1.0); return; }
  float d = paneDist(sp), bez = 0.55;
  vec2 e = vec2(0.02, 0.0);
  vec2 n = normalize(vec2(paneDist(sp+e.xy) - paneDist(sp-e.xy), paneDist(sp+e.yx) - paneDist(sp-e.yx)) + 1e-5);
  float inside = smoothstep(0.015, -0.015, d);
  float edge = inside * pow(1.0 - clamp(-d/bez, 0.0, 1.0), 2.0);
  // the thick rim bends what is behind it, the middle magnifies a touch
  vec2 q = mix(sp, uPane.xy + (sp - uPane.xy)*0.94, inside) - n*edge*0.85;
  vec3 col = scene(q);
  // colour splits slightly in the rim, like real glass
  col.r = mix(col.r, background(q - n*edge*0.3).r, edge*0.5);
  col.b = mix(col.b, background(q + n*edge*0.3).b, edge*0.5);
  vec3 glass = mix(col, vec3(0.13,0.04,0.24), 0.48*(1.0 - edge)) + 0.035;
  float lit = max(dot(n, normalize(vec2(-0.45,0.9))), 0.0), back = max(dot(n, normalize(vec2(0.5,-0.85))), 0.0);
  float rim = smoothstep(-0.11, -0.01, d);
  glass += rim*(0.18 + 0.75*pow(lit,3.0) + 0.4*pow(back,4.0)) + edge*edge*0.16;
  glass += 0.09*smoothstep(0.55, 0.0, abs((sp.x - uPane.x)*0.55 + (sp.y - uPane.y) - uPane.w*0.55))*(1.0-edge);
  vec3 outside = col * (1.0 - 0.3*exp(-max(d,0.0)*2.4)*(1.0 - inside));
  gl_FragColor = vec4(mix(col, mix(outside, glass, inside), uPaneOn), 1.0);
}`;
