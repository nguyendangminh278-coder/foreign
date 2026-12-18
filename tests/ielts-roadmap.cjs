const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm");
const fs=require("node:fs");
const {dateAt,validate,stats}=require("../ielts-roadmap.js");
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
  await assert.rejects(store.save("note_4/extra","bad"));
  const pending=store.read();
  auth.currentUser={uid:"other"};
  watch({val:()=>"wrong account"});
  assert.equal(observed,undefined);
  await assert.rejects(pending);
  await assert.rejects(store.save("note_4","wrong"));
  await assert.rejects(profile.roadmap());
});
