// Pull the content independently of the native scroll position. This keeps the
// spinner anchored beneath the tabs and leaves ordinary scrolling to WebKit.
const pullIndicator = document.querySelector('#pull');
const thumb = document.querySelector('#scrollThumb');
let offset = 0, touchOrigin = null, dragging = false, refreshing = false;
let motionFrame = 0, hideThumbTimer = 0;
function positionThumb() {
  const track = scrollBox.clientHeight - 10;
  const range = scrollBox.scrollHeight - scrollBox.clientHeight;
  if (track <= 0 || range <= 0) { thumb.style.opacity = 0; return; }
  const normal = track * scrollBox.clientHeight / scrollBox.scrollHeight;
  const length = Math.max(22, normal - offset);
  const top = Math.min(1, Math.max(0,scrollBox.scrollTop / range)) * (track - normal);
  thumb.style.top = (scrollBox.offsetTop + 5) + 'px';
  thumb.style.height = length + 'px';
  thumb.style.transform = 'translateY(' + top + 'px)';
}
function showThumb() {
  clearTimeout(hideThumbTimer);
  thumb.style.opacity = '.92';
  positionThumb();
  hideThumbTimer = setTimeout(()=>{if (!dragging) thumb.style.opacity = '0'},530);
}
const spokes=Array.from(pullIndicator.querySelectorAll('path'));
const rotor=pullIndicator.querySelector('svg');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let spinning=false, rotorFrame=0, angle=0, speed=0, spinTime=0;
let fingerSpeed=0, lastFingerY=0, lastSample=0;
function kickSpeed(velocity,distance){
  return Math.min(2300,380+Math.min(3,velocity)*510+Math.min(280,Math.max(0,distance-60))*2.1);
}
function spinTick(now){
  const dt=Math.min(.06,Math.max(0,(now-spinTime)/1000));spinTime=now;
  const cruise=refreshing?195:22;
  const decay=Math.exp(-3.2*dt);
  angle=(angle+cruise*dt+(speed-cruise)*(1-decay)/3.2)%360;
  speed=cruise+(speed-cruise)*decay;
  rotor.style.transform='rotate('+angle+'deg)';
  rotor.style.filter='brightness('+(1+Math.min(1.7,speed/950))+')';
  rotorFrame=requestAnimationFrame(spinTick);
}
function updateRotor(armed,y){
  if(!armed){
    if(spinning){cancelAnimationFrame(rotorFrame);rotor.style.transform='';rotor.style.filter='';spinning=false;angle=0}
    return;
  }
  if(reduced.matches)return;
  if(!spinning){
    spinning=true;speed=kickSpeed(fingerSpeed,y);spinTime=performance.now();
    rotorFrame=requestAnimationFrame(spinTick);
  }else if(dragging && fingerSpeed>.06){
    speed=Math.max(speed,kickSpeed(fingerSpeed,y));
  }
}
function paintSpokes(y){
  const count=Math.max(0,Math.min(8,Math.floor((y-14)/5.75)));
  const armed=count===8||refreshing;
  pullIndicator.classList.toggle('armed',armed);
  updateRotor(armed,y);
  spokes.forEach((s,i)=>{
    s.style.opacity=armed?String(.16+.84*(i+1)/8):i<count?String(.4+.6*(i+1)/count):'0';
  });
}
function place(y) {
  offset = Math.max(0,y);
  article.style.transform = offset ? 'translate3d(0,'+offset+'px,0)' : '';
  pullIndicator.style.height = Math.min(offset,66)+'px';
  pullIndicator.style.opacity = Math.min(1,offset/42);
  paintSpokes(offset);
  showThumb();
}
function settle(target) {
  cancelAnimationFrame(motionFrame);
  const start = offset, distance = start-target, time = performance.now();
  function tick(now) {
    const t = (now-time)/1000;
    // Critically damped return, with most of the travel in the first 200 ms.
    const remainder = distance * (1+23*t) * Math.exp(-23*t);
    if(Math.abs(remainder)<.35) {place(target);motionFrame=0;return}
    place(target+remainder);motionFrame=requestAnimationFrame(tick);
  }
  motionFrame=requestAnimationFrame(tick);
}
async function refresh() {
  if(refreshing)return;
  refreshing=true;paintSpokes(66);pullIndicator.classList.add('loading');
  pullIndicator.setAttribute('aria-label','Refreshing quotes');
  settle(66);
  try { await Promise.all([collectGrowth(),Promise.race([requestQuotes(),new Promise(r=>setTimeout(r,650))]),new Promise(r=>setTimeout(r,280))]); }
  finally { refreshing=false;pullIndicator.classList.remove('loading');pullIndicator.removeAttribute('aria-label');settle(0); }
}
scrollBox.addEventListener('touchstart',e=>{
  if(e.touches.length!==1||refreshing||scrollBox.scrollTop>1)return;
  const t=e.touches[0];touchOrigin={x:t.clientX,y:t.clientY,initial:offset};
  lastSample=performance.now();lastFingerY=t.clientY;fingerSpeed=0;
},{passive:true});
scrollBox.addEventListener('touchmove',e=>{
  if(!touchOrigin||e.touches.length!==1)return;
  const t=e.touches[0],dy=t.clientY-touchOrigin.y,dx=t.clientX-touchOrigin.x;
  if(!dragging){
    if(Math.max(Math.abs(dx),Math.abs(dy))<3)return;
    if(dy<=0||Math.abs(dx)>dy||scrollBox.scrollTop>1){touchOrigin=null;return}
    dragging=true;cancelAnimationFrame(motionFrame);
  }
  if(e.cancelable)e.preventDefault();
  const height=scrollBox.clientHeight;
  const travel=Math.max(0,dy);
  const y=touchOrigin.initial+height*.85*travel/(height+.85*travel);
  const now=performance.now(),dt=Math.max(4,now-lastSample);
  const blend=1-Math.exp(-dt/42);
  fingerSpeed+=(Math.max(0,(t.clientY-lastFingerY)/dt)-fingerSpeed)*blend;
  lastFingerY=t.clientY;lastSample=now;
  place(y);
},{passive:false});
function finishPull(e) {
  touchOrigin=null;
  if(!dragging)return;
  dragging=false;
  fingerSpeed=0;
  if(e.type==='touchend'&&offset>=60)refresh();else settle(0);
}
scrollBox.addEventListener('touchend',finishPull);
scrollBox.addEventListener('touchcancel',finishPull);
scrollBox.addEventListener('scroll',showThumb,{passive:true});
new ResizeObserver(positionThumb).observe(scrollBox);
const launch=document.querySelector('#launch');
function dismissLaunch(){launch.classList.add('leaving');setTimeout(()=>launch.remove(),300)}
collectGrowth().catch(()=>notify('Growth could not be saved'));
setTimeout(dismissLaunch,matchMedia('(prefers-reduced-motion: reduce)').matches?200:1700);
