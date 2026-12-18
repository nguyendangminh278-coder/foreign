// Local integration test: feed alternating real recordings to the exact browser worklet.
// Only compressed FLEURS dev archive prefixes are needed; no audio leaves this process.
const fs=require("node:fs");
const vm=require("node:vm");
const zlib=require("node:zlib");
const assert=require("node:assert/strict");
function load(lang) {
  const tar=zlib.gunzipSync(fs.readFileSync("tmp/ko-live-training/"+lang+"-dev.tgz"),{finishFlush:zlib.constants.Z_SYNC_FLUSH});
  const files=[];
  for(let i=0;i+512<tar.length;){
    const size=parseInt(tar.toString("ascii",i+124,i+136),8);
    if (!Number.isFinite(size)||i+512+size>tar.length) break;
    const wav=tar.subarray(i+512,i+512+size);
    i+=512+Math.ceil(size/512)*512;
    if (wav.toString("ascii",0,4)!=="RIFF") continue;
    assert.equal(wav.readUInt32LE(24),16000);
    assert.equal(wav.readUInt16LE(20),3);
    const data=wav.indexOf("data");
    files.push(Float32Array.from({length:wav.readUInt32LE(data+4)/4},(_,i)=>wav.readFloatLE(data+8+4*i)));
  }
  return files;
}
let processor;
const clips=[];
const realtime=process.argv.includes("--realtime");
const ctx={sampleRate:16000,currentTime:0,AudioWorkletProcessor:class {
  port={postMessage:m=>{
    if(m.pcm)clips.push([m.at,m.at+m.pcm.length/16000]);
    if(m.commit)clips.push([m.at,m.end]);
  }};
},registerProcessor:(_,C)=>{processor=new C({processorOptions:{realtime}});}};
vm.runInNewContext(fs.readFileSync("korean-live-worklet.js","utf8"),ctx);
function feed(a){
  for(let i=0;i<a.length;i+=128){
    processor.process([[a.subarray(i,i+128)]]);
    ctx.currentTime+=Math.min(128,a.length-i)/16000;
  }
}
const ko=load("ko_kr"),vi=load("vi_vn"), spans=[];
for(let i=0;i<Math.max(ko.length,vi.length);i++) {
  for(const a of [ko[i],vi[i]]){
    if(!a) continue;
    const t=ctx.currentTime;
    feed(a);
    spans.push([t,ctx.currentTime]);
    feed(new Float32Array(i%2?12800:3200));
  }
}
feed(new Float32Array(32000));
const heard=spans.filter(([s,e])=>clips.some(([a,b])=>Math.min(b,e)-Math.max(a,s)>.5));
console.log({ko:ko.length,vi:vi.length,segments:clips.length,heard:heard.length});
assert.ok(ko.length && vi.length);
assert.equal(heard.length,spans.length);
