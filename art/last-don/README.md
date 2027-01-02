# The art of Last Don

Almost everything is made by the scripts in this folder with Blender, so it can be changed and made again.

| What | From | Licence |
| --- | --- | --- |
| The soldiers' body and skeleton | [MakeHuman](https://github.com/makehumancommunity/makehuman) base mesh, body shapes and weights | CC0 1.0: free for any use, also commercial |
| The skin photo behind Apex's face | MakeHuman's own system skins, 512 pixels, with our own fine detail on top | CC0 1.0 |
| Walking, running, crouch-walking and falling | Carnegie Mellon University motion capture database, mocap.cs.cmu.edu, recordings 07_01, 09_01, 136_09 and 90_18, put onto our skeleton | Free to use in products, also commercial; the recordings may not be sold as recordings. They ask for this credit: "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217." |
| Apex's face, hair, uniform, gear and still poses; the rifle ("Libeccio"); the street, clock tower, jeeps, boats, old town, sky and light; every texture; all sounds | Original, made for MorphPad | Ours |
| Title picture, and the portraits of Ghost, Doc, Anvil, Shadow, Fuse and Vortex | Pictures supplied by the owner of MorphPad (`docs/screens/`). Other companies' logos were painted out. | Supplied by the owner |

No real brands, weapons, uniforms or places are copied. Phantom has no portrait: the mask in the concept picture is too close to a known character.

## Making it again

The scripts work in `/tmp/art`. Needs Python 3.13 with `pip install bpy numpy scipy pillow opencv-python-headless OpenEXR`.

1. Copy this folder to `/tmp/art/src`, make `/tmp/art/out`, fetch MakeHuman's `data` folder into `/tmp/art/mh`, and the recordings (`una-dinosauria/cmu-mocap` on GitHub) into `/tmp/art/cmu`.
2. Rifle: `exportw.py`. Apex: `apex.py`, `apex_bake.py`, then `apex_export.py` (about 15 minutes).
3. Textures: `tiles.py`, then `paint.py`.
4. Street and light: `bakeh2.py 0.7` (about 30 minutes; the light is worked out once here, so the phone does not have to).
5. Old town and sky: `shore.py 4096 40`, then `storm.py`.
6. `bash art/last-don/ship.sh` from the repository shrinks everything into `src/games/last-don/assets/`.
