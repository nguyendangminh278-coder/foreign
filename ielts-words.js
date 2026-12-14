(() => {
  "use strict";
  const app = document.querySelector("#englishApp");
  const lex = window.IeltsLexicon;
  const ai = window.englishDictionary;
  const book = app.querySelector("#en-words"), flash = app.querySelector("#en-flash");
  if (!book || !flash || !lex || !ai) return;
  const $ = id => app.querySelector("#ew-" + id);
  const esc = s => String(s ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const btn = (id,label,icon,cls="") => `<button type="button" class="${cls}" id="ew-${id}"><i data-lucide="${icon}"></i>${label}</button>`;
  const options = items => items.map(s=>`<option>${esc(s)}</option>`).join("");
  const levelFilter = '<option value="">Mọi trình độ</option><option value="+">Nâng cao · B2–C2</option>' + options(lex.levels);
  const filters = prefix => `
    <select id="ew-${prefix}topic" aria-label="Chủ đề Speaking"></select>
    <select id="ew-${prefix}level" aria-label="Trình độ CEFR">${levelFilter}</select>
    <select id="ew-${prefix}part" aria-label="Lọc theo từ loại"></select>`;
  book.innerHTML = `
    <div class="ew-head"><div><p class="eyebrow">IELTS Speaking · Vocabulary</p><h2>Sổ từ của tôi</h2></div>
      <div id="ew-stats"></div></div>
    <div class="ew-layout">
      <section class="ew-panel ew-lookup">
        <div class="ew-row"><h3>Thêm từ mới</h3>${btn("settings","Gemini","sparkles","ew-mini")}</div>
        <button id="ew-pinned" hidden></button>
        <form id="ew-lookup">
          <label for="ew-term">Từ hoặc cụm từ tiếng Anh</label>
          <div class="ew-line"><input id="ew-term" maxlength="90" placeholder="Ví dụ: take for granted" autocomplete="off" required>
          <button class="ew-primary" id="ew-find"><i data-lucide="search"></i>Tra từ</button></div>
        </form>
        <div class="ew-row ew-samples">Thử nhanh <button data-sample="beautiful">beautiful</button><button data-sample="busy">busy</button>
          <button id="ew-manual">Nhập tay</button></div>
        <p class="ew-hint">Gemini dịch nghĩa, ước tính CEFR và gợi ý chủ đề. Chỉ lưu khi bạn xác nhận.</p>
        <p id="ew-status" role="status"></p>
        <div id="ew-preview" hidden>
          <div id="ew-choices"></div>
          <form id="ew-edit">
            <div class="ew-line"><label>Từ tiếng Anh<input id="ew-word" maxlength="90" required></label>
            <label>CEFR<select id="ew-rating"><option value="">Chưa rõ</option>${options(lex.levels)}</select></label></div>
            <label>Từ loại<input id="ew-pos" maxlength="70" list="ew-parts" placeholder="Chọn hoặc nhập từ loại"></label>
            <datalist id="ew-parts">${options([...lex.parts.values()])}</datalist>
            <label>Nghĩa tiếng Việt<input id="ew-meaning" maxlength="260" required></label>
            <details id="ew-more"><summary>Phiên âm, ví dụ và cách dùng</summary>
              <label>IPA<input id="ew-ipa" maxlength="120"></label>
              <label>Ví dụ tiếng Anh<textarea rows="2" id="ew-example" maxlength="400"></textarea></label>
              <label>Dịch ví dụ<textarea rows="2" id="ew-translation" maxlength="400"></textarea></label>
              <label>Lưu ý<textarea rows="2" id="ew-note" maxlength="260"></textarea></label>
            </details>
            <div class="ew-label">Chủ đề Speaking</div><div class="ew-tags" id="ew-tags"></div>
            <select id="ew-tag" aria-label="Thêm chủ đề Speaking"></select>
            <p id="ew-error" role="alert"></p>
            <div class="ew-row"><button class="ew-primary" id="ew-save">OK · Thêm vào sổ</button>${btn("cancel","Hủy","x")}</div>
          </form>
        </div>
      </section>
      <section class="ew-panel ew-bank">
        <div class="ew-row"><h3>Danh sách từ <span id="ew-total"></span></h3>${btn("study","Ôn bằng Flashcard","layers","ew-mint")}</div>
        <div class="ew-filter">
          <input type="search" id="ew-search" placeholder="Tìm theo từ hoặc nghĩa…" aria-label="Tìm trong sổ từ">
          ${filters("")}
        </div>
        <div class="ew-tags" id="ew-browse"></div>
        <div id="ew-list"></div>
      </section>
    </div>
    <p class="ew-hint" id="ew-storage"></p>`;
  flash.innerHTML = `
    <div class="ew-head"><div><p class="eyebrow">Active recall · IELTS Speaking</p><h2>Flashcard</h2></div>
      <button data-open-english-tab="en-words"><i data-lucide="book-marked"></i>Mở sổ từ</button></div>
    <section class="ew-panel ew-deck">
      <div class="ew-filter">${filters("f")}
        <select id="ew-due" aria-label="Phạm vi ôn"><option value="">Tất cả thẻ</option><option value="due">Mới & đến hạn</option></select>
        <select id="ew-side" aria-label="Chiều ôn"><option value="">Anh → Việt</option><option value="vi">Việt → Anh</option></select>
      </div>
      <div class="ew-row"><strong id="ew-step"></strong>${btn("shuffle","Trộn thẻ","shuffle","ew-mini")}</div>
      <progress id="ew-progress" aria-label="Tiến độ phiên ôn"></progress>
      <div id="ew-session" aria-live="polite"></div>
      <div class="ew-row ew-controls" id="ew-controls">
        ${btn("sound","Nghe từ","volume-2")}${btn("flip","Lật thẻ","rotate-ccw","ew-primary")}
      </div>
      <div class="ew-row ew-grades" id="ew-grades">
        <button data-grade="again">Chưa nhớ<small>Ôn lại trong lượt</small></button>
        <button data-grade="good">Đã nhớ<small></small></button>
        <button data-grade="easy">Dễ<small></small></button>
      </div>
      <p id="ew-fstatus" role="status"></p>
    </section>`;
  let storage, words, editing, selected, choices, pending, speakingTopic;
  let queue = [], size = 0, reverse = false;
  const fields = ["word","level","meaning","ipa","pos","example","translation","note"];
  const field = f => $(f === "level" ? "rating" : f);
  const icons = () => window.lucide?.createIcons();
  const topicCatalog = lex.topics.map(t=>t.part + " · " + t.name);
  const active = (w, prefix) => lex.matches(w,$(prefix+"topic").value,$(prefix+"level").value,$(prefix+"part").value);
  const topicsFor = w => w.topics.length ? w.topics : ["Chưa phân loại"];
  function topicOptions(all, omitted=[]) {
    const available = new Set(words.flatMap(w=>w.topics));
    const groups = new Map();
    for (const t of lex.topics) {
      if (omitted.includes(t.name) || (!all && !available.has(t.name))) continue;
      const group = t.group === "Part 1" ? t.group : "Part 2–3 · " + t.group;
      if (!groups.has(group)) groups.set(group,[]);
      groups.get(group).push(t.name);
    }
    return [...groups].map(([g,names])=>`<optgroup label="${esc(g)}">${options(names)}</optgroup>`).join("");
  }
  function updateTopics() {
    const html = '<option value="">Tất cả chủ đề</option>' +
      (words.some(w=>!w.topics.length) ? '<option value="*">Chưa phân loại</option>' : "") + topicOptions(false);
    const parts = [...new Set(words.map(w=>w.pos).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"vi"));
    for (const id of ["topic","ftopic","part","fpart"]) {
      const value = $(id).value;
      $(id).innerHTML = id.endsWith("part") ? '<option value="">Mọi từ loại</option>' + options(parts) : html;
      $(id).value = value;
      if ($(id).selectedIndex < 0) $(id).value = "";
    }
  }
  function load() {
    storage = "foreign.ielts.words.v1." + ai.owner;
    try { words = lex.restore(localStorage.getItem(storage)); }
    catch { words = []; $("status").textContent = "Không thể đọc sổ từ. Hãy kiểm tra bộ nhớ trình duyệt."; }
    $("storage").textContent = "Lưu trên trình duyệt này · " + (ai.owner === "guest" ? "Sổ khách" : "Sổ riêng của tài khoản Google");
    updateTopics();
    renderList();
    start();
    showSpeaking();
  }
  function persist(next) {
    try {
      const current = lex.restore(localStorage.getItem(storage));
      if (JSON.stringify(current) !== JSON.stringify(words)) {
        load();
        return "Sổ đã thay đổi ở tab khác. Kiểm tra lại trước khi lưu.";
      }
      localStorage.setItem(storage,JSON.stringify(next));
    } catch { return "Chưa lưu được. Hãy kiểm tra quyền và dung lượng bộ nhớ trình duyệt."; }
    words = next;
    return "";
  }
  function pronounce(word) {
    if (!window.speechSynthesis) {
      const target = flash.classList.contains("active") ? "fstatus" : "status";
      $(target).textContent = "Thiết bị chưa hỗ trợ đọc từ.";
      return;
    }
    speechSynthesis.cancel();
    const speech = new SpeechSynthesisUtterance(word);
    speech.lang = "en-GB";
    speech.rate = 0.86;
    speechSynthesis.speak(speech);
  }
  const tagButton = name => `<button data-topic-name="${esc(name)}">${esc(name)}</button>`;
  const badge = w => `<span class="ew-level">${esc(w.level || "—")}</span>`;
  const posBadge = w => w.pos ? `<span class="ew-pos">${esc(w.pos)}</span>` : "";
  const usage = w => `
    ${w.example ? `<p lang="en" class="ew-example">${esc(w.example)}</p>` : ""}
    <p>${esc(w.translation)}</p><p class="ew-note">${esc(w.note)}</p>`;
  function renderList() {
    const query = lex.key($("search").value);
    const visible = words.filter(w=>active(w,"") && lex.key(w.word+" "+w.meaning).includes(query));
    const tags = [...new Set(words.flatMap(w=>w.topics))];
    $("stats").textContent = words.length+" từ · "+tags.length+" chủ đề · "+words.filter(w=>w.due<=Date.now()).length+" thẻ cần ôn";
    $("total").textContent = "("+visible.length+")";
    $("study").disabled = !visible.length;
    $("browse").innerHTML = ($("topic").value || $("level").value || $("part").value || query ? '<button data-reset>Bỏ bộ lọc ×</button>' : "") +
      ($("topic").value ? "" : tags.filter(t=>t.length<32).slice(0,5).map(tagButton).join(""));
    $("list").innerHTML = visible.map(w=>`
      <article class="ew-item" data-key="${esc(lex.key(w.word))}">
        <div class="ew-row">
          <div class="ew-title">${badge(w)}<h4 lang="en">${esc(w.word)}</h4>
            <button class="ew-icon" data-say aria-label="Nghe ${esc(w.word)}"><i data-lucide="volume-2"></i></button></div>
          <div class="ew-row"><button class="ew-mini" data-edit>Sửa</button><button class="ew-mini" data-delete>Xóa</button></div>
        </div>
        <p class="ew-meta">${posBadge(w)} ${esc(w.ipa)}</p>
        <strong>${esc(w.meaning)}</strong>${usage(w)}
        <div class="ew-tags">${topicsFor(w).map(t=>w.topics.length?tagButton(t):'<small>Chưa phân loại</small>').join("")}</div>
      </article>`).join("") || (words.length ?
      '<div class="ew-empty">Không có từ phù hợp. Thử bỏ bộ lọc nhé.</div>' :
      '<div class="ew-empty"><i data-lucide="notebook-pen"></i><h3>Sổ từ đang trống</h3><p>Thử tra <b>beautiful</b>, chọn <b>picturesque</b> rồi lưu. Bạn sẽ tìm lại từ này trong Hometown và Travelling.</p><button data-sample="beautiful">Thử với beautiful →</button></div>');
    icons();
    return visible;
  }
  function tags() {
    $("tags").innerHTML = [...selected].map(t=>`<button type="button" data-remove="${esc(t)}">${esc(t)} ×</button>`).join("") || "<small>Chưa phân loại</small>";
    $("tag").innerHTML = '<option value="">+ Thêm chủ đề…</option>'+topicOptions(true,[...selected]);
  }
  function edit(item, original="") {
    editing = original;
    selected = new Set(item.topics || []);
    if (pinned && !original) selected.add(pinned);
    tags();
    $("error").textContent = "";
    $("preview").hidden = false;
    $("more").open = !!original;
    $("choices").innerHTML = choices.map((w,i)=>`
      <button type="button" data-choice="${i}" aria-pressed="${w===item}">
        <small>${i ? "Gợi ý nâng cao" : "Từ gốc"} · ${esc(w.level)}</small>
        <strong>${esc(w.word)} · ${esc(w.meaning)}</strong>
        <span>${posBadge(w)} ${esc(w.ipa)}</span>${usage(w)}
      </button>`).join("");
    for (const f of fields) field(f).value = item[f] || "";
    $("save").textContent = original ? "Lưu thay đổi" : "OK · Thêm vào sổ";
  }
  function close() {
    pending?.abort();
    pending = null;
    $("find").disabled = false;
    $("preview").hidden = true;
    $("choices").replaceChildren();
    $("status").textContent = "";
    choices = [];
    editing = "";
    $("edit").reset();
  }
  async function lookup() {
    const term = $("term").value.trim();
    close();
    if (!term) return $("term").focus();
    const request = pending = new AbortController();
    const timer = setTimeout(()=>request.abort(),65000);
    $("find").disabled = true;
    $("status").textContent = "Đang dịch và ghép chủ đề Speaking…";
    try {
      const local = lex.sample(term);
      const results = local || lex.parse(await ai.lookup(term,topicCatalog,request.signal),term);
      if (pending !== request) return;
      choices = results;
      $("status").textContent = (local ? "Ví dụ có sẵn" : "Gemini") + " · Chọn một cách diễn đạt để lưu.";
      edit(choices[0]);
    } catch (error) {
      if (pending === request) $("status").textContent = request.signal.aborted ? "Tra từ quá lâu. Hãy thử lại." : error.message;
    } finally {
      clearTimeout(timer);
      if (pending === request) { pending = null; $("find").disabled = false; }
    }
  }
  $("lookup").onsubmit = e=>{e.preventDefault(); lookup();};
  $("term").oninput = close;
  $("cancel").onclick = close;
  $("settings").onclick = ()=> window.speakingCoach.settings();
  $("manual").onclick = ()=>{close();edit({word:$("term").value.trim()});};
  $("tag").onchange = ()=>{if ($("tag").value) selected.add($("tag").value);tags();};
  $("tags").onclick = e=>{if(e.target.dataset.remove){selected.delete(e.target.dataset.remove);tags();}};
  $("edit").onsubmit = e=>{
    e.preventDefault();
    const item = lex.entry({...Object.fromEntries(fields.map(f=>[f,field(f).value])),topics:[...selected]});
    if (!item) return $("error").textContent = "Cần có từ và nghĩa tiếng Việt.";
    const prev = words.find(w=>lex.key(w.word)===editing);
    if (editing && !prev) return $("error").textContent = "Từ đã bị xóa. Vui lòng tra lại.";
    if (words.some(w=>w!==prev && lex.key(w.word)===lex.key(item.word))) {
      return $("error").textContent = "Từ này đã có trong sổ. Dùng nút Sửa để thêm chủ đề.";
    }
    const result = persist(prev ? words.map(w=>w===prev ? {...w,...item} : w) : [{...item,step:0,due:0},...words]);
    if (result) return $("error").textContent = result;
    close();
    $("term").value = "";
    pin("");
    updateTopics();
    filter("");
    start();
    showSpeaking();
    $("status").textContent = "Đã lưu “"+item.word+"” · "+topicsFor(item).join(" / ");
    $("term").focus();
  };
  function filter(topic) {
    $("search").value = $("level").value = $("part").value = "";
    $("topic").value = topic;
    renderList();
  }
  $("search").oninput = renderList;
  $("level").onchange = $("topic").onchange = $("part").onchange = renderList;
  book.addEventListener("click",e=>{
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.sample) { $("term").value = d.sample; lookup(); $("term").scrollIntoView({block:"center"}); }
    if (d.choice) edit(choices[Number(d.choice)]);
    if (d.topicName) filter(d.topicName);
    if ("reset" in d) filter("");
    const w = words.find(x=>lex.key(x.word)===b.closest("[data-key]")?.dataset.key);
    if (!w) return;
    if ("say" in d) pronounce(w.word);
    if ("edit" in d) {
      close();
      $("term").value = w.word;
      edit(w,lex.key(w.word));
      $("word").focus();
    }
    if ("delete" in d && confirm("Xóa “"+w.word+"” khỏi sổ và Flashcard?")) {
      const error = persist(words.filter(x=>x!==w));
      if (error) return $("status").textContent = error;
      close(); updateTopics(); renderList(); start(); showSpeaking();
    }
  });
  const open = id=>app.querySelector('[data-english-tab="en-'+id+'"]').click();
  $("study").onclick = ()=>{
    $("ftopic").value = $("topic").value;
    $("flevel").value = $("level").value;
    $("fpart").value = $("part").value;
    $("due").value = "";
    start(renderList());
    open("flash");
  };
  function showSpeaking() {
    const host = app.querySelector("#sp-words");
    if (!host || !speakingTopic) return;
    const list = words.filter(w=>w.topics.includes(speakingTopic))
      .sort((a,b)=>lex.levels.indexOf(b.level)-lex.levels.indexOf(a.level));
    host.innerHTML = list.length ?
      `<details><summary>Sổ từ · ${list.length} từ cho chủ đề này</summary>${list.map(w=>`<p><b>${esc(w.word)}</b> ${posBadge(w)} · ${esc([w.level,w.meaning].filter(Boolean).join(" · "))}</p>`).join("")}</details>
      <button type="button">Ôn từ theo chủ đề →</button>` :
      '<button type="button">Thêm từ cho chủ đề này →</button>';
    host.querySelector("button").onclick = ()=>{
      if (list.length) {pin("");filter(speakingTopic);}
      else {
        close();
        $("term").value = "";
        $("status").textContent = "Đang thêm từ cho "+speakingTopic;
        pin(speakingTopic);
      }
      open("words");
    };
  }
  window.ieltsWords = {speaking(part,index) {
    speakingTopic = lex.topicName(part,index);
    showSpeaking();
  }};
  function start(pool=words) {
    reverse = false;
    queue = pool.filter(w=>active(w,"f") && (!$("due").value || w.due <= Date.now()));
    size = queue.length;
    showCard();
  }
  function showCard() {
    const card = queue[0];
    const vi = $("side").value === "vi";
    $("step").textContent = (size-queue.length)+" / "+size+" thẻ đã nhớ";
    $("progress").max = size || 1;
    $("progress").value = size-queue.length;
    $("controls").hidden = !card;
    $("grades").hidden = !card || !reverse;
    $("shuffle").disabled = queue.length < 2;
    $("fstatus").textContent = "";
    if (!card) {
      $("session").innerHTML = size ?
        '<div class="ew-empty"><h3>Hoàn thành lượt ôn!</h3><p>Tiến độ từng từ đã được lưu trên thiết bị này.</p><button data-restart>Ôn lại</button></div>' :
        '<div class="ew-empty"><h3>'+(words.length?"Không có thẻ phù hợp":"Chưa có thẻ")+'</h3><p>'+(words.length?"Đổi chủ đề, cấp độ hoặc chọn tất cả thẻ.":"Mỗi từ bạn lưu trong Sổ từ sẽ trở thành một thẻ.")+'</p><button data-open-english-tab="en-words">Mở sổ từ →</button></div>';
      return;
    }
    $("sound").hidden = vi && !reverse;
    $("flip").lastChild.textContent = reverse ? "Xem mặt trước" : "Lật thẻ";
    $("session").innerHTML = `
      <button class="ew-card" type="button" data-flip aria-pressed="${reverse}">
        <small>${esc(card.level || "IELTS")} · ${esc(topicsFor(card)[0])}</small>
        <strong>${esc(vi ? card.meaning : card.word)}</strong>
        ${posBadge(card)}
        ${!vi || reverse ? `<span>${esc(card.ipa)}</span>` : ""}
        ${reverse ? `<b>${esc(vi ? card.word : card.meaning)}</b>${usage(card)}` : "<span>Nhớ lại trước khi lật thẻ</span>"}
      </button>`;
    for (const grade of ["good","easy"]) {
      const now = Date.now();
      $("grades").querySelector('[data-grade="'+grade+'"] small').textContent =
        "Sau "+(lex.grade(card,grade,now).due-now)/86400000+" ngày";
    }
  }
  $("session").onclick = e=>{
    if (e.target.closest("[data-flip]")) $("flip").click();
    if (e.target.closest("[data-restart]")) start();
  };
  ["ftopic","flevel","fpart","due","side"].forEach(id=>$(id).onchange=()=>start());
  $("flip").onclick = ()=>{ reverse=!reverse; showCard(); };
  $("sound").onclick = ()=>pronounce(queue[0].word);
  $("shuffle").onclick = ()=>{
    for(let i=queue.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [queue[i],queue[j]] = [queue[j],queue[i]];
    }
    reverse=false;
    showCard();
  };
  $("grades").onclick = e=>{
    const rating = e.target.closest("[data-grade]")?.dataset.grade;
    if (!rating || !reverse || !queue.length) return;
    const updated = lex.grade(queue[0],rating);
    const error = persist(words.map(w=>w===queue[0]?updated:w));
    if (error) return $("fstatus").textContent = error;
    queue.shift();
    if (rating === "again") queue.push(updated);
    reverse=false;
    showCard();
    renderList();
  };
  window.addEventListener("study-profile-change",()=>{
    close();
    pin("");
    $("term").value = $("search").value = $("topic").value = $("ftopic").value = "";
    load();
  });
  window.addEventListener("storage",e=>{
    if (e.key === storage || e.key === null) load();
  });
  let pinned = "";
  function pin(topic) {
    pinned = topic;
    $("pinned").hidden = !topic;
    $("pinned").textContent = topic + " ×";
  }
  $("pinned").onclick = ()=>{selected?.delete(pinned);pin("");if (!$("preview").hidden) tags();};
  load();
})();
