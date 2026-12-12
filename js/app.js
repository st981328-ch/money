"use strict";
/* views: pages, routing, modals, editors */
/* =================== router =================== */
const TITLES={home:"總覽",records:"記錄",stats:"統計",projects:"專案",budgets:"預算",settings:"設定"};
function go(p){
  _monthDir=0;   // navigation is not a month change; don't slide
  if(p==="projects")_projEnter=true;   // cascade the cards in on entry
  if(p==="home")_homeEnter=true;       // stagger the dashboard in on entry
  if(p==="stats"){ui.month=curMonth();ui.statTab="overview";}   // entering analytics always resets to this month's overview
  ui.page=p;
  document.querySelectorAll(".page").forEach(e=>e.classList.remove("active"));
  document.getElementById("page-"+p).classList.add("active");
  document.querySelectorAll(".nav button[data-p]").forEach(b=>b.classList.toggle("on",b.dataset.p===p));
  document.documentElement.classList.toggle("fin-full",p==="home"||p==="records"||p==="stats"||p==="projects"||p==="settings");
  document.documentElement.classList.toggle("pg-projects",p==="projects");
  document.getElementById("pageTitle").textContent=TITLES[p];
  document.getElementById("monthNav").style.visibility=(p==="stats"||p==="budgets")?"visible":"hidden";
  document.getElementById("navAddBtn").classList.toggle("on",p==="records");
  document.querySelector(".pages").scrollTop=0;
  render();
}
/* center + : jump to records when elsewhere, else open the add sheet */
/* center + : first press opens the records ledger; press again there to add a record */
function navAdd(){ if(ui.page!=="records") go("records"); else openAdd(); }
function shiftMonth(d){
  let[y,m]=ui.month.split("-").map(Number);m+=d;
  if(m<1){m=12;y--;}if(m>12){m=1;y++;}
  ui.month=y+"-"+String(m).padStart(2,"0");_monthDir=d<0?-1:1;render();
}
function render(){
  document.getElementById("mlabel").textContent=monthLabel(ui.month);
  if(ui.page==="home")renderHome();
  else if(ui.page==="records")renderRecords();
  else if(ui.page==="stats")renderStats();
  else if(ui.page==="projects")renderProjects();
  else if(ui.page==="budgets")renderBudgets();
  else if(ui.page==="settings")renderSettings();
}

/* =================== records page (day view) =================== */
function dstr(dt){return dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0")+"-"+String(dt.getDate()).padStart(2,"0");}
function selectDay(ds){ui.selDate=ds;ui.month=ds.slice(0,7);render();}
function shiftWeek(dir){const[y,m,d]=ui.selDate.split("-").map(Number);selectDay(dstr(new Date(y,m-1,d+dir*7)));}
function shiftDay(dir){const[y,m,d]=ui.selDate.split("-").map(Number);selectDay(dstr(new Date(y,m-1,d+dir)));}
function bindWeekSwipe(){
  const el=document.getElementById("weekstrip");if(!el)return;let x0=null;
  el.addEventListener("touchstart",e=>{x0=e.touches[0].clientX;},{passive:true});
  el.addEventListener("touchend",e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>40)shiftWeek(dx<0?1:-1);},{passive:true});
}
/* swipe left/right on the day view's blank area -> next/previous day */
function bindDaySwipe(){
  const el=document.querySelector("#page-records .hv-list");if(!el)return;
  let x0=0,y0=0,on=false,horiz=null;
  el.addEventListener("touchstart",e=>{
    if(e.target.closest(".hv-sw")){on=false;return;}
    x0=e.touches[0].clientX;y0=e.touches[0].clientY;on=true;horiz=null;
  },{passive:true});
  el.addEventListener("touchmove",e=>{
    if(!on)return;const dx=e.touches[0].clientX-x0,dy=e.touches[0].clientY-y0;
    if(horiz===null&&(Math.abs(dx)>10||Math.abs(dy)>10))horiz=Math.abs(dx)>Math.abs(dy)*1.3;
    if(horiz&&e.cancelable)e.preventDefault();
  },{passive:false});
  el.addEventListener("touchend",e=>{
    if(!on)return;on=false;const dx=e.changedTouches[0].clientX-x0;
    if(horiz&&Math.abs(dx)>50)shiftDay(dx<0?1:-1);
  });
}
function greeting(){const h=new Date().getHours();return h<5?"夜深了":h<11?"早安":h<18?"午安":"晚安";}
function renderRecords(){
  document.documentElement.classList.add("fin-full");
  const sel=ui.selDate,mo=sel.slice(0,7);
  let mexp=0;recsInMonth(mo).forEach(r=>{if(r.type==="expense")mexp+=baseAmt(r);});
  const cmp=spentCompare(mo,parseInt(sel.slice(8,10),10));
  const day=DB.records.filter(r=>r.date===sel).sort((a,b)=>(b._t||0)-(a._t||0));
  let dexp=0,dinc=0;day.forEach(r=>{if(r.type==="income")dinc+=baseAmt(r);else if(r.type==="expense")dexp+=baseAmt(r);});
  const dtotMain=dexp>0?"−"+fmt(dexp):(dinc>0?"+"+fmt(dinc):fmt(0));
  const dtot=`<div class="hv-daytot"><span class="hv-dt-l">本日總計</span><span class="hv-dt-v">${dtotMain}</span>${(dexp>0&&dinc>0)?`<span class="hv-dt-inc">收入 +${fmt(dinc)}</span>`:""}</div>`;
  const rows=day.length
    ?`${dtot}<div class="hv-rows">${day.map(r=>homeRow(r,true)).join("")}</div>`
    :`<div class="hv-empty"><div class="hv-empty-ic">${IC("wallet")}</div><div class="hv-empty-t">這天還沒有記錄</div><div class="hv-empty-s">按下方 ＋ 記一筆</div></div>`;
  const html=`<div class="homev2">
    <div class="hv-top">
      <div class="hv-head">
        <div class="hv-date">${sel.replace(/-/g,"/")}</div>
        <div class="hv-actions">
          ${sel!==todayStr()?`<button class="hv-today" onclick="selectDay(todayStr())" aria-label="回到今天">今天</button>`:""}
          <div class="hv-circ hv-cal" aria-label="跳到日期">${IC("calendar")}<input type="date" value="${sel}" onchange="selectDay(this.value)"></div>
          <button class="hv-circ" onclick="homeSearch()" aria-label="搜尋">${IC("search")}</button>
        </div>
      </div>
      ${homeStrip(sel)}
      <div class="hv-spent" onclick="go('stats')">
        <div class="hv-spent-l">Spent this month</div>
        <div class="hv-spent-amt">${fmt(mexp)}</div>
        ${cmp?`<div class="hv-spent-cmp ${cmp.cls}">${cmp.arrow} ${cmp.text}</div>`:``}
      </div>
    </div>
    <div class="hv-list">${rows}</div>
  </div>`;
  document.getElementById("page-records").innerHTML=html;
  _flashId=null;   // consumed: only pulse once, right after a save
  bindWeekSwipe();
  bindRowSwipe();
  bindDaySwipe();
}
/* =================== home dashboard (the house-icon landing) =================== */
let _homeEnter=false;
function renderHome(){
  if(!Array.isArray(DB.config.homeTrack)){   // first run: default to 訂閱 / 寵物 if they exist
    DB.config.homeTrack=["訂閱","寵物"].map(nm=>{const c=DB.categories.find(x=>x.name===nm&&x.type==="expense");return c&&c.id;}).filter(Boolean);
    save(true);
  }
  const mo=ui.month,recs=recsInMonth(mo);
  let exp=0,inc=0;const n=recs.length;
  recs.forEach(r=>{const v=baseAmt(r);if(r.type==="expense")exp+=v;else if(r.type==="income")inc+=v;});
  const[y,m]=mo.split("-").map(Number),dim=new Date(y,m,0).getDate();
  const today=todayStr(),curMo=today.slice(0,7),isCur=mo===curMo;
  const elapsed=isCur?parseInt(today.slice(8,10),10):(mo<curMo?dim:0);
  const perDay=elapsed?exp/elapsed:0,projected=isCur?perDay*dim:exp;
  const net=inc-exp,rate=inc>0?Math.round(Math.max(0,net)/inc*100):0;
  const mLbl=(String(y)===curMo.slice(0,4))?(m+"月"):(y+"年"+m+"月");
  // card A: a mini bar per day of the month (spending rhythm; today highlighted, future days faint)
  const byDay=new Array(dim).fill(0);
  recs.forEach(r=>{if(r.type==="expense"){const dd=parseInt(r.date.slice(8,10),10)||0;if(dd>=1&&dd<=dim)byDay[dd-1]+=baseAmt(r);}});
  const maxDay=Math.max(1,...byDay),todayD=isCur?parseInt(today.slice(8,10),10):dim;
  const bars=byDay.map((v,i)=>{const h=v>0?Math.max(6,Math.round(v/maxDay*100)):0;
    const cls=isCur?((i+1)>todayD?" fut":((i+1)===todayD?" tdy":"")):"";
    return `<i class="hd-bar${cls}" data-h="${h}%"></i>`;}).join("");
  // card B: gauge of how much of income was spent (remainder = saved)
  const spentPct=inc>0?Math.min(100,Math.round(exp/inc*100)):(exp>0?100:0);
  const cardA=`<div class="hd-card lime" onclick="go('stats')">
    <div class="hd-ch"><span>${isCur?"本月支出":"當月支出"}</span><span class="hd-cico">${IC("bars")}</span></div>
    <div class="hd-hero" data-to="${Math.round(exp)}">${fmt(Math.round(exp))}</div>
    <div class="hd-sub3">
      <div class="hd-st"><b>${fmt(Math.round(projected))}</b><span>${isCur?"預估月底":"合計"}</span></div>
      <div class="hd-st"><b>${fmt(Math.round(perDay))}</b><span>日均</span></div>
      <div class="hd-st"><b>${n}</b><span>筆</span></div>
    </div>
    <div class="hd-bars">${bars}</div></div>`;
  const cardB=`<div class="hd-card peach" onclick="go('stats')">
    <div class="hd-ch"><span>本月收支</span><span class="hd-cico">${IC("wallet")}</span></div>
    <div class="hd-hero ${net<0?"neg":""}" data-to="${Math.round(net)}">${fmt(net)}</div>
    <div class="hd-sub3">
      <div class="hd-st"><b>${fmt(Math.round(inc))}</b><span>收入</span></div>
      <div class="hd-st"><b>${fmt(Math.round(exp))}</b><span>支出</span></div>
      <div class="hd-st"><b>${rate}%</b><span>存下</span></div>
    </div>
    <div class="hd-gauge"><i class="hd-gfill" data-w="${spentPct}%"></i></div></div>`;
  const totalBud=DB.budgets.find(b=>b.categoryId==="total");
  let budCard;
  if(totalBud&&totalBud.amount>0){
    const bud=totalBud.amount,pct=Math.round(exp/bud*100),over=exp>bud,barw=Math.min(100,pct);
    const barcol=over?"#d2432f":(exp/bud>=0.8?"#e0a458":"#2f7d57");
    budCard=`<div class="hd-bud" onclick="go('budgets')">
      <div class="hd-budh"><span>本月預算</span><span class="hd-bud-pct">${pct}%</span></div>
      <div class="hd-budbar"><i data-w="${barw}%" style="background:${barcol}"></i></div>
      <div class="hd-budmeta"><span>${fmt(Math.round(exp))} / ${fmt(bud)}</span><span class="${over?"over":""}">${over?"超支 "+fmt(Math.round(exp-bud)):"剩 "+fmt(Math.round(bud-exp))}</span></div>
    </div>`;
  }else{
    budCard=`<div class="hd-bud hd-bud-set" onclick="go('budgets')"><span>設定本月預算</span><span class="hd-bud-chev">›</span></div>`;
  }
  const per=ui.homeTrack||"month";
  const trackCard=`<div class="hd-track" id="hdTrack">
    <div class="hd-trh">
      <div class="hd-trh-l"><span>追蹤項目</span><button class="hd-tedit" onclick="openTrackPicker()" aria-label="編輯追蹤分類">${IC("pencil")}</button></div>
      <div class="hd-seg">
        <button data-p="month" class="${per==="month"?"on":""}" onclick="setHomeTrack('month')">本月</button>
        <button data-p="year" class="${per==="year"?"on":""}" onclick="setHomeTrack('year')">本年</button>
        <button data-p="all" class="${per==="all"?"on":""}" onclick="setHomeTrack('all')">全部</button>
      </div>
    </div>
    <div id="hdTrackRows">${trackRowsHtml()}</div></div>`;
  const recent=DB.records.slice().sort((a,b)=>b.date<a.date?-1:b.date>a.date?1:(b._t||0)-(a._t||0)).slice(0,4);
  const recHtml=recent.length?recent.map(r=>homeRow(r)).join(""):`<div class="hd-empty">還沒有記錄，按 ＋ 新增一筆</div>`;
  const ent=_homeEnter;_homeEnter=false;
  const html=`<div class="homed${ent?" hd-enter":""}">
    <div class="hd-top">
      <div><div class="hd-greet">${greeting()}</div><div class="hd-title">總覽</div></div>
      <button class="hd-gear" onclick="go('settings')" aria-label="設定">${IC("settings")}</button>
    </div>
    <div class="hd-monthrow">
      <button class="hd-marrow" onclick="shiftMonth(-1)" aria-label="上個月">${IC("arrow-left")}</button>
      <div class="hd-mlabel">${mLbl}</div>
      <button class="hd-marrow" onclick="shiftMonth(1)" aria-label="下個月">${IC("arrow-right")}</button>
    </div>
    ${cardA}${cardB}${budCard}${trackCard}
    <div class="hd-rech"><span>近期記錄</span><button onclick="go('records')">查看全部 ›</button></div>
    <div class="hd-rec">${recHtml}</div>
  </div>`;
  document.getElementById("page-home").innerHTML=html;
  animateHome();
}
/* grow the day bars + savings gauge from 0, and count the hero numbers up */
function animateHome(){
  const root=document.getElementById("page-home");if(!root)return;
  const setViz=()=>{root.querySelectorAll(".hd-bar").forEach(el=>el.style.height=el.dataset.h);
    root.querySelectorAll(".hd-gfill").forEach(el=>el.style.width=el.dataset.w);
    root.querySelectorAll(".hd-budbar i").forEach(el=>el.style.width=el.dataset.w);};
  if(_rMotion){setViz();root.querySelectorAll(".hd-hero[data-to]").forEach(el=>el.textContent=fmt(Math.round(parseFloat(el.dataset.to)||0)));return;}
  requestAnimationFrame(()=>requestAnimationFrame(()=>{setViz();root.querySelectorAll(".hd-hero[data-to]").forEach(_countMoney);}));
}
function _countMoney(el){
  const to=Math.round(parseFloat(el.dataset.to)||0),dur=760,t0=performance.now();
  const step=now=>{if(!el.isConnected)return;const t=Math.min(1,(now-t0)/dur),e=1-Math.pow(1-t,3);
    el.textContent=fmt(Math.round(to*e));if(t<1)requestAnimationFrame(step);else el.textContent=fmt(to);};
  requestAnimationFrame(step);
}
/* tracked-category card: user-picked expense categories (DB.config.homeTrack = [catId]),
   this-month or whole-year spend, toggled in place */
