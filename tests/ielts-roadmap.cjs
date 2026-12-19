const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const {dateAt,validate,stats}=require("../ielts-roadmap.js");
const {assign,words}=require("../ielts-assignments.js");
test("Distinct practice papers; review and retest use the same links even on later days",()=>{
  const tasks=Array.from({length:27},(_,i)=>[
    {code:"L01",title:i%3===1?"Part 3/4":"Mock"},
    {code:"L02"},{code:"R01",title:i%3===1?"inference":"Full"},
    {code:"R02"},{code:"M02"}
  ]).flat().map((t,i)=>({...t,day:Math.floor(i/5),minutes:60}));
  const result=assign(tasks);
  for(const skill of ["L01","R01"]){
    const papers=result.filter((a,i)=>tasks[i].code===skill);
    assert.equal(new Set(papers.map(a=>a.paper.url)).size,27);
    assert.ok(papers.every(a=>a.paper.url.startsWith("https://")));
  }
  assert.equal(result[0].paper,result[1].paper);
  assert.deepEqual(result[4].retest,[result[0].paper,result[2].paper]);
  assert.match(result[5].paper.scope,/21–40/);
  assert.match(result[7].paper.scope,/Passage 1/);
  assert.deepEqual(assign([{minutes:0,code:"M03",day:7}]),[{}]);
});
test("Two writing tasks on mock day, review references original, Part 3 follows Part 2",()=>{
  const bank={window:{}};
  vm.runInNewContext(fs.readFileSync("data/ielts-speaking.js","utf8"),bank);
  const tasks=["W02","W03","S01","S01","W02","W03"].map((code,i)=>({
    id:i,day:[0,1,2,3,5,6][i],minutes:60,code,title:["","","Part 2","Part 3","Task 1 + 2",""][i],goal:""
  }));
  const result=assign(tasks,bank.window.IELTS_SPEAKING);
  assert.equal(result[1].writing[0].id,0);
  assert.equal(result[2].speak.index,result[3].speak.index);
  assert.equal(result[3].speak.part,3);
  assert.deepEqual(result[4].writing.map(t=>t.part),[1,2]);
  assert.equal(result[5].writing[0].id,4);
  assert.equal(words(" \n  "),0);
  assert.equal(words("I'm a\nstudent. "),3);
});
test("Date boundaries, rest day, duplicate task codes and week totals",()=>{
  const t={day:0,minutes:60,time:"10:00",title:"Test",note:"Book",goal:"Finish",code:"R01"};
  const p={version:1,start:"2026-12-28",end:"2027-01-03",target:"Test",weeks:[{focus:"Mock",priority:"Read",count:3}],
    tasks:[t,{...t,day:1},{...t,day:3,minutes:0}],groups:{R01:{...t,group:"Reading",reference:"Book"}}};
  assert.equal(dateAt(p.start,4),"2027-01-01");
  assert.ok(validate(p));
  assert.deepEqual(stats(p.tasks.map((t,id)=>({...t,id})),{done_0:true,done_2:true}),{done:1,total:2,percent:50,minutes:120});
  p.tasks[0].day=8;
  assert.equal(validate(p),false);
});
test("Account-only roadmap, independent fields and stale profile isolation",async()=>{
  const window={isSecureContext:true},auth={currentUser:{uid:"first"}};
  for(const f of ["study-ai-config.js","study-google-signin.js"])
    vm.runInNewContext(fs.readFileSync(f,"utf8"),{window,location:{protocol:"https:"}});
  let profile,watch,observed;
  const paths=new Map();
  const sdk={initializeApp:()=>({}),getAuth:()=>auth,setPersistence:async()=>{},
    GoogleAuthProvider:class{setCustomParameters(){}},onAuthStateChanged:(_,fn)=>fn(auth.currentUser)};
  const api={getDatabase:()=>({}),ref:(_,p)=>p,set:async(p,x)=>paths.set(p,x),
    get:async p=>({val:()=>paths.get(p)}),onValue:(p,fn)=>{watch=fn;}};
  await window.StudyGoogleSignIn.connect(p=>profile=p,async()=>sdk,async()=>api);
  const store=await profile.roadmap();
  await store.create({version:1});
  assert.equal((await store.read()).version,1);
  store.subscribe(v=>observed=v);
  await store.save("note_4","test");
  await store.save("done_4",true);
  await store.save("week_0","test");
  assert.equal(paths.get("studyRoadmaps/first/ielts/progress/done_4"),true);
  assert.equal(paths.size,4);
  await store.save("essay2_10","Draft");
  assert.equal(paths.get("studyRoadmaps/first/ielts/progress/essay2_10"),"Draft");
  await assert.rejects(store.save("essay3_10","bad"));
  await assert.rejects(store.save("note_4/extra","bad"));
  const pending=store.read();
  auth.currentUser={uid:"other"};
  watch({val:()=>"wrong account"});
  assert.equal(observed,undefined);
  await assert.rejects(pending);
  await assert.rejects(store.save("note_4","wrong"));
  await assert.rejects(profile.roadmap());
});
