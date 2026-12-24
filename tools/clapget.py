import os,sys; os.environ["HF_HOME"]="/tmp/sfx/hf"
from huggingface_hub import HfApi, snapshot_download
r="laion/clap-htsat-unfused"; i=HfApi().model_info(r,files_metadata=True)
print([(s.rfilename,round((s.size or 0)/1e6)) for s in i.siblings], i.cardData.get("license") if i.cardData else None)
st=[s.rfilename for s in i.siblings]; pick="model.safetensors" if "model.safetensors" in st else "pytorch_model.bin"
p=snapshot_download(r,allow_patterns=["*.json","*.txt",pick]); print("DONE",p)
