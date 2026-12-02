const growthCurves={
  smooth:['S-curve',t=>t*t*(3-2*t)],
  linear:['Linear',t=>t],
  rising:['Slow start',t=>t**3],
  early:['Fast start',t=>1-(1-t)**3],
  steps:['Staircase',t=>Math.floor(t*5)/5]
};
const periodUnits={seconds:1000,minutes:60000,hours:3600000,days:86400000};
function settleGrowth(wallet,now){
  const p=wallet.growth;
  if(!p?.enabled)return 0;
  const elapsed=Math.max(0,now-p.start)/(p.duration*periodUnits[p.unit]);
  const span=p.repeat?elapsed:Math.min(1,elapsed),whole=Math.floor(span);
  const earned=Math.round(p.cents*(whole+growthCurves[p.curve][1](span-whole)));
  if(!Number.isSafeInteger(earned)||earned<=p.paid)return 0;
  const due=earned-p.paid;
  wallet.cash+=due/100;p.paid=earned;return due;
}
function withGrowthLock(task){
  return navigator.locks?navigator.locks.request('larp-wallet-growth',task):Promise.resolve().then(task);
}
function collectGrowth(){
  return withGrowthLock(()=>{
    const latest=read();
    if(!settleGrowth(latest,Date.now()))return;
    state=latest;save();updateFigures();
    const cash=$('[data-cash]');if(cash)cash.textContent=money(state.cash);
  });
}
function openGrowth(){
  const p=read().growth||{enabled:false,cents:1000,duration:1,unit:'hours',curve:'smooth',repeat:true};
  function options(entries,selected){return entries.map(([key,label])=>'<option value="'+key+'" '+(key===selected?'selected':'')+'>'+label+'</option>').join('')}
  sheet('Balance growth','<form id="growthForm"><label class="growth-toggle">Enable simulated cash growth<input name="enabled" type="checkbox" '+(p.enabled?'checked':'')+'></label><fieldset id="growthFields"><label>Cash added per interval ($)<input required type="number" name="amount" min=".01" max="1000000000" step=".01" value="'+p.cents/100+'"></label><div class="growth-period"><label>Duration<input required type="number" name="duration" min="1" max="100000" step="1" value="'+p.duration+'"></label><label>Unit<select name="unit">'+options(Object.keys(periodUnits).map(k=>[k,k]),p.unit)+'</select></label></div><label>Growth curve<select name="curve">'+options(Object.entries(growthCurves).map(([k,v])=>[k,v[0]]),p.curve)+'</select></label><div id="growthPreview"></div><label class="growth-toggle">Repeat each interval<input name="repeat" type="checkbox" '+(p.repeat?'checked':'')+'></label></fieldset><p class="sub">Pull to refresh or reopen the wallet to collect elapsed growth as practice cash.</p><button class="primary">Save settings</button></form>');
  const form=$('#growthForm'),f=form.elements;
  function preview(){
    $('#growthFields').disabled=!f.enabled.checked;
    const curve=growthCurves[f.curve.value][1],points=[];
    for(let i=0;i<=100;i++)points.push((3+2.94*i).toFixed(1)+','+(67-62*curve(i/100)).toFixed(1));
    $('#growthPreview').innerHTML='<svg viewBox="0 0 300 72" role="img" aria-label="Cumulative cash over one interval"><path d="M3 5V67H297" stroke="#444" fill="none"/><polyline points="'+points.join(' ')+'" stroke="#afa2f2" fill="none" stroke-width="3"/></svg><small>Halfway through: '+money((Number(f.amount.value)||0)*curve(.5))+'</small>';
  }
  form.addEventListener('input',preview);preview();
  form.addEventListener('submit',async e=>{
    e.preventDefault();e.stopPropagation();
    const next={enabled:f.enabled.checked,cents:Math.round(Number(f.amount.value)*100),duration:Number(f.duration.value),unit:f.unit.value,curve:f.curve.value,repeat:f.repeat.checked};
    await withGrowthLock(()=>{
      state=read();const old=state.growth;
      if(old&&Object.keys(next).every(k=>old[k]===next[k]))return;
      const now=Date.now();settleGrowth(state,now);
      state.growth={...next,start:now,paid:0};save();
    });
    close();render();notify('Growth settings saved');
  });
}
