import * as THREE from 'three';

/** Lights shared by everything drawn with one set: two lamps, the evening sky and the muzzle flash. */
export function figureLights() {
  return {
    lampWay: { value: [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0)] },
    lampColor: { value: [new THREE.Color(0), new THREE.Color(0)] },
    /** For the shadows: where the two lamps are, how dark, and how high the floor is. */
    lampPlace: { value: [new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, 5, 0)] },
    lampShade: { value: [0, 0] },
    floorHeight: { value: 0 },
    /** A soft light from where the camera is, so a face never drowns in the dark. */
    faceColor: { value: new THREE.Color(0) },
    eveningWay: { value: new THREE.Vector3(0.5, 0.6, 0.6).normalize() },
    eveningColor: { value: new THREE.Color(0.2, 0.25, 0.3) },
    upWay: { value: new THREE.Vector3(0, 1, 0) },
    skyColor: { value: new THREE.Color(0.1, 0.13, 0.17) },
    floorColor: { value: new THREE.Color(0.06, 0.04, 0.025) },
    flashPlace: { value: new THREE.Vector3() },
    flashPower: { value: 0 },
  };
}

/**
 * People and weapons. The paint, folds and wet shine were worked out when they
 * were made, so this stays cheap enough for every phone.
 * @param {{cut?:number, skin?:number, sleeveless?:number[]}} options `cut` hides what is nearer to the eye than this; `skin` lets light creep round edges;
 * `sleeveless` hides what hangs on these bones: the player's hands are drawn apart
 */
export function figureMaterial(material, lights, { cut = 0, skin = 0.1, sleeveless = null } = {}) {
  const { map, normalMap, roughnessMap } = material;
  return new THREE.ShaderMaterial({
    name: material.name,
    defines: sleeveless ? { SLEEVELESS: 1 } : {},
    fog: true,
    uniforms: {
      fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, fogNear: { value: 1 }, fogFar: { value: 1 },
      map: { value: map }, folds: { value: normalMap }, surface: { value: roughnessMap }, cut: { value: cut }, skin: { value: skin }, ...lights,
    },
    vertexShader: `#ifdef SLEEVELESS
        varying float sleeve;
        float onArm(float bone) { return ${(sleeveless ?? [-1]).map((bone) => `bone == ${bone}.0`).join(' || ')} ? 1.0 : 0.0; }
      #endif
      attribute vec4 tangent; varying vec2 at; varying vec3 vPlace; varying vec3 vN; varying vec3 vT; varying vec3 vB;
      #include <fog_pars_vertex>
      #include <skinning_pars_vertex>
      void main() {
        #include <beginnormal_vertex>
        vec3 objectTangent = tangent.xyz;
        #ifdef USE_SKINNING
          mat4 boneMatX = getBoneMatrix(skinIndex.x); mat4 boneMatY = getBoneMatrix(skinIndex.y); mat4 boneMatZ = getBoneMatrix(skinIndex.z); mat4 boneMatW = getBoneMatrix(skinIndex.w);
          mat4 pose = bindMatrixInverse * (skinWeight.x * boneMatX + skinWeight.y * boneMatY + skinWeight.z * boneMatZ + skinWeight.w * boneMatW) * bindMatrix;
          objectNormal = mat3(pose) * objectNormal; objectTangent = mat3(pose) * objectTangent;
        #endif
        #include <begin_vertex>
        #ifdef USE_SKINNING
          transformed = (pose * vec4(transformed, 1.0)).xyz;
        #endif
        vec4 world = modelMatrix * vec4(transformed, 1.0); vPlace = world.xyz; at = uv;
        vN = normalize(mat3(modelMatrix) * objectNormal); vT = normalize(mat3(modelMatrix) * objectTangent); vB = cross(vN, vT) * tangent.w;
        #ifdef SLEEVELESS
          sleeve = dot(skinWeight, vec4(onArm(skinIndex.x), onArm(skinIndex.y), onArm(skinIndex.z), onArm(skinIndex.w)));
        #endif
        vec4 mvPosition = viewMatrix * world; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `#ifdef SLEEVELESS
        varying float sleeve;
      #endif
      uniform sampler2D map; uniform sampler2D folds; uniform sampler2D surface;
      uniform vec3 lampWay[2]; uniform vec3 lampColor[2]; uniform vec3 eveningWay; uniform vec3 eveningColor; uniform vec3 upWay; uniform vec3 skyColor; uniform vec3 floorColor; uniform vec3 flashPlace; uniform float flashPower; uniform vec3 faceColor; uniform float cut; uniform float skin;
      varying vec2 at; varying vec3 vPlace; varying vec3 vN; varying vec3 vT; varying vec3 vB;
      #include <fog_pars_fragment>
      void main() {
        if (distance(cameraPosition, vPlace) < cut) discard;
        #ifdef SLEEVELESS
          if (sleeve > 0.45) discard;
        #endif
        vec3 paint = texture2D(map, at).rgb; vec3 kind = texture2D(surface, at).rgb; vec3 fold = texture2D(folds, at).xyz * 2.0 - 1.0;
        vec3 n = normalize(vT * fold.x + vB * fold.y + vN * fold.z); vec3 eye = normalize(cameraPosition - vPlace);
        float rough = max(kind.g, 0.16); float sharp = 2.0 / (rough * rough * rough * rough) - 1.0; sharp = min(sharp, 220.0); float peak = (sharp + 2.0) * 0.125;
        float edge = pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 5.0); vec3 mirror = mix(vec3(0.04), paint, kind.b); mirror += (1.0 - mirror) * edge * (1.0 - rough) * 0.8;
        vec3 body = paint * (1.0 - kind.b); float up = dot(n, upWay) * 0.5 + 0.5;
        vec3 sum = body * mix(floorColor, skyColor, up) * kind.r;
        vec3 bounce = reflect(-eye, n); float high = smoothstep(-0.35, 0.55, dot(bounce, upWay)); sum += mirror * mix(floorColor, skyColor * 1.7, high) * kind.r;
        for (int i = 0; i < 2; i++) { float raw = dot(n, lampWay[i]); float l = max(raw, 0.0); float s = pow(max(dot(n, normalize(lampWay[i] + eye)), 0.0), sharp) * peak; vec3 round = clamp((vec3(raw) + skin * vec3(1.0, 0.42, 0.28)) / (1.0 + skin), 0.0, 1.0); sum += lampColor[i] * (round * body * (0.55 + 0.45 * kind.r) + l * mirror * s); }
        sum += faceColor * body * clamp(dot(n, eye), 0.0, 1.0) * kind.r;
        sum += eveningColor * max(dot(n, eveningWay), 0.0) * body;
        vec3 way = flashPlace - vPlace; float far = dot(way, way); sum += vec3(1.0, 0.62, 0.3) * flashPower * max(dot(n, way), 0.0) / ((0.15 + far) * sqrt(far + 0.001)) * body;
        gl_FragColor = vec4(sum, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
