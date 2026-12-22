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
  const box = new THREE.Box3().setFromObject(model);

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
  model.position.sub(originalCenter);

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

/**
 * Compute camera Z distance that fits a centred bounding box on both wide laptop screens
 * and narrow portrait phones with comfortable breathing room around the hologram.
 */
export function computeFitCameraDistance(
  size: THREE.Vector3,
  fovDegrees: number,
  aspect: number,
  padding = 1.45,
): number {
  const safeAspect = Math.max(aspect, 0.35);
  const vFovRad = THREE.MathUtils.degToRad(fovDegrees);
  const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * safeAspect);

  const distForHeight = size.y / (2 * Math.tan(vFovRad / 2));
  const distForWidth = Math.max(size.x, size.z) / (2 * Math.tan(hFovRad / 2));
  const depthOffset = Math.max(size.x, size.z) * 0.5;

  return Math.max(distForHeight, distForWidth) * padding + depthOffset;
}
