import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { centerModelAtOrigin, computeFitCameraDistance, swingEnvelope } from "../src/viewer/centering";

describe("centerModelAtOrigin", () => {
  it("centres an intentionally off-origin mesh at (0, 0, 0)", () => {
    const root = new THREE.Group();
    const boxMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2, 4, 1),
      new THREE.MeshBasicMaterial(),
    );
    boxMesh.position.set(10, -5, 7);
    root.add(boxMesh);

    const result = centerModelAtOrigin(root);
    const centeredBox = new THREE.Box3().setFromObject(result.pivotRoot);
    const centeredOrigin = centeredBox.getCenter(new THREE.Vector3());

    expect(result.originalCenter.x).toBeCloseTo(10);
    expect(result.originalCenter.y).toBeCloseTo(-5);
    expect(result.originalCenter.z).toBeCloseTo(7);
    expect(centeredOrigin.x).toBeCloseTo(0);
    expect(centeredOrigin.y).toBeCloseTo(0);
    expect(centeredOrigin.z).toBeCloseTo(0);
    expect(result.size.x).toBeCloseTo(2);
    expect(result.size.y).toBeCloseTo(4);
    expect(result.size.z).toBeCloseTo(1);
  });

  it("keeps the bounding center at the origin after outer pivot rotation", () => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 3, 2));
    mesh.position.set(0, 1.5, -0.4);
    const result = centerModelAtOrigin(mesh);
    result.pivotRoot.rotation.set(0.2, Math.PI / 3, 0);
    result.pivotRoot.updateMatrixWorld(true);

    const rotatedCenter = new THREE.Box3()
      .setFromObject(result.pivotRoot)
      .getCenter(new THREE.Vector3());
    expect(rotatedCenter.length()).toBeLessThan(1e-5);
  });

  it("throws EMPTY_MODEL_BOUNDS for an empty group", () => {
    expect(() => centerModelAtOrigin(new THREE.Group())).toThrow("EMPTY_MODEL_BOUNDS");
  });

  it("fits portrait phone aspect farther back than widescreen laptop aspect", () => {
    const size = new THREE.Vector3(2, 2, 1);
    const wide = computeFitCameraDistance(size, 42, 16 / 9);
    const portrait = computeFitCameraDistance(size, 42, 9 / 19.5);
    expect(portrait).toBeGreaterThan(wide);
  });
});

it("keeps the full pendulum arc inside the portrait camera at default zoom", () => {
  const pivot = new THREE.Group();
  const bob = new THREE.Mesh(new THREE.SphereGeometry(0.201));
  bob.position.y = -1.2;
  pivot.add(bob);
  const amplitude = Math.PI / 5;
  const size = swingEnvelope(new THREE.Vector3(1, 1.8, 0.6), pivot, amplitude);
  const camera = new THREE.PerspectiveCamera(42, 390 / 695, 0.05, 100);
  camera.position.z = computeFitCameraDistance(size, 42, camera.aspect, 1.08);
  camera.updateMatrixWorld();
  for (const angle of [-amplitude, 0, amplitude]) {
    pivot.rotation.z = angle;
    pivot.updateMatrixWorld();
    const box = new THREE.Box3().setFromObject(bob, true);
    for (const corner of [box.min, box.max]) {
      expect(Math.abs(corner.project(camera).x)).toBeLessThan(0.96);
    }
  }
});
