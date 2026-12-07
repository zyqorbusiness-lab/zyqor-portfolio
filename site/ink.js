/* Zyqor Studio portfolio - ink trail: a soft ink stroke follows the mouse or finger across the whole page. */
(function(){
  var w=window,d=document;
  /* reduced motion: the trail still draws (it is a small soft glow, nothing flashes) but it does not drift and fades faster */
  var calm=!!(w.matchMedia&&w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var cv=d.createElement('canvas'); cv.className='ink-cv'; cv.setAttribute('aria-hidden','true'); d.body.appendChild(cv);
  var cx=cv.getContext('2d'); if(!cx) return;
  var W=0,H=0,dpr=1,blobs=[],run=false,lx=null,ly=null,hue=0,root=d.documentElement,ldOn=!!d.getElementById('ld');
  var PAL=[[217,181,106],[181,131,47],[31,108,97],[217,181,106]];
  function size(){ dpr=Math.min(w.devicePixelRatio||1,1.5); W=w.innerWidth; H=w.innerHeight; cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); cx.setTransform(dpr,0,0,dpr,0,0); }
  size(); w.addEventListener('resize',size);
  function add(x,y,v){
    var c=PAL[(hue++>>1)%PAL.length];
    blobs.push({x:x,y:y,r:20+Math.min(v,40)*.8,g:1.5+Math.random()*1.4,t:0,life:(900+Math.random()*500)*(calm?.6:1),c:c,dx:calm?0:(Math.random()-.5)*.35,dy:calm?0:(Math.random()-.5)*.35});
    if(blobs.length>130) blobs.shift();
    if(!run){ run=true; requestAnimationFrame(frame); }
  }
  function move(x,y){
    if(lx===null){ lx=x; ly=y; add(x,y,0); return; }
    var dx=x-lx,dy=y-ly,dist=Math.sqrt(dx*dx+dy*dy);
    if(dist<7) return;
    var n=Math.min(Math.ceil(dist/9),8);
    for(var i=1;i<=n;i++) add(lx+dx*i/n,ly+dy*i/n,dist/n*2);
    lx=x; ly=y;
  }
  function splash(x,y){ add(x,y,12); }
  var gp=0,gx=0,gy=0;
  function glow(x,y){ gx=x; gy=y; if(ldOn&&!gp){ gp=1; requestAnimationFrame(function(){ gp=0; var l=d.getElementById('ld'); if(!l){ ldOn=false; return; } l.style.setProperty('--lx',gx+'px'); l.style.setProperty('--ly',gy+'px'); }); } }
  w.addEventListener('pointermove',function(e){ if(e.pointerType==='touch') return; move(e.clientX,e.clientY); glow(e.clientX,e.clientY); },{passive:true});
  w.addEventListener('pointerdown',function(e){ if(e.pointerType!=='touch') splash(e.clientX,e.clientY); },{passive:true});
  d.addEventListener('pointerleave',function(){ lx=null; });
  w.addEventListener('touchstart',function(e){ var t=e.touches[0]; if(!t) return; lx=null; move(t.clientX,t.clientY); glow(t.clientX,t.clientY); },{passive:true});
  w.addEventListener('touchmove',function(e){ var t=e.touches[0]; if(t){ move(t.clientX,t.clientY); glow(t.clientX,t.clientY); } },{passive:true});
  w.addEventListener('touchend',function(){ lx=null; },{passive:true});
  var last=0;
  function frame(ts){
    var dt=Math.min(ts-(last||ts),50); last=ts; cx.clearRect(0,0,W,H);
    for(var i=blobs.length-1;i>=0;i--){
      var b=blobs[i]; b.t+=dt; var p=b.t/b.life;
      if(p>=1){ blobs.splice(i,1); continue; }
      b.x+=b.dx; b.y+=b.dy;
      var r=b.r*(1+b.g*p*.55), a=.42*Math.pow(1-p,1.6), c=b.c;
      var g=cx.createRadialGradient(b.x,b.y,0,b.x,b.y,r);
      g.addColorStop(0,'rgba('+c[0]+','+c[1]+','+c[2]+','+a+')'); g.addColorStop(.55,'rgba('+c[0]+','+c[1]+','+c[2]+','+(a*.55)+')'); g.addColorStop(1,'rgba('+c[0]+','+c[1]+','+c[2]+',0)');
      cx.fillStyle=g; cx.beginPath(); cx.arc(b.x,b.y,r,0,6.2832); cx.fill();
    }
    if(blobs.length&&!d.hidden) requestAnimationFrame(frame); else { run=false; last=0; }
  }
})();
