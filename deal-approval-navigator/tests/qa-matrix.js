/* Deal Approval Navigator — reproducible QA suite (engine + E2E).
   Usage: node tests/qa-matrix.js [path/to/index.html]
   Covers the 40-scenario QA matrix (2026-12-30), the extra regression checks and the responsive criteria.
   Data is fictional; thresholds are the demo values. */
const {chromium}=require('playwright');const path=require('path');
const FILE='file://'+path.resolve(process.argv[2]||path.join(__dirname,'..','index.html'));
(async()=>{
 const b=await chromium.launch();const errs=[];
 const p=await b.newPage({viewport:{width:1366,height:768}});p.on('pageerror',e=>errs.push(e.message));
 p.setDefaultTimeout(3000);await p.goto(FILE);await p.waitForTimeout(600);
 const eng=await p.evaluate(()=>{
  const N=window.__nav,D=N.demo(),out=[];const J=o=>JSON.parse(JSON.stringify(o));
  const base=(o={})=>Object.assign({model:'tm',products:['core'],geos:['latam'],sell:'eu',studio:'fs',client:'existing',account:'',atypical:'no',globalComplex:'no',country:'',offerings:[{model:'tm',amount:100000,cur:'USD',margin:{latam:45},blendedOnly:false,f:{discount:0}}]},o);
  const off=(d,o)=>{Object.assign(d.offerings[0],o);return d};
  const single=(model,o,deal={})=>base(Object.assign({model,geos:['eu'],offerings:[Object.assign({model,amount:100000,cur:'USD',margin:{_:50},blendedOnly:false,f:{}},o)]},deal));
  const roles=R=>R.approvals.map(a=>a.role).sort().join(',');
  const lvl=R=>!R.levelDone?'n/e':(R.levelFinal===false?'>=':'')+R.level.id;
  const T=(id,name,deal,exp,cfg)=>{N.setConfig(cfg||D);const R=N.load(deal);const got={status:R.status,level:lvl(R),appr:roles(R),n:R.n,np:R.np,errors:(R.errors||[]).length,keys:R.items.map(x=>x.key)};
   const fails=[];const chk=(k,ok,v)=>{if(!ok)fails.push(k+'='+JSON.stringify(v))};
   for(const[k,v]of Object.entries(exp)){
    if(k==='has')v.forEach(r=>chk('has:'+r,R.approvals.some(a=>a.role===r),got.appr));
    else if(k==='not')v.forEach(r=>chk('not:'+r,!R.approvals.some(a=>a.role===r),got.appr));
    else if(k==='poss')v.forEach(r=>chk('poss:'+r,(R.possible||[]).some(a=>a.role===r),(R.possible||[]).map(x=>x.role)));
    else if(k==='key')v.forEach(r=>chk('key:'+r,got.keys.some(x=>x.startsWith(r)),got.keys));
    else if(k==='fn')chk('fn',v(R),'custom');
    else chk(k,got[k]===v,got[k])}
   /* global invariant (QA-01): never a clean status while something is unresolved */
   if((R.info.length||R.confirm.length)&&(R.status==='std'||R.status==='add'))fails.push('FALSE-GREEN');
   out.push({id,name,pass:!fails.length,fails:fails.join(' '),got:`${got.status} · ${got.level} · appr[${got.appr}] · possible ${got.np}`})};
  const lat=m=>off(base(),{margin:{latam:m}});
  T('01','LATAM 44.00%, small TCV',lat(44),{level:'L1',n:0});
  T('02','LATAM 43.99%',lat(43.99),{level:'L2',has:['regional_delivery'],fn:R=>R.offs[0].margins.some(m=>Math.abs(m.gap+0.01)<1e-9)});
  T('03','LATAM 39.00% (gap −5)',lat(39),{level:'L2',n:1});
  T('04','LATAM 38.99% (gap < −5)',lat(38.99),{level:'L4',n:1});
  const amt=(v,cur)=>off(base(),{amount:v,cur});
  T('05','TCV 199,999 USD',amt(199999,'USD'),{level:'L1',n:0});
  T('06','TCV 200,000 USD',amt(200000,'USD'),{level:'L2',n:0});
  T('07','TCV 1,000,000 USD',amt(1000000,'USD'),{level:'L2',has:['head_ai']});
  T('08','TCV 184,999 EUR',amt(184999,'EUR'),{level:'L1'});
  T('09','TCV 185,000 EUR',amt(185000,'EUR'),{level:'L2'});
  T('10','TCV 999,999 BRL',amt(999999,'BRL'),{level:'L1'});
  T('11','TCV 1,000,000 BRL',amt(1000000,'BRL'),{level:'L2'});
  T('12','Other currency — no FX invented',amt(500000,'Other'),{status:'confirm',level:'>=L1',poss:['head_ai'],key:['fx:']});
  T('13a','TCV 0 on T&M → error',amt(0,'USD'),{status:'info',errors:1});
  T('13b','TCV 0 on POC → allowed',single('poc',{amount:0,f:{funding:'secured'}}),{errors:0,has:['head_ai']});
  T('14','TCV −100 → error',amt(-100,'USD'),{status:'info',errors:1});
  T('15','Margin 101% → error',lat(101),{status:'info',errors:1});
  const disc=v=>off(base(),{f:{discount:v}});
  T('16','Discount −10% → error',disc(-10),{status:'info',errors:1});
  T('17','Discount 5%',disc(5),{not:['pricing']});
  T('18','Discount 5.01%',disc(5.01),{has:['pricing']});
  T('19','Discount 101% → error',disc(101),{status:'info',errors:1});
  const eul=(m,g)=>base({geos:['eu','latam'],globalComplex:g,offerings:[{model:'tm',amount:100000,cur:'USD',margin:m,blendedOnly:false,f:{discount:0}}]});
  T('20','Europe+LATAM 36/45, global no',eul({onshore:36,latam:45},'no'),{level:'L1',n:0});
  T('21','Europe+LATAM, LATAM 43',eul({onshore:36,latam:43},'no'),{level:'L2',n:1});
  T('22','Europe+LATAM, global yes',eul({onshore:36,latam:45},'yes'),{level:'L3'});
  T('23','Europe+LATAM+APAC 36/45/48',base({geos:['eu','latam','apac'],globalComplex:'no',offerings:[{model:'tm',amount:100000,cur:'USD',margin:{onshore:36,latam:45,apac:48},blendedOnly:false,f:{discount:0}}]}),{level:'L3'});
  const pods=(amount,net,cur='USD')=>single('aipods',{amount,cur,margin:{_:45},f:{netRevenue:net}});
  T('24','AI Pods 500k, net 300k USD',pods(500000,300000),{level:'L2',not:['head_ai']});
  T('25','AI Pods net 300,001 USD',pods(500000,300001),{level:'L2',has:['head_ai']});
  T('26','AI Pods in EUR, no FX for net rule',pods(400000,350000,'EUR'),{status:'confirm',poss:['head_ai'],key:['fx:']});
  T('27','AI Pods TCV 1,000, net 300,001 → error',pods(1000,300001),{status:'info',errors:1});
  const fp=(m,o={},deal={})=>single('fp',Object.assign({margin:{_:m},f:{discount:0}},o),deal);
  T('28','Fixed Price 50%, 100k',fp(50),{level:'L2',n:0});
  T('29','Fixed Price 49.99%',fp(49.99),{level:'L2',has:['ai_finance']});
  T('30','Fixed Price 44.99%',fp(44.99),{level:'L4',has:['ai_finance']});
  T('31','Fixed Price 50%, non-standard terms',fp(50,{},{atypical:'yes'}),{has:['legal']});
  T('32','Fixed Price, new client, discount 20% (historical rule only)',fp(50,{f:{discount:20}},{client:'new'}),{not:['pricing'],fn:R=>R.precedents.length>0});
  const poc=fund=>single('poc',{margin:{},f:{funding:fund}});
  T('33','POC, funding secured',poc('secured'),{has:['head_ai'],fn:R=>R.levelDone});
  T('34','POC, funding contingent',poc('contingent'),{has:['head_ai','ai_finance']});
  T('35','POC, funding none',poc('none'),{has:['head_ai'],fn:R=>R.levelDone});
  T('36','Licenses / reseller',single('lic',{margin:{}}),{has:['legal'],fn:R=>R.levelDone});
  T('37','Managed Services (no target rule)',single('ms',{margin:{_:40}}),{status:'confirm',key:['target:'],fn:R=>R.levelDone});
  T('38','Not sure',single('notsure',{margin:{}}),{status:'info'});
  const hy=(a,b)=>base({model:'hybrid',geos:['latam'],offerings:[a,b]});
  const o=(model,amount,margin,cur='USD')=>({model,amount,cur,margin,blendedOnly:false,f:{discount:0}});
  T('39','Hybrid T&M 600k + T&M 600k (deal total 1.2M)',hy(o('tm',600000,{latam:45}),o('tm',600000,{latam:45})),{has:['head_ai'],fn:R=>{const a=R.approvals.find(x=>x.role==='head_ai');return a&&a.reasons.length===1&&/deal total/.test(a.reasons[0])&&R.levelWhy.filter(w=>w.rule.id==='lvl_amount').length===1}});
  T('40','Hybrid T&M 600k + FP 600k, FP margin 44%',hy(o('tm',600000,{latam:45}),o('fp',600000,{_:44})),{level:'L4',has:['ai_finance','head_ai']});
  /* extra regression checks (QA §5) */
  T('R01','Deal value NaN text',off(base(),{amount:'abc'}),{status:'info',errors:1});
  T('R02','Deal value Infinity',off(base(),{amount:'Infinity'}),{status:'info',errors:1});
  T('R03','Deal value 1e999',off(base(),{amount:'1e999'}),{status:'info',errors:1});
  T('R04','Margin left empty',lat(''),{status:'info',key:['margin:0:latam']});
  T('R05','Net revenue > TCV (same currency)',pods(200000,250000),{status:'info',errors:1});
  T('R06','Hybrid mixed currencies — deal total not invented',hy(o('tm',600000,{latam:45},'USD'),o('tm',600000,{latam:45},'BRL')),{status:'confirm',key:['fxmix'],poss:['head_ai']});
  T('R07','Blended margin only on multi-zone',base({geos:['eu','latam'],offerings:[{model:'tm',amount:100000,cur:'USD',margin:{_:60},blendedOnly:true,f:{discount:0}}]}),{status:'info'});
  T('R08','New Markets delivery — mapping not assumed',base({geos:['nm']}),{status:'confirm',key:['unmapped']});
  /* confirmed configuration: a clean standard route is possible and stays a confirmed zero only then */
  const conf=()=>{const c=J(D);c.rules.forEach(r=>{if(r.status!=='historical'){r.status='confirmed';r.source='Test policy';r.date='2026-12-01'}});c.roles.filter(r=>r.resp==='signoff'||['ai_finance','pricing','legal','head_ai'].includes(r.id)).forEach(r=>{if(!c.contacts.some(x=>x.role===r.id&&!x.region))c.contacts.push({id:'t'+r.id,role:r.id,name:'Test '+r.id,region:'',studio:'',email:''})});c.contacts.forEach(x=>{x.person=x.person==='masked'?'masked':'verified';x.source=x.source||'Test';x.verified='2026-12-01';x.mandate=x.role==='sales_vp'?'escalation':'signoff';x.mandateStatus='confirmed'});c.contacts=c.contacts.filter(x=>!x.region||x.region==='eu');return c};
  const C=conf();
  T('C01','Confirmed rules, small T&M → Standard route',lat(45),{status:'std',level:'L1',n:0},C);
  T('C02','Confirmed rules, LATAM 43 → Route ready',lat(43),{status:'add',level:'L2',n:1},C);
  const Cx=J(C);Cx.contacts.forEach(x=>{if(x.role==='ai_owner')x.mandateUntil='2020-01-01'});T('C03','Expired mandate → to confirm',lat(45),{status:'confirm',key:['own:ai']},Cx);
  const Ca=J(C);const dup=J(Ca.contacts.find(x=>x.role==='ai_owner'));dup.id='dup';dup.name='Second owner';Ca.contacts.push(dup);T('C04','Two candidates same scope → ambiguity',lat(45),{status:'confirm',key:['own:ai']},Ca);
  const Cm=J(C);Cm.contacts=Cm.contacts.filter(x=>x.role!=='ai_owner');T('C05','Missing owner → Confirm owner',lat(45),{status:'confirm',key:['own:ai']},Cm);
  const Co=J(C);Co.rules.find(r=>r.id==='discount_existing').status='observed';T('C06','Observed rule triggered',disc(8),{status:'confirm',has:['pricing'],key:['obs:']},Co);
  T('C07','Observed rule not triggered',disc(2),{status:'confirm',not:['pricing'],key:['obs:']},Co);
  N.setConfig(D);return out});
 /* ===== E2E (UI) ===== */
 const U=[];const ok=(id,name,c,d='')=>U.push({id,name,pass:!!c,d});
 try{
 const txt=()=>p.evaluate(()=>document.getElementById('res').innerText);
 await p.evaluate(()=>window.__nav.setConfig(window.__nav.demo()));
 await p.click('[data-act=reset]').catch(()=>{});
 const vis=async sel=>p.evaluate(s=>{const e=document.querySelector(s);if(!e)return false;const r=e.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&r.width>0},sel);
 ok('E01','1366×768: CTA visible without scrolling',await vis('#getroute'));
 await p.click('#getroute');await p.waitForTimeout(150);
 ok('E02','Blank click: incomplete route, 6 inline field errors',(await p.$$eval('#form .ferr',x=>x.length))>=6&&/More information needed/i.test(await txt()));
 ok('E03','Blank click: first missing field focused',await p.evaluate(()=>!!document.activeElement&&!!document.activeElement.closest('#d-model')));
 ok('E04','Progress shows x/6',/\d\/6/.test(await p.innerText('.ctabar').catch(()=>'')));
 await p.evaluate(()=>{const N=window.__nav;N.load(N.demo().scenarios.find(s=>s.id==='s2').deal)});
 await p.evaluate(()=>scrollTo(0,0));await p.click('#getroute');await p.waitForTimeout(400);
 ok('E05','1366×768: verdict (first decision) visible after Get my route',await vis('.verdict h2'));
 const t=await txt();
 ok('E06','No “Mark done” anywhere',!/mark (as )?done/i.test(await p.evaluate(()=>document.body.innerHTML)));
 ok('E07','Exact disclaimer visible','This navigator provides indicative routing only. It does not replace official Globant approvals, documented sign-offs or Finance governance.'.split(' ').length&&t.includes('This navigator provides indicative routing only. It does not replace official Globant approvals, documented sign-offs or Finance governance.'));
 ok('E08','4 KPIs: Actual / Target / Gap / Delivery level',(await p.$$eval('.kpi',x=>x.length))===4);
 ok('E09','Contact first banner + Draft email',/Contact first/i.test(t)&&!!(await p.$('.first [data-act=mail]')));
 ok('E10','Two lanes rendered',(await p.$$eval('.lane',x=>x.length))===2);
 ok('E11','Why table columns Input/Target/Gap/Rule/Source/Status',await p.evaluate(()=>[...document.querySelectorAll('.wt th')].map(x=>x.textContent).join('|')==='Input|Target|Gap|Rule|Source / version|Status'));
 ok('E12','No icon-only action buttons in the route',await p.evaluate(()=>[...document.querySelectorAll('#res button')].every(x=>x.textContent.trim().length>2)));
 /* QA-01 on the UI: demo rules, no additional approval → wording is never a plain zero */
 await p.evaluate(()=>{const N=window.__nav;N.load(N.demo().scenarios.find(s=>s.id==='s1').deal)});await p.click('#getroute');await p.waitForTimeout(250);
 const t1=await txt();ok('E13','Unconfirmed rules: decision first, “Indicative route”, never “0 approvals” / “No additional approval” as title',/Indicative route/.test(t1)&&!/\b0 (additional )?approvals?\b/i.test(t1)&&!/^No additional approval/i.test(await p.innerText('.verdict h2')),t1.slice(0,200));
 /* the four decision levels + the fifth state */
 const head=async d=>{await p.evaluate(d=>{window.__nav.load(d)},d);await p.click('#getroute');await p.waitForTimeout(150);return p.innerText('.verdict h2')};
 const B=(o={})=>Object.assign({model:'tm',products:['core'],geos:['latam'],sell:'eu',studio:'fs',client:'existing',account:'',atypical:'no',globalComplex:'no',country:'',offerings:[{model:'tm',amount:100000,cur:'USD',margin:{latam:45},blendedOnly:false,f:{discount:0}}]},o);
 const L=m=>B({offerings:[{model:'tm',amount:100000,cur:'USD',margin:{latam:m},blendedOnly:false,f:{discount:0}}]});
 ok('E21','L1 → “Standard deal — simple route”',(await head(L(45)))==='Standard deal — simple route');
 const s1=await txt();ok('E22','L1 summary: Pre-sales prepares, both sign-offs, Pre-sales does not sign',/Start with Pre-sales to prepare the scope and estimate\. Obtain both Salesforce Studio and AI Studio sign-offs\./.test(s1)&&/does not sign unless a delegation is officially confirmed/.test(s1));
 ok('E23','Unknown signer → “Indicative route — confirm the sign-off owner with the Client Partner”',/Indicative route — confirm the sign-off owner with the Client Partner/.test(s1));
 ok('E24','L2 → “Regional review — additional attention” + reason from the fired rule',(await head(L(43)))==='Regional review — additional attention'&&/Involve the Regional Delivery Lead to review the margin gap \(LATAM 43% vs ≥ 44%/.test(await txt()));
 ok('E25','L3 → “Global delivery review — multi-region deal”',(await head(B({geos:['eu','latam','apac'],offerings:[{model:'tm',amount:100000,cur:'USD',margin:{onshore:36,latam:45,apac:48},blendedOnly:false,f:{discount:0}}]})))==='Global delivery review — multi-region deal'&&/Coordinate the Global Delivery Lead and the owning AI Studio/.test(await txt()));
 ok('E26','L4 → “Exception — Head of Studio review”',(await head(L(38)))==='Exception — Head of Studio review'&&/Escalate the specific margin gap .* to the Head of Salesforce Studio, and obtain the applicable AI Studio business sign-off/.test(await txt()));
 ok('E27','Incomplete → “More information needed” with the exact fields',(await head(B({studio:'',offerings:[{model:'tm',amount:'',cur:'USD',margin:{},blendedOnly:false,f:{}}]})))==='More information needed'&&/Select the account-owning AI Studio/.test(await txt())&&/Enter the deal value/.test(await txt()));
 await p.evaluate(()=>{const N=window.__nav;N.load(N.demo().scenarios.find(s=>s.id==='s1').deal)});await p.click('#getroute');await p.waitForTimeout(200);
 /* draft email: no placeholders, no invented address */
 await p.click('.first [data-act=mail]');await p.waitForTimeout(150);
 const mail=await p.evaluate(()=>({to:document.getElementById('m-to').value,s:document.getElementById('m-sub').value,b:document.getElementById('m-body').value}));
 ok('E14','Email: no [placeholders], To empty unless confirmed',!/\[[A-Za-z ]+\]/.test(mail.s+mail.b)&&mail.to==='',JSON.stringify(mail).slice(0,200));
 await p.click('[data-act=close]');
 /* stale + resets */
 await p.fill('#o0-amount','160000');await p.waitForTimeout(150);
 ok('E15','Edit after calculation → route outdated and inert',await p.evaluate(()=>!!document.querySelector('.stale[inert]')&&/Route outdated/.test(document.getElementById('res').innerText)));
 await p.selectOption('#o0-cur','USD');await p.waitForTimeout(150);
 ok('E16','Currency change clears amounts and asks to re-enter',await p.evaluate(()=>document.getElementById('o0-amount').value===''&&/re-enter/i.test(document.getElementById('form').innerText)));
 await p.evaluate(()=>{const N=window.__nav;const d=N.demo().scenarios.find(s=>s.id==='s6').deal;N.load(d)});
 await p.click('[data-act=model][data-v=poc]');await p.waitForTimeout(150);
 ok('E17','Model change resets contextual fields (net revenue gone)',await p.evaluate(()=>!document.getElementById('o0-f-netRevenue')&&window.__nav.R().offs[0].off.f.netRevenue==null));
 /* admin: blocking checks */
 await p.click('#navbtn');await p.waitForTimeout(150);
 await p.click('[data-sec=rule][data-id=tm_latam]');await p.fill('#p-rules-1-target','110');await p.waitForTimeout(100);
 await p.click('[data-act=publish]');await p.waitForTimeout(150);
 ok('E18','Admin: 110% margin blocks publication',!(await p.$('[data-act=doPublish]'))&&/outside/.test(await p.innerText('#md')));
 await p.click('[data-act=close]');await p.click('[data-act=testDraft]');await p.waitForTimeout(100);
 ok('E19','Admin: preview blocked while errors exist',await p.evaluate(()=>!document.getElementById('getroute')));
 await p.click('[data-act=atab][data-v=rules]');await p.click('[data-sec=rule][data-id=tm_latam]');await p.fill('#p-rules-1-target','40');await p.click('[data-act=publish]');await p.waitForTimeout(200);
 const md=await p.innerText('#md');ok('E20','Admin: diff + regression shown before publishing',/Rule changed/.test(md)&&/Changed/.test(md)&&!!(await p.$('[data-act=doPublish]')));
 await p.click('[data-act=close]');
 }catch(e){ok('E--','E2E sequence aborted (UI element missing)',false,e.message.split('\n')[0])}
 /* responsive */
 const RESP=[];
 for(const [w,h] of [[390,844],[320,568],[768,1024],[1440,900]]){const m=await b.newPage({viewport:{width:w,height:h}});m.setDefaultTimeout(3000);try{m.on('pageerror',e=>errs.push(`${w}: ${e.message}`));await m.goto(FILE);await m.waitForTimeout(400);
  await m.evaluate(()=>{const N=window.__nav;N.load(N.demo().scenarios.find(s=>s.id==='s2').deal)});await m.click('#getroute');await m.waitForTimeout(400);
  const r=await m.evaluate(()=>{const sw=document.documentElement.scrollWidth;const small=[...document.querySelectorAll('#main button,#main select,#main input:not([type=checkbox]),#main a')].filter(e=>{const b=e.getBoundingClientRect();return b.width>0&&!e.closest('.stale')&&!e.closest('details:not([open])')&&b.height<44}).map(e=>e.id||e.dataset.act||e.textContent.trim().slice(0,20));
   const lanes=[...document.querySelectorAll('.lane')].map(e=>e.getBoundingClientRect().left);const cta=document.getElementById('getroute').getBoundingClientRect();
   return{sw,small,stacked:lanes.length===2&&lanes[0]===lanes[1],ctaH:cta.height}});
  RESP.push({w,h,...r});
  ok('M'+w,`${w}×${h}: no horizontal scroll, targets ≥44px${w<1180?', lanes stacked':''}`,r.sw<=w&&!r.small.length&&(w>=1180||r.stacked)&&r.ctaH>=44,JSON.stringify(r));
  
  }catch(e){ok('M'+w,`${w}×${h}: responsive check`,false,e.message.split('\n')[0])}await m.close()}
 const all=[...eng,...U];
 for(const r of eng)console.log(`${r.pass?'PASS':'FAIL'} ${r.id} ${r.name} — ${r.got}${r.fails?' | '+r.fails:''}`);
 for(const r of U)console.log(`${r.pass?'PASS':'FAIL'} ${r.id} ${r.name}${r.pass?'':' | '+r.d}`);
 console.log(`\nEngine ${eng.filter(r=>r.pass).length}/${eng.length} · E2E ${U.filter(r=>r.pass).length}/${U.length} · JS errors ${errs.length}${errs.length?' '+errs.slice(0,3).join(' / '):''}`);
 await b.close();process.exit(all.every(r=>r.pass)&&!errs.length?0:1)})();
