import * as CANNON from "cannon-es";

export interface PendulumParams {
  length: number;
  gravity: number;
  initialAngleRad: number;
  linearDamping: number;
}

export const DEFAULT_PENDULUM_PARAMS: PendulumParams = {
  length: 1.2,
  gravity: 9.81,
  initialAngleRad: Math.PI / 5, // 36 degrees — clearly visible in Pepper's Ghost
  linearDamping: 0.008,
};

/**
 * Real-time Simple Pendulum physics simulation powered by cannon-es.
 * Uses a static pivot body, a dynamic bob body, and a DistanceConstraint
 * constrained to the X-Y plane so rotation maps directly to PendulumPivot.rotation.z.
 */
export class PendulumSimulation {
  private readonly world: CANNON.World;
  private readonly pivotBody: CANNON.Body;
  private readonly bobBody: CANNON.Body;
  private readonly params: PendulumParams;
  private angleRad: number;

  constructor(params: Partial<PendulumParams> = {}) {
    this.params = { ...DEFAULT_PENDULUM_PARAMS, ...params };
    this.world = new CANNON.World({
      gravity: new CANNON.Vec3(0, -this.params.gravity, 0),
    });
    this.world.allowSleep = false;

    this.pivotBody = new CANNON.Body({
      type: CANNON.Body.STATIC,
      position: new CANNON.Vec3(0, 0, 0),
    });
    this.world.addBody(this.pivotBody);

    this.bobBody = new CANNON.Body({
      mass: 1.0,
      shape: new CANNON.Sphere(0.165),
      linearDamping: this.params.linearDamping,
      angularDamping: 0.02,
      // Lock Z motion so the pendulum swings cleanly in the X-Y plane.
      linearFactor: new CANNON.Vec3(1, 1, 0),
    });
    this.world.addBody(this.bobBody);

    const rodConstraint = new CANNON.DistanceConstraint(
      this.pivotBody,
      this.bobBody,
      this.params.length,
    );
    this.world.addConstraint(rodConstraint);

    this.angleRad = this.params.initialAngleRad;
    this.reset();
  }

  /** Advance simulation safely with clamped delta time (seconds). */
  step(dtSeconds: number): number {
    const clampedDt = Math.min(Math.max(dtSeconds, 0), 0.05);
    if (clampedDt > 0) {
      this.world.step(1 / 120, clampedDt, 6);
    }
    const { x, y } = this.bobBody.position;
    // Angle relative to straight down (0, -L): atan2(x, -y) matches Three.js +Z rotation.
    this.angleRad = Math.atan2(x, -y);
    return this.angleRad;
  }

  getAngleRad(): number {
    return this.angleRad;
  }

  getIdealPeriodSeconds(): number {
    return 2 * Math.PI * Math.sqrt(this.params.length / this.params.gravity);
  }

  reset(): void {
    const theta = this.params.initialAngleRad;
    const L = this.params.length;
    this.bobBody.position.set(Math.sin(theta) * L, -Math.cos(theta) * L, 0);
    this.bobBody.velocity.set(0, 0, 0);
    this.bobBody.angularVelocity.set(0, 0, 0);
    this.bobBody.force.set(0, 0, 0);
    this.bobBody.torque.set(0, 0, 0);
    this.angleRad = theta;
  }
}
