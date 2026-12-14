(() => {
  "use strict";
  const app=document.querySelector("#koreanApp"), lessons=window.KOREAN_SPEAKING;
  const picker=app?.querySelector(".ko-course-picker"), core=window.KoreanLive;
  if (!picker || !lessons?.length || !core) return;
  picker.insertAdjacentHTML("beforeend",'<button type="button" data-ko-course="live" aria-pressed="false"><b>Dịch Live</b><span>Meet · Zoom</span></button>');
  const root=document.createElement("main");
  root.id="ko-live";
  root.className="app-shell";
  root.hidden=true;
  app.appendChild(root);
  root.innerHTML=`
    <header class="kl-head">
      <div><p class="eyebrow">Tiếng Hàn · Tiếng Việt</p><h2>Dịch lớp học trực tiếp</h2></div>
      <button type="button" id="kl-settings"><i data-lucide="settings-2"></i>Cài đặt Gemini</button>
    </header>
    <section class="kl-tools">
      <div class="kl-row">
        <label>Nguồn âm thanh<select id="kl-source">
          <option value="tab">Thẻ Meet / Zoom web</option>
          <option value="system">Zoom trên máy · âm thanh hệ thống</option>
        </select></label>
        <button type="button" id="kl-start"><i data-lucide="radio"></i>Bật Live</button>
        <button type="button" id="kl-stop" hidden><i data-lucide="square"></i>Dừng Live</button>
      </div>
      <p id="kl-help"></p>
      <label id="kl-check"><input type="checkbox" id="kl-consent"> Mọi người đã đồng ý cho gửi âm thanh tới Gemini để dịch và gợi ý câu trả lời.</label>
      <div class="kl-monitor">
        <meter id="kl-meter" min="0" max="1" value="0" aria-label="Âm lượng cuộc họp"></meter>
        <span id="kl-status" role="status">Chưa kết nối</span><small id="kl-queue"></small>
      </div>
    </section>
    <div class="kl-board">
      <section class="kl-panel">
        <div class="kl-head"><h3><i data-lucide="captions"></i>Phụ đề song ngữ</h3>
          <button type="button" id="kl-clear" disabled>Xóa phiên</button></div>
        <div id="kl-log" role="log" aria-label="Phụ đề tiếng Hàn và tiếng Việt" tabindex="0"></div>
        <div id="kl-empty"><i data-lucide="audio-lines"></i><strong>Chưa có lời thoại</strong>
          <p>Giữ nguyên lời Việt, dịch phần tiếng Hàn. Phụ đề có thể trễ vài giây.</p>
          <button type="button" id="kl-demo">Xem ví dụ song ngữ</button>
        </div>
        <button type="button" id="kl-latest" hidden>Xuống câu mới nhất ↓</button>
      </section>
      <aside class="kl-panel">
        <h3><i data-lucide="message-circle-reply"></i>Gợi ý trả lời</h3>
        <div id="kl-answer" aria-live="polite"></div>
        <p class="kl-foot">Chọn một câu hỏi trong phụ đề để xem lại. Đây là câu mẫu, không tự gửi vào lớp.</p>
      </aside>
    </div>
    <p class="kl-foot">Chỉ dùng khóa thuộc gói miễn phí nếu bạn không muốn phát sinh phí. Live dùng Gemini 3.8 Flash, dự phòng 3.5 Flash-Lite, theo hạn mức và chính sách dữ liệu của Google. Trang không gửi hình ảnh, không dùng micro, không lưu bản thu. Tối đa 200 dòng gần nhất chỉ nằm trong phiên này.</p>`;
  const $=id=>root.querySelector("#kl-"+id);
  const clock=seconds=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,"0")).join(":");
  const lessonLabel=l=>l.level+" · Bài "+l.number+" · "+l.topic;
  function help(){
    $("help").textContent=$("source").value==="tab"
      ? "Dùng Chrome hoặc Edge trên máy tính. Khi bật Live, chọn thẻ cuộc họp và bật “Chia sẻ âm thanh thẻ”."
      : "Chọn nguồn có tùy chọn chia sẻ âm thanh hệ thống. Âm thanh từ các ứng dụng khác cũng có thể được gửi. Nếu không hỗ trợ, hãy dùng Zoom web.";
  }
  let session=null, example=false;
  function node(tag,text,lang){
    const el=document.createElement(tag);
    el.textContent=text;
    if (lang) el.lang=lang;
    return el;
  }
  function showReply(line,stamp){
    const answer=$("answer");
    answer.replaceChildren();
    if (!line) {
      answer.append(node("p","Khi có câu hỏi, Live sẽ gợi ý câu trả lời từ cả SC1 và SC2, kèm phiên âm và nghĩa tiếng Việt."));
      return;
    }
    answer.append(node("small",stamp+" · "+line.vi));
    const a=line.answer;
    if (!a) {
      answer.append(node("p","Chưa tìm được câu mẫu phù hợp trong SC1 và SC2."));
      return;
    }
    answer.append(node("strong",a.text,"ko"),node("em",a.romanization),node("p",a.meaning),node("small",lessonLabel(a.lesson)));
  }
  const log=$("log");
  const nearEnd=()=>log.scrollHeight-log.scrollTop-log.clientHeight<36;
  function latest(){log.scrollTop=log.scrollHeight;$("latest").hidden=true;}
  log.onscroll=()=>{$("latest").hidden=nearEnd();};
  $("latest").onclick=latest;
  function display(line,at){
    const stick=nearEnd(), stamp=example?"Ví dụ":clock(at);
    const el=node(line.question?"button":"article","");
    const label={vi:"Việt",ko:"Hàn",mixed:"Hàn + Việt"}[line.lang];
    el.append(node("small",stamp+" · "+label+(line.question?" · Câu hỏi ↗":"")),
      node("strong",line.source,line.lang==="ko"?"ko":"vi"));
    if (line.vi!==line.source) el.append(node("span",line.vi,"vi"));
    if (line.question) {
      el.type="button";
      el.onclick=()=>showReply(line,stamp);
      showReply(line,stamp);
    }
    $("empty").hidden=true;
    log.append(el);
    if (log.childElementCount>200) log.firstElementChild.remove();
    if (stick) latest();
    else $("latest").hidden=false;
    $("clear").disabled=!!session;
  }
  function clear(){
    example=false;
    log.replaceChildren();
    $("latest").hidden=$("clear").disabled=true;
    $("empty").hidden=false;
    showReply(null);
  }
  function controls(){
    const active=!!session;
    $("start").hidden=active;
    $("stop").hidden=!active;
    $("source").disabled=$("settings").disabled=active;
    $("check").hidden=$("help").hidden=$("demo").hidden=active;
    $("clear").disabled=active||!log.childElementCount;
    root.classList.toggle("kl-on",active);
  }
  function stop(reason="Đã dừng Live."){
    const s=session;
    session=null;
    if (s) {
      s.stream?.getTracks().forEach(t=>t.stop());
      s.queue?.close();
      s.input?.disconnect();
      s.worklet?.port.close();
      s.worklet?.disconnect();
      s.context?.close().catch(()=>{});
    }
    $("meter").value=0;
    $("queue").textContent="";
    $("status").textContent=reason;
    $("consent").checked=false;
    controls();
  }
  async function start(){
    if (session) return;
    const status=$("status");
    if (!$("consent").checked) {
      status.textContent="Vui lòng xác nhận sự đồng ý trước khi chia sẻ âm thanh.";
      $("consent").focus();
      return;
    }
    if (!window.isSecureContext || !navigator.mediaDevices?.getDisplayMedia || !window.AudioWorkletNode) {
      status.textContent="Hãy mở trang HTTPS hoặc localhost trong Chrome / Edge trên máy tính.";
      return;
    }
    if (!window.koreanLiveCoach.ready) {
      status.textContent="Chưa kết nối Gemini. Hãy mở Cài đặt Gemini và kiểm tra khóa.";
      return;
    }
    const s=session={};
    controls();
    status.textContent="Đang chờ bạn chia sẻ nguồn có âm thanh…";
    const tabOnly=$("source").value==="tab";
    try {
      const stream=await navigator.mediaDevices.getDisplayMedia({
        video:{displaySurface:tabOnly?"browser":"monitor",frameRate:1},
        audio:{suppressLocalAudioPlayback:false},
        selfBrowserSurface:"exclude",surfaceSwitching:"exclude",
        systemAudio:tabOnly?"exclude":"include"
      });
      if (s!==session) {stream.getTracks().forEach(t=>t.stop());return;}
      s.stream=stream;
      const audio=core.validateStream(stream,tabOnly);
      for (const track of stream.getTracks()) track.onended=()=>{
        if (s===session) stop("Nguồn âm thanh đã ngắt. Bật Live để kết nối lại.");
      };
      const ctx=s.context=new AudioContext();
      await ctx.resume();
      if (s!==session) return;
      await ctx.audioWorklet.addModule("korean-live-worklet.js?v=ko-bilingual-1");
      if (s!==session) return;
      const processor=s.worklet=new AudioWorkletNode(ctx,"korean-speech",{channelCount:1,channelCountMode:"explicit",outputChannelCount:[1]});
      s.input=ctx.createMediaStreamSource(new MediaStream([audio]));
      s.queue=core.translator(display,reason=>{if(s===session)stop(reason);},(busy,n,missed)=>{
        $("queue").textContent=[busy?"Đang dịch…":"",n?n+" đoạn chờ":"",missed?"Bỏ qua "+missed+" đoạn do chậm":""].filter(Boolean).join(" · ");
      });
      processor.onprocessorerror=()=>{if(s===session)stop("Lỗi xử lý âm thanh. Hãy kết nối lại.");};
      processor.port.onmessage=({data})=>{
        if (session!==s) return;
        if (data.pcm) s.queue.push(data);
        else $("meter").value=Math.min(1,Math.sqrt(data.level*6));
      };
      clear();
      s.input.connect(processor);
      // The worklet output is always silent. No feedback to the meeting.
      processor.connect(ctx.destination);
      status.textContent="Đang nghe · "+(tabOnly?"Âm thanh thẻ":"Nguồn đã chia sẻ");
    } catch(error) {
      if (session!==s) return;
      stop(error.name==="NotAllowedError" ? "Chưa cấp quyền chia sẻ. Bạn có thể bật lại khi sẵn sàng." :
        error.name==="Error"?error.message:"Không mở được âm thanh. Kiểm tra quyền chia sẻ hoặc thử Chrome / Edge.");
    }
  }
  $("demo").onclick=()=>{
    const l=lessons.find(l=>l.id==="SC1-5");
    example=true;
    const lines=[
      {lang:"vi",source:"Mình cùng ôn lại bài về hoạt động hằng ngày nhé.",question:false},
      {lang:"mixed",source:"Cô lấy ví dụ: 공원에서 산책해요.",vi:"Cô lấy ví dụ: Tôi đi dạo ở công viên.",question:false},
      {lang:"ko",source:l.question.text,vi:l.question.meaning,question:true}
    ];
    for(const line of core.parse(JSON.stringify({lines}),lessons)) display(line,0);
    log.scrollTop=0;
  };
  $("source").onchange=help;
  $("settings").onclick=()=>window.speakingCoach.settings();
  $("clear").onclick=clear;
  $("start").onclick=start;
  $("stop").onclick=()=>stop();
  function leave(){
    stop("Chưa kết nối");
    clear();
  }
  app.addEventListener("korean:course-change",e=>{
    if(e.detail.course!=="live") leave();
  });
  new MutationObserver(()=>{if (app.hidden) leave();}).observe(app,{attributes:true,attributeFilter:["hidden"]});
  window.addEventListener("study-profile-change",leave);
  window.addEventListener("pagehide",leave);
  help();
  clear();
  controls();
  window.lucide?.createIcons();
  try {
    if (localStorage.getItem("hanReview.korean.course")==="live") window.KoreanCourseNavigation.show("live",false);
  } catch {}
})();
