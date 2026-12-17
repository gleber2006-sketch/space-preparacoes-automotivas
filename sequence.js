'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const section = $('.sequence'), stage = $('.stage'), visual = $('.visual');
  const canvas = $('#engine'), ctx = canvas.getContext('2d', {alpha:true});
  const loader = $('#videoPreloader'), reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width:760px), (max-width:950px) and (max-height:500px) and (orientation:landscape), (min-width:761px) and (max-width:1024px) and (orientation:portrait)');
  const COUNT = 139, DESKTOP_DURATION = 2300, MOBILE_DURATION = 2600;
  const cache = new Map(), pending = new Map();
  let bytes, pack, index = 0, ready = false, playing = false, raf = 0;
  let width = 1, height = 1, wheelCaptured = false, wheelTimer, touch = null;
  let playToken = 0, loading = true, queuedGesture = 0;
  const clamp = n => Math.max(0, Math.min(1,n));
  const range = () => Math.max(1, section.offsetHeight - stage.offsetHeight);
  const inRange = () => scrollY >= -2 && scrollY <= range()+3;
  const canMove = dir => ready && !reduce.matches && inRange() && (dir > 0 ? index < COUNT-1 : index > 0);

  function progress(p, label) {
    const n = Math.round(clamp(p)*100);
    $('#loadPercent').textContent = n+'%';
    $('#loadFill').style.width = n+'%';
    $('#tachArc').style.strokeDashoffset = String(195*(1-n/100));
    $('#tachNeedle').style.transform = 'rotate('+(-75+150*n/100)+'deg)';
    loader.setAttribute('aria-valuenow',String(n));
    if (label) $('#loadStatus').textContent = label;
  }
  function status() {
    const p=index/(COUNT-1), phase=p<.34?0:p<.72?1:2;
    $('#progress').style.width=(p*100)+'%';
    $('#percent').textContent=String(Math.round(p*100)).padStart(3,'0')+'%';
    $('#phase').textContent=['01 / MOTOR COMPLETO','02 / DESMONTAGEM EM CURSO','03 / VISTA EXPLODIDA'][phase];
    $('#partTitle').textContent=['V8 / SISTEMA INTEGRADO','CABEÇOTE / COMANDO / ADMISSÃO','VISTA EXPLODIDA / COMPONENTES'][phase];
    $('#partDetail').textContent=['Precisão que conecta cada componente.','A engenharia se revela peça por peça.','Um conjunto. Cada detalhe importa.'][phase];
  }
  function draw() {
    const im=cache.get(index);
    if (!im || !ctx) return;
    const iw=im.width||im.naturalWidth, ih=im.height||im.naturalHeight;
    const mobile=phone.matches;
    // Fit the complete frame and fill wide screens with the workshop background.
    const scale=Math.min(width/iw,height/ih);
    const dw=iw*scale, dh=ih*scale;
    const x=(width-dw)/2;
    // Center the artwork in its space on phones; keep the desktop anchor.
    const y=mobile?(height-dh)*.5:0;
    ctx.clearRect(0,0,width,height);
    if(!mobile && x>.5) {
      // Continue the outer workshop scenery into the side gutters. The full
      // central frame remains at one uniform scale, with no engine cropping.
      const sw=Math.min(iw*.08,x/scale), edge=sw*scale;
      for(let n=0;n<Math.ceil(x/edge);n++) {
        const l=x-n*edge, r=x+dw+n*edge;
        if(n%2===0) {
          ctx.save();ctx.translate(l,y);ctx.scale(-1,1);
          ctx.drawImage(im,0,0,sw,ih,0,0,edge,dh);ctx.restore();
          ctx.save();ctx.translate(r+edge,y);ctx.scale(-1,1);
          ctx.drawImage(im,iw-sw,0,sw,ih,0,0,edge,dh);ctx.restore();
        } else {
          ctx.drawImage(im,0,0,sw,ih,l-edge,y,edge,dh);
          ctx.drawImage(im,iw-sw,0,sw,ih,r,y,edge,dh);
        }
      }
    }
    ctx.drawImage(im,x,y,dw,dh);
    if(!mobile && dh<height) {
      // Blend only the floor at the lower edge into the hero background.
      const fade=ctx.createLinearGradient(0,dh*.93,0,dh);
      fade.addColorStop(0,'rgba(9,12,14,0)');fade.addColorStop(1,'rgba(9,12,14,1)');
      ctx.fillStyle=fade;ctx.fillRect(0,dh*.93,width,dh*.07);
    }
    visual.classList.add('ready');status();
  }
  function resize() {
    const rect=visual.getBoundingClientRect(), dpr=Math.min(devicePixelRatio||1,2);
    width=rect.width;height=rect.height;
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    if(ctx){ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';}
    draw();
  }
  async function decode(blob) {
    if(typeof createImageBitmap==='function') {try{return await createImageBitmap(blob);}catch(_) {}}
    const url=URL.createObjectURL(blob), im=new Image();
    try {im.src=url;await im.decode();return im;} finally {URL.revokeObjectURL(url);}
  }
  async function image(url) {
    const r=await fetch(url,{cache:'force-cache'});if(!r.ok)throw Error('Imagem indisponível');
    return decode(await r.blob());
  }
  function evict(protectedIndex) {
    const limit=phone.matches?28:36;
    while(cache.size>limit) {
      let far=-1, distance=-1;
      for(const k of cache.keys()) {
        if(k===0 || k===COUNT-1 || k===protectedIndex || Math.abs(k-index)<=2)continue;
        if(Math.abs(k-index)>distance){far=k;distance=Math.abs(k-index);}
      }
      if(far<0)break;
      cache.get(far)?.close?.();cache.delete(far);
    }
  }
  function ensure(i) {
    if(i<0 || i>=COUNT || cache.has(i))return Promise.resolve(cache.get(i));
    if(pending.has(i))return pending.get(i);
    if(!pack || !bytes || !pack.entries[i])return Promise.reject(Error('Quadro indisponível'));
    const [offset,length]=pack.entries[i];
    const p=decode(new Blob([bytes.slice(offset,offset+length)],{type:'image/webp'}))
      .then(im=>{cache.set(i,im);evict(i);return im;}).finally(()=>pending.delete(i));
    pending.set(i,p);return p;
  }
  function prefetch(i,dir) {
    for(let n=1;n<=12;n++) {
      const k=i+n*dir;if(k>0 && k<COUNT-1)ensure(k).catch(()=>{});
    }
    for(let n=1;n<=3;n++) {
      const k=i-n*dir;if(k>0 && k<COUNT-1)ensure(k).catch(()=>{});
    }
  }
  async function fetchPacked(selected) {
    const parts=selected.packedParts || [selected.packedFrames];
    const buffers=[];let size=0;
    const expected=selected.entries.reduce((sum,entry)=>sum+(entry?entry[1]:0),0);
    for(const part of parts) {
      const res=await fetch('assets/engine-sequence/'+part+'?v=10',{cache:'force-cache'});
      if(!res.ok)throw Error('Arquivo indisponível');
      if(res.body) {
        const reader=res.body.getReader();
        for(;;){const {done,value}=await reader.read();if(done)break;buffers.push(value);size+=value.byteLength;progress(.75*size/expected);}
      } else {const b=new Uint8Array(await res.arrayBuffer());buffers.push(b);size+=b.byteLength;progress(.75*size/expected);}
    }
    if(size!==expected)throw Error('Pacote incompleto');
    const joined=new Uint8Array(size);let offset=0;
    for(const b of buffers){joined.set(b,offset);offset+=b.byteLength;}
    return joined.buffer;
  }
  async function prepare() {
    if(reduce.matches || !ctx){loader.classList.add('done');return;}
    try {
      progress(0,'CARREGANDO QUADROS');
      const config=await fetch('assets/engine-sequence/config.json?v=10').then(r=>{if(!r.ok)throw Error();return r.json()});
      pack=phone.matches?config.mobile:config;
      const [packed,first,last]=await Promise.all([
        fetchPacked(pack),image('assets/engine-sequence/first.jpg'),image('assets/engine-sequence/last.jpg')
      ]);
      bytes=packed;
      cache.set(0,first);cache.set(COUNT-1,last);draw();
      progress(.75,'PREPARANDO QUADROS');
      let done=0;
      await Promise.all(Array.from({length:12},(_,n)=>ensure(n+1).then(()=>progress(.75+.25*(++done)/12))));
      ready=true;loading=false;progress(1,'MOTOR PRONTO');loader.classList.add('done');loader.setAttribute('aria-hidden','true');
      syncFromScroll();
      if(queuedGesture && inRange() && index===0)play(queuedGesture);
      queuedGesture=0;
    } catch(_) {
      ready=false;loading=false;queuedGesture=0;progress(0,'ANIMAÇÃO INDISPONÍVEL');loader.classList.add('error');
      setTimeout(()=>loader.classList.add('done'),2500);
    }
  }
  function stop() {playing=false;playToken++;cancelAnimationFrame(raf);raf=0;}
  function play(dir) {
    if(playing || !canMove(dir))return;
    playing=true;const token=++playToken,from=index,to=dir>0?COUNT-1:0;
    const duration=phone.matches?MOBILE_DURATION:DESKTOP_DURATION;
    let start=null;
    prefetch(index,dir);
    function tick(now) {
      if(!playing || token!==playToken)return;
      if(start===null)start=now;
      const fraction=clamp((now-start)/(duration*Math.abs(to-from)/(COUNT-1)));
      const wanted=from+dir*Math.floor(Math.abs(to-from)*fraction);
      if(index!==wanted) {
        const next=index+dir;
        if(cache.has(next)) {
          index=next;draw();prefetch(index,dir);
          window.scrollTo({top:range()*index/(COUNT-1),behavior:'instant'});
        } else ensure(next).catch(()=>{stop();});
      }
      if(index===to){playing=false;raf=0;wheelCaptured=false;clearTimeout(wheelTimer);return;}
      raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
  }
  function syncFromScroll() {
    $('#header').classList.toggle('past-hero',scrollY>=section.offsetHeight-80);
    if(!ready || playing)return;
    const wanted=Math.round(clamp(scrollY/range())*(COUNT-1));
    if(wanted===index)return;
    if(inRange()) {play(wanted>index?1:-1);return;}
    // A direct link or scrollbar jump can place the hero outside the viewport.
    // Keep the correct endpoint ready when the visitor returns to it.
    index=scrollY>range()?COUNT-1:0;draw();
  }
  function holdWheel(){wheelCaptured=true;clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>{wheelCaptured=false;},200);}
  addEventListener('wheel',e=>{
    if(e.ctrlKey || $('dialog[open]') || Math.abs(e.deltaX)>Math.abs(e.deltaY) || !e.deltaY)return;
    const dir=Math.sign(e.deltaY);
    if(wheelCaptured || (loading && inRange() && dir>0) || (playing && inRange()) || canMove(dir)) {
      if(e.cancelable)e.preventDefault();holdWheel();
      if(loading && inRange() && dir>0)queuedGesture=dir;
      else if(!playing && canMove(dir))play(dir);
    }
  },{passive:false});
  addEventListener('touchstart',e=>{
    if(e.touches.length!==1){touch=null;return;}
    touch={x:e.touches[0].clientX,y:e.touches[0].clientY,eligible:inRange(),captured:false};
  },{passive:true});
  addEventListener('touchmove',e=>{
    if(!touch || !touch.eligible || e.touches.length!==1 || $('dialog[open]'))return;
    const dx=touch.x-e.touches[0].clientX,dy=touch.y-e.touches[0].clientY;
    if(Math.abs(dx)>Math.abs(dy) || Math.abs(dy)<3)return;
    const dir=Math.sign(dy);
    if(touch.captured || (loading && inRange() && dir>0) || (playing && inRange()) || canMove(dir)) {
      if(e.cancelable)e.preventDefault();touch.captured=true;
      if(loading && dir>0 && Math.abs(dy)>=20)queuedGesture=dir;
      else if(!playing && canMove(dir) && Math.abs(dy)>=20)play(dir);
    }
  },{passive:false});
  for(const name of ['touchend','touchcancel'])addEventListener(name,()=>{touch=null;},{passive:true});
  addEventListener('keydown',e=>{
    if(e.target.closest('input,textarea,select,button,a,dialog') || e.ctrlKey || e.metaKey || e.altKey)return;
    const dir=['ArrowDown','PageDown',' '].includes(e.key)?(e.key===' '&&e.shiftKey?-1:1):['ArrowUp','PageUp'].includes(e.key)?-1:0;
    if(dir && (playing&&inRange() || canMove(dir))){e.preventDefault();if(!playing)play(dir);}
    else if(['Home','End','Escape'].includes(e.key) && playing)stop();
  });
  document.querySelectorAll('a[href^="#"]').forEach(a=>a.addEventListener('click',()=>{if(playing)stop();}));
  new ResizeObserver(resize).observe(visual);
  addEventListener('scroll',syncFromScroll,{passive:true});
  addEventListener('resize',()=>{resize();syncFromScroll();});
  resize();syncFromScroll();prepare();
  addEventListener('pagehide',e=>{if(!e.persisted){stop();for(const im of cache.values())im.close?.();}});
})();
