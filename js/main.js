import * as THREE from 'three';
import { THEMES, CAMERA_PRESETS, DEFAULT_PARAMS } from './config.js';
import { createScene } from './scene/createScene.js';
import { BlackHoleSystem } from './scene/BlackHoleSystem.js';

const container = document.getElementById('canvas-container');
const { scene, camera, composer, bloomPass, controls } = createScene(container);

const blackHole = new BlackHoleSystem(DEFAULT_PARAMS.theme);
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

// 물리·색온도 모드 전환 (인터스텔라 <-> 실제 물리 고증)
document.getElementById('theme-buttons').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-theme]');
  if (!btn) return;
  document.querySelectorAll('#theme-buttons .pill').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');

  const key = btn.dataset.theme;
  const theme = THEMES[key];
  if (!theme) return;

  document.body.classList.toggle('mode-scientific', key === 'scientific');
  document.getElementById('hud-badge').textContent = theme.badge;
  document.getElementById('mode-desc').textContent = theme.desc;
  blackHole.setTheme(key);
});

// 시네마틱 카메라 프리셋
document.getElementById('camera-buttons').addEventListener('click', (e) => {
  const btn = e.target.closest('button[data-preset]');
  if (!btn) return;
  document.querySelectorAll('#camera-buttons .pill').forEach((b) => b.classList.remove('active'));
  btn.classList.add('active');
  moveCameraTo(btn.dataset.preset);
});

// 시간 팽창 속도 슬라이더
const speedSlider = document.getElementById('speed-slider');
const speedValue = document.getElementById('speed-value');
speedSlider.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  speedValue.textContent = `${val.toFixed(1)}x`;
  blackHole.setSpeed(val);
});

// 광자 블룸 강도 슬라이더
const bloomSlider = document.getElementById('bloom-slider');
const bloomValue = document.getElementById('bloom-value');
bloomSlider.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  bloomValue.textContent = val.toFixed(2);
  bloomPass.strength = val;
});

// 자동 공전 토글 & H키 HUD 숨김
const autoRotateToggle = document.getElementById('autorotate-toggle');
autoRotateToggle.checked = DEFAULT_PARAMS.autoRotate;
autoRotateToggle.addEventListener('change', (e) => {
  controls.autoRotate = e.target.checked;
});

window.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'h') {
    document.body.classList.toggle('hud-hidden');
  }
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const elapsed = clock.getElapsedTime();

  if (camTransition.active) {
    camera.position.lerp(camTransition.targetPos, 0.055);
    controls.target.lerp(camTransition.targetLook, 0.055);
    if (camera.position.distanceTo(camTransition.targetPos) < 0.08) {
      camTransition.active = false;
    }
  }

  controls.update();
  blackHole.update(elapsed, camera);
  composer.render();
}

animate();