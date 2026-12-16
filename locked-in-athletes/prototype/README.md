# Prototype test clip

`locked-in-test-clip.mp4`: 15 s, 1080x1920, 30 fps, silent. Tests the caption/tag/chip/pip system and pacing
from `../playbook.md` on a placeholder 3D mannequin. Script: the "First touch, Part 1" sample (hook, problem,
fix 1 of 3, locked teaser). Drill 2 and the book pitch are not in this cut.

Placeholder character: capsule mannequin, not the final look. Fonts: Barlow Condensed and JetBrains Mono (OFL).
Renderer: three.js (MIT) in headless Chromium, frames joined with ffmpeg.

## Re-render

```
npm i three @fontsource/barlow-condensed @fontsource/jetbrains-mono   # in a scratch folder containing src/
mkdir fonts && cp node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-{600,800}-normal.woff2 \
  node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-{500,700}-normal.woff2 fonts/
python3 -m http.server 8765 &                     # serve the folder
node src/render.js range 0 450 frames             # needs playwright
ffmpeg -framerate 30 -i frames/f_%04d.jpg -c:v libx264 -crf 18 -pix_fmt yuv420p out.mp4
```
Captions, timings, chips and cameras are in `src/index.html` (`cues`, `chips`, `camAt`, `stateAt`).
