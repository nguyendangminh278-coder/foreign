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
      ${button("exam","clipboard-check","Thi thử hằng ngày")}
    </div>
    <section id="sp-exam-panel" hidden aria-label="Thi thử Speaking"></section>
    <div id="sp-practice">
    <div id="sp-tabs" aria-label="Phần luyện nói">
      ${button("daily","sun","Hôm nay")}${button("1","messages-square","Part 1")}${button("2","notebook-pen","Part 2")}${button("3","message-circle","Part 3")}
    </div>
    <div class="sp-columns">
      <aside class="sp-library">
        <h3 id="sp-group" aria-live="polite"></h3>
        <input type="search" id="sp-search" aria-label="Tìm chủ đề hoặc câu hỏi" placeholder="Tìm chủ đề, câu hỏi…" />
        <div id="sp-list" role="group" aria-labelledby="sp-group"></div>
      </aside>
      <div class="sp-workspace">
        <article class="sp-question">
          <div class="sp-row"><strong id="sp-part"></strong><span id="sp-clock"></span></div>
          <h3 id="sp-prompt" lang="en" aria-live="polite"></h3>
          <ul id="sp-cues" lang="en"></ul>
          <p id="sp-guide"></p>
          <div id="sp-words"></div>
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
    <p class="sp-note">Bộ đề dự đoán để luyện tập, không phải đề thi chính thức. Đánh dấu đã luyện được lưu trên thiết bị. Nhận xét AI chỉ để tham khảo.</p></div>`;

  const key = "ielts.speaking.2027.v2";
  let completed;
  try { completed = new Set(JSON.parse(localStorage.getItem(key) || "[]")); }
  catch { completed = new Set(); }
  let mode = "daily", topic = 0, index = 0, follow = "", history = [];
  let day, daily, request, timer, seconds, preparing, epoch = 0;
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
    $("search").hidden = today;
    const query = $("search").value.trim().toLowerCase();
    const nodes = [];
    let group, matches = 0;
    (today ? daily : bank()).forEach((row, n) => {
      if (!today && ![row.title, row.group, ...row.questions, ...(row.cues || [])].join(" ").toLowerCase().includes(query)) return;
      if (!today && row.group !== group) {
        group = row.group;
        const heading = document.createElement("h4");
        heading.textContent = group;
        nodes.push(heading);
      }
      matches++;
      const item = document.createElement("button");
      item.type = "button";
      item.setAttribute("aria-current", String(n === (today ? index : topic)));
      const tag = document.createElement("small");
      const done = today ? completed.has(day + ":" + id(row)) : Array.from({length: mode === "2" ? 1 : row.questions.length},
        (_, i) => completed.has(id([+mode,n,i]))).every(Boolean);
      tag.textContent = today ? "Part " + row[0] : pad(n+1);
      const title = document.createElement("span");
      title.lang = "en";
      title.textContent = today ? label(row) : row.title;
      item.append(tag, title);
      if (done) {
        const check = document.createElement("span");
        check.className = "sp-check";
        check.textContent = "✓";
        check.setAttribute("aria-label","Đã luyện");
        item.append(check);
      }
      item.onclick = () => {
        if (today) index = n;
        else {
          topic = n;
          index = mode === "2" || !query ? 0 : Math.max(0, row.questions.findIndex(q => q.toLowerCase().includes(query)));
        }
        render();
        $("list").querySelector('[aria-current="true"]')?.focus({preventScroll:true});
      };
      nodes.push(item);
    });
    $("group").textContent = today ? "Ba lượt hôm nay" :
      (query ? matches + "/" : "") + bank().length + (mode === "1" ? " chủ đề" : " bộ đề");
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
    window.ieltsWords?.speaking(part, t);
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
    // Keep the chosen row in view without moving the whole lesson.
    const list = $("list");
    const active = list.querySelector('[aria-current="true"]');
    if (active) {
      const top = active.offsetTop;
      const bottom = top + active.offsetHeight;
      if (top < list.scrollTop) list.scrollTop = top;
      else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    }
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
    $("prompt").scrollIntoView({block:"center"});
  }
  function selectMode(name, selected) {
    dailySet();
    const [, t] = current();
    topic = name !== "daily" && name !== "1" && current()[0] !== 1 ? t : 0;
    mode = name;
    if (selected != null && mode !== "daily" && bank()[selected]) topic = Number(selected);
    index = 0;
    $("search").value = "";
    $("list").scrollTop = 0;
    render();
  }
  for (const name of ["daily","1","2","3"]) $(name).onclick = () => selectMode(name);
  document.addEventListener("click", event => {
    const b = event.target.closest("[data-speak-start]");
    if (!b) return;
    const examMode = b.dataset.speakStart === "exam";
    if (!switchExam(examMode)) return;
    if (!examMode) selectMode(b.dataset.speakStart, b.dataset.speakTopic);
  });
  $("search").oninput = () => {
    library();
    $("list").scrollTop = 0;
  };
  $("next").onclick = () => move(1);
  $("prev").onclick = () => move(-1);
  $("done").onclick = () => mark($("done").getAttribute("aria-pressed") === "true");
  const recorder = window.createStudyRecorder($, "en-GB");
  const { listen, busy } = recorder;
  $("listen").onclick = () => listen([$("prompt").textContent,...Array.from($("cues").children,l=>l.textContent)].join(". "));
  $("hear").onclick = () => listen($("follow").textContent);
  $("settings").onclick = () => window.speakingCoach.settings();

  function clearAttempt() {
    epoch++;
    request?.abort();
    clearInterval(timer);
    timer = null;
    recorder.reset();
    $("feedback").textContent = $("follow").textContent = "";
    $("result").hidden = true;
  }

  $("send").onclick = async () => {
    const answer = recorder.hasClip ? "" : $("answer").value.trim();
    if (!answer && !recorder.hasClip) { $("status").textContent = "Hãy thu âm hoặc nhập câu trả lời trước."; return; }
    const version = epoch;
    const controller = new AbortController();
    request = controller;
    const timeout = setTimeout(()=>controller.abort(),60000);
    busy(true);
    $("result").hidden = true;
    $("status").textContent = "Đang chuẩn bị câu trả lời…";
    try {
      const audio = await recorder.audio();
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
    history = [...history.slice(-1), { question:$("prompt").textContent, response:recorder.hasClip ? $("feedback").textContent.slice(0,900) : $("answer").value }];
    render($("follow").textContent);
    $("prompt").scrollIntoView({block:"center"});
  };
  const app = document.querySelector("#englishApp");
  const exam = window.createIeltsExam($("exam-panel"));
  function switchExam(show) {
    if (show === $("practice").hidden) return true;
    if (show) {
      if (recorder.hasClip && !confirm("Chuyển sang thi thử sẽ bỏ bản thu đang luyện. Tiếp tục?")) return false;
      leave();
    } else if (!exam.close()) return false;
    $("practice").hidden = show;
    $("exam-panel").hidden = !show;
    root.querySelector(".sp-goal").hidden = show;
    root.querySelector(".sp-heading h2").textContent = show ? "Thi thử Speaking" : "Luyện nói mỗi ngày";
    $("exam").lastChild.textContent = show ? "Về luyện từng câu" : "Thi thử hằng ngày";
    if (show) exam.open();
    return true;
  }
  $("exam").onclick = () => switchExam(!$("practice").hidden);
  function leave() {
    exam.suspend();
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
  dailySet();
  render();
  window.lucide?.createIcons();
})();
