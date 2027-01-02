import * as THREE from 'three';

/** Draws the scene as seen in the wet ground (the plane y = 0). */
export class Mirror {
  constructor() {
    this.target = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    this.camera = new THREE.PerspectiveCamera();
    // Whole soldiers, but in their lighter bodies.
    this.camera.layers.enable(1);
    this.plane = new THREE.Plane();
    this.clip = new THREE.Vector4();
  }

  /** `sharpness`: how fine the picture in the puddles is, next to the screen. */
  resize(width, height, sharpness) {
    this.target.setSize(Math.max(64, Math.round(width * sharpness)), Math.max(64, Math.round(height * sharpness)));
  }

  render(renderer, scene, camera, hidden) {
    const { camera: eye, plane, clip } = this;
    // The same eye, as far under the ground as it is above it.
    eye.position.set(camera.position.x, -camera.position.y, camera.position.z);
    const ahead = new THREE.Vector3();
    camera.getWorldDirection(ahead);
    ahead.y *= -1;
    eye.up.set(0, 1, 0);
    eye.lookAt(ahead.add(eye.position));
    eye.updateMatrixWorld();
    eye.projectionMatrix.copy(camera.projectionMatrix);
    // Cuts away everything below the ground, or it would cover the picture.
    plane.set(new THREE.Vector3(0, 1, 0), 0).applyMatrix4(eye.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = eye.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    p[2] = clip.x;
    p[6] = clip.y;
    p[10] = clip.z + 1;
    p[14] = clip.w;
    const shown = hidden.map((object) => object.visible);
    for (const object of hidden) object.visible = false;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, eye);
    renderer.setRenderTarget(null);
    hidden.forEach((object, index) => { object.visible = shown[index]; });
  }

  destroy() {
    this.target.dispose();
  }
}
