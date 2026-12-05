/* Original procedural BGM sketches for Bakuretsu Shogi. Writes 16-bit PCM WAV loops. */
const fs = require('fs'), path = require('path');
const SR = 22050, BPM = 112, BEAT = 60 / BPM, BARS = 8, DUR = BEAT * 4 * BARS;
const tracks = [
  { id: 'cool', bpm: 126, root: 146.83, mode: [0,1,5,7,8], mood: '勝負の火花', energy: 1 },
  { id: 'calm', bpm: 76, root: 130.81, mode: [0,2,3,7,8], mood: '墨の静寂', energy: .56 },
  { id: 'hype', bpm: 150, root: 146.83, mode: [0,2,5,7,9], mood: '爆裂祭囃子', energy: 1.12 }
];
function writeWav(file, data) {
  const pcm = Buffer.alloc(data.length * 2);
  for (let i=0;i<data.length;i++) pcm.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(data[i]*32767))),i*2);
  const h=Buffer.alloc(44); h.write('RIFF',0); h.writeUInt32LE(36+pcm.length,4); h.write('WAVE',8); h.write('fmt ',12); h.writeUInt32LE(16,16); h.writeUInt16LE(1,20); h.writeUInt16LE(1,22); h.writeUInt32LE(SR,24); h.writeUInt32LE(SR*2,28); h.writeUInt16LE(2,32); h.writeUInt16LE(16,34); h.write('data',36); h.writeUInt32LE(pcm.length,40);
  fs.writeFileSync(file,Buffer.concat([h,pcm]));
}
function render(song) {
  const beat=60/song.bpm, duration=beat*4*BARS, n=Math.ceil(duration*SR), out=new Float32Array(n), scale=song.mode, base=song.root;
  const hz=d=>base*Math.pow(2,(scale[((d%5)+5)%5]+12*Math.floor(d/5))/12);
  function note(t,d,len,kind='koto',amp=.15,pan=0) {
    const f=hz(d), start=Math.max(0,Math.floor(t*SR)), end=Math.min(n,Math.ceil((t+len)*SR));
    for(let i=start;i<end;i++) { const x=(i-start)/SR, u=x/len; let e;
      if(kind==='shami') e=Math.exp(-x*10)*(1-u)*.8; else if(kind==='bell') e=Math.exp(-x*3)*(1-u)*.8; else e=Math.exp(-x*4)*(1-u)*.85;
      const a=2*Math.PI*f*x, v=kind==='shami' ? Math.sin(a)+.48*Math.sin(2.01*a)+.24*Math.sin(3.98*a)+.1*Math.sin(6*a) : kind==='bell' ? Math.sin(a)+.55*Math.sin(2.7*a)+.27*Math.sin(4.1*a) : Math.sin(a)+.22*Math.sin(2*a)+.08*Math.sin(3*a);
      out[i]+=amp*e*v;
    }
  }
  function drum(t,big=false) { const start=Math.floor(t*SR), len=Math.floor(.34*SR); for(let j=0;j<len&&start+j<n;j++){const x=j/SR, i=start+j; out[i]+=(big?.32:.22)*Math.sin(2*Math.PI*(big?92:128)*Math.exp(-x*8)*x)*Math.exp(-x*(big?7:11)) + (Math.random()-.5)*Math.exp(-x*45)*(big?.14:.08); } }
  function tick(t,amp=.045) { const start=Math.floor(t*SR), len=Math.floor(.045*SR); let z=0; for(let j=0;j<len&&start+j<n;j++){z=(Math.random()-.5)+.72*z; out[start+j]+=z*amp*Math.exp(-j/SR*65);} }
  for(let bar=0;bar<BARS;bar++) for(let b=0;b<4;b++) {
    const t=(bar*4+b)*beat, variant=bar%4;
    if(song.id==='cool') { if(b===0||b===2) drum(t,b===0); if(b===1||b===3) tick(t,.055); if(b===0||b===2) note(t, [0,3,1,4][variant],.45,'shami',.24); if(b===1) note(t+beat*.5,[3,5,4,7][variant],.34,'koto',.13); if(b===3) note(t+beat*.5,[2,1,5,3][variant],.4,'shami',.19); if(bar>=3) note(t,[7,5,8,10][(bar+b)%4],.5,'bell',.09); }
    if(song.id==='calm') { if(b===0) { [[0,2,3],[1,4,7],[0,3,5],[2,5,7]][variant].forEach(d=>note(t,d,beat*3.4,'bell',.065)); } if(b===0||b===2) note(t,[0,2,3,5][variant],2.2,'koto',.18); if(b===1||b===3) note(t+beat*.35,[4,5,7,2][(bar+b)%4],1.35,'koto',.11); if(bar>1&&b===2) note(t,[7,8,5,10][bar%4],.8,'bell',.07); }
    if(song.id==='hype') { drum(t,b===0||b===2); tick(t+beat*.5,.07); if(b%2) tick(t,.055); if(b===0) note(t-0.005,[0,0,3,4,0,2,1,4][bar],.28,'shami',.24); note(t+beat*.5,[0,2,4,5,7,5,4,2][(bar*2+b)%8],.34,'koto',.14); if(bar>=2&&b===3) note(t+beat*.5,[7,9,10,12][bar%4],.24,'bell',.11); }
  }
  // gentle crossfade at the loop seam
  const fade=Math.floor(SR*.045); for(let i=0;i<fade;i++){const k=i/fade; out[i]*=k; out[n-fade+i]*=(1-k);}
  let peak=0; for(const x of out) peak=Math.max(peak,Math.abs(x)); const gain=.88/Math.max(.001,peak); for(let i=0;i<n;i++) out[i]*=gain;
  return out;
}
const dir=path.join(__dirname,'..','audio'); fs.mkdirSync(dir,{recursive:true});
for(const s of tracks) { const data=render(s); writeWav(path.join(dir,`bgm_${s.id}.wav`),data); console.log(`${s.id}: ${s.mood} ${s.bpm} BPM, ${data.length/SR.toFixed?.(0)}`); }
