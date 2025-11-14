import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { VRButton } from "three/addons/webxr/VRButton.js";

import {
  createScene,
  createCamera,
  createRenderer,
  addLights,
  enableOrbitControls,
  handleResize,
} from "./common.js";

const scene = createScene();
addLights(scene);

const camera = createCamera();
const renderer = createRenderer();

const container = document.getElementById("canvas-container");
container.appendChild(renderer.domElement);

// Botón VR
document.body.appendChild(VRButton.createButton(renderer));

// Controles (PC)
const controls = enableOrbitControls(camera, renderer);
handleResize(camera, renderer);

// ========= TEXTURAS =========
const texLoader = new THREE.TextureLoader();

// ⚠ Asegúrate que estos archivos estén en: assets/models/
const pisoTex   = texLoader.load("assets/models/Terrazzo_Tile_Light.jpg");
const vidrioTex = texLoader.load("assets/models/Translucent_Glass_Safety.jpg");

// ⚠ CAMBIA ESTE NOMBRE POR EL DE TU ARCHIVO REAL DE TECHO
// por ejemplo: "assets/models/Techo_Blanco.jpg"
const techoTex  = texLoader.load("assets/models/Terrazzo_Tile_Light.jpg");

// Piso loseta
pisoTex.wrapS = pisoTex.wrapT = THREE.RepeatWrapping;
pisoTex.repeat.set(6, 6);

const pisoMaterial = new THREE.MeshStandardMaterial({
  map: pisoTex,
  color: 0xffffff,
  depthWrite: false,
});

// Vidrio
vidrioTex.wrapS = vidrioTex.wrapT = THREE.RepeatWrapping;
vidrioTex.repeat.set(4, 2);

const vidrioMaterial = new THREE.MeshStandardMaterial({
  map: vidrioTex,
  transparent: true,
  opacity: 0.85,
  side: THREE.DoubleSide,
  depthWrite: false,
});

// Techo
techoTex.wrapS = techoTex.wrapT = THREE.RepeatWrapping;
// Ajusta si quieres que se repita más o menos la textura del techo
techoTex.repeat.set(2, 2);

const techoMaterial = new THREE.MeshStandardMaterial({
  map: techoTex,
  color: 0xffffff,
  side: THREE.DoubleSide,
});

// Grupo que contiene TODO el salón
const room = new THREE.Group();
scene.add(room);

// ========= CARGAR EL FBX =========
const loader = new FBXLoader();

loader.load(
  "assets/models/Escenario.fbx",
  (fbx) => {
    fbx.scale.setScalar(1);

    const meshes = [];

    // Respetar materiales de SketchUp y recolectar meshes
    fbx.traverse((child) => {
      if (!child.isMesh) return;
      if (child.material) {
        child.material.side = THREE.DoubleSide;
        child.material.needsUpdate = true;
      }
      meshes.push(child);
    });

    room.add(fbx);

    // Caja del salón (ya dentro de room)
    const box = new THREE.Box3().setFromObject(room);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    // ---------- 1) PISO CON LOSETA ENCIMA ----------
    const pisoWidth = size.x * 0.98;
    const pisoDepth = size.z * 0.98;
    const pisoY = box.min.y + 0.03;

    const pisoGeo = new THREE.PlaneGeometry(pisoWidth, pisoDepth);
    const pisoMesh = new THREE.Mesh(pisoGeo, pisoMaterial);
    pisoMesh.rotation.x = -Math.PI / 2;
    pisoMesh.position.set(center.x, pisoY, center.z);
    pisoMesh.renderOrder = 5;
    room.add(pisoMesh);

    // ---------- 2) PANEL DE VIDRIO EN LA PARED LATERAL ----------
    const ventanaWidth  = size.z * 0.9;
    const ventanaHeight = size.y * 0.4;
    const ventanaY      = box.min.y + size.y * 0.6;

    const ventanaGeo = new THREE.PlaneGeometry(ventanaWidth, ventanaHeight);
    const ventanaMesh = new THREE.Mesh(ventanaGeo, vidrioMaterial);

    // Pared lateral izquierda
    ventanaMesh.position.set(box.min.x + 0.15, ventanaY, center.z);
    ventanaMesh.rotation.y = Math.PI / 2;
    ventanaMesh.renderOrder = 10;
    room.add(ventanaMesh);

    // ---------- 3) DETECTAR TECHO Y APLICAR TEXTURA ----------
    let techoMesh = null;
    let mejorScore = -Infinity;

    const worldBox = new THREE.Box3();
    const sizeMesh = new THREE.Vector3();
    const centerMesh = new THREE.Vector3();

    for (const m of meshes) {
      m.updateWorldMatrix(true, false);
      m.geometry.computeBoundingBox();
      worldBox.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
      worldBox.getSize(sizeMesh);
      worldBox.getCenter(centerMesh);

      const thickness = sizeMesh.y;
      const area = sizeMesh.x * sizeMesh.z;
      const yTop = worldBox.max.y;

      // Queremos: área grande, delgado, y lo más alto posible
      if (area < 1) continue; // descarta cosas pequeñas

      const esDelgado = thickness < 0.4;
      if (!esDelgado) continue;

      const score = area + yTop * 5; // área grande + lo alto que esté

      if (score > mejorScore) {
        mejorScore = score;
        techoMesh = m;
      }
    }

    if (techoMesh) {
      techoMesh.material = techoMaterial;
      techoMesh.material.needsUpdate = true;
      console.log("Mesh detectado como TECHO:", techoMesh.name, "score:", mejorScore);
    } else {
      console.warn("⚠ No se pudo detectar automáticamente el techo");
    }

    // ---------- 4) CENTRAR TODO EL SALÓN EN EL ORIGEN ----------
    const offset = new THREE.Vector3(
      (box.min.x + box.max.x) / 2, // centro en X
      box.min.y,                   // nivel del piso
      (box.min.z + box.max.z) / 2  // centro en Z
    );

    room.position.sub(offset);

    // ---------- 5) POSICIÓN CÁMARA (PC) ----------
    const alturaOjos = 1.6;

    camera.position.set(0, alturaOjos, size.z * 0.7);
    controls.target.set(0, alturaOjos - 0.3, 0);
    controls.update();

    camera.near = 0.05;
    camera.far  = Math.max(size.x, size.y, size.z) * 5;
    camera.updateProjectionMatrix();

    console.log("Tamaño salón:", size);
    console.log("Centro original:", center);
    console.log("room.position (desplazado):", room.position);
  },
  (xhr) => {
    console.log(`Escenario: ${(xhr.loaded / xhr.total) * 100}% cargado`);
  },
  (error) => {
    console.error("Error al cargar Escenario.fbx", error);
  }
);

// ========= LOOP =========
renderer.setAnimationLoop(() => {
  controls.update();
  renderer.render(scene, camera);
});
