(() => {
  "use strict";
  const core = window.IeltsExam;
  const bank = window.IELTS_SPEAKING;
  const esc = s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const clock = n=>[Math.floor(n/60),n%60].map(v=>String(v).padStart(2,"0")).join(":");
  const parts = ["","Phỏng vấn","Nói dài","Thảo luận"];
  const durations = ["11–14 phút","4 phút","3 phút","4–5 phút"];
  const labels = ["12 câu · 3 phần","6 câu · 40 giây/câu","1 phút chuẩn bị · 2 phút nói","5 câu · 50 giây/câu"];
  const coach = ()=>window.speakingCoach;
  const key = ()=>"foreign.ielts.mock.v1." + coach().owner;
  function history() {
    try {
      const rows = JSON.parse(localStorage.getItem(key()) || "[]");
      return Array.isArray(rows) ? rows.filter(h=>Number.isInteger(h?.day) && Number.isInteger(h.mode) && core.names[h.mode]) : [];
    } catch { return []; }
  }
  window.createIeltsExam = function(root) {
    const $ = id=>root.querySelector("#ex-"+id);
    const button = (id,text,cls="")=>`<button type="button" id="ex-${id}" class="${cls}">${text}</button>`;
    let mode=0, voice="en-GB", typed=false, phase="home", day, paper=[], index, answers=[], reports={};
    let note="", draft="", recording, stream, utterance, interval, voiceTimer, epoch=0, request, attempt, started, deadline;
    let warning="", urls=[];
    const row = ()=>paper[index];
    function showPanel() {
      if (!document.hidden && root.getClientRects().length) {
        root.scrollIntoView({block:"start",behavior:"instant"});
      }
    }
    function stopVoice() {
      clearTimeout(voiceTimer);
      if (!utterance) return;
      utterance.onend = utterance.onerror = null;
      utterance = null;
      window.speechSynthesis?.cancel();
    }
    function stopMedia() {
      clearInterval(interval);
      stopVoice();
      if (recording && recording.state!=="inactive") recording.stop();
      recording = null;
      stream?.getTracks().forEach(t=>t.stop());
      stream = null;
    }
    function clean() {
      epoch++;
      stopMedia();
      request?.abort();
      request = null;
      for (const url of urls) URL.revokeObjectURL(url);
      urls=[];
      answers=[];
      reports={};
      attempt=null;
      note=draft=warning="";
      phase="home";
    }
    function home() {
      clean();
      const today=core.dayOf(), past=history();
      const cells=Array.from({length:14},(_,n)=>{
        const d=today-13+n;
        const ready=past.some(h=>h.day===d && h.spoken && h.answered===h.total);
        return `<span class="${ready?"ex-hit":""}" title="${core.dateLabel(d)}" aria-label="${core.dateLabel(d)} · ${ready?"Đã thi":"Chưa thi"}">${ready?"✓":new Date(d*86400000).getUTCDate()}</span>`;
      });
      root.innerHTML=`
        <div class="ex-layout">
          <section class="ex-sheet">
            <p class="eyebrow">Đề ngày ${core.dateLabel(today)} · IELTS Forecast</p>
            <h3>Hôm nay bạn muốn thi phần nào?</h3>
            <div class="ex-options">${core.names.map((name,i)=>`
              <button type="button" data-test="${i}" aria-pressed="${mode===i}">
                <strong>${name}${i?" · "+parts[i]:""}</strong>
                <span>${labels[i]}</span><small>${durations[i]}</small>
              </button>`).join("")}</div>
            <div class="ex-fields">
              <label>Giọng giám khảo<select id="ex-voice">
                <option value="en-GB">Anh · UK</option><option value="en-US">Mỹ · US</option><option value="">Không đọc đề</option>
              </select></label>
              <label>Cách trả lời<select id="ex-method">
                <option value="mic">Nói qua micro</option><option value="text">Gõ thử · không tính band</option>
              </select></label>
            </div>
            <div class="sp-row">${button("start","Bắt đầu thi","ex-primary")}${button("sample","Nghe thử giọng")}${button("config","Cài đặt Gemini")}</div>
            <p id="ex-info" class="sp-note"></p>
            <p class="sp-note">Bạn có thể thi không cần AI. Nếu muốn nhận xét, hãy kết nối Gemini trước khi thi. Đổi tài khoản sẽ xóa lượt đang làm. Chỉ khi bạn chọn chấm bài, câu trả lời mới gửi tới Gemini, theo hạn mức và chính sách dữ liệu của Google.</p>
          </section>
          <aside class="ex-sheet">
            <p class="eyebrow">14 ngày gần nhất</p>
            <h3>${core.streak(past,today)} ngày thi liên tiếp</h3>
            <div class="ex-days">${cells.join("")}</div>
            <p class="sp-note">Hoàn thành một bài bằng micro, không bỏ câu, để ghi nhận ngày thi.</p>
            <h3>Lịch sử thi</h3>
            <div class="ex-history">${past.slice(0,10).map(h=>`<div><span>${core.dateLabel(h.day)} · ${core.names[h.mode]}<small>${h.spoken?"Ghi âm":"Gõ thử"} · ${esc(h.answered)}/${esc(h.total)} câu</small></span><b>${h.score ? "≈ "+esc(h.score):"—"}</b></div>`).join("") || '<p class="sp-note">Chưa có lượt thi nào trên trình duyệt này.</p>'}</div>
            <p class="sp-note">Chỉ lưu số câu và điểm tham khảo trên trình duyệt, không lưu bản thu hay nội dung câu trả lời.</p>
          </aside>
        </div>`;
      $("voice").value=voice;
      $("method").value=typed?"text":"mic";
      function setup() {
        $("start").textContent="Bắt đầu · "+core.names[mode];
        $("sample").disabled=!voice;
        $("info").textContent=typed?"Chế độ gõ để thử đề và sửa câu chữ, không chấm giọng nói.":"Sau khi cho phép micro, trang sẽ tự ghi sau mỗi câu hỏi. Hết giờ tự chuyển câu.";
      }
      root.querySelectorAll("[data-test]").forEach(b=>b.onclick=()=>{
        mode=Number(b.dataset.test);
        root.querySelectorAll("[data-test]").forEach(el=>el.setAttribute("aria-pressed",String(b===el)));
        setup();
      });
      $("voice").onchange=()=>{stopVoice();voice=$("voice").value;setup();};
      $("method").onchange=()=>{typed=$("method").value==="text";setup();};
      $("sample").onclick=()=>speak("Good morning. Let's talk about your hometown.",()=>{},true);
      $("start").onclick=start;
      $("config").onclick=()=>coach().settings();
      setup();
    }
    function speak(text,done,preview=false) {
      stopVoice();
      if (!voice) return done();
      const fallback=()=>{
        stopVoice();
        if (preview) $("info").textContent="Không đọc được đề. Kiểm tra giọng tiếng Anh trên thiết bị.";
        done();
      };
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return fallback();
      const u=utterance=new SpeechSynthesisUtterance(text);
      u.lang=voice;
      u.rate=.95;
      u.onend=()=>{if (utterance!==u) return;clearTimeout(voiceTimer);utterance=null;done();};
      u.onerror=()=>{if (utterance===u) fallback();};
      voiceTimer=setTimeout(fallback,20000);
      window.speechSynthesis.speak(u);
    }
    async function start() {
      clean();
      day=core.dayOf();
      paper=core.paper(bank,day,mode);
      index=0;
      attempt=Date.now();
      await resume();
    }
    async function resume() {
      const version=++epoch;
      if (!typed) {
        phase="permission";
        root.innerHTML=`<section class="ex-sheet"><h3>Chờ quyền dùng micro…</h3><p>Chỉ bắt đầu ghi khi đồng hồ trả lời chạy.</p>${button("cancel","Hủy")}</section>`;
        $("cancel").onclick=()=>suspend();
        showPanel();
        let mic;
        try {
          if (!window.MediaRecorder) throw Error();
          mic=await navigator.mediaDevices.getUserMedia({audio:true});
          if (epoch!==version || document.hidden) {
            mic.getTracks().forEach(t=>t.stop());
            if (epoch===version) suspend();
            return;
          }
          stream=mic;
          stream.getTracks().forEach(t=>{
            t.enabled=false;
            t.onended=()=>{if (epoch===version && stream===mic) suspend("Micro đã ngắt. Kiểm tra kết nối rồi thử lại.");};
          });
        } catch {
          if (epoch===version) suspend("Chưa dùng được micro. Hãy kiểm tra quyền của trình duyệt hoặc về màn hình chọn để thử bằng chữ.");
          return;
        }
      }
      if (epoch===version) prompt();
    }
    function prompt() {
      const q=row();
      phase="reading";
      root.innerHTML=`<section class="ex-sheet ex-live">
        <div class="ex-line"><b>${core.names[mode]} · Câu ${index+1}/${paper.length}</b>${button("pause","Tạm dừng")}</div>
        <progress max="${paper.length}" value="${index}" aria-label="Tiến độ thi"></progress>
        <div class="ex-line"><p class="eyebrow">Part ${q.part} · ${parts[q.part]}</p><b id="ex-clock">${clock(q.limit)}</b></div>
        <h3 lang="en" aria-live="polite">${esc(q.text)}</h3>
        ${q.cues.length ? `<ul lang="en">${q.cues.map(c=>"<li>"+esc(c)+"</li>").join("")}</ul>
          <textarea rows="2" id="ex-note" aria-label="Ghi chú Part 2" placeholder="Ghi chú trong phút chuẩn bị · không gửi AI" maxlength="650"></textarea>`:""}
        <p id="ex-state" role="status">Giám khảo đang đọc đề…</p>
        <textarea hidden id="ex-draft" aria-label="Trả lời bằng tiếng Anh" lang="en" rows="4" maxlength="2400" placeholder="Nhập câu trả lời bằng tiếng Anh…"></textarea>
        <div class="sp-row">${button("next","Bỏ qua giọng đọc","ex-primary")}${button("skip","Bỏ câu")}</div>
      </section>`;
      $("pause").onclick=()=>suspend();
      $("skip").onclick=()=>advance(true);
      if ($("note")) $("note").value=note;
      $("draft").value=draft;
      $("next").onclick=()=>{stopVoice();ready();};
      showPanel();
      speak(q.text,ready);
    }
    function countdown(limit,done) {
      clearInterval(interval);
      started=Date.now();
      deadline=started+limit*1000;
      function tick() {
        const left=Math.max(0,Math.ceil((deadline-Date.now())/1000));
        $("clock").textContent=clock(left);
        $("clock").classList.toggle("ex-low",left<=10);
        if (!left) {clearInterval(interval);done();}
      }
      interval=setInterval(tick,200);
      tick();
    }
    function ready() {
      if (row().part!==2) return answer();
      phase="prep";
      $("state").textContent="Chuẩn bị · chưa ghi âm. Hết phút này bắt đầu trả lời.";
      $("next").textContent="Trả lời ngay";
      $("next").onclick=answer;
      countdown(60,answer);
    }
    function answer() {
      clearInterval(interval);
      phase="answer";
      if ($("note")) $("note").readOnly=true;
      if (typed) {
        $("draft").hidden=false;
        $("draft").focus({preventScroll:true});
      } else {
        try {
          if (!stream?.getAudioTracks().some(t=>t.readyState==="live")) throw Error();
          stream.getTracks().forEach(t=>{t.enabled=true;});
          const rec=recording=new MediaRecorder(stream);
          const chunks=[];
          const version=epoch;
          rec.ondataavailable=e=>{if (e.data.size) chunks.push(e.data);};
          rec.onerror=()=>{if (version===epoch&&recording===rec) suspend("Lỗi ghi âm. Hãy thử lại câu này.");};
          rec.onstop=()=>{
            if (version!==epoch||recording!==rec) return;
            recording=null;
            if (phase!=="saving") return suspend("Micro đã ngắt. Hãy làm lại câu này.");
            if (!chunks.length) return suspend("Chưa nhận được âm thanh. Hãy làm lại câu này.");
            commit({blob:new Blob(chunks,{type:rec.mimeType})});
          };
          rec.start();
        } catch {return suspend("Không thể ghi âm. Kiểm tra micro và tiếp tục.");}
      }
      $("state").textContent=typed?"Đang tính giờ · gõ câu trả lời":"● Đang ghi âm · hãy trả lời bằng tiếng Anh";
      $("next").textContent=index===paper.length-1?"Kết thúc bài thi":"Xong · Câu tiếp";
      $("next").onclick=()=>advance(false);
      countdown(row().limit,()=>advance(false));
    }
    function advance(skip) {
      if (phase==="saving") return;
      clearInterval(interval);
      stopVoice();
      if (skip) {
        if (recording && recording.state!=="inactive") recording.stop();
        recording=null;
        return commit(null);
      }
      if (phase!=="answer") return;
      if (typed) {
        const answer=$("draft").value.trim();
        return commit(answer?{answer}:null);
      }
      phase="saving";
      $("state").textContent="Đang kết thúc bản thu…";
      $("skip").disabled=$("next").disabled=true;
      if (recording?.state==="recording") recording.stop();
      else suspend("Không nhận được bản thu. Hãy làm lại câu này.");
    }
    function commit(value) {
      stream?.getTracks().forEach(t=>{t.enabled=false;});
      answers.push(value ? {...value,seconds:Math.min(row().limit,Math.ceil((Date.now()-started)/1000))} : null);
      draft=note="";
      if (++index<paper.length) return prompt();
      stopMedia();
      phase="summary";
      storeResult();
      summary();
    }
    function suspend(reason="") {
      if (phase==="home") {stopVoice();return;}
      if (phase==="summary") {
        root.querySelectorAll("audio").forEach(a=>a.pause());
        return;
      }
      if (phase==="paused") return;
      epoch++;
      if ($("draft")) draft=$("draft").value;
      if ($("note")) note=$("note").value;
      stopMedia();
      phase="paused";
      root.innerHTML=`<section class="ex-sheet ex-live">
        <p class="eyebrow">Tạm dừng · Câu ${index+1}/${paper.length}</p>
        <h3>${esc(reason||"Bài thi đang tạm dừng")}</h3>
        <p>Các câu đã hoàn tất vẫn ở đây. Câu đang làm sẽ tính giờ lại. Micro đã tắt.</p>
        <div class="sp-row">${button("resume","Tiếp tục thi","ex-primary")}${button("quit","Về màn hình chọn")}</div></section>`;
      $("resume").onclick=resume;
      $("quit").onclick=()=>{if (canLeave()) home();};
      showPanel();
    }
    function canLeave() {
      return !(answers.some(Boolean) || draft || recording || request || $("draft")?.value) ||
        confirm("Rời lượt thi sẽ xóa các bản thu và câu trả lời trong phiên này. Tiếp tục?");
    }
    const sections=()=>[1,2,3].filter(p=>paper.some(q=>q.part===p));
    const count=()=>answers.filter(Boolean).length;
    function band() {
      const all=sections().map(p=>reports[p]);
      return !typed && count()===paper.length && all.every(Boolean) ? core.overall(all) : null;
    }
    function storeResult() {
      if (!count()) return;
      const item={id:attempt,day,mode,answered:count(),total:paper.length,spoken:!typed,score:band()};
      try {
        const rows=[item,...history().filter(h=>h.id!==attempt)].slice(0,180);
        localStorage.setItem(key(),JSON.stringify(rows));
      } catch { warning="Không thể lưu lịch sử trên trình duyệt này."; }
    }
    function summary() {
      root.innerHTML=`<section class="ex-sheet">
        <p class="eyebrow">${core.names[mode]} · ${core.dateLabel(day)}</p>
        <h3>Đã trả lời ${count()}/${paper.length} câu · ${clock(answers.reduce((n,r)=>n+(r?.seconds||0),0))}</h3>
        <div class="sp-row">${button("grade",typed?"Gửi bài gõ để nhận xét":"Gửi bản thu để Gemini chấm","ex-primary")}
          ${button("config","Cài đặt Gemini")}${button("again","Chọn bài khác")}</div>
        <p class="sp-note">Kiểm tra lại trước khi gửi. Gemini chấm từng phần, tối đa 3 phần. Điểm chỉ để tham khảo và chỉ hiện cho bài nói đủ câu, đủ dữ liệu. Rời lượt thi sẽ xóa bản thu.</p>
        <p id="ex-status" role="status"></p><div id="ex-reports"></div>
        <h3>Xem lại bài làm</h3>
        <div class="ex-review">${paper.map((q,i)=>{
          const a=answers[i];
          if (a?.blob) urls.push(URL.createObjectURL(a.blob));
          return `<details><summary>Part ${q.part} · Câu ${i+1} · ${a?clock(a.seconds):"Đã bỏ qua"}</summary>
            <p lang="en">${esc(q.text)}</p>
            ${a?.blob?`<audio controls preload="none" src="${esc(urls.at(-1))}"></audio>`:`<p>${esc(a?.answer)}</p>`}</details>`;
        }).join("")}</div>
      </section>`;
      $("grade").disabled=!count();
      $("status").textContent=count()?warning:"Bạn chưa trả lời câu nào. Lượt này không tính vào lịch sử.";
      $("grade").onclick=grade;
      $("config").onclick=()=>coach().settings();
      $("again").onclick=()=>{if (canLeave()) home();};
      showPanel();
    }
    function results() {
      const score=band();
      $("reports").innerHTML=(score?`<h3>Band tham khảo · ${score.toFixed(1)}</h3>`:"")+
        sections().filter(p=>reports[p]).map(p=>{
          const r=reports[p];
          return `<section><h3>Part ${p} · ${parts[p]}</h3>
            <div class="ex-scores">${core.criteria.map((label,i)=>`<article><b>${label} · ${esc(r.scores[i]??"—")}</b>
            <p>${esc(r.notes[i])}</p></article>`).join("")}</div>
            <p><b>Lần tới:</b> ${esc(r.advice)}</p>${r.example?`<p lang="en">${esc(r.example)}</p>`:""}</section>`;
        }).join("");
    }
    async function grade() {
      if (request || !count()) return;
      const ctrl=request=new AbortController();
      $("grade").disabled=true;
      let timeout;
      try {
        for (const part of sections()) {
          if (reports[part]) continue;
          const responses=[];
          $("status").textContent="Đang chuẩn bị Part "+part+"…";
          for (const [i,q] of paper.entries()) {
            if (q.part!==part || !answers[i]) continue;
            const a=answers[i];
            const audio=a.blob ? await window.studyWavBase64(a.blob) : null;
            if (ctrl!==request) return;
            responses.push({...q,audio,answer:a.answer});
          }
          if (!responses.length) continue;
          $("status").textContent="Gemini đang nhận xét Part "+part+"…";
          timeout=setTimeout(()=>ctrl.abort(),100000);
          const text=await coach().assessPart(part,responses,ctrl.signal);
          clearTimeout(timeout);
          if (ctrl!==request) return;
          const complete=responses.length===paper.filter(q=>q.part===part).length;
          reports[part]=core.parseReport(text,!typed);
          if (!complete) reports[part].scores.fill(null);
          results();
          storeResult();
        }
        $("status").textContent=warning || "Đã nhận xét các phần bạn trả lời.";
        $("grade").hidden=true;
      } catch(error) {
        if (ctrl!==request) return;
        $("status").textContent=ctrl.signal.aborted?"Hết thời gian chờ. Bạn có thể gửi lại phần chưa chấm.":
          error.message || "Chưa chấm được. Hãy thử lại.";
        $("grade").textContent="Thử lại phần chưa chấm";
        $("grade").disabled=false;
      } finally {
        clearTimeout(timeout);
        if (ctrl===request) request=null;
      }
    }
    document.addEventListener("visibilitychange",()=>{
      if (document.hidden) suspend();
      else if (!root.hidden && phase==="home") home();
    });
    window.addEventListener("study-profile-change",()=>{clean();if (!root.hidden) home();});
    window.addEventListener("pagehide",()=>{clean();root.replaceChildren();});
    window.addEventListener("pageshow",()=>{if (!root.hidden && phase==="home") home();});
    return {
      open:home, suspend,
      close() {
        if (!canLeave()) return false;
        clean();
        root.replaceChildren();
        return true;
      },
    };
  };
})();
