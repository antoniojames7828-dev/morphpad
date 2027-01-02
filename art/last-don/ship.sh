#!/usr/bin/env bash
# Shrinks what Blender made in /tmp/art/out into the game's assets. Run from the repository.
set -euo pipefail
out=/tmp/art/out
to=src/games/last-don/assets
for name in apex weapon; do node art/pack.mjs "$out/$name.glb" "$to/$name.glb" | tail -1; done
node art/pack.mjs "$out/harbour.glb" "$to/harbour.glb" 0.001 | tail -1
# The light is softened by less than a dot, so large stones show no steps.
python3 -c "import sys,cv2,numpy as np; from PIL import Image; a=np.array(Image.open(sys.argv[1]).convert('RGB')); Image.fromarray(cv2.GaussianBlur(a,(0,0),.85)).save(sys.argv[2],quality=90,method=6)" "$out/harbour_light.webp" "$to/harbour_light.webp"
cp "$out"/{apex_moves.json,harbour.json,coast.webp,sky.webp} "$to/"
for kind in paving plaster stone wood metal soft; do cp "$out/t_$kind.webp" "$to/$kind.webp"; cp "$out/t_${kind}_n.webp" "$to/${kind}_n.webp"; done
cp "$out/t_puddles.png" "$to/puddles.png"