function _trackRecs(per){
  if(per==="all")return DB.records;
  const y=ui.month.slice(0,4);
  return per==="year"?DB.records.filter(r=>r.date&&r.date.slice(0,4)===y):recsInMonth(ui.month);
}
function _trackSumCat(cat,recs){
  let s=0;recs.forEach(r=>{if(r.type!=="expense")return;const c=catOf(r.categoryId);if(!c)return;
    if(cat.parent){if(c.id===cat.id)s+=baseAmt(r);}else{const m=mainOf(c);if(m&&m.id===cat.id)s+=baseAmt(r);}});
  return s;
}
function trackRowsHtml(){
  const per=ui.homeTrack||"month",recs=_trackRecs(per);
  const rows=(DB.config.homeTrack||[]).map(id=>{const c=catOf(id);if(!c)return "";
    return `<div class="hd-trow"><span class="hd-tic" style="color:${catColor(c)}">${IC(catIcon(c))}</span><span class="hd-tnm">${esc(c.name)}</span><span class="hd-tamt">${fmt(Math.round(_trackSumCat(c,recs)))}</span></div>`;
  }).filter(Boolean).join("");
  return rows||`<div class="hd-tempty">尚未選擇，點右上 ✎ 新增追蹤分類</div>`;
}
function setHomeTrack(p){
  ui.homeTrack=p;
  const rows=document.getElementById("hdTrackRows");if(rows)rows.innerHTML=trackRowsHtml();
  document.querySelectorAll("#hdTrack .hd-seg button").forEach(b=>b.classList.toggle("on",b.dataset.p===p));
}
/* pick which expense categories the dashboard tracks */
let _trackSel=null;
function openTrackPicker(){
  _trackSel=new Set(DB.config.homeTrack||[]);
  const mains=DB.categories.filter(c=>c.type==="expense"&&!c.parent);
  let body=`<div class="tk-list">`;
  mains.forEach(m=>{body+=_tkRow(m,false);DB.categories.filter(s=>s.parent===m.id&&s.type==="expense").forEach(s=>body+=_tkRow(s,true));});
  body+=`</div><button class="btn" onclick="saveTrackPicker()">完成</button>`;
  openSheet("選擇追蹤分類",body);
}
function _tkRow(c,isSub){
  const on=_trackSel.has(c.id);
  return `<div class="tk-row${isSub?" sub":""}${on?" on":""}" onclick="toggleTrackSel('${c.id}',this)">
    <span class="tk-ic" style="color:${catColor(c)}">${IC(catIcon(c))}</span>
    <span class="tk-nm">${esc(c.name)}</span><span class="tk-ck">${on?"✓":""}</span></div>`;
}
function toggleTrackSel(id,el){
  if(_trackSel.has(id))_trackSel.delete(id);else _trackSel.add(id);
  const on=_trackSel.has(id);el.classList.toggle("on",on);el.querySelector(".tk-ck").textContent=on?"✓":"";
}
function saveTrackPicker(){
  DB.config.homeTrack=[..._trackSel];save();closeTopSheet();render();
}
const STAT_TABS=[["overview","總覽"],["detail","明細"],["category","類別"],["rank","排行"],["project","專案"],["name","名稱"]];
const DONUT_PALETTE=["#faba00","#aec8e1","#a3b128","#64748b","#ff2e01","#8b5cf6","#ec4899","#0ea5e9","#f97316","#14b8a6"];
function setStatTab(t){ui.statTab=t;render();}
function monthRange(m){const[y,mo]=m.split("-").map(Number);const last=new Date(y,mo,0).getDate();const p=n=>String(n).padStart(2,"0");return `${y}/${p(mo)}/01 – ${y}/${p(mo)}/${p(last)}`;}
function statCats(recs){
  const by={};
  recs.forEach(r=>{if(r.type!=="expense")return;const m=mainOf(catOf(r.categoryId));if(!m)return;const o=(by[m.id]=by[m.id]||{c:m,v:0,n:0});o.v+=baseAmt(r);o.n++;});
  return Object.values(by).sort((a,b)=>b.v-a.v);
}
function ringDonut(pct,color){
  const r=42.5,C=2*Math.PI*r,p=Math.max(0,Math.min(100,pct)),on=p/100*C;
  // renders empty (dashoffset=C); animateStatCharts() sweeps it to data-off and counts the number up
  return `<svg class="sv-donut" viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="#e8e8e8" stroke-width="15"/>
    <circle class="sv-arc" cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="15"
      stroke-dasharray="${C.toFixed(2)}" stroke-dashoffset="${C.toFixed(2)}" data-off="${(C-on).toFixed(2)}" transform="rotate(-90 50 50)"/>
    <text class="sv-num" x="50" y="50" text-anchor="middle" dominant-baseline="central" font-size="17" font-weight="800" fill="#1c1c1e" data-pct="${p.toFixed(1)}">0.0%</text>
  </svg>`;
}
function homeStrip(sel){
  const[y,m,d]=sel.split("-").map(Number);const dt=new Date(y,m-1,d);
  const off=(dt.getDay()===0?6:dt.getDay()-1);
  const mon=new Date(y,m-1,d-off);const today=todayStr();
  const wl=["M","T","W","T","F","S","S"];
  let labels="",cells="";
  for(let i=0;i<7;i++){
    const cd=new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+i);const ds=dstr(cd);
    labels+=`<div class="hv-wl ${i===6?"sun":""}">${wl[i]}</div>`;
    cells+=`<div class="hv-day ${ds===sel?"sel":""} ${ds===today?"today":""}" onclick="selectDay('${ds}')"><span class="hv-n">${cd.getDate()}</span></div>`;
  }
  return `<div class="hv-wlabels">${labels}</div><div class="hv-strip" id="weekstrip">${cells}</div>`;
}
function homeRow(r,swipe){
  let name,icon,amt,amtcls="";
  if(r.type==="transfer"){
    name=r.note||"轉帳";icon=IC("arrow-left-right");amt="⇄ "+fmt(baseAmt(r));amtcls="xfer";
  }else{
    const c=catOf(r.categoryId);
    name=r.note||(c?catLabel(c):"未分類");icon=IC(catIcon(c));
    amt=(r.type==="income"?"+":"−")+fmt(baseAmt(r));
    if(r.type==="income")amtcls="inc";
  }
  const proj=r.projectId?projOf(r.projectId):null;
  const tag=proj?`<span class="hv-ptag">${esc(proj.name)}</span>`:"";
  const inner=`<span class="hv-ic">${icon}</span><span class="hv-name">${esc(name)}</span>${tag}<span class="hv-amt ${amtcls}">${amt}</span>`;
  if(swipe)return `<div class="hv-sw"><button class="hv-sw-del" onclick="swipeDel('${r.id}')">Delete</button><div class="hv-row${r.id===_flashId?" flash":""}" data-id="${r.id}">${inner}</div></div>`;
  return `<div class="hv-row${r.id===_flashId?" flash":""}" onclick="openAdd('${r.id}')">${inner}</div>`;
}
/* swipe-left a record row to reveal delete; tap still opens the editor */
function bindRowSwipe(){
  const list=document.querySelector("#page-records .hv-rows");if(!list)return;
  let cur=null,sx=0,sy=0,dx=0,moved=false,horiz=null,opened=null;
  const rowEl=el=>el.querySelector(".hv-row");
  const close=el=>{if(el){rowEl(el).style.transform="";el.classList.remove("open");}if(opened===el)opened=null;};
  list.addEventListener("touchstart",e=>{
    if(e.target.closest(".hv-sw-del"))return;
    const el=e.target.closest(".hv-sw");
    if(opened&&opened!==el)close(opened);
    cur=el;if(!cur)return;sx=e.touches[0].clientX;sy=e.touches[0].clientY;dx=0;moved=false;horiz=null;
  },{passive:true});
  list.addEventListener("touchmove",e=>{
    if(!cur)return;dx=e.touches[0].clientX-sx;const dy=e.touches[0].clientY-sy;
    if(horiz===null&&(Math.abs(dx)>8||Math.abs(dy)>8))horiz=Math.abs(dx)>Math.abs(dy);
    if(!horiz)return;moved=true;if(e.cancelable)e.preventDefault();
    const base=cur.classList.contains("open")?-84:0;
    rowEl(cur).style.transform="translateX("+Math.max(-84,Math.min(0,base+dx))+"px)";
  },{passive:false});
  const end=()=>{
    if(!cur)return;const el=cur;cur=null;
    if(!moved){if(el.classList.contains("open"))close(el);else openAdd(rowEl(el).dataset.id);return;}
    if(dx<-42){rowEl(el).style.transform="translateX(-84px)";el.classList.add("open");opened=el;}else close(el);
  };
  list.addEventListener("touchend",end);
  list.addEventListener("touchcancel",()=>{if(cur){close(cur);cur=null;}});
}
function swipeDel(id){DB.records=DB.records.filter(x=>x.id!==id);save();haptic("warn");render();toast("已刪除");}
function spentCompare(mo,dayCutoff){
  const[y,m]=mo.split("-").map(Number);
  const prev=(m===1)?((y-1)+"-12"):(y+"-"+String(m-1).padStart(2,"0"));
  const sum=(mm)=>{let s=0;DB.records.forEach(r=>{if(r.type!=="expense")return;if(r.date.slice(0,7)!==mm)return;if(parseInt(r.date.slice(8,10),10)>dayCutoff)return;s+=baseAmt(r);});return s;};
  const cur=sum(mo),pre=sum(prev);
  if(pre<=0)return null;
  const pct=Math.round((cur-pre)/pre*100);const pm=parseInt(prev.slice(5,7),10);
  const MN=["January","February","March","April","May","June","July","August","September","October","November","December"][pm-1];
  if(pct<0)return{cls:"down",arrow:"↘",text:`${Math.abs(pct)}% less than this time in ${MN}`};
  if(pct>0)return{cls:"up",arrow:"↗",text:`${pct}% more than this time in ${MN}`};
  return{cls:"flat",arrow:"→",text:`same as this time in ${MN}`};
}
function homeSearch(){
  if(document.getElementById("searchOv"))return;
  const ov=document.createElement("div");ov.className="search-ov";ov.id="searchOv";
  ov.innerHTML=`<div class="search-top">
      <div class="search-box">${IC("search")}<input id="searchInput" type="search" enterkeyhint="search" placeholder="搜尋備註、分類、專案、金額" autocomplete="off"></div>
      <button class="search-cancel" onclick="closeSearch()">取消</button>
    </div>
    <div class="search-results" id="searchResults"><div class="search-hint">輸入關鍵字開始搜尋</div></div>`;
  document.body.appendChild(ov);document.documentElement.classList.add("phero-open");
  const inp=ov.querySelector("#searchInput");
  inp.oninput=()=>runSearch(inp.value);
  inp.focus();                                   // within the tap gesture so iOS shows the keyboard
  requestAnimationFrame(()=>ov.classList.add("show"));
}
function closeSearch(){
  const ov=document.getElementById("searchOv");if(!ov)return;
  ov.classList.remove("show");
  setTimeout(()=>{ov.remove();if(!document.getElementById("phero"))document.documentElement.classList.remove("phero-open");},200);
}
function searchMatch(r,q){
  const parts=[];
  if(r.note)parts.push(r.note);
  const c=catOf(r.categoryId);
  if(c){parts.push(c.name,catLabel(c));const m=mainOf(c);if(m&&m!==c)parts.push(m.name,catLabel(m));}
  else if(r.type==="transfer")parts.push("轉帳 transfer");else parts.push("未分類");
  const proj=r.projectId?projOf(r.projectId):null;if(proj)parts.push(proj.name);
  parts.push(String(r.amount),fmt(baseAmt(r)),r.date);
  return parts.join(" ").toLowerCase().includes(q);
}
function runSearch(raw){
  const box=document.getElementById("searchResults");if(!box)return;
  const q=(raw||"").trim().toLowerCase();
  if(!q){box.innerHTML=`<div class="search-hint">輸入關鍵字開始搜尋</div>`;return;}
  const hits=DB.records.filter(r=>searchMatch(r,q)).sort((a,b)=>b.date<a.date?-1:b.date>a.date?1:(b._t||0)-(a._t||0));
  if(!hits.length){box.innerHTML=`<div class="search-hint">找不到「${esc(raw.trim())}」的結果</div>`;return;}
  let exp=0,inc=0;hits.forEach(r=>{if(r.type==="expense")exp+=baseAmt(r);else if(r.type==="income")inc+=baseAmt(r);});
  const groups={};hits.forEach(r=>{(groups[r.date]=groups[r.date]||[]).push(r);});
  let h=`<div class="search-sum">${hits.length} 筆${exp?` · 支出 ${fmt(exp)}`:""}${inc?` · 收入 ${fmt(inc)}`:""}</div>`;
  Object.keys(groups).sort().reverse().forEach(d=>{
    h+=`<div class="daygroup"><div class="dayhead"><span class="ddate">${fmtDay(d)}</span></div><div class="reclist">${groups[d].map(recRow).join("")}</div></div>`;
  });
  box.innerHTML=h;
}
function fmtDay(d){
  const[y,m,dd]=d.split("-").map(Number);const dt=new Date(y,m-1,dd);
  const wk=["日","一","二","三","四","五","六"][dt.getDay()];
  const t=todayStr();
  let pre=(d===t)?"今天 ":"";
  return pre+`${m}/${dd} 週${wk}`;
}
function recRow(r){
  const rc=r.cur||DB.config.baseCur,fgn=isForeign(rc);
  const proj=r.projectId?projOf(r.projectId):null;
  let icon,col,name,note,amt,amtcol,pills="";
  if(r.type==="transfer"){
    const fa=acc(r.accountId),ta=acc(r.toAccountId);
    col=DB.config.accent;icon="🔄";name="轉帳";note=r.note||"";amt=fmtCur(r.amount,rc);amtcol="var(--accent)";
    pills=`<span class="pill">${esc(fa?fa.name:"?")}</span><span class="pill">→ ${esc(ta?ta.name:"?")}</span>`;
  }else{
    const c=catOf(r.categoryId);
    col=catColor(c);icon=IC(catIcon(c));
    name=c?(c.parent?(catLabel(mainOf(c))+"·"+catLabel(c)):catLabel(c)):"未分類";
    note=r.note||"";
    amt=(r.type==="income"?"+":"−")+fmtCur(r.amount,rc);
    amtcol=r.type==="income"?"var(--text)":"var(--expense)";
    if(proj)pills+=`<span class="pill proj" style="border-color:${hex2b(proj.color)};color:${proj.color}">${esc(proj.name)}</span>`;
  }
  if(fgn)note=(note?note+" · ":"")+"≈"+fmt(baseAmt(r));
  return `<div class="rec" onclick="openAdd('${r.id}')">
    <div class="ic" style="background:${hex2(col)};color:${col}">${icon}</div>
    <div class="mid"><div class="rname">${esc(name)}</div>${note?`<div class="rnote">${esc(note)}</div>`:""}</div>
    <div class="rright"><div class="ramt" style="color:${amtcol}">${amt}</div>${pills?`<div class="pills">${pills}</div>`:""}</div></div>`;
}
function hex2b(hex){ // slightly stronger translucent for pill borders
  hex=hex||"#888888";if(hex.length===4)hex="#"+hex[1]+hex[1]+hex[2]+hex[2]+hex[3]+hex[3];
  const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},.45)`;
}
function hex2(hex){ // translucent bg from hex
  hex=hex||"#888888";if(hex.length===4)hex="#"+hex[1]+hex[1]+hex[2]+hex[2]+hex[3]+hex[3];
  const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},.15)`;
}

