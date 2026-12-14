"""Train the tiny browser speech gate, not an ASR/translation model.

Run from the repository root with numpy 2.2.6 and onnxruntime 1.22.1.
Inputs in tmp/ko-live-training: first 44,040,192 bytes of each FLEURS
data/{ko_kr,vi_vn}/audio/train.tar.gz as {lang}.tgz, and the official
silero_vad_16k_op15.onnx (see docs/korean-live.md). Prints weights.
"""
import json
import os
import sys
import tarfile
import zlib
from io import BytesIO
from pathlib import Path

root = Path("tmp/ko-live-training")
sys.path.insert(0, str(root / "lib"))
os.environ["OPENBLAS_NUM_THREADS"] = "1"
import numpy as np
import onnxruntime as ort

opts = ort.SessionOptions()
opts.intra_op_num_threads = opts.inter_op_num_threads = 1
model = ort.InferenceSession(str(root / "silero_vad_16k_op15.onnx"), opts, providers=["CPUExecutionProvider"])
rng = np.random.default_rng(103)
lags = [1, 2, 4, 8, 16, 32, 48, 64, 80, 96, 128]

def recordings(lang):
    raw = zlib.decompressobj(31).decompress((root / (lang + ".tgz")).read_bytes())
    with tarfile.open(fileobj=BytesIO(raw),mode="r:") as tar:
        for entry in tar:
            if entry.offset_data + entry.size > len(raw):
                break
            if not entry.name.endswith(".wav"):
                continue
            b = tar.extractfile(entry).read()
            assert b[20:24] == b"\x03\x00\x01\x00" and int.from_bytes(b[24:28],"little")==16000
            n = b.index(b"data") + 8
            yield np.frombuffer(b, "<f4", count=int.from_bytes(b[n-4:n],"little")//4, offset=n)

def teacher(x):
    state = np.zeros((2,1,128),"f")
    padded = np.pad(x, (64,0))
    for i in range(0,len(x),512):
        p,state=model.run(None,{"input":padded[None,i:i+576],"sr":np.array(16000,"int64"),"state":state})
        yield float(p[0,0])

def features(x):
    frames = x.reshape(-1,512).astype(float)
    energy = np.sum(frames**2,axis=1)
    cols = [np.log10(energy/512+1e-10)]
    for lag in lags:
        cols.append(np.sum(frames[:,:-lag]*frames[:,lag:],axis=1)/(energy+1e-10))
    f = np.stack(cols,axis=1)
    smooth = f.copy()
    for i in range(1,len(f)):
        smooth[i] = .8*smooth[i-1]+.2*f[i]
    return np.c_[f, smooth, abs(f-smooth)]

train,valid=[],[]
for lang in ["ko_kr","vi_vn"]:
    for i,a in enumerate(recordings(lang)):
        x = np.pad(a[:len(a)//512*512],(16384,16384)).astype("f")
        x *= .05 / max(float(np.std(x)),.0001)
        y = np.array(list(teacher(x)))
        # Various playback volumes and additive noise; labels come from the clean reference.
        for amp in [.07,.7,2.]:
            noise = rng.normal(0,10**rng.uniform(-5,-2.4),len(x))
            if i%2:
                noise[1:] += .6*noise[:-1]
            noisy = amp*x+noise
            (valid if i%5==0 else train).append((features(noisy),y,lang,i))
    print(lang,i+1,"recordings")
X = np.vstack([x for x,*_ in train])
Y = np.concatenate([y for _,y,*_ in train])[:,None]
mean,std=X.mean(0),X.std(0)+.0001
X=(X-mean)/std
w=rng.normal(0,.13,(X.shape[1],16))
b=np.zeros(16)
v=rng.normal(0,.1,(16,1))
c=np.zeros(1)
params=[w,b,v,c]
first=[np.zeros_like(p) for p in params]
second=[np.zeros_like(p) for p in params]
step=0
def forward(x):
    h=np.tanh(x@w+b)
    return h,1/(1+np.exp(-(h@v+c)))
for epoch in range(10):
    indices=rng.permutation(len(X))
    for i in range(0,len(indices),512):
        ix=indices[i:i+512]
        x=X[ix]
        h,p=forward(x)
        d=(p-Y[ix])/len(ix)
        dh=(d@v.T)*(1-h*h)
        step+=1
        for param,m,r,g in zip(params,first,second,[x.T@dh,dh.sum(0),h.T@d,d.sum(0)]):
            m*=.9
            m+=.1*g
            r*=.999
            r+=.001*g*g
            param-=.003*(m/(1-.9**step))/(np.sqrt(r/(1-.999**step))+.0000001)
print("train/validation recordings",*[len({(l,i) for x,y,l,i in split}) for split in (train,valid)])
for lang in ["ko_kr","vi_vn"]:
    x=np.vstack([a for a,y,l,i in valid if l==lang])
    y=np.concatenate([y for a,y,l,i in valid if l==lang])>=.5
    print(lang,len(y),"frames")
    score=forward((x-mean)/std)[1][:,0]
    for method,hit in [("energy",x[:,0]>np.log10(.005**2)),*[(t,score>=t) for t in [.5,.7,.8,.85,.9,.95]]]:
        print(method,"recall",round(hit[y].mean(),4),"false positive",round(hit[~y].mean(),4))
if "--dev" in sys.argv:
    # Independent audio split. Alternate languages; never update model weights.
    rng = np.random.default_rng(9)
    for lang in ["ko_kr","vi_vn"]:
        predictions=[]
        for j,a in enumerate(recordings(lang+"-dev")):
            x=np.pad(a[:len(a)//512*512],(16384,16384)).astype("f")
            x*=.05/max(float(np.std(x)),.0001)
            y=np.array(list(teacher(x)))>=.5
            for amp in [.07,.7,2.]:
                f=features(x*amp+rng.normal(0,10**rng.uniform(-5,-2.4),len(x)))
                predictions.append(np.c_[y,f[:,0]>np.log10(.005**2),forward((f-mean)/std)[1][:,0]>=.8])
        y,old,new=np.vstack(predictions).T
        print(lang,j+1,"dev recordings",len(y),"frames")
        for method,hit in [("energy",old),("trained",new)]:
            print(method,"recall",round(hit[y].mean(),4),"false positive",round(hit[~y].mean(),4))
# Fold normalization into the first layer for inference on the audio thread.
weights=dict(lags=lags,w=w/std[:,None],b=b-(mean/std)@w,v=v[:,0],c=c[0])
print(json.dumps({k:np.round(t,7).tolist() for k,t in weights.items()},separators=(",",":")))
