// Shrinks a .glb for the app: small numbers instead of large ones, then compression.
// node art/pack.mjs in.glb out.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize, reorder, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { statSync } from 'node:fs';

const [, , from, to] = process.argv;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const document = await io.read(from);
await document.transform(
  dedup({ propertyTypes: ['Accessor', 'Mesh', 'Texture'] }), weld(), prune({ keepAttributes: true, keepLeaves: true }),
  reorder({ encoder: MeshoptEncoder }),
  // Texture places need more steps than usual: one small mistake shows as a seam in the light.
  quantize({ quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 15, quantizeColor: 8, quantizeWeight: 8 }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 15 }),
);
await io.write(to, document);
console.log(`${to}: ${Math.round(statSync(from).size / 1024)} KB to ${Math.round(statSync(to).size / 1024)} KB`);
