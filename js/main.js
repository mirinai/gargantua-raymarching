import * as THREE from 'three';
import { THEMES, CAMERA_PRESETS, DEFAULT_PARAMS } from './config.js';
import { createScene } from './scene/createScene.js';
import { BlackHoleSystem } from './scene/BlackHoleSystem.js';

const container = document.getElementById('canvas-container');
let blackHole = null;

const { scene, camera, composer, bloomPass, controls, isMobile } = createScene(
  container,
  (nextMobile) => {
    if (blackHole) blackHole.setQuality(nextMobile);
  }
);

blackHole = new BlackHoleSystem(DEFAULT_PARAMS.theme, isMobile);
scene.add(blackHole.group);

const camTransition = {
  active: false,
  targetPos: new THREE.Vector3(),
  targetLook: new THREE.Vector3(),
};

controls.addEventListener('start', () => {
  camTransition.active = false;
});

function moveCameraTo(presetKey) {
  const preset = CAMERA_PRESETS[presetKey];
  if (!preset) return;
  camTransition.targetPos.set(...preset.position);
  camTransition.targetLook.set(...preset.target);
  camTransition.active = true;
}

function applyTheme(key) {
  const theme = THEMES[key];
  if (!theme) return;

  document.querySelectorAll('#theme-buttons .pill').forEach((b) => {
    b.classList.toggle('active', b.dataset.theme === key);
  });
  document.body.classList.toggle('mode-scientific', key === 'scientific');
  document.getElementById('hud-badge').textContent = theme.badge;
  document.getElementById('mode-desc').textContent = theme.desc;
  blackHole.setTheme(key);
}

// 초기 UI 상태를 config.js 기준으로 완전 동기화
applyTheme(DEFAULT_PARAMS.theme);

const speedSlider = document.getElementById('speed-slider');
const speedValue = document.getElementById('speed-value');
speedSlider.value = DEFAULT_PARAMS.speed;
speedValue.textContent = `${DEFAULT_PARAMS.speed.toFixed(1)}x`;
speedSlider.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  speedValue.textContent = `${val.toFixed(1)}x`;
  blackHole.setSpeed(val);
});

const bloomSlider = document.getElementById('bloom-slider');
const bloomValue = document.getElementById('bloom-value');
bloomSlider.value = DEFAULT_PARAMS.bloomStrength;
bloomValue.textContent = DEFAULT_PARAMS.bloomStrength.toFixed(2);
bloomSlider.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  bloomValue.textContent = val.toFixed(2);
  bloomPass.strength = val;
});

const autoRotateToggle = document.getElementById('autorotate-toggle');
autoRotateToggle.checked = DEFAULT_PARAMS.autoRotate;
autoRotateToggle.addEventListener('change', (e) => {
  controls.autoRotate = e.target.checked;
});

document.getElementById('theme-buttons').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-theme]');
  if (!btn) return;
  applyTheme(btn.dataset.theme);
});

document.getElementById('camera-buttons').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-preset]');
  if (!btn) return;
  document.querySelectorAll('#camera-buttons .pill').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  moveCameraTo(btn.dataset.preset);
});

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key.toLowerCase() === 'h') {
    document.body.classList.toggle('hud-hidden');
  }
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);

  if (camTransition.active) {
    const camAlpha = 1 - Math.exp(-4.0 * dt);
    camera.position.lerp(camTransition.targetPos, camAlpha);
    controls.target.lerp(camTransition.targetLook, camAlpha);

    // 반대편 시점에서 프리셋 전환 시 사건의 지평선 내부 관통 방지
    const minSafeR = controls.minDistance + 0.4;
    if (camera.position.length() < minSafeR) {
      if (camera.position.lengthSq() < 1e-6) {
        camera.position.set(0, 1, minSafeR);
      } else {
        camera.position.setLength(minSafeR);
      }
    }

    const posDone = camera.position.distanceTo(camTransition.targetPos) < 0.05;
    const lookDone = controls.target.distanceTo(camTransition.targetLook) < 0.05;
    if (posDone && lookDone) {
      camera.position.copy(camTransition.targetPos);
      controls.target.copy(camTransition.targetLook);
      camTransition.active = false;
    }
  }

  // 카메라 전환 중에는 autoRotate 충돌 방지
  const savedAutoRotate = controls.autoRotate;
  if (camTransition.active) controls.autoRotate = false;
  controls.update(dt);
  controls.autoRotate = savedAutoRotate;

  blackHole.update(dt, camera);
  composer.render();
}

animate();