
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";

// ======================================
// CREATE 3D SCAN MESH
// ======================================

export function createScanMesh(points = []) {
  const positions = [];
  const indices = [];

  const radius = 0.025;

  // Octahedron geometry for each scan point
  const vertices = [
    [0, radius, 0],
    [radius, 0, 0],
    [0, 0, radius],
    [-radius, 0, 0],
    [0, 0, -radius],
    [0, -radius, 0],
  ];

  const faces = [
    [0, 1, 2],
    [0, 2, 3],
    [0, 3, 4],
    [0, 4, 1],
    [5, 2, 1],
    [5, 3, 2],
    [5, 4, 3],
    [5, 1, 4],
  ];

  // ==================================
  // PROCESS EACH POINT
  // ==================================

  points.forEach((point) => {
    const x = Number(point.x);
    const y = Number(point.y);
    const z = Number(point.z);

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      !Number.isFinite(z)
    ) {
      return;
    }

    // Point transform
    const rotation = new THREE.Euler(
      ...(point.rotation || [0, 0, 0])
    );

    const scale = new THREE.Vector3(
      ...(point.scale || [1, 1, 1])
    );

    const position = new THREE.Vector3(x, y, z);

    // Create transformation matrix
    const quaternion = new THREE.Quaternion()
      .setFromEuler(rotation);

    const pointMatrix = new THREE.Matrix4().compose(
      position,
      quaternion,
      scale
    );

    const baseIndex = positions.length / 3;

    // Transform every vertex
    vertices.forEach(([vx, vy, vz]) => {
      const vertex = new THREE.Vector3(vx, vy, vz);

      vertex.applyMatrix4(pointMatrix);

      positions.push(
        vertex.x,
        vertex.y,
        vertex.z
      );
    });

    // Add triangle faces
    faces.forEach(([a, b, c]) => {
      indices.push(
        baseIndex + a,
        baseIndex + b,
        baseIndex + c
      );
    });
  });

  // ==================================
  // BUILD BUFFER GEOMETRY
  // ==================================

  const geometry = new THREE.BufferGeometry();

  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  );

  geometry.setIndex(indices);

  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  // ==================================
  // MATERIAL
  // ==================================

  const material = new THREE.MeshStandardMaterial({
    color: "#38bdf8",
    roughness: 0.5,
    metalness: 0.1,
  });

  // ==================================
  // CREATE MESH
  // ==================================

  const mesh = new THREE.Mesh(geometry, material);

  mesh.name = "3DSPACE_Scan_Map";

  mesh.userData.isScanMap = true;
  mesh.userData.pointCount = points.length;

  return mesh;
}

// ======================================
// EXPORT SCAN AS GLB
// ======================================

export async function exportScanGLB(points = []) {
  // Validate scan data
  const validPoints = points.filter((point) => (
    Number.isFinite(Number(point.x)) &&
    Number.isFinite(Number(point.y)) &&
    Number.isFinite(Number(point.z))
  ));

  if (!validPoints.length) {
    throw new Error(
      "No valid scan points available to export."
    );
  }

  // Create final mesh
  const mesh = createScanMesh(validPoints);

  const exporter = new GLTFExporter();

  try {
    // Convert Three.js mesh into binary GLB
    const result = await new Promise((resolve, reject) => {
      exporter.parse(
        mesh,
        resolve,
        reject,
        {
          binary: true,
          onlyVisible: true,
        }
      );
    });

    // Create downloadable file
    const blob = new Blob([result], {
      type: "model/gltf-binary",
    });

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = url;

    link.download =
      `3DSPACE_Scan_${Date.now()}.glb`;

    document.body.appendChild(link);

    link.click();

    link.remove();

    // Release browser memory
    window.setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 2000);

    return true;

  } catch (error) {
    console.error("GLB Export Failed:", error);
    throw error;

  } finally {
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
}
