import * as THREE from 'three';

export const ROOF = 27;

/** Cover and walls: everything solid on the roof. */
export const BOXES = [
  { x: 0, z: -ROOF, w: ROOF * 2, d: 1, h: 1.3 }, { x: 0, z: ROOF, w: ROOF * 2, d: 1, h: 1.3 },
  { x: -ROOF, z: 0, w: 1, d: ROOF * 2, h: 1.3 }, { x: ROOF, z: 0, w: 1, d: ROOF * 2, h: 1.3 },
  { x: -6, z: 6, w: 2.4, d: 2.4, h: 1.1 }, { x: 5, z: 3, w: 3.4, d: 1.2, h: 1.1 },
  { x: -9, z: -6, w: 5, d: 1.2, h: 1.5 }, { x: 8, z: -8, w: 2.4, d: 2.4, h: 2.3 },
  { x: 10.3, z: -8, w: 2.2, d: 2.4, h: 1.1 }, { x: 0, z: -13, w: 6, d: 1.2, h: 1.1 },
  { x: -17, z: 2, w: 5, d: 7, h: 3.2 }, { x: 18, z: 9, w: 6, d: 5, h: 3.2 },
  { x: 14, z: -18, w: 2.4, d: 2.4, h: 1.1 }, { x: -14, z: -17, w: 2.4, d: 2.4, h: 1.1 },
  { x: -4, z: 16, w: 2.4, d: 2.4, h: 1.1 },
];

export const TARGET_SPOTS = [
  { x: 0, z: -10 }, { x: -9, z: -10 }, { x: 8.5, z: -13 }, { x: 0, z: -20 }, { x: -18, z: -15 },
  { x: 19, z: -14 }, { x: 20, z: 1 }, { x: -12, z: 12 }, { x: 9, z: 19 },
];

/** Concrete with a cyan metre grid, drawn in code so nothing is downloaded. */
function roofTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d');
  c.fillStyle = '#3a4960';
  c.fillRect(0, 0, size, size);
  for (let i = 0; i < 1800; i += 1) {
    const shade = Math.random();
    c.fillStyle = shade > 0.5 ? 'rgba(255,255,255,.045)' : 'rgba(0,0,0,.07)';
    c.fillRect(Math.random() * size, Math.random() * size, 1 + shade * 3, 1 + shade * 2);
  }
  c.strokeStyle = 'rgba(103,232,249,.3)';
  c.lineWidth = 2;
  c.strokeRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(ROOF, ROOF);
  texture.anisotropy = 4;
  return texture;
}

/** Builds the rooftop. Repeated shapes are instanced to keep draw calls low. */
export function buildRange(scene) {
  scene.background = new THREE.Color('#152a44');
  scene.fog = new THREE.Fog('#152a44', 35, 130);
  scene.add(new THREE.HemisphereLight('#a5d8f0', '#1e293b', 2.1));
  const moon = new THREE.DirectionalLight('#dff3ff', 1.9);
  moon.position.set(14, 30, 10);
  scene.add(moon);

  const roof = new THREE.Mesh(new THREE.PlaneGeometry(ROOF * 2, ROOF * 2), new THREE.MeshLambertMaterial({ map: roofTexture() }));
  roof.rotation.x = -Math.PI / 2;
  scene.add(roof);

  const matrix = new THREE.Matrix4();
  const cube = new THREE.BoxGeometry(1, 1, 1);
  const cover = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial(), BOXES.length);
  const trim = new THREE.InstancedMesh(cube, new THREE.MeshBasicMaterial({ color: '#06b6d4' }), BOXES.length);
  BOXES.forEach((box, index) => {
    cover.setMatrixAt(index, matrix.makeScale(box.w, box.h, box.d).setPosition(box.x, box.h / 2, box.z));
    cover.setColorAt(index, new THREE.Color(index < 4 ? '#475569' : index % 2 ? '#64748b' : '#7a6a58'));
    trim.setMatrixAt(index, matrix.makeScale(box.w + 0.04, 0.05, box.d + 0.04).setPosition(box.x, box.h, box.z));
  });
  scene.add(cover, trim);

  // The city around the roof. A fixed recipe, so it looks the same every time.
  const towers = new THREE.InstancedMesh(cube, new THREE.MeshLambertMaterial({ color: '#1d3350' }), 46);
  for (let i = 0; i < 46; i += 1) {
    const angle = (i / 46) * Math.PI * 2;
    const distance = 52 + ((i * 37) % 45);
    const width = 8 + ((i * 13) % 9);
    const top = ((i * 29) % 30) - 6;
    towers.setMatrixAt(i, matrix.makeScale(width, 60, width).setPosition(Math.cos(angle) * distance, top - 30, Math.sin(angle) * distance));
  }
  scene.add(towers);

  const face = new THREE.CylinderGeometry(0.55, 0.55, 0.09, 24).rotateX(Math.PI / 2);
  const ring = new THREE.TorusGeometry(0.34, 0.06, 8, 24);
  const post = new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8);
  const white = new THREE.MeshLambertMaterial({ color: '#f1f5f9', emissive: '#475569' });
  const green = new THREE.MeshBasicMaterial({ color: '#10b981' });
  const steel = new THREE.MeshLambertMaterial({ color: '#64748b' });
  const targets = TARGET_SPOTS.map(({ x, z }) => {
    const hinge = new THREE.Group();
    hinge.position.set(x, 0, z);
    const disc = new THREE.Mesh(face, white);
    disc.position.y = 1.55;
    const ringMesh = new THREE.Mesh(ring, green);
    ringMesh.position.set(0, 1.55, 0.05);
    const ringBack = ringMesh.clone();
    ringBack.position.z = -0.05;
    const postMesh = new THREE.Mesh(post, steel);
    postMesh.position.y = 0.55;
    hinge.add(disc, ringMesh, ringBack, postMesh);
    hinge.rotation.order = 'YXZ';
    scene.add(hinge);
    return { hinge, disc, x, z, down: 0, fall: 0 };
  });
  return { cover, roof, targets };
}

