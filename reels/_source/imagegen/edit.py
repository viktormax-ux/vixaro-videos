"""Outpaint headroom / inpaint logo areas with RealVisXL Lightning (CPU, bf16).
usage:
  python edit.py out  src.png dst.png scale seed "prompt"        # shrink to `scale`, anchor bottom-centre, fill the rest
  python edit.py fix  src.png dst.png seed "x0,y0,x1,y1;..." "prompt" [strength]   # repaint boxes
"""
import sys, os, time
import numpy as np, torch
from PIL import Image, ImageFilter, ImageDraw
from diffusers import StableDiffusionXLInpaintPipeline, DPMSolverMultistepScheduler

torch.set_num_threads(os.cpu_count())
# local copy of huggingface.co/SG161222/RealVisXL_V5.0_Lightning (fp16 files), path via REALVIS
MODEL = os.environ.get('REALVIS', os.path.join(os.path.dirname(__file__), '..', 'models', 'realvis'))
NEG = ("stripes, logo, badge, crest, emblem, brand, numbers, text, letters, watermark, (cartoon, render, illustration:1.3), "
       "(bad anatomy, extra limbs:1.2), blurry, frame, border, seam")
mode, src, dst = sys.argv[1], sys.argv[2], sys.argv[3]
pipe = StableDiffusionXLInpaintPipeline.from_pretrained(MODEL, torch_dtype=torch.bfloat16, variant='fp16', use_safetensors=True)
pipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config, algorithm_type='sde-dpmsolver++', use_karras_sigmas=True)
pipe.set_progress_bar_config(disable=True)
im = Image.open(src).convert('RGB'); W, H = im.size
if mode == 'out':
    sc, seed, prompt = float(sys.argv[4]), int(sys.argv[5]), sys.argv[6]
    w, h = round(W * sc / 8) * 8, round(H * sc / 8) * 8
    small = im.resize((w, h), Image.LANCZOS)
    x0, y0 = (W - w) // 2, H - h
    # start the empty area from a blurred stretch of the photo so colours and light carry over
    canvas = im.resize((W, H)).filter(ImageFilter.GaussianBlur(40))
    canvas.paste(small, (x0, y0))
    mask = Image.new('L', (W, H), 255); ImageDraw.Draw(mask).rectangle([x0 + 20, y0 + 20, x0 + w - 21, H], fill=0)
    mask = mask.filter(ImageFilter.GaussianBlur(10))
    strength = 1.0
else:
    seed, boxes, prompt = int(sys.argv[4]), sys.argv[5], sys.argv[6]
    strength = float(sys.argv[7]) if len(sys.argv) > 7 else 0.75
    canvas = im.copy()
    mask = Image.new('L', (W, H), 0); d = ImageDraw.Draw(mask)
    for b in boxes.split(';'):
        x0, y0, x1, y1 = [int(v) for v in b.split(',')]
        d.rectangle([x0, y0, x1, y1], fill=255)
        if mode == 'fill':  # paint the box with the fabric colour around it first, so the model only adds texture
            ring = np.asarray(im.crop((x0 - 12, y0 - 12, x1 + 12, y1 + 12)), dtype=np.float32)
            border = np.concatenate([ring[:8].reshape(-1, 3), ring[-8:].reshape(-1, 3), ring[:, :8].reshape(-1, 3), ring[:, -8:].reshape(-1, 3)])
            canvas.paste(tuple(int(v) for v in np.median(border, 0)), (x0, y0, x1, y1))
    if mode == 'fill':
        canvas = Image.composite(canvas.filter(ImageFilter.GaussianBlur(6)), canvas, mask)
    mask = mask.filter(ImageFilter.GaussianBlur(3))
t0 = time.time()
g = torch.Generator('cpu').manual_seed(seed)
with torch.inference_mode():
    res = pipe(prompt=prompt, negative_prompt=NEG, image=canvas, mask_image=mask, width=W, height=H, strength=strength,
               num_inference_steps=8 if strength < 1 else 6, guidance_scale=2.0, generator=g).images[0]
# keep the untouched pixels exactly: blend the result back through the mask
m = np.asarray(mask, dtype=np.float32)[..., None] / 255
out = np.asarray(res, dtype=np.float32) * m + np.asarray(canvas, dtype=np.float32) * (1 - m)
Image.fromarray(out.clip(0, 255).astype(np.uint8)).save(dst)
print(dst, f'{time.time() - t0:.0f}s')
