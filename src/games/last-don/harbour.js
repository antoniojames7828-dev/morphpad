import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import scene3d from './assets/harbour.glb?url';
import lightUrl from './assets/harbour_light.webp';
import cloudsUrl from './assets/clouds.webp';
import coastUrl from './assets/coast.webp';
import puddlesUrl from './assets/puddles.png';
import ripplesUrl from './assets/ripples.png';
import waterUrl from './assets/water.webp';
import plaster from './assets/plaster.webp';
import plasterN from './assets/plaster_n.webp';
import stone from './assets/stone.webp';
import stoneN from './assets/stone_n.webp';
import paving from './assets/paving.webp';
import pavingN from './assets/paving_n.webp';
import wood from './assets/wood.webp';
import woodN from './assets/wood_n.webp';
import metal from './assets/metal.webp';
import metalN from './assets/metal_n.webp';
import soft from './assets/soft.webp';
import softN from './assets/soft_n.webp';
import baked from './assets/harbour.json';

export const HAZE = '#26323d';
/** What the brightest spot in the baked light stands for. */
const LIGHT = baked.light * Math.PI;
/** The ground as baked: Blender's x from -10.5 to 5.9 and y from -14 to 8. */
const GROUND = { x: -10.5, z: -8, w: 16.4, d: 22 };

/**
 * Detail maps hold brightness, roughness and a second colour: bare wall under
 * plaster, moss on stone, rust under paint. `wet` is how shiny rain makes it.
 */
const KINDS = {
  plaster: { maps: [plaster, plasterN], under: '#6d6255', amount: 0.85, wet: 0.35, bump: 0.8 },
  stone: { maps: [stone, stoneN], under: '#2c3320', amount: 0.5, wet: 0.55, bump: 0.9 },
  ground: { maps: [paving, pavingN], under: '#15140f', amount: 0.55, wet: 1, bump: 1.15 },
  wood: { maps: [wood, woodN], under: '#2a241c', amount: 0.55, wet: 0.5, bump: 0.8 },
  metal: { maps: [metal, metalN], under: '#3d1d0e', amount: 0.72, wet: 0.55, bump: 1, metalness: 0.25 },
  soft: { maps: [soft, softN], under: '#000000', amount: 0, wet: 0.3, bump: 0.8 },
};

export const lamps = baked.lamps.map(([x, y, z], index) => ({ place: new THREE.Vector3(x, z, -y), post: index < 2 }));

const images = new THREE.TextureLoader();
export function picture(url, { color = false, repeat = true, anisotropy = 4 } = {}) {
  return images.loadAsync(url).then((texture) => {
    if (repeat) texture.wrapS = THREE.RepeatWrapping;
    if (repeat) texture.wrapT = THREE.RepeatWrapping;
    texture.flipY = false;
    texture.anisotropy = anisotropy;
    if (color) texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  });
}

export function loadModel(url) {
  return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url);
}

/** Lamps are already in the baked light, so surfaces only answer to the muzzle flash. */
const FLASH_ONLY = THREE.ShaderChunk.lights_fragment_begin
  .replace(/NUM_SPOT_LIGHTS > 0/g, '0 > 1')
  .replace(/NUM_DIR_LIGHTS > 0/g, '0 > 1')
  .replace(/NUM_SPOT_LIGHT_SHADOWS > 0/g, '0 > 1');

