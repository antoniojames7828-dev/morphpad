import * as THREE from 'three';

/**
 * A person's shadow on the ground, thrown by one lamp. The body is simply drawn
 * again, pressed flat away from the lamp: far cheaper than a shadow map, and
 * sharp at the boots. The stencil keeps crossing limbs from darkening twice.
 */
export function groundShadow(mesh, lights, lamp, holder) {
  const bit = 1 << lamp;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    stencilWrite: true,
    stencilRef: bit,
    stencilFuncMask: bit,
    stencilWriteMask: bit,
    stencilFunc: THREE.NotEqualStencilFunc,
    stencilZPass: THREE.ReplaceStencilOp,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    defines: { LAMP: lamp },
    uniforms: { lampPlace: lights.lampPlace, lampShade: lights.lampShade, floorHeight: lights.floorHeight },
    vertexShader: `uniform vec3 lampPlace[2]; uniform float lampShade[2]; uniform float floorHeight; varying float dark;
      #include <skinning_pars_vertex>
      void main() {
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec3 p = (modelMatrix * vec4(transformed, 1.0)).xyz; vec3 from = lampPlace[LAMP]; float high = max(p.y - floorHeight, 0.0);
        float reach = (from.y - floorHeight) / max(from.y - floorHeight - high, 0.4); vec3 q = mix(from, p, reach); q.y = floorHeight + 0.014;
        // The further from the boots, the softer a real shadow gets.
        dark = lampShade[LAMP] * (1.0 - 0.45 * clamp(high / 1.8, 0.0, 1.0)); gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0);
      }`,
    fragmentShader: 'varying float dark; void main() { if (dark < 0.01) discard; gl_FragColor = vec4(0.004, 0.006, 0.010, dark); }',
  });
  let shadow;
  if (mesh.isSkinnedMesh) {
    shadow = new THREE.SkinnedMesh(mesh.geometry, material);
    shadow.bind(mesh.skeleton, mesh.bindMatrix);
    shadow.position.copy(mesh.position);
    shadow.quaternion.copy(mesh.quaternion);
    shadow.scale.copy(mesh.scale);
    mesh.parent.add(shadow);
  } else {
    shadow = new THREE.Mesh(mesh.geometry, material);
    shadow.position.copy(mesh.position);
    shadow.quaternion.copy(mesh.quaternion);
    shadow.scale.copy(mesh.scale);
    holder.add(shadow);
  }
  shadow.frustumCulled = false;
  shadow.renderOrder = 1;
  return shadow;
}
