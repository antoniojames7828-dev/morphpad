import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import scene3d from './assets/harbour.glb?url';
import lightUrl from './assets/harbour_light.webp';
import skyUrl from './assets/sky.webp';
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

export const HAZE = '#2b3743';
/** What the brightest spot in the baked light stands for. */
const LIGHT = baked.light * Math.PI;
/** Height of the water. */
export const SEA = -0.85;
/** The part of the ground that the puddle picture covers; it is mirrored beyond. */
const GROUND = { x: -10, z: -10, w: 16.05, d: 24 };
/** How far the joints between the cobbles seem to sink, in tiles. */
const COBBLE_DEPTH = 0.008;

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

const place = ([x, y, z]) => new THREE.Vector3(x, z, -y);
/** Every light in the bake. `power` is how strongly it lights rain and people. */
export const lamps = [
  ...baked.lights.lamp.map((at) => ({ place: place(at), kind: 'lamp', power: 1 })),
  ...baked.lights.lantern.map((at) => ({ place: place(at), kind: 'lantern', power: 0.42 })),
  ...baked.lights.porch.map((at) => ({ place: place(at), kind: 'porch', power: 0.3 })),
];
const headlights = baked.lights.head.map(([x, y, z, ...way]) => ({ place: place([x, y, z]), way: place(way), kind: 'head', power: 0.8 }));
const LAMP_COLORS = { lamp: new THREE.Color('#ffab6b'), lantern: new THREE.Color('#ffb880'), porch: new THREE.Color('#ffb880'), head: new THREE.Color('#fff0d6') };
const CANDELA = 34;

/**
 * Sets the two lamps that shine most on someone. Each loses what the third one
 * gives, so nothing jumps when he walks from one lamp to the next.
 */
