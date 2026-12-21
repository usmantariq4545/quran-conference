// Speaker names are already printed next to their portraits.
for(const img of document.querySelectorAll('.portrait img')){
  const fallback=()=>img.replaceWith(img.dataset.initials);
  img.addEventListener('error',fallback,{once:true});
  if(img.complete&&!img.naturalWidth)fallback();
}
const view=document.querySelector('#quran');


const dialog=document.querySelector('#registration-form');
const frame=dialog.querySelector('iframe');
// Keep one live iframe so reopening registration preserves form progress.
function prepareForm(){
  if(frame.hasAttribute('src'))return;
  frame.addEventListener('load',()=>dialog.classList.add('loaded'),{once:true});
  frame.src=frame.dataset.src;
}
if(dialog.showModal){
  for(const trigger of document.querySelectorAll('a[aria-haspopup=dialog]')){
    for(const event of ['pointerenter','pointerdown','focus']){
      trigger.addEventListener(event,prepareForm,{once:true,passive:true});
    }
    trigger.addEventListener('click',event=>{
      if(event.metaKey||event.ctrlKey||event.shiftKey)return;
      event.preventDefault();
      prepareForm();
      dialog.showModal();
    });
  }
  // Let the inline artwork paint first. Respect data saver and offline copies.
  if(location.protocol!=='file:'&&!navigator.connection?.saveData){
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(window.requestIdleCallback)window.requestIdleCallback(prepareForm,{timeout:850});
      else setTimeout(prepareForm,350);
    }));
  }
}
dialog.querySelector('button').onclick=()=>dialog.close();
dialog.addEventListener('click',e=>{
  const b=dialog.getBoundingClientRect();
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)dialog.close();
});