/* =================== stats page =================== */
function renderStats(){
  document.documentElement.classList.add("fin-full");
  const tab=ui.statTab||"overview";
  const recs=recsInMonth(ui.month);
  const top=`<div class="sv-top">
      <div class="sv-title">Monthly Report</div>
      <div class="sv-icon">${IC("bars")}</div>
    </div>
    <div class="sv-month">
      <button onclick="shiftMonth(-1)" aria-label="上個月">${IC("arrow-left")}</button>
      <span>${monthRange(ui.month)}</span>
      <button onclick="shiftMonth(1)" aria-label="下個月">${IC("arrow-right")}</button>
    </div>
    <div class="sv-tabs">${STAT_TABS.map(([k,t])=>`<button class="${tab===k?"on":""}" onclick="setStatTab('${k}')">${t}</button>`).join("")}</div>`;
  let body;
  if(tab==="detail")body=statDetail(recs);
  else if(tab==="category")body=statCategory(recs);
  else if(tab==="rank")body=statRank(recs);
  else if(tab==="project")body=statProject(recs);
  else if(tab==="name")body=statName(recs);
  else body=statOverview(recs);
  document.getElementById("page-stats").innerHTML=`<div class="statv2">${top}<div class="sv-body">${body}</div></div>`;
  const dir=_monthDir;_monthDir=0;
  if(dir){
    const sb=document.querySelector("#page-stats .sv-body"),cls=dir>0?"sv-from-right":"sv-from-left";
    const els=sb&&sb.querySelectorAll(".sv-sum, .sv-dcol, .sv-item, .sv-catwrap, .sv-dhead, .sv-h, .sv-empty");
    if(els&&els.length)els.forEach((el,i)=>{if(i>22)return;el.classList.add(cls);el.style.animationDelay=(i*0.045)+"s";});  // staggered cascade
    else if(sb)sb.classList.add(cls);
  }
  requestAnimationFrame(()=>requestAnimationFrame(animateStatCharts));
}
/* ---- entrance animations for the analytics charts: ring sweep + count-up + bar fill ---- */
let _statGen=0,_monthDir=0,_projEnter=false;
function _countUp(el,to,dur){
  if(_rMotion){el.textContent=to.toFixed(1)+"%";return;}
  const gen=_statGen,start=performance.now();
  const step=now=>{
    if(gen!==_statGen||!el.isConnected)return;
    const t=Math.min(1,(now-start)/dur),e=1-Math.pow(1-t,3);   // easeOutCubic
    el.textContent=(to*e).toFixed(1)+"%";
    if(t<1)requestAnimationFrame(step);else el.textContent=to.toFixed(1)+"%";
  };
  requestAnimationFrame(step);
}
function _sweepCharts(root){
  if(!root)return;
  root.querySelectorAll(".sv-arc").forEach(el=>{void el.getBoundingClientRect();el.style.strokeDashoffset=el.dataset.off;});
  root.querySelectorAll(".sv-sfill").forEach(el=>{void el.getBoundingClientRect();el.style.width=el.dataset.w;});
  root.querySelectorAll(".sv-num").forEach(el=>_countUp(el,parseFloat(el.dataset.pct)||0,950));
  root.querySelectorAll(".sv-trendline").forEach(el=>{void el.getBoundingClientRect();el.style.strokeDashoffset="0";});
  root.querySelectorAll(".sv-trendarea").forEach(el=>{void el.getBoundingClientRect();el.style.opacity="1";});
}
function animateStatCharts(){_statGen++;_sweepCharts(document.getElementById("page-stats"));}   // _statGen bump invalidates count-ups still running from a previous render
/* last n months of expense totals, ending at endMonth */
function _monthTrend(endMonth,n){
  const parts=endMonth.split("-").map(Number),y=parts[0],m=parts[1];const out=[];
  for(let i=n-1;i>=0;i--){const dt=new Date(y,m-1-i,1);const mm=dt.getFullYear()+"-"+String(dt.getMonth()+1).padStart(2,"0");
    let e=0;DB.records.forEach(r=>{if(r.type==="expense"&&r.date&&r.date.slice(0,7)===mm)e+=baseAmt(r);});
    out.push({m:mm,label:(dt.getMonth()+1)+"月",exp:e});}
  return out;
}
function jumpMonth(m){if(m===ui.month)return;_monthDir=m>ui.month?1:-1;ui.month=m;ui.statTab="overview";render();}
function _trendSection(tr){
  const n=tr.length,cur=tr[n-1].exp,prev=n>1?tr[n-2].exp:0;
  const mom=prev>0?Math.round((cur-prev)/prev*100):null;
  const momStr=mom==null?"—":mom>0?("較上月 ↑"+mom+"%"):mom<0?("較上月 ↓"+Math.abs(mom)+"%"):"與上月持平";
  const momCls=mom==null?"":mom>0?"up":mom<0?"down":"";
  const W=328,H=112,PAD=12,innerW=W-PAD*2,top=10,bh=H-26,maxE=Math.max(1,...tr.map(d=>d.exp));
  const X=i=>PAD+(n>1?innerW*i/(n-1):innerW/2),Y=d=>top+(bh-top)*(1-d.exp/maxE);
  const pts=tr.map((d,i)=>({x:X(i),y:Y(d),d}));
  const line=pts.map((p,i)=>(i?"L":"M")+p.x.toFixed(1)+" "+p.y.toFixed(1)).join(" ");
  const area="M"+pts[0].x.toFixed(1)+" "+bh+" "+pts.map(p=>"L"+p.x.toFixed(1)+" "+p.y.toFixed(1)).join(" ")+" L"+pts[n-1].x.toFixed(1)+" "+bh+" Z";
  const dots=pts.map((p,i)=>`<circle class="sv-trenddot${i===n-1?" cur":""}" cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${i===n-1?4:2.6}"/>`).join("");
  const labels=pts.map(p=>`<text class="sv-trendlbl" x="${p.x.toFixed(1)}" y="${H-5}" text-anchor="middle">${p.d.label}</text>`).join("");
  const slot=innerW/((n-1)||1);
  const zones=pts.map(p=>`<rect x="${(p.x-slot/2).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${H}" fill="transparent" style="cursor:pointer" onclick="jumpMonth('${p.d.m}')"/>`).join("");
  return `<div class="sv-trendhead"><span>每月趨勢</span><span class="sv-mom ${momCls}">${momStr}</span></div>
    <svg class="sv-trend" viewBox="0 0 ${W} ${H}"><path class="sv-trendarea" d="${area}"/><path class="sv-trendline" pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:1" d="${line}"/>${dots}${labels}${zones}</svg>`;
}
function statOverview(recs){
  let exp=0,inc=0,expN=0,incN=0;
  recs.forEach(r=>{const v=baseAmt(r);if(r.type==="expense"){exp+=v;expN++;}else if(r.type==="income"){inc+=v;incN++;}});
  const total=inc-exp,maxv=Math.max(exp,inc,Math.abs(total),1);
  const bar=(label,cnt,val,frac,color,sign)=>`<div class="sv-sum">
      <span class="sv-slabel">${label}</span><span class="sv-sbadge">${cnt}</span>
      <div class="sv-sbar"><div class="sv-sfill" style="width:0;background:${color}" data-w="${(frac*100).toFixed(1)}%"></div></div>
      <span class="sv-samt" style="color:${color}">${sign}${fmt(val)}</span></div>`;
  const top3=statCats(recs).slice(0,3);
  const trendHTML=_trendSection(_monthTrend(ui.month,6));
  const donuts=top3.length
    ?top3.map((x,i)=>`<div class="sv-dcol tap" onclick="openTypeDrill('${x.c.id}')">${ringDonut(exp>0?x.v/exp*100:0,catColor(x.c))}
        <div class="sv-dname">${esc(catLabel(x.c))}</div><div class="sv-damt">${fmt(x.v)}</div></div>`).join("")
    :`<div class="sv-empty">本月尚無支出</div>`;
  return `<div class="sv-sums">
      ${bar("EXP",expN,exp,exp/maxv,"#ff2e01","−")}
      ${bar("INC",incN,inc,inc/maxv,"var(--ink)","+")}
      <div class="sv-divider"></div>
      ${bar("TOTAL",expN+incN,Math.abs(total),Math.abs(total)/maxv,total>=0?"var(--ink)":"#ff2e01",total>=0?"+":"−")}
    </div>
    ${trendHTML}
    <div class="sv-h">Type</div>
    <div class="sv-donuts">${donuts}</div>`;
}
/* tap a Type donut → list every expense in that main category this month, high→low */
function openTypeDrill(mainId){
  const main=catOf(mainId);if(!main)return;
  const recs=recsInMonth(ui.month)
    .filter(r=>r.type==="expense"&&((mainOf(catOf(r.categoryId))||{}).id===mainId))
    .sort((a,b)=>baseAmt(b)-baseAmt(a));
  const total=recs.reduce((s,r)=>s+baseAmt(r),0);
  const col=catColor(main);
  let body;
  if(!recs.length){body=`<div class="sv-empty">本月沒有${esc(catLabel(main))}支出</div>`;}
  else{
    const rows=recs.map((r,i)=>{
      const c=catOf(r.categoryId);
      const nm=r.note||(c?catLabel(c):catLabel(main));
      const sub=(c&&c.parent)?catLabel(c):"";
      const meta=(sub?sub+" · ":"")+r.date.slice(5).replace("-","/");
      return `<div class="sv-item td-row" onclick="closeTopSheet();openAdd('${r.id}')">
        <span class="sv-rank">${i+1}</span>
        <span class="td-mid"><span class="td-nm">${esc(nm)}</span><span class="td-sub">${esc(meta)}</span></span>
        <span class="sv-iamt">${fmt(baseAmt(r))}</span></div>`;
    }).join("");
    body=`<div class="td-sum"><span>${recs.length} 筆</span><span class="td-total" style="color:${col}">${fmt(total)}</span></div>
      <div class="sv-list td-list">${rows}</div>`;
  }
  openSheet(catLabel(main),body);
}
function statDetail(recs){
  if(!recs.length)return `<div class="sv-empty">本月尚無記錄</div>`;
  const sorted=[...recs].sort((a,b)=>b.date<a.date?-1:b.date>a.date?1:(b._t||0)-(a._t||0));
  const groups={};sorted.forEach(r=>{(groups[r.date]=groups[r.date]||[]).push(r);});
  let h="";
  Object.keys(groups).sort().reverse().forEach(d=>{
    const rows=groups[d].map(r=>{
      let nm,cls="",sign="−",ic;
      if(r.type==="transfer"){nm=r.note||"轉帳";ic=IC("arrow-left-right");sign="⇄ ";cls="xfer";}
      else{const c=catOf(r.categoryId);nm=r.note||(c?catLabel(c):"未分類");ic=IC(catIcon(c));if(r.type==="income"){sign="+";cls="inc";}}
      const proj=r.projectId?projOf(r.projectId):null;
      const tag=proj?`<span class="sv-ptag">${esc(proj.name)}</span>`:"";
      return `<div class="sv-item" onclick="openAdd('${r.id}')"><span class="sv-ic">${ic}</span><span class="sv-iname">${esc(nm)}</span>${tag}<span class="sv-iamt ${cls}">${sign}${fmt(baseAmt(r))}</span></div>`;
    }).join("");
    h+=`<div class="sv-dhead">${fmtDay(d)}</div>${rows}`;
  });
  return `<div class="sv-list">${h}</div>`;
}
let _pieMeta=[],_pieSel=-1,_pieTotal=0;
function statCategory(recs){
  const cats=statCats(recs);if(!cats.length)return `<div class="sv-empty">本月尚無支出</div>`;
  const exp=cats.reduce((s,x)=>s+x.v,0);
  _pieSel=-1;_pieTotal=exp;
  _pieMeta=cats.map((x,i)=>({name:catLabel(x.c),v:x.v,pct:exp>0?x.v/exp*100:0,color:catColor(x.c)}));
  const slices=_pieMeta.map(m=>({value:m.v,color:m.color}));
  const list=cats.map((x,i)=>`<div class="sv-item sv-catrow" data-i="${i}" onclick="selectPieSlice(${i})">
      <span class="sv-dot" style="background:${catColor(x.c)}"></span>
      <span class="sv-iname">${esc(catLabel(x.c))}</span>
      <span class="sv-ipct">${(exp>0?x.v/exp*100:0).toFixed(1)}%</span>
      <span class="sv-iamt">${fmt(x.v)}</span></div>`).join("");
  return `<div class="sv-catwrap">${donutSVG(slices,exp)}</div><div class="sv-list">${list}</div>`;
}
/* tap a pie slice (or its list row) to reveal that category + its share in the centre */
function selectPieSlice(i){
  const svg=document.querySelector("#page-stats .sv-catwrap svg");if(!svg||!_pieMeta[i])return;
  _pieSel=(_pieSel===i)?-1:i;
  haptic("tap");
  svg.querySelectorAll(".sv-slice").forEach(el=>{const si=+el.dataset.i;
    el.classList.toggle("sel",si===_pieSel);
    el.classList.toggle("dim",_pieSel>=0&&si!==_pieSel);});
  document.querySelectorAll("#page-stats .sv-catrow").forEach(el=>el.classList.toggle("sel",+el.dataset.i===_pieSel));
  const top=document.getElementById("pieCTop"),bot=document.getElementById("pieCBot");
  if(!top||!bot)return;
  // use inline style.fill — a presentation `fill` attribute loses to the `.sv-catwrap text` CSS rule
  if(_pieSel<0){top.textContent="共";top.style.fill="";bot.textContent=fmt(_pieTotal);bot.style.fill="";}
  else{const m=_pieMeta[_pieSel];top.textContent=m.name;top.style.fill=m.color;bot.textContent=m.pct.toFixed(1)+"%";bot.style.fill=m.color;}
}
function statRank(recs){
  const exp=recs.filter(r=>r.type==="expense").sort((a,b)=>baseAmt(b)-baseAmt(a)).slice(0,30);
  if(!exp.length)return `<div class="sv-empty">本月尚無支出</div>`;
  const list=exp.map((r,i)=>{const c=catOf(r.categoryId);const nm=r.note||(c?catLabel(c):"未分類");
    return `<div class="sv-item" onclick="openAdd('${r.id}')">
      <span class="sv-rank">${i+1}</span>
      <span class="sv-iname">${esc(nm)}</span>
      <span class="sv-idate">${r.date.slice(5).replace("-","/")}</span>
      <span class="sv-iamt">${fmt(baseAmt(r))}</span></div>`;}).join("");
  return `<div class="sv-list">${list}</div>`;
}
function statProject(recs){
  const by={};
  recs.forEach(r=>{if(r.type!=="expense")return;const k=r.projectId||"__none";by[k]=(by[k]||0)+baseAmt(r);});
  const keys=Object.keys(by);if(!keys.length)return `<div class="sv-empty">本月尚無支出</div>`;
  const exp=keys.reduce((s,k)=>s+by[k],0);
  const list=keys.sort((a,b)=>by[b]-by[a]).map((k,i)=>{
    const nm=k==="__none"?"（未歸專案）":((projOf(k)||{}).name||"專案");
    return `<div class="sv-item">
      <span class="sv-dot" style="background:${DONUT_PALETTE[i%DONUT_PALETTE.length]}"></span>
      <span class="sv-iname">${esc(nm)}</span>
      <span class="sv-ipct">${exp>0?(by[k]/exp*100).toFixed(1):0}%</span>
      <span class="sv-iamt">${fmt(by[k])}</span></div>`;}).join("");
  return `<div class="sv-list">${list}</div>`;
}
function statName(recs){
  const by={};
  recs.forEach(r=>{if(r.type!=="expense")return;const nm=(r.note||"").trim()||"（無備註）";const o=(by[nm]=by[nm]||{v:0,n:0});o.v+=baseAmt(r);o.n++;});
  const arr=Object.entries(by).map(([nm,o])=>({nm,v:o.v,n:o.n})).sort((a,b)=>b.v-a.v).slice(0,40);
  if(!arr.length)return `<div class="sv-empty">本月尚無支出</div>`;
  const list=arr.map(x=>`<div class="sv-item">
      <span class="sv-iname">${esc(x.nm)}</span>
      <span class="sv-icnt">${x.n} 筆</span>
      <span class="sv-iamt">${fmt(x.v)}</span></div>`).join("");
  return `<div class="sv-list">${list}</div>`;
}
function donutSVG(slices,total){
  const R=68,r=44,cx=90,cy=90;let a0=-Math.PI/2;
  let paths="";
  slices.forEach((s,i)=>{
    const frac=s.value/total;let a1=a0+frac*Math.PI*2;
    if(frac>=0.9999){ // full circle
      paths+=`<circle class="sv-slice" data-i="${i}" onclick="selectPieSlice(${i})" cx="${cx}" cy="${cy}" r="${(R+r)/2}" fill="none" stroke="${s.color}" stroke-width="${R-r}"/>`;
    }else{
      paths+=arc(cx,cy,R,r,a0,a1,s.color,i);
    }
    a0=a1;
  });
  return `<svg width="180" height="180" viewBox="0 0 180 180">${paths}
    <text id="pieCTop" x="90" y="82" text-anchor="middle" font-size="11" fill="var(--text2)">共</text>
    <text id="pieCBot" x="90" y="104" text-anchor="middle" font-size="17" font-weight="700" fill="var(--text)">${fmt(total)}</text></svg>`;
}
function arc(cx,cy,R,r,a0,a1,color,i){
  const p=(rad,ang)=>[cx+rad*Math.cos(ang),cy+rad*Math.sin(ang)];
  const large=(a1-a0)>Math.PI?1:0;
  const[x1,y1]=p(R,a0),[x2,y2]=p(R,a1),[x3,y3]=p(r,a1),[x4,y4]=p(r,a0);
  const hook=(i==null)?"":` class="sv-slice" data-i="${i}" onclick="selectPieSlice(${i})"`;
  return `<path${hook} d="M${x1} ${y1} A${R} ${R} 0 ${large} 1 ${x2} ${y2} L${x3} ${y3} A${r} ${r} 0 ${large} 0 ${x4} ${y4} Z" fill="${color}"/>`;
}
/* =================== budgets page =================== */
function budSpent(catId,recs){
  const c=catOf(catId);if(!c)return 0;const isMain=!c.parent;let s=0;
  recs.forEach(r=>{const rc=catOf(r.categoryId);if(!rc)return;const match=isMain?((mainOf(rc)||{}).id===catId):(r.categoryId===catId);if(match)s+=baseAmt(r);});
  return s;
}
function renderBudgets(){
  const recs=recsInMonth(ui.month).filter(r=>r.type==="expense");
  let totalExp=0;recs.forEach(r=>{totalExp+=baseAmt(r);});
  const totalBud=DB.budgets.find(b=>b.categoryId==="total");
  let html="";
  if(totalBud){
    html+=`<div class="card"><div class="bud" onclick="openBudget('total')">
      ${budBar("本月總預算","target",DB.config.accent,totalExp,totalBud.amount)}</div></div>`;
  }else{
    html+=`<div class="card"><div class="row" onclick="openBudget('total')"><div class="ic" style="background:${hex2(DB.config.accent)};color:var(--accent)">${IC("target")}</div><div class="mid"><div class="rtitle">設定總預算</div><div class="rsub">設定每月總支出上限</div></div><div class="chev" style="color:var(--text3)">›</div></div></div>`;
  }
  const catBuds=DB.budgets.filter(b=>b.categoryId!=="total");
  html+=`<div class="card"><div class="card-h">分類預算</div>`;
  if(!catBuds.length)html+=`<div class="empty" style="padding:26px">尚未設定分類預算</div>`;
  catBuds.forEach(b=>{
    const c=catOf(b.categoryId);if(!c)return;
    const nm=c.parent?(catLabel(mainOf(c))+"·"+catLabel(c)):catLabel(c);
    html+=`<div class="bud" onclick="openBudget('${b.categoryId}')">${budBar(nm,catIcon(c),catColor(c),budSpent(b.categoryId,recs),b.amount)}</div>`;
  });
  html+=`</div><button class="btn ghost" onclick="openBudget()">＋ 新增分類預算</button>`;
  document.getElementById("page-budgets").innerHTML=html;
}
function budBar(name,icon,color,spent,budget){
  const pct=budget>0?spent/budget*100:0;
  const over=pct>=100;
  const barcol=over?"var(--expense)":pct>=80?"#f59e0b":"var(--text)";
  const left=budget-spent;
  return `<div class="bhead"><div class="bname"><span class="ic" style="background:${hex2(color)};color:${color}">${IC(icon)}</span>${esc(name)}</div>
    <div class="bnum">${fmt(spent)} / ${fmt(budget)}</div></div>
    <div class="pbar"><i style="width:${Math.min(100,pct)}%;background:${barcol}"></i></div>
    <div class="bnum" style="margin-top:6px;text-align:right;color:${over?"var(--expense)":"var(--text2)"}">${over?"超支 "+fmt(-left):"剩餘 "+fmt(left)} · ${pct.toFixed(0)}%</div>`;
}

