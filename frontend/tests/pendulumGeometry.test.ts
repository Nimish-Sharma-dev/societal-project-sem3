import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

interface Accessor { bufferView: number; count: number }
interface Primitive { attributes: { POSITION: number; NORMAL: number }; indices: number }
interface Glb {
  accessors: Accessor[];
  bufferViews: { byteOffset: number }[];
  meshes: { name: string; primitives: Primitive[] }[];
}

describe("generated pendulum geometry", () => {
  it("uses outward-facing triangles consistent with the supplied normals", () => {
    const data = readFileSync(resolve("public/modules/pendulum/model.glb"));
    const jsonLength = data.readUInt32LE(12);
    const glb = JSON.parse(data.toString("utf8", 20, 20 + jsonLength)) as Glb;
    const binaryStart = 28 + jsonLength;
    const offset = (index: number) => binaryStart + glb.bufferViews[glb.accessors[index].bufferView].byteOffset;
    for (const mesh of glb.meshes) {
      const primitive = mesh.primitives[0];
      const position = offset(primitive.attributes.POSITION);
      const normal = offset(primitive.attributes.NORMAL);
      const indices = offset(primitive.indices);
      const count = glb.accessors[primitive.indices].count;
      const vector = (start: number, index: number) =>
        [0, 1, 2].map((axis) => data.readFloatLE(start + 4 * (index * 3 + axis)));
      let faces = 0;
      for (let i = 0; i < count; i += 3) {
        const ids = [0, 1, 2].map((j) => data.readUInt16LE(indices + 2 * (i + j)));
        const [a, b, c] = ids.map((id) => vector(position, id));
        const u = b.map((v, j) => v - a[j]);
        const v = c.map((n, j) => n - a[j]);
        const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const n = vector(normal, ids[0]);
        const dot = cross.reduce((sum, value, j) => sum + value * n[j], 0);
        if (Math.hypot(...cross) > 1e-10) {
          expect(dot, mesh.name).toBeGreaterThan(0);
          faces++;
        }
      }
      expect(faces, mesh.name).toBeGreaterThan(0);
    }
  });
});
