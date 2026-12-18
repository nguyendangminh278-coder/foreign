(() => {
  "use strict";
  const clean = s=>typeof s==="string" ? s.trim().slice(0,600) : "";
  const korean = s=>/[가-힣]/.test(s);
  const normalized = s=>s.normalize("NFC").toLowerCase().replace(/[^\p{L}0-9]/gu,"");
  function curriculum(lessons) {
    return lessons.map(l=>({
      id:l.id,topic:l.topic,grammar:l.grammar,
      words:l.words.map(w=>w.text),
      question:l.question.text,answer:l.sample.text
    }));
  }
  function parse(text, lessons) {
    let data;
    try { data = JSON.parse(text.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,"").replace(/\s*\x60\x60\x60$/,"")); }
    catch {}
    if (!Array.isArray(data?.lines)) throw Error("Không đọc được phụ đề từ Gemini.");
    return data.lines.slice(0,12).flatMap(line=>{
      const source=(clean(line?.source)||clean(line?.ko)).normalize("NFC");
      const hasKo=korean(source), hasLatin=/\p{Script=Latin}/u.test(source);
      if (!hasKo && (!hasLatin || !["vi","mixed"].includes(line?.lang))) return [];
      const lang=!hasKo?"vi":hasLatin?"mixed":"ko";
      const vi=lang==="vi"?source:clean(line.vi);
      if (!vi) return [];
      const question=line.question===true || (line.question==null && lang==="ko" && /[?？]$/.test(source));
      let answer=null;
      if (question) {
        const exact=lang==="ko" && lessons.find(l=>normalized(l.question.text)===normalized(source));
        const r=line.reply;
        const lesson=lessons.find(l=>l.id===r?.lesson);
        if (exact) answer={...exact.sample,lesson:exact};
        else if (lesson && korean(clean(r.ko)) && clean(r.vi) && clean(r.roman)) {
          answer={text:clean(r.ko),romanization:clean(r.roman),meaning:clean(r.vi),lesson};
        }
      }
      const offsetMs=Number.isFinite(line.offsetMs)?Math.max(0,line.offsetMs):0;
      return [{source,lang,vi,question,answer,offsetMs}];
    });
  }
  function validateStream(stream, tabOnly) {
    const video=stream.getVideoTracks()[0], audio=stream.getAudioTracks()[0];
    if (!video || video.readyState==="ended") throw Error("Nguồn chia sẻ đã đóng.");
    video.enabled=false;
    if (tabOnly && video.getSettings().displaySurface!=="browser")
      throw Error("Hãy chọn đúng một thẻ cuộc họp, không chọn cửa sổ hoặc màn hình.");
    if (!tabOnly && video.getSettings().displaySurface==="browser")
      throw Error("Zoom trên máy tính cần cửa sổ ứng dụng có âm thanh hoặc toàn màn hình kèm âm thanh hệ thống.");
    if (!audio || audio.readyState==="ended")
      throw Error(tabOnly?"Không có âm thanh. Chọn thẻ Google Meet và bật chia sẻ âm thanh thẻ.":
        "Không có âm thanh. Chọn toàn màn hình và bật chia sẻ âm thanh hệ thống cho Zoom.");
    return audio;
  }
  // One request in flight, at most two more awaiting translation. Never let stale
  // requests repopulate the transcript after stop, profile changes or navigation.
  function translator(display,fail,status) {
    const lessons=window.KOREAN_SPEAKING;
    const material=curriculum(lessons);
    const queue=[], previous=[];
    let closed=false, active=null, skipped=0;
    function update(){status(!!active,queue.length,skipped);}
    async function drain() {
      if (active || closed || !queue.length) return;
      const {pcm,at,overlapMs,forced}=queue.shift();
      const ctrl=active=new AbortController();
      const timer=setTimeout(()=>ctrl.abort(),18000);
      update();
      try {
        const result=await window.koreanLiveCoach.translate(window.studyPcm16kBase64(pcm),material,previous.slice(),ctrl.signal,{overlapMs,forced});
        if (closed) return;
        for (const line of parse(result,lessons)) {
          if (overlapMs && line.offsetMs<overlapMs && normalized(line.source)===normalized(previous.at(-1)||"")) continue;
          display(line,at+Math.min(line.offsetMs/1000,pcm.length/16000));
          previous.push(line.source);
          if (previous.length>4) previous.shift();
        }
      } catch(error) {
        if (!closed) {
          const reason=ctrl.signal.aborted ? "Gemini phản hồi quá chậm. Hãy kết nối lại." : error.message;
          close();
          fail(reason);
        }
      } finally {
        clearTimeout(timer);
        active=null;
        if (!closed) { update(); drain(); }
      }
    }
    function close(){closed=true;active?.abort();queue.length=previous.length=0;}
    return {
      push(clip){
        if (closed) return;
        if (queue.length===2) {queue.shift();skipped++;}
        queue.push(clip);
        if (active) update();
        else drain();
      },
      close
    };
  }
  window.KoreanLive={curriculum,parse,validateStream,translator};
})();
