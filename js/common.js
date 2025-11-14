import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export function createScene() {
  const scene = new THREE.Scene();
  // Fondo verde tipo SketchUp
  scene.background = new THREE.Color(0xa5d19e);
  return scene;
}

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(
    60,
    window.innerWidth / window.innerHeight,
    0.1,
    2000
  );
  camera.position.set(4, 2, 4);
  return camera;
}

export function createRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.xr.enabled = true;
  return renderer;
}

export function addLights(scene) {
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1.0);
  hemi.position.set(0, 20, 0);
  scene.add(hemi);

  const dir = new THREE.DirectionalLight(0xffffff, 0.7);
  dir.position.set(10, 15, 8);
  scene.add(dir);
}

export function enableOrbitControls(camera, renderer) {
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1.2, 0);
  controls.enableDamping = true;

  // Zoom y pan habilitados en PC
  controls.enableZoom = true;
  controls.enablePan = true;
  controls.minDistance = 1;
  controls.maxDistance = 30;

  return controls;
}

export function handleResize(camera, renderer) {
  window.addEventListener("resize", () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}