/** One surface for everything of a kind: paint from the corners, detail from a tile, light from the bake. */
function surface(name, [detail, bump], { light, thin, ground, shared }) {
  const kind = KINDS[name];
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true, roughnessMap: detail, normalMap: bump, roughness: 1, metalness: kind.metalness ?? 0, envMapIntensity: 1,
  });
  material.normalScale.setScalar(kind.bump);
  if (!thin) Object.assign(material, { lightMap: light, lightMapIntensity: LIGHT });
  material.defines = { ...material.defines, ...(thin ? { THIN: 1 } : {}), ...(ground ? { GROUND: 1 } : {}) };
  material.userData.uniforms = {
    under: { value: new THREE.Color(kind.under) }, amount: { value: kind.amount }, wet: { value: kind.wet }, bakedLight: { value: LIGHT }, ...shared,
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, material.userData.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPlace; varying vec3 vFacing;
        #ifdef THIN
          attribute vec2 uv1; attribute vec2 uv2; varying vec3 vBaked;
        #endif`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        vPlace = (modelMatrix * vec4(transformed, 1.0)).xyz; vFacing = normalize(mat3(modelMatrix) * objectNormal);
        #ifdef THIN
          vBaked = vec3(uv1, uv2.x);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vPlace; varying vec3 vFacing;
        uniform vec3 under; uniform float amount; uniform float wet; uniform float bakedLight; uniform float time;
        #ifdef THIN
          varying vec3 vBaked;
        #endif
        #ifdef GROUND
          uniform sampler2D puddles; uniform sampler2D ripples; uniform sampler2D waves;
          #ifdef MIRROR
            uniform sampler2D mirror; uniform vec2 mirrorSize;
          #endif
          float water;
        #endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 detail = texture2D(roughnessMap, vRoughnessMapUv);
        diffuseColor.rgb = mix(diffuseColor.rgb * detail.r * 2.0, under * (0.5 + detail.r), detail.b * amount);
        #ifdef GROUND
          // A second, larger look at the tile breaks up the repeat.
          diffuseColor.rgb *= 0.72 + 0.56 * texture2D(roughnessMap, vRoughnessMapUv * 0.173 + 0.31).r;
          float level = texture2D(puddles, (vPlace.xz - vec2(${GROUND.x.toFixed(1)}, ${GROUND.z.toFixed(1)})) / vec2(${GROUND.w.toFixed(1)}, ${GROUND.d.toFixed(1)})).r;
          water = smoothstep(0.27, 0.44, level + detail.b * 0.16 - detail.r * 0.10);
          diffuseColor.rgb *= mix(0.62, 0.34, water);
        #else
          diffuseColor.rgb *= mix(1.0, 0.72, wet);
        #endif`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = detail.g;
        float soak = wet * (0.45 + 0.55 * smoothstep(0.1, 0.9, vFacing.y));
        roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.34, soak);
        #ifdef GROUND
          roughnessFactor = mix(roughnessFactor + 0.10, 0.03, water);
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #ifdef GROUND
        {
          // Rings from the drops, and a breath of wind on the water.
          vec2 rings = vec2(0.0);
          for (int i = 0; i < 2; i++) {
            vec4 drop = texture2D(ripples, vPlace.xz * (i == 0 ? 0.95 : 1.37) + float(i) * 0.37);
            float age = fract(drop.b + time * (i == 0 ? 1.15 : 0.9)); float away = 1.0 - drop.a;
            float ring = sin(clamp((age - away) * 9.0, 0.0, 3.0) * 3.14159) * step(0.004, drop.a) * (1.0 - age) * (1.0 - age);
            rings += (drop.rg * 2.0 - 1.0) * ring;
          }
          vec2 wind = (texture2D(waves, vPlace.xz * 0.21 + time * vec2(0.021, 0.013)).rg - 0.5) * 0.05;
          vec2 slope = rings * 0.30 + wind;
          vec3 still = normalize((viewMatrix * vec4(-slope.x, 1.0, -slope.y, 0.0)).xyz);
          normal = normalize(mix(normal, still, water));
        }
        #endif`)
      .replace('#include <lights_fragment_begin>', FLASH_ONLY)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #ifdef THIN
          vec3 glowing = vBaked;
        #else
          vec3 glowing = lightMapTexel.rgb;
        #endif
        // Dark corners do not mirror the bright sky.
        float open = clamp(dot(glowing, vec3(0.5, 0.6, 0.7)) * 7.0, 0.10, 1.0);
        radiance *= open;
        // The bake already holds all soft light.
        irradiance = glowing * bakedLight;
        #if defined(GROUND) && defined(MIRROR)
        {
          // The street upside down: sharp in puddles, smeared on the wet stones.
          vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
          vec2 bend = (normal - up).xz * mix(0.11, 0.05, water); vec2 at = gl_FragCoord.xy / mirrorSize; at.y = 1.0 - at.y;
          float smear = mix(3.4, 0.0, water);
          vec3 image = textureLod(mirror, clamp(at + vec2(bend.x, -abs(bend.y)), 0.002, 0.998), smear).rgb;
          radiance = image;
        }
        #endif`);
  };
  material.customProgramCacheKey = () => `harbour ${name} ${thin} ${ground} ${Boolean(material.defines.MIRROR)}`;
  return material;
}

