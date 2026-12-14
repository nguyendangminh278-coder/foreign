(() => {
  "use strict";
  const clean = s=>typeof s==="string" ? s.trim().slice(0,600) : "";
  const korean = s=>/[가-힣]/.test(s);
  const normalized = s=>s.replace(/[^가-힣0-9]/g,"");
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
      const ko=clean(line?.ko), vi=clean(line?.vi);
      if (!korean(ko) || !vi) return [];
      const question=line.question===true || /[?？]$/.test(ko);
      let answer=null;
      if (question) {
        const exact=lessons.find(l=>normalized(l.question.text)===normalized(ko));
        const r=line.reply;
        const source=lessons.find(l=>l.id===r?.lesson);
        if (exact) answer={...exact.sample,lesson:exact};
        else if (source && korean(clean(r.ko)) && clean(r.vi) && clean(r.roman)) {
          answer={text:clean(r.ko),romanization:clean(r.roman),meaning:clean(r.vi),lesson:source};
        }
      }
      return [{ko,vi,question,answer}];
    });
  }
  function validateStream(stream, tabOnly) {
    const video=stream.getVideoTracks()[0], audio=stream.getAudioTracks()[0];
    if (!video || video.readyState==="ended") throw Error("Nguồn chia sẻ đã đóng.");
    video.enabled=false;
    if (tabOnly && video.getSettings().displaySurface!=="browser")
      throw Error("Hãy chọn đúng một thẻ cuộc họp, không chọn cửa sổ hoặc màn hình.");
    if (!audio || audio.readyState==="ended")
      throw Error("Không có âm thanh. Chọn lại nguồn và bật “Chia sẻ âm thanh”. Nếu không có tùy chọn này, hãy mở cuộc họp trong Chrome hoặc Edge trên máy tính.");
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
      const {pcm,at}=queue.shift();
      const ctrl=active=new AbortController();
      const timer=setTimeout(()=>ctrl.abort(),18000);
      update();
      try {
        const result=await window.koreanLiveCoach.translate(window.studyPcm16kBase64(pcm),material,previous.slice(),ctrl.signal);
        if (closed) return;
        for (const line of parse(result,lessons)) {
          display(line,at);
          previous.push(line.ko);
          if (previous.length>2) previous.shift();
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
