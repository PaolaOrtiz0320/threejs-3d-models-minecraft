// main.js — Minecraft ORIGINAL + Personalización "Desierto"
// Mantiene: Stats, FirstPersonControls, ImprovedNoise, BufferGeometryUtils, ruido Perlin, loop, etc.
// Cambios marcados con // CAMBIO:

import * as THREE from 'three';

import Stats from 'three/addons/libs/stats.module.js';

import { FirstPersonControls } from 'three/addons/controls/FirstPersonControls.js';
import { ImprovedNoise } from 'three/addons/math/ImprovedNoise.js';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

let container, stats;

let camera, controls, scene, renderer;

const worldWidth = 128, worldDepth = 128;
const worldHalfWidth = worldWidth / 2;
const worldHalfDepth = worldDepth / 2;
const data = generateHeight(worldWidth, worldDepth);

const clock = new THREE.Clock();

// CAMBIO: colores de bioma desierto (cielo/niebla/luz)
const DESERT_SKY = 0xffeccc;
const DESERT_FOG_NEAR = 1500;
const DESERT_FOG_FAR  = 12000;

init();

function init() {

  container = document.getElementById('container');

  camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 20000);
  camera.position.y = getY(worldHalfWidth, worldHalfDepth) * 100 + 100;

  scene = new THREE.Scene();
  // CAMBIO: fondo cálido y niebla de desierto
  scene.background = new THREE.Color(DESERT_SKY);
  scene.fog = new THREE.Fog(DESERT_SKY, DESERT_FOG_NEAR, DESERT_FOG_FAR);

  // ====== Geometría voxel (IGUAL que el original) ======
  const matrix = new THREE.Matrix4();

  const pxGeometry = new THREE.PlaneGeometry(100, 100);
  pxGeometry.attributes.uv.array[1] = 0.5;
  pxGeometry.attributes.uv.array[3] = 0.5;
  pxGeometry.rotateY(Math.PI / 2);
  pxGeometry.translate(50, 0, 0);

  const nxGeometry = new THREE.PlaneGeometry(100, 100);
  nxGeometry.attributes.uv.array[1] = 0.5;
  nxGeometry.attributes.uv.array[3] = 0.5;
  nxGeometry.rotateY(- Math.PI / 2);
  nxGeometry.translate(- 50, 0, 0);

  const pyGeometry = new THREE.PlaneGeometry(100, 100);
  pyGeometry.attributes.uv.array[5] = 0.5;
  pyGeometry.attributes.uv.array[7] = 0.5;
  pyGeometry.rotateX(- Math.PI / 2);
  pyGeometry.translate(0, 50, 0);

  const pzGeometry = new THREE.PlaneGeometry(100, 100);
  pzGeometry.attributes.uv.array[1] = 0.5;
  pzGeometry.attributes.uv.array[3] = 0.5;
  pzGeometry.translate(0, 0, 50);

  const nzGeometry = new THREE.PlaneGeometry(100, 100);
  nzGeometry.attributes.uv.array[1] = 0.5;
  nzGeometry.attributes.uv.array[3] = 0.5;
  nzGeometry.rotateY(Math.PI);
  nzGeometry.translate(0, 0, - 50);

  const geometries = [];

  for (let z = 0; z < worldDepth; z++) {
    for (let x = 0; x < worldWidth; x++) {

      const h = getY(x, z);

      matrix.makeTranslation(
        x * 100 - worldHalfWidth * 100,
        h * 100,
        z * 100 - worldHalfDepth * 100
      );

      const px = getY(x + 1, z);
      const nx = getY(x - 1, z);
      const pz = getY(x, z + 1);
      const nz = getY(x, z - 1);

      geometries.push(pyGeometry.clone().applyMatrix4(matrix));

      if ((px !== h && px !== h + 1) || x === 0) {
        geometries.push(pxGeometry.clone().applyMatrix4(matrix));
      }
      if ((nx !== h && nx !== h + 1) || x === worldWidth - 1) {
        geometries.push(nxGeometry.clone().applyMatrix4(matrix));
      }
      if ((pz !== h && pz !== h + 1) || z === worldDepth - 1) {
        geometries.push(pzGeometry.clone().applyMatrix4(matrix));
      }
      if ((nz !== h && nz !== h + 1) || z === 0) {
        geometries.push(nzGeometry.clone().applyMatrix4(matrix));
      }

    }
  }

  const geometry = BufferGeometryUtils.mergeGeometries(geometries);
  geometry.computeBoundingSphere();

  // ====== Material del terreno (arena) ======
  // CAMBIO: intenta cargar textura de arena; si falla, usa color arena.
  let terrainMaterial;
  const loader = new THREE.TextureLoader();
  loader.load(
    'textures/minecraft/sand.png', // <-- agrega este archivo si quieres textura
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      terrainMaterial = new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geometry, terrainMaterial);
      scene.add(mesh);
    },
    undefined,
    // onError: fallback a color liso
    () => {
      terrainMaterial = new THREE.MeshLambertMaterial({ color: 0xead196, side: THREE.DoubleSide }); // arena lisa
      const mesh = new THREE.Mesh(geometry, terrainMaterial);
      scene.add(mesh);
    }
  );

  // ====== Luces ======
  // CAMBIO: ambient y direccional cálidas
  const ambientLight = new THREE.AmbientLight(0xfff6d5, 1.5);
  scene.add(ambientLight);

  const directionalLight = new THREE.DirectionalLight(0xfff1b1, 3.0);
  directionalLight.position.set(300, 600, 250).normalize();
  scene.add(directionalLight);

  // ====== Renderer / Controles / Stats (igual) ======
  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setAnimationLoop(animate);
  container.appendChild(renderer.domElement);

  controls = new FirstPersonControls(camera, renderer.domElement);
  controls.movementSpeed = 1000;
  controls.lookSpeed = 0.125;
  controls.lookVertical = true;

  stats = new Stats();
  container.appendChild(stats.dom);

  // ====== Cactus de desierto (añadidos sobre el terreno) ======
  // CAMBIO: elementos distintivos del bioma
  addDesertCacti(70); // cantidad de cactus

  window.addEventListener('resize', onWindowResize);
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);

  controls.handleResize();
}

