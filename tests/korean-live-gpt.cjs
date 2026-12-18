const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const {createServer}=require("../tools/openai-live.cjs");
const read=name=>fs.readFileSync(name,"utf8");
function load(fetch=assert.fail,RTCPeerConnection) {
  const window={};
  for(let i=1;i<=16;i++) vm.runInNewContext(read("data/korean-lesson-"+i+".js"),{window});
  for(const file of ["data/korean-sc2.js","data/korean-speaking.js","korean-live-core.js","korean-live-captions.js","korean-live-gpt.js"])
    vm.runInNewContext(read(file),{window,fetch,location:{origin:"http://127.0.0.1:4174"},AbortSignal,TextDecoderStream,
      setTimeout,clearTimeout,RTCPeerConnection});
  const items=new Map(),controller=new AbortController();
  const lessons=window.KOREAN_SPEAKING;
  const events=window.KoreanLiveGPT.captions({lessons,render:item=>items.set(item.id,{...item}),
    now:()=>2,fail:assert.fail,signal:controller.signal});
  function send(item_id,type,text){
    events.receive({item_id,type:type==="commit"?"input_audio_buffer.committed":
      "conversation.item.input_audio_transcription."+type,delta:text,transcript:text});
  }
  return {window,items,lessons,events,send,controller};
}
test("SC1 and SC2 exact matches work without text API and survive out of order completions",()=>{
  const {items,lessons,events,send}=load();
  for(const l of lessons) {
    send(l.id,"delta",l.question.text.slice(0,3));
    assert.equal(items.get(l.id).source,l.question.text.slice(0,3));
    events.boundary({at:l.number,end:l.number+.4});
    send(l.id,"commit");
    if(l.number%2===0){
      for(const id of [l.id,l.level+"-"+(l.number-1)]){
        const lesson=lessons.find(x=>x.id===id);
        send(id,"completed",lesson.question.text);
        send(id,"completed","bad duplicate");
        assert.equal(items.get(id).vi,lesson.question.meaning);
        assert.equal(items.get(id).at,lesson.number);
        assert.equal(items.get(id).question,true);
      }
    }
  }
});
test("WebRTC uses audio only, commits once and closes immediately on abort",async()=>{
  const sent=[],tracks=[],calls=[];
  let closed=false;
  const channel={readyState:"open",send:msg=>sent.push(JSON.parse(msg)),close(){this.readyState="closed";this.onclose();}};
  class Peer {
    createDataChannel(){return channel;}
    addTransceiver(track,options){tracks.push([track.kind,options.direction]);}
    createOffer(){return {sdp:"test offer"};}
    setLocalDescription(){}
    setRemoteDescription(reply){assert.equal(reply.sdp,"test answer");}
    close(){closed=true;}
  }
  const {window,controller,lessons}=load(async(url,opts)=>{
    calls.push(url);
    if(url==="/live/connect")return Response.json({value:"short-session"});
    assert.equal(opts.headers.Authorization,"Bearer short-session");
    return new Response("test answer");
  },Peer);
  const commit=await window.KoreanLiveGPT.connect({audio:{kind:"audio"},lessons,render:assert.fail,
    now:()=>1,fail:assert.fail,signal:controller.signal});
  assert.deepEqual(calls,["/live/connect","https://api.openai.com/v1/realtime/calls"]);
  assert.deepEqual(tracks,[["audio","sendonly"]]);
  commit({at:1,end:2});
  controller.abort();
  commit({at:3,end:4});
  assert.equal(closed,true);
  assert.deepEqual(sent,[{type:"input_audio_buffer.commit"}]);
});
test("Mixed turn streams translation before reply, no late changes after stop",async()=>{
  let output;
  const {items,send,events,controller,window,lessons}=load(async(url,opts)=>{
    assert.equal(url,"/live/translate");
    assert.equal(JSON.parse(opts.body).lessons.length,32);
    return new Response(new ReadableStream({start(c){output=c;}}));
  });
  const source="Minh ơi, 어디에 가요?";
  send("a","completed",source);
  events.boundary({at:.2,end:1.6});
  send("a","commit");
  const vi="Minh ơi, em đi đâu?";
  output.enqueue(new TextEncoder().encode(vi+"\n"));
  await new Promise(setImmediate);
  assert.equal(items.get("a").vi,vi);
  assert.equal(items.get("a").question,undefined);
  output.enqueue(new TextEncoder().encode(JSON.stringify({ko:"학교에 가요.",vi:"Em đi học.",roman:"Hakgyoe gayo.",lesson:"SC1-7"})));
  output.close();
  await new Promise(setImmediate);
  const [row]=window.KoreanLive.parse(JSON.stringify({lines:[items.get("a")]}),lessons);
  assert.equal(row.source,source);
  assert.equal(row.answer.text,"학교에 가요.");
  controller.abort();
  send("b","delta","test");
  assert.equal(items.has("b"),false);
});
test("Loopback rejects foreign origins, hides env, restricts upstream payloads and streams text only",async t=>{
  const server=createServer("fake-private-key",async(url,opts)=>{
    assert.equal(opts.headers.Authorization,"Bearer fake-private-key");
    const body=JSON.parse(opts.body);
    if(url.endsWith("/client_secrets")){
      assert.deepEqual(body.session.audio.input.transcription.languages,["ko","vi"]);
      assert.equal(body.session.audio.input.turn_detection,null);
      return Response.json({value:"ephemeral",private:"fake-private-key"});
    }
    assert.equal(body.store,false);
    assert.equal(body.model,"gpt-6-luna");
    return new Response('data: {"type":"response.output_text.delta","delta":"xin chào"}\n\ndata: {"type":"response.completed","private":"fake-private-key"}\n\n');
  });
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  t.after(()=>server.close());
  const base="http://127.0.0.1:"+server.address().port;
  const post=(route,data={},origin=base)=>fetch(base+"/live/"+route,{
    method:"POST",headers:{Origin:origin,"Content-Type":"application/json"},body:JSON.stringify(data)
  });
  for(const name of [".env.local",".git/config","tools/openai-live.cjs","tmp/test.js"]) {
    assert.equal((await fetch(base+"/"+name)).status,404);
  }
  assert.equal((await post("connect",{},"https://example.org")).status,403);
  assert.equal((await post("ready")).status,204);
  assert.deepEqual(await (await post("connect")).json(),{value:"ephemeral"});
  assert.equal((await post("translate",{})).status,400);
  assert.equal(await (await post("translate",{source:"안녕하세요",previous:[],lessons:[]})).text(),"xin chào");
});
