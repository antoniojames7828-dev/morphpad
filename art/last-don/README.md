# The art of Last Don

Everything is made by the scripts in this folder with Blender, so it can be changed and made again.

| What | From | Licence |
| --- | --- | --- |
| The soldier's body and skeleton | [MakeHuman](https://github.com/makehumancommunity/makehuman) base mesh, body shapes and weights | CC0 1.0, released by its makers in September 2020: free for any use, also commercial |
| His uniform, gear and pose; the rifle ("Libeccio"); the harbour, boat and far shore; every texture; all sounds | Original, made for MorphPad | Ours |

No real brands, weapons, uniforms or places are copied.

## Making it again

The scripts work in `/tmp/art`. Needs Python 3.13 with `pip install bpy numpy scipy pillow opencv-python-headless`.

1. Copy this folder to `/tmp/art/src`, make `/tmp/art/out`, and fetch MakeHuman's `data` folder into `/tmp/art/mh`.
2. Soldier and rifle: `dress.py`, `soldier.py`, then `exportw.py` (about 7 minutes).
3. Harbour: `tiles.py`, `paint.py`, `bakeh.py 0.9`, then `exporth.py` (about 7 minutes; the light is worked out once here, so the phone does not have to).
4. `bash art/last-don/ship.sh` from the repository shrinks everything into `src/games/last-don/assets/`.
