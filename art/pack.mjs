// Shrinks a .glb for the app: small numbers instead of large ones, then compression.
// node art/pack.mjs in.glb out.glb [error]
// With an error (0.0005 is half a millimetre in a metre) it also leaves out triangles nobody would miss.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, quantize, reorder, meshopt, simplify } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { statSync } from 'node:fs';

const [, , from, to, error] = process.argv;
await Promise.all([MeshoptSimplifier.ready, MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const document = await io.read(from);
await document.transform(
  dedup({ propertyTypes: ['Accessor', 'Mesh', 'Texture'] }), weld(), prune({ keepAttributes: true, keepLeaves: true }),
  ...(error ? [simplify({ simplifier: MeshoptSimplifier, ratio: 0, error: Number(error), lockBorder: false })] : []),
  reorder({ encoder: MeshoptEncoder }),
  // Texture places need more steps than usual: one small mistake shows as a seam in the light.
  quantize({ quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 15, quantizeColor: 8, quantizeWeight: 8 }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 15 }),
);
await io.write(to, document);
let triangles = 0;
for (const mesh of document.getRoot().listMeshes()) for (const part of mesh.listPrimitives()) triangles += part.getIndices().getCount() / 3;
console.log(`${triangles} triangles, ${to}: ${Math.round(statSync(from).size / 1024)} KB to ${Math.round(statSync(to).size / 1024)} KB`);
