import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { CAMERA_PRESETS, DEFAULT_PARAMS } from '../config.js';

function detectMobile() {
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    Math.min(window.innerWidth, window.innerHeight) < 768
  );
}

function getTargetPixelRatio(isMobile) {
  const maxDpr = isMobile ? 1.0 : 1.5;
  return Math.min(window.devicePixelRatio || 1, maxDpr);
}

export function createScene(container, onQualityChange = null) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  let isMobile = detectMobile();
  const initialDpr = getTargetPixelRatio(isMobile);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    DEFAULT_PARAMS.fov,
    width / height,
    0.1,
    200
  );
  camera.position.set(...CAMERA_PRESETS.cinematic.position);

  const renderer = new THREE.WebGLRenderer({
    antialias: false, // 풀스크린 레이마칭 + EffectComposer 구조에서는 불필요
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(initialDpr);
  renderer.setSize(width, height);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = DEFAULT_PARAMS.exposure;
  container.appendChild(renderer.domElement);

  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(initialDpr);
  composer.setSize(width, height);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    DEFAULT_PARAMS.bloomStrength,
    DEFAULT_PARAMS.bloomRadius,
    DEFAULT_PARAMS.bloomThreshold
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;
  controls.enablePan = false;
  controls.minDistance = 4.8;
  controls.maxDistance = 38.0; // 셰이더 탈출 반경(52.0)보다 항상 작게 유지
  controls.autoRotate = DEFAULT_PARAMS.autoRotate;
  controls.autoRotateSpeed = DEFAULT_PARAMS.autoRotateSpeed;

  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const nextMobile = detectMobile();
    const dpr = getTargetPixelRatio(nextMobile);

    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    bloomPass.setSize(w, h);

    if (nextMobile !== isMobile) {
      isMobile = nextMobile;
      if (onQualityChange) onQualityChange(isMobile);
    }
  });

  return { scene, camera, renderer, composer, bloomPass, controls, isMobile };
}