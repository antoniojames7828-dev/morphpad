/** Frees the graphics memory of everything in a scene. */
export function disposeScene(scene) {
  scene.traverse((object) => {
    object.geometry?.dispose();
    for (const material of [object.material].flat()) {
      if (!material) continue;
      for (const name of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'alphaMap']) material[name]?.dispose();
      material.dispose();
    }
    if (object.isInstancedMesh) object.dispose();
  });
}
