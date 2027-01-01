#!/usr/bin/env bash
set -e
DL="$HOME/storage/downloads"
OUT="www/models"
mkdir -p "$OUT"

echo "Setting up FULL APEX OVERLAND 4x4 (14 real 3D models) from $DL ..."

if [ "$1" = "jeep" ] && [ -f "$DL/jeep_grand_cherokee_summit_2026.glb" ]; then
  cp "$DL/jeep_grand_cherokee_summit_2026.glb" "$OUT/car.glb"
  echo "  [OK] car.glb <- jeep_grand_cherokee_summit_2026.glb"
elif [ -f "$DL/m725_military_ambulance.glb" ]; then
  cp "$DL/m725_military_ambulance.glb" "$OUT/car.glb"
  echo "  [OK] car.glb <- m725_military_ambulance.glb"
fi

[ -f "$DL/tree.glb" ] && cp "$DL/tree.glb" "$OUT/tree.glb" && echo "  [OK] tree.glb"
[ -f "$DL/grass_04.glb" ] && cp "$DL/grass_04.glb" "$OUT/grass.glb" && echo "  [OK] grass.glb"
[ -f "$DL/camping_in_the_mountains.glb" ] && cp "$DL/camping_in_the_mountains.glb" "$OUT/camp.glb" && echo "  [OK] camp.glb"
[ -f "$DL/forest_loner_-_house_model.glb" ] && cp "$DL/forest_loner_-_house_model.glb" "$OUT/house.glb" && echo "  [OK] house.glb"
[ -f "$DL/male_deer_animal_3d_model_free.glb" ] && cp "$DL/male_deer_animal_3d_model_free.glb" "$OUT/deer.glb" && echo "  [OK] deer.glb"
[ -f "$DL/bridge_over_a_river.glb" ] && cp "$DL/bridge_over_a_river.glb" "$OUT/bridge.glb" && echo "  [OK] bridge.glb"
[ -f "$DL/forest_boulder.glb" ] && cp "$DL/forest_boulder.glb" "$OUT/boulder.glb" && echo "  [OK] boulder.glb"
[ -f "$DL/mossy_old_tree_log.glb" ] && cp "$DL/mossy_old_tree_log.glb" "$OUT/log.glb" && echo "  [OK] log.glb"
[ -f "$DL/coniferous_forest_assets_pack.glb" ] && cp "$DL/coniferous_forest_assets_pack.glb" "$OUT/forest_pack.glb" && echo "  [OK] forest_pack.glb"
[ -f "$DL/a_guy_man_dude_-_character.glb" ] && cp "$DL/a_guy_man_dude_-_character.glb" "$OUT/guy.glb" && echo "  [OK] guy.glb"
[ -f "$DL/hot_girl.glb" ] && cp "$DL/hot_girl.glb" "$OUT/girl.glb" && echo "  [OK] girl.glb"
[ -f "$DL/3d_mesh_of_a_cloud.glb" ] && cp "$DL/3d_mesh_of_a_cloud.glb" "$OUT/cloud.glb" && echo "  [OK] cloud.glb"
[ -f "$DL/gravel_road_2.glb" ] && cp "$DL/gravel_road_2.glb" "$OUT/gravel_road.glb" && echo "  [OK] gravel_road.glb"

if [ "$2" = "opt" ] && command -v npx >/dev/null 2>&1; then
  for f in "$OUT"/*.glb; do
    echo "  [OPT] resizing textures in $f ..."
    npx -y @gltf-transform/cli resize "$f" "$f" --width 1024 --height 1024 || true
  done
fi

echo ""
ls -lh "$OUT"
echo "Done! Now git push to build your full 14-model real 3D APK."