// ====== Utilidades del bioma desierto ======
// Coloca cactus en celdas con poca pendiente para que no floten ni atraviesen laderas.
function addDesertCacti(count = 60) {
  const cactusMat = new THREE.MeshLambertMaterial({ color: 0x1a8f4d });

  let placed = 0;
  let guard = 0;

  while (placed < count && guard < count * 20) {
    guard++;

    const x = Math.floor(Math.random() * worldWidth);
    const z = Math.floor(Math.random() * worldDepth);

    // Evita los bordes
    if (x <= 1 || z <= 1 || x >= worldWidth - 2 || z >= worldDepth - 2) continue;

    // Calcula "pendiente" local
    const slope =
      Math.abs(getY(x + 1, z) - getY(x - 1, z)) +
      Math.abs(getY(x, z + 1) - getY(x, z - 1));

    if (slope > 2) continue; // muy inclinado, descarta

    // Posición en mundo (centro del bloque superior)
    const wx = x * 100 - worldHalfWidth * 100;
    const wz = z * 100 - worldHalfDepth * 100;
    const topY = getY(x, z) * 100 + 50;

    // Tamaño de cactus
    const h = 120 + Math.random() * 220;   // 1.2–3.4 bloques de alto
    const r = 12 + Math.random() * 6;

    // Prismas (cilindro) o cajas: elige cilindro para variar la silueta
    const cactus = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), cactusMat);
    cactus.position.set(wx, topY + h / 2, wz);
    scene.add(cactus);

    // Brazos ocasionales (ramas)
    if (Math.random() < 0.35) {
      const armH = 40 + Math.random() * 60;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.6, armH, 10), cactusMat);
      arm.rotation.z = Math.PI / 2;
      arm.position.set(wx + (Math.random() < 0.5 ? r : -r), topY + h * 0.6, wz);
      scene.add(arm);
    }

    placed++;
  }
}

function generateHeight(width, height) {
  const data = [], perlin = new ImprovedNoise(),
    size = width * height, z = Math.random() * 100;

  let quality = 2;

  for (let j = 0; j < 4; j++) {

    if (j === 0) for (let i = 0; i < size; i++) data[i] = 0;

    for (let i = 0; i < size; i++) {
      const x = i % width, y = (i / width) | 0;
      data[i] += perlin.noise(x / quality, y / quality, z) * quality;
    }

    quality *= 4;
  }

  return data;
}

function getY(x, z) {
  return (data[x + z * worldWidth] * 0.15) | 0;
}

// ====== Animación (igual) ======
function animate() {
  render();
  stats.update();
}

function render() {
  controls.update(clock.getDelta());
  renderer.render(scene, camera);
}

console.log('✅ Minecraft DEMO cargado (bioma: DESIERTO)');
