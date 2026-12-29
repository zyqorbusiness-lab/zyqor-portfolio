// Liquid jelly renderer: one raymarched body, loose droplets, goo strands and the background.
export const PARTS = 12, DROPS = 24, STRANDS = 6;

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
uniform float uHappy, uSad, uLove;
uniform vec3 uPoke;                              // pointer x, y, strength
uniform float uShape[STRANDS];                   // 0: a ball, 1: its own shape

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
/* the six little ones can each become something: window, phone, cube, pad, star, rocket */
float sdBox3(vec3 p, vec3 b, float r){
  vec3 q = abs(p) - b + r;
  return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0) - r;
}
float sdStar(vec2 p, float r, float rf){
  const vec2 k1 = vec2(0.809016994375,-0.587785252292);
  const vec2 k2 = vec2(-0.809016994375,-0.587785252292);
  p.x = abs(p.x);
  p -= 2.0*max(dot(k1,p),0.0)*k1;
  p -= 2.0*max(dot(k2,p),0.0)*k2;
  p.x = abs(p.x); p.y -= r;
  vec2 ba = rf*vec2(-k1.y,k1.x) - vec2(0,1);
  float h = clamp(dot(p,ba)/dot(ba,ba), 0.0, r);
  return length(p-ba*h) * sign(p.y*ba.x - p.x*ba.y);
}
vec3 shapeSpace(vec3 p, int i){
  float fi = float(i);
  float a = sin(uTime*2.6 + fi*1.7)*0.14, c = cos(a), s = sin(a);
  p.xy = mat2(c,-s,s,c)*p.xy;
  a = sin(uTime*1.9 + fi)*(i == 2 ? 0.75 : 0.3); c = cos(a); s = sin(a);
  p.xz = mat2(c,-s,s,c)*p.xz;
  if(i == 2){ a = 0.34; c = cos(a); s = sin(a); p.yz = mat2(c,-s,s,c)*p.yz; }
  return p;
}
float shapeDist(vec3 p, int i){
  if(i == 0) return sdBox3(p, vec3(1.3,1.0,0.42), 0.32);
  if(i == 1) return sdBox3(p, vec3(0.78,1.32,0.4), 0.34);
  if(i == 2) return sdBox3(p, vec3(0.92), 0.24);
  if(i == 3){
    float d = sdBox3(p - vec3(0.0,0.14,0.0), vec3(0.95,0.58,0.4), 0.34);
    d = smin(d, length(p - vec3(-0.85,-0.28,0.0)) - 0.62, 0.3);
    return smin(d, length(p - vec3(0.85,-0.28,0.0)) - 0.62, 0.3);
  }
  if(i == 4){
    vec2 w = vec2(sdStar(p.xy, 1.28, 0.54) - 0.14, abs(p.z) - 0.16);
    return min(max(w.x,w.y),0.0) + length(max(w,0.0)) - 0.2;
  }
  vec3 q = p; q.y -= clamp(q.y, -0.42, 0.4);
  float d = length(q) - 0.74;
  d = smin(d, length(p - vec3(0.0,1.22,0.0)) - 0.24, 0.55);
  d = smin(d, length(p - vec3(-0.78,-0.92,0.0)) - 0.3, 0.34);
  return smin(d, length(p - vec3(0.78,-0.92,0.0)) - 0.3, 0.34);
}
float satDist(vec3 p, int i){
  vec3 o = p - uD[i].xyz;
  float r = uD[i].w, ball = length(o) - r;
  if(uShape[i] < 0.005) return ball;
  return mix(ball, shapeDist(shapeSpace(o/r, i), i)*r, uShape[i]);
}
float spot(vec2 p, vec2 at, float r){ return 1.0 - smoothstep(r - 0.04, r + 0.02, length(p - at)); }
/* the little details that make each shape readable */
vec3 shapeColour(vec3 c, vec3 p, int i){
  vec3 q = shapeSpace((p - uD[i].xyz)/uD[i].w, i);
  vec3 d = c;
  if(i == 0){
    d = mix(d, vec3(0.8,0.89,1.0), smoothstep(0.46,0.52,q.y));
    d = mix(d, vec3(1.0,0.35,0.48), spot(q.xy, vec2(-0.93,0.74), 0.11));
    d = mix(d, vec3(1.0,0.82,0.24), spot(q.xy, vec2(-0.64,0.74), 0.11));
    d = mix(d, vec3(0.24,0.86,0.52), spot(q.xy, vec2(-0.35,0.74), 0.11));
  } else if(i == 1){
    d = mix(d, vec3(0.85,1.0,0.91), max(spot(q.xy*vec2(0.3,1.0), vec2(0.0,1.04), 0.1), spot(q.xy, vec2(0.0,-0.98), 0.15)));
  } else if(i == 3){
    vec2 k = abs(q.xy - vec2(-0.86,-0.2));
    float cross = step(k.x,0.09)*step(k.y,0.27) + step(k.y,0.09)*step(k.x,0.27);
    d = mix(d, vec3(1.0,0.95,0.85), min(cross,1.0));
    d = mix(d, vec3(1.0,0.95,0.0), spot(q.xy, vec2(0.76,-0.36), 0.15));
    d = mix(d, vec3(1.0,0.18,0.43), spot(q.xy, vec2(1.06,-0.04), 0.15));
  } else if(i == 5){
    d = mix(d, vec3(1.0,0.82,0.24), max(spot(q.xy, vec2(-0.82,-0.95), 0.4), spot(q.xy, vec2(0.82,-0.95), 0.4)));
  }
  return mix(c, d, clamp(uShape[i],0.0,1.0));
}
float map(vec3 p){
  float d = bodyDist(p);
  if(uStrandR > 0.01) for(int i=0;i<STRANDS;i++) d = smin(d, segDist(p,uS[i].xy,uS[i].zw), 0.3);
  for(int i=0;i<DROPS;i++){
    if(uD[i].w < 0.01) continue;
    float one = i < STRANDS ? satDist(p, i) : length(p - uD[i].xyz) - uD[i].w;
    d = smin(d, one, 0.22);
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
    float off = i < STRANDS ? satDist(p, i) : length(p - uD[i].xyz) - uD[i].w;
    float w = exp(-max(off,0.0)*14.0);
    vec3 own = uDC[i];
    if(i < STRANDS && uShape[i] > 0.005 && w > 0.01) own = shapeColour(own, p, i);
    col += own*w; total += w;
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
  vec2 away = p - uPoke.xy;
  float near = exp(-dot(away,away)*0.42)*uPoke.z;
  vec2 bent = p - away*near*0.28 + vec2(sin(away.y*4.5 + uTime*9.0), cos(away.x*4.5 + uTime*8.0))*0.05*near;
  vec2 w = (bent - vec2(0.0,uWordY))/wsize + 0.5;
  w.y += sin(w.x*9.0 + uTime*1.6)*0.012;
  if(uWordA > 0.0 && all(greaterThan(w,vec2(0.0))) && all(lessThan(w,vec2(1.0))))
    col = mix(col, vec3(1.0), texture2D(uWord, w).a * uWordA);
  return col;
}
float line(vec2 p, vec2 a, vec2 b){
  vec2 pa = p - a, ba = b - a;
  return length(pa - ba*clamp(dot(pa,ba)/dot(ba,ba), 0.0, 1.0));
}
void eyes(inout vec3 col, vec2 f, vec2 look, float open, float mouth, float alpha){
  vec3 ink = vec3(0.09,0.02,0.14);
  float aa = 0.035;
  look = mix(look, vec2(look.x*0.4, -0.55), uSad);
  for(float s=-1.0; s<2.0; s+=2.0){
    vec2 e = f - vec2(0.36*s, 0.08) - look*0.11;
    float big = 1.0 + 0.12*uSad;
    float m = 1.0 - smoothstep(1.0-aa*5.0, 1.0, length(e/(vec2(0.135, 0.19*max(open,0.08))*big)));
    // happy eyes close into two little arches, sad ones droop under a slanted lid
    float arc = (1.0 - smoothstep(0.03, 0.055, abs(length(e + vec2(0.0,0.06)) - 0.13))) * smoothstep(-0.03, 0.01, e.y);
    float lid = smoothstep(0.02, -0.02, e.y - 0.12 + e.x*s*0.75);
    m *= mix(1.0, lid, uSad);
    float open2 = mix(m, arc, uHappy);
    // heart eyes
    vec2 hp = (e - vec2(0.0,-0.015))/(0.165 + 0.02*sin(uTime*11.0));
    float base = dot(hp,hp) - 1.0;
    float heart = 1.0 - smoothstep(-0.06, 0.06, base*base*base - hp.x*hp.x*hp.y*hp.y*hp.y);
    col = mix(col, ink, mix(open2, heart, uLove)*alpha);
    col = mix(col, vec3(1.0), (1.0 - smoothstep(0.03,0.045,length(e - vec2(-0.06,0.035))))*uLove*heart*alpha);
    float hi = (1.0 - smoothstep(0.038,0.055,length(e - (vec2(0.04,0.07) - look*0.025)*open)))*(1.0-uLove);
    float hi2 = (1.0 - smoothstep(0.016,0.028,length(e + vec2(0.05,0.07)*open)))*(1.0-uLove);
    float wet = 1.0 - smoothstep(0.03,0.05,length(e - vec2(-0.04*s,-0.09)));
    col = mix(col, vec3(1.0), max(max(hi,hi2), wet*uSad)*alpha*step(0.4,open)*(1.0-uHappy)*m);
    // worried brows: the inner ends rise
    float brow = 1.0 - smoothstep(0.022, 0.042, line(f - look*0.08, vec2(0.17*s, 0.45), vec2(0.55*s, 0.31)));
    col = mix(col, ink, brow*uSad*alpha);
    // a tear that keeps rolling down
    float roll = fract(uTime*0.55 + 0.27*s);
    vec2 t = f - vec2(0.5*s, -0.1 - roll*0.55);
    t.x *= 1.0 + max(t.y, 0.0)*9.0;
    float tear = 1.0 - smoothstep(0.055, 0.075, length(t));
    col = mix(col, vec3(0.55,0.82,1.0), tear*uSad*alpha*smoothstep(0.0,0.12,roll)*smoothstep(1.0,0.75,roll));
    col = mix(col, vec3(1.0), (1.0 - smoothstep(0.012,0.022,length(t - vec2(-0.018,0.018))))*uSad*alpha*tear);
    float cheek = exp(-dot(f-vec2(0.68*s,-0.16), f-vec2(0.68*s,-0.16))*40.0);
    col = mix(col, vec3(1.0,0.55,0.65), cheek*(0.55 + 0.4*uHappy)*(1.0-uSad)*alpha);
  }
  vec2 m = f - vec2(0.0,-0.2) - look*0.07;
  float smile = 1.0 - smoothstep(0.022,0.045, abs(length(m - vec2(0.0,0.09)) - 0.14));
  smile *= smoothstep(-0.0,-0.04, m.y);
  float o = 1.0 - smoothstep(0.85,1.0, length((m+vec2(0.0,0.03))/vec2(0.13, 0.04+0.11*mouth)));
  float shape = mix(smile, o, step(0.15,mouth));
  // a wide open laugh with a tongue
  vec2 g = m - vec2(0.0,0.03);
  float grin = smoothstep(0.012,-0.012, max(length(g/vec2(1.0,1.05)) - 0.22, g.y));
  float laugh = uHappy*step(0.15,mouth);
  shape = mix(shape, grin, laugh);
  // and an upside-down smile
  vec2 d = m + vec2(0.0,0.14);
  float frown = (1.0 - smoothstep(0.022,0.045, abs(length(d) - 0.14))) * smoothstep(0.05, 0.09, d.y);
  shape = mix(shape, frown, step(0.5,uSad));
  col = mix(col, ink, shape*alpha);
  float tongue = 1.0 - smoothstep(0.85,1.0, length((g - vec2(0.0,-0.19))/vec2(0.13,0.08)));
  col = mix(col, vec3(1.0,0.45,0.55), tongue*grin*laugh*alpha);
}
vec3 shade(vec3 p, vec3 rd, vec2 sp){
  vec3 n = normalAt(p);
  vec3 base = colourAt(p);
  base = mix(base, vec3(dot(base, vec3(0.3,0.5,0.2)))*vec3(0.72,0.86,1.25) + 0.06, uSad*0.6);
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
    if(uD[i].w < 0.34 || dot(uDC[i], vec3(1.0)) < 0.6) continue;   // no face on the black goo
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
  // the shadow falls a little down and to the right, so it has its own, wider, region:
  // testing only the body's region cut it off into pale discs
  vec2 so = sp + vec2(-0.18,0.36);
  bool near = length(sp - uCenter) < uBound;
  bool shadowed = length(so - uCenter) < uBound + 0.9;
  for(int i=0;i<DROPS;i++){
    float r = uD[i].w;
    if(r <= 0.01) continue;
    float reach = i < STRANDS ? r*2.0 : r;
    if(length(sp - uD[i].xy) < reach + 0.45) near = true;
    if(length(so - uD[i].xy) < reach + 1.1) shadowed = true;
  }
  if(shadowed){
    float sh = map(vec3(so, 0.0));
    col *= mix(vec3(1.0), uC[0].rgb*0.45+0.55, (1.0-smoothstep(-0.12,0.5,sh))*0.22);
  }
  if(near){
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
void main(){
  vec2 sp = (gl_FragCoord.xy - 0.5*uRes)/uRes.y*10.0;
  gl_FragColor = vec4(scene(sp), 1.0);
}`;
