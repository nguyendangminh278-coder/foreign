(() => {
  "use strict";
  async function connect(options) {
    const {now,fail,signal}=options;
    const coach=window.koreanLiveCoach;
    const {create,publish,finish}=window.KoreanCaptions(options,coach.captionText.bind(coach));
    const setupSignal=AbortSignal.any([signal,AbortSignal.timeout(8000)]);
    const socket=await coach.openTranscription(setupSignal);
    const decoder=new TextDecoder();
    let active=null,sequence=0,lastEnd=null,started=false,closed=false;
    const close=()=>{
      if(closed) return;
      closed=true;
      socket.close();
    };
    if(signal.aborted){close();throw signal.reason;}
    signal.addEventListener("abort",close,{once:true});
    await new Promise((resolve,reject)=>{
      function disconnected(){
        if(closed) return;
        close();
        if(started) fail("Gemini Live đã ngắt. Kiểm tra mạng, hạn mức và bật lại Live.");
        else reject(Error("Không mở được phiên Gemini Live."));
      }
      setupSignal.addEventListener("abort",()=>{
        if(!started){close();reject(setupSignal.reason);}
      },{once:true});
      if(setupSignal.aborted){close();reject(setupSignal.reason);return;}
      socket.onclose=socket.onerror=disconnected;
      socket.onmessage=({data})=>{
        if(closed || signal.aborted) return;
        try {
          const event=JSON.parse(typeof data==="string"?data:decoder.decode(data));
          if(event.error) return disconnected();
          if(event.setupComplete){started=true;resolve();}
          const content=event.serverContent;
          if(!content) return;
          // VERBATIM final segments append; interim hypotheses replace the draft.
          const final=content.inputTranscription?.text?.trim();
          if(final){
            const item=active||create(++sequence);
            active=null;
            item.source=final.slice(0,600);
            item.stage="Đang dịch…";
            item.finalAt=now();
            if(lastEnd && item.finalAt-lastEnd.end<3) Object.assign(item,lastEnd);
            lastEnd=null;
            finish(item);
          }
          const interim=content.interimInputTranscription?.text;
          if(interim && !final) {
            active??=create(++sequence);
            publish(active,{source:interim.slice(0,600)});
          }
        }catch {disconnected();}
      };
    });
    return {
      boundary({end,at,forced}){lastEnd={end,at,forced};},
      send(packet){
        if(closed || signal.aborted) return;
        if(socket.readyState!==1 || socket.bufferedAmount>128000){
          close();
          return fail("Mạng chậm hoặc Gemini đã ngắt. Hãy bật lại Live.");
        }
        const bytes=new Uint8Array(packet.buffer,packet.byteOffset,packet.byteLength);
        const data=btoa(String.fromCharCode(...bytes));
        socket.send(JSON.stringify({realtimeInput:{audio:{data,mimeType:"audio/pcm;rate=16000"}}}));
      }
    };
  }
  window.KoreanLiveGemini={connect};
})();
