(() => {
  "use strict";
  const app = document.querySelector("#koreanApp");
  const lessons = window.KOREAN_SPEAKING;
  if (!app || !lessons?.length || !app.querySelector(".ko-course-picker")) return;
  app.querySelector(".ko-course-picker").insertAdjacentHTML("beforeend",
    '<button type="button" data-ko-course="speaking" aria-pressed="false"><b>AI Speaking</b><span>Hội thoại · Đọc nhại</span></button>');
  const root = document.createElement("main");
  root.id = "ko-speaking";
  root.className = "app-shell";
  root.hidden = true;
  app.appendChild(root);
  const $ = id => root.querySelector("#ks-" + id);
  const btn = (id, icon, label) => `<button id="ks-${id}" type="button"><i data-lucide="${icon}"></i>${label}</button>`;
  root.innerHTML = `
    <header class="ks-top">
      <div><p class="eyebrow">말하기 · Malhagi · Luyện nói</p><h2>Hội thoại tiếng Hàn</h2></div>
      <div class="ks-progress"><strong id="ks-count"></strong><progress id="ks-progress" max="32" aria-label="Tiến độ luyện nói"></progress></div>
    </header>
    <div class="ks-layout">
      <aside>
        <div class="ks-row">${btn("sc1","sprout","SC1")}${btn("sc2","book-open","SC2")}</div>
        <label for="ks-lesson">Chọn bài luyện</label><select id="ks-lesson"></select>
        <div class="ks-row">${btn("prev","arrow-left","Trước")}${btn("next","arrow-right","Tiếp")}</div>
        <details class="ks-words"><summary>Từ gợi ý trong bài</summary><div id="ks-words"></div></details>
        <p>Chọn một từ để nghe. Luyện ba lượt: nghe câu, tự trả lời rồi thử nói lại sau khi được sửa.</p>
      </aside>
      <section class="ks-work">
        <div class="ks-row ks-modes">${btn("dialogue","messages-square","Hội thoại")}${btn("shadow","audio-lines","Đọc nhại")}</div>
        <article class="ks-card">
          <div class="ks-row"><strong id="ks-topic"></strong><span id="ks-turn"></span></div>
          <h3 lang="ko" id="ks-prompt" aria-live="polite"></h3>
          <div id="ks-help"><p id="ks-roman"></p><strong id="ks-vi"></strong></div>
          <div class="ks-row">${btn("listen","volume-2","Nghe")}${btn("slow","turtle","Nghe chậm")}${btn("toggle","languages","Ẩn phiên âm và nghĩa")}</div>
          <details id="ks-example"><summary>Xem câu trả lời mẫu</summary>
            <strong id="ks-sample" lang="ko"></strong><p id="ks-reading"></p><p id="ks-meaning"></p>
            ${btn("model","headphones","Nghe mẫu")}
          </details>
        </article>
        <section class="ks-reply">
          <div class="ks-row"><strong id="ks-task"></strong><span id="ks-elapsed"></span>${btn("record","mic","Ghi âm")}</div>
          <div id="ks-playback" hidden><audio id="ks-audio" controls></audio>${btn("discard","trash-2","Xóa bản thu")}</div>
          <textarea rows="2" id="ks-answer" aria-label="Câu trả lời tiếng Hàn" lang="ko" maxlength="1800" placeholder="Gõ tiếng Hàn hoặc ghi âm tối đa 2 phút…"></textarea>
          <div class="ks-row">${btn("send","sparkles","Gửi Gemini")}${btn("settings","settings-2","Cài đặt Gemini")}</div>
          <p class="ks-note">Chỉ gửi bản thu hoặc câu đã gõ khi bạn bấm gửi. Đổi bài sẽ xóa bản thu trên trang. AI chỉ nhận xét phát âm khi có âm thanh.</p>
          <p id="ks-status" role="status"></p>
          <div id="ks-result" hidden>
            <strong>Gợi ý luyện lại</strong><p id="ks-feedback"></p>
            <div id="ks-follow"><strong id="ks-follow-text" lang="ko"></strong><p id="ks-follow-help"></p>
              <div class="ks-row">${btn("continue","messages-square","Trả lời tiếp")}${btn("hear","volume-2","Nghe câu hỏi")}</div>
            </div>
          </div>
        </section>
        <div class="ks-row">${btn("reset","rotate-ccw","Làm lại")}${btn("done","check","Đánh dấu đã luyện")}</div>
      </section>
    </div>`;
  const storage = "foreign.ko.speaking.v1";
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storage)); } catch {}
  const done = new Set(Array.isArray(saved?.done) ? saved.done.filter(id => lessons.some(l=>l.id===id)) : []);
  let lesson = lessons.find(l => l.id === saved?.lesson) || lessons[0];
  let mode = "dialogue", history = [], prompt, follow, activeRequest;
  const recorder = window.createStudyRecorder($, "ko-KR", () => { $("result").hidden = true; });
  const shadow = () => mode === "shadow";
  const pad = n => String(n).padStart(2,"0");
  function progress() {
    $("count").textContent = done.size + "/32 bài đã luyện";
    $("progress").value = done.size;
    $("done").setAttribute("aria-pressed", String(done.has(lesson.id)));
    $("done").lastChild.textContent = done.has(lesson.id) ? "Đã luyện ✓" : "Đánh dấu đã luyện";
    $("lesson").replaceChildren(...lessons.filter(l => l.level === lesson.level).map(l =>
      new Option((done.has(l.id) ? "✓ " : "") + pad(l.number) + " · " + l.topic, l.id)));
    $("lesson").value = lesson.id;
  }
  function save() {
    try { localStorage.setItem(storage, JSON.stringify({done:[...done],lesson:lesson.id})); } catch {}
    progress();
  }
  function clearAttempt() {
    activeRequest?.abort();
    activeRequest = null;
    recorder.reset();
    $("result").hidden = true;
    $("feedback").textContent = "";
    follow = null;
  }
  function render(next) {
    clearAttempt();
    if (!next) history = [];
    prompt = next || (shadow() ? lesson.sample : lesson.question);
    $("topic").textContent = lesson.level + " · " + pad(lesson.number) + " · " + lesson.topic;
    $("turn").textContent = shadow() ? "Câu mẫu" : "Lượt " + (history.length + 1);
    $("prompt").textContent = prompt.text;
    $("roman").textContent = prompt.romanization;
    $("vi").textContent = prompt.meaning;
    $("example").open = false;
    $("example").hidden = shadow() || !!next;
    $("sample").textContent = lesson.sample.text;
    $("reading").textContent = lesson.sample.romanization;
    $("meaning").textContent = lesson.sample.meaning;
    $("task").textContent = shadow() ? "Đọc lại câu trên" : "Câu trả lời của bạn";
    for (const id of ["sc1","sc2","dialogue","shadow"]) {
      $(id).setAttribute("aria-pressed", String(id === lesson.level.toLowerCase() || mode === id));
    }
    $("prev").disabled = lesson.number === 1;
    $("next").disabled = lesson.number === 16;
    $("words").replaceChildren(...lesson.words.slice(0,8).map(word => {
      const button = document.createElement("button");
      button.type = "button";
      const title = document.createElement("b");
      title.lang = "ko";
      title.textContent = word.text;
      button.append(title, [word.romanization,word.meaning].filter(Boolean).join(" · "));
      button.onclick = () => recorder.listen(word.text);
      return button;
    }));
    progress();
  }
  function select(id) {
    const target = lessons.find(l=>l.id === id);
    if (!target || target === lesson) return;
    lesson = target;
    save();
    render();
  }
  for (const level of ["SC1","SC2"]) $(level.toLowerCase()).onclick = () => {
    if (lesson.level !== level) select(level + "-1");
  };
  $("lesson").onchange = e => select(e.target.value);
  $("prev").onclick = () => select(lesson.level + "-" + (lesson.number - 1));
  $("next").onclick = () => select(lesson.level + "-" + (lesson.number + 1));
  for (const type of ["dialogue","shadow"]) $(type).onclick = () => {
    if (mode !== type) { mode = type; render(); }
  };
  $("listen").onclick = () => recorder.listen(prompt.text);
  $("slow").onclick = () => recorder.listen(prompt.text,0.68);
  $("model").onclick = () => recorder.listen(lesson.sample.text);
  $("toggle").onclick = () => {
    $("help").hidden = !$("help").hidden;
    $("toggle").lastChild.textContent = ($("help").hidden ? "Hiện" : "Ẩn") + " phiên âm và nghĩa";
  };
  $("settings").onclick = () => window.speakingCoach.settings();
  $("done").onclick = () => {
    if (done.has(lesson.id)) done.delete(lesson.id);
    else done.add(lesson.id);
    save();
  };
  $("reset").onclick = () => render();
  $("hear").onclick = () => { if (follow) recorder.listen(follow.text); };
  $("continue").onclick = () => {
    if (!follow) return;
    history.push({question:prompt.text, answer:$("answer").hidden ? "(audio)" : $("answer").value.trim()});
    mode = "dialogue";
    render(follow);
    $("prompt").scrollIntoView({block:"center"});
  };
  $("send").onclick = async () => {
    const answer = recorder.hasClip ? "" : $("answer").value.trim();
    if (!answer && !recorder.hasClip) {
      $("status").textContent = "Ghi âm hoặc nhập câu trả lời trước khi gửi.";
      return;
    }
    const controller = new AbortController();
    activeRequest = controller;
    const timeout = setTimeout(() => controller.abort(), 60000);
    recorder.busy(true);
    $("status").textContent = "Gemini đang xem câu trả lời…";
    $("result").hidden = true;
    try {
      const audio = await recorder.audio();
      if (controller !== activeRequest) return;
      const response = await window.speakingCoach.review({
        language:"ko", answer, audio, signal:controller.signal,
        prompt:{
          task:shadow() ? "shadow" : "dialogue", level:lesson.id, topic:lesson.topic,
          question:prompt.text, previous:history.slice(-2), goal:lesson.goal,
          vocabulary:lesson.words.slice(0,30).map(w=>w.text), grammar:lesson.grammar.slice(0,5),
        },
      });
      if (controller !== activeRequest) return;
      const [feedback, question] = response.split(/\s*\**NEXT:\**\s*/i);
      const [text,romanization,meaning] = (question || "").split("|").map(s=>s.trim());
      follow = /[가-힣]/.test(text) && romanization && meaning ? {text,romanization,meaning} : null;
      $("feedback").textContent = follow ? feedback.trim() : response.trim();
      $("follow").hidden = !follow;
      if (follow) {
        $("follow-text").textContent = text;
        $("follow-help").textContent = romanization + " · " + meaning;
      }
      $("status").textContent = "";
      $("result").hidden = false;
    } catch (error) {
      if (controller === activeRequest) $("status").textContent = controller.signal.aborted ?
        "Gemini phản hồi chậm. Câu trả lời vẫn còn, bạn có thể gửi lại." : error.message;
    } finally {
      clearTimeout(timeout);
      if (controller === activeRequest) { recorder.busy(false); activeRequest = null; }
    }
  };
  app.addEventListener("korean:course-change", e => {
    if (e.detail.course !== "speaking") render();
  });
  new MutationObserver(() => { if (app.hidden && !root.hidden) render(); })
    .observe(app,{attributes:true,attributeFilter:["hidden"]});
  window.addEventListener("study-profile-change", () => render());
  window.addEventListener("pagehide", clearAttempt);
  render();
  window.lucide?.createIcons();
  try {
    if (localStorage.getItem("hanReview.korean.course") === "speaking") window.KoreanCourseNavigation?.show("speaking", false);
  } catch {}
})();
