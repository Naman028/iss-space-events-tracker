import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Line2 } from "three/examples/jsm/lines/Line2.js";
import { LineGeometry } from "three/examples/jsm/lines/LineGeometry.js";
import { LineMaterial } from "three/examples/jsm/lines/LineMaterial.js";
import type { SatRec } from "satellite.js";
import { DAY_TEXTURE, NIGHT_TEXTURE } from "../../services/gibs";
import { loadTle } from "../../services/tle";
import { EARTH_RADIUS_KM, LonLat, subpoint, subsolarPoint, toScene, trajectory } from "../../utils/geo";
import { isLightTheme } from "../../utils/theme";
import { EARTH_SHADER, GLOW_SHADER } from "./earthShaders";
import { createStation } from "./issModel";

const RAD = Math.PI / 180;

function plainTexture(r: number, g: number, b: number) {
  const texture = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
}

/** A 3D Earth with the station moving along its path. */
export function ThreeEarth({ interactive = false, showPath = false }: { interactive?: boolean; showPath?: boolean }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setProblem("The 3D view needs WebGL, which this browser does not provide");
      return;
    }
    renderer.setPixelRatio(window.devicePixelRatio);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);

    // Plain WebGL lines are always one pixel wide; Line2 can be thicker.
    const line = (opacity: number) => {
      const made = new Line2(
        new LineGeometry(),
        new LineMaterial({ color: 0xfacc15, linewidth: 3, transparent: true, opacity }),
      );
      made.visible = false;
      return made;
    };
    const ahead = line(1);
    const past = line(0.4);

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = container;
      if (!w || !h) return;
      camera.aspect = w / h;
      // Move back on narrow containers so the whole orbit stays in view.
      camera.position.z = 3 / Math.min(1, camera.aspect);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      ahead.material.resolution.set(w, h);
      past.material.resolution.set(w, h);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();

    let live = true;
    const globe = new THREE.Group();
    scene.add(globe);

    const uniforms = {
      dayMap: { value: plainTexture(26, 77, 122) as THREE.Texture },
      nightMap: { value: plainTexture(0, 0, 0) as THREE.Texture },
      sun: { value: new THREE.Vector3(1, 0, 0) },
      daylight: { value: 0 },
    };
    globe.add(new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), new THREE.ShaderMaterial({ uniforms, ...EARTH_SHADER })));
    const loader = new THREE.TextureLoader();
    ([["dayMap", DAY_TEXTURE], ["nightMap", NIGHT_TEXTURE]] as const).forEach(([name, url]) =>
      loader.load(url, (texture) => {
        if (!live) return texture.dispose();
        uniforms[name].value.dispose();
        texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
        uniforms[name].value = texture;
      }),
    );

    // Light for the station only; the Earth shader does its own.
    scene.add(new THREE.AmbientLight(0xffffff, 1.4));
    const sunLight = new THREE.DirectionalLight(0xffffff, 2);
    globe.add(sunLight);

    const { station, wings } = createStation();
    station.scale.setScalar(0.13); // far larger than life, so it can be seen
    station.visible = false;
    globe.add(station, ahead, past);

    // Atmosphere glow.
    scene.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(1.15, 64, 64),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.BackSide,
          blending: THREE.AdditiveBlending,
          ...GLOW_SHADER,
        }),
      ),
    );

    // Star field on a shell well behind the Earth.
    const starPositions: number[] = [];
    for (let i = 0; i < 900; i++) {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(9 + Math.random() * 6);
      starPositions.push(v.x, v.y, v.z);
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
    const stars = new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xffffff, size: 0.04 }));
    scene.add(stars);

    let frame = 0;
    let satrec: SatRec | null = null;
    let lastSlowUpdate = 0;
    let radius = 1.066;
    const drag = { x: 0, y: 0 };
    let pointer: { x: number; y: number } | null = null;

    let retry: ReturnType<typeof setTimeout> | undefined;
    const fetchOrbit = () =>
      loadTle()
        .then((loaded) => {
          if (!live) return;
          satrec = loaded;
          setProblem(null);
        })
        .catch(() => {
          if (!live) return;
          setProblem("Orbit data unavailable. Trying again shortly.");
          retry = setTimeout(fetchOrbit, 35000);
        });
    fetchOrbit();

    const place = (lon: number, lat: number) => new THREE.Vector3(...toScene(lon, lat, radius));
    const setLine = (target: Line2, points: LonLat[]) => {
      target.geometry.dispose();
      target.geometry = new LineGeometry().setPositions(points.flatMap(([lon, lat]) => toScene(lon, lat, radius)));
      target.visible = true;
    };

    // Once a second: the sun and the drawn path barely change between frames.
    const slowUpdate = (now: Date) => {
      const sun = subsolarPoint(now);
      uniforms.sun.value.set(...toScene(sun.lon, sun.lat, 1));
      sunLight.position.copy(uniforms.sun.value).multiplyScalar(5);
      if (satrec && showPath) {
        const path = trajectory(satrec, now);
        setLine(past, path.past);
        setLine(ahead, path.ahead);
      }
    };

    const forward = new THREE.Vector3();
    const up = new THREE.Vector3();
    const right = new THREE.Vector3();
    const basis = new THREE.Matrix4();
    const sunInStation = new THREE.Vector3();
    const inverse = new THREE.Quaternion();

    // Every frame: the station glides along the same path the map shows.
    const moveStation = (now: number) => {
      if (!satrec) return;
      const here = subpoint(satrec, new Date(now));
      const next = subpoint(satrec, new Date(now + 2000));
      if (!here || !next) return;
      radius = 1 + here.altKm / EARTH_RADIUS_KM;
      station.position.copy(place(here.lon, here.lat));
      up.copy(station.position).normalize();
      forward.copy(place(next.lon, next.lat)).sub(station.position);
      right.crossVectors(up, forward).normalize();
      forward.crossVectors(right, up);
      station.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, forward));
      sunInStation.copy(uniforms.sun.value).applyQuaternion(inverse.copy(station.quaternion).invert());
      const angle = Math.atan2(sunInStation.z, sunInStation.y);
      wings.forEach((wing) => (wing.rotation.x = angle));
      station.visible = true;
      // Turn the globe so the station faces the viewer, slightly off-centre so the path has depth.
      globe.rotation.set(here.lat * RAD * 0.6 + 0.35 + drag.x, -Math.PI / 2 - here.lon * RAD + 0.5 + drag.y, 0);
    };

    const canvas = renderer.domElement;
    const down = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!pointer) return;
      drag.x += (e.clientY - pointer.y) * 0.005;
      drag.y += (e.clientX - pointer.x) * 0.005;
      pointer = { x: e.clientX, y: e.clientY };
    };
    const release = () => {
      pointer = null;
    };
    const recentre = () => {
      drag.x = 0;
      drag.y = 0;
    };
    if (interactive) {
      canvas.style.cursor = "grab";
      canvas.style.touchAction = "none";
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", release);
      canvas.addEventListener("pointercancel", release);
      canvas.addEventListener("dblclick", recentre);
    }

    // The globe stays mounted when the theme is switched, so follow it here.
    let shown: boolean | undefined;
    const followTheme = () => {
      const light = isLightTheme();
      if (light === shown) return;
      shown = light;
      uniforms.daylight.value = light ? 1 : 0;
      stars.visible = !light;
      // Yellow disappears against the pale sky.
      [ahead, past].forEach((path) => path.material.color.set(light ? 0xea580c : 0xfacc15));
    };

    const animate = () => {
      frame = requestAnimationFrame(animate);
      followTheme();
      const now = Date.now();
      if (now - lastSlowUpdate >= 1000) {
        // Keep trying each frame until the orbit data has arrived.
        if (satrec) lastSlowUpdate = now;
        slowUpdate(new Date(now));
      }
      moveStation(now);
      stars.rotation.y += 0.0002;
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      live = false;
      cancelAnimationFrame(frame);
      clearTimeout(retry);
      observer.disconnect();
      scene.traverse((object) => {
        const mesh = object as THREE.Mesh;
        mesh.geometry?.dispose();
        const material = mesh.material as (THREE.Material & { map?: THREE.Texture }) | undefined;
        material?.map?.dispose();
        material?.dispose();
      });
      uniforms.dayMap.value.dispose();
      uniforms.nightMap.value.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [interactive, showPath]);

  return (
    <div className="w-full h-full relative">
      <div
        ref={containerRef}
        className="absolute inset-0 overflow-hidden"
        role="img"
        aria-label="3D globe showing day and night on Earth and the International Space Station on its path"
      />
      {problem && (
        <p className="absolute text-xs text-white rounded" style={{ left: 8, bottom: 8, padding: "4px 8px", background: "rgba(2,6,23,0.85)" }} role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
