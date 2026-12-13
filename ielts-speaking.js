(() => {
  "use strict";
  const root = document.querySelector("#en-speaking");
  const data = window.IELTS_SPEAKING;
  if (!root || !data) return;
  const $ = id => root.querySelector("#sp-" + id);
  const button = (id, icon, label) => `<button type="button" id="sp-${id}"><i data-lucide="${icon}"></i>${label}</button>`;
  root.innerHTML = `
    <div class="sp-heading">
      <div><p class="eyebrow">IELTS Speaking · Forecast 01–04/2027</p><h2>Luyện nói mỗi ngày</h2></div>
      <div class="sp-goal"><strong id="sp-count"></strong><progress id="sp-progress" max="3" aria-label="Bài hôm nay"></progress></div>
    </div>
    <div id="sp-tabs" aria-label="Phần luyện nói">
      ${button("daily","sun","Hôm nay")}${button("1","messages-square","Part 1")}${button("2","notebook-pen","Part 2")}${button("3","message-circle","Part 3")}
    </div>
    <div class="sp-columns">
      <aside class="sp-library">
        <h3 id="sp-group"></h3>
        <input type="search" id="sp-search" aria-label="Tìm chủ đề hoặc câu hỏi" placeholder="Tìm chủ đề, câu hỏi…" />
        <div id="sp-list"></div>
      </aside>
      <div class="sp-workspace">
        <article class="sp-question">
          <div class="sp-row"><strong id="sp-part"></strong><span id="sp-clock"></span></div>
          <h3 id="sp-prompt" lang="en" aria-live="polite"></h3>
          <ul id="sp-cues" lang="en"></ul>
          <p id="sp-guide"></p>
          <div class="sp-row">${button("listen","volume-2","Nghe đề")}${button("timer","timer","Bấm giờ")}${button("reset","rotate-ccw","Đặt lại")}</div>
        </article>
        <section class="sp-response">
          <div class="sp-row"><h3>Câu trả lời</h3>${button("record","mic","Ghi âm")}<span id="sp-elapsed"></span></div>
          <div id="sp-playback" hidden><audio id="sp-audio" controls></audio>${button("discard","trash-2","Xóa bản thu")}</div>
          <textarea id="sp-answer" rows="3" maxlength="3500" aria-label="Câu trả lời tiếng Anh" placeholder="Hoặc gõ câu trả lời bằng tiếng Anh…"></textarea>
          <p class="sp-note">Bản thu chỉ ở trang này, mất khi đổi câu. Bấm gửi để Gemini nghe và góp ý phát âm. Nếu không ghi âm, chỉ văn bản được gửi. Không gửi thông tin riêng tư.</p>
          <div class="sp-row">${button("send","sparkles","Gửi Gemini")}${button("settings","settings-2","Cài đặt Gemini")}</div>
          <p id="sp-status" role="status"></p>
          <div id="sp-result" hidden>
            <h3>Gợi ý luyện lại</h3><p id="sp-feedback"></p>
            <strong id="sp-follow" lang="en"></strong>
            <div class="sp-row">${button("continue","messages-square","Trả lời câu hỏi tiếp")}${button("hear","volume-2","Nghe câu hỏi")}</div>
          </div>
        </section>
        <div class="sp-row sp-nav">${button("prev","arrow-left","Trước")}${button("done","check","Đã luyện")}${button("next","arrow-right","Tiếp")}</div>
      </div>
    </div>
    <p class="sp-note">Bộ đề dự đoán để luyện tập, không phải đề thi chính thức. Đánh dấu đã luyện được lưu trên thiết bị. Nhận xét AI chỉ để tham khảo.</p>`;

  const key = "ielts.speaking.2027.v2";
  let completed;
  try { completed = new Set(JSON.parse(localStorage.getItem(key) || "[]")); }
  catch { completed = new Set(); }
  let mode = "daily", topic = 0, index = 0, follow = "", history = [];
  let day, daily, request, timer, seconds, preparing, speaking, epoch = 0;
  let recording, clip, objectUrl, requestingMic = false;
  const pad = n => String(n).padStart(2, "0");
  const clock = n => pad(Math.floor(n / 60)) + ":" + pad(n % 60);
  const bank = () => mode === "1" ? data.topics : data.cards;
  function localDay() {
    const now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  }
  function dailySet() {
    day = localDay();
    const card = day % data.cards.length;
    daily = [[1, day % data.topics.length, Math.floor(day / data.topics.length) % 4],
      [2, card, 0], [3, card, Math.floor(day / data.cards.length) % 6]];
  }
  const current = () => mode === "daily" ? daily[index] : [+mode, topic, index];
  const count = () => mode === "daily" ? 3 : mode === "2" ? 1 : bank()[topic].questions.length;
  const id = row => row.join("-");
  const label = ([part, t, i]) => part === 1 ? data.topics[t].questions[i] :
    part === 2 ? data.cards[t].title : data.cards[t].questions[i];
  function library() {
    const today = mode === "daily";
    $("group").textContent = today ? "Ba lượt hôm nay" : bank().length + (mode === "1" ? " chủ đề" : " bộ đề");
    $("search").hidden = today;
    const query = $("search").value.trim().toLowerCase();
    const nodes = [];
    (today ? daily : bank()).forEach((row, n) => {
      if (!today && ![row.title, row.group, ...row.questions, ...(row.cues || [])].join(" ").toLowerCase().includes(query)) return;
      const item = document.createElement("button");
      item.type = "button";
      item.setAttribute("aria-current", String(n === (today ? index : topic)));
      const tag = document.createElement("small");
      const done = today ? completed.has(day + ":" + id(row)) : Array.from({length: mode === "2" ? 1 : row.questions.length},
        (_, i) => completed.has(id([+mode,n,i]))).every(Boolean);
      tag.textContent = (done ? "✓ " : "") + (today ? "PART " + row[0] : pad(n+1) + " · " + row.group);
      item.append(tag, today ? label(row) : row.title);
      item.onclick = () => {
        if (today) index = n;
        else {
          topic = n;
          index = mode === "2" || !query ? 0 : Math.max(0, row.questions.findIndex(q => q.toLowerCase().includes(query)));
        }
        render();
      };
      nodes.push(item);
    });
    $("list").replaceChildren(...nodes);
    if (!nodes.length) $("list").textContent = "Không tìm thấy chủ đề.";
  }

  function progress() {
    const n = daily.filter(row => completed.has(day + ":" + id(row))).length;
    $("count").textContent = n + "/3 lượt hôm nay";
    $("progress").value = n;
    const marked = completed.has(mode === "daily" ? day + ":" + id(current()) : id(current()));
    $("done").setAttribute("aria-pressed", String(marked));
    $("done").lastChild.textContent = marked ? "Đã luyện ✓" : "Đánh dấu đã luyện";
    $("done").title = marked ? "Bấm để bỏ đánh dấu" : "Đánh dấu đã luyện";
    library();
  }
  function mark(remove = false) {
    const k = id(current());
    if (remove) {
      completed.delete(k);
      completed.delete(day + ":" + k);
    } else {
      completed.add(k);
      if (daily.some(row => id(row) === k)) completed.add(day + ":" + k);
    }
    try { localStorage.setItem(key, JSON.stringify([...completed].filter(s => !s.includes(":") || s.startsWith(day + ":")))); } catch {}
    progress();
  }
  function resetTimer() {
    clearInterval(timer);
    timer = null;
    preparing = current()[0] === 2 && !follow;
    seconds = preparing || current()[0] === 3 ? 60 : 30;
    paintTimer();
  }
  function paintTimer() {
    $("clock").textContent = (preparing ? "Chuẩn bị " : "Nói ") + clock(seconds);
    $("timer").lastChild.textContent = timer ? "Tạm dừng" : "Bấm giờ";
  }
  $("timer").onclick = () => {
    if (timer) { clearInterval(timer); timer = null; paintTimer(); return; }
    if (!seconds) resetTimer();
    const until = Date.now() + seconds * 1000;
    timer = setInterval(() => {
      seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      if (!seconds) {
        clearInterval(timer);
        timer = null;
        if (preparing) {
          preparing = false; seconds = 120;
          $("timer").click();
        } else $("status").textContent = "Hết giờ luyện. Nếu đang ghi âm, hãy bấm Dừng thu.";
      }
      paintTimer();
    }, 250);
    paintTimer();
  };
  $("reset").onclick = resetTimer;

  function render(next = "") {
    clearAttempt();
    follow = next;
    if (!follow) history = [];
    const [part, t, q] = current();
    const card = part === 1 ? data.topics[t] : data.cards[t];
    $("part").textContent = "Part " + part + " · " + (follow ? "Hỏi tiếp" :
      part === 1 ? card.title + " · " + (q+1) + "/4" : card.group + " · Thẻ " + pad(t+1) + (part === 3 ? " · " + (q+1) + "/6" : ""));
    $("prompt").textContent = follow || label(current());
    $("guide").textContent = follow ? "Trả lời câu hỏi của Gemini bằng một ví dụ cụ thể." : [
      "", "Trả lời trực tiếp, giải thích ngắn rồi thêm một chi tiết cá nhân.",
      "Chuẩn bị 1 phút. Đồng hồ sẽ tự chuyển sang 2 phút nói.",
      "Nêu quan điểm, giải thích và đưa ví dụ. Thẻ liên quan: " + card.title,
    ][part];
    $("cues").replaceChildren(...(part === 2 && !follow ? card.cues : []).map(cue => {
      const li = document.createElement("li"); li.textContent = cue; return li;
    }));
    $("prev").disabled = !index && (mode === "daily" || !topic);
    $("next").lastChild.textContent = mode === "daily" && index === 2 ? "Về đầu" : mode === "2" ? "Thẻ tiếp" : "Câu tiếp";
    $("next").disabled = mode !== "daily" && index === count()-1 && topic === bank().length-1;
    for (const name of ["daily","1","2","3"]) $(name).setAttribute("aria-pressed", String(name === mode));
    resetTimer();
    progress();
  }
  function move(step) {
    const size = count();
    index += step;
    if (mode === "daily") index = (index+3)%3;
    else if (index >= size || index < 0) {
      topic += step;
      index = step === 1 ? 0 : count()-1;
      $("search").value = "";
    }
    render();
    $("list").querySelector('[aria-current="true"]')?.scrollIntoView({block:"nearest"});
    $("prompt").scrollIntoView({block:"center"});
  }
  function selectMode(name) {
    dailySet();
    const [, t] = current();
    topic = name !== "daily" && name !== "1" && current()[0] !== 1 ? t : 0;
    mode = name;
    index = 0;
    $("search").value = "";
    $("list").scrollTop = 0;
    render();
  }
  for (const name of ["daily","1","2","3"]) $(name).onclick = () => selectMode(name);
  document.querySelectorAll("[data-speak-start]").forEach(b => b.addEventListener("click", () => selectMode(b.dataset.speakStart)));
  $("search").oninput = library;
  $("next").onclick = () => move(1);
  $("prev").onclick = () => move(-1);
  $("done").onclick = () => mark($("done").getAttribute("aria-pressed") === "true");
  function listen(text) {
    if (!window.speechSynthesis) { $("status").textContent = "Trình duyệt chưa hỗ trợ đọc đề."; return; }
    if (recording || requestingMic) return;
    $("audio").pause();
    window.speechSynthesis.cancel();
    speaking = new SpeechSynthesisUtterance(text);
    speaking.lang = "en-GB";
    speaking.rate = 0.92;
    window.speechSynthesis.speak(speaking);
  }
  $("listen").onclick = () => listen([$("prompt").textContent,...Array.from($("cues").children,l=>l.textContent)].join(". "));
  $("hear").onclick = () => listen($("follow").textContent);
  $("settings").onclick = () => window.speakingCoach.settings();

  function discard() {
    $("audio").pause();
    $("audio").removeAttribute("src");
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    clip = objectUrl = null;
    $("playback").hidden = true;
    $("answer").hidden = false;
    $("send").lastChild.textContent = "Gửi Gemini";
  }
  function busy(value) {
    for (const id of ["record","send","answer","discard"]) $(id).disabled = value;
  }
  function clearAttempt() {
    epoch++;
    request?.abort();
    clearInterval(timer);
    timer = null;
    if (speaking) window.speechSynthesis?.cancel();
    if (recording) stop();
    requestingMic = false;
    busy(false);
    discard();
    $("answer").value = $("feedback").textContent = $("follow").textContent = $("status").textContent = "";
    $("result").hidden = true;
  }
  $("discard").onclick = () => { discard(); $("status").textContent = ""; };
  function stop() {
    const r = recording;
    if (!r) return;
    recording = null;
    clearInterval(r.interval);
    if (r.recorder.state !== "inactive") r.recorder.stop();
    r.stream.getTracks().forEach(track => track.stop());
    $("record").lastChild.textContent = "Ghi âm";
    $("elapsed").textContent = "";
    $("send").disabled = false;
  }
  $("record").onclick = async () => {
    if (recording) return stop();
    if (requestingMic) return;
    const version = epoch;
    let stream;
    try {
      if (speaking) window.speechSynthesis?.cancel();
      requestingMic = true;
      $("status").textContent = "Cho phép dùng micro để thu tối đa 2 phút.";
      $("send").disabled = true;
      stream = await navigator.mediaDevices.getUserMedia({audio:true});
      if (version !== epoch || document.hidden) {
        stream.getTracks().forEach(t=>t.stop());
        if (version === epoch) { $("send").disabled = false; $("status").textContent = ""; }
        return;
      }
      const recorder = new MediaRecorder(stream);
      const chunks = [];
      recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        if (version !== epoch) return;
        if (recording?.recorder === recorder) {
          clearInterval(recording.interval);
          recording = null;
          stream.getTracks().forEach(t=>t.stop());
          $("record").lastChild.textContent = "Ghi âm";
          $("elapsed").textContent = "";
          $("send").disabled = false;
        }
        if (!chunks.length) { $("status").textContent = "Chưa thu được âm thanh. Hãy thử lại."; return; }
        discard();
        clip = new Blob(chunks, {type:recorder.mimeType});
        objectUrl = URL.createObjectURL(clip);
        $("audio").src = objectUrl;
        $("playback").hidden = false;
        $("answer").hidden = true;
        $("status").textContent = "Nghe lại trước khi gửi. Bấm Ghi âm để thu lại.";
        $("send").lastChild.textContent = "Gửi bản thu cho Gemini";
      };
      $("audio").pause();
      recorder.start();
      discard();
      $("record").lastChild.textContent = "Dừng thu";
      $("status").textContent = "Đang ghi âm trên thiết bị…";
      $("elapsed").textContent = "00:00";
      const start = Date.now();
      recording = { recorder, stream, interval:setInterval(() => {
        const elapsed = Math.floor((Date.now()-start)/1000);
        $("elapsed").textContent = clock(elapsed);
        if (elapsed >= 120) stop();
      }, 250) };
    } catch {
      stream?.getTracks().forEach(t=>t.stop());
      if (version === epoch) {
        $("status").textContent = "Không thể dùng micro. Kiểm tra quyền ghi âm trong Chrome/Edge hoặc gõ câu trả lời.";
        $("send").disabled = false;
      }
    } finally { if (version === epoch) requestingMic = false; }
  };

  // Convert native WebM/MP4 to a compact, mono 16 kHz PCM WAV locally.
  async function wavBase64(blob) {
    const decoder = new OfflineAudioContext(1, 1, 16000);
    const sound = await decoder.decodeAudioData(await blob.arrayBuffer());
    const ctx = new OfflineAudioContext(1, Math.min(sound.length, 120*16000), 16000);
    const source = ctx.createBufferSource();
    source.buffer = sound;
    source.connect(ctx.destination);
    source.start();
    const samples = (await ctx.startRendering()).getChannelData(0);
    const bytes = new Uint8Array(44 + samples.length*2);
    const view = new DataView(bytes.buffer);
    const put = (i,s) => bytes.set(new TextEncoder().encode(s),i);
    put(0,"RIFF"); put(8,"WAVEfmt "); put(36,"data");
    for (const [i,n] of [[4,bytes.length-8],[16,16],[24,16000],[28,32000],[40,bytes.length-44]]) view.setUint32(i,n,true);
    for (const [i,n] of [[20,1],[22,1],[32,2],[34,16]]) view.setUint16(i,n,true);
    samples.forEach((x,i) => view.setInt16(44+i*2,Math.max(-1,Math.min(1,x))*32767,true));
    let raw = "";
    for (let i=0;i<bytes.length;i+=8192) raw += String.fromCharCode(...bytes.subarray(i,i+8192));
    return btoa(raw);
  }

  $("send").onclick = async () => {
    const answer = clip ? "" : $("answer").value.trim();
    if (!answer && !clip) { $("status").textContent = "Hãy thu âm hoặc nhập câu trả lời trước."; return; }
    const version = epoch;
    const controller = new AbortController();
    request = controller;
    const timeout = setTimeout(()=>controller.abort(),60000);
    busy(true);
    $("result").hidden = true;
    $("status").textContent = "Đang chuẩn bị câu trả lời…";
    try {
      const audio = clip ? await wavBase64(clip).catch(() => { throw new Error("Không đọc được bản thu. Hãy thu lại hoặc dùng văn bản."); }) : null;
      if (version !== epoch) return;
      $("status").textContent = "Gemini đang nhận xét…";
      const text = await window.speakingCoach.review({
        prompt: {part:current()[0], question:$("prompt").textContent, previous:history.slice(-2)},
        answer, audio, signal:controller.signal,
      });
      if (version !== epoch) return;
      const [review, next] = text.split(/\s*\**NEXT:\**\s*/i);
      $("feedback").textContent = review.trim();
      $("follow").textContent = next?.trim() || "";
      $("continue").hidden = $("hear").hidden = !next;
      $("result").hidden = false;
      $("status").textContent = "";
      mark();
    } catch (error) {
      if (version === epoch) $("status").textContent = controller.signal.aborted ? "Đã hết thời gian chờ. Bạn có thể gửi lại." : error.message;
    } finally {
      clearTimeout(timeout);
      if (version === epoch) { busy(false); request = null; }
    }
  };
  $("continue").onclick = () => {
    history = [...history.slice(-1), { question:$("prompt").textContent, response:clip ? $("feedback").textContent.slice(0,900) : $("answer").value }];
    render($("follow").textContent);
    $("prompt").scrollIntoView({block:"center"});
  };
  const app = document.querySelector("#englishApp");
  function leave() {
    if (follow) render();
    else { clearAttempt(); resetTimer(); }
  }
  new MutationObserver(() => {
    if (app.hidden || !root.classList.contains("active")) leave();
    else if (day !== localDay()) selectMode("daily");
  }).observe(app, {attributes:true,attributeFilter:["hidden"]});
  new MutationObserver(() => { if (!root.classList.contains("active")) leave(); }).observe(root,{attributes:true,attributeFilter:["class"]});
  window.addEventListener("study-profile-change", () => selectMode("daily"));
  window.addEventListener("pagehide",leave);
  document.addEventListener("visibilitychange", () => { if (document.hidden && recording) stop(); });
  dailySet();
  render();
  window.lucide?.createIcons();
})();