/**
 * The same look for slower phones at a fraction of the cost: the light is baked,
 * so a surface only needs its paint, its stains and, on the ground, the reflection.
 */
function quickSurface(name, [detail, bump], { light, thin, ground, shared, flash }) {
  const kind = KINDS[name];
  return new THREE.ShaderMaterial({
    fog: true,
    defines: { ...(thin ? { THIN: 1 } : {}), ...(ground ? { GROUND: 1 } : {}) },
    uniforms: {
      fogColor: { value: new THREE.Color() }, fogDensity: { value: 0 }, fogNear: { value: 1 }, fogFar: { value: 1 },
      detailMap: { value: detail }, bumps: { value: bump }, baked: { value: light }, bakedLight: { value: LIGHT / Math.PI },
      under: { value: new THREE.Color(kind.under) }, amount: { value: kind.amount }, wet: { value: kind.wet },
      flashPlace: flash.place, flashPower: flash.power, ...shared,
    },
    vertexShader: `attribute vec3 color; attribute vec2 uv1; varying vec2 tile; varying vec2 lit; varying vec3 paint; varying vec3 vPlace; varying vec3 vFacing;
      #ifdef THIN
        attribute vec2 uv2; varying vec3 vBaked;
      #endif
      #include <fog_pars_vertex>
      void main() {
        tile = uv; lit = uv1; paint = color; vec4 world = modelMatrix * vec4(position, 1.0); vPlace = world.xyz; vFacing = mat3(modelMatrix) * normal;
        #ifdef THIN
          vBaked = vec3(uv1, uv2.x);
        #endif
        vec4 mvPosition = viewMatrix * world; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D detailMap; uniform sampler2D bumps; uniform sampler2D baked; uniform float bakedLight; uniform vec3 under; uniform float amount; uniform float wet; uniform vec3 flashPlace; uniform float flashPower; uniform float time;
      varying vec2 tile; varying vec2 lit; varying vec3 paint; varying vec3 vPlace; varying vec3 vFacing;
      #ifdef THIN
        varying vec3 vBaked;
      #endif
      #ifdef GROUND
        uniform sampler2D puddles; uniform sampler2D ripples; uniform sampler2D waves; uniform sampler2D mirror; uniform vec2 mirrorSize;
      #endif
      #include <fog_pars_fragment>
      void main() {
        vec4 detail = texture2D(detailMap, tile);
        vec3 color = mix(paint * detail.r * 2.0, under * (0.5 + detail.r), detail.b * amount);
        #ifdef THIN
          vec3 light = vBaked;
        #else
          vec3 light = texture2D(baked, lit).rgb;
        #endif
        vec3 n = normalize(vFacing);
        vec3 way = flashPlace - vPlace; float far = dot(way, way);
        light = light * bakedLight + vec3(1.0, 0.62, 0.3) * flashPower * max(0.0, dot(n, way)) / ((1.0 + far) * sqrt(far + 0.01));
        #ifdef GROUND
          color *= 0.72 + 0.56 * texture2D(detailMap, tile * 0.173 + 0.31).r;
          float level = texture2D(puddles, (vPlace.xz - vec2(${GROUND.x.toFixed(1)}, ${GROUND.z.toFixed(1)})) / vec2(${GROUND.w.toFixed(1)}, ${GROUND.d.toFixed(1)})).r;
          float water = smoothstep(0.27, 0.44, level + detail.b * 0.16 - detail.r * 0.10);
          color *= mix(0.62, 0.34, water) * light;
          vec2 stones = (texture2D(bumps, tile).rg - 0.5) * 2.0;
          vec4 drop = texture2D(ripples, vPlace.xz * 0.95); float age = fract(drop.b + time * 1.15);
          float ring = sin(clamp((age - 1.0 + drop.a) * 9.0, 0.0, 3.0) * 3.14159) * step(0.004, drop.a) * (1.0 - age) * (1.0 - age);
          vec2 wind = (texture2D(waves, vPlace.xz * 0.21 + time * vec2(0.021, 0.013)).rg - 0.5) * 0.05;
          vec2 slope = mix(stones * vec2(0.55, -0.55), (drop.rg * 2.0 - 1.0) * ring * 0.30 + wind, water);
          vec3 eye = normalize(cameraPosition - vPlace); vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
          float edge = pow(1.0 - clamp(dot(up, eye), 0.0, 1.0), 5.0);
          vec2 at = gl_FragCoord.xy / mirrorSize; at.y = 1.0 - at.y;
          vec2 bend = (viewMatrix * vec4(-slope.x, 0.0, -slope.y, 0.0)).xy * mix(0.10, 0.05, water);
          vec3 image = texture2D(mirror, clamp(at + vec2(bend.x, -abs(bend.y)), 0.002, 0.998), mix(3.2, 0.0, water)).rgb;
          color += image * mix(0.05 + 0.34 * edge, 0.035 + 0.85 * edge, water);
        #else
          // Rain leaves a thin shine where a surface is seen from the side or faces up.
          vec3 eye = normalize(cameraPosition - vPlace); float side = 1.0 - clamp(dot(n, eye), 0.0, 1.0);
          color = color * mix(1.0, 0.72, wet) * light + light * wet * (0.5 + detail.r) * side * side * side * 0.16;
        #endif
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

/** Dusk clouds all round, with the old town and its lights across the water. */
function sky(coast, clouds) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { coast: { value: coast }, clouds: { value: clouds }, time: { value: 0 } },
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 way; uniform sampler2D coast; uniform sampler2D clouds; uniform float time;
      void main() {
        vec3 d = normalize(way); vec2 p = d.xz / (max(d.y, 0.0) + 0.16) * 0.075 + time * 0.0006;
        float cloud = texture2D(clouds, p).r * 0.72 + texture2D(clouds, p * 2.7 + 0.4).r * 0.28;
        vec3 haze = vec3(0.062, 0.088, 0.118);
        vec3 color = mix(vec3(0.018, 0.028, 0.044), vec3(0.085, 0.112, 0.145), smoothstep(0.28, 0.74, cloud));
        // A last bit of daylight low in the west, over the sea.
        float west = pow(max(0.0, dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(0.9, 0.0, -0.45)))), 3.0);
        vec3 low = mix(haze, vec3(0.20, 0.155, 0.125), west * 0.75);
        color = mix(low, color, smoothstep(0.0, 0.42, d.y));
        float high = (d.y + 0.012) / 0.155;
        if (high > 0.0 && high < 1.0) {
          vec4 shore = texture2D(coast, vec2(atan(d.z, d.x) / 6.28319 + 0.5, 1.0 - high));
          color = mix(color, pow(shore.rgb, vec3(2.2)) * 0.95, shore.a * 0.9);
        }
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), material);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  return dome;
}

/** The sea: dark, moving, and brighter where the lamps of the quay reach it. */
function sea(waves, shared) {
  const material = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { waves: { value: null }, time: { value: 0 }, lamps: { value: lamps.slice(0, 2).map(({ place }) => place) } }]),
    vertexShader: `varying vec3 place; #include <fog_pars_vertex>
      void main() { place = (modelMatrix * vec4(position, 1.0)).xyz; vec4 mvPosition = viewMatrix * vec4(place, 1.0); gl_Position = projectionMatrix * mvPosition; #include <fog_vertex>
      }`.replace('#include <fog_pars_vertex>', '\n#include <fog_pars_vertex>\n').replace('#include <fog_vertex>', '\n#include <fog_vertex>\n'),
    fragmentShader: `varying vec3 place; uniform sampler2D waves; uniform float time; uniform vec3 lamps[2];
      #include <fog_pars_fragment>
      void main() {
        vec2 a = texture2D(waves, place.xz * 0.055 + time * vec2(0.012, 0.019)).rg - 0.5; vec2 b = texture2D(waves, place.zx * 0.16 - time * vec2(0.027, 0.011)).rg - 0.5;
        vec3 n = normalize(vec3((a.x * 0.9 + b.x * 0.55) , 1.0, (a.y * 0.9 + b.y * 0.55)));
        vec3 eye = normalize(cameraPosition - place); float edge = pow(1.0 - max(dot(n, eye), 0.0), 5.0);
        vec3 r = reflect(-eye, n); vec3 color = mix(vec3(0.005, 0.011, 0.015), mix(vec3(0.060, 0.070, 0.082), vec3(0.018, 0.027, 0.040), smoothstep(0.0, 0.45, r.y)), 0.03 + 0.60 * edge);
        for (int i = 0; i < 2; i++) { vec3 l = lamps[i] - place; float far = length(l); color += vec3(1.0, 0.56, 0.24) * pow(max(dot(r, l / far), 0.0), 220.0) * 26.0 / (1.0 + far * 0.25); }
        gl_FragColor = vec4(color, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  material.uniforms.waves.value = waves;
  material.uniforms.time = shared.time;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(260, 260).rotateX(-Math.PI / 2), material);
  mesh.position.set(40, -1.65, 0);
  return mesh;
}

/** Soft light hanging in the rain around each lamp. */
function halo(soften) {
  const group = new THREE.Group();
  for (const { place, post } of lamps) {
    for (const [size, strength] of post ? [[1.1, 0.9], [5.5, 0.17]] : [[0.75, 0.8], [3.2, 0.13]]) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: soften, color: post ? '#ff9a4a' : '#ffad66', opacity: strength, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      sprite.position.copy(place);
      sprite.scale.setScalar(size);
      group.add(sprite);
    }
  }
  return group;
}

/** A round glow that fades to nothing. */
export function softSpot() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const paint = canvas.getContext('2d');
  const fade = paint.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [stop, strength] of [[0, 1], [0.12, 0.62], [0.35, 0.22], [0.7, 0.045], [1, 0]]) fade.addColorStop(stop, `rgba(255,255,255,${strength})`);
  paint.fillStyle = fade;
  paint.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

/** Loads and builds the whole place. */
export async function buildHarbour(renderer, scene, simple) {
  const names = Object.keys(KINDS);
  const [model, light, coast, clouds, puddles, ripples, waves, ...details] = await Promise.all([
    loadModel(scene3d), picture(lightUrl, { color: true, repeat: false, anisotropy: 2 }), picture(coastUrl), picture(cloudsUrl), picture(puddlesUrl, { repeat: false }), picture(ripplesUrl), picture(waterUrl),
    ...names.map((name) => Promise.all(KINDS[name].maps.map((url) => picture(url, { anisotropy: name === 'ground' ? 8 : 4 })))),
  ]);
  light.channel = 1;
  /** The muzzle flash, for the quick surfaces. */
  const flash = { place: { value: new THREE.Vector3() }, power: { value: 0 } };
  const shared = { time: { value: 0 }, puddles: { value: puddles }, ripples: { value: ripples }, waves: { value: waves }, mirror: { value: null }, mirrorSize: { value: new THREE.Vector2(1, 1) } };
  scene.fog = new THREE.FogExp2(HAZE, 0.019);
  const dome = sky(coast, clouds);
  const water = sea(waves, shared);
  const spot = softSpot();
  const halos = halo(spot);
  const place = new THREE.Group();
  const grounds = [];
  const surfaces = [];
  model.scene.updateMatrixWorld(true);
  model.scene.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const name = mesh.material.name.slice(2);
    const thin = Boolean(mesh.geometry.attributes.uv2);
    if (name === 'glow') mesh.material = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5.2, 2.3), fog: false });
    else if (name === 'glass') mesh.material = new THREE.MeshStandardMaterial({ color: '#06090b', roughness: 0.08, metalness: 0, envMapIntensity: 0.9 });
    else {
      const ground = name === 'ground';
      const options = { light, thin, ground, shared, flash };
      const maps = details[names.indexOf(name)];
      mesh.userData.quick = () => quickSurface(name, maps, options);
      mesh.material = simple ? mesh.userData.quick() : surface(name, maps, options);
      surfaces.push(mesh);
      if (ground) grounds.push(mesh);
    }
    mesh.frustumCulled = false;
  });
  place.add(model.scene);
  scene.add(dome, water, place, halos);

  // What shiny things mirror: this very corner, seen from its middle.
  const eye = new THREE.CubeCamera(0.1, 200, new THREE.WebGLCubeRenderTarget(simple ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  eye.position.set(-0.8, 1.7, 0.4);
  eye.update(renderer, scene);
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromCubemap(eye.renderTarget.texture);
  generator.dispose();
  eye.renderTarget.dispose();
  scene.environment = environment.texture;
  return { flash, dome, water, place, halos, grounds, surfaces, shared, spot, environment, textures: [light, coast, clouds, puddles, ripples, waves, spot, ...details.flat()] };
}
