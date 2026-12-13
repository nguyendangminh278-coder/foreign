const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

test("Speaking forecast keeps all questions and card associations", () => {
  const window = {};
  vm.runInNewContext(fs.readFileSync("data/ielts-speaking.js", "utf8"), {window});
  const {topics, cards} = window.IELTS_SPEAKING;
  assert.equal(topics.length, 38);
  assert.equal(cards.length, 51);
  for (const item of [...topics, ...cards]) {
    assert.ok(item.title && item.group);
    assert.equal(item.questions.length, cards.includes(item) ? 6 : 4);
    assert.ok(item.questions.every(q => q.trim().length > 0));
    if (cards.includes(item)) assert.equal(item.cues.length, 4);
  }
});

test("Speaking sends audio only by request, omits chat state and uses browser-safe headers", async () => {
  const window = {isSecureContext:true};
  const document = {readyState:"loading", querySelector:()=>null, addEventListener:()=>{}};
  let last;
  const fetch = async (url, opts) => {
    last = JSON.parse(opts.body);
    assert.equal(url, "https://generativelanguage.googleapis.com/v1beta/interactions");
    assert.equal(opts.headers["Api-Revision"], undefined);
    assert.equal(opts.headers["x-goog-api-key"], "test-only");
    assert.equal(last.store, false);
    assert.equal(last.previous_interaction_id, undefined);
    return {ok:true, json:async()=>({outputs:[{type:"text",text:"NEXT: Why?"}]})};
  };
  const code = fs.readFileSync("ai-chat.js", "utf8").replace("if (document.readyState", "window.testState = state; if (document.readyState");
  vm.runInNewContext(code, {window,document,fetch,location:{protocol:"https:"}});
  const coach = window.speakingCoach;
  await assert.rejects(coach.review({}), /nhập khóa/);
  Object.assign(window.testState, {authBusy:false,apiKey:"test-only",previousInteractionId:"private-chat"});
  assert.equal(await coach.review({prompt:"What?", answer:"A book."}), "NEXT: Why?");
  assert.equal(last.input.length, 1);
  await coach.review({prompt:"What?", answer:"", audio:"UklGRg=="});
  assert.equal(last.input[1].mime_type,"audio/wav");
  assert.equal(last.input[1].data,"UklGRg==");
});