export function lightPerson(lights, at, floor = 0) {
  const best = [...lamps, ...headlights].map((lamp) => {
    const way = lamp.place.clone().sub(at);
    const far = way.lengthSq();
    way.normalize();
    let strength = (lamp.power * CANDELA) / (1 + far);
    // Lamps under the arcade shine there only; headlights shine ahead.
    if (lamp.kind === 'porch') strength *= THREE.MathUtils.smoothstep(-at.x, 6.4, 7.4);
    if (lamp.kind === 'lantern' && at.x < -7) strength *= 0.2;
    if (lamp.kind === 'head') strength *= THREE.MathUtils.smoothstep(-way.dot(lamp.way), 0.86, 0.95) * 3;
    return { lamp, way, strength };
  }).sort((a, b) => b.strength - a.strength);
  const rest = best[2].strength;
  for (let i = 0; i < 2; i += 1) {
    const { lamp, way, strength } = best[i];
    const left = strength - rest;
    lights.lampWay.value[i].copy(way);
    lights.lampColor.value[i].copy(LAMP_COLORS[lamp.kind]).multiplyScalar(left * 1.5);
    lights.lampPlace.value[i].copy(lamp.place);
    lights.lampShade.value[i] = lamp.kind === 'head' ? 0 : Math.min(0.88, left * 1.6);
  }
  lights.floorHeight.value = floor;
}
/** The ones near enough to matter for the rain: two street lamps and two lanterns. */
export const nearLamps = [lamps[0], lamps[1], lamps[3], lamps[5]];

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
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 tileAt = vRoughnessMapUv;
        #ifdef GROUND
          // The view slides over the stones, so the joints look deep.
          vec3 over = normalize(cameraPosition - vPlace);
          tileAt += vec2(-over.x, over.z) / max(over.y, 0.22) * (texture2D(normalMap, tileAt).b - 0.75) * -${COBBLE_DEPTH.toFixed(3)};
        #endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 detail = texture2D(roughnessMap, tileAt);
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
      .replace('#include <normal_fragment_maps>', `
        #ifndef GROUND
          #include <normal_fragment_maps>
        #else
        {
          vec2 stones = (texture2D(normalMap, tileAt).rg - 0.5) * 2.0;
          normal = normalize((viewMatrix * vec4(normalize(vec3(stones.x * 1.5, 1.0, -stones.y * 1.5)), 0.0)).xyz);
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
          vec3 streak = textureLod(mirror, clamp(at + vec2(bend.x * 1.4, -abs(bend.y) - 0.07), 0.002, 0.998), 3.6).rgb + textureLod(mirror, clamp(at + vec2(bend.x * 0.6, -abs(bend.y) - 0.15), 0.002, 0.998), 4.2).rgb;
          radiance = mix(image * 0.5 + streak * 0.35, image, water);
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
        vec2 tileAt = tile;
        #ifdef GROUND
          vec3 over = normalize(cameraPosition - vPlace);
          tileAt += vec2(-over.x, over.z) / max(over.y, 0.22) * (texture2D(bumps, tile).b - 0.75) * -${COBBLE_DEPTH.toFixed(3)};
        #endif
        vec4 detail = texture2D(detailMap, tileAt);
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
          float level = texture2D(puddles, (vPlace.xz - vec2(${GROUND.x.toFixed(1)}, ${GROUND.z.toFixed(1)})) / vec2(${GROUND.w.toFixed(1)}, ${GROUND.d.toFixed(1)})).r;
          // The same picture breaks up the repeat of the stones.
          color *= 0.84 + 0.55 * level;
          float water = smoothstep(0.27, 0.44, level + detail.b * 0.16 - detail.r * 0.10);
          color *= mix(0.60, 0.30, water) * light;
          vec2 stones = (texture2D(bumps, tileAt).rg - 0.5) * 2.0;
          vec2 slope = stones * vec2(0.55, -0.55);
          // Only where there is water: rings of the drops, and the wind.
          if (water > 0.01) {
            vec4 drop = textureLod(ripples, vPlace.xz * 0.95, 0.0); float age = fract(drop.b + time * 1.15);
            float ring = sin(clamp((age - 1.0 + drop.a) * 9.0, 0.0, 3.0) * 3.14159) * step(0.004, drop.a) * (1.0 - age) * (1.0 - age);
            vec2 wind = (textureLod(waves, vPlace.xz * 0.21 + time * vec2(0.021, 0.013), 0.0).rg - 0.5) * 0.05;
            slope = mix(slope, (drop.rg * 2.0 - 1.0) * ring * 0.30 + wind, water);
          }
          vec3 eye = normalize(cameraPosition - vPlace); vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
          float edge = pow(1.0 - clamp(dot(up, eye), 0.0, 1.0), 5.0);
          vec2 at = gl_FragCoord.xy / mirrorSize; at.y = 1.0 - at.y;
          vec2 bend = (viewMatrix * vec4(-slope.x, 0.0, -slope.y, 0.0)).xy * mix(0.10, 0.05, water);
          vec3 image = textureLod(mirror, clamp(at + vec2(bend.x, -abs(bend.y)), 0.002, 0.998), mix(3.2, 0.5, water)).rgb;
          // Wet stones pull the lamps into long streaks.
          if (water < 0.99) {
            vec3 streak = textureLod(mirror, clamp(at + vec2(bend.x * 1.4, -abs(bend.y) - 0.07), 0.002, 0.998), 3.6).rgb + textureLod(mirror, clamp(at + vec2(bend.x * 0.6, -abs(bend.y) - 0.15), 0.002, 0.998), 4.2).rgb;
            image = mix(image * 0.5 + streak * 0.3, image, water);
          }
          color += image * mix(0.07 + 0.42 * edge, 0.035 + 0.85 * edge, water);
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

/** Bulbs, neon and lit windows. Behind the panes hang curtains, so no window is a flat bright sheet. */
function glowing() {
  return new THREE.ShaderMaterial({
    name: 'glowing',
    vertexShader: 'attribute vec3 color; varying vec3 paint; varying vec3 vPlace; void main() { paint = color; vec4 world = modelMatrix * vec4(position, 1.0); vPlace = world.xyz; gl_Position = projectionMatrix * viewMatrix * world; }',
    fragmentShader: `varying vec3 paint; varying vec3 vPlace;
      void main() {
        vec3 color = paint * 9.0;
        if (paint.r < 0.3 && paint.g < paint.r * 0.75) {
          float across = vPlace.x + vPlace.z; float room = fract(sin(floor(vPlace.y / 3.1) * 17.3 + floor(across / 2.3) * 7.1) * 437.5);
          float folds = 0.72 + 0.20 * sin(across * 46.0 + sin(vPlace.y * 2.0) * 0.8) + 0.08 * sin(across * 113.0);
          color = vec3(1.0, 0.52, 0.19) * (0.16 + 0.34 * room) * folds * (0.75 + 0.35 * sin(vPlace.y * 1.9 + room * 6.0));
        }
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Storm clouds, and the old town across the bay with its lights. */
function sky(coast, clouds) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { coast: { value: coast }, clouds: { value: clouds }, flash: { value: 0 } },
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: `varying vec3 way; uniform sampler2D coast; uniform sampler2D clouds; uniform float flash;
      void main() {
        vec3 d = normalize(way); float round = -atan(d.z, d.x);
        float up = asin(clamp(d.y, -1.0, 1.0)); float high = clamp(up / 1.5708, 0.0, 1.0);
        vec3 color = texture2D(clouds, vec2(round / 6.28319 + 0.5, 1.0 - pow(high, 0.625))).rgb / 1.6;
        color *= 1.0 + flash * 5.0 * smoothstep(0.02, 0.3, color.b * 3.0);
        // The painted shore runs from straight down the street to well past the open sea.
        float along = (105.0 - degrees(round)) / 205.0; float tall = (degrees(up) + 1.5) / 20.5;
        if (along > 0.0 && along < 1.0 && tall > 0.0 && tall < 1.0) {
          vec4 shore = texture2D(coast, vec2(along, 1.0 - tall));
          color = mix(color, shore.rgb * (1.0 + flash * 0.6), shore.a);
        }
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), material);
  dome.frustumCulled = false;
  // Drawn after the houses, so only the sky that shows is worked out.
  dome.renderOrder = 1;
  return dome;
}

/** The sea: swell that lifts near the quay, and the town and lamps mirrored in it. */
function sea(waves, shared) {
  const material = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { lamps: { value: lamps.slice(0, 3).map(({ place: at }) => at) } }]),
    vertexShader: `varying vec3 place; varying float lift; uniform float time;
      #include <fog_pars_vertex>
      void main() {
        place = (modelMatrix * vec4(position, 1.0)).xyz; float near = smoothstep(60.0, 8.0, distance(place.xz, cameraPosition.xz));
        lift = sin(place.x * 0.62 + place.z * 0.21 + time * 1.25) * 0.5 + sin(place.x * -0.33 + place.z * 0.71 + time * 1.7) * 0.32 + sin(place.z * 1.9 + place.x * 1.1 - time * 2.6) * 0.14;
        place.y += lift * 0.15 * near; vec4 mvPosition = viewMatrix * vec4(place, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `varying vec3 place; varying float lift; uniform sampler2D waves; uniform sampler2D mirror; uniform vec2 mirrorSize; uniform float time; uniform vec3 lamps[3];
      #include <fog_pars_fragment>
      void main() {
        vec2 a = texture2D(waves, place.xz * 0.061 + time * vec2(0.013, 0.021)).rg - 0.5; vec2 b = texture2D(waves, place.zx * 0.19 - time * vec2(0.031, 0.012)).rg - 0.5;
        vec3 eye = cameraPosition - place; float far = length(eye); eye /= far; float calm = 1.0 / (1.0 + far * 0.035);
        vec2 swell = vec2(cos(place.x * 0.62 + place.z * 0.21 + time * 1.25) * 0.05, cos(place.x * -0.33 + place.z * 0.71 + time * 1.7) * 0.04);
        vec2 slope = (a * 1.0 + b * 0.75) * (0.35 + calm) + swell; vec3 n = normalize(vec3(-slope.x, 1.0, -slope.y));
        float edge = 0.03 + 0.97 * pow(1.0 - clamp(dot(n, eye), 0.0, 1.0), 4.0); vec3 r = reflect(-eye, n);
        vec2 at = gl_FragCoord.xy / mirrorSize; at.y = 1.0 - at.y; vec2 bend = (viewMatrix * vec4(-slope.x, 0.0, -slope.y, 0.0)).xy * vec2(0.11, 0.30);
        vec3 image = textureLod(mirror, clamp(at + vec2(bend.x, -abs(bend.y)), 0.002, 0.998), 1.0).rgb;
        vec3 color = vec3(0.006, 0.014, 0.017) + vec3(0.004, 0.012, 0.012) * (lift + 0.6) + image * edge * 0.86;
        for (int i = 0; i < 3; i++) { vec3 l = lamps[i] - place; float d = length(l); color += vec3(1.0, 0.56, 0.24) * pow(max(dot(r, l / d), 0.0), 180.0) * 20.0 / (1.0 + d * 0.22); }
        // Broken foam along the wall.
        float foam = smoothstep(1.1, 0.0, place.x - 7.0) * smoothstep(0.02, 0.16, a.x + b.y + lift * 0.10); color += foam * vec3(0.05, 0.058, 0.062);
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  Object.assign(material.uniforms, { waves: { value: waves }, time: shared.time, mirror: shared.mirror, mirrorSize: shared.mirrorSize });
  // Fine near the quay, coarse far out.
  const near = new THREE.PlaneGeometry(34, 74, 56, 110).rotateX(-Math.PI / 2).translate(23.9, 0, 6);
  const group = new THREE.Group();
  for (const geometry of [near, new THREE.PlaneGeometry(900, 1200, 12, 12).rotateX(-Math.PI / 2).translate(456.9, -0.2, 6), new THREE.PlaneGeometry(900, 600).rotateX(-Math.PI / 2).translate(-300, -0.1, -310)]) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = SEA;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return group;
}

/** Soft light hanging in the rain around every lamp, lantern, bulb and headlight. */
function halo(soften) {
  const glows = [
    ...lamps.flatMap(({ place: at, kind }) => (kind === 'lamp' ? [[at, 1.0, 0.8, '#ff9a4a'], [at, 5.0, 0.15, '#ff9a4a']] : [[at, 0.75, 0.7, '#ffad66'], [at, 2.6, 0.11, '#ffad66']])),
    ...baked.lights.bulb.map((at) => [place(at), 0.34, 0.55, '#ffb066']),
    ...baked.lights.head.flatMap((at) => [[place(at), 0.95, 0.9, '#fff0d8'], [place(at), 4.2, 0.13, '#ffe9cc']]),
    ...baked.lights.neon.map((at) => [place(at), 2.4, 0.2, at[3] === 'pink' ? '#ff3a70' : '#3dffa0']),
  ];
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const spots = new Float32Array(glows.length * 4);
  const tints = new Float32Array(glows.length * 3);
  glows.forEach(([at, size, strength, tint], index) => {
    spots.set([at.x, at.y, at.z, size], index * 4);
    new THREE.Color(tint).multiplyScalar(strength).toArray(tints, index * 3);
  });
  geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(spots, 4));
  geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(tints, 3));
  geometry.instanceCount = glows.length;
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { soften: { value: soften } },
    // Pulled a little towards the eye, so the lamp itself does not cut the glow in half.
    vertexShader: 'attribute vec4 spot; attribute vec3 tint; varying vec2 at; varying vec3 glow; void main() { at = position.xy + 0.5; glow = tint; vec4 p = viewMatrix * vec4(spot.xyz, 1.0); p.xyz *= 1.0 - min(0.25, 0.3 / length(p.xyz)); p.xy += position.xy * spot.w; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec2 at; varying vec3 glow; uniform sampler2D soften; void main() { gl_FragColor = vec4(glow * texture2D(soften, at).a, 1.0);
      #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  return mesh;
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
  const [model, light, coast, storm, puddles, ripples, waves, ...details] = await Promise.all([
    loadModel(scene3d), picture(lightUrl, { color: true, repeat: false, anisotropy: 2 }), picture(coastUrl, { color: true, repeat: false }), picture(skyUrl, { color: true }), picture(puddlesUrl), picture(ripplesUrl), picture(waterUrl),
    ...names.map((name) => Promise.all(KINDS[name].maps.map((url) => picture(url, { anisotropy: name === 'ground' ? 8 : 4 })))),
  ]);
  light.channel = 1;
  puddles.wrapS = THREE.MirroredRepeatWrapping;
  puddles.wrapT = THREE.MirroredRepeatWrapping;
  /** The muzzle flash, for the quick surfaces. */
  const flash = { place: { value: new THREE.Vector3() }, power: { value: 0 } };
  const shared = { time: { value: 0 }, puddles: { value: puddles }, ripples: { value: ripples }, waves: { value: waves }, mirror: { value: null }, mirrorSize: { value: new THREE.Vector2(1, 1) } };
  scene.fog = new THREE.FogExp2(HAZE, 0.0125);
  const dome = sky(coast, storm);
  const water = sea(waves, shared);
  const spot = softSpot();
  const halos = halo(spot);
  const grounds = [];
  const surfaces = [];
  model.scene.updateMatrixWorld(true);
  model.scene.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const name = mesh.material.name.slice(2);
    const thin = Boolean(mesh.geometry.attributes.uv2);
    if (name === 'glow') mesh.material = glowing();
    else if (name === 'glass') mesh.material = new THREE.MeshStandardMaterial({ color: '#0a0f12', roughness: 0.08, metalness: 0, envMapIntensity: 0.9 });
    else {
      const ground = name === 'ground';
      const options = { light, thin, ground, shared, flash };
      const maps = details[names.indexOf(name)];
      mesh.userData.quick = () => quickSurface(name, maps, options);
      mesh.material = simple ? mesh.userData.quick() : surface(name, maps, options);
      surfaces.push(mesh);
      if (ground) grounds.push(mesh);
    }
  });
  const street = model.scene;
  /** Boats rock on the swell, each with its own rhythm. */
  const boats = ['boat1', 'boat2'].map((name) => {
    const parts = [name, `${name}_thin`].map((part) => street.getObjectByName(part)).filter(Boolean);
    const centre = new THREE.Box3().setFromObject(parts[0]).getCenter(new THREE.Vector3()).setY(SEA);
    const boat = new THREE.Group();
    boat.position.copy(centre);
    for (const part of parts) part.position.sub(centre);
    boat.add(...parts);
    street.add(boat);
    return boat;
  });
  // Small ironwork and frames are left out of the reflections; lights are not.
  street.traverse((mesh) => { if (mesh.isMesh && mesh.geometry.attributes.uv2 && mesh.material.name !== 'glowing') mesh.layers.set(2); });
  scene.add(dome, water, street, halos);

  // What shiny things mirror: this very corner, seen from its middle.
  const eye = new THREE.CubeCamera(0.1, 200, new THREE.WebGLCubeRenderTarget(simple ? 128 : 256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }));
  eye.position.set(-1.2, 1.7, 2);
  eye.update(renderer, scene);
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromCubemap(eye.renderTarget.texture);
  generator.dispose();
  eye.renderTarget.dispose();
  scene.environment = environment.texture;
  const calm = boats.map((boat) => boat.position.clone());
  /** Waves, swaying boats and, now and then, far lightning behind the clouds. */
  const live = (seconds) => {
    const time = (shared.time.value + seconds) % 3600;
    shared.time.value = time;
    boats.forEach((boat, index) => {
      boat.position.y = calm[index].y + Math.sin(time * 1.05 + index * 2) * 0.045;
      boat.rotation.z = Math.sin(time * 0.83 + index * 1.7) * 0.022;
      boat.rotation.x = Math.sin(time * 0.61 + index) * 0.010;
    });
    const bolt = (time % 23) - 17;
    dome.material.uniforms.flash.value = bolt > 0 && bolt < 1.2 ? Math.exp(-bolt * 4) * Math.min(1, bolt * 12) * 0.55 : 0;
  };
  /** The large still parts, for phones that cannot afford them in the reflections too. */
  const fabric = surfaces.filter((mesh) => mesh.layers.mask === 1 && !grounds.includes(mesh));
  return { fabric, live, flash, dome, water, place: street, boats, halos, grounds, surfaces, shared, spot, environment, textures: [light, coast, storm, puddles, ripples, waves, spot, ...details.flat()] };
}
