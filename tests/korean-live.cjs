const test=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const read=file=>fs.readFileSync(file,"utf8");
const window={};
for(let i=1;i<=16;i++) vm.runInNewContext(read("data/korean-lesson-"+i+".js"),{window});
for(const file of ["data/korean-sc2.js","data/korean-speaking.js","korean-live-core.js","study-recorder.js"])
  vm.runInNewContext(read(file),{window,TextEncoder,btoa,AbortController,setTimeout,clearTimeout});
const lessons=window.KOREAN_SPEAKING, core=window.KoreanLive;
const sentence={ko:"오늘은 월요일이에요.",vi:"Hôm nay là thứ Hai."};
const payload=(...lines)=>JSON.stringify({lines});

test("All SC1 and SC2 vocabulary, grammar and samples are available without progress",()=>{
  const material=core.curriculum(lessons);
  assert.equal(material.length,32);
  lessons.forEach((l,i)=>{
    assert.equal(material[i].words.length,l.words.length);
    assert.equal(material[i].grammar.length,l.grammar.length);
    const result=core.parse(payload({ko:l.question.text,vi:l.question.meaning,question:true}),lessons);
    assert.equal(result[0].answer.text,l.sample.text);
  });
});

test("Answers use exact samples or validated in-scope lesson IDs only",()=>{
  const study=lessons.slice(0,5);
  const q={ko:"공원에서 뭐 해요?",vi:"Ở công viên bạn làm gì?"};
  const reply={ko:"저는 학생이에요.",roman:"Jeoneun haksaengieyo.",vi:"Tôi là học sinh.",lesson:"SC1-1"};
  const rows=core.parse(payload(q,{...sentence,reply},{...q,ko:"학생이에요?",reply},
    {...q,ko:"학생이에요?",reply:{...reply,lesson:"SC2-3"}},{ko:"Hello",vi:"Chào"}),study);
  assert.equal(rows.length,4);
  assert.equal(rows[0].answer.text,study[4].sample.text);
  assert.equal(rows[1].answer,null);
  assert.equal(rows[2].answer.lesson.id,"SC1-1");
  assert.equal(rows[3].answer,null);
  assert.equal(core.parse(payload(q),lessons.slice(0,1))[0].answer,null);
  assert.equal(core.curriculum(study).length,5);
  assert.throws(()=>core.parse("not-json",study));
});

test("Bilingual turns keep original wording, preserve Vietnamese and respect quoted questions",()=>{
  const intro="Cả lớp mở sách trang 15 nhé.";
  const quote="Cô nhắc lại ví dụ: 이름이 뭐예요?";
  const reply={ko:"저는 학생이에요.",roman:"Jeoneun haksaengieyo.",vi:"Tôi là học sinh.",lesson:"SC1-1"};
  const rows=core.parse(payload(
    {lang:"vi",source:intro,vi:"an unwanted rewrite"},
    {lang:"mixed",source:quote,vi:"Cô nhắc lại ví dụ: Bạn tên là gì?",question:false,reply},
    {lang:"ko",source:"이름이 뭐예요?",vi:"Bạn tên là gì?",question:false},
    {lang:"mixed",source:"Minh ơi, 학생이에요?",vi:"Minh ơi, em là học sinh à?",question:true,reply},
    {lang:"vi",source:"Em thử giới thiệu nghề nghiệp bằng tiếng Hàn nhé?",question:true,reply}
  ),lessons);
  assert.equal(rows[0].vi,intro);
  assert.equal(rows[1].source,quote);
  assert.equal(rows[1].answer,null);
  assert.equal(rows[2].question,false);
  assert.equal(rows[3].lang,"mixed");
  assert.equal(rows[3].answer.text,reply.ko);
  assert.equal(rows[4].answer.lesson.id,"SC1-1");
});

test("Overlap is deduplicated at cuts, not when a teacher repeats after a pause",async()=>{
  const vi={lang:"vi",source:"Cô nhắc lại nhé."};
  const calls=[],shown=[];
  window.koreanLiveCoach={translate:async(a,b,previous,signal,segment)=>{
    calls.push({previous,segment});
    return calls.length===2?payload(vi,{...sentence,offsetMs:500}):payload(vi);
  }};
  const q=core.translator((line,at)=>shown.push([line.source,at]),assert.fail,()=>{});
  for (const at of [0,1,2,3]){
    q.push({pcm:new Float32Array(16000),at,overlapMs:at===1?320:0});
    await new Promise(setImmediate);
  }
  assert.equal(calls[1].segment.overlapMs,320);
  assert.equal(calls[1].previous[0],vi.source);
  assert.deepEqual(shown,[[vi.source,0],[sentence.ko,1.5],[vi.source,2],[vi.source,3]]);
  q.close();
});

