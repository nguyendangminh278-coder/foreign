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
      <div><p class="eyebrow">Tiếng Hàn · Tiếng Việt</p><h2>Dịch hội thoại trực tiếp</h2></div>
      <button type="button" id="kl-settings"><i data-lucide="settings-2"></i>Cài đặt Gemini</button>
    </header>
    <section class="kl-tools">
      <div class="kl-row">
        <label>Trợ lý<select id="kl-provider">
          <option value="gemini">Gemini · Phụ đề trực tiếp</option>
          <option value="gpt">GPT · Phụ đề trực tiếp</option>
        </select></label>
        <label>Nguồn âm thanh<select id="kl-source">
          <option value="tab">Google Meet trên web</option>
          <option value="system">Zoom trên máy tính</option>
        </select></label>
        <button type="button" id="kl-start"><i data-lucide="radio"></i>Bật Live</button>
        <button type="button" id="kl-stop" hidden><i data-lucide="square"></i>Dừng Live</button>
      </div>
      <p id="kl-help"></p>
      <p id="kl-info" hidden></p>
      <label id="kl-check"><input type="checkbox" id="kl-consent"><span id="kl-agreement"></span></label>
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
        <details id="kl-quick">
          <summary>Tra nhanh câu đáp · không cần API</summary>
          <input id="kl-find" type="search" aria-label="Tìm câu Hàn hoặc Việt" placeholder="Ví dụ: nói chậm, 이름, thời tiết…">
          <div id="kl-matches"></div>
        </details>
      </aside>
    </div>
    <p class="kl-foot">Trang chỉ gửi âm thanh từ nguồn bạn chọn, không gửi hình ảnh và không lưu bản thu. Tối đa 200 dòng gần nhất nằm trong phiên này. Phụ đề và gợi ý có thể sai, nhất là khi nhiều người nói cùng lúc.</p>`;
  const $=id=>root.querySelector("#kl-"+id);
  const clock=seconds=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,"0")).join(":");
  const lessonLabel=l=>l.level+" · Bài "+l.number+" · "+l.topic;
  const gpt=window.KoreanLiveGPT;
  const isGPT=()=>$("provider").value==="gpt";
  let ready=false, checkNumber=0;
  async function providerChanged(){
    const check=++checkNumber;
    const enabled=isGPT();
    ready=false;
    $("consent").checked=false;
    $("settings").hidden=enabled;
    $("agreement").textContent="Mọi người đồng ý gửi âm thanh tới "+(enabled?"OpenAI (tính phí API)":"Gemini")+" để dịch và gợi ý trả lời.";
    $("info").hidden=false;
    $("status").textContent="Chưa kết nối";
    $("start").disabled=enabled;
    if(!enabled) {
      $("info").textContent="Gemini Live · Phụ đề Hàn–Việt và gợi ý theo SC1, SC2. Nếu không mở được Live, Gemini sẽ dịch từng đoạn. Áp dụng hạn mức và giá của khóa Google.";
      return;
    }
    $("info").textContent="GPT Live Transcribe · khoảng 0,017 USD/phút âm thanh, chưa gồm dịch và gợi ý GPT-6 Luna. Bấm Dừng Live khi trò chuyện xong.";
    $("status").textContent="Đang kiểm tra cấu hình…";
    try {
      await gpt.ready();
      if(check!==checkNumber) return;
      ready=true;
      $("status").textContent="Đã có cấu hình GPT · Chưa gửi âm thanh";
    } catch(error) {
      if(check!==checkNumber) return;
      $("status").textContent=error.name==="Error"?error.message:"Chưa thấy máy chủ Live. Mở Korean-Live.cmd rồi thử lại.";
    }
    $("start").disabled=false;
    $("start").textContent=ready?"Bật Live":"Kiểm tra lại";
  }
  function help(){
    $("consent").checked=false;
    $("help").textContent=$("source").value==="tab"
      ? "Trong Chrome hoặc Edge, chọn đúng thẻ Google Meet và bật “Chia sẻ âm thanh thẻ”."
      : "Chọn cửa sổ Zoom có chia sẻ âm thanh. Nếu không có, chọn toàn màn hình và bật âm thanh hệ thống. Tắt âm thanh các ứng dụng khác vì chúng cũng có thể được gửi.";
  }
  let session=null, example=false;
  function node(tag,text,lang){
    const el=document.createElement(tag);
    el.textContent=text;
    if (lang) el.lang=lang;
    return el;
  }
  const phrases=[
    ["Xin nói lại","다시 한번 말씀해 주세요.","Dasi hanbeon malsseumhae juseyo.","Bạn vui lòng nói lại một lần nữa."],
    ["Nói chậm","조금 천천히 말씀해 주세요.","Jogeum cheoncheonhi malsseumhae juseyo.","Bạn nói chậm hơn một chút nhé."],
    ["Chưa hiểu","죄송하지만 잘 못 알아들었어요.","Joesonghajiman jal mot aradeureosseoyo.","Xin lỗi, mình chưa nghe hiểu rõ."],
    ["Xin chờ","잠시만요. 생각해 볼게요.","Jamsimanyo. Saenggakhae bolgeyo.","Chờ mình một chút để mình nghĩ nhé."],
    ["Chào hỏi","안녕하세요. 만나서 반가워요.","Annyeonghaseyo. Mannaseo bangawoyo.","Xin chào, rất vui được gặp bạn."],
    ["Giới thiệu","저는 베트남 사람이에요. 한국어를 배우고 있어요.","Jeoneun Beteunam saramieyo. Hangugeoreul baeugo isseoyo.","Mình là người Việt Nam. Mình đang học tiếng Hàn."],
    ["Cảm ơn","알려 주셔서 감사합니다.","Allyeo jusyeoseo gamsahamnida.","Cảm ơn bạn đã chỉ cho mình."]
  ];
  for (const l of lessons) phrases.push([l.question.text+" · "+l.question.meaning,l.sample.text,l.sample.romanization,l.sample.meaning,l.topic]);
  const fold=s=>s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").normalize("NFC").replace(/\s/g,"");
  function lookup(){
    const target=$("matches"), query=fold($("find").value);
    target.replaceChildren();
    for(const row of phrases.filter(row=>fold(row.join(" ")).includes(query))){
      const [label,ko,roman,vi]=row, detail=node("details","");
      detail.append(node("summary",label),node("strong",ko,"ko"),node("em",roman),node("span",vi));
      target.append(detail);
    }
    if(!target.childElementCount)target.append(node("small","Không có câu mẫu phù hợp. Thử tìm bằng một từ ngắn hơn."));
  }
  $("find").oninput=lookup;
  $("quick").ontoggle=()=>{if($("quick").open)lookup();};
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
  let newestReply=0;
  function display(line,at,item){
    const stick=nearEnd(), stamp=example?"Ví dụ":clock(at);
    const el=node(line.question?"button":"article","");
    const label={vi:"Việt",ko:"Hàn",mixed:"Hàn + Việt"}[line.lang];
    el.append(node("small",stamp+" · "+label+(line.question?" · Câu hỏi ↗":"")),
      node("strong",line.source,line.lang==="ko"?"ko":"vi"));
    if (line.vi!==line.source) el.append(node("span",line.vi,"vi"));
    if (line.question) {
      el.type="button";
      el.onclick=()=>showReply(line,stamp);
      if(!item || item.order>=newestReply){
        newestReply=item?.order||0;
        showReply(line,stamp);
      }
    }
    $("empty").hidden=true;
    if(item?.el) item.el.replaceWith(el);
    else log.append(el);
    if (log.childElementCount>200) log.firstElementChild.remove();
    if (stick) latest();
    else $("latest").hidden=false;
    $("clear").disabled=!!session;
  }
  function renderCaption(item){
    const {at,source,stage,vi,question,reply}=item;
    if(stage==="empty"){
      item.el?.remove();
      $("empty").hidden=!!log.childElementCount;
      return;
    }
    if(!source) return;
    if(stage==="done"){
      const [line]=core.parse(JSON.stringify({lines:[{lang:"mixed",source,vi,question,reply}]}),lessons);
      if(line) {
        display(line,at,item);
        if(item.end!=null && !item.forced){
          const ms=t=>Math.max(0,Math.round((t-item.end)*1000))+" ms";
          $("queue").textContent="Chốt lời: "+ms(item.finalAt)+(line.lang==="vi"?"":" · Dịch: "+ms(item.translatedAt));
        }
        return;
      }
    }
    const stick=nearEnd();
    if(!item.el){
      item.el=node("article","");
      item.el.className="kl-draft";
      log.append(item.el);
      if(log.childElementCount>200) log.firstElementChild.remove();
    }
    item.el.replaceChildren(node("small",clock(at)+" · "+stage),node("strong",source,"ko"));
    if(vi && vi!==source) item.el.append(node("span",vi,"vi"));
    $("empty").hidden=true;
    if(stick) latest();
    else $("latest").hidden=false;
  }
  function clear(){
    newestReply=0;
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
    $("provider").disabled=$("source").disabled=$("settings").disabled=active;
    $("check").hidden=$("help").hidden=$("demo").hidden=active;
    $("clear").disabled=active||!log.childElementCount;
    root.classList.toggle("kl-on",active);
  }
  function stop(reason="Đã dừng Live."){
    const s=session;
    session=null;
    if (s) {
      s.controller.abort();
      for(const draft of log.querySelectorAll(".kl-draft small")) draft.textContent="Đã dừng · lời tạm";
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
    if(isGPT() && !ready) return providerChanged();
    if (!$("consent").checked) {
      status.textContent="Vui lòng xác nhận sự đồng ý trước khi chia sẻ âm thanh.";
      $("consent").focus();
      return;
    }
    if (!window.isSecureContext || !navigator.mediaDevices?.getDisplayMedia || !window.AudioWorkletNode) {
      status.textContent="Hãy mở trang HTTPS hoặc localhost trong Chrome / Edge trên máy tính.";
      return;
    }
    if (!isGPT() && !window.koreanLiveCoach.ready) {
      status.textContent="Chưa kết nối Gemini. Hãy mở Cài đặt Gemini và kiểm tra khóa.";
      return;
    }
    const s=session={controller:new AbortController()};
    controls();
    status.textContent="Đang chờ bạn chia sẻ nguồn có âm thanh…";
    const tabOnly=$("source").value==="tab";
    try {
      const stream=await navigator.mediaDevices.getDisplayMedia({
        video:{displaySurface:tabOnly?"browser":"window",frameRate:1},
        audio:{suppressLocalAudioPlayback:false},
        selfBrowserSurface:"exclude",surfaceSwitching:"exclude",
        windowAudio:tabOnly?"exclude":"window",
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
      await ctx.audioWorklet.addModule("korean-live-worklet.js?v=ko-stream-2");
      if (s!==session) return;
      s.input=ctx.createMediaStreamSource(new MediaStream([audio]));
      clear();
      const options={lessons,render:renderCaption,now:()=>ctx.currentTime,
        fail:reason=>{if(s===session)stop(reason);},signal:s.controller.signal};
      if(isGPT()){
        status.textContent="Đang kết nối âm thanh với OpenAI…";
        s.commit=await gpt.connect({...options,audio});
      } else {
        status.textContent="Đang kết nối Gemini Live…";
        try {
          const gemini=await window.KoreanLiveGemini.connect(options);
          s.send=gemini.send;
          s.commit=gemini.boundary;
        } catch {
          if(session!==s) return;
          s.queue=core.translator(display,options.fail,(busy,n,missed)=>{
            $("queue").textContent=[busy?"Đang dịch…":"",n?n+" đoạn chờ":"",missed?"Bỏ qua "+missed+" đoạn do chậm":""].filter(Boolean).join(" · ");
          });
        }
      }
      if(session!==s) return;
      const processor=s.worklet=new AudioWorkletNode(ctx,"korean-speech",{
        processorOptions:{realtime:!!s.commit,streamPCM:!!s.send},channelCount:1,channelCountMode:"explicit",outputChannelCount:[1]});
      processor.onprocessorerror=()=>{if(s===session)stop("Lỗi xử lý âm thanh. Hãy kết nối lại.");};
      processor.port.onmessage=({data})=>{
        if (session!==s) return;
        if (data.commit) s.commit(data);
        else if(data.packet) s.send(data.packet);
        else if (data.pcm) s.queue.push(data);
        else $("meter").value=Math.min(1,Math.sqrt(data.level*6));
      };
      s.input.connect(processor);
      // The worklet output is always silent. No feedback to the meeting.
      processor.connect(ctx.destination);
      status.textContent=(s.queue?"Gemini Live không khả dụng · Đang dịch từng đoạn":isGPT()?"GPT · Đang nghe":"Gemini Live · Đang nghe")
        +" · "+(tabOnly?"Google Meet":"Zoom trên máy tính");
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
  $("provider").onchange=()=>{
    $("start").textContent="Bật Live";
    providerChanged();
  };
  $("settings").onclick=()=>window.speakingCoach.settings();
  $("clear").onclick=clear;
  $("start").onclick=start;
  $("stop").onclick=()=>stop();
  function leave(){
    $("find").value="";
    $("quick").open=false;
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
  providerChanged();
  clear();
  controls();
  window.lucide?.createIcons();
  if(gpt?.local && location.hash==="#ko-live"){
    document.querySelector('[data-enter-language="ko"]')?.click();
    window.KoreanCourseNavigation.show("live",false);
    root.scrollIntoView();
    return;
  }
  try {
    if (localStorage.getItem("hanReview.korean.course")==="live") window.KoreanCourseNavigation.show("live",false);
  } catch {}
})();