/** The weapon in the player's hands, made from a few boxes. */
export function buildHands() {
  const dark = new THREE.MeshLambertMaterial({ color: '#27364d' });
  const mid = new THREE.MeshLambertMaterial({ color: '#4b5f7d' });
  const glow = new THREE.MeshBasicMaterial({ color: '#06b6d4' });
  const sleeve = new THREE.MeshLambertMaterial({ color: '#33503f' });
  const glove = new THREE.MeshLambertMaterial({ color: '#1f2937' });
  const part = (group, material, [w, h, d], [x, y, z], tilt = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    mesh.rotation.x = tilt;
    group.add(mesh);
  };
  const flash = () => {
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), new THREE.MeshBasicMaterial({ color: '#fde68a' }));
    mesh.visible = false;
    return mesh;
  };

  const rifle = new THREE.Group();
  part(rifle, dark, [0.055, 0.08, 0.42], [0, 0, 0]);
  part(rifle, mid, [0.045, 0.05, 0.26], [0, 0.005, -0.32]);
  part(rifle, dark, [0.02, 0.02, 0.2], [0, 0.01, -0.53]);
  part(rifle, mid, [0.035, 0.16, 0.06], [0, -0.11, -0.08], 0.2);
  part(rifle, dark, [0.04, 0.11, 0.05], [0, -0.09, 0.14], -0.3);
  part(rifle, glow, [0.008, 0.02, 0.008], [0, 0.066, -0.42]);
  part(rifle, dark, [0.01, 0.03, 0.02], [-0.018, 0.055, 0.1]);
  part(rifle, dark, [0.01, 0.03, 0.02], [0.018, 0.055, 0.1]);
  part(rifle, glove, [0.07, 0.07, 0.09], [0, -0.05, -0.32]);
  part(rifle, sleeve, [0.08, 0.08, 0.34], [-0.05, -0.12, -0.14], -0.35);
  part(rifle, glove, [0.065, 0.08, 0.07], [0.005, -0.09, 0.15]);
  part(rifle, sleeve, [0.085, 0.085, 0.3], [0.03, -0.14, 0.31], -0.25);
  const rifleFlash = flash();
  rifleFlash.position.set(0, 0.01, -0.67);
  rifle.add(rifleFlash);

  const pistol = new THREE.Group();
  part(pistol, mid, [0.038, 0.045, 0.22], [0, 0.02, -0.06]);
  part(pistol, dark, [0.034, 0.11, 0.05], [0, -0.05, 0.03], -0.2);
  part(pistol, glow, [0.007, 0.014, 0.007], [0, 0.049, -0.155]);
  part(pistol, glove, [0.07, 0.08, 0.075], [0, -0.055, 0.035]);
  part(pistol, sleeve, [0.085, 0.085, 0.3], [0.02, -0.1, 0.2], -0.25);
  const pistolFlash = flash();
  pistolFlash.position.set(0, 0.02, -0.21);
  pistol.add(pistolFlash);
  return [{ group: rifle, flash: rifleFlash, sight: 0.085 }, { group: pistol, flash: pistolFlash, sight: 0.06 }];
}
