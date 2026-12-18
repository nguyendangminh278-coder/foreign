(() => {
  "use strict";
  const clean=s=>s.normalize("NFC").replace(/[^\p{L}\p{N}]/gu,"");
  // Keep each draft anchored while other turns finish out of order.
  function captions({lessons,render,now,fail,signal},chunks) {
    const previous=[];
    const material=lessons.map(l=>[l.id,l.topic,l.sample.text]);
    const examples=new Map();
    for(const l of lessons) {
      examples.set(clean(l.question.text),{vi:l.question.meaning,question:true});
      examples.set(clean(l.sample.text),{vi:l.sample.meaning,question:false});
    }
    let sequence=0, inFlight=0;
    const publish=(item,update)=>{
      if(signal.aborted) return;
      Object.assign(item,update);
      render(item);
    };
    async function translate(item,context) {
      const {source}=item;
      const example=examples.get(clean(source));
      if(example && !item.forced && example.question===/[?？]$/.test(source)){
        publish(item,{...example,translatedAt:now(),stage:"done"});
        return;
      }
      if(inFlight>=4) return publish(item,{stage:"Chậm mạng · chỉ hiện lời gốc"});
      inFlight++;
      try {
        let text="";
        for await(const chunk of chunks({source,previous:context,lessons:material},signal)){
          if(signal.aborted) return;
          text+=chunk;
          const vi=text.split("\n")[0].trim();
          if(vi && !item.translatedAt && /[가-힣]/.test(source)){
            publish(item,{vi,stage:"Đang dịch…",translatedAt:text.includes("\n")?now():null});
          }
        }
        const [vi,...rest]=text.trim().split("\n");
        if(!vi) throw Error("Thiếu bản dịch");
        let reply=null;
        try{reply=JSON.parse(rest.join("\n"));}catch{}
        publish(item,{vi:vi.trim(),reply,question:!!reply && typeof reply==="object",
          translatedAt:item.translatedAt??now(),stage:"done"});
      } catch(e) {
        if(signal.aborted) return;
        publish(item,{stage:"Dịch gián đoạn · xem lời gốc",vi:item.translatedAt?item.vi:""});
        if(e.fatal) fail(e.message);
      } finally {inFlight--;}
    }
    function create(id) {
      return {id,source:"",at:now(),stage:"Đang nghe…",order:++sequence};
    }
    function finish(item) {
      if(signal.aborted) return;
      if(!item.source) return publish(item,{stage:"empty"});
      const context=previous.filter(p=>p.order<item.order).map(p=>p.source);
      previous.push(item);
      previous.sort((a,b)=>a.order-b.order);
      if(previous.length>3) previous.shift();
      publish(item,{});
      translate(item,context);
    }
    return {create,publish,finish};
  }
  window.KoreanCaptions=captions;
})();
