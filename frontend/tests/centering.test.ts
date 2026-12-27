import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { centerModelAtOrigin, computeSphereFitDistance, computeSwingRadius } from "../src/viewer/centering";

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

  it("centres a rotated and scaled root without changing its local transform", () => {
    const root = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 1));
    root.position.set(4, -2, 6);
    root.rotation.set(0.3, 0.7, 0.2);
    root.scale.set(2, 1, 0.5);
    const originalPosition = root.position.clone();
    const { pivotRoot } = centerModelAtOrigin(root);
    const center = new THREE.Box3().setFromObject(pivotRoot, true).getCenter(new THREE.Vector3());
    expect(center.length()).toBeLessThan(1e-6);
    expect(root.position.equals(originalPosition)).toBe(true);
  });

  it("fits portrait phone aspect farther back than widescreen laptop aspect", () => {
    const wide = computeSphereFitDistance(1, 42, 16 / 9);
    const portrait = computeSphereFitDistance(1, 42, 9 / 19.5);
    expect(portrait).toBeGreaterThan(wide);
  });
});

it("fits the moving assembly at arbitrary rotations and portrait aspect ratios", () => {
  const root = new THREE.Group();
  const pivot = new THREE.Group();
  pivot.position.y = 0.8;
  const bob = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16));
  bob.position.y = -1.2;
  pivot.add(bob);
  root.add(pivot, new THREE.Mesh(new THREE.BoxGeometry(1, 0.1, 0.8)));
  const amplitude = Math.PI / 5;
  const radius = computeSwingRadius(root, pivot, amplitude);
  expect(pivot.rotation.z).toBe(0);
  for (const aspect of [9 / 19.5, 16 / 9]) {
    const camera = new THREE.PerspectiveCamera(42, aspect, 0.05, 100);
    camera.position.z = computeSphereFitDistance(radius, 42, aspect);
    camera.updateMatrixWorld();
    for (const angle of [-amplitude, -0.2, 0, 0.2, amplitude]) {
      pivot.rotation.z = angle;
      root.rotation.set(0.7, 1.1, 0.2);
      root.updateMatrixWorld(true);
      bob.geometry.computeBoundingBox();
      const box = bob.geometry.boundingBox!;
      for (let i = 0; i < 8; i++) {
        const point = new THREE.Vector3(i & 1 ? box.max.x : box.min.x,
          i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)
          .applyMatrix4(bob.matrixWorld).project(camera);
        expect(Math.abs(point.x)).toBeLessThan(1);
        expect(Math.abs(point.y)).toBeLessThan(1);
      }
      root.rotation.set(0, 0, 0);
    }
    pivot.rotation.z = 0;
  }
});
