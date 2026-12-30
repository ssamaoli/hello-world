/* DOM stability / no-flicker suite for the seller form (fix for the iPhone select bug).
   Usage: node tests/dom-stability.js [index.html]
   Runs on Chromium desktop and on Chromium emulating an iPhone (touch, mobile viewport).
   For every interaction it checks that:
   - the control used and every stable control keep their DOM identity (never re-created);
   - focus stays on the select or input being used;
   - the scroll position does not move;
   - only the contextual slots change. */
const {chromium,devices}=require('playwright');const path=require('path');
const FILE='file://'+path.resolve(process.argv[2]||path.join(__dirname,'..','index.html'));
async function run(label,ctxOpts){
 const b=await chromium.launch();const ctx=await b.newContext(ctxOpts);const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 p.setDefaultTimeout(4000);await p.goto(FILE);await p.waitForTimeout(500);
 await p.evaluate(()=>{
  window.__mut={removed:[],slots:new Set()};
  new MutationObserver(ms=>ms.forEach(m=>{m.removedNodes.forEach(n=>{if(n.nodeType===1)window.__mut.removed.push(n)});const s=m.target.closest&&m.target.closest('[id^=slot-]');if(m.type==='childList'&&(m.removedNodes.length||m.addedNodes.length))window.__mut.slots.add(s?s.id:(m.target.id||m.target.className||m.target.tagName))})).observe(document.getElementById('form'),{childList:true,subtree:true});
  window.__stable=()=>['d-studio','d-sell','d-account','getroute','addOff','d-model','d-products','d-geos'].map(id=>document.getElementById(id)).concat([...document.querySelectorAll('#form [data-act=model],#form [data-act=prod],#form [data-act=geo]')]);
  window.__ref=window.__stable();});
 const R=[];let step=0;
 const act=async(name,sel,fn,{focus=false,grows=false}={})=>{step++;
  const h=await p.$(sel);if(!h){R.push({step,name,pass:false,why:'missing '+sel});return}
  await h.evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(30);
  await p.evaluate(s=>{window.__mut.removed=[];window.__mut.slots=new Set();window.__tgt=document.querySelector(s);window.__y=scrollY;window.__top=window.__tgt.getBoundingClientRect().top},sel);
  await fn(h);await p.waitForTimeout(80);
  const r=await p.evaluate(({focus,grows})=>{const t=window.__tgt;const st=window.__stable();
   const sameShell=st.length===window.__ref.length&&st.every((e,i)=>e===window.__ref[i]);
   const tgtKept=t.isConnected;const shellRemoved=window.__mut.removed.filter(n=>window.__ref.some(e=>n===e||n.contains(e))).length;
   return{sameShell,tgtKept,shellRemoved,focusOk:!focus||document.activeElement===t,dy:Math.abs(scrollY-window.__y),jump:grows?Math.abs([...document.querySelectorAll('#slot-val .off')].pop().getBoundingClientRect().top-window.__top):Math.abs(t.getBoundingClientRect().top-window.__top),slots:[...window.__mut.slots].join(',')||'—',removed:window.__mut.removed.length}},{focus,grows});
  const pass=r.sameShell&&r.tgtKept&&!r.shellRemoved&&r.focusOk&&r.dy<=1&&r.jump<=(grows?24:1);
  R.push({step,name,pass,why:JSON.stringify(r)})};
 const tap=async h=>{if(ctxOpts.hasTouch)await h.tap();else await h.click()};
 const pick=v=>async h=>{await h.focus();await h.selectOption(v)};
 const type=v=>async h=>{await h.focus();await h.fill('');await h.type(String(v),{delay:10})};
 await act('Deal type T&M','[data-act=model][data-v=tm]',tap);
 for(const id of ['core','data','marketing','agentforce','other'])await act('Select product '+id,`[data-act=prod][data-v=${id}]`,tap);
 for(const id of ['core','data','marketing','agentforce','other'])await act('Deselect product '+id,`[data-act=prod][data-v=${id}]`,tap);
 await act('Select product core','[data-act=prod][data-v=core]',tap);
 for(const g of ['latam','eu','apac','apac','na','na'])await act('Toggle region '+g,`[data-act=geo][data-v=${g}]`,tap);
 const sells=['eu','latam','na','apac','nm','eu','latam','eu','na','eu'],studios=['fs','mesh','hlspe','cpg','__ns','fs','hitech','fs','mesh','fs'],curs=['USD','EUR','BRL','USD','EUR','USD','BRL','EUR','USD','EUR'];
 for(let i=0;i<10;i++){
  await act(`#${i+1} Selling market → ${sells[i]}`,'#d-sell',pick(sells[i]),{focus:true});
  await act(`#${i+1} AI Studio → ${studios[i]}`,'#d-studio',pick(studios[i]),{focus:true});
  await act(`#${i+1} Currency → ${curs[i]}`,'#o0-cur',pick(curs[i]),{focus:true});
  await act(`#${i+1} Deal value typed`,'#o0-amount',type(150000+i*50000),{focus:true});
  if(await p.$('#d-globalComplex'))await act(`#${i+1} Complex global delivery → ${i%2?'yes':'no'}`,'#d-globalComplex',pick(i%2?'yes':'no'),{focus:true});
  if(await p.$('#o0-m-latam'))await act(`#${i+1} LATAM margin typed`,'#o0-m-latam',type(40+i),{focus:true});
  if(await p.$('#o0-f-discount'))await act(`#${i+1} Discount typed`,'#o0-f-discount',type(i),{focus:true});
  if(await p.$('#d-client'))await act(`#${i+1} Client → ${i%2?'new':'existing'}`,'#d-client',pick(i%2?'new':'existing'),{focus:true});
 }
 await act('Account name typed','#d-account',type('Fictional account'),{focus:true});
 await act('Deal type Hybrid','[data-act=model][data-v=hybrid]',tap);
 await act('Offering 2 model → Fixed Price','#o1-model',pick('fp'),{focus:true});
 await act('Add an offering (new offering appears where the button was)','#addOff',tap,{grows:true});
 await act('Offering 3 model → AI Pods','#o2-model',pick('aipods'),{focus:true});
 await act('Offering 3 value typed','#o2-amount',type(200000),{focus:true});
 /* removing an offering legitimately removes its own controls; the stable shell must stay */
 step++;{const before=await p.evaluate(()=>{window.__mut.removed=[];return scrollY});await (await p.$('[data-act=rmOff][data-i="2"]')).click();await p.waitForTimeout(80);
  const r=await p.evaluate(()=>{const st=window.__stable();return{same:st.every((e,i)=>e===window.__ref[i]),f:document.activeElement&&document.activeElement.id}});R.push({step,name:'Remove offering 3',pass:r.same&&r.f==='addOff',why:JSON.stringify(r)})}
 await act('Add an offering again','#addOff',tap,{grows:true});
 await act('Back to T&M','[data-act=model][data-v=tm]',tap);
 /* stale messages: errors disappear as soon as the field is fixed */
 await p.click('[data-act=reset]');await p.click('#getroute');await p.waitForTimeout(80);
 const e0=await p.$$eval('#form .ferr',x=>x.length);await p.click('[data-act=model][data-v=tm]');await p.waitForTimeout(80);
 const e1=await p.$$eval('#form .ferr',x=>x.length);const note=await p.innerText('#ctanote');
 R.push({step:++step,name:'Inline errors and missing count update after each answer',pass:await p.evaluate(()=>{const n=window.__nav.R().info.length,f=[...document.querySelectorAll('#form .ferr')].map(e=>e.textContent);return f.length===n&&!f.includes('Select the deal type')&&document.getElementById('ctanote').textContent===n+' to complete'}),why:`errors ${e0}→${e1}, note “${note}”`});
 const ok=R.filter(r=>r.pass).length;
 console.log(`\n== ${label} ==`);R.forEach(r=>{const j=JSON.parse(r.why.startsWith("{")?r.why:"{}");console.log(`${r.pass?"PASS":"FAIL"} ${String(r.step).padStart(3)} ${r.name} — updated: ${j.slots||"—"} · nodes removed ${j.removed??"-"} · scroll Δ ${j.dy??"-"} · control Δ ${j.jump!=null?Math.round(j.jump):"-"}px${r.pass?"":" "+r.why}`)});
 console.log(`${label}: ${ok}/${R.length} interactions stable · JS errors ${errs.length}`);
 const sample=R.filter(r=>r.pass).slice(0,0);await b.close();return R.every(r=>r.pass)&&!errs.length}
(async()=>{const a=await run('Chrome desktop 1366×768',{viewport:{width:1366,height:768}});
 const i=await run('iPhone 13 emulation (Chromium, touch)',{...devices['iPhone 13'],defaultBrowserType:undefined});
 process.exit(a&&i?0:1)})();
