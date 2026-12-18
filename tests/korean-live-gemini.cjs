const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const read=file=>fs.readFileSync(file,"utf8");

function fixture() {
  const window={},requests=[],frames=[],renders=[],errors=[];
  const document={readyState:"loading",querySelector:()=>null,addEventListener(){}};
  const controller=new AbortController();
  let socket;
  class MockSocket {
    constructor(url){socket=this;this.url=url;this.readyState=1;this.bufferedAmount=0;}
    send(raw){frames.push(JSON.parse(raw));}
    receive(obj){this.onmessage({data:new TextEncoder().encode(JSON.stringify(obj)).buffer});}
    close(){this.readyState=3;this.onclose?.();}
  }
  const fetch=async(url,options)=>{
    requests.push({url,body:JSON.parse(options.body)});
    if(url.endsWith("auth_tokens")) return Response.json({name:"auth_tokens/session"});
    const reply={ko:"저는 학생이에요.",vi:"Tôi là học sinh.",roman:"Jeoneun haksaengieyo.",lesson:"SC1-1"};
    const events=["Minh ơi, ","em là học sinh à?\n",JSON.stringify(reply)].map(text=>({
      event_type:"step.delta",delta:{type:"text",text}
    }));
    events.push({event_type:"interaction.completed"});
    return new Response(events.map(obj=>"data: "+JSON.stringify(obj)+"\r\n\r\n").join(""));
  };
  const scope={window,document,fetch,WebSocket:MockSocket,AbortSignal,TextDecoder,TextDecoderStream,btoa};
  for(let i=1;i<=16;i++) vm.runInNewContext(read("data/korean-lesson-"+i+".js"),scope);
  for(const file of ["data/korean-sc2.js","data/korean-speaking.js","korean-live-core.js","korean-live-captions.js","korean-live-gemini.js","ai-chat.js"])
    vm.runInNewContext(read(file).replace("if (document.readyState","window.testState=state; if (document.readyState"),scope);
  Object.assign(window.testState,{apiKey:"test-only",authBusy:false,cloudBusy:false});
  const ready=window.KoreanLiveGemini.connect({lessons:window.KOREAN_SPEAKING,signal:controller.signal,
    now:()=>5,render:item=>renders.push({...item}),fail:error=>errors.push(error)});
  return {window,controller,ready,requests,frames,renders,errors,get socket(){return socket;}};
}
test("Gemini Live streams PCM, replaces interim text and translates the final turn only",async()=>{
  const f=fixture();
  await new Promise(setImmediate);
  const ws=f.socket;
  assert.match(ws.url,/BidiGenerateContentConstrained\?access_token=/);
  assert.doesNotMatch(ws.url,/test-only/);
  ws.onopen();
  assert.equal(f.requests[0].body.uses,1);
  assert.deepEqual(f.frames[0].setup.inputAudioTranscription.languageCodes,["ko-KR","vi-VN"]);
  ws.receive({setupComplete:{}});
  const live=await f.ready;
  live.send(new Int16Array([42,-1]));
  assert.deepEqual(f.frames[1].realtimeInput.audio,{mimeType:"audio/pcm;rate=16000",data:"KgD//w=="});
  for(const text of ["Min","Minh ơi, 학생"]) ws.receive({serverContent:{interimInputTranscription:{text}}});
  assert.equal(f.renders.at(-1).source,"Minh ơi, 학생");
  assert.equal(f.requests.length,1);
  live.boundary({at:2,end:4.6,forced:false});
  ws.receive({serverContent:{inputTranscription:{text:"Minh ơi, 학생이에요?"}}});
  await new Promise(setImmediate);
  assert.equal(f.requests.length,2);
  assert.equal(f.requests[1].body.stream,true);
  assert.equal(f.requests[1].body.store,false);
  assert.equal(JSON.parse(f.requests[1].body.input).lessons.length,32);
  const last=f.renders.at(-1);
  assert.equal(last.id,1);
  assert.equal(last.end,4.6);
  assert.equal(last.stage,"done");
  assert.equal(last.vi,"Minh ơi, em là học sinh à?");
  const [line]=f.window.KoreanLive.parse(JSON.stringify({lines:[last]}),f.window.KOREAN_SPEAKING);
  assert.equal(line.answer.meaning,"Tôi là học sinh.");
  ws.receive({serverContent:{inputTranscription:{text:"공원에서 뭐 해요?"}}});
  assert.equal(f.requests.length,2);
  assert.equal(f.renders.at(-1).vi,"Bạn làm gì ở công viên?");
  const n=f.renders.length;
  f.controller.abort();
  live.send(new Int16Array(4));
  ws.receive({serverContent:{inputTranscription:{text:"안녕하세요"}}});
  assert.equal(ws.readyState,3);
  assert.equal(f.frames.length,2);
  assert.equal(f.renders.length,n);
  assert.deepEqual(f.errors,[]);
});
test("Setup failure allows fallback; disconnect after streaming stops the session",async()=>{
  const f=fixture();
  await new Promise(setImmediate);
  f.socket.onerror();
  await assert.rejects(f.ready,/Gemini Live/);
  assert.equal(f.errors.length,0);
  const g=fixture();
  await new Promise(setImmediate);
  g.socket.receive({setupComplete:{}});
  await g.ready;
  g.socket.close();
  assert.equal(g.errors.length,1);
});
test("Only Meet tab and Zoom desktop capture are offered; no mic access",()=>{
  const js=read("korean-live.js");
  const selector=js.split('id="kl-source">')[1].split("</select>")[0];
  assert.deepEqual([...selector.matchAll(/<option value="(.*?)">(.*?)<\/option>/g)].map(m=>m[2]),
    ["Google Meet trên web","Zoom trên máy tính"]);
  assert.doesNotMatch(js,/getUserMedia/);
  const window={};
  vm.runInNewContext(read("korean-live-core.js"),{window});
  const tracks={getAudioTracks:()=>[{readyState:"live"}],getVideoTracks:()=>[{getSettings:()=>({displaySurface:"browser"})}]};
  assert.throws(()=>window.KoreanLive.validateStream(tracks,false),/Zoom/);
});
test("Worklet provides little endian PCM16 packets every 96ms for Gemini, without WAV duplicates",()=>{
  let processor;
  const packets=[];
  const ctx={sampleRate:48000,currentTime:0,AudioWorkletProcessor:class{
    port={postMessage:msg=>{assert.ok(!msg.pcm);if(msg.packet)packets.push(msg.packet);}};
  },registerProcessor:(_,C)=>{processor=new C({processorOptions:{realtime:true,streamPCM:true}});}};
  vm.runInNewContext(read("korean-live-worklet.js"),ctx);
  processor.process([[new Float32Array(48000*.192).fill(.25)]]);
  assert.equal(packets.length,2);
  assert.equal(packets[0].length,1536);
  assert.equal(packets[0][0],8192);
});
