// One recorder per practice panel. Nothing leaves the device until the learner sends.
window.createStudyRecorder = function ($, language, onAttempt) {
  "use strict";
  let recording, clip, objectUrl, speaking, epoch = 0, requestingMic = false;
  const clock = n => [Math.floor(n / 60), n % 60].map(v => String(v).padStart(2, "0")).join(":");
  function listen(text, rate = 0.92) {
    if (!window.speechSynthesis) { $("status").textContent = "Trình duyệt chưa hỗ trợ đọc đề."; return; }
    if (recording || requestingMic) return;
    $("audio").pause();
    window.speechSynthesis.cancel();
    speaking = new SpeechSynthesisUtterance(text);
    speaking.lang = language;
    speaking.rate = rate;
    speaking.onerror = e => {
      if (!["canceled","interrupted"].includes(e.error)) $("status").textContent = "Chưa đọc được câu. Hãy kiểm tra giọng đọc của thiết bị.";
    };
    window.speechSynthesis.speak(speaking);
  }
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
  function reset() {
    epoch++;
    if (speaking) window.speechSynthesis?.cancel();
    if (recording) stop();
    requestingMic = false;
    busy(false);
    discard();
    $("answer").value = $("status").textContent = "";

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
      onAttempt?.();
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

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    if (recording) stop();
    if (requestingMic) reset();
  });
  return {
    reset, listen, busy,
    get hasClip() { return !!clip; },
    async audio() {
      if (!clip) return null;
      try { return await window.studyWavBase64(clip); }
      catch { throw new Error("Không đọc được bản thu. Hãy thu lại hoặc dùng văn bản."); }
    }
  };
};

// Shared by single questions and the daily mock exam.
window.studyWavBase64 = async function (blob) {
    const decoder = new OfflineAudioContext(1, 1, 16000);
    const sound = await decoder.decodeAudioData(await blob.arrayBuffer());
    const ctx = new OfflineAudioContext(1, Math.min(sound.length, 120*16000), 16000);
    const source = ctx.createBufferSource();
    source.buffer = sound;
    source.connect(ctx.destination);
    source.start();
    const samples = (await ctx.startRendering()).getChannelData(0);
    return window.studyPcm16kBase64(samples);
};

// Mono PCM, 16 kHz. Also used for short speech segments from the live worklet.
window.studyPcm16kBase64 = function (samples) {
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
};
