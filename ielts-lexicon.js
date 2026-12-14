(() => {
  "use strict";
  const bank = window.IELTS_SPEAKING;
  const topics = [...bank.topics,...bank.cards].map((row,i) => ({
    name:row.title, part:i < bank.topics.length ? "Part 1" : "Part 2–3",
    group:i < bank.topics.length ? "Part 1" : row.group,
  }));
  const levels = ["A1","A2","B1","B2","C1","C2"];
  const parts = new Map([
    ["noun","Danh từ"], ["verb","Động từ"], ["adjective","Tính từ"], ["adverb","Trạng từ"],
    ["phrasal verb","Cụm động từ"], ["noun phrase","Cụm danh từ"], ["idiom","Thành ngữ"],
    ["collocation","Kết hợp từ"], ["phrase","Cụm từ"], ["preposition","Giới từ"],
    ["conjunction","Liên từ"], ["pronoun","Đại từ"], ["determiner","Từ hạn định"],
    ["interjection","Thán từ"], ["modal verb","Động từ khuyết thiếu"], ["article","Mạo từ"],
  ]);
  const clean = (value, max=260) => typeof value === "string" ? value.trim().replace(/\s+/g," ").slice(0,max) : "";
  const key = s => clean(s,90).normalize("NFC").replace(/’/g,"'").toLowerCase();
  const topicName = (part,index) => (part === 1 ? bank.topics : bank.cards)[index].title;
  function entry(raw) {
    const word = clean(raw?.word,90);
    const meaning = clean(raw?.meaning);
    if (!word || !meaning) return null;
    const level = clean(raw.level).toUpperCase();
    const names = Array.isArray(raw.topics) ? raw.topics : [];
    return {
      word, meaning, ipa:clean(raw.ipa,120), pos:parts.get(key(raw.pos)) || clean(raw.pos,70),
      level:levels.includes(level) ? level : "", example:clean(raw.example,400),
      translation:clean(raw.translation,400), note:clean(raw.note),
      topics:[...new Set(names.filter(name=>topics.some(t=>t.name===name)))],
    };
  }
  function parse(text,term) {
    let result;
    try { result = JSON.parse(text.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,"").replace(/\s*\x60\x60\x60$/,"")); }
    catch { throw new Error("Gemini trả về dữ liệu chưa đầy đủ. Hãy tra lại hoặc thêm thủ công."); }
    if (!Array.isArray(result?.entries) || !result.entries.length) throw new Error("Chưa nhận ra từ tiếng Anh. Kiểm tra chính tả hoặc thêm thủ công.");
    const seen = new Set();
    const list = result.entries.slice(0,3).map(raw => {
      const ids = Array.isArray(raw?.topics) ? raw.topics : [];
      return entry({...raw,topics:ids.map(id=> /^\d+$/.test(String(id)) ? topics[Number(id)]?.name : null)});
    }).filter(item=>{
      if (!item?.level || seen.has(key(item.word))) return false;
      seen.add(key(item.word));
      return true;
    });
    if (key(list[0]?.word) !== key(term)) throw new Error("Kết quả chưa khớp từ đã nhập. Hãy kiểm tra chính tả hoặc thêm thủ công.");
    return list.filter((item,i)=>!i || levels.indexOf(item.level) > levels.indexOf(list[0].level));
  }
  function matches(item,topic,level,pos) {
    return (!pos || item.pos === pos) &&
      (!topic || (topic === "*" ? !item.topics.length : item.topics.includes(topic))) &&
      (!level || (level === "+" ? levels.indexOf(item.level) >= 3 : item.level === level));
  }
  function grade(card, rating, now=Date.now()) {
    const step = rating === "again" ? 0 : Math.min(6,(card.step || 0) + (rating === "easy" ? 2 : 1));
    return {...card, step, due:now + [0,1,3,7,14,30,60][step]*86400000};
  }
  function restore(json) {
    const rows = JSON.parse(json || "[]");
    if (!Array.isArray(rows)) throw new Error("Không đọc được sổ từ.");
    return rows.map(raw => {
      const item = entry(raw);
      if (!item) throw new Error("Mục từ không hợp lệ.");
      return {...item, step:Number.isInteger(raw.step) && raw.step>=0 && raw.step<=6 ? raw.step : 0,
        due:Number.isFinite(raw.due) ? raw.due : 0};
    });
  }
  const samples = {
    beautiful: [
      ["beautiful","đẹp","/ˈbjuː.tɪ.fəl/","A1","My hometown has a beautiful lake.","Quê tôi có một hồ nước rất đẹp.","Dùng cho người, vật hoặc cảnh sắc.",["Hometown","Travelling","Views from Windows"]],
      ["picturesque","đẹp như tranh","/ˌpɪk.tʃərˈesk/","C1","I grew up in a picturesque village by the sea.","Tôi lớn lên ở một ngôi làng ven biển đẹp như tranh.","Thường tả làng quê, đường phố hoặc phong cảnh, không tả người.",["Hometown","Travelling","Neighbourhood",bank.cards[11].title]],
      ["stunning","đẹp đến ngỡ ngàng","/ˈstʌn.ɪŋ/","B2","The view from my window is stunning at sunset.","Cảnh nhìn từ cửa sổ nhà tôi đẹp ngỡ ngàng lúc hoàng hôn.","Nhấn mạnh ấn tượng mạnh ngay khi nhìn thấy.",["Views from Windows","Travelling","Art"]],
    ],
    busy: [
      ["busy","bận rộn","/ˈbɪz.i/","A1","I'm busy with exams this week.","Tuần này tôi bận thi.","Busy with + danh từ.",["Work or Study (student)","Staying Up Late"]],
      ["hectic","tất bật, dồn dập","/ˈhek.tɪk/","C1","My schedule gets hectic before exams.","Lịch của tôi trở nên tất bật trước kỳ thi.","Tả lịch trình hoặc một ngày, không nói I am hectic.",["Work or Study (student)","Sleep","Punctuality"]],
      ["overwhelmed","quá tải","/ˌəʊ.vəˈwelmd/","B2","I felt overwhelmed by all the assignments.","Tôi thấy quá tải vì có quá nhiều bài tập.","Dùng khi công việc nhiều đến mức khó xoay xở.",["Work or Study (student)","Staying Up Late"]],
    ],
  };
  function sample(term) {
    if (!Object.hasOwn(samples,key(term))) return null;
    return samples[key(term)].map(([word,meaning,ipa,level,example,translation,note,topics]) =>
      entry({word,meaning,ipa,level,example,translation,note,topics,pos:"Tính từ"}));
  }
  window.IeltsLexicon = {levels,parts,topics,key,topicName,entry,parse,matches,grade,restore,sample};
})();
