import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { centerModelAtOrigin, computeFitCameraDistance } from "../src/viewer/centering";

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
