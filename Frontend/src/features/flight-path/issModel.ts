import * as THREE from "three";

/**
 * A simplified International Space Station built from primitives: truss along x,
 * pressurised modules along z (the direction of flight), y away from the Earth.
 * `wings` turn about the truss to face the sun, as the real arrays do.
 */
export function createStation() {
  const station = new THREE.Group();
  const white = new THREE.MeshPhongMaterial({ color: 0xe8eaf0, emissive: 0x333844 });
  const metal = new THREE.MeshPhongMaterial({ color: 0xa8adb8, emissive: 0x22252c });
  const gold = new THREE.MeshPhongMaterial({ color: 0xc89b3c, emissive: 0x4a3710 });

  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const tube = (radius: number, length: number, axis: "x" | "z") => {
    const geometry = new THREE.CylinderGeometry(radius, radius, length, 16);
    if (axis === "z") geometry.rotateX(Math.PI / 2);
    else geometry.rotateZ(Math.PI / 2);
    return geometry;
  };

  add(station, new THREE.BoxGeometry(2.2, 0.07, 0.07), metal); // main truss
  add(station, tube(0.11, 0.55, "z"), white, 0, -0.08, 0.28); // forward laboratory
  add(station, tube(0.12, 0.5, "z"), white, 0, -0.08, -0.24); // service modules
  add(station, tube(0.07, 0.35, "z"), metal, 0, -0.08, -0.65);
  add(station, tube(0.09, 0.62, "x"), white, 0, -0.08, 0.38); // side laboratories
  add(station, new THREE.SphereGeometry(0.07, 16, 12), gold, 0, -0.08, 0.6); // docking node
  for (const x of [-0.34, 0.34]) add(station, new THREE.BoxGeometry(0.2, 0.015, 0.46), white, x, 0, -0.3); // radiators

  // Solar cells, drawn once.
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 256;
  const paint = canvas.getContext("2d")!;
  paint.fillStyle = "#c28a2c";
  paint.fillRect(0, 0, 64, 256);
  paint.fillStyle = "#1c2f6b";
  for (let x = 0; x < 4; x++) for (let y = 0; y < 16; y++) paint.fillRect(2 + x * 15.5, 2 + y * 15.8, 14, 14);
  const cells = new THREE.CanvasTexture(canvas);
  cells.colorSpace = THREE.SRGBColorSpace;
  const array = new THREE.MeshBasicMaterial({ map: cells, side: THREE.DoubleSide });

  const wings: THREE.Group[] = [];
  for (const x of [-1.05, -0.74, 0.74, 1.05]) {
    const wing = new THREE.Group();
    wing.position.x = x;
    for (const z of [-0.5, 0.5]) add(wing, new THREE.BoxGeometry(0.24, 0.008, 0.82), array, 0, 0, z);
    add(wing, tube(0.012, 1.86, "z"), metal);
    station.add(wing);
    wings.push(wing);
  }
  return { station, wings };
}
