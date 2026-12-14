(() => {
  "use strict";
  const dayOf = (date=new Date()) => Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
  const dateLabel = day => new Date(day*86400000).toLocaleDateString("vi-VN",{timeZone:"UTC"});
  const names = ["Full Test","Part 1","Part 2","Part 3"];
  const criteria = ["Độ trôi chảy & mạch lạc","Vốn từ","Ngữ pháp","Phát âm"];
  function paper(bank, day, mode=0) {
    const rows = [];
    const add = (part,text,limit,cues=[])=>rows.push({part,text,limit,cues});
    const pick = (arr,offset)=>arr[(day+offset)%arr.length];
    // Two familiar topics, then one cue card with its own discussion bank.
    for (const offset of [0,13]) {
      const topic = pick(bank.topics,offset);
      const start = Math.floor((day+offset)/bank.topics.length);
      for (let n=0;n<3;n++) add(1,topic.questions[(start+n)%topic.questions.length],40);
    }
    const card = pick(bank.cards,0);
    add(2,card.title,120,card.cues);
    const start = Math.floor(day/bank.cards.length);
    for (let n=0;n<5;n++) add(3,card.questions[(start+n)%card.questions.length],50);
    return rows.filter(row=>!mode || row.part===mode);
  }
  function parseReport(text,spoken) {
    let data;
    try { data = JSON.parse(text.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,"").replace(/\s*\x60\x60\x60$/,"")); }
    catch { throw new Error("Chưa đọc được báo cáo. Bạn có thể chấm lại."); }
    const valid = n=>Number.isFinite(n)&&n>=1&&n<=9&&Number.isInteger(n*2);
    const scores = criteria.map((_,i)=>spoken && data?.enough === true && valid(data?.scores?.[i]) ? data.scores[i] : null);
    const clean = s => typeof s==="string" ? s.trim().slice(0,600) : "";
    const notes = criteria.map((_,i)=>!spoken && (i===0 || i===3) ? "Cần bản thu để đánh giá." : clean(data?.notes?.[i]));
    if (!clean(data?.advice)) throw new Error("Báo cáo thiếu nhận xét. Hãy thử lại.");
    return {scores,notes,advice:clean(data.advice),example:clean(data.example)};
  }
  function overall(reports) {
    const scores = reports.flatMap(r=>r.scores);
    if (!scores.length || !scores.every(Number.isFinite)) return null;
    return Math.round(scores.reduce((s,n)=>s+n,0)*2/scores.length)/2;
  }
  function streak(history,day) {
    const finished = new Set(history.filter(h=>h.answered===h.total && h.spoken).map(h=>h.day));
    const end = finished.has(day) ? day : day-1;
    let n=0;
    while(finished.has(end-n)) n++;
    return n;
  }
  window.IeltsExam = {dayOf,dateLabel,names,criteria,paper,parseReport,overall,streak};
})();
