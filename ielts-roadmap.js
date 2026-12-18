(() => {
  "use strict";
  const dayMs=86400000;
  const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const dateAt=(start,day)=>new Date(Date.parse(start)+day*dayMs).toISOString().slice(0,10);
  const dateLabel=date=>date.split("-").reverse().join("/");
  const text=v=>typeof v==="string" && v.trim().length>0 && v.length<=1200;
  function validate(p){
    if(!p || p.version!==1 || !text(p.target) || !Array.isArray(p.weeks) || !p.weeks.length || p.weeks.length>52 ||
      !Array.isArray(p.tasks) || !p.tasks.length || p.tasks.length>999 || !p.groups ||
      !/^\d{4}-\d\d-\d\d$/.test(p.start) || dateAt(p.start,0)!==p.start ||
      new Date(p.start).getUTCDay()!==1 || dateAt(p.start,p.weeks.length*7-1)!==p.end) return false;
    const counts=p.weeks.map(()=>0);
    for(const t of p.tasks){
      const group=p.groups[t?.code];
      if(!t || !/^[A-Z]\d\d$/.test(t.code) || !group ||
        ![t.time,t.title,t.goal,t.note,group.title,group.group,group.goal,group.reference].every(text) ||
        !Number.isInteger(t.day) || t.day<0 || t.day>=counts.length*7 ||
        !Number.isInteger(t.minutes) || t.minutes<0 || t.minutes>1440) return false;
      counts[Math.floor(t.day/7)]++;
    }
    return p.weeks.every((w,i)=>w && text(w.focus) && text(w.priority) && w.count===counts[i]);
  }
  function stats(tasks,progress){
    const required=tasks.filter(t=>t.minutes>0);
    const done=required.filter(t=>progress["done_"+t.id]===true).length;
    return {done,total:required.length,percent:required.length?Math.round(100*done/required.length):0,
      minutes:required.reduce((sum,t)=>sum+t.minutes,0)};
  }
  if(typeof module!=="undefined" && module.exports){module.exports={stats,validate,dateAt,iso};return;}
  const root=document.querySelector("#en-roadmap"),widget=document.querySelector("#plan-widget");
  if(!root || !widget) return;
  const account=window.studyRoadmapAccount;
  const esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const weekdays=["T2","T3","T4","T5","T6","T7","CN"];
  const skill={L:"Listening",R:"Reading",W:"Writing",S:"Speaking",G:"Grammar",M:"Kế hoạch"};
  const duration=n=>n>=60?Math.floor(n/60)+" giờ"+(n%60?" "+n%60+" phút":""):n+" phút";
  let session;
  function message(title,body,action=""){
    root.innerHTML='<div class="rp-card rp-empty"><small>IELTS ACADEMIC</small><h2>'+esc(title)+'</h2><p>'+esc(body)+'</p>'+action+'</div>';
  }
  function importView(s){
    message("Lộ trình cá nhân",account.owner+" · Chưa có lịch học trong tài khoản này.",
      '<label>Nhập lịch đã chuyển đổi (.json)<input type="file" accept=".json,application/json" id="rp-file"></label><div role="status"></div>');
    const input=root.querySelector("#rp-file"),status=root.querySelector('[role="status"]');
    input.onchange=async()=>{
      const file=input.files[0];
      if(!file || session!==s) return;
      try{
        if(file.size>200000)throw Error();
        const data=JSON.parse(await file.text());
        if(!validate(data))throw Error();
        if(session!==s)return;
        status.textContent=data.weeks.length+" tuần · "+data.tasks.length+" mục · "+dateLabel(data.start)+" – "+dateLabel(data.end)+" ";
        const save=document.createElement("button");
        save.textContent="Lưu vào tài khoản";
        save.onclick=async()=>{
          if(session!==s)return;
          save.disabled=input.disabled=true;
          try{await s.store.create(data);if(session===s)load();}
          catch{if(session===s)failed(s);}
        };
        status.append(save);
      }catch{status.textContent="Dữ liệu không đúng định dạng lộ trình. Hãy kiểm tra tệp.";}
    };
  }
  function failed(s){
    if(session!==s)return;
    s.unsubscribe?.();
    session=null;
    widget.hidden=true;
    widget.replaceChildren();
    message("Không tải được lịch","Kiểm tra kết nối và tài khoản Google.",'<button data-retry>Thử lại</button>');
  }
  async function load(){
    session?.unsubscribe?.();
    const s=session={progress:{},drafts:new Map(),pending:0,mode:"day",filter:""};
    widget.hidden=true;
    widget.replaceChildren();
    if(!account?.store){
      message("Lộ trình IELTS","Đăng nhập bằng tài khoản Google của bạn để xem lịch và đồng bộ tiến độ.",
        '<button data-login>Đăng nhập bằng Google</button>');
      return;
    }
    message("Lộ trình IELTS","Đang tải lịch cá nhân…");
    try{
      s.store=await account.store();
      if(session!==s)return;
      const p=await s.store.read();
      if(session!==s)return;
      if(!p)return importView(s);
      if(!validate(p))throw Error();
      s.plan=p;
      s.tasks=p.tasks.map((t,id)=>({...t,id}));
      s.day=clamp(s,today(s));
      s.unsubscribe=s.store.subscribe(progress=>{
        if(session!==s)return;
        s.progress=progress;
        render(s);
      },()=>failed(s));
    }catch{failed(s);}
  }
  function today(s){return (Date.parse(iso(new Date()))-Date.parse(s.plan.start))/dayMs;}
  function clamp(s,d){return Math.min(s.plan.weeks.length*7-1,Math.max(0,d));}
  function note(s,key,label){
    const draft=s.drafts.get(key)??s.progress[key]??"";
    return `<form class="rp-note" data-note="${key}"><label>${label}
      <textarea rows="2" maxlength="1500" aria-label="${label}">${esc(draft)}</textarea></label>
      <button type="submit">Lưu</button></form>`;
  }
  function task(s,t){
    const done=s.progress["done_"+t.id]===true, key="note_"+t.id;
    const target=({R:"reading",S:"speaking",W:"writing",G:"words"})[t.code[0]];
    const open=t.code==="W01"?"task1":t.code==="W02"?"task2":target;
    const link=target?`<button data-open-english-tab="en-${open}" ${t.code==="S02"?'data-speak-start="exam"':""}>Mở ${target==="words"?"Sổ từ":t.code==="S02"?"thi thử Speaking":skill[t.code[0]]} ↗</button>`:"";
    return `<article class="rp-task ${done?"rp-done":""}" data-skill="${t.code[0]}">
      ${t.minutes?`<input type="checkbox" data-task="${t.id}" aria-label="Hoàn thành: ${esc(t.title)}" ${done?"checked":""}>`:"<span>☀</span>"}
      <details id="rp-task-${t.id}"><summary><span class="rp-time">${esc(t.time)} <b>${skill[t.code[0]]||t.code}</b></span>
        <strong>${esc(t.title)}</strong></summary>
      <p>${esc(t.goal)}</p><small>${esc(t.note)}</small>
      ${link}${note(s,key,"Kết quả & ghi chú")}</details></article>`;
  }
  function render(s){
    const {plan:p,progress,day,tasks,mode}=s;
    const date=d=>dateLabel(dateAt(p.start,d)),now=today(s),week=Math.floor(day/7);
    const first=week*7,w=p.weeks[week],weekly=tasks.filter(t=>t.day>=first&&t.day<first+7);
    const weekInfo=stats(weekly,progress),total=stats(tasks,progress);
    const featuredDay=clamp(s,now),daily=tasks.filter(t=>t.day===featuredDay);
    const upcoming=daily.find(t=>t.minutes && !progress["done_"+t.id]);
    const heading=now<0?"Ngày đầu tiên":now>featuredDay?"Kết thúc lộ trình":"Hôm nay";
    widget.hidden=false;
    widget.innerHTML=`<span><small>${heading} · ${date(featuredDay)}</small><strong>${esc(upcoming?upcoming.time+" · "+upcoming.title:daily.some(t=>t.minutes)?"Đã hoàn thành trong ngày":"Ngày nghỉ")}</strong></span><span>Xem lịch →</span>`;
    const preserved=Array.from(root.querySelectorAll("details[open]"),d=>d.id);
    const active=document.activeElement?.closest?.("form[data-note]")?.dataset.note;
    const caret=active?document.activeElement.selectionStart:null;
    const dates=Array.from({length:7},(_,i)=>first+i);
    const dayNav=dates.map(d=>{
      const info=stats(weekly.filter(t=>t.day===d),progress);
      return `<button data-day="${d}" aria-pressed="${day===d}" aria-label="${weekdays[d%7]} ngày ${date(d)}"><small>${weekdays[d%7]}</small><b>${date(d).slice(0,2)}</b><span>${info.total?info.done+"/"+info.total:"Nghỉ"}</span></button>`;
    }).join("");
    function showDay(d){
      const all=weekly.filter(t=>t.day===d);
      const info=stats(all,progress);
      const list=all.filter(t=>!s.filter||t.code.startsWith(s.filter));
      if(!list.length && mode==="week")return "";
      return `<section><h3>${d===now?"Hôm nay":d===now+1?"Ngày mai":weekdays[d%7]} · ${date(d)}</h3>
        <small>${info.total?info.done+"/"+info.total+" việc trong ngày · "+duration(info.minutes):"Không tính tiến độ"}</small>
        ${list.map(t=>task(s,t)).join("")||"<p>Không có việc phù hợp bộ lọc.</p>"}</section>`;
    }
    const track=Object.entries(p.groups).map(([code,g])=>{
      const info=stats(tasks.filter(t=>t.code===code),progress);
      return `<details id="rp-group-${code}"><summary>${code} · ${esc(g.title)} (${info.done}/${info.total})</summary><small>${esc(g.group)}</small><p>${esc(g.goal)}</p><small>${esc(g.reference)}</small></details>`;
    }).join("");
    root.innerHTML=`<div class="rp-card rp-banner">
      <div><small>LỘ TRÌNH CÁ NHÂN · ${esc(account.owner)}</small><h2>IELTS Academic <span>6.0 → 7.0</span></h2>
      <p>${date(0)} – ${date(p.weeks.length*7-1)} · ${p.weeks.length} tuần</p></div>
      <div><b>${total.done}/${total.total} việc · ${total.percent}%</b><progress value="${total.done}" max="${total.total||1}"></progress>
      <small role="status" id="rp-status">${s.pending?"Đang lưu…":"Đã tải lịch tài khoản"}</small></div></div>
      <div class="rp-grid"><div class="rp-card">
      <div class="rp-tools"><select aria-label="Chọn tuần" id="rp-week">${p.weeks.map((wk,i)=>`<option value="${i}" ${week===i?"selected":""}>Tuần ${i+1} · ${date(i*7).slice(0,5)} – ${date(i*7+6).slice(0,5)}</option>`).join("")}</select>
      <button data-day="${featuredDay}">${now<0?"Ngày đầu":now>featuredDay?"Ngày cuối":"Hôm nay"}</button></div>
      <div class="rp-days">${dayNav}</div>
      <div class="rp-tools"><button data-mode="day" aria-pressed="${mode==="day"}">Theo ngày</button><button data-mode="week" aria-pressed="${mode==="week"}">Cả tuần</button>
      <select aria-label="Lọc kỹ năng" id="rp-filter"><option value="">Tất cả</option>${Object.entries(skill).map(([key,label])=>`<option value="${key}" ${key===s.filter?"selected":""}>${label}</option>`).join("")}</select></div>
      ${(mode==="day"?[day]:dates).map(showDay).join("")||"<p>Không có việc phù hợp bộ lọc.</p>"}
      </div><aside><section class="rp-card rp-review"><small>TRỌNG TÂM TUẦN ${week+1}</small>
      <h3>${esc(w.focus)}</h3><progress max="${weekInfo.total||1}" value="${weekInfo.done}"></progress>
      <small>${weekInfo.done}/${weekInfo.total} việc · ${duration(weekInfo.minutes)}</small>
      <p><b>Ưu tiên tuần tới</b><br>${esc(w.priority)}</p>${note(s,"week_"+week,"Tổng kết & việc học bù")}</section>
      <section class="rp-card"><h3>Mục tiêu</h3><p>${esc(p.target)}</p>
      <details id="rp-all"><summary>Tiến độ theo nhóm</summary>${track}</details>
      <small>Ngày nghỉ 0 phút không tính vào tiến độ.</small></section></aside></div>`;
    for(const id of preserved){const el=document.getElementById(id);if(el)el.open=true;}
    if(active && caret!=null){
      const input=root.querySelector('[data-note="'+active+'"] textarea');
      input?.focus({preventScroll:true});
      input?.setSelectionRange(caret,caret);
    }
  }
  async function save(s,key,value){
    const report=msg=>{if(s===session)root.querySelector("#rp-status").textContent=msg;};
    s.pending++;
    report("Đang lưu…");
    try{
      await s.store.save(key,value);
      if(s.drafts.get(key)===value)s.drafts.delete(key);
      report(s.pending===1?"Đã đồng bộ":"Đang lưu…");
    }catch{report("Không lưu được. Hãy thử lại.");}
    finally{s.pending--;}
  }
  root.addEventListener("click",e=>{
    const b=e.target.closest("button");
    if(!b)return;
    if(b.hasAttribute("data-login")){
      if(!account?.store)document.querySelector("#gateAccount button")?.click();
      return;
    }
    if(b.hasAttribute("data-retry"))return load();
    const s=session;
    if(!s?.plan)return;
    if(b.dataset.day!=null){s.day=Number(b.dataset.day);s.mode="day";}
    else if(b.dataset.mode)s.mode=b.dataset.mode;
    else return;
    render(s);
  });
  root.addEventListener("change",e=>{
    const s=session,el=e.target;
    if(!s?.plan)return;
    if(el.dataset.task!=null)return save(s,"done_"+el.dataset.task,el.checked);
    if(el.id==="rp-week")s.day=Number(el.value)*7;
    else if(el.id==="rp-filter")s.filter=el.value;
    else return;
    render(s);
  });
  root.addEventListener("input",e=>{
    if(e.target.matches("textarea"))session.drafts.set(e.target.form.dataset.note,e.target.value);
  });
  root.addEventListener("submit",e=>{
    e.preventDefault();
    const form=e.target;
    save(session,form.dataset.note,form.querySelector("textarea").value);
  });
  widget.onclick=()=>{
    if(session?.plan){
      session.day=clamp(session,today(session));session.mode="day";session.filter="";render(session);
    }
  };
  window.addEventListener("study-profile-change",load);
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden&&session?.plan)render(session);
  });
  load();
  if(location.hash==="#ielts-plan"){
    document.querySelector('[data-enter-language="en"]')?.click();
    document.querySelector('[data-english-tab="en-roadmap"]')?.click();
  }
})();
