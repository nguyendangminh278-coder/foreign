(() => {
  "use strict";
  const local=location.origin==="http://127.0.0.1:4174";
  const errorFor=status=>({
    400:"OpenAI không nhận cấu hình Live. Hãy kiểm tra model.",
    401:"Khóa OpenAI không hợp lệ hoặc đã hết hạn.",
    403:"Dự án chưa có quyền truy cập model Live.",
    429:"Đã chạm giới hạn yêu cầu hoặc tín dụng. Kiểm tra hạn mức API.",
    503:"Chưa có khóa GPT. Đóng máy chủ bằng Ctrl+C, mở lại Korean-Live.cmd và nhập khóa riêng trong cửa sổ đó, hoặc chọn Gemini."
  })[status] || "Không kết nối được OpenAI. Kiểm tra mạng và máy chủ Live.";
  async function post(route,data,signal) {
    if(!local) throw Error("Mở Korean-Live.cmd và truy cập http://127.0.0.1:4174/ trên máy của bạn.");
    const result=await fetch("/live/"+route,{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify(data),redirect:"error",signal});
    if(!result.ok) throw Error(errorFor(result.status));
    return result;
  }

  async function* chunks(data,signal){
    try {
      const r=await post("translate",data,signal);
      yield* r.body.pipeThrough(new TextDecoderStream());
    } catch(e) {
      if([400,401,403,429,503].some(code=>errorFor(code)===e.message)) e.fatal=true;
      throw e;
    }
  }
  function captions(options) {
    const {signal,fail,now}=options;
    const {create,publish,finish}=window.KoreanCaptions(options,chunks);
    const pending=[],items=new Map(),finished=new Set();
    function receive(e) {
      if(signal.aborted) return;
      if(e.type==="error" || e.type?.endsWith("transcription.failed"))
        return fail("OpenAI không nhận được lời thoại. Kiểm tra quyền, hạn mức và nguồn âm thanh.");
      const id=e.item_id;
      if(!id || finished.has(id)) return;
      const prefix="conversation.item.input_audio_transcription.";
      if(!["input_audio_buffer.committed",prefix+"delta",prefix+"completed"].includes(e.type)) return;
      if(!items.has(id)) items.set(id,create(id));
      const item=items.get(id);
      if(e.type==="input_audio_buffer.committed") {
        Object.assign(item,pending.shift() || {},{committed:true});
      } else if(e.type===prefix+"delta"){
        if(!item.complete) publish(item,{source:(item.source+e.delta).slice(0,600)});
      } else {
        publish(item,{source:(e.transcript||"").trim().slice(0,600),complete:true,finalAt:now(),stage:"Đang dịch…"});
      }
      if(!item.committed || !item.complete) return;
      items.delete(id);
      finished.add(id);
      if(finished.size>200) finished.delete(finished.values().next().value);
      finish(item);
    }
    return {receive,boundary(data){
      if(pending.length+items.size>=10) return fail("Phụ đề bị gián đoạn. Hãy bật lại Live.");
      pending.push(data);
    }};
  }
  async function connect({audio,lessons,render,now,fail,signal}) {
    const pc=new RTCPeerConnection();
    const channel=pc.createDataChannel("oai-events");
    const events=captions({lessons,render,now,fail,signal});
    const disconnected=()=>{if(!signal.aborted) fail("Kết nối GPT đã ngắt. Hãy bật lại Live.");};
    channel.onmessage=e=>{
      try {events.receive(JSON.parse(e.data));} catch {disconnected();}
    };
    channel.onclose=channel.onerror=disconnected;
    pc.onconnectionstatechange=()=>{if(["failed","disconnected"].includes(pc.connectionState)) disconnected();};
    const timeout=setTimeout(disconnected,16000);
    signal.addEventListener("abort",()=>{
      clearTimeout(timeout);
      channel.close();
      pc.close();
    },{once:true});
    // Send only the shared audio. Never add video or a microphone track.
    pc.addTransceiver(audio,{direction:"sendonly"});
    const offer=await pc.createOffer();
    await pc.setLocalDescription(offer);
    const {value}=await (await post("connect",{},signal)).json();
    const response=await fetch("https://api.openai.com/v1/realtime/calls",{
      method:"POST",headers:{Authorization:"Bearer "+value,"Content-Type":"application/sdp"},
      body:offer.sdp,redirect:"error",signal
    });
    if(!response.ok) throw Error(errorFor(response.status));
    await pc.setRemoteDescription({type:"answer",sdp:await response.text()});
    if(channel.readyState!=="open") await new Promise((resolve,reject)=>{
      signal.throwIfAborted();
      channel.onopen=resolve;
      signal.addEventListener("abort",()=>reject(signal.reason),{once:true});
    });
    clearTimeout(timeout);
    return data=>{
      if(channel.readyState!=="open") return disconnected();
      events.boundary(data);
      if(!signal.aborted) channel.send(JSON.stringify({type:"input_audio_buffer.commit"}));
    };
  }
  window.KoreanLiveGPT={local,connect,captions,ready:()=>post("ready",{},AbortSignal.timeout(3000))};
})();