function startBook(canvas){
  const PI=Math.PI;
  const ease=t=>{t=Math.min(1,Math.max(0,t));return t*t*t*(10+t*(-15+t*6))};
  const lerp=(a,b,k)=>a+(b-a)*k;
  const scans=Array.from(document.querySelectorAll('.scan'));
  const paper=document.createElement('div');
  paper.hidden=true;paper.className='paper-book';
  paper.setAttribute('aria-hidden','true');
  paper.innerHTML='<div class="paper-left"></div><div class="paper-right"></div><div class="paper-leaf"><div></div><div></div></div>';
  canvas.parentElement.append(paper);
  const [left,right,leaf]=paper.children;
  const [front,back]=leaf.children;
  const placeholder=document.querySelector('.fallback');
  const cover=placeholder.cloneNode(true);
  cover.querySelector('img').removeAttribute('id');
  front.append(cover);
  function page(el,n){
    if(!scans[n].src||!scans[n].naturalWidth)return;
    if(el.dataset.n===String(n))return;
    el.dataset.n=n;
    el.style.backgroundImage='url("'+scans[n].src+'")';
  }
  function drawPaper(f,index){
    paper.hidden=false;
    const opening=f<.999;
    const open=ease(f);
    paper.style.transform='perspective(1100px) rotateX(14deg) rotateZ('+lerp(9,-2,open)+'deg) translateX('+lerp(25,0,open)+'%)';
    cover.hidden=!opening;
    right.hidden=opening;
    front.classList.toggle('binding',opening);
    if(opening){
      page(left,1);page(back,0);
      leaf.style.transform='rotateY('+(180*open)+'deg)';
    }else{
      let a=Math.min(2,Math.floor(index)),b=a+1,t=index-a;
      if(+scans[2*b].dataset.page<+scans[2*a].dataset.page){[a,b]=[b,a];t=1-t}
      page(left,2*b+1);page(right,2*a);
      page(front,2*a+1);page(back,2*b);
      leaf.style.transform='rotateY('+(180*t)+'deg)';
    }
  }
  let graphics=null;
  function usePaper(){
    graphics=null;
    canvas.style.visibility='hidden';
    invalidate();
  }
  let aspect=1,frame=0,active=true,small=false,old=0,first=0,tail=0;
  const sections=[...document.querySelectorAll('.programme')];
  const studio=canvas.parentNode;
  const stops=[...document.querySelectorAll(".stops>div")];
  const target={x:0,y:0,f:0,index:0}, pose={...target};
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  // Scroll chooses a destination. Each mobile turn owns the sheet until it lands.
  let landed=0,flight=null,hold=0,sequenced=false;
  let centres=[],ready=-1,shown=-2;
  function showTalk(i){
    if(shown===i)return;
    shown=i;
    sections.forEach((section,n)=>section.classList.toggle('current',n===i));
  }
  function mobileTurn(dt){
    if(target.f<.99){
      landed=0;flight=null;hold=0;pose.index=0;showTalk(0);
      return false;
    }
    if(pose.f<.98){showTalk(0);return false}
    hold=Math.max(0,hold-dt);
    const to=landed+Math.sign(target.index-landed);
    if(!flight&&!hold&&to!==landed&&ready>=to){
      flight={to,time:0};
    }
    if(flight){
      flight.time=Math.min(1,flight.time+dt/.92);
      const t=flight.time;
      pose.index=lerp(landed,flight.to,t*t*(3-2*t));
      if(t===1){
        landed=flight.to;flight=null;hold=landed===target.index?0:.24;
      }
    }
    showTalk(landed);
    return !!flight||hold>0;
  }
  function invalidate(){
    if(!frame && active && !document.hidden)frame=requestAnimationFrame(render);
  }
  function render(t){
    frame=0;if(!active||document.hidden)return;
    const rest=reduced.matches;
    if(!first) first=t;
    const dt=old ? Math.min(.065,(t-old)*.001) : .016;
    old=t;
    const entry=rest?0:1-ease(Math.min(1,(t-first)/1000));
    let changed=false;
    for(const k in pose){
      if(sequenced&&k==='index')continue;
      const aim=rest && (k==='x'||k==='y')?0:k==='f'&&ready<0?0:k==='index'?Math.min(Math.max(ready,0),target.index):target[k];
      const diff=aim-pose[k];
      // Limit angular velocity on quick flicks so a leaf can't disappear between frames.
      const step=diff*(1-Math.exp(-dt*(k==='index'?11:k==='f'?12:7)));
      const limit=k==='index'?dt*Math.max(2.15,Math.abs(diff)*4):1;
      pose[k]=rest||Math.abs(diff)<.0005?aim:pose[k]+Math.max(-limit,Math.min(limit,step));
      if(Math.abs(diff)>.0005&&!rest)changed=true;
    }
    if(sequenced&&mobileTurn(dt))changed=true;
    // A fast jump to the hero must clear the turning sheaf before closing.
    if(!sequenced&&(target.f<.99||pose.f<.97))pose.index=0;
    tail+=((pose.f+pose.x*.18)-tail)*(rest ? 1 : 1-Math.exp(-dt*4.5));
    const lag=tail-(pose.f+pose.x*.18);
    if(Math.abs(lag)>.001)changed=true;
    if(!small)studio.style.setProperty('--side',Math.cos(PI*pose.index));
    if(graphics){
      try{
        graphics.draw(pose.f,pose.x,pose.y,entry,aspect,small,lag*2.5,pose.index);
        canvas.style.visibility='visible';
        paper.hidden=true;
      }catch(e){usePaper()}
    }
    if(!graphics)drawPaper(pose.f,pose.index);
    if(!canvas.dataset.ready){placeholder.hidden=true;canvas.dataset.ready='true'}
    if(changed||entry>0)invalidate();
  }
  const opener=document.querySelector('.opener');
  const zone=document.querySelector('.reading');
  let end=0,inset=0,mid=0,origin=0,failed=false;
  function measure(){
    end=opener.offsetHeight;
    origin=zone.offsetTop;
    inset=small?canvas.offsetHeight:0;
    const room=stops[0].offsetHeight;
    const mobile=small&&!failed&&!reduced.matches&&sections.every(el=>el.firstElementChild.offsetHeight+12<=room);
    if(mobile!==sequenced){
      sequenced=mobile;
      zone.classList.toggle('sequenced',mobile);
      landed=Math.min(Math.max(0,ready),Math.round(pose.index));flight=null;hold=0;
      pose.index=landed;
      showTalk(mobile?landed:-1);
    }
    mid=sequenced?inset+room*.5:(innerHeight+inset)*.5;
    centres=(sequenced?stops:sections).map(el=>el.offsetTop+el.offsetHeight*.5);
    progress();
  }
  function progress(){
    const y=scrollY-origin,focus=y+mid;
    let index=0;
    for(let i=1;i<centres.length;i++){
      const fraction=(focus-centres[i-1])/(centres[i]-centres[i-1]);
      const phase=Math.max(0,Math.min(1,(fraction-.12)/.76));
      index+=reduced.matches?Number(phase>=.5):phase*phase*(3-2*phase);
    }
    const next=sequenced?Math.round(index):index;
    if(sequenced&&target.f===1&&y>=end-inset&&target.index===next&&canvas.dataset.ready)return;
    target.index=next;
    const k=y/(end-inset);
    target.f=reduced.matches?(k>.57?1:0):Math.min(1,Math.max(0,(k-.06)/.83));
    invalidate();
  }
  function resize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    small=innerWidth<=820;
    aspect=w/h;
    graphics?.resize(w,h,small);
    measure();invalidate();
  }
  function aim(e){
    if(small||!active||reduced.matches||e.pointerType==='touch')return;
    const b=canvas.getBoundingClientRect();
    target.x=Math.max(-1,Math.min(1,(e.clientX-b.left)/b.width*2-1));
    target.y=Math.max(-1,Math.min(1,(e.clientY-b.top)/b.height*2-1));
    invalidate();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e])=>{active=e.isIntersecting;invalidate()}).observe(zone);
  // Mobile momentum can carry the viewport past several native snap stops.
  // Consume only one-finger vertical turns within the book, never zoom or form input.
  let swipe=null;
  zone.addEventListener('touchstart',event=>{
    swipe=null;
    if(!sequenced||event.touches.length!==1||window.visualViewport?.scale>1.01)return;
    const {clientX,clientY}=event.touches[0];
    swipe={x:clientX,y:clientY,from:scrollY,used:false};
  },{passive:true});
  zone.addEventListener('touchmove',event=>{
    if(!swipe||!sequenced||event.touches.length!==1||!event.cancelable)return;
    if(swipe.used){event.preventDefault();return}
    const dy=swipe.y-event.touches[0].clientY;
    if(Math.abs(swipe.x-event.touches[0].clientX)>Math.abs(dy)){swipe=null;return}
    const firstStop=origin+centres[0]-mid;
    const lastStop=origin+centres.at(-1)-mid;
    const ahead=dy>0;
    const before=swipe.from<firstStop-3;
    if((before&&!ahead)||swipe.from>lastStop+3||(!flight&&ahead&&swipe.from>=lastStop-3)){
      swipe=null;return;
    }
    if(before&&firstStop-swipe.from>innerHeight*.93){swipe=null;return}
    event.preventDefault();
    if(Math.abs(dy)<32)return;
    swipe.used=true;
    if(flight||target.index!==landed)return;
    const next=before?0:landed+(ahead?1:-1);
    if(next<0){window.scrollTo({top:origin,behavior:'smooth'});return}
    if(next>=centres.length)return;
    window.scrollTo({top:origin+centres[next]-mid,behavior:before?'smooth':'instant'});
  },{passive:false});
  for(const type of ['touchend','touchcancel'])zone.addEventListener(type,()=>{swipe=null},{passive:true});
  addEventListener('scroll',progress,{passive:true});
  addEventListener('pointermove',aim,{passive:true});
  document.documentElement.addEventListener('pointerleave',()=>{target.x=target.y=0;invalidate()});
  document.addEventListener('visibilitychange',invalidate);
  reduced.addEventListener('change',measure);
  const metrics=new ResizeObserver(measure);
  for(const el of [opener,...sections.map(s=>s.firstElementChild)])metrics.observe(el);
  canvas.addEventListener('webglcontextlost',usePaper);
  resize();

  // The scroll controller and CSS hinge run even if Three.js never loads.
  if(location.protocol!=='file:'){
    const detail=document.getElementById('detail-cover');
    const sharp=detail.decode().then(()=>{
      cover.querySelector('img').src=detail.currentSrc;
      placeholder.querySelector('img').src=detail.currentSrc;
      return detail;
    }).catch(()=>document.getElementById('leather'));
    Promise.all([import('./book.js?v=12'),sharp]).then(([{mount},img])=>mount(canvas,img,scans)).then(engine=>{
      graphics=engine;
      for(let j=0;j<2*(ready+1);j++)engine.upload(j);
      resize();
    }).catch(usePaper);
  }
  async function decode(img){
    const src=img.dataset.src||img.src;
    if(!img.hasAttribute('src'))img.src=src;
    try{await img.decode()}catch(e){
      if(!src.startsWith('data:'))img.src=src+'?retry=1';
      await img.decode();
    }
    if(!img.naturalWidth)throw Error('Scan unavailable');
  }
  async function prepare(){
    for(let i=0;i<4;i++){
      await Promise.all(scans.slice(i*2,i*2+2).map(decode));
      for(let j=i*2;j<i*2+2&&graphics;j++){
        await new Promise(resolve=>requestAnimationFrame(resolve));
        try{graphics?.upload(j)}catch(e){usePaper()}
      }
      ready=i;invalidate();
    }
  }
  prepare().catch(()=>{failed=true;measure();invalidate()});
}
startBook(view);
