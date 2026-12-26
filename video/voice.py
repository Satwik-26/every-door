# Free, natural voice: Chatterbox Turbo (MIT) on this machine. Speaks with the sample voice that ships with the model.
import sys, json, time, numpy as np, onnxruntime as ort, librosa, soundfile as sf
from transformers import AutoTokenizer
from huggingface_hub import hf_hub_download as get
M="ResembleAI/chatterbox-turbo-ONNX"; SR=24000
def ses(n):
    p=get(M,f"onnx/{n}.onnx"); get(M,f"onnx/{n}.onnx_data"); return ort.InferenceSession(p,providers=["CPUExecutionProvider"])
class Voice:
    def __init__(s,ref):
        s.emb,s.lm,s.dec=ses("embed_tokens"),ses("language_model"),ses("conditional_decoder"); s.tok=AutoTokenizer.from_pretrained(M)
        a,_=librosa.load(ref,sr=SR); s.cond=ses("speech_encoder").run(None,{"audio_values":a[None,:].astype(np.float32)})
    def say(s,text,seed=0,temp=0.8,top_p=0.95,top_k=1000,pen=1.2):
        r=np.random.default_rng(seed); ids=s.tok(text,return_tensors="np")["input_ids"].astype(np.int64); out=[6561]; ce,pt,se,sfe=s.cond
        past={i.name:np.zeros([1,16,0,64],np.float32) for i in s.lm.get_inputs() if "past_key_values" in i.name}; n=0
        for i in range(700):
            e=s.emb.run(None,{"input_ids":ids})[0]
            if i==0: e=np.concatenate((ce,e),1)
            L=e.shape[1]; n+=L
            lg,*pr=s.lm.run(None,dict(inputs_embeds=e,attention_mask=np.ones((1,n),np.int64),position_ids=np.arange(n-L,n,dtype=np.int64)[None],**past)); past=dict(zip(past,pr))
            z=lg[0,-1].astype(np.float64); u=np.array(sorted(set(out))); z[u]=np.where(z[u]<0,z[u]*pen,z[u]/pen); z/=temp
            o=np.argsort(-z)[:top_k]; p=np.exp(z[o]-z[o[0]]); p/=p.sum(); k=int(np.searchsorted(np.cumsum(p),top_p))+1; p=p[:k]/p[:k].sum(); t=int(r.choice(o[:k],p=p))
            if t==6562: break
            out.append(t); ids=np.array([[t]],np.int64)
        sp=np.concatenate([pt,np.array([out[1:]+[4299]*3],np.int64)],1)
        w=s.dec.run(None,dict(speech_tokens=sp,speaker_embeddings=se,speaker_features=sfe))[0].squeeze(0); return w
if __name__=="__main__":  # python voice.py <lines.json> <folder> <part> <parts>
    lines=json.load(open(sys.argv[1])); d,k,n=sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); v=Voice(get("onnx-community/chatterbox-ONNX","default_voice.wav")); L={}
    for key,text in list(lines.items())[k::n]:
        w=librosa.effects.trim(v.say(text,3),top_db=38)[0]; sf.write(f"{d}/{key}.wav",w,SR); L[key]=len(w)/SR
    json.dump(L,open(f"{d}/part{k}.json","w"))