/* =================== projects page =================== */
function projStats(pid){
  let inc=0,exp=0,n=0,byCat={};
  DB.records.forEach(r=>{if(r.projectId!==pid)return;n++;const v=baseAmt(r);
    if(r.type==="income")inc+=v;else if(r.type==="expense"){exp+=v;const m=mainOf(catOf(r.categoryId));if(m)byCat[m.id]=(byCat[m.id]||0)+v;}});
  return {inc,exp,net:inc-exp,n,byCat};
}
function projDateRange(pid){
  let mn=null,mx=null;
  DB.records.forEach(r=>{if(r.projectId!==pid||!r.date)return;if(mn===null||r.date<mn)mn=r.date;if(mx===null||r.date>mx)mx=r.date;});
  return mn?{start:mn,end:mx}:null;
}
function fmtRange(dr){
  if(!dr)return "尚無記錄";
  const f=d=>d.replace(/-/g,"/");
  return dr.start===dr.end?f(dr.start):f(dr.start)+" – "+f(dr.end);
}
function projYears(){
  const s=new Set();
  DB.records.forEach(r=>{if(r.projectId&&r.date)s.add(r.date.slice(0,4));});
  return[...s].sort().reverse();
}
function projInYear(pid,y){return DB.records.some(r=>r.projectId===pid&&r.date&&r.date.slice(0,4)===y);}
function setProjView(v){ui.projView=v;render();}
function cycleProjYear(){
  const ys=projYears();if(!ys.length)return;
  const opts=[null,...ys];let i=opts.indexOf(ui.projYear);
  ui.projYear=opts[(i+1)%opts.length];render();
}
function projFilter(q){
  q=(q||"").trim().toLowerCase();
  document.querySelectorAll("#page-projects [data-pname]").forEach(el=>{
    el.style.display=(!q||el.dataset.pname.toLowerCase().indexOf(q)>=0)?"":"none";
  });
}
function toggleProjSearch(){
  const w=document.getElementById("pv-search");if(!w)return;
  const open=w.classList.toggle("show");
  document.querySelector(".pv-circ.search").classList.toggle("on",open);
  const inp=w.querySelector("input");
  if(open){inp.focus();}else{inp.value="";projFilter("");}
}
function renderProjects(){
  const yearLbl=ui.projYear||"全部";
  const top=`<div class="pv-top">
      <div class="pv-title">Projects</div>
      <div class="pv-actions">
        <button class="pv-pill" onclick="cycleProjYear()">${yearLbl} ${IC("chevron-down")}</button>
        <button class="pv-circ search" onclick="toggleProjSearch()" aria-label="搜尋">${IC("search")}</button>
        <button class="pv-circ toggle" onclick="setProjView('${ui.projView==="card"?"list":"card"}')" aria-label="切換檢視">${IC(ui.projView==="card"?"list":"grid")}</button>
      </div>
    </div>
    <div class="pv-search" id="pv-search"><input type="text" placeholder="搜尋專案名稱" oninput="projFilter(this.value)"></div>`;
  if(!DB.projects.length){
    document.getElementById("page-projects").innerHTML=`<div class="projv2">${top}
      <div class="pv-empty"><div class="big">${IC("folder")}</div>還沒有專案<br>用專案把一趟旅遊、一個活動的收支獨立歸在一起追蹤
      <button class="btn ghost" style="margin-top:16px;max-width:220px" onclick="openProjectEdit()">＋ 新增專案</button></div></div>`;
    return;
  }
  let list=DB.projects.map(p=>({p,s:projStats(p.id),dr:projDateRange(p.id)})).sort((a,b)=>b.s.n-a.s.n);
  if(ui.projYear)list=list.filter(x=>projInYear(x.p.id,ui.projYear));
  let body;
  if(ui.projView==="list"){
    const rows=list.map(({p,s,dr})=>`<div class="pv-row" data-pname="${esc(p.name)}" onclick="openProjectHero('${p.id}')">
        <div class="pv-rinfo"><div class="pv-rname">${esc(p.name)}</div><div class="pv-rdate">${fmtRange(dr)}</div></div>
        <div class="pv-rtotal">${fmt(s.exp)}</div></div>`).join("");
    body=`<div class="pv-list">${rows||`<div class="pv-empty-sm">這一年沒有專案</div>`}</div>`;
  }else{
    // two-column flex masonry (left-right order; no multicol artifacts) of tilted floating cards.
    // on page entry, cards cascade in with a staggered delay (i = list/row order)
    const ent=_projEnter;_projEnter=false;
    const card=(p,i)=>{
      const cap=`<div class="pc-cap">${esc(p.name)}</div>`,t=projTilt(p.id);
      const ex=ent?` enter`:"",dl=ent?`;animation-delay:${(Math.min(i,16)*0.05).toFixed(2)}s`:"";
      if(p.cover)return `<div class="projcard img${ex}" data-pid="${p.id}" data-pname="${esc(p.name)}" data-rot="${t}" style="--rot:${t}deg${dl}" onclick="openProjectHero('${p.id}',this)"><img src="${p.cover}" alt="" draggable="false"><i class="pc-glare"></i>${cap}</div>`;
      const col=projColor(p),tc=inkOn(col),letter=esc((p.name||"?").trim().charAt(0)||"?");
      return `<div class="projcard plain${ex}" data-pid="${p.id}" data-pname="${esc(p.name)}" data-rot="${t}" style="background:${col};--rot:${t}deg;--pc-tc:${tc}${dl}" onclick="openProjectHero('${p.id}',this)"><span class="pc-letter">${letter}</span><i class="pc-glare"></i>${cap}</div>`;
    };
    if(!list.length)body=`<div class="projgrid"><div class="pv-empty-sm">這一年沒有專案</div></div>`;
    else{const a=[],bcol=[];list.forEach((x,i)=>(i%2?bcol:a).push(card(x.p,i)));
      body=`<div class="projgrid"><div class="pcol">${a.join("")}</div><div class="pcol">${bcol.join("")}</div></div>`;}
  }
  document.getElementById("page-projects").innerHTML=`<div class="projv2">${top}
    <div class="pv-body">${body}
      <button class="pv-add" onclick="openProjectEdit()">${IC("plus")} 新增專案</button>
    </div></div>`;
  if(ui.projView!=="list")bindCardTilt();
}
/* 3D press-tilt: cards lean toward the finger with a light glare, then spring back to their tossed tilt */
function bindCardTilt(){
  if(_rMotion)return;
  document.querySelectorAll("#page-projects .projgrid .projcard").forEach(el=>{
    const rot=parseFloat(el.dataset.rot||"0")||0;let rect=null,on=false;
    const apply=(cx,cy)=>{
      if(!rect)return;
      const px=Math.max(0,Math.min(1,(cx-rect.left)/rect.width)),py=Math.max(0,Math.min(1,(cy-rect.top)/rect.height));
      const ry=(px-.5)*15,rx=-(py-.5)*15;
      el.style.transform=`perspective(680px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) rotate(${rot}deg) scale(1.06)`;
      el.style.setProperty("--gx",(px*100).toFixed(1)+"%");el.style.setProperty("--gy",(py*100).toFixed(1)+"%");
    };
    const down=e=>{rect=el.getBoundingClientRect();on=true;el.classList.add("pc-press");apply(e.clientX,e.clientY);};
    const move=e=>{if(on)apply(e.clientX,e.clientY);};
    const reset=()=>{if(!on)return;on=false;el.classList.remove("pc-press");el.style.transform="";el.style.removeProperty("--gx");el.style.removeProperty("--gy");};
    el.addEventListener("pointerdown",down);
    el.addEventListener("pointermove",move);
    el.addEventListener("pointerup",reset);
    el.addEventListener("pointercancel",reset);
    el.addEventListener("pointerleave",reset);
  });
}
function setProjActive(pid){ui.projActive=pid;render();}
/* stable small tilt per project id (~ -2.6deg .. +2.6deg) for a casual, tossed-card look */
function projTilt(id){let h=0;for(let i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))>>>0;return (((h%9)-4)*0.65).toFixed(2);}
/* cover-less project cards take a colour from the main-category palette actually in use (CAT_SKIN) */
function projColorPool(){
  const seen=new Set(),pool=[];
  (DB.categories||[]).forEach(c=>{if(c.parent)return;const sk=CAT_SKIN[c.name];if(sk&&sk[0]&&!seen.has(sk[0])){seen.add(sk[0]);pool.push(sk[0]);}});
  return pool.length?pool:["#6C84C0","#F1A258","#D53128","#FF9A93","#68773E","#B6E8E7"];
}
function projColor(p){const pool=projColorPool(),id=(p&&(p.id||p.name))||"";let h=0;for(let i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))>>>0;return pool[h%pool.length];}
/* readable ink/white on a given background by luminance */
function inkOn(bg){let hex=(bg||"#888").replace("#","");if(hex.length===3)hex=hex.split("").map(c=>c+c).join("");const r=parseInt(hex.slice(0,2),16),g=parseInt(hex.slice(2,4),16),b=parseInt(hex.slice(4,6),16);return (0.299*r+0.587*g+0.114*b)/255>0.62?"#1c1c1e":"#fff";}
function pickCover(pid){
  const old=document.getElementById("coverInput");if(old)old.remove();
  const inp=document.createElement("input");inp.id="coverInput";inp.type="file";inp.accept="image/*";
  inp.style.cssText="position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0";
  document.body.appendChild(inp);   // iOS Safari only fires change reliably for an in-DOM input
  inp.onchange=async()=>{
    const f=inp.files&&inp.files[0];if(!f){inp.remove();return;}
    toast("處理圖片中…");
    let url=null;try{url=await _prepCover(f);}catch(e){}
    inp.remove();
    if(!url){toast("圖片讀取失敗，請換一張");return;}
    const img=new Image();
    img.onload=()=>openCropModal(pid,img,url);   // crop step before saving
    img.onerror=()=>toast("圖片讀取失敗，請換一張");
    img.src=url;
  };
  inp.click();
}
/* load + (if large) downscale the picked file before cropping. Uses <img>+object-url
   (handles HEIC iphone photos; never hangs — unlike createImageBitmap, which can stall
   on HEIC) and only downscales oversized photos so later canvas draws stay small/safe */
