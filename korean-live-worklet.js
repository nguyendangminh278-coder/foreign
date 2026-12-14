// Capture mono audio without playing the meeting back or relying on tab timers.
class KoreanSpeech extends AudioWorkletProcessor {
  constructor() {
    super();
    this.pending = [];
    this.phase = this.sum = this.count = 0;
    this.frames = [];
    this.talking = this.quiet = this.loud = 0;
    this.level = this.clock = 0;
  }
  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (let i=0; i<input.length; i++) {
      this.sum += input[i];
      this.count++;
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      this.pending.push(this.sum/this.count);
      this.count = this.sum = 0;
      if (this.pending.length === 320) {
        this.frame(Float32Array.from(this.pending));
        this.pending.length = 0;
      }
    }
    return true;
  }
  // 20 ms frames. Keep 240 ms before speech and split at natural pauses.
  frame(samples) {
    let power = 0;
    for (const v of samples) power += v*v;
    const rms = Math.sqrt(power/samples.length);
    this.level = Math.max(this.level,rms);
    if (++this.clock % 10 === 0) {
      this.port.postMessage({level:this.level});
      this.level = 0;
    }
    this.frames.push(samples);
    if (rms > 0.005) {
      this.loud++;
      this.quiet = 0;
    } else {
      this.quiet++;
      if (!this.talking) this.loud = 0;
    }
    if (!this.talking && this.loud < 2) {
      if (this.frames.length>12) this.frames.shift();
      return;
    }
    this.talking++;
    if (this.quiet<26 && this.talking<375) return;
    if (this.loud>=5) {
      const pcm = new Float32Array(this.frames.length*320);
      this.frames.forEach((f,i)=>pcm.set(f,i*320));
      this.port.postMessage({pcm,at:Math.max(0,currentTime-this.frames.length*0.02)},[pcm.buffer]);
    }
    this.frames.length=0;
    this.talking=this.quiet=this.loud=0;
  }
}
registerProcessor("korean-speech",KoreanSpeech);
