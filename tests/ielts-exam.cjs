const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const read = file=>fs.readFileSync(file,"utf8");
const base = {};
for (const file of ["data/ielts-speaking.js","ielts-exam-core.js"]) {
  vm.runInNewContext(read(file),{window:base});
}
const {IeltsExam:core,IELTS_SPEAKING:bank} = base;
const report = JSON.stringify({enough:true,scores:[6,6.5,7,6.5],notes:["a","b","c","d"],advice:"practice"});

test("Same daily paper by local date, all cards rotate and Part 3 follows Part 2",()=>{
  const day = core.dayOf(new Date(2026,11,14,23,59));
  assert.equal(day,core.dayOf(new Date(2026,11,14,0,0)));
  assert.equal(day+1,core.dayOf(new Date(2026,11,15)));
  const cards = new Set();
  for(let i=day;i<day+bank.cards.length;i++){
    const rows=core.paper(bank,i);
    assert.equal(rows.length,12);
    for (const part of [1,2,3]) {
      assert.deepEqual(core.paper(bank,i,part),rows.filter(q=>q.part===part));
    }
    const card=bank.cards[i%bank.cards.length];
    cards.add(rows[6].text);
    assert.equal(rows[6].text,card.title);
    assert.equal(rows[6].limit,120);
    assert.ok(rows.slice(0,6).every(q=>q.limit===40 && q.text));
    assert.ok(rows.slice(7).every(q=>q.limit===50 && card.questions.includes(q.text)));
  }
  assert.equal(cards.size,bank.cards.length);
});

test("No band for typed answers, missing evidence, malformed or invalid scores",()=>{
  const band=(text,spoken=true)=>core.overall([core.parseReport(text,spoken)]);
  assert.equal(band(report),6.5);
  assert.equal(band(report,false),null);
  assert.equal(band(report.replace("true","false")),null);
  assert.equal(band(report.replace("6.5","10")),null);
  assert.equal(band(report.replace("6.5","6.2")),null);
  assert.throws(()=>band("unknown"));
  assert.throws(()=>band("{}"));
});

test("Only completed spoken attempts on consecutive distinct days count",()=>{
  const attempts=[7,8,8,9,10].map(day=>({day,spoken:day!==10,total:6,answered:day===7?5:6}));
  assert.equal(core.streak(attempts,10),2);
  assert.equal(core.streak(attempts,11),0);
});

test("Gemini gets question/audio pairs, not chat context or private notes",async()=>{
  const window={};
  const document={readyState:"loading",querySelector:()=>null,addEventListener(){}};
  let body;
  const fetch=async (_,opts)=>{
    body=JSON.parse(opts.body);
    return {ok:true,json:async()=>({output_text:report})};
  };
  const code=read("ai-chat.js").replace("if (document.readyState","window.testState=state; if (document.readyState");
  vm.runInNewContext(code,{window,document,fetch});
  Object.assign(window.testState,{apiKey:"test-only",authBusy:false,previousInteractionId:"private-chat"});
  const q={text:"Where?",audio:"UklGRg==",note:"private-note"};
  assert.equal(await window.speakingCoach.assessPart(1,[q,q]),report);
  assert.equal(body.store,false);
  assert.doesNotMatch(JSON.stringify(body),/private-|test-only|previous_interaction_id/);
  assert.deepEqual(body.input.map(item=>item.type),["text","audio","text","audio"]);
  await window.speakingCoach.assessPart(2,[{text:"Where?",answer:"Home."}]);
  assert.equal(body.input.length,1);
  assert.match(body.system_instruction,/Text only/);
});

function mockExam() {
  const nodes=new Map(),history=new Map(),calls=[],revoked=[];
  const el=id=>nodes.get(id);
  const modes=[0,1,2,3].map(test=>({dataset:{test},setAttribute(){}}));
  const root={
    getClientRects:()=>[],
    set innerHTML(html){
      nodes.clear();
      for(const [,id] of html.matchAll(/id="ex-([^"]+)"/g)) nodes.set(id,{value:"",classList:{toggle(){}}});
    },
    querySelector:s=>el(s.slice(4)),
    querySelectorAll:s=>s==="[data-test]"?modes:[],
    replaceChildren(){nodes.clear();}
  };
  const track={enabled:true,readyState:"live",stop(){this.readyState="ended";}};
  const navigator={mediaDevices:{getUserMedia:async()=>({getTracks:()=>[track],getAudioTracks:()=>[track]})}};
  class MediaRecorder {
    state="inactive";
    start(){this.state="recording";}
    stop(){
      this.state="inactive";
      queueMicrotask(()=>{
        this.ondataavailable({data:new Blob(["sample"])});
        this.onstop();
      });
    }
  }
  let now=Date.now(),tick;
  const window={...base,MediaRecorder,addEventListener(){},studyWavBase64:async()=>"sample-wav",
    speakingCoach:{owner:"mock",assessPart:async(part,responses)=>{calls.push({part,responses});return report;}}};
  vm.runInNewContext(read("ielts-exam.js"),{
    window,document:{addEventListener(){}},navigator,MediaRecorder,Blob,AbortController,
    localStorage:{getItem:key=>history.get(key),setItem:(key,value)=>history.set(key,value)},
    URL:{createObjectURL:()=>"blob:test",revokeObjectURL:url=>revoked.push(url)},
    Date:class extends Date {static now(){return now;}},
    setInterval:fn=>{tick=fn;},clearInterval:()=>{tick=null;},setTimeout,clearTimeout,confirm:()=>true
  });
  const exam=window.createIeltsExam(root);
  exam.open();
  modes[2].onclick();
  return {exam,el,track,history,calls,revoked,advance:seconds=>{now+=seconds*1000;tick();}};
}

test("Part 2 mutes during prep, stops on timeout and waits for manual grading",async()=>{
  const {el,track,advance,calls,history,exam,revoked}=mockExam();
  await el("start").onclick();
  assert.equal(track.enabled,false);
  assert.equal(el("clock").textContent,"01:00");
  el("note").value="secret";
  advance(60);
  assert.equal(track.enabled,true);
  assert.equal(el("clock").textContent,"02:00");
  advance(120);
  await new Promise(setImmediate);
  assert.equal(track.readyState,"ended");
  assert.equal(calls.length,0);
  await el("grade").onclick();
  assert.equal(calls[0].responses[0].audio,"sample-wav");
  assert.doesNotMatch(JSON.stringify(calls),/secret/);
  const saved=history.get("foreign.ielts.mock.v1.mock");
  assert.doesNotMatch(saved,/sample|secret|blob:|practice/);
  assert.equal(JSON.parse(saved).length,1);
  assert.equal(JSON.parse(saved)[0].score,6.5);
  exam.close();
  assert.deepEqual(revoked,["blob:test"]);
});

test("Leaving before permission resolves or losing the microphone stops the attempt",async()=>{
  const a=mockExam();
  const start=a.el("start").onclick();
  a.exam.suspend();
  await start;
  assert.equal(a.track.readyState,"ended");
  assert.ok(a.el("resume"));
  const b=mockExam();
  await b.el("start").onclick();
  b.advance(60);
  b.track.onended();
  await new Promise(setImmediate);
  assert.ok(b.el("resume"));
  assert.equal(b.history.size,0);
  assert.equal(b.calls.length,0);
});