function _prepCover(file){
  return new Promise((res)=>{
    const url=URL.createObjectURL(file);
    const im=new Image();
    im.onload=()=>{
      const MAX=1600,s=Math.min(1,MAX/Math.max(im.naturalWidth||1,im.naturalHeight||1));
      if(s>=1){res(url);return;}            // small enough: use the object-url directly (closeCrop revokes it)
      try{
        const w=Math.round(im.naturalWidth*s),h=Math.round(im.naturalHeight*s);
        const cv=document.createElement("canvas");cv.width=w;cv.height=h;
        cv.getContext("2d").drawImage(im,0,0,w,h);
        const d=cv.toDataURL("image/jpeg",0.9);URL.revokeObjectURL(url);res(d);
      }catch(e){res(url);}                  // downscale failed: fall back to the full-res object-url
    };
    im.onerror=()=>{URL.revokeObjectURL(url);res(null);};
    im.src=url;
  });
}
/* save a (3:4) cover data-url onto a project and reflect it everywhere */
function _applyCover(pid,data){
  const p=projOf(pid);if(!p)return;
  const old=p.cover;p.cover=data;
  try{save();}catch(e){                         // iOS localStorage can be full; don't fail silently
    p.cover=old;
    const q=/quota|exceeded/i.test((e&&e.name||"")+" "+(e&&e.message||""));
    toast(q?"儲存空間不足，封面存不下（可先刪掉其他封面）":"存檔失敗，請再試一次");
    return;
  }
  const ph=document.getElementById("phero"),cov=ph&&ph.querySelector("#pheroCover");
  if(cov){ // render() only rebuilds the grid behind the hero, so update the open hero cover in place
    cov.className="phero-cover img";cov.style.background="";cov.style.removeProperty("--pc-tc");
    cov.innerHTML=`<img src="${data}" alt="" draggable="false"><button class="phc-cam" onclick="pickCover('${pid}')" aria-label="更換封面">${IC("image")}</button>`;
  }
  render();
  if(ph)_pheroSrc=document.querySelector('#page-projects .projcard[data-pid="'+pid+'"]')||null;
  toast("封面已更新");
}
/* ---- cover crop modal: pan + zoom a photo inside a fixed 3:4 frame ---- */
let _crop=null;
function openCropModal(pid,img,url){
  const FW=Math.min(Math.round(window.innerWidth-56),300),FH=Math.round(FW*4/3);
  _crop={pid,img,url,FW,FH,IW:img.naturalWidth,IH:img.naturalHeight,base:Math.max(FW/img.naturalWidth,FH/img.naturalHeight),scale:1,tx:0,ty:0};
  _crop.scale=_crop.base;_cropCenter();
  const ov=document.createElement("div");ov.className="crop-ov";ov.id="cropOv";
  ov.innerHTML=`<div class="crop-head"><button onclick="closeCrop()">取消</button><span>調整封面</span><button class="crop-ok" onclick="confirmCrop()">完成</button></div>
    <div class="crop-stage"><div class="crop-frame" id="cropFrame" style="width:${FW}px;height:${FH}px"><img id="cropImg" src="${url}" draggable="false"></div></div>
    <div class="crop-zoom">${IC("search")}<input type="range" id="cropZoom" min="1" max="3" step="0.005" value="1" oninput="cropZoom(this.value)"></div>
    <div class="crop-hint">拖曳移動 · 滑桿縮放</div>`;
  document.body.appendChild(ov);document.documentElement.classList.add("phero-open");
  _cropApply();_cropBindDrag();
}
function _cropCenter(){const c=_crop,w=c.IW*c.scale,h=c.IH*c.scale;c.tx=(c.FW-w)/2;c.ty=(c.FH-h)/2;_cropClamp();}
function _cropClamp(){const c=_crop,w=c.IW*c.scale,h=c.IH*c.scale;c.tx=Math.min(0,Math.max(c.FW-w,c.tx));c.ty=Math.min(0,Math.max(c.FH-h,c.ty));}
function _cropApply(){const c=_crop,im=document.getElementById("cropImg");if(!im)return;im.style.width=(c.IW*c.scale)+"px";im.style.height=(c.IH*c.scale)+"px";im.style.transform=`translate(${c.tx}px,${c.ty}px)`;}
function cropZoom(v){const c=_crop;if(!c)return;const cx=c.FW/2,cy=c.FH/2,old=c.scale;c.scale=c.base*parseFloat(v);const k=c.scale/old;c.tx=cx-(cx-c.tx)*k;c.ty=cy-(cy-c.ty)*k;_cropClamp();_cropApply();}
function _cropBindDrag(){
  const fr=document.getElementById("cropFrame");if(!fr)return;let sx=0,sy=0,ox=0,oy=0,down=false;
  const start=e=>{down=true;const q=e.touches?e.touches[0]:e;sx=q.clientX;sy=q.clientY;ox=_crop.tx;oy=_crop.ty;};
  const move=e=>{if(!down||!_crop)return;const q=e.touches?e.touches[0]:e;_crop.tx=ox+(q.clientX-sx);_crop.ty=oy+(q.clientY-sy);_cropClamp();_cropApply();if(e.cancelable&&e.touches)e.preventDefault();};
  const end=()=>{down=false;};
  fr.addEventListener("touchstart",start,{passive:true});fr.addEventListener("touchmove",move,{passive:false});fr.addEventListener("touchend",end);fr.addEventListener("touchcancel",end);
  fr.addEventListener("mousedown",start);window.addEventListener("mousemove",move);window.addEventListener("mouseup",end);
  if(_crop)_crop._win={move,end};   // kept so closeCrop can detach the window listeners
}
function closeCrop(){
  const ov=document.getElementById("cropOv");if(ov)ov.remove();
  if(_crop){if(_crop._win){window.removeEventListener("mousemove",_crop._win.move);window.removeEventListener("mouseup",_crop._win.end);}if(_crop.url&&_crop.url.indexOf("blob:")===0)URL.revokeObjectURL(_crop.url);}
  _crop=null;if(!document.getElementById("phero"))document.documentElement.classList.remove("phero-open");
}
function confirmCrop(){
  const c=_crop;if(!c)return;
  const pid=c.pid;
  try{
    const srcX=-c.tx/c.scale,srcY=-c.ty/c.scale,srcW=c.FW/c.scale,srcH=c.FH/c.scale;
    const TW=540,TH=720,cv=document.createElement("canvas");cv.width=TW;cv.height=TH;   // smaller = less localStorage
    cv.getContext("2d").drawImage(c.img,srcX,srcY,srcW,srcH,0,0,TW,TH);
    const data=cv.toDataURL("image/jpeg",0.72);
    closeCrop();
    if(!data||data.length<300){toast("圖片處理失敗，請換一張");return;}
    _applyCover(pid,data);
  }catch(e){closeCrop();toast("裁切失敗："+((e&&e.message)||"未知錯誤"));}
}
function projDetailBody(pid){
  const p=projOf(pid),s=projStats(pid);
  const recs=DB.records.filter(r=>r.projectId===pid).sort((a,b)=>b.date<a.date?-1:b.date>a.date?1:(b._t||0)-(a._t||0));
  let body=`<div class="sumstrip" style="margin-top:0">
    <div class="cell"><div class="lbl">收入</div><div class="val inc">${fmt(s.inc)}</div></div>
    <div class="cell"><div class="lbl">支出</div><div class="val exp">${fmt(s.exp)}</div></div>
    <div class="cell"><div class="lbl">結餘</div><div class="val">${fmt(s.net)}</div></div></div>`;
  const arr=Object.entries(s.byCat).map(([id,v])=>({c:catOf(id),v})).filter(x=>x.c).sort((a,b)=>b.v-a.v);
  if(arr.length){
    body+=`<div class="card-h" style="padding:14px 2px 2px">支出分類</div><div class="card" style="padding:4px 14px">`;
    arr.forEach(x=>{const pct=s.exp>0?x.v/s.exp*100:0;const col=catColor(x.c);
      body+=`<div class="legrow"><span class="dot" style="background:${col}"></span><span class="lname">${IC(catIcon(x.c))} ${esc(catLabel(x.c))}</span><span class="lpct">${pct.toFixed(0)}%</span><span class="lamt">${fmt(x.v)}</span></div>`;});
    body+=`</div>`;
  }
  body+=`<div class="card-h" style="padding:14px 2px 2px">明細 (${recs.length})</div>`;
  if(!recs.length){body+=`<div class="empty" style="padding:24px">此專案尚無記錄</div>`;}
  else{
    const groups={};recs.forEach(r=>{(groups[r.date]=groups[r.date]||[]).push(r);});
    Object.keys(groups).sort().reverse().forEach(d=>{
      body+=`<div class="daygroup"><div class="dayhead"><span class="ddate">${fmtDay(d)}</span></div><div class="reclist">`;
      groups[d].forEach(r=>body+=recRow(r));body+=`</div></div>`;
    });
  }
  body+=`<button class="phero-del" onclick="deleteProject('${pid}')">刪除專案</button>`;
  return body;
}
/* hero / container-transform detail: the tapped cover card morphs up into the header */
let _pheroSrc=null;
function openProjectHero(pid,srcEl){
  const p=projOf(pid);if(!p)return;
  haptic("tap");
  if(srcEl){srcEl.classList.remove("pc-press");srcEl.style.transition="none";srcEl.style.transform="";void srcEl.getBoundingClientRect();srcEl.style.transition="";srcEl.style.removeProperty("--gx");srcEl.style.removeProperty("--gy");}  // reset any press-tilt so the FLIP measures the resting card
  const hasCover=!!p.cover,dr=projDateRange(pid);
  const letter=esc((p.name||"?").trim().charAt(0)||"?");
  const inner=hasCover?`<img src="${p.cover}" alt="" draggable="false">`:`<span class="pc-letter">${letter}</span>`;
  const ov=document.createElement("div");ov.className="phero";ov.id="phero";
  ov.innerHTML=`<div class="phero-top">
      <button class="phero-ico" onclick="closeProjectHero()" aria-label="關閉">${IC("x")}</button>
      <button class="phero-ico" onclick="openProjectEdit('${pid}')" aria-label="編輯">${IC("pencil")}</button>
    </div>
    <div class="phero-cover ${hasCover?"img":"plain"}" id="pheroCover" style="${hasCover?"":"background:"+projColor(p)+";--pc-tc:"+inkOn(projColor(p))}">
      ${inner}
      <button class="phc-cam" onclick="pickCover('${pid}')" aria-label="更換封面">${IC("image")}</button>
    </div>
    <div class="phero-info" id="pheroInfo">
      <div class="phero-name">${esc(p.name)}</div>
      <div class="phero-date">${fmtRange(dr)}</div>
      ${projDetailBody(pid)}
    </div>`;
  document.body.appendChild(ov);
  document.documentElement.classList.add("phero-open");
  const cover=ov.querySelector("#pheroCover"),info=ov.querySelector("#pheroInfo");
  _pheroSrc=srcEl||null;
  enablePheroDrag(ov);
  requestAnimationFrame(()=>{
    if(_rMotion||!srcEl){info.classList.add("in");return;}
    const t=_pheroFlip(srcEl,cover);        // start the cover overlapping the tilted card
    if(!t){info.classList.add("in");return;}
    srcEl.style.visibility="hidden";
    requestAnimationFrame(()=>{
      cover.style.transition="transform .44s cubic-bezier(.2,.8,.25,1)";
      cover.style.transform="";             // morph up to the header and straighten
      info.classList.add("in");
    });
    cover.addEventListener("transitionend",()=>{cover.style.transition="";cover.style.transform="";},{once:true});
  });
}
/* pull the hero down to dismiss, but only when it's already scrolled to the top */
function enablePheroDrag(ov){
  let startY=0,dy=0,dragging=false;
  ov.addEventListener("touchstart",e=>{
    if(ov.scrollTop>0||(e.target.closest&&e.target.closest("button"))){dragging=false;return;}
    startY=e.touches[0].clientY;dy=0;dragging=true;ov.style.transition="none";
  },{passive:true});
  ov.addEventListener("touchmove",e=>{
    if(!dragging)return;
    dy=e.touches[0].clientY-startY;
    if(dy>0&&ov.scrollTop<=0){
      ov.style.transform="translateY("+dy+"px)";
      ov.style.opacity=String(Math.max(.45,1-dy/650));
      if(e.cancelable)e.preventDefault();
    }else{dragging=false;ov.style.transform="";ov.style.opacity="";}
  },{passive:false});
  const end=()=>{
    if(!dragging)return;dragging=false;
    ov.style.transition="transform .26s ease, opacity .26s ease";
    if(dy>110){
      ov.style.transform="translateY(100%)";ov.style.opacity="0";haptic("tap");
      setTimeout(()=>{if(_pheroSrc)_pheroSrc.style.visibility="";ov.remove();document.documentElement.classList.remove("phero-open");_pheroSrc=null;},270);
    }else{ov.style.transform="";ov.style.opacity="";}
  };
  ov.addEventListener("touchend",end);ov.addEventListener("touchcancel",end);
}
function closeProjectHero(){
  const ov=document.getElementById("phero");if(!ov)return;
  haptic("tap");
  const cover=ov.querySelector("#pheroCover"),info=ov.querySelector("#pheroInfo"),src=_pheroSrc;
  const done=()=>{if(src)src.style.visibility="";ov.remove();document.documentElement.classList.remove("phero-open");_pheroSrc=null;};
  info.classList.remove("in");
  if(!_rMotion&&src&&cover&&src.offsetWidth){
    ov.querySelector(".phero-top").style.opacity="0";
    cover.style.transition="transform .36s cubic-bezier(.4,0,.2,1)";
    requestAnimationFrame(()=>{_pheroFlip(src,cover);});   // shrink + tilt back into the grid slot
    cover.addEventListener("transitionend",done,{once:true});
    setTimeout(done,460);
    return;
  }
  ov.style.transition="opacity .22s ease";ov.style.opacity="0";setTimeout(done,240);
}
/* position `cover` exactly over the (tilted) source card via a center-origin FLIP transform.
   Returns false if it can't be measured. Animate the cover's transform to '' to morph to the header. */
function _pheroFlip(srcEl,cover){
  const first=srcEl.getBoundingClientRect(),last=cover.getBoundingClientRect();
  const fw=srcEl.offsetWidth,fh=srcEl.offsetHeight;
  if(!fw||!last.width)return false;
  const fcx=first.left+first.width/2,fcy=first.top+first.height/2;
  const lcx=last.left+last.width/2,lcy=last.top+last.height/2;
  const rot=parseFloat(srcEl.dataset.rot)||0;
  cover.style.transformOrigin="center center";
  cover.style.transform=`translate(${fcx-lcx}px,${fcy-lcy}px) scale(${fw/last.width},${fh/last.height}) rotate(${rot}deg)`;
  return true;
}
let projState=null;
function openProjectEdit(pid){
  let p=pid?projOf(pid):null;
  projState=p?Object.assign({},p):{id:null,name:"",icon:"📁",color:COLORS[DB.projects.length%COLORS.length]};
  const body=`
    <div class="field"><label>專案名稱</label><input id="pj_name" value="${esc(projState.name)}" placeholder="例如 2026 東京旅遊"></div>
    <div class="field"><label>圖示</label><div class="emoji-grid" id="pj_emoji">${["📁","✈️","🏖️","🗾","🏔️","🎡","🎒","🏠","💼","🎁","🎤","🚗","🍜","💰","📦","❤️"].map(e=>`<button data-e="${e}" class="${e===projState.icon?"on":""}">${e}</button>`).join("")}</div></div>
    <div class="field"><label>顏色</label><div class="color-grid" id="pj_color">${COLORS.map(c=>`<button data-c="${c}" style="background:${c}" class="${c===projState.color?"on":""}"></button>`).join("")}</div></div>
    <button class="btn" onclick="saveProject()">${p?"儲存":"新增專案"}</button>`;
  const el=openSheet(p?"編輯專案":"新增專案",body);
  const b=el.querySelector(".sheet-body");
  b.querySelector("#pj_name").oninput=e=>projState.name=e.target.value;
  b.querySelector("#pj_emoji").onclick=e=>{const t=e.target.closest("[data-e]");if(!t)return;projState.icon=t.dataset.e;b.querySelectorAll("#pj_emoji button").forEach(x=>x.classList.toggle("on",x.dataset.e===projState.icon));};
  b.querySelector("#pj_color").onclick=e=>{const t=e.target.closest("[data-c]");if(!t)return;projState.color=t.dataset.c;b.querySelectorAll("#pj_color button").forEach(x=>x.classList.toggle("on",x.dataset.c===projState.color));};
}
function saveProject(){
  if(!projState.name.trim()){toast("請輸入名稱");return;}
  const editing=!!projState.id;
  if(editing){Object.assign(projOf(projState.id),projState);}
  else{projState.id="p_"+uid();DB.projects.push(Object.assign({},projState));}
  save();closeTopSheet();
  if(editing&&sheetStack.length)closeTopSheet(); // close detail too, will reopen
  if(ui.page!=="projects")go("projects");else render();
  toast("已儲存");
}
function deleteProject(pid){
  const n=DB.records.filter(r=>r.projectId===pid).length;
  if(!confirm(n?`此專案有 ${n} 筆記錄，刪除專案後這些記錄會保留、只是取消歸屬。確定？`:"確定刪除此專案？"))return;
  DB.records.forEach(r=>{if(r.projectId===pid)delete r.projectId;});
  DB.projects=DB.projects.filter(p=>p.id!==pid);
  const ph=document.getElementById("phero");if(ph){ph.remove();document.documentElement.classList.remove("phero-open");_pheroSrc=null;}
  save();closeTopSheet();go("projects");toast("已刪除");
}

/* =================== settings page =================== */
function renderSettings(){
  document.documentElement.classList.add("fin-full");
  const syn=syncOn();
  const row=(label,val,click,danger)=>`<button class="srow${danger?" danger":""}" onclick="${click}">
      <span class="slabel">${label}</span>
      ${val?`<span class="sval">${val}</span>`:""}<span class="schev">›</span></button>`;
  const sec=(title,rows)=>`<div class="ssec"><div class="ssec-h">${title}</div><div class="sgroup">${rows}</div></div>`;
  const themeLbl={light:"淺色",dark:"深色",auto:"跟隨系統"}[DB.config.theme];
  const html=`<div class="setv2">
    <div class="set-head"><div class="set-title">Settings</div></div>
    <div class="set-wrap">
      ${sec("資料",
        row("分類管理",DB.categories.length+" 類","openManageCats()")+
        row("標籤管理",DB.tags.length+" 個","openManageTags()"))}
      ${sec("偏好設定",
        row("幣別與匯率",`${DB.config.baseCur} · ${DB.config.currencies.length} 種`,"openCurrency()")+
        row("外觀主題",themeLbl,"openTheme()"))}
      ${sec("備份與同步",
        row(`雲端同步<span class="synbadge ${syn?"on":""}"></span>`,syn?"已啟用":"未設定","openSync()")+
        row("匯出備份","","exportData()")+
        row("匯入備份","","importData()"))}
      ${sec("危險操作",
        row("清除所有資料","","resetAll()",true))}
      <div class="shint">Tally · 資料存在本機瀏覽器${syn?" + 雲端 Gist":""}<br>共 ${DB.records.length} 筆記錄 · 版本 ${APP_VERSION}</div>
    </div></div>`;
  document.getElementById("page-settings").innerHTML=html;
}

/* =================== sheet infra =================== */
let sheetStack=[];
function openSheet(title,bodyHtml,opts){
  opts=opts||{};
  const el=document.createElement("div");el.className="sheet"+(opts.full?" full":"");
  const header=opts.customHead||`<div class="grab"></div><div class="sheet-h"><button class="x" onclick="closeTopSheet()">取消</button><span class="st">${esc(title)}</span>${opts.del?`<button class="del" onclick="${opts.del}">刪除</button>`:`<span style="width:44px"></span>`}</div>`;
  el.innerHTML=`${header}<div class="sheet-body">${bodyHtml}</div>${opts.footer||""}`;
  document.body.appendChild(el);
  sheetStack.push(el);
  document.getElementById("mask").classList.add("show");
  requestAnimationFrame(()=>el.classList.add("show"));
  return el;
}
function closeTopSheet(){
  const el=sheetStack.pop();if(!el)return;
  el.classList.remove("show");
  if(el.classList.contains("addsheet"))document.documentElement.classList.remove("adding");
  if(!sheetStack.length)document.getElementById("mask").classList.remove("show");
  setTimeout(()=>el.remove(),300);
}
function closeAllSheets(){while(sheetStack.length)closeTopSheet();}

