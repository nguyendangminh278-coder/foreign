const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const test = require("node:test");
const window = {};
for (const file of ["data/ielts-speaking.js","ielts-lexicon.js"]) vm.runInNewContext(fs.readFileSync(file,"utf8"), {window});
const lex = window.IeltsLexicon;
test("Speaking topic numbers map to the correct prompt in all three parts",()=>{
  assert.equal(new Set(lex.topics.map(t=>t.name)).size,89);
  assert.equal(lex.topicName(2,0),lex.topicName(3,0));
  const rows = lex.parse(JSON.stringify({entries:[
    {word:"nice",meaning:"dễ chịu",level:"A1",topics:[1,38,38,95,-1]},
    {word:"delightful",meaning:"thú vị",level:"B2",topics:[17]},
    {word:"good",meaning:"tốt",level:"A1",topics:[0]},
  ]})," Nice ");
  assert.equal(rows.length,2);
  assert.deepEqual([...rows[0].topics],["Hometown",lex.topicName(2,0)]);
  assert.equal(lex.matches(rows[0],"Hometown","+"),false);
  assert.equal(lex.matches(rows[1],"Travelling","+"),true);
  assert.equal(lex.matches(rows[1],"Hometown","B2"),false);
});
test("Part of speech follows the selected meaning from lookup to review",()=>{
  const [w] = lex.parse(JSON.stringify({entries:[
    {word:"look up",meaning:"tra cứu",pos:"Phrasal verb",level:"B1",topics:[0]},
  ]}),"look up");
  const [saved] = lex.restore(JSON.stringify([lex.grade(w,"easy")]));
  assert.equal(saved.pos,"Cụm động từ");
  assert.ok(lex.matches(saved,lex.topicName(1,0),"B1","Cụm động từ"));
  assert.ok(!lex.matches(saved,"","","Danh từ"));
});
test("Invalid responses cannot silently save a different word",()=>{
  for(const bad of ["oops","null",'{"entries":[]}', '{"entries":[{"word":"oops","level":"B1","meaning":"a"}]}']){
    assert.throws(()=>lex.parse(bad,"good"));
  }
  assert.equal(lex.sample("constructor"),null);
  assert.equal(lex.key("  TAKE   for GRANTED "),"take for granted");
});
test("Demo cards round trip with multiple topics and spaced review progress",()=>{
  const [base,up] = lex.sample("beautiful");
  assert.equal(base.level,"A1");
  assert.equal(up.level,"C1");
  const next = lex.grade(up,"good",100);
  const [saved] = lex.restore(JSON.stringify([next]));
  assert.deepEqual(saved,next);
  assert.equal(next.due,86400100);
  assert.equal(lex.grade(saved,"again",123).due,123);
  assert.equal(lex.grade(saved,"easy",0).due,7*86400000);
});
test("Lookup uses the existing Gemini session without other chat messages",async()=>{
  const document = {readyState:"loading",querySelector:()=>null,addEventListener(){}};
  const fetch = async (_,opts)=>{
    const body = JSON.parse(opts.body);
    assert.equal(body.store,false);
    assert.deepEqual(JSON.parse(body.input[0].text),{term:"wonderful",topics:[[0,"Hometown"]]});
    assert.equal(body.previous_interaction_id,undefined);
    return {ok:true,json:async()=>({output_text:'{"entries":[]}'})};
  };
  const src = fs.readFileSync("ai-chat.js","utf8").replace("if (document.readyState","window.mockState=state; if (document.readyState");
  vm.runInNewContext(src,{document,window,fetch});
  const service=window.englishDictionary;
  assert.equal(service.owner,"guest");
  Object.assign(window.mockState,{authBusy:false});
  await assert.rejects(service.lookup("wonderful",[]),/Đăng nhập/);
  Object.assign(window.mockState,{apiKey:"test",profile:{id:"demo"}});
  assert.equal(service.owner,"demo");
  assert.equal(await service.lookup("wonderful",["Hometown"]),'{"entries":[]}');
});

test("Dictionary can switch models on timeout but never retries a cancelled lookup",async()=>{
  const document = {readyState:"loading",querySelector:()=>null,addEventListener(){}};
  const calls = [];
  const fetch = async (_,opts)=>{
    calls.push(JSON.parse(opts.body).model);
    if (opts.signal.aborted) throw Error("timeout");
    return {ok:true,json:async()=>({output_text:"OK"})};
  };
  const src = fs.readFileSync("ai-chat.js","utf8").replace("if (document.readyState","window.mockState=state; if (document.readyState");
  const fakeSignal = {any:AbortSignal.any,timeout:()=>calls.length ? new AbortController().signal : AbortSignal.abort()};
  vm.runInNewContext(src,{document,window,fetch,AbortSignal:fakeSignal});
  Object.assign(window.mockState,{authBusy:false,apiKey:"test"});
  const query = signal=>window.englishDictionary.lookup("look up",["Work"],signal);
  assert.equal(await query(new AbortController().signal),"OK");
  await assert.rejects(query(AbortSignal.abort()));
  assert.deepEqual(calls,["gemini-4-hydrogen","gemini-3.8-flash"]);
});
