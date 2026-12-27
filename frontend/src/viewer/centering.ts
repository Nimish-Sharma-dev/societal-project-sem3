import * as THREE from "three";

export interface CenteredModelResult {
  /** Outer transform pivot — apply user rotation and zoom/scale to this group. */
  pivotRoot: THREE.Group;
  /** Inner offset group — shifted by -center so geometry sits squarely at the origin. */
  offsetGroup: THREE.Group;
  /** Original bounding box center before centering. */
  originalCenter: THREE.Vector3;
  /** Bounding box dimensions before scaling. */
  size: THREE.Vector3;
  /** Radius of the bounding sphere centered on the origin. */
  boundingRadius: number;
}

/**
 * Original bounding-box centring helper for loaded GLB models.
 * Computes world-space Box3 bounds once at rest pose, offsets the inner group by -center,
 * and exposes an outer pivotRoot so rotations and zooms always happen around the true center.
 */
export function centerModelAtOrigin(model: THREE.Object3D): CenteredModelResult {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true);

  if (box.isEmpty()) {
    throw new Error("EMPTY_MODEL_BOUNDS");
  }

  const originalCenter = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());

  if (
    !Number.isFinite(originalCenter.x) ||
    !Number.isFinite(originalCenter.y) ||
    !Number.isFinite(originalCenter.z) ||
    !Number.isFinite(size.x) ||
    !Number.isFinite(size.y) ||
    !Number.isFinite(size.z) ||
    size.lengthSq() === 0
  ) {
    throw new Error("EMPTY_MODEL_BOUNDS");
  }

  const offsetGroup = new THREE.Group();
  offsetGroup.name = "ModelCenterOffset";
  offsetGroup.add(model);
  offsetGroup.position.copy(originalCenter).negate();

  const pivotRoot = new THREE.Group();
  pivotRoot.name = "ModelPivotRoot";
  pivotRoot.add(offsetGroup);

  const sphere = box.getBoundingSphere(new THREE.Sphere());
  return {
    pivotRoot,
    offsetGroup,
    originalCenter,
    size,
    boundingRadius: sphere.radius,
  };
}

/** Fit a sphere against the narrower camera axis, including perspective depth.
 * A sphere remains valid when the user rotates the entire assembly.
 */
export function computeSphereFitDistance(radius: number, fovDegrees: number, aspect: number, padding = 1.1): number {
  const verticalHalfFov = THREE.MathUtils.degToRad(fovDegrees) / 2;
  const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * Math.max(aspect, 0.01));
  return radius * padding / Math.sin(Math.min(verticalHalfFov, horizontalHalfFov));
}

/** Measure mesh bounds over the swing in the centred, unrotated assembly.
 * The extra margin covers motion between sampled poses.
 */
export function computeSwingRadius(root: THREE.Object3D, pivot: THREE.Object3D, angle: number): number {
  const originalAngle = pivot.rotation.z;
  const steps = 32;
  let radius = 0;
  let pivotRadius = 0;
  const corner = new THREE.Vector3();
  const pivotPosition = new THREE.Vector3();
  const moving = new Set<THREE.Object3D>();
  pivot.traverse((object) => moving.add(object));
  try {
    for (let step = 0; step <= steps; step++) {
      pivot.rotation.z = -Math.abs(angle) + 2 * Math.abs(angle) * step / steps;
      root.updateWorldMatrix(true, true);
      pivot.getWorldPosition(pivotPosition);
      root.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
        const box = mesh.geometry.boundingBox;
        if (!box || box.isEmpty()) return;
        for (let i = 0; i < 8; i++) {
          corner.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y,
            i & 4 ? box.max.z : box.min.z).applyMatrix4(mesh.matrixWorld);
          radius = Math.max(radius, corner.length());
          if (moving.has(object)) pivotRadius = Math.max(pivotRadius, corner.distanceTo(pivotPosition));
        }
      });
    }
  } finally {
    pivot.rotation.z = originalAngle;
    root.updateWorldMatrix(true, true);
  }
  // Maximum displacement to the nearest sample for a rigid Z-axis rotation.
  return radius + 2 * pivotRadius * Math.sin(Math.abs(angle) / (2 * steps));
}
