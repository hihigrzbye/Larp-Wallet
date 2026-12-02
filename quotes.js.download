const ids={BTC:'bitcoin',ETH:'ethereum',SOL:'solana',USDC:'usd-coin'};
const quoteKey='larp-market-v2';
let quotes={},quoteRequest=null,feedMessage='Connecting',lastAttempt=0;
try{quotes=JSON.parse(localStorage.getItem(quoteKey))||{}}catch{}
function validQuote(q){return q&&Number.isFinite(q.price)&&q.price>0&&Number.isFinite(q.change)&&q.change> -100&&Number.isFinite(q.time)}
function quote(s){return validQuote(quotes[s])?quotes[s]:null}
function applyQuotes(){for(const s of Object.keys(ids)){const q=quote(s);if(!q)continue;market[s][1]=q.price;market[s][2]=q.change;market[s][3]=q.cap?Intl.NumberFormat('en',{notation:'compact',maximumFractionDigits:1}).format(q.cap):null}}
async function json(url){const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),5500);try{const res=await fetch(url,{signal:controller.signal,credentials:'omit'});if(!res.ok)throw Error('Quote service unavailable');return await res.json()}finally{clearTimeout(timeout)}}
async function loadQuotes(){
 const found={};
 try{
 const list=await json('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids='+Object.values(ids).join(',')+'&sparkline=true');
 for(const [s,id] of Object.entries(ids)){const r=list.find(x=>x.id===id);if(!r)continue;const q={price:r.current_price,change:r.price_change_percentage_24h,cap:r.market_cap,time:Date.parse(r.last_updated),source:'CoinGecko',history:r.sparkline_in_7d?.price};if(validQuote(q))found[s]=q}
 }catch{}
 await Promise.allSettled(Object.keys(ids).filter(s=>!found[s]).map(async s=>{
 const r=await json('https://api.exchange.coinbase.com/products/'+s+'-USD/stats');
 const open=Number(r.open),price=Number(r.last);const q={price,change:(price/open-1)*100,time:Date.now(),source:'Coinbase · retrieved'};if(validQuote(q))found[s]=q;
 }));
 Object.assign(quotes,found);applyQuotes();
 const n=Object.keys(found).length;feedMessage=n===4?'Updated':n?'Partial update':'Feed unavailable';
 if(n)try{localStorage.setItem(quoteKey,JSON.stringify(quotes))}catch{}
 return n;
}
function requestQuotes(){if(quoteRequest)return quoteRequest;if(Date.now()-lastAttempt<12000)return Promise.resolve(0);lastAttempt=Date.now();quoteRequest=loadQuotes().then(n=>{updateFigures();return n}).finally(()=>quoteRequest=null);return quoteRequest}
function quoteLabel(s){const q=quote(s);if(!q)return 'Sample quote';return q.source+' · '+new Date(q.time).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})+(Date.now()-q.time>120000?' · cached':'')}
function delta(s){const q=quote(s);return q?state[qtyKey(s)]*q.price*q.change/(100+q.change):0}
function moves(){if(!quote('SOL')||!quote('USDC'))return [state.change,state.pct];const d=delta('SOL')+delta('USDC'),prior=held()-d;return [d,prior?100*d/prior:0]}
function signedCash(n){return sign(n)+(n!==0&&Math.abs(n)<.01?'$'+Number(Math.abs(n).toPrecision(4)) : money(Math.abs(n)))}
function gainMarkup(){const [d,p]=moves();return '<span class="'+color(d)+'">'+signedCash(d)+'</span> <span class="tag '+color(p)+'"><b>'+sign(p)+Math.abs(p).toFixed(2)+'%</b></span>'}
function feedDetails(){sheet('Market data','<p class="muted">USD spot quotes refresh every minute while the wallet is open. Daily change compares your current holdings with their value at the previous 24-hour price.</p>'+Object.keys(ids).map(s=>'<div class="tile">'+coin(s)+'<div><b>'+s+' · '+price(s)+'</b><small class="sub">'+quoteLabel(s)+'</small></div></div>').join('')+btn('refresh','Refresh quotes','primary'))}
function feedCaption(){const list=Object.keys(ids).map(quote).filter(Boolean);if(!list.length)return feedMessage+' · sample prices';const oldest=Math.min(...list.map(q=>q.time));return feedMessage+' · '+(Date.now()-oldest>120000?'cached · ':'')+new Date(oldest).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})}
function updateFigures(){
 const set=(sel,value)=>{const el=document.querySelector(sel);if(el)el.textContent=value};
 set('.balance',money(held()));if($('.gain'))$('.gain').innerHTML=gainMarkup();
 set('.feed',feedCaption());
 document.querySelectorAll('[data-holding]').forEach(el=>{const s=el.dataset.holding;el.innerHTML=money(state[qtyKey(s)]*rate(s))+tokenMove(s)});
 document.querySelectorAll('[data-market-row]').forEach(el=>{const s=el.dataset.marketRow;el.innerHTML=rowContents(s)});
 document.querySelectorAll('[data-price]').forEach(el=>el.textContent=price(el.dataset.price));
}
function tokenMove(s){const q=quote(s);return '<small class="'+(q?color(delta(s)):'muted')+'">'+(q?signedCash(delta(s)):'Sample')+'</small>'}
function seriesGraph(s){const points=quote(s)?.history?.filter(Number.isFinite);if(!points||points.length<2)return '<p class="sub">Price history unavailable</p>';const lo=Math.min(...points),span=Math.max(...points)-lo||1;const d=points.map((p,i)=>(i?'L':'M')+(300*i/(points.length-1)).toFixed(1)+' '+(92-84*(p-lo)/span).toFixed(1)).join(' ');return '<svg class="chart" viewBox="0 0 300 100" preserveAspectRatio="none" aria-label="Seven-day price history"><path d="'+d+'" fill="none" stroke="#afa2f2" stroke-width="2"/></svg>'}
