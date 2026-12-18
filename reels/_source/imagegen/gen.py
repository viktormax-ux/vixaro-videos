"""Generate stills with RealVisXL V5.0 Lightning on CPU (bf16).
usage: python gen.py jobs.json outdir [only_name]
jobs.json: [{"name":..., "prompt":..., "seeds":[...], "w":768, "h":1344, "steps":6, "cfg":1.5}]
"""
import json, sys, time, os
import torch
from diffusers import StableDiffusionXLPipeline, DPMSolverMultistepScheduler

torch.set_num_threads(os.cpu_count())
# local copy of huggingface.co/SG161222/RealVisXL_V5.0_Lightning (fp16 files), path via REALVIS
MODEL = os.environ.get('REALVIS', os.path.join(os.path.dirname(__file__), '..', 'models', 'realvis'))
NEG = ("(octane render, render, drawing, anime, cartoon, illustration, bad photo:1.3), (worst quality, low quality, blurry:1.2), "
       "(bad anatomy, bad proportions, extra limbs, extra legs, missing limbs:1.2), (deformed face, ugly face, bad face), "
       "(deformed hands, bad hands, fused fingers), text, watermark, logo, letters, numbers, signature, morbid, mutation, disfigured")

jobs = json.load(open(sys.argv[1])); out = sys.argv[2]; only = sys.argv[3] if len(sys.argv) > 3 else None
os.makedirs(out, exist_ok=True)
pipe = StableDiffusionXLPipeline.from_pretrained(MODEL, torch_dtype=torch.bfloat16, variant='fp16', use_safetensors=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, algorithm_type='sde-dpmsolver++', use_karras_sigmas=True)
pipe.set_progress_bar_config(disable=True)
for j in jobs:
    if only and j['name'] not in only.split(','):
        continue
    for seed in j['seeds']:
        path = f"{out}/{j['name']}_{seed}.png"
        if os.path.exists(path):
            continue
        t0 = time.time()
        g = torch.Generator('cpu').manual_seed(seed)
        with torch.inference_mode():
            img = pipe(prompt=j['prompt'], negative_prompt=j.get('neg', NEG), width=j.get('w', 768), height=j.get('h', 1344),
                       num_inference_steps=j.get('steps', 6), guidance_scale=j.get('cfg', 1.5), generator=g).images[0]
        img.save(path)
        print(f"{path} {time.time() - t0:.0f}s", flush=True)
