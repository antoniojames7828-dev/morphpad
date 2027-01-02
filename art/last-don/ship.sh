# Compress everything into the game folder
cd "$(git rev-parse --show-toplevel)"; A=src/games/last-don/assets; O=/tmp/art/out
for k in harbour soldier weapon; do node art/pack.mjs $O/$k.glb $A/$k.glb; done
cp $O/harbour_light.webp $O/coast.webp $O/clouds.webp $O/harbour.json $O/t_puddles.png $O/t_ripples.png $O/t_water.webp $A/; for k in plaster stone paving wood metal soft; do cp $O/t_$k.webp $O/t_${k}_n.webp $A/; done
cd $A; for f in t_*; do mv $f ${f#t_}; done; du -ch * | tail -1; ls -la | awk '{print $5,$9}'
