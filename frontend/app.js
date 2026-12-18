const $=id=>document.getElementById(id), fmt=n=>Number(n).toLocaleString("en-US",{maximumFractionDigits:2}), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const paths={
 Overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 Transactions:'M3 7h18l-4-4M21 17H3l4 4',
 Investigations:'M12 2l9 4v6q-1 6-9 10Q4 18 3 12V6zM12 8v4m0 4v.2',
 Network:'M9 6a3 3 0 1 0 6 0a3 3 0 1 0-6 0M2 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0M16 18a3 3 0 1 0 6 0a3 3 0 1 0-6 0M10 8l-4 7m8-7 4 7M8 18h8',
 Analyze:'M3 8V4h5m8 0h5v4m0 8v4h-5m-8 0H3v-4m3-4h3l2-4 3 8 2-4h2',
 Performance:'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
 Saved:'M5 3h14v18l-7-4-7 4z',
 search:'M18 10.5a7.5 7.5 0 1 0-15 0a7.5 7.5 0 1 0 15 0M16 16l5 5',
 calendar:'M3 5h18v16H3zM7 3v4m10-4v4M3 11h18',
 arrow:'M4 12h16m-6-6 6 6-6 6',right:'M9 6l6 6-6 6',close:'M6 6l12 12M18 6 6 18',
 cash:'M2 5h20v14H2zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0M5 12h.2m13.6 0h.2',
 check:'M21 12a9 9 0 1 1-9-9q4 0 6 2M8 11l4 4 9-10',menu:'M3 6h18M3 12h18M3 18h18',
 code:'M7 6l-6 6 6 6M17 6l6 6-6 6M14 3l-4 18',external:'M7 17 18 6M8 6h10v10',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5'
}
function icon(n,w=18){return `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[n]}"/></svg>`}
async function api(url,body){
 const r=await fetch(url,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 const a=await r.json()
 if(!r.ok)throw Error(typeof a.detail==='string'?a.detail:a.detail?.[0]?.msg||"Request failed")
 return a
}
const names={Overview:'Overview',Transactions:'Transactions',Investigations:'Investigations',Saved:'Saved scans',Analyze:'Analyze transaction',Network:'Account network',Performance:'Model performance'}
let start=22,budget=100,mode='volume',page=1,status='all',query='',account='',route,version=0,chartData,netData,selection,examples,saved
const jump=n=>{if(location.hash==='#'+n)render();else location.hash=n}
const link=n=>`<a href="#${n}" class="${route===n?'on':''}">${icon(n)}${names[n]}</a>`
function shell(){
 $('sidebar').innerHTML=`<a class="brand" href="#Overview"><svg width="32" height="36" viewBox="0 0 34 38"><path d="M17 1L32 7V18Q31 30 17 37Q3 30 2 18V7Z" fill="#477aff"/><path d="M8 22L14 15L20 20L26 11" stroke="white" stroke-width="1.9" fill="none"/>${[[8,22],[14,15],[20,20],[26,11]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="2.5" fill="white"/>`).join('')}</svg>FraudGraph <small>AI</small></a>
 <nav><h4>Workspace</h4>${['Overview','Transactions','Investigations','Saved'].map(link).join('')}<h4>Analysis</h4>${['Analyze','Network','Performance'].map(link).join('')}</nav>
 <footer><a class="docs" href="/docs" target="_blank" rel="noopener">${icon('code')} API docs <span style="margin-left:auto">${icon('external',15)}</span></a><div class="account"><div class="avatar">FG</div><div><b>FraudGraph AI</b><small>Local workspace</small></div></div></footer>`
 $('bar').innerHTML=`<div class="row"><button id="menu" aria-label="Open menu">${icon('menu')}</button><div class="row crumb">Workspace ${icon('right',14)} <strong>${names[route]}</strong></div></div>
 <div class="row"><form class="search" id="search">${icon('search',17)}<input aria-label="Search transactions" placeholder="Search ID or account"><kbd>/</kbd></form><span class="online" id="online">Checking API</span></div>`
 $('menu').onclick=()=>document.body.classList.add('open')
 $('search').onsubmit=e=>{e.preventDefault();query=e.target.elements[0].value.trim();status='all';page=1;jump('Transactions')}
 api('/health').then(()=>$('online').textContent='API connected').catch(()=>{$('online').classList.add('offline');$('online').textContent='Offline'})
}
$('veil').onclick=()=>document.body.classList.remove('open')
document.onkeydown=e=>{if(e.key==='/'&&!$('drawer').open&&!['INPUT','SELECT'].includes(e.target.tagName)){e.preventDefault();$('search').elements[0].focus()}if(e.key==='Escape')$('veil').click()}
const period=()=>`<label class="picker">${icon('calendar',16)}<select aria-label="Evaluation period" id="period">${[22,25,29].map(d=>`<option value="${d}" ${d===start?'selected':''}>Days ${d}–31</option>`).join('')}</select></label>`
const analyze=`<a class="btn primary" href="#Analyze">${icon('Analyze')} Analyze transaction</a>`
const heading=(title,sub,actions='')=>`<div class="between heading"><div><h1>${title}</h1><p>${sub}</p></div><div class="row">${actions}</div></div>`
const pill=f=>`<span class="pill ${f?'bad':''}">${f?'Flagged':'No alert'}</span>`
const line=(k,v)=>`<div class="between line"><span>${k}</span><b>${v}</b></div>`
const table=(cols,body)=>`<div class="scroll"><table><thead><tr>${cols.map(c=>'<th>'+c+'</th>').join('')}</tr></thead><tbody>${body}</tbody></table></div>`
function curve(points){
 return points.map(([x,y],i)=>{if(!i)return 'M'+x+' '+y
 const [px,py]=points[i-1],dx=(x-px)*.45
 return `C${px+dx} ${py} ${x-dx} ${y} ${x} ${y}`}).join(' ')
}
function stat(title,num,sub,ico,color,data){
 const max=Math.max(...data),min=Math.min(...data),line=curve(data.map((y,i)=>[i*100/(data.length-1),31-(y-min)/(max-min||1)*27]))
 return `<div class="card stat" style="--ink:${color};--tint:${color}14"><div class="row"><div class="icon">${icon(ico)}</div>${title}</div><div class="num">${num}</div><small>${sub}</small><svg class="spark" viewBox="0 0 100 40"><defs><linearGradient id="g${ico}" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${line}V40H0Z" fill="url(#g${ico})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.4"/></svg></div>`
}
function draw(){
 const box=$('chart');if(!box)return
 const w=box.clientWidth,h=box.clientHeight,L=44,R=w-18,B=h-28
 const data=chartData.days, vals=data.map(d=>d[mode]), top=Math.ceil(Math.max(...vals)/4/(mode==='volume'?1000:10))*4*(mode==='volume'?1000:10)
 const pts=vals.map((v,i)=>[L+(R-L)*i/(vals.length-1),B-(B-15)*v/top])
 const line=curve(pts),color=mode==='volume'?'#3465f4':'#e05468'
 box.innerHTML=`<svg viewBox="0 0 ${w} ${h}"><defs><linearGradient id="area" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".24"/><stop offset="1" stop-color="${color}" stop-opacity=".015"/></linearGradient></defs>
 ${[0,1,2,3,4].map(i=>{const y=B-(B-15)*i/4,v=top*i/4;return `<path d="M${L} ${y}H${R}" stroke="#dce4f0" stroke-dasharray="4 4"/><text x="${L-11}" y="${y+4}" text-anchor="end">${v>=1000?v/1000+'k':v}</text>`}).join('')}
 <path d="${line}L${R} ${B}H${L}Z" fill="url(#area)"/><path d="${line}" stroke="${color}" stroke-width="3" fill="none"/>
 ${pts.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="4" fill="white" stroke="${color}" stroke-width="2.5"/><text x="${x}" y="${h-5}" text-anchor="middle">${w>500?'Day ':''}${data[i].day}</text>`).join('')}</svg><div class="tip"></div>`
 const tip=box.lastElementChild
 box.onpointermove=e=>{const x=e.clientX-box.getBoundingClientRect().left,i=Math.max(0,Math.min(vals.length-1,Math.round((x-L)/(R-L)*(vals.length-1))))
 tip.style.left=Math.max(0,Math.min(w-180,pts[i][0]-70))+'px';tip.textContent='Day '+data[i].day+' · '+fmt(vals[i])+(mode==='volume'?' cash-outs':' alerts')}
 box.onpointerleave=()=>tip.textContent=''
}
window.addEventListener('resize',draw)
function payTable(rows){
 return rows.length?table(['Transaction ID','Time','Sender','Receiver','Amount','Model status',''],rows.map(t=>`<tr data-id="${t.id}"><td><button class="action" data-id="${t.id}">TX-${t.id}</button></td><td>Day ${t.day} · ${String((t.step-1)%24).padStart(2,'0')}:00</td><td>${esc(t.sender)}</td><td>${esc(t.receiver)}</td><td>${fmt(t.amount)}</td><td>${pill(t.flag)}</td><td>${icon('right',15)}</td></tr>`).join('')):'<div class="empty">No matching cash-outs in this period.</div>'
}
async function overview(){
 const [data,tx]=await Promise.all([api('/api/overview?start='+start+'&budget='+budget),api('/api/payments?start='+start+'&size=6')])
 chartData=data
 const sum=k=>data.days.reduce((s,d)=>s+d[k],0),spark=k=>data.series.map(r=>r[k]),pct=(sum('caught')/sum('frauds')*100).toFixed(1)
 return heading('Fraud overview','PaySim cash-outs · Historical evaluation',period()+analyze)+
 `<div class="cards">
 ${stat('Transactions',fmt(sum('volume')),'Total cash-outs','Transactions','#3365ee',spark('volume'))}
 ${stat('Flagged',fmt(sum('alerts')),'Model alerts','Investigations','#e55065',spark('alerts'))}
 ${stat('Fraud rate',(sum('frauds')*100/sum('volume')).toFixed(2)+'%','Actual labels','Performance','#8656e9',data.days.map(d=>d.frauds/d.volume))}
 ${stat('Recall',(100*sum('hits')/sum('frauds')).toFixed(2)+'%','Model detection','check','#10a67d',data.days.map(d=>d.hits/d.frauds))}
 </div><div class="split">
 <section class="card pad"><div class="between"><h2>Transaction activity</h2><select class="smallsel" id="mode" aria-label="Chart metric"><option value="volume">Cash-outs</option><option value="alerts" ${mode==='alerts'?'selected':''}>Flagged</option></select></div><div class="chart" id="chart"></div></section>
 <section class="card pad"><div class="between"><h2>Review coverage</h2><select id="budget" class="smallsel" aria-label="Reviews per day">${[50,100,150,200].map(b=>`<option value="${b}" ${b===budget?'selected':''}>${b} / day</option>`).join('')}</select></div>
 <div class="ring" style="background:conic-gradient(#3564ee 0 ${pct}%,#ecaf46 ${pct}% 100%)"><div class="hole"><b>${pct}%</b><small>Fraud reviewed</small></div></div>
 ${[['#3564ee','Frauds reviewed',sum('caught')],['#ecaf46','Outside budget',sum('frauds')-sum('caught')]].map(([c,l,v])=>`<div class="between key"><span class="row"><i class="dot" style="background:${c}"></i>${l}</span><b>${fmt(v)}</b></div>`).join('')}</section></div>
 <section class="card"><div class="between panelhead"><h2>Recent transactions</h2><a href="#Transactions" class="action">View all ${icon('arrow',16)}</a></div>${payTable(tx.rows)}</section>`
}
async function list(){
 const params=new URLSearchParams({start,page,q:query,status})
 const t=await api('/api/payments?'+params)
 return heading(names[route],route==='Investigations'?'Review model alerts and missed frauds using known PaySim labels.':'Explore cash-outs by transaction ID or account.',period()+analyze)+`<section class="card"><div class="between panelhead"><h2>${fmt(t.total)} results</h2><div class="row wrap"><select id="status" aria-label="Filter list" class="smallsel">${Object.entries(route==='Investigations'?{alerts:'Flagged',missed:'Missed frauds'}:{all:'All transactions',alerts:'Flagged',clear:'No alert',missed:'Missed frauds'}).map(([k,v])=>`<option value="${k}" ${status===k?'selected':''}>${v}</option>`).join('')}</select><button id="export" class="btn">${icon('download',16)} Page CSV</button></div></div>${query?`<button class="tag" id="reset">Search “${esc(query)}” ×</button>`:''}${payTable(t.rows)}<div class="between page"><small>Page ${page} of ${fmt(Math.max(1,Math.ceil(t.total/10)))}</small><div class="row"><button class="btn" id="prev" ${page<=1?'disabled':''}>Previous</button><button class="btn" id="next" ${page*10>=t.total?'disabled':''}>Next</button></div></div></section>`
}
function explain(r){
 const factors=Object.entries(r.margin_contributions||{}),max=Math.max(...factors.map(x=>Math.abs(x[1])))
 return `<div class="between block"><h2>${r.flagged_for_review?'Manual review':'No model alert'}</h2>${pill(r.flagged_for_review)}</div>
 ${line('Calibrated score',Number(r.risk_score.toPrecision(5)))}${line('Decision margin',r.decision_margin.toFixed(4))}${line('Alert threshold',r.decision_threshold.toFixed(4))}
 <p>Review starts when the decision margin reaches the threshold. The displayed score can round to 1.</p>
 ${factors.length?`<h3 class="block">Why this result?</h3><p>Contributions to the raw margin, starting from ${r.intercept.toFixed(3)}. Red raises the score and blue lowers it.</p><div class="block">${factors.map(([k,v])=>`<div class="explain"><span>${esc(k.replaceAll('_',' '))}</span><div class="track"><i style="width:${Math.abs(v)/max*100}%;background:${v>0?'#e55065':'#3365ee'}"></i></div><b>${v>0?'+':''}${v.toFixed(3)}</b></div>`).join('')}</div>`:''}`
}
async function detail(id,local=false){
 const d=$('drawer'); d.innerHTML='Loading…';if(!d.open)d.showModal()
 try{
 const r=local?saved.find(x=>x.id===id):await api('/api/payments/'+id)
 const t=local?r:r.input
 d.innerHTML=`<div class="between"><h2>${local?'Saved scan #':'TX-'}${id}</h2><button class="btn" onclick="this.closest('dialog').close()" aria-label="Close">${icon('close')}</button></div>
 <div class="block">${line('Cash-out amount',fmt(t.amount))}${local?line('Saved UTC',r.created_utc):line('Starting balance',fmt(t.starting_balance))+line('PaySim label',r.actual?'Fraud':'Genuine')+line('Simulation day',r.day)}
 ${['sender','receiver'].map(k=>line(k==='sender'?'Sender':'Receiver',local?esc(t[k+'_id'])||'—':`<button class="action" data-account="${esc(t[k+'_id'])}">${esc(t[k+'_id'])} ↗</button> ${r[k+'_known']?'Existing':'New'}`)).join('')}</div>
 ${local?'':'<button class="btn" id="reuse">Load in analyzer</button>'}${explain(r)}`
 if(!local)$('reuse').onclick=()=>{selection=t;d.close();jump('Analyze')}
 }catch(e){d.innerHTML=esc(e.message)+' <button onclick="this.closest(\'dialog\').close()">Close</button>'}
}
const input=(title,key,v,type='number')=>`<label>${title}<input name="${key}" class="field" type="${type}" ${type==='number'?'min="0" required step="'+(key.endsWith('count')?'1':'any')+'"':'maxlength="80"'} value="${esc(v)}"></label>`
async function analyzer(){
 examples=examples||await api('/examples')
 const t=selection||examples[1].input
 return heading('Analyze transaction','Simulated CASH_OUT payments only. Use synthetic account IDs.')+`<div class="split"><form id="analyze" class="card pad form"><div class="between wrap"><h2>Cash-out details</h2><select class="smallsel" id="example" aria-label="Load sample"><option value="">Load example</option><option value="0">Partial withdrawal</option><option value="1">Full balance</option><option value="2">Zero amount</option></select></div>
 <div class="grid block">${input('Transaction amount','amount',t.amount)}${input('Starting balance','starting_balance',t.starting_balance)}${input('Sender ID (optional)','sender_id',t.sender_id,'text')}${input('Receiver ID (optional)','receiver_id',t.receiver_id,'text')}</div>
 <p>Use totals through the previous day. Enter zeros for new accounts.</p>
 ${['sender','receiver'].map(k=>`<h3>${k==='sender'?'Sender':'Receiver'} history</h3><div class="grid">${Object.entries(t[k+'_history']).map(([f,v])=>input(f.replace('_',' ').replace(/^./,x=>x.toUpperCase()),k+'.'+f,v)).join('')}</div>`).join('')}
 <div class="error" id="error" role="alert"></div><button class="btn primary" type="submit">${icon('Analyze')} Analyze transaction</button></form>
 <section class="card pad" id="result"><h2>Model assessment</h2><div class="empty">${icon('Analyze',36)}<h3 class="block">Ready to analyze</h3><p>Run the model to see the alert decision and each feature’s contribution.</p></div></section></div>`
}
function bindAnalyzer(){
 $('example').onchange=e=>{if(e.target.value!==''){selection=examples[+e.target.value].input;render()}}
 $('analyze').oninput=()=>{$('result').innerHTML='<p>Run the analysis to update the result.</p>'}
 $('analyze').onsubmit=async e=>{
 e.preventDefault();$('error').textContent=''
 const box=$('result');box.innerHTML='Analyzing…'
 try{
  const fields=e.currentTarget.elements
  const val=name=>fields.namedItem(name).value.trim()
  const history=owner=>Object.fromEntries(['incoming_count','outgoing_count','total_received','total_sent'].map(f=>[f,Number(val(owner+'.'+f))]))
  const t={amount:Number(val('amount')),starting_balance:Number(val('starting_balance')),
   sender_history:history('sender'),receiver_history:history('receiver'),
   sender_id:val('sender_id')||undefined,receiver_id:val('receiver_id')||undefined}
  const r=await api('/explain',t)
  box.innerHTML=`<div class="between"><h3>Logistic Regression</h3><button class="btn" id="save">${icon('Saved',16)}Save scan</button></div>${explain(r)}`
  if(!box.isConnected||!$('save'))return
  if(innerWidth<=820)box.scrollIntoView()
  $('save').onclick=async event=>{
    const btn=event.currentTarget;btn.disabled=true
    try{const res=await api('/predict?save=true',t);btn.textContent='Saved #'+res.id;box.insertAdjacentHTML('afterbegin','<a class="action" href="#Saved">View saved scans →</a>')}
    catch(err){btn.disabled=false;alert(err.message)}
  }
 }catch(err){if($('error'))$('error').textContent=err.message;box.innerHTML='Check the transaction details.'}
 }
}
async function savedPage(){
 const [a,items]=await Promise.all([api('/analytics'),api('/transactions?limit=1000')]); saved=items
 return heading('Saved scans','Local SQLite database · Separate from PaySim evaluation',analyze)+`<section class="card"><div class="panelhead"><h2>${fmt(a.saved)} scans · ${fmt(a.flagged)} flagged</h2><p>Showing the most recent 1,000 at most.</p></div>${items.length?table(['Scan','Saved (UTC)','Sender','Receiver','Amount','Status'],items.map(t=>`<tr data-saved="${t.id}"><td><button data-saved="${t.id}" class="action">#${t.id}</button></td><td>${t.created_utc}</td><td>${esc(t.sender_id)||'—'}</td><td>${esc(t.receiver_id)||'—'}</td><td>${fmt(t.amount)}</td><td>${pill(t.flagged_for_review)}</td></tr>`).join('')):'<div class="empty">Analyze a transaction and select Save scan to see it here.</div>'}</section>`
}
async function network(){
 const data=await api('/api/links?'+new URLSearchParams({account,start}));netData=data
 const links=data.links,center=esc(data.account),nodes=[...new Set(links.map(t=>t.sender===data.account?t.receiver:t.sender))]
 return heading('Account network','PaySim connections · Up to 30 cash-outs, flagged first',period())+`<section class="card pad network"><form id="lookup" class="row wrap"><input name="account" class="field" aria-label="Account ID" placeholder="Exact account ID" value="${center}"><button class="btn primary">Find account</button><button type="button" class="btn" id="hub">Show example</button></form>
 <p>Choose a connected account to explore it. Red indicates a model alert.</p>
 ${links.length?`<svg viewBox="0 0 700 475">${nodes.map((n,i)=>{
 const theta=2*Math.PI*i/nodes.length,cx=350+255*Math.cos(theta),cy=235+210*Math.sin(theta)
 const flagged=links.some(t=>(t.sender===n||t.receiver===n)&&t.flag)
 return `<g data-account="${esc(n)}"><path d="M350 235L${cx} ${cy}" stroke="${flagged?'#e55065':'#b4cbff'}" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="10" fill="${flagged?'#e55065':'#4576ec'}"/><text x="${cx}" y="${cy+24}" text-anchor="middle" font-size="12">${esc(n)}</text></g>`}).join('')}<rect x="278" y="214" width="144" height="42" rx="18" fill="#14233d"/><text x="350" y="240" font-size="14" fill="white" text-anchor="middle">${center}</text></svg>${payTable(links)}`:'<div class="empty">No connections found in this period. Check the ID and date range.</div>'}</section>`
}
function performance(){
 const data=[['Logistic Regression',.998835,.999939,700],['XGBoost',.997271,.999878,700],['Full balance rule',.996770,.998382,700],['Transaction NN',.591781,.957795,531],['Account NN',.334343,.946308,361],['GraphSAGE',.324436,.950760,352]]
 return heading('Model performance','Recorded Step 14 validation · PaySim days 15–21')+`<section class="card"><div class="panelhead"><h2>Validation benchmark</h2><p>447,114 cash-outs · 927 frauds · 100 reviews per day</p></div>${table(['Model','Average precision','ROC-AUC','Frauds in 700 reviews','False alerts'],data.map(([n,a,b,c])=>`<tr><td>${n}</td><td>${(a*100).toFixed(3)}%<div class="track"><i style="width:${a*100}%;background:#3564ee"></i></div></td><td>${b.toFixed(6)}</td><td>${c}</td><td>${700-c}</td></tr>`).join(''))}</section>
 <div class="grid block"><section class="card pad"><h2>Active model</h2>${line('Classifier','Logistic Regression')}${line('Version','1.1.0-candidate')}${line('Inputs','19')}${line('Decision margin','≥ 14.374192')}<p>Scores are calibrated. The raw decision margin determines review status. View individual explanations from Transactions.</p></section>
 <section class="card pad"><h2>Research findings</h2><div class="notice">The full-balance rule filled all 700 review slots with frauds on this validation sample.</div><p>Removing all balance inputs reduced Logistic Regression average precision to 33.52%. In that experiment, ranking by amount alone matched the transaction network at 42.08%.</p><p>The overview covers days 22–31, which were previously explored. These simulated data do not establish real-world performance.</p></section></div>`
}
async function render(){
 const v=++version;route=Object.hasOwn(names,location.hash.slice(1))?location.hash.slice(1):'Overview'
 $('veil').click();$('drawer').close();shell()
 try{
 const html=await ({Overview:overview,Analyze:analyzer,Network:network,Transactions:list,Investigations:list,Saved:savedPage,Performance:performance}[route])()
 if(v!==version)return
 $('main').innerHTML=html;document.title=names[route]+' · FraudGraph AI'
 if($('period'))$('period').onchange=e=>{start=+e.target.value;page=1;render()}
 if(route==='Overview'){draw();$('mode').onchange=e=>{mode=e.target.value;draw()};$('budget').onchange=e=>{budget=+e.target.value;render()}}
 if(route==='Analyze')bindAnalyzer()
 if(route==='Network'){$('lookup').onsubmit=e=>{e.preventDefault();account=e.target.elements[0].value.trim();render()};$('hub').onclick=()=>{account='';render()}}
 if($('status')){
 $('status').onchange=e=>{status=e.target.value;page=1;render()}
 if($('reset'))$('reset').onclick=()=>{query='';page=1;render()}
 $('next').onclick=()=>{page++;render()};$('prev').onclick=()=>{page--;render()}
 $('export').onclick=()=>{
 const csv=[...document.querySelectorAll('tr')].map(r=>[...r.cells].slice(0,-1).map(c=>'"'+c.innerText+'"').join(',')).join('\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='paysim-page-'+page+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
 }
 }catch(e){$('main').innerHTML='<section class="card pad"><h2>Unable to load data</h2><p>'+esc(e.message)+'</p><button class="action" onclick="render()">Retry</button></section>'}
}
document.addEventListener('click',e=>{
 const n=e.target.closest('[data-id],[data-account],[data-saved],a[href^="#"]')
 if(!n)return
 if(n.dataset.id)detail(+n.dataset.id)
 else if(n.dataset.saved)detail(+n.dataset.saved,true)
 else if(n.dataset.account){account=n.dataset.account;jump('Network')}
 else if(n.hash){e.preventDefault();query='';selection=null;account='';page=1;status=n.hash==='#Investigations'?'alerts':'all';jump(n.hash.slice(1))}
})
window.onhashchange=()=>{page=1;if(location.hash==='#Investigations')status='alerts';window.scrollTo(0,0);render()}
if(location.hash==='#Investigations')status='alerts'
render()
