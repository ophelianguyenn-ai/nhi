/* Nhi 2.0 regression: real lesson data, responsive layout and continuous SRS. */
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
const lessons=JSON.parse(fs.readFileSync('lessons.json','utf8')).lessons;
const lesson=lessons.find(l=>l.items.length>=13);
const assert=(cond,msg)=>{if(!cond)throw Error(msg)};
const browser=await puppeteer.launch({headless:true,executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',
 args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-gpu']});
try{
 const page=await browser.newPage(),errors=[];
 page.on('pageerror',e=>errors.push(String(e)));
 await page.setViewport({width:1180,height:860});
 await page.evaluateOnNewDocument(()=>{
  sessionStorage.setItem('nlc-cover-seen','1');
  localStorage.setItem('nlc-prefs-v1',JSON.stringify({fx:false,haptic:false}));
 });
 await page.goto('http://127.0.0.1:8765/#',{waitUntil:'domcontentloaded'});
 await page.waitForSelector('#nhiV2TopNav',{timeout:15000});
 await page.waitForFunction(()=>window.NHI_PLAN_V2?.snapshot?.().lessons.length>10,{timeout:20000});
 const loaded=await page.evaluate(()=>{
  const d=window.NHI_PLAN_V2.snapshot();
  return {lessons:d.lessons.length,items:d.items.length,nav:document.querySelectorAll('#nhiV2TopNav [data-v2-nav]').length,
   backup:!!localStorage.getItem('nhi-v2-rollback-progress-20261117')};
 });
 assert(loaded.lessons>10&&loaded.items>100&&loaded.nav>=7,'2.0 app did not load: '+JSON.stringify(loaded));
 console.log('STEP dashboard');
 await page.$eval('#nhiV2TopNav [data-v2-nav="today"]',e=>e.click());
 await page.waitForSelector('#planBox .nhi-v2-priorities');
 assert(await page.$$eval('#planBox .nhi-v2-priority',es=>es.length)<=3,'Dashboard exceeded 3 priority lessons');
 assert(!!await page.$('#planBox .nhi-v2-hero .nhi-goal-time .nhi-v2-goal-track'),'Minute goal should be inside Today hero');
 assert(!!await page.$('#planBox .nhi-v2-hero .nhi-goal-words .nhi-v2-goal-track'),'Word goal should be inside Today hero');
 assert(!await page.$('#planBox .nhi-today-secondary, #planBox .nhi-calendar-shortcut'),'Separate white Today tiles should be gone');
 const learn=await page.$eval('#planBox .nhi-hero-start',e=>({text:e.textContent,visible:getComputedStyle(e).display!=='none'&&e.getBoundingClientRect().height>36}));
 assert(learn.visible&&learn.text.includes('Học ngay'),'Học ngay must be visible and clickable');
 const priorityColors=await page.$$eval('#planBox .nhi-v2-priority',es=>es.map(e=>e.style.getPropertyValue('--priority-color')));
 assert(priorityColors.length<=1||new Set(priorityColors).size===priorityColors.length,'Priority lesson colors are repeated');
 assert(!!await page.$('#planBox .nhi-v2-start'),'No 10-minute CTA');
 console.log('STEP calendar');
 await page.$eval('#nhiV2TopNav [data-v2-nav="calendar"]',e=>e.click());
 await page.waitForSelector('#planBox .nhi-plan-current');
 assert(!!await page.$('#planBox .nhi-plan-waiting'),'Missing waiting panel');
 assert(!!await page.$('#planBox .nhi-day-separated .nhi-lesson-white'),'Missing separate white lesson cards');
 const groups=await page.$$eval('#planBox .nhi-day-separated[data-date]',es=>es.map(e=>{const fold=e.querySelector('details.nhi-day-fold-v156'),rows=[...e.querySelectorAll('article.nhi-lesson-white')];return {date:e.dataset.date,fold:!!fold,open:fold?.open,summary:!!fold?.querySelector('summary.nhi-lesson-white'),parts:rows.length,counts:rows.filter(x=>x.querySelector('.nhi-sublesson-count-v155')).length};}));
 assert(new Set(groups.map(x=>x.date)).size===groups.length,'Date duplicated across buckets');
 assert(groups.every(x=>x.parts===1?x.counts===0:x.fold&&!x.open&&x.summary&&x.counts===x.parts),'Incorrect day white card or counts: '+JSON.stringify(groups));
 await page.evaluate(()=>document.querySelectorAll('#planBox details.nhi-day-fold-v156').forEach(x=>x.open=true));
 const card=await page.$eval('#planBox .nhi-plan-current article.nhi-lesson-white',e=>({
  height:e.getBoundingClientRect().height,
  width:e.getBoundingClientRect().width,
  layout:getComputedStyle(e).display,
  gridRows:getComputedStyle(e).gridTemplateRows,
  gridColumns:getComputedStyle(e).gridTemplateColumns,
  next:e.querySelector('.nhi-next-review')?.getAttribute('aria-label')||'',
  hiddenDetails:!!e.querySelector('.pstatus,.nhi-compact-resume'),
  children:[...e.children].map(x=>({
    cls:x.className?.baseVal||x.className,
    height:Math.round(x.getBoundingClientRect().height),
    width:Math.round(x.getBoundingClientRect().width),
    grid:getComputedStyle(x).gridArea
  }))
 }));
 assert(card.height<=200&&card.next.includes('Lượt')&&!card.hiddenDetails,'Calendar card should be compact with only next-review footer: '+JSON.stringify(card));
 assert(!await page.$('#planBox .nhi-day-combined'),'Calendar still has combined day cards');
 assert(!await page.$('#planBox .nhi-v2-hero'),'Calendar should not repeat the Today hero');
 assert(!await page.$('#planBox .nhi-v2-review-details'),'Calendar still duplicates the five review dates');
 assert(!await page.$('#planBox .nhi-v2-intro'),'Redundant greeting panel remains');
 // Five review dates are visible in the lesson detail without an extra click.
 await page.evaluate(id=>{location.hash='#/bai/'+id;},lesson.id);
 await page.waitForSelector('#planBox .ppage .psched');
 const reviewRows=await page.$$eval('#planBox .ppage .psched',es=>es.map(x=>x.querySelectorAll('.pchip').length));
 assert(reviewRows.includes(5),'Lesson detail must show all five review dates: '+JSON.stringify(reviewRows));
 await page.$eval('#nhiV2Back',e=>e.click());
 console.log('STEP search');
 await page.$eval('#nhiV2TopNav [data-v2-nav="search"]',e=>e.click());
 await page.waitForSelector('#nhiV2SearchInput');
 await page.$eval('#nhiV2SearchInput',e=>{e.value='원주';e.dispatchEvent(new Event('input',{bubbles:true}));});
 const results=await page.$$eval('#nhiV2Workspace article',es=>es.length);
 assert(results>=1,'Search did not find matching Korean terms');
 console.log('STEP notebooks');
 await page.$eval('#nhiV2TopNav [data-v2-nav="notebook"]',e=>e.click());
 await page.waitForSelector('[data-v2-grammar="0"]');
 await page.$eval('[data-v2-grammar="0"]',e=>{e.value='Tự lưu ghi chú kiểm thử';e.dispatchEvent(new Event('input',{bubbles:true}));});
 assert(await page.evaluate(()=>JSON.parse(localStorage.getItem('nhi-v2-grammar-notes-v1')||'{}')['-아/어야 합니다']==='Tự lưu ghi chú kiểm thử'),'Grammar note not saved');
 console.log('STEP practice quiz');
 await page.$eval('#nhiV2TopNav [data-v2-nav="practice"]',e=>e.click());
 await page.waitForSelector('#nhiV2LessonSelect');
 await page.$eval('#nhiV2LessonSelect',(e,id)=>{e.value=id;e.dispatchEvent(new Event('change',{bubbles:true}));},lesson.id);
 await page.$eval('[data-v2-act="mode:quiz"]',e=>e.click());
 await page.waitForSelector('.nhi-v2-options button');
 await page.$eval('.nhi-v2-options button',e=>e.click());
 assert((await page.evaluate(()=>JSON.parse(localStorage.getItem('nhi-v2-learning-metrics-v1')||'{}').quizzes||[])).length===1,'Quiz score not logged');
 console.log('STEP settings');
 await page.$eval('#nhiV2TopNav [data-v2-nav="search"]',e=>e.click());
 await page.$eval('#nhiV2TopNav [data-v2-nav="practice"]',e=>e.click());
 await page.evaluate(()=>document.querySelector('#nhiV2SettingsTabs')?.querySelector('[data-stab="advanced"]')?.click());
 assert(!!await page.$('#nhiV2SettingsTabs'),'Settings basic/advanced tabs missing');
 console.log('STEP reversible lesson merging');
 const mergeSource=lesson.id,mergeTarget=lessons.find(x=>x.id!==lesson.id&&x.items.length>=8)?.id;
 assert(!!mergeTarget,'No second lesson available for merging');
 await page.$eval('#nhiV2TopNav [data-v2-nav="today"]',e=>e.click());
 await page.evaluate(id=>{location.hash='#/bai/'+id;},mergeSource);
 await page.waitForSelector('#planBox .ppage .nhi-v2-review-heading');
 const beforeMerge=await page.evaluate((from,to)=>{
  const all=window.NHI_PLAN_V2.snapshot().lessons;
  return {total:all.length,source:all.find(x=>x.id===from)?.ids.length,target:all.find(x=>x.id===to)?.ids.length};
 },mergeSource,mergeTarget);
 assert(beforeMerge.source>0&&beforeMerge.target>0,'Merge test lessons not found');
 await page.evaluate(()=>{window.confirm=()=>true;});
 await page.$eval('#planBox .ppage button',()=>{const b=[...document.querySelectorAll('#planBox .ppage button')].find(x=>x.textContent.includes('Cài đặt bài'));if(!b)throw Error('Missing lesson settings');b.click();});
 await page.waitForSelector('#nhiLessonSettings select');
 await page.$eval('#nhiLessonSettings select',(el,id)=>{el.value=id;el.dispatchEvent(new Event('change',{bubbles:true}));},mergeTarget);
 await page.$eval('#nhiLessonSettings .primary',e=>e.click());
 await page.waitForFunction((id,before)=>{
  const arr=window.NHI_PLAN_V2.snapshot().lessons;
  return arr.length===before-1&&arr.some(x=>x.id===id);
 },{},mergeTarget,beforeMerge.total);
 const merged=await page.evaluate((from,to)=>{
  const all=window.NHI_PLAN_V2.snapshot().lessons;
  const dest=all.find(x=>x.id===to);
  return {count:all.length,hasSource:all.some(x=>x.id===from),targetCards:dest?.ids.length||0};
 },mergeSource,mergeTarget);
 assert(!merged.hasSource&&merged.targetCards===beforeMerge.source+beforeMerge.target,
  'Merging lost cards or did not remove source from calendar: '+JSON.stringify(merged));
 await page.$eval('#planBox .ppage button',()=>{const b=[...document.querySelectorAll('#planBox .ppage button')].find(x=>x.textContent.includes('Cài đặt bài'));if(!b)throw Error('Missing settings after merge');b.click();});
 await page.waitForSelector('#nhiLessonSettings .nhi-merge-source-row');
 await page.$eval('#nhiLessonSettings .nhi-merge-source-row button',e=>e.click());
 await page.waitForFunction((n)=>window.NHI_PLAN_V2.snapshot().lessons.length===n,{},beforeMerge.total);
 console.log('STEP uninterrupted lesson and manual resume');
 await page.evaluate(id=>{
  document.querySelector('#nhiV2TopNav [data-v2-nav="today"]').click();
  window.NHI_PLAN_V2.startLessonById(id);
 },lesson.id);
 await page.waitForSelector('#planBox .pcard');
 assert(await page.$eval('#nhiV2TopNav',el=>getComputedStyle(el).display==='none'),
  'Bottom navigation must hide while studying');
 // L must operate the same speech toggle as the card's speaker, without changing AutoRead.
 const audioBefore=await page.evaluate(()=>document.getElementById('autoRead').checked);
 await page.evaluate(()=>{window.NHI_SPEECH.stop();document.activeElement?.blur();});
 await page.keyboard.press('KeyL');
 await page.keyboard.press('KeyL');
 assert(await page.evaluate(before=>document.getElementById('autoRead').checked===before,audioBefore),'L altered automatic speech settings');
 const doneBefore=await page.evaluate(id=>(JSON.parse(localStorage.getItem('viko-plan-v1')||'{}').done?.[id]?.v||[]).length,lesson.id);
 const grading=await page.evaluate(()=>{
  let n=0;
  for(let i=0;i<11;i++){
   const b=document.querySelector('#planBox .prate .nhi-next-v3');
   if(!b)break;
   b.click();n++;
  }
  return n;
 });
 assert(grading===11,'Unable to navigate eleven cards without stopping: '+grading);
 assert(!!await page.$('#planBox .pcard')&&!await page.$('#planBox .nhi-v2-mini-done'),
  'Learning session should not stop at ten cards');
 const state=await page.evaluate(id=>{
  const s=JSON.parse(localStorage.getItem('viko-plan-sess-v1')||'{}');
  const p=JSON.parse(localStorage.getItem('viko-plan-v1')||'{}');
  return {pos:s.pos,done:p.done?.[id]?.v?.length||0,hasCheckpoint:!!document.querySelector('#planBox .nhi-v2-mini-done')};
 },lesson.id);
 assert(state.pos===11&&state.done===doneBefore&&!state.hasCheckpoint,
  'Continuous session has an unwanted checkpoint: '+JSON.stringify(state));
 await page.$eval('#topbar .nhi-study-topbar button',b=>b.click());
 const resumed=await page.evaluate(id=>JSON.parse(localStorage.getItem('viko-plan-v1')||'{}').resumeFull?.[id]?.pos,lesson.id);
 assert(resumed===11,'Manual pause did not save the continuous lesson position: '+resumed);
 console.log('STEP mobile nav');
 await page.setViewport({width:390,height:800});
 await page.$eval('#nhiV2TopNav [data-v2-nav="today"]',e=>e.click());
 const mobile=await page.evaluate(()=>({
  visible:!!document.querySelector('#nhiV2TopNav'),
  nav:(()=>{const r=document.querySelector('#nhiV2TopNav').getBoundingClientRect();return {width:r.width,height:r.height,top:r.top};})(),
  hasDashboard:!!document.querySelector('#planBox .nhi-v2-priorities'),
  width:document.documentElement.scrollWidth,inner:window.innerWidth
 }));
 assert(mobile.hasDashboard&&mobile.nav.width>300&&mobile.width<mobile.inner+60,'Mobile UI broken: '+JSON.stringify(mobile));
 assert(!errors.length,'JavaScript errors: '+errors.join(' | '));
 console.log('NHI UX V2 PASS',JSON.stringify({loaded,results,state,mobile:{width:mobile.width,inner:mobile.inner}}));
}finally{await browser.close();}