/* =================== add / edit record =================== */
let addState=null;
let _flashId=null;   // id of the just-saved record; its row pulses once on next render
function nowHM(){const d=new Date();return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0");}
function openAdd(editId){
  let r=editId?DB.records.find(x=>x.id===editId):null;
  if(r&&r.type==="transfer"){toast("轉帳記錄不開放編輯");return;}   // the add form has no transfer mode; editing one would corrupt it
  addState={
    id:r?r.id:null,
    type:r?(r.type==="income"?"income":"expense"):"expense",
    expr:r?String(r.amount):"0",
    cur:r?(r.cur||DB.config.baseCur):DB.config.baseCur,
    rate:r?(r.rate!=null?r.rate:curInfo(r.cur||DB.config.baseCur).rate):1,
    categoryId:r?r.categoryId:null,
    date:r?r.date:(ui.selDate||todayStr()),   // new records land on the day you're viewing, not always today
    time:r?(r.time||nowHM()):nowHM(),
    note:r?r.note||"":"",
    projectId:r?(r.projectId||""):"",
    payMode:"once", instN:3, instRate:0,
    catDrill:null, catPicking:!r,
    multi:false, splitCats:[], splitMode:"even", splitAmts:{},
    recurEvery:"month", recurN:12,
    tab:r?(r.type==="income"?"income":"expense"):"suggest",
  };
  const head=`<div class="av-head">
      <button class="av-circ" onclick="closeTopSheet()" aria-label="關閉">${IC("x")}</button>
      <span class="av-title">${r?"Edit Transaction":"Add Transaction"}</span>
      <button class="av-circ ok" onclick="saveRecord()" aria-label="儲存">${IC("check")}</button>
    </div>`;
  const el=openSheet("","",{full:true,customHead:head});
  el.classList.add("addsheet");
  document.documentElement.classList.add("adding");
  el.querySelector(".sheet-body").innerHTML=addBody(!!r);
  const kp=document.createElement("div");kp.className="keypad av-keypad";kp.innerHTML=keypadHtml();
  el.appendChild(kp);
  bindAdd(el);
  renderAddDynamic(el);
  enableSheetDrag(el);
  if(!r)toggleKeypad(true);   // new entry: keypad up for immediate amount input
}
function addBody(editing){
  return `<div class="av-tabs" id="addtabs">
      <button data-t="suggest" class="ico">${IC("heart-o")}</button>
      <button data-t="expense">EXP</button>
      <button data-t="income">INC</button>
      ${editing?"":`<button type="button" class="av-multi" id="multiToggle" onclick="toggleMulti()">拆帳</button>`}
    </div>
    <div class="av-div"></div>
    <div id="catarea" class="av-catwrap"></div>
    <div class="av-div"></div>
    <div class="av-amtrow">
      <div class="av-cur">
        <button type="button" class="av-curpill" id="curpill" onclick="toggleCurMenu()">${addState.cur}</button>
        <button type="button" class="av-curadd" onclick="toggleCurMenu()" aria-label="貨幣">${IC("plus")}</button>
        <div class="curmenu" id="curmenu"></div>
      </div>
      <button type="button" class="av-amt" id="amtbtn" onclick="toggleKeypad(true)"><span id="amtnum">0</span></button>
    </div>
    <div id="curarea"></div>
    <div id="splitarea" class="sp-area"></div>
    <div id="payplan" class="av-payplan"></div>
    <div class="av-row">
      <button type="button" class="av-pill" id="datepill" onclick="openDatePicker()"></button>
      <button type="button" class="av-pill" id="timepill" onclick="openTimePicker()"></button>
    </div>
    <div class="av-row">
      <button type="button" class="av-pill" id="projpill" onclick="openProjPicker()"></button>
      <button type="button" class="av-pill" id="recurpill" onclick="openRecurPicker()"></button>
    </div>
    <textarea class="av-note" id="f_note" placeholder="NOTE" rows="4" onfocus="toggleKeypad(false)">${esc(addState.note)}</textarea>
    ${editing?`<button class="av-delete" onclick="deleteRecord()">DELETE</button>`:""}`;
}
function suggestedCats(){
  // most-used SUB categories for the current type (expense/income), ranked by frequency
  const type=addState.type;
  const mtype=c=>{const m=c&&c.parent?catOf(c.parent):null;return m&&m.type;};
  const cnt={};DB.records.forEach(r=>{if(r.categoryId)cnt[r.categoryId]=(cnt[r.categoryId]||0)+1;});
  let arr=Object.keys(cnt).map(id=>({id,n:cnt[id],c:catOf(id)})).filter(x=>x.c&&x.c.parent&&mtype(x.c)===type).sort((a,b)=>b.n-a.n).slice(0,15);
  const have=new Set(arr.map(x=>x.id));
  if(arr.length<10){outer:for(const m of mainCats(type)){for(const s of subCats(m.id)){if(!have.has(s.id)){arr.push({c:s});have.add(s.id);}if(arr.length>=10)break outer;}}}
  return arr.map(x=>x.c);
}
function keypadHtml(){
  return `<button data-k="7">7</button><button data-k="8">8</button><button data-k="9">9</button><button data-k="back">⌫</button>
  <button data-k="4">4</button><button data-k="5">5</button><button data-k="6">6</button><button class="op" data-k="+">＋</button>
  <button data-k="1">1</button><button data-k="2">2</button><button data-k="3">3</button><button class="op" data-k="-">－</button>
  <button data-k=".">.</button><button data-k="0">0</button><button data-k="00">00</button><button class="done" data-k="done">完成</button>`;
}
function bindAdd(el){
  el.querySelector("#addtabs").onclick=(e)=>{
    const b=e.target.closest("button[data-t]");if(!b)return;
    haptic("tap");
    addState.tab=b.dataset.t;addState.catDrill=null;addState.catPicking=true;
    if(addState.tab==="expense"||addState.tab==="income"){
      addState.type=addState.tab;
      const c=catOf(addState.categoryId);
      if(!c||c.type!==addState.type)addState.categoryId=null;
    }else if(addState.tab==="suggest"){addState.type="expense";}
    renderAddDynamic(el);
  };
  el.querySelector(".keypad").onclick=(e)=>{
    const b=e.target.closest("button[data-k]");if(!b)return;
    const k=b.dataset.k;
    if(k==="done"){haptic("tap");toggleKeypad(false);return;}
    haptic("soft");keyPress(k);updateAmtDisplay(el);
    if(addState.multi)renderSplitPanel(el);else renderPayPlan(el);   // split / installment preview track the total live
  };
  const fn=el.querySelector("#f_note");if(fn)fn.oninput=e=>addState.note=e.target.value;
}
function toggleKeypad(show){
  const kp=document.querySelector(".av-keypad");if(!kp)return;
  if(show===undefined)kp.classList.toggle("show");else kp.classList.toggle("show",!!show);
  const on=kp.classList.contains("show");
  if(kp.parentElement)kp.parentElement.classList.toggle("kpopen",on);
  const amt=document.getElementById("amtbtn");if(amt)amt.classList.toggle("on",on);
}
/* drag the header down to dismiss the add sheet */
function enableSheetDrag(el){
  const head=el.querySelector(".av-head");if(!head)return;
  let startY=0,dy=0,dragging=false;
  head.addEventListener("touchstart",e=>{if(e.target.closest("button"))return;startY=e.touches[0].clientY;dragging=true;dy=0;el.style.transition="none";},{passive:true});
  head.addEventListener("touchmove",e=>{if(!dragging)return;dy=e.touches[0].clientY-startY;if(dy<0)dy=0;el.style.transform="translateY("+dy+"px)";if(dy>0&&e.cancelable)e.preventDefault();},{passive:false});
  const end=()=>{if(!dragging)return;dragging=false;el.style.transition="";if(dy>110){el.style.transform="translateY(100%)";setTimeout(closeTopSheet,0);}else{el.style.transform="";}};
  head.addEventListener("touchend",end);head.addEventListener("touchcancel",end);
}
/* ---------- frosted popups for the add sheet (date / time / project / payment) ---------- */
function openAvPopup(html){
  closeAvPopup();
  const ov=document.createElement("div");ov.className="av-pop-ov";ov.id="avpop";
  ov.innerHTML=`<div class="av-pop">${html}</div>`;
  ov.addEventListener("click",e=>{if(e.target===ov)closeAvPopup();});
  document.body.appendChild(ov);
  requestAnimationFrame(()=>ov.classList.add("show"));
  return ov;
}
function closeAvPopup(){const ov=document.getElementById("avpop");if(ov){ov.classList.remove("show");setTimeout(()=>ov.remove(),180);}}
function avpopBody(){const ov=document.getElementById("avpop");return ov?ov.querySelector(".av-pop"):null;}
function refreshAddSheet(){const el=sheetStack[sheetStack.length-1];if(el){updateAddPills(el);renderPayPlan(el);}}
function shiftYM(ym,d){let[y,m]=ym.split("-").map(Number);m+=d;if(m<1){m=12;y--;}if(m>12){m=1;y++;}return y+"-"+String(m).padStart(2,"0");}
function addMonthsStr(ds,k){let[y,m,d]=ds.split("-").map(Number);m+=k;while(m>12){m-=12;y++;}const last=new Date(y,m,0).getDate();return y+"-"+String(m).padStart(2,"0")+"-"+String(Math.min(d,last)).padStart(2,"0");}
function addEveryStr(ds,every,k){let[y,m,d]=ds.split("-").map(Number);
  if(every==="day")return dstr(new Date(y,m-1,d+k));
  if(every==="week")return dstr(new Date(y,m-1,d+7*k));
  if(every==="year")return dstr(new Date(y+k,m-1,d));
  return addMonthsStr(ds,k);
}
/* date picker — month calendar */
let _dpYM="";
function openDatePicker(){_dpYM=addState.date.slice(0,7);openAvPopup(datePopupHtml());}
function datePrevMonth(){_dpYM=shiftYM(_dpYM,-1);const b=avpopBody();if(b)b.innerHTML=datePopupHtml();}
function dateNextMonth(){_dpYM=shiftYM(_dpYM,1);const b=avpopBody();if(b)b.innerHTML=datePopupHtml();}
function pickDate(ds){addState.date=ds;refreshAddSheet();closeAvPopup();}
function datePopupHtml(){
  const[y,m]=_dpYM.split("-").map(Number);
  const off=(new Date(y,m-1,1).getDay()===0?6:new Date(y,m-1,1).getDay()-1);
  const days=new Date(y,m,0).getDate();const today=todayStr();
  let cells=["一","二","三","四","五","六","日"].map(w=>`<div class="dp-w">${w}</div>`).join("");
  for(let i=0;i<off;i++)cells+=`<div></div>`;
  for(let d=1;d<=days;d++){const ds=`${y}-${String(m).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    cells+=`<button class="dp-d ${ds===addState.date?"on":""} ${ds===today?"today":""}" onclick="pickDate('${ds}')">${d}</button>`;}
  return `<div class="avp-h"><button class="avp-nav" onclick="datePrevMonth()">${IC("arrow-left")}</button><span>${y} / ${m}</span><button class="avp-nav" onclick="dateNextMonth()">${IC("arrow-right")}</button></div><div class="dp-grid">${cells}</div>`;
}
/* time picker — hour + minute columns */
let _tp={h:0,m:0};
function openTimePicker(){const[h,mi]=addState.time.split(":").map(Number);_tp={h:h||0,m:mi||0};openAvPopup(timePopupHtml());setTimeout(()=>{scrollTimeCol("tp-h",_tp.h);scrollTimeCol("tp-m",_tp.m);},30);}
function timePopupHtml(){
  let hh="",mm="";
  for(let i=0;i<24;i++)hh+=`<div class="tp-i ${i===_tp.h?"on":""}" data-h="${i}">${String(i).padStart(2,"0")}</div>`;
  for(let i=0;i<60;i++)mm+=`<div class="tp-i ${i===_tp.m?"on":""}" data-m="${i}">${String(i).padStart(2,"0")}</div>`;
  return `<div class="avp-title">選擇時間</div><div class="tp-cols"><div class="tp-col" id="tp-h" onclick="tpPick(event,'h')">${hh}</div><div class="tp-sep">:</div><div class="tp-col" id="tp-m" onclick="tpPick(event,'m')">${mm}</div></div><button class="avp-confirm" onclick="confirmTime()">確認</button>`;
}
function scrollTimeCol(id,idx){const c=document.getElementById(id);if(!c)return;const el=c.children[idx];if(el)c.scrollTop=el.offsetTop-c.clientHeight/2+el.clientHeight/2;}
function tpPick(e,which){const t=e.target.closest("[data-"+which+"]");if(!t)return;const v=+t.dataset[which];_tp[which]=v;const c=t.parentElement;c.querySelectorAll(".tp-i").forEach(x=>x.classList.toggle("on",x===t));scrollTimeCol(c.id,v);}
function confirmTime(){addState.time=String(_tp.h).padStart(2,"0")+":"+String(_tp.m).padStart(2,"0");refreshAddSheet();closeAvPopup();}
/* project picker */
function openProjPicker(){
  const rows=`<button class="pp-i ${!addState.projectId?"on":""}" onclick="pickProj('')">（無專案）</button>`+
    DB.projects.map(p=>`<button class="pp-i ${addState.projectId===p.id?"on":""}" onclick="pickProj('${p.id}')">${esc(p.name)}</button>`).join("");
  openAvPopup(`<div class="avp-title">選擇專案</div><div class="pp-list">${rows}</div>`);
}
function pickProj(id){addState.projectId=id;refreshAddSheet();closeAvPopup();}
/* payment type picker — one-time / installment / recurring */
function openRecurPicker(){openAvPopup(recurPopupHtml());}
function setPayMode(m){
  addState.payMode=m;
  if(m!=="once"&&addState.multi){addState.multi=false;addState.splitCats=[];addState.splitAmts={};const el=_curSheet();if(el)renderAddDynamic(el);}  // picking 分期/週期 turns off 拆帳
  const b=avpopBody();if(b)b.innerHTML=recurPopupHtml();
}
function setRecurEvery(v){addState.recurEvery=v;const b=avpopBody();if(b)b.innerHTML=recurPopupHtml();}
function recurAdj(field,delta,min,max){addState[field]=Math.max(min,Math.min(max,(addState[field]||0)+delta));const b=avpopBody();if(b)b.innerHTML=recurPopupHtml();}
function confirmRecurPicker(){refreshAddSheet();closeAvPopup();}
function recurPopupHtml(){
  const amt=Math.round(evalExpr(addState.expr)*100)/100;
  const seg=[["once","一次"],["installment","分期"],["recurring","週期"]].map(([k,t])=>`<button type="button" class="rp-seg ${addState.payMode===k?"on":""}" onclick="setPayMode('${k}')">${t}</button>`).join("");
  let body;
  if(addState.payMode==="installment"){
    const total=Math.round(amt*(1+addState.instRate/100)*100)/100, per=Math.round(total/addState.instN*100)/100;
    body=`<div class="rp-row"><span>期數</span><div class="rp-step"><button type="button" onclick="recurAdj('instN',-1,2,60)">−</button><b>${addState.instN}</b><button type="button" onclick="recurAdj('instN',1,2,60)">＋</button></div></div>
      <div class="rp-row"><span>利率 %</span><div class="rp-step"><button type="button" onclick="recurAdj('instRate',-1,0,99)">−</button><b>${addState.instRate}</b><button type="button" onclick="recurAdj('instRate',1,0,99)">＋</button></div></div>
      <div class="rp-calc">總額 ${fmt(total)}　每期 <b>${fmt(per)}</b> × ${addState.instN} 個月</div>`;
  }else if(addState.payMode==="recurring"){
    const ev=EVERY_OPTS.map(([k,t])=>`<button type="button" class="rp-ev ${addState.recurEvery===k?"on":""}" onclick="setRecurEvery('${k}')">${t}</button>`).join("");
    body=`<div class="rp-evs">${ev}</div>
      <div class="rp-row"><span>次數</span><div class="rp-step"><button type="button" onclick="recurAdj('recurN',-1,2,120)">−</button><b>${addState.recurN}</b><button type="button" onclick="recurAdj('recurN',1,2,120)">＋</button></div></div>
      <div class="rp-calc">從 ${addState.date.replace(/-/g,"/")} 起,${everyLabel(addState.recurEvery)}一筆 ${fmt(amt)},共 ${addState.recurN} 筆</div>`;
  }else{
    body=`<div class="rp-calc">單次消費。</div>`;
  }
  return `<div class="avp-title">消費類型</div><div class="rp-segs">${seg}</div>${body}<button type="button" class="avp-confirm" onclick="confirmRecurPicker()">確認</button>`;
}
function dateLabel(ds){
  if(ds===todayStr())return "TODAY ( "+["SUN","MON","TUE","WED","THU","FRI","SAT"][new Date(ds+"T00:00").getDay()]+" )";
  const[y,m,d]=ds.split("-");return y+"/"+m+"/"+d;
}
function updateAddPills(el){
  if(!el)return;
  const chev=`<span class="pilchev">${IC("chevron-down")}</span>`;
  const set=(id,txt,on)=>{const e=el.querySelector(id);if(!e)return;e.innerHTML=`<span class="piltxt">${esc(txt)}</span>`+chev;if(on!==undefined)e.classList.toggle("set",on);};
  set("#datepill",dateLabel(addState.date));
  set("#timepill",addState.time);
  const p=addState.projectId?projOf(addState.projectId):null;
  set("#projpill",p?p.name:"PROJECT",!!p);
  set("#recurpill",payModeLabel(),addState.payMode!=="once");
}
const EVERY_OPTS=[["day","每日"],["week","每週"],["month","每月"],["year","每年"]];
function everyLabel(v){const o=EVERY_OPTS.find(x=>x[0]===v);return o?o[1]:"每月";}
function payModeLabel(){
  if(addState.payMode==="installment")return "分期 ×"+addState.instN;
  if(addState.payMode==="recurring")return everyLabel(addState.recurEvery)+" ×"+addState.recurN;
  return "ONE-TIME";
}
function catTile(c,sel){
  const col=catColor(c)||"#cfcfcf";
  return `<button type="button" class="av-cat${sel?" sel":""}" data-cid="${c.id}" title="${esc(c.name)}"><span class="av-tile" style="background:${col}">${IC(catIcon(c))}</span><span class="av-lbl">${esc(catLabel(c))}</span></button>`;
}
function reopenCat(){addState.catPicking=true;addState.catDrill=null;const el=sheetStack[sheetStack.length-1];if(el)renderAddCats(el);}
function renderAddCats(el){
  const area=el.querySelector("#catarea");
  const multi=addState.multi;
  const sel=addState.categoryId?catOf(addState.categoryId):null;
  if(!multi&&!addState.catPicking&&sel){   // collapsed: show the single selected category, one row
    const m=mainOf(sel),col=catColor(sel)||"#cfcfcf";
    area.style.maxHeight="";
    area.innerHTML=`<button type="button" class="av-selbox" onclick="reopenCat()"><span class="av-tile" style="background:${col}">${IC(catIcon(sel))}</span><span class="av-selname">${esc(catLabel(m))}${m&&m!==sel?' › '+esc(catLabel(sel)):''}</span><span class="pilchev">${IC("chevron-down")}</span></button>`;
    return;
  }
  let items,back=null;
  if(addState.tab==="suggest"){items=suggestedCats();}
  else if(addState.catDrill){items=subCats(addState.catDrill);back=catOf(addState.catDrill);}
  else{items=mainCats(addState.type);}
  let h=`<div class="av-grid ${back?"drilled":""}" id="avgrid">`;
  if(back){const bc=catColor(back)||"#cfcfcf";h+=`<button type="button" class="av-cat av-back" data-back="1"><span class="av-tile" style="background:${bc}">${IC("arrow-left")}</span><span class="av-lbl">${esc(catLabel(back))}</span></button>`;}
  h+=items.map(c=>catTile(c,multi&&addState.splitCats.indexOf(c.id)>=0)).join("")+`</div>`;  // explicit arrow: never pass map's index as the `sel` flag
  area.innerHTML=h;
  requestAnimationFrame(()=>{const f=area.querySelector(".av-cat");if(f)area.style.maxHeight=(f.offsetHeight*2+6)+"px";});
  area.querySelector("#avgrid").onclick=e=>{
    if(e.target.closest("[data-back]")){haptic("soft");addState.catDrill=null;renderAddCats(el);return;}
    const b=e.target.closest("[data-cid]");if(!b)return;const cat=catOf(b.dataset.cid);if(!cat)return;
    const subs=!cat.parent?subCats(cat.id):[];
    if(!cat.parent&&subs.length){haptic("soft");addState.catDrill=cat.id;addState.type=cat.type;renderAddCats(el);return;}  // drill into a main's subs (both modes)
    if(multi){ // leaf tap toggles membership in the split; never collapses
      toggleSplitCat(cat.id);return;
    }
    addState.categoryId=cat.id;addState.type=cat.parent?mainOf(cat).type:cat.type;
    haptic("tap");addState.catPicking=false;renderAddCats(el);   // collapse to the selected one
  };
}
/* ---------- 拆帳 / split: one payment across several categories ---------- */
function _curSheet(){return sheetStack[sheetStack.length-1];}
function toggleMulti(){
  addState.multi=!addState.multi;haptic("tap");
  if(addState.multi){
    addState.catPicking=true;addState.catDrill=null;
    addState.payMode="once";   // 拆帳 and 分期/週期 are mutually exclusive — don't let a stale plan get silently dropped at save
    if(addState.categoryId&&addState.splitCats.indexOf(addState.categoryId)<0)addState.splitCats.push(addState.categoryId);
  }else{
    if(addState.splitCats.length){addState.categoryId=addState.splitCats[0];addState.catPicking=false;}
    addState.splitCats=[];addState.splitAmts={};
  }
  const el=_curSheet();if(el){const mt=el.querySelector("#multiToggle");if(mt)mt.classList.toggle("on",addState.multi);renderAddCats(el);renderSplitPanel(el);renderPayPlan(el);updateAddPills(el);}
}
function toggleSplitCat(cid){
  const i=addState.splitCats.indexOf(cid);
  if(i>=0){addState.splitCats.splice(i,1);delete addState.splitAmts[cid];}
  else addState.splitCats.push(cid);
  haptic("tap");
  const el=_curSheet();if(el){renderAddCats(el);renderSplitPanel(el);}
}
function setSplitMode(m){
  addState.splitMode=m;haptic("tap");
  if(m==="even")addState.splitAmts={};   // custom starts all-auto; leaving custom forgets manual locks
  renderSplitPanel(_curSheet());
}
function onSplitAmtInput(cid,val,activeEl){
  if(val==="")delete addState.splitAmts[cid];              // emptying a line unlocks it → it rejoins the auto split
  else addState.splitAmts[cid]=parseFloat(val)||0;
  syncSplitInputs(activeEl);
}
function syncSplitInputs(activeEl){   // after a manual edit, auto-fill the untouched lines with the remainder (no re-render → keeps keyboard/focus)
  const el=_curSheet(),area=el&&el.querySelector("#splitarea");if(!area)return;
  const vals=_splitVals();
  addState.splitCats.forEach((cid,i)=>{
    const inp=area.querySelector('.sp-input[data-cid="'+cid+'"]');if(!inp)return;
    const line=inp.closest(".sp-line");if(line)line.classList.toggle("auto",addState.splitAmts[cid]==null);
    if(inp!==activeEl)inp.value=spNum(vals[i]);              // never overwrite the field being typed
  });
  updateSplitFoot(el);
}
function evenSplitArr(total,n){ // integer units, remainder to the last line (user's choice)
  if(n<=0)return [];
  total=Math.round((total||0)*100)/100;
  const per=Math.floor(total/n),arr=[];
  for(let i=0;i<n-1;i++)arr.push(per);
  arr.push(Math.round((total-per*(n-1))*100)/100);
  return arr;
}
function spNum(v){v=Math.round((v||0)*100)/100;return Number.isInteger(v)?String(v):String(v);}
function _splitVals(){ // amount per line
  const total=Math.round(evalExpr(addState.expr)*100)/100,cats=addState.splitCats,n=cats.length;
  if(addState.splitMode==="even")return evenSplitArr(total,n);
  // custom: lines you typed are locked; the untouched lines share the leftover evenly (whole units, remainder to last)
  const locked=cats.map(id=>addState.splitAmts[id]!=null?Math.round(addState.splitAmts[id]*100)/100:null);
  const freeIdx=[];let sumLocked=0;
  locked.forEach((v,i)=>{if(v==null)freeIdx.push(i);else sumLocked+=v;});
  const leftover=Math.round((total-sumLocked)*100)/100;
  const auto=(freeIdx.length&&leftover>0)?evenSplitArr(leftover,freeIdx.length):freeIdx.map(()=>0);
  const out=locked.slice();freeIdx.forEach((idx,k)=>out[idx]=auto[k]);
  return out.map(v=>v==null?0:v);
}
function updateSplitFoot(el){
  const area=el&&el.querySelector("#splitarea"),foot=area&&area.querySelector(".sp-foot");if(!foot)return;
  const total=Math.round(evalExpr(addState.expr)*100)/100,sym=(curInfo(addState.cur)||{}).symbol||"$";
  const remain=Math.round((total-_splitVals().reduce((s,v)=>s+(v||0),0))*100)/100;
  foot.className="sp-foot "+(Math.abs(remain)<0.005?"ok":"bad");
  foot.textContent="剩餘 "+sym+spNum(remain);
}
function renderSplitPanel(el){
  const area=el&&el.querySelector("#splitarea");if(!area)return;
  if(!addState.multi){area.innerHTML="";return;}
  const cats=addState.splitCats,sym=(curInfo(addState.cur)||{}).symbol||"$";
  const total=Math.round(evalExpr(addState.expr)*100)/100;
  if(cats.length<2){area.innerHTML=`<div class="sp-hint">勾選 2 個以上的分類來拆帳</div>`;return;}
  const seg=[["even","平均"],["custom","自訂"]].map(([k,t])=>`<button type="button" class="sp-seg ${addState.splitMode===k?"on":""}" onclick="setSplitMode('${k}')">${t}</button>`).join("");
  const vals=_splitVals();
  const lines=cats.map((cid,i)=>{
    const c=catOf(cid),col=catColor(c)||"#cfcfcf",nm=c?catLabel(c):"";
    const auto=addState.splitMode==="custom"&&addState.splitAmts[cid]==null;
    const amtHtml=addState.splitMode==="even"
      ? `<span class="sp-amt">${sym}${spNum(vals[i])}</span>`
      : `<span class="sp-tag">自動</span><input class="sp-input" inputmode="decimal" value="${spNum(vals[i])}" data-cid="${cid}">`;
    return `<div class="sp-line${auto?" auto":""}"><span class="av-tile sp-tile" style="background:${col}">${IC(catIcon(c))}</span><span class="sp-nm">${esc(nm)}</span>${amtHtml}<button type="button" class="sp-x" onclick="toggleSplitCat('${cid}')" aria-label="移除">${IC("x")}</button></div>`;
  }).join("");
  const remain=Math.round((total-vals.reduce((s,v)=>s+(v||0),0))*100)/100;
  const foot=addState.splitMode==="custom"
    ? `<div class="sp-foot ${Math.abs(remain)<0.005?"ok":"bad"}">剩餘 ${sym}${spNum(remain)}</div>`
    : `<div class="sp-foot ok">共 ${sym}${spNum(total)} · ${cats.length} 類</div>`;
  area.innerHTML=`<div class="sp-head"><span class="sp-title">拆帳明細</span><div class="sp-segs">${seg}</div></div><div class="sp-lines">${lines}</div>${foot}`;
  area.querySelectorAll(".sp-input").forEach(inp=>{inp.onfocus=e=>{toggleKeypad(false);try{e.target.select();}catch(_){}};inp.oninput=e=>onSplitAmtInput(e.target.dataset.cid,e.target.value,e.target);});
}
function renderAddDynamic(el){
  el.querySelectorAll("#addtabs button[data-t]").forEach(b=>b.classList.toggle("on",b.dataset.t===addState.tab));
  const mt=el.querySelector("#multiToggle");if(mt)mt.classList.toggle("on",addState.multi);
  renderCurArea(el);
  updateAmtDisplay(el);
  renderAddCats(el);
  renderSplitPanel(el);
  renderPayPlan(el);
  updateAddPills(el);
}
/* visible confirmation of the installment/recurring plan, right in the sheet (not just the small pill) */
function renderPayPlan(el){
  el=el||_curSheet();const area=el&&el.querySelector("#payplan");if(!area)return;
  if(addState.multi||addState.payMode==="once"){area.innerHTML="";area.classList.remove("show");return;}
  const amt=Math.round(evalExpr(addState.expr)*100)/100,sym=(curInfo(addState.cur)||{}).symbol||"$";
  let txt="";
  if(addState.payMode==="installment"){
    const N=addState.instN,total=Math.round(amt*(1+addState.instRate/100)*100)/100,per=Math.round(total/N*100)/100;
    txt=`分期 ${N} 期　每月 ${sym}${spNum(per)}　共 ${sym}${spNum(total)}`;
  }else if(addState.payMode==="recurring"){
    txt=`${everyLabel(addState.recurEvery)}　共 ${addState.recurN} 筆 ${sym}${spNum(amt)}`;
  }
  area.textContent=txt;area.classList.add("show");
}
let _curMenuCloser=null;
function toggleCurMenu(){
  const m=document.getElementById("curmenu");if(!m)return;
  if(m.classList.contains("show")){closeCurMenu();return;}
  m.innerHTML=(DB.config.currencies||[]).map(c=>`<div class="curopt ${c.code===addState.cur?"on":""}" onclick="pickCur('${c.code}')">${c.code}<span>${esc(c.symbol)}</span></div>`).join("");
  m.classList.add("show");
  setTimeout(()=>{_curMenuCloser=(e)=>{if(!e.target.closest("#curpill")&&!e.target.closest("#curmenu"))closeCurMenu();};document.addEventListener("click",_curMenuCloser);},0);
}
function closeCurMenu(){const m=document.getElementById("curmenu");if(m)m.classList.remove("show");if(_curMenuCloser){document.removeEventListener("click",_curMenuCloser);_curMenuCloser=null;}}
function pickCur(code){
  addState.cur=code;addState.rate=curInfo(code).rate;
  closeCurMenu();
  const pill=document.getElementById("curpill");if(pill)pill.textContent=code;
  const el=sheetStack[sheetStack.length-1];renderCurArea(el);updateAmtDisplay(el);
}
function renderCurArea(el){
  const area=el.querySelector("#curarea");if(!area)return;
  if(!isForeign(addState.cur)){area.innerHTML="";return;}
  area.innerHTML=`<div class="fieldrow" style="margin:0 0 4px">
      <div class="field" style="margin:0"><label>匯率 1 ${addState.cur} = ? ${baseSym()}</label><input id="f_rate" type="number" inputmode="decimal" value="${addState.rate}"></div>
      <div class="field" style="margin:0"><label>約合 ${baseSym()}</label><div style="padding:11px 2px;font-weight:700" id="basePrev">${fmt(evalExpr(addState.expr)*(addState.rate||0))}</div></div></div>`;
  const fr=area.querySelector("#f_rate");if(fr)fr.oninput=e=>{addState.rate=parseFloat(e.target.value)||0;const bp=area.querySelector("#basePrev");if(bp)bp.textContent=fmt(evalExpr(addState.expr)*(addState.rate||0));};
}
function updateAmtDisplay(el){
  const sym=(curInfo(addState.cur)||{}).symbol||"$";
  el.querySelector("#amtnum").textContent=sym+dispExpr();
  const bp=el.querySelector("#basePrev");if(bp)bp.textContent=fmt(evalExpr(addState.expr)*(addState.rate||0));
}

/* keypad expr */
function keyPress(k){
  let e=addState.expr;
  if(k==="back"){e=e.length>1?e.slice(0,-1):"0";if(/[+\-]$/.test(e)){}addState.expr=e;return;}
  if(k==="+"||k==="-"){if(/[+\-]$/.test(e))e=e.slice(0,-1)+k;else e=String(evalExpr(e))+k;addState.expr=e;return;}
  if(k==="."){const last=e.split(/[+\-]/).pop();if(last.includes("."))return;e+=".";addState.expr=e;return;}
  if(k==="00"){const last=e.split(/[+\-]/).pop();if(last==="0")return;e+="00";addState.expr=e;return;}
  // digit
  const last=e.split(/[+\-]/).pop();
  if(last==="0")e=e.slice(0,-1)+k;else e+=k;
  addState.expr=e;
}
function evalExpr(s){
  let m=s.match(/-?\d*\.?\d+|[+\-]/g);if(!m)return 0;
  let total=0,op="+",cur="";
  // simpler: tokenize
  let num="0",sum=0,sign=1,started=false;
  let res=0,curNum="",pend=1;
  let parts=s.replace(/([+\-])/g," $1 ").trim().split(/\s+/);
  let acc0=0,sgn=1;
  for(let i=0;i<parts.length;i++){
    let p=parts[i];
    if(p==="+"){sgn=1;}
    else if(p==="-"){sgn=-1;}
    else{acc0+=sgn*(parseFloat(p)||0);}
  }
  return acc0;
}
function dispExpr(){
  // show expr with current operators; evaluate trailing
  let e=addState.expr;
  return e.replace(/\+/g," + ").replace(/-/g," − ");
}
function saveRecord(){
  const amt=Math.round(evalExpr(addState.expr)*100)/100;
  if(!amt||amt<=0){toast("請輸入金額","warn");return;}
  if(!addState.id&&addState.multi){   // 拆帳: one payment split across several categories → N linked records
    const cats=addState.splitCats.filter(id=>catOf(id));
    if(cats.length<2){toast("請勾選 2 個以上的分類","warn");return;}
    const amounts=_splitVals();   // even split, or custom locked lines + auto-balanced remainder
    if(amounts.length!==cats.length){toast("拆帳資料有誤","warn");return;}
    if(addState.splitMode==="custom"){
      if(amounts.some(v=>v<=0)){toast("每筆金額需大於 0","warn");return;}
      if(Math.abs(amounts.reduce((s,v)=>s+v,0)-amt)>=0.005){toast("拆帳金額需等於總額","warn");return;}
    }
    const rate=(addState.cur===DB.config.baseCur)?1:(addState.rate||curInfo(addState.cur).rate||1);
    const gid=uid(),base=addState.note.trim();
    cats.forEach((cid,k)=>{
      const o={id:uid(),type:addState.type,amount:amounts[k],date:addState.date,time:addState.time,
        note:base,cur:addState.cur,rate:rate,categoryId:cid,splitGroup:gid,_t:Date.now()+k};
      if(addState.projectId)o.projectId=addState.projectId;
      DB.records.push(o);if(k===0)_flashId=o.id;
    });
    celebrate();save();closeTopSheet();render();toast("拆帳 "+cats.length+" 筆已建立");
    return;
  }
  if(!addState.categoryId){toast("請選擇分類","warn");return;}
  const isNew=!addState.id;
  const rate=(addState.cur===DB.config.baseCur)?1:(addState.rate||curInfo(addState.cur).rate||1);
  const mk=over=>{const o=Object.assign({id:uid(),type:addState.type,amount:amt,date:addState.date,time:addState.time,
    note:addState.note.trim(),cur:addState.cur,rate:rate,categoryId:addState.categoryId,_t:Date.now()},over);
    if(addState.projectId)o.projectId=addState.projectId;return o;};
  if(addState.payMode==="installment"){
    if(addState.id)DB.records=DB.records.filter(x=>x.id!==addState.id);   // editing a single record into a plan → replace it with the installments
    const N=addState.instN,total=amt*(1+addState.instRate/100),per=Math.round(total/N*100)/100,gid=uid();
    const base=addState.note.trim()||((catOf(addState.categoryId)||{}).name||"");
    for(let k=0;k<N;k++){const rec=mk({id:uid(),amount:per,date:addMonthsStr(addState.date,k),note:base+" ("+(k+1)+"/"+N+")",instGroup:gid,_t:Date.now()+k});DB.records.push(rec);if(k===0)_flashId=rec.id;}
    toast("分 "+N+" 期已建立");
  }else if(addState.payMode==="recurring"){
    if(addState.id)DB.records=DB.records.filter(x=>x.id!==addState.id);
    const N=addState.recurN,gid=uid();
    for(let k=0;k<N;k++){const rec=mk({id:uid(),date:addEveryStr(addState.date,addState.recurEvery,k),recurGroup:gid,_t:Date.now()+k});DB.records.push(rec);if(k===0)_flashId=rec.id;}
    toast(everyLabel(addState.recurEvery)+" × "+N+" 筆已建立");
  }else{
    let r=addState.id?DB.records.find(x=>x.id===addState.id):null;
    if(r){const o=mk({id:r.id,_t:r._t});delete r.accountId;delete r.toAccountId;delete r.tags;delete r.recur;
      Object.keys(o).forEach(k=>r[k]=o[k]);if(!addState.projectId)delete r.projectId;_flashId=r.id;}
    else{const nr=mk({});DB.records.push(nr);_flashId=nr.id;}
    toast(addState.id?"已更新":"已記錄");
  }
  if(isNew)celebrate();          // signature burst for brand-new records only
  save();closeTopSheet();render();
}
function applyRecurring(){return false;}
function deleteRecord(){
  if(!addState||!addState.id)return;
  DB.records=DB.records.filter(x=>x.id!==addState.id);
  save();closeTopSheet();render();haptic("warn");toast("已刪除");
}

/* =================== budget editor =================== */
let budState=null;
function openBudget(catId){
  // catId: 'total' | existing category id | undefined(new)
  let existing=catId?DB.budgets.find(b=>b.categoryId===catId):null;
  const isTotal=catId==="total";
  budState={categoryId:catId||null,amount:existing?existing.amount:""};
  let catPicker="";
  if(!isTotal){
    const used=new Set(DB.budgets.filter(b=>b.categoryId!=="total").map(b=>b.categoryId));
    const ordered=[];mainCats("expense").forEach(m=>{ordered.push(m);subCats(m.id).forEach(s=>ordered.push(s));});
    const opts=ordered.filter(c=>!used.has(c.id)||c.id===catId);
    catPicker=`<div class="field"><label>分類（大類＝含底下所有細項）</label><div class="selwrap"><select id="bg_cat" ${catId?"disabled":""}>
      ${opts.map(c=>`<option value="${c.id}" ${c.id===catId?"selected":""}>${c.parent?"　└ "+esc(c.name):emojiOrBlank(catIcon(c))+esc(c.name)}</option>`).join("")}
    </select></div></div>`;
    if(!catId&&opts.length)budState.categoryId=opts[0].id;
  }
  const body=`${catPicker}
    <div class="field"><label>每月預算金額</label><input id="bg_amt" type="number" inputmode="decimal" value="${budState.amount}" placeholder="0"></div>
    <button class="btn" onclick="saveBudget()">儲存</button>
    ${existing?`<button class="btn danger sm" style="margin-top:10px" onclick="deleteBudget('${catId}')">移除預算</button>`:""}`;
  const el=openSheet(isTotal?"總預算":"分類預算",body);
  const b=el.querySelector(".sheet-body");
  const sc=b.querySelector("#bg_cat");if(sc)sc.onchange=e=>budState.categoryId=e.target.value;
  b.querySelector("#bg_amt").oninput=e=>budState.amount=parseFloat(e.target.value)||0;
}
function saveBudget(){
  if(!budState.categoryId){toast("沒有可設定的分類");return;}
  if(!budState.amount||budState.amount<=0){toast("請輸入預算金額");return;}
  let ex=DB.budgets.find(b=>b.categoryId===budState.categoryId);
  if(ex)ex.amount=budState.amount;else DB.budgets.push({id:uid(),categoryId:budState.categoryId,amount:budState.amount});
  save();closeTopSheet();render();toast("已儲存");
}
function deleteBudget(catId){DB.budgets=DB.budgets.filter(b=>b.categoryId!==catId);save();closeTopSheet();render();toast("已移除");}

/* =================== category management (two-level) =================== */
function openManageCats(){
  window._mctType="expense";window._mctMain=null;
  openSheet("分類管理",`<div class="seg" style="margin-top:4px"><button class="on" id="mct_e" onclick="switchCatTab('expense')">支出</button><button id="mct_i" onclick="switchCatTab('income')">收入</button></div><div id="mct_body"></div>`);
  mctRender();
}
function switchCatTab(type){
  window._mctType=type;window._mctMain=null;
  const el=sheetStack[sheetStack.length-1];
  el.querySelector("#mct_e").classList.toggle("on",type==="expense");
  el.querySelector("#mct_i").classList.toggle("on",type==="income");
  mctRender();
}
function mctRender(){
  const el=sheetStack[sheetStack.length-1];if(!el)return;const box=el.querySelector("#mct_body");if(!box)return;
  const type=window._mctType||"expense";
  if(!window._mctMain){
    const mains=mainCats(type);
    const cards=mains.map(m=>{const n=subCats(m.id).length,col=catColor(m),tc=inkOn(col);
      return `<div class="ccard" style="background:${col};--cc-tc:${tc}" onclick="window._mctMain='${m.id}';mctRender()">
        <button class="cc-edit" onclick="event.stopPropagation();openEditCat('${m.id}')" aria-label="編輯">${IC("pencil")}</button>
        <span class="cc-ic">${IC(catIcon(m))}</span>
        <span class="cc-nm">${esc(catLabel(m))}</span>
        ${n?`<span class="cc-pill">${n}</span>`:""}</div>`;}).join("");
    box.innerHTML=`<div class="ccgrid">${cards}<div class="ccard ccadd" onclick="openEditCat(null,'${type}',null,null)"><span class="cc-ic">${IC("plus")}</span><span class="cc-nm">新增大類</span></div></div>`;
  }else{
    const m=catOf(window._mctMain);if(!m){window._mctMain=null;return mctRender();}
    const col=catColor(m),tc=inkOn(col),subs=subCats(m.id);
    const cards=subs.map(s=>`<div class="ccard" style="background:${col};--cc-tc:${tc}" onclick="openEditCat('${s.id}')">
        <span class="cc-ic">${IC(catIcon(s))}</span><span class="cc-nm">${esc(catLabel(s))}</span></div>`).join("");
    box.innerHTML=`<button class="mct-back" onclick="window._mctMain=null;mctRender()">${IC("arrow-left")}<span>${esc(catLabel(m))}</span></button>
      <div class="ccgrid">${cards}<div class="ccard ccadd" style="background:${hex2(col)};--cc-tc:${col}" onclick="openEditCat(null,'${type}',null,'${m.id}')"><span class="cc-ic">${IC("plus")}</span><span class="cc-nm">新增細項</span></div></div>`;
  }
  requestAnimationFrame(()=>{box.querySelectorAll(".ccard").forEach((c,i)=>{c.style.animationDelay=(Math.min(i,14)*0.028).toFixed(3)+"s";c.classList.add("cc-in");});});  // split-out cascade
}
let catState=null,catCb=null;
function openEditCat(id,type,cb,parent){
  catCb=cb||null;
  let c=id?catOf(id):null;
  const par=c?(c.parent||null):(parent||null);
  const parCat=par?catOf(par):null;
  catState=c?Object.assign({},c):{id:null,name:"",type:(parCat?parCat.type:(type||"expense")),icon:"",color:(parCat?"":MUTED_COLORS[0]),parent:par};
  const isSub=!!par;
  const curColor=()=>catState.color||(c?catColor(c):(parCat?catColor(parCat):MUTED_COLORS[0]));
  const curIcon=()=>catState.icon||(c?catIcon(c):(parCat?catIcon(parCat):"folder"));
  const iconGrid=CAT_ICONS.map(k=>`<button type="button" data-ic="${k}" class="icpick${k===catState.icon?" on":""}">${IC(k)}</button>`).join("");
  const colGrid=MUTED_COLORS.map(x=>`<button type="button" data-c="${x}" class="colpick${x===catState.color?" on":""}" style="background:${x}"></button>`).join("");
  const body=`
    <div class="ce-preview"><span class="ce-tile" id="ce_tile" style="background:${curColor()};color:${inkOn(curColor())}">${IC(curIcon())}</span></div>
    <div class="field"><label>名稱</label><input id="ct_name" value="${esc(catState.name)}" placeholder="${isSub?"細項名稱":"大類名稱"}"></div>
    <div class="field"><label>圖示</label><div class="icgrid" id="ct_icon">${iconGrid}</div></div>
    <div class="field"><label>顏色${isSub?"（留白＝沿用大類色）":""}</label><div class="colgrid" id="ct_color">${colGrid}</div></div>
    <button class="btn" onclick="saveCat()">${c?"儲存":"新增"}</button>
    ${c?`<button class="ce-del" onclick="deleteCat('${c.id}')">刪除此分類</button>`:""}`;
  const el=openSheet(c?"編輯分類":(isSub?"新增細項":"新增"+(catState.type==="expense"?"支出":"收入")+"大類"),body);
  const b=el.querySelector(".sheet-body");
  const tile=b.querySelector("#ce_tile");
  const refresh=()=>{const col=curColor();tile.style.background=col;tile.style.color=inkOn(col);tile.innerHTML=IC(curIcon());};
  b.querySelector("#ct_name").oninput=e=>catState.name=e.target.value;
  b.querySelector("#ct_icon").onclick=e=>{const t=e.target.closest("[data-ic]");if(!t)return;catState.icon=t.dataset.ic;b.querySelectorAll("#ct_icon .on").forEach(x=>x.classList.remove("on"));t.classList.add("on");refresh();};
  b.querySelector("#ct_color").onclick=e=>{const t=e.target.closest("[data-c]");if(!t)return;catState.color=t.dataset.c;b.querySelectorAll("#ct_color .on").forEach(x=>x.classList.remove("on"));t.classList.add("on");refresh();};
}
function saveCat(){
  if(!catState.name.trim()){toast("請輸入名稱");return;}
  if(catState.id){Object.assign(catOf(catState.id),catState);}
  else{catState.id="c_"+uid();if(!catState.parent)delete catState.parent;DB.categories.push(Object.assign({},catState));}
  save();closeTopSheet();
  const cb=catCb;catCb=null;
  if(cb){cb();return;}
  if(sheetStack.length&&sheetStack[sheetStack.length-1].querySelector("#mct_body"))mctRender();
  render();toast("已儲存");
}
function deleteCat(id){
  const c=catOf(id);if(!c)return;
  const isMain=!c.parent;
  const subIds=isMain?subCats(id).map(s=>s.id):[];
  const ids=[id].concat(subIds);
  const usedN=DB.records.filter(r=>ids.includes(r.categoryId)).length;
  let msg=isMain
    ?(subIds.length?`「${c.name}」有 ${subIds.length} 個細項，將一併刪除。`:`確定刪除大類「${c.name}」？`)
    :`確定刪除細項「${c.name}」？`;
  if(usedN)msg+=`\n有 ${usedN} 筆記錄使用，刪除後會變成未分類。`;
  if(!confirm(msg))return;
  if(sheetStack.length&&sheetStack[sheetStack.length-1].querySelector("#ct_name"))closeTopSheet();   // close the edit sheet
  DB.records.forEach(r=>{if(ids.includes(r.categoryId))delete r.categoryId;});
  DB.categories=DB.categories.filter(x=>!ids.includes(x.id));
  DB.budgets=DB.budgets.filter(b=>!ids.includes(b.categoryId));
  if(isMain)window._mctMain=null;
  save();mctRender();render();toast("已刪除");
}

/* =================== tags management =================== */
function openManageTags(){
  const body=`<div id="tg_list">${tagList()}</div>
    <div class="field" style="margin-top:14px"><label>新增標籤</label><div class="fieldrow"><input id="tg_new" placeholder="標籤名稱"><button class="btn sm" style="flex:0 0 72px;margin-top:0" onclick="addTag()">新增</button></div></div>`;
  openSheet("標籤管理",body);
  const el=sheetStack[sheetStack.length-1];
  el.querySelector("#tg_new").onkeydown=e=>{if(e.key==="Enter")addTag();};
}
function tagList(){
  if(!DB.tags.length)return `<div class="empty" style="padding:20px">尚無標籤</div>`;
  return DB.tags.map(t=>`<div class="mitem"><div class="mn">#${esc(t)}</div><button class="mdel" onclick="delTag('${esc(t)}')">✕</button></div>`).join("");
}
function addTag(){
  const el=sheetStack[sheetStack.length-1];const inp=el.querySelector("#tg_new");
  const v=inp.value.trim();if(!v)return;if(DB.tags.includes(v)){toast("已存在");return;}
  DB.tags.push(v);save();inp.value="";el.querySelector("#tg_list").innerHTML=tagList();renderSettings();
}
function delTag(t){DB.tags=DB.tags.filter(x=>x!==t);DB.records.forEach(r=>{if(r.tags)r.tags=r.tags.filter(x=>x!==t);});save();const el=sheetStack[sheetStack.length-1];el.querySelector("#tg_list").innerHTML=tagList();renderSettings();}

/* =================== currency / theme =================== */
function openCurrency(){
  const body=`
    <div class="field"><label>主要幣別（所有統計與餘額以此計價）</label><div class="selwrap"><select id="cm_base">
      ${DB.config.currencies.map(c=>`<option value="${c.code}" ${c.code===DB.config.baseCur?"selected":""}>${c.code}（${esc(c.symbol)}）</option>`).join("")}
    </select></div></div>
    <div class="card-h" style="padding:8px 2px 4px">幣別與匯率</div>
    <div id="cm_list">${curManagerList()}</div>
    <div class="hint">匯率 = 1 單位外幣可換多少主要幣別（例如 1 HKD = 4.1 TWD 就填 4.1）。記帳時仍可調整單筆匯率。</div>
    <div class="field" style="margin-top:12px"><label>新增幣別</label>
      <div class="fieldrow"><input id="cm_code" placeholder="代碼 EUR" maxlength="5"><input id="cm_sym" placeholder="符號 €"><input id="cm_rate" type="number" inputmode="decimal" placeholder="匯率"></div>
      <button class="btn sm ghost" style="margin-top:8px" onclick="addCurrency()">＋ 新增幣別</button></div>`;
  openSheet("幣別與匯率",body);
  const el=sheetStack[sheetStack.length-1];
  el.querySelector("#cm_base").onchange=e=>{DB.config.baseCur=e.target.value;save();el.querySelector("#cm_list").innerHTML=curManagerList();renderSettings();};
}
function curManagerList(){
  return DB.config.currencies.map(c=>{
    const isBase=c.code===DB.config.baseCur;
    return `<div class="mitem">
      <div class="mn">${c.code} <span style="color:var(--text2)">${esc(c.symbol)}</span>${isBase?' <span style="color:var(--accent);font-size:12px">主要</span>':""}</div>
      ${isBase?'<span class="si-val" style="color:var(--text2)">匯率 1</span>':`<input style="width:86px;text-align:right" type="number" inputmode="decimal" value="${c.rate}" onchange="setRate('${c.code}',this.value)">`}
      ${isBase?'<span style="width:30px"></span>':`<button class="mdel" onclick="delCurrency('${c.code}')">✕</button>`}</div>`;
  }).join("");
}
function setRate(code,v){const c=curInfo(code);c.rate=parseFloat(v)||c.rate;save();}
function addCurrency(){
  const el=sheetStack[sheetStack.length-1];
  const code=(el.querySelector("#cm_code").value||"").trim().toUpperCase();
  const sym=(el.querySelector("#cm_sym").value||"").trim()||code;
  const rate=parseFloat(el.querySelector("#cm_rate").value)||0;
  if(!code){toast("請輸入代碼");return;}
  if(DB.config.currencies.some(x=>x.code===code)){toast("此幣別已存在");return;}
  if(rate<=0){toast("請輸入匯率");return;}
  DB.config.currencies.push({code,symbol:sym,rate});save();
  el.querySelector("#cm_list").innerHTML=curManagerList();
  el.querySelector("#cm_code").value="";el.querySelector("#cm_sym").value="";el.querySelector("#cm_rate").value="";
}
function delCurrency(code){
  if(DB.records.some(r=>(r.cur||DB.config.baseCur)===code)){toast("有記錄使用此幣別，無法刪除");return;}
  DB.config.currencies=DB.config.currencies.filter(x=>x.code!==code);save();
  const el=sheetStack[sheetStack.length-1];el.querySelector("#cm_list").innerHTML=curManagerList();
}
function openTheme(){
  const opts=[["auto","跟隨系統","自動配合裝置設定"],["light","淺色","明亮配色"],["dark","深色","暗色配色"]];
  const body=`<div class="theme-list">`+opts.map(([k,n,d])=>`<button class="theme-opt${DB.config.theme===k?" on":""}" onclick="setTheme('${k}')"><span class="to-txt"><span class="to-nm">${n}</span><span class="to-dsc">${d}</span></span><span class="to-rad"></span></button>`).join("")+`</div>`;
  openSheet("外觀主題",body);
}
function setTheme(t){DB.config.theme=t;save();applyTheme();closeTopSheet();render();}
function applyTheme(){
  const t=DB.config.theme;let eff=t;
  if(t==="auto"){try{eff=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";}catch(e){eff="light";}}
  document.documentElement.setAttribute("data-theme",eff);
  if(!applyTheme._sysBound){applyTheme._sysBound=1;try{matchMedia("(prefers-color-scheme: dark)").addEventListener("change",()=>{if(DB.config.theme==="auto")applyTheme();});}catch(e){}}
  document.documentElement.style.setProperty("--accent",DB.config.accent||"#5b6cff");
}

/* =================== backup =================== */
function exportData(){
  const blob=new Blob([JSON.stringify(DB,null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);
  a.download="記帳備份_"+todayStr()+".json";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  toast("已匯出");
}
function importData(){
  const inp=document.createElement("input");inp.type="file";inp.accept=".json,application/json";
  inp.onchange=()=>{const f=inp.files[0];if(!f)return;const rd=new FileReader();
    rd.onload=()=>{try{const obj=JSON.parse(rd.result);if(!obj.accounts||!obj.categories)throw 0;
      if(!confirm("匯入將覆蓋目前所有資料，確定？"))return;
      DB=obj;DB.config=Object.assign({currency:"$",theme:"auto",accent:"#5b6cff"},DB.config||{});
      save();applyTheme();render();toast("已匯入");
    }catch(e){toast("檔案格式錯誤");}};
    rd.readAsText(f);};
  inp.click();
}
function resetAll(){
  if(!confirm("這會清除所有帳戶、記錄、預算與設定，無法復原。確定？"))return;
  if(!confirm("再次確認：真的要清除全部資料嗎？"))return;
  localStorage.removeItem(STORE_KEY);DB=load();save(true);applyTheme();go("records");toast("已清除");
}
