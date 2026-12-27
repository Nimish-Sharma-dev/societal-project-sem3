#!/usr/bin/env node
/**
 * Original procedural glTF 2.0 binary (.glb) generator for the Simple Pendulum module.
 * Zero external dependencies — writes a clean GLB directly from primitive meshes.
 *
 * Hierarchy:
 *   PendulumAssembly (root)
 *     - StandBase       (y in [0.00, 0.08], intentionally resting on y=0 to test Box3 centring)
 *     - StandPillar     (offset back at z = -0.35)
 *     - CrossArm        (reaches forward from pillar to pivot at z = 0)
 *     - PivotPin        (cylinder along Z at [0, 1.70, 0])
 *     - PendulumPivot   (transform node at [0, 1.70, 0]; rotated around Z by cannon-es)
 *         - Rod         (hangs from y=0 down to y=-1.20 in local pivot space)
 *         - Bob         (UV sphere centered at y=-1.20 in local pivot space)
 *         - BobRing     (luminous equator collar for clear visual orientation)
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, "../frontend/public/modules/pendulum/model.glb");

function createBox(w, h, d, offset = [0, 0, 0]) {
  const [ox, oy, oz] = offset;
  const hw = w / 2, hh = h / 2, hd = d / 2;
  const faces = [
    { n: [0, 0, 1], v: [[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]] },
    { n: [0, 0, -1], v: [[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]] },
    { n: [1, 0, 0], v: [[hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd]] },
    { n: [-1, 0, 0], v: [[-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd]] },
    { n: [0, 1, 0], v: [[-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd]] },
    { n: [0, -1, 0], v: [[-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd]] },
  ];
  const positions = [];
  const normals = [];
  const indices = [];
  faces.forEach((f, fi) => {
    const base = fi * 4;
    for (const [x, y, z] of f.v) {
      positions.push(x + ox, y + oy, z + oz);
      normals.push(f.n[0], f.n[1], f.n[2]);
    }
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  });
  return { positions, normals, indices };
}

function createCylinder(radius, height, radialSegs = 20, axis = "y", offset = [0, 0, 0]) {
  const [ox, oy, oz] = offset;
  const hh = height / 2;
  const positions = [];
  const normals = [];
  const indices = [];

  const toAxis = (x, y, z) => {
    if (axis === "z") return [x + ox, z + oy, y + oz];
    if (axis === "x") return [y + ox, x + oy, z + oz];
    return [x + ox, y + oy, z + oz];
  };
  const normAxis = (x, y, z) => {
    if (axis === "z") return [x, z, y];
    if (axis === "x") return [y, x, z];
    return [x, y, z];
  };

  // Side surface
  for (let i = 0; i <= radialSegs; i++) {
    const theta = (i / radialSegs) * Math.PI * 2;
    const cx = Math.cos(theta);
    const cz = Math.sin(theta);
    positions.push(...toAxis(radius * cx, hh, radius * cz));
    normals.push(...normAxis(cx, 0, cz));
    positions.push(...toAxis(radius * cx, -hh, radius * cz));
    normals.push(...normAxis(cx, 0, cz));
  }
  for (let i = 0; i < radialSegs; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }

  // Caps
  const topCenter = positions.length / 3;
  positions.push(...toAxis(0, hh, 0));
  normals.push(...normAxis(0, 1, 0));
  for (let i = 0; i <= radialSegs; i++) {
    const theta = (i / radialSegs) * Math.PI * 2;
    positions.push(...toAxis(radius * Math.cos(theta), hh, radius * Math.sin(theta)));
    normals.push(...normAxis(0, 1, 0));
  }
  for (let i = 0; i < radialSegs; i++) {
    indices.push(topCenter, topCenter + 1 + i + 1, topCenter + 1 + i);
  }

  const botCenter = positions.length / 3;
  positions.push(...toAxis(0, -hh, 0));
  normals.push(...normAxis(0, -1, 0));
  for (let i = 0; i <= radialSegs; i++) {
    const theta = (i / radialSegs) * Math.PI * 2;
    positions.push(...toAxis(radius * Math.cos(theta), -hh, radius * Math.sin(theta)));
    normals.push(...normAxis(0, -1, 0));
  }
  for (let i = 0; i < radialSegs; i++) {
    indices.push(botCenter, botCenter + 1 + i, botCenter + 1 + i + 1);
  }

  // Swapping axes for X/Z is a reflection, so reverse triangle winding.
  if (axis !== "y") {
    for (let i = 0; i < indices.length; i += 3) {
      [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
    }
  }

  return { positions, normals, indices };
}

function createSphere(radius, widthSegs = 28, heightSegs = 18, offset = [0, 0, 0]) {
  const [ox, oy, oz] = offset;
  const positions = [];
  const normals = [];
  const indices = [];

  for (let y = 0; y <= heightSegs; y++) {
    const v = y / heightSegs;
    const phi = v * Math.PI;
    for (let x = 0; x <= widthSegs; x++) {
      const u = x / widthSegs;
      const theta = u * Math.PI * 2;
      const nx = -Math.cos(theta) * Math.sin(phi);
      const ny = Math.cos(phi);
      const nz = Math.sin(theta) * Math.sin(phi);
      positions.push(radius * nx + ox, radius * ny + oy, radius * nz + oz);
      normals.push(nx, ny, nz);
    }
  }
  const stride = widthSegs + 1;
  for (let y = 0; y < heightSegs; y++) {
    for (let x = 0; x < widthSegs; x++) {
      const a = y * stride + x;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (y !== 0) indices.push(a, d, b);
      if (y !== heightSegs - 1) indices.push(a, c, d);
    }
  }
  return { positions, normals, indices };
}

function createTorus(majorR, minorR, radialSegs = 12, tubularSegs = 32, offset = [0, 0, 0]) {
  const [ox, oy, oz] = offset;
  const positions = [];
  const normals = [];
  const indices = [];
  for (let j = 0; j <= radialSegs; j++) {
    const v = (j / radialSegs) * Math.PI * 2;
    const cv = Math.cos(v), sv = Math.sin(v);
    for (let i = 0; i <= tubularSegs; i++) {
      const u = (i / tubularSegs) * Math.PI * 2;
      const cu = Math.cos(u), su = Math.sin(u);
      const x = (majorR + minorR * cv) * cu;
      const y = minorR * sv;
      const z = (majorR + minorR * cv) * su;
      const nx = cv * cu;
      const ny = sv;
      const nz = cv * su;
      positions.push(x + ox, y + oy, z + oz);
      normals.push(nx, ny, nz);
    }
  }
  const stride = tubularSegs + 1;
  for (let j = 0; j < radialSegs; j++) {
    for (let i = 0; i < tubularSegs; i++) {
      const a = j * stride + i;
      const b = a + stride;
      const c = b + 1;
      const d = a + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  return { positions, normals, indices };
}

function computeMinMax3(arr) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < arr.length; i += 3) {
    if (arr[i] < min[0]) min[0] = arr[i];
    if (arr[i + 1] < min[1]) min[1] = arr[i + 1];
    if (arr[i + 2] < min[2]) min[2] = arr[i + 2];
    if (arr[i] > max[0]) max[0] = arr[i];
    if (arr[i + 1] > max[1]) max[1] = arr[i + 1];
    if (arr[i + 2] > max[2]) max[2] = arr[i + 2];
  }
  return { min, max };
}

function buildGlb() {
  const chunks = [];
  let byteOffset = 0;
  const bufferViews = [];
  const accessors = [];

  function pad4(buf) {
    const rem = buf.length % 4;
    if (rem === 0) return buf;
    return Buffer.concat([buf, Buffer.alloc(4 - rem, 0)]);
  }

  function appendData(buf, target) {
    const padded = pad4(buf);
    const viewIndex = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset,
      byteLength: buf.length,
      target,
    });
    chunks.push(padded);
    byteOffset += padded.length;
    return viewIndex;
  }

  function addMesh(name, geom, materialIndex) {
    const posBuf = Buffer.from(new Float32Array(geom.positions).buffer);
    const normBuf = Buffer.from(new Float32Array(geom.normals).buffer);
    const idxArray = new Uint16Array(geom.indices);
    const idxBuf = Buffer.from(idxArray.buffer);

    const posView = appendData(posBuf, 34962);
    const normView = appendData(normBuf, 34962);
    const idxView = appendData(idxBuf, 34963);

    const { min, max } = computeMinMax3(geom.positions);
    const posAcc = accessors.length;
    accessors.push({
      bufferView: posView,
      componentType: 5126,
      count: geom.positions.length / 3,
      type: "VEC3",
      min,
      max,
    });
    const normAcc = accessors.length;
    accessors.push({
      bufferView: normView,
      componentType: 5126,
      count: geom.normals.length / 3,
      type: "VEC3",
    });
    const idxAcc = accessors.length;
    accessors.push({
      bufferView: idxView,
      componentType: 5123,
      count: geom.indices.length,
      type: "SCALAR",
    });

    return {
      name,
      primitives: [
        {
          attributes: { POSITION: posAcc, NORMAL: normAcc },
          indices: idxAcc,
          material: materialIndex,
        },
      ],
    };
  }

  // Luminous materials designed to read sharply against pure #000000 for Pepper's Ghost.
  const materials = [
    {
      name: "StandMat",
      pbrMetallicRoughness: {
        baseColorFactor: [0.16, 0.56, 0.72, 1.0],
        metallicFactor: 0.35,
        roughnessFactor: 0.35,
      },
      emissiveFactor: [0.05, 0.22, 0.30],
    },
    {
      name: "PivotMat",
      pbrMetallicRoughness: {
        baseColorFactor: [0.85, 0.96, 1.0, 1.0],
        metallicFactor: 0.2,
        roughnessFactor: 0.2,
      },
      emissiveFactor: [0.45, 0.75, 0.85],
    },
    {
      name: "RodMat",
      pbrMetallicRoughness: {
        baseColorFactor: [0.55, 0.95, 1.0, 1.0],
        metallicFactor: 0.1,
        roughnessFactor: 0.25,
      },
      emissiveFactor: [0.22, 0.72, 0.85],
    },
    {
      name: "BobMat",
      pbrMetallicRoughness: {
        baseColorFactor: [1.0, 0.78, 0.26, 1.0],
        metallicFactor: 0.45,
        roughnessFactor: 0.22,
      },
      emissiveFactor: [0.65, 0.42, 0.08],
    },
    {
      name: "RingMat",
      pbrMetallicRoughness: {
        baseColorFactor: [0.35, 1.0, 0.85, 1.0],
        metallicFactor: 0.1,
        roughnessFactor: 0.2,
      },
      emissiveFactor: [0.2, 0.85, 0.72],
    },
  ];

  // Pendulum dimensions (pivot sits at [0, 1.70, 0], rod length = 1.20).
  const meshes = [
    addMesh("StandBase", createBox(0.95, 0.08, 0.92, [0, 0.04, -0.10]), 0),
    addMesh("StandPillar", createCylinder(0.042, 1.66, 20, "y", [0, 0.91, -0.36]), 0),
    addMesh("CrossArm", createBox(0.09, 0.07, 0.46, [0, 1.70, -0.16]), 0),
    addMesh("PivotPin", createCylinder(0.055, 0.16, 20, "z", [0, 1.70, 0.0]), 1),
    addMesh("Rod", createCylinder(0.018, 1.20, 16, "y", [0, -0.60, 0.0]), 2),
    addMesh("Bob", createSphere(0.165, 48, 32, [0, -1.20, 0.0]), 3),
    addMesh("BobRing", createTorus(0.185, 0.016, 10, 32, [0, -1.20, 0.0]), 4),
  ];

  // Node hierarchy: PendulumPivot is index 4, children are Rod (5), Bob (6), BobRing (7).
  const nodes = [
    { name: "StandBase", mesh: 0 },
    { name: "StandPillar", mesh: 1 },
    { name: "CrossArm", mesh: 2 },
    { name: "PivotPin", mesh: 3 },
    { name: "PendulumPivot", translation: [0, 1.70, 0], children: [5, 6, 7] },
    { name: "Rod", mesh: 4 },
    { name: "Bob", mesh: 5 },
    { name: "BobRing", mesh: 6 },
    { name: "PendulumAssembly", children: [0, 1, 2, 3, 4] },
  ];

  const binBuf = Buffer.concat(chunks);
  const gltf = {
    asset: {
      version: "2.0",
      generator: "societal-project-sem3 original pendulum generator",
    },
    scene: 0,
    scenes: [{ name: "SimplePendulum", nodes: [8] }],
    nodes,
    materials,
    meshes,
    bufferViews,
    accessors,
    buffers: [{ byteLength: binBuf.length }],
  };

  let jsonBuf = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonRem = jsonBuf.length % 4;
  if (jsonRem !== 0) {
    jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(4 - jsonRem, 0x20)]);
  }

  const totalLen = 12 + 8 + jsonBuf.length + 8 + binBuf.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binBuf.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  return Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binBuf]);
}

fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
const glb = buildGlb();
fs.writeFileSync(OUT_PATH, glb);
console.log(`Wrote ${OUT_PATH} (${glb.length} bytes)`);