test("Tab mode rejects screen audio, missing audio and disconnected sources",()=>{
  const video={enabled:true,getSettings:()=>({displaySurface:"monitor"})},audio={readyState:"live"};
  const stream={getVideoTracks:()=>[video],getAudioTracks:()=>[audio]};
  assert.throws(()=>core.validateStream(stream,true),/thẻ/);
  assert.equal(core.validateStream(stream,false),audio);
  video.getSettings=()=>({displaySurface:"browser"});
  assert.equal(core.validateStream(stream,true),audio);
  assert.equal(video.enabled,false);
  audio.readyState="ended";
  assert.throws(()=>core.validateStream(stream,true),/âm thanh/);
  stream.getAudioTracks=()=>[];
  assert.throws(()=>core.validateStream(stream,true));
});

for(const sampleRate of [44100,48000]) test("Segment at pauses and encode mono WAV from "+sampleRate+" Hz",()=>{
  let processor;
  const clips=[];
  const ctx={sampleRate,currentTime:0,AudioWorkletProcessor:class{
    port={postMessage:msg=>{if(msg.pcm)clips.push(msg);}};
  },registerProcessor:(_,Class)=>{processor=new Class();}};
  vm.runInNewContext(read("korean-live-worklet.js"),ctx);
  const feed=(seconds,level)=>{
    const samples=Float32Array.from({length:Math.round(seconds*sampleRate)},(_,i)=>
      level*Math.sin(2*Math.PI*220*i/sampleRate));
    for(let i=0;i<samples.length;i+=128){
      processor.process([[samples.subarray(i,i+128)]]);
      ctx.currentTime+=128/sampleRate;
    }
  };
  feed(1,0);
  assert.equal(clips.length,0);
  feed(1,.08);
  feed(.9,0);
  assert.equal(clips.length,1);
  assert.ok(clips[0].at>.55 && clips[0].at<=1.1);
  const bytes=Buffer.from(window.studyPcm16kBase64(clips[0].pcm),"base64");
  assert.equal(bytes.readUInt32LE(24),16000);
  assert.equal(bytes.readUInt16LE(22),1);
  assert.equal(bytes.readUInt32LE(40),bytes.length-44);
  assert.ok(bytes.length>32000 && bytes.length<70000);
  feed(7.6,.07);
  assert.equal(clips.length,2);
  assert.ok(clips[1].pcm.length<16000*8);
  assert.equal(clips[1].forced,true);
  feed(1,.07);
  feed(1,0);
  assert.equal(clips[2].overlapMs,320);
  assert.ok(Math.abs(clips[1].at+clips[1].pcm.length/16000-clips[2].at-.32)<.01);
});

test("Bounded backlog and late responses cannot re-open a stopped session",async()=>{
  const calls=[],shown=[],errors=[];
  let skips;
  window.koreanLiveCoach={translate:(audio,material,previous,signal)=>new Promise(resolve=>{
    calls.push({audio,material,previous,signal,resolve});
  })};
  const q=core.translator((_,at)=>shown.push(at),e=>errors.push(e),(_,n,d)=>skips=d);
  for(let at=0;at<4;at++) q.push({at,pcm:new Float32Array(1600)});
  assert.equal(calls.length,1);
  assert.deepEqual(Array.from(calls[0].material,l=>l.id),Array.from(lessons,l=>l.id));
  assert.equal(skips,1);
  calls[0].resolve(payload(sentence));
  await new Promise(setImmediate);
  assert.equal(calls[1].previous[0],sentence.ko);
  calls[1].resolve(payload(sentence));
  await new Promise(setImmediate);
  assert.deepEqual(shown,[0,2]);
  q.close();
  assert.ok(calls[2].signal.aborted);
  calls[2].resolve(payload(sentence));
  await new Promise(setImmediate);
  assert.deepEqual(shown,[0,2]);
  assert.deepEqual(errors,[]);
});

test("Live API includes both courses but excludes chat history and image data",async()=>{
  const window={};
  const document={readyState:"loading",querySelector:()=>null,addEventListener(){}};
  let body;
  const fetch=async (_,opts)=>{
    body=JSON.parse(opts.body);
    return {ok:true,json:async()=>({output_text:payload(sentence)})};
  };
  vm.runInNewContext(read("ai-chat.js").replace("if (document.readyState","window.testState=state; if (document.readyState"),{window,document,fetch});
  const coach=window.koreanLiveCoach;
  assert.equal(coach.ready,false);
  await assert.rejects(coach.translate("test",[],[]));
  assert.equal(body,undefined);
  Object.assign(window.testState,{apiKey:"fake-test-key",authBusy:false,previousInteractionId:"other-chat"});
  const result=await coach.translate("UklG",core.curriculum(lessons),[]);
  assert.equal(body.model,"gemini-3.8-flash");
  assert.match(body.system_instruction,/Vietnamese with diacritics/);
  assert.equal(result,payload(sentence));
  assert.equal(body.store,false);
  assert.deepEqual(body.input.map(i=>i.type),["text","audio"]);
  assert.equal(body.input[1].mime_type,"audio/wav");
  const sent=JSON.parse(body.input[0].text).lessons;
  assert.equal(sent.length,32);
  assert.equal(sent[0].id,"SC1-1");
  assert.equal(sent.at(-1).id,"SC2-16");
  assert.doesNotMatch(JSON.stringify(body),/fake-test-key|other-chat|previous_interaction_id/);
});
