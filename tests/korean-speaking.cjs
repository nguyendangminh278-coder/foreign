const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const code = name => fs.readFileSync(name, "utf8");

test("Korean practice covers both courses and looks up Hangul without losing syllables", () => {
  const window = {};
  for (let i=1;i<=16;i++) vm.runInNewContext(code("data/korean-lesson-"+i+".js"),{window});
  for (const file of ["data/korean-sc2.js","data/korean-speaking.js"]) vm.runInNewContext(code(file),{window});
  const list = window.KOREAN_SPEAKING;
  assert.equal(list.length,32);
  list.forEach((l,i) => {
    assert.equal(l.id, (i<16?"SC1-":"SC2-")+(i%16+1));
    assert.equal(typeof l.goal,"string");
    assert.ok(l.words.length && l.grammar.length && l.topic);
    for (const line of [l.question,l.sample]) {
      assert.match(line.text,/[가-힣]/);
      assert.ok(line.romanization && line.meaning);
    }
  });
  const document = {readyState:"loading",querySelector:()=>null,addEventListener(){}};
  vm.runInNewContext(code("ai-chat.js").replace("if (document.readyState","window.find = findCourseEntries; if (document.readyState"),{window,document});
  assert.match(window.find("엄마","ko",1)[0].text,/엄마/);
  assert.match(window.find("SC2 bài 12","ko",1)[0].source,/SC2 · Bài 12 ·/);
});

function setup(getUserMedia) {
  const window = {};
  const document = {addEventListener(){}};
  const elements = {};
  const $ = id => elements[id] ||= {pause(){},removeAttribute(){},lastChild:{}};
  vm.runInNewContext(code("study-recorder.js"),{window,document,navigator:{mediaDevices:{getUserMedia}}});
  return {recorder:window.createStudyRecorder($,"ko-KR"),$};
}
test("Late mic permission releases all tracks when leaving a question",async()=>{
  let stopped = 0;
  const {recorder,$} = setup(async()=>({getTracks:()=>[{stop:()=>stopped++}]}));
  const request = $("record").onclick();
  recorder.reset();
  await request;
  assert.equal(stopped,1);
  assert.equal(recorder.hasClip,false);
  assert.equal($("send").disabled,false);
});
test("Mic denial still allows typed responses", async()=>{
  const {$,recorder} = setup(async()=>{throw Error("denied")});
  await $("record").onclick();
  assert.match($("status").textContent,/gõ câu/);
  assert.equal($("send").disabled,false);
  assert.equal(await recorder.audio(),null);
});
