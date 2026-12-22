import { describe, expect, it } from "vitest";
import { DEFAULT_PENDULUM_PARAMS, PendulumSimulation } from "../src/modules/pendulumSimulation";

describe("PendulumSimulation (cannon-es)", () => {
  it("oscillates under gravity and resets cleanly", () => {
    const sim = new PendulumSimulation();
    const initial = sim.getAngleRad();
    expect(initial).toBeCloseTo(DEFAULT_PENDULUM_PARAMS.initialAngleRad);

    let minAngle = initial;
    for (let i = 0; i < 90; i++) {
      const a = sim.step(1 / 60);
      if (a < minAngle) minAngle = a;
    }
    expect(minAngle).toBeLessThan(0);

    sim.reset();
    expect(sim.getAngleRad()).toBeCloseTo(initial);
  });

  it("reports ideal small-angle period close to 2*pi*sqrt(L/g)", () => {
    const sim = new PendulumSimulation({ length: 1.2, gravity: 9.81 });
    expect(sim.getIdealPeriodSeconds()).toBeCloseTo(2 * Math.PI * Math.sqrt(1.2 / 9.81), 5);
  });
});
