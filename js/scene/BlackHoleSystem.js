import * as THREE from 'three';
import { THEMES, DEFAULT_PARAMS } from '../config.js';
import { RAYMARCH_VERT, RAYMARCH_FRAG } from '../shaders/blackHole.glsl.js';

export class BlackHoleSystem {
  constructor(initialTheme = DEFAULT_PARAMS.theme, isMobile = false) {
    this.group = new THREE.Group();
    this.speed = DEFAULT_PARAMS.speed;
    this.phase = 0;

    const theme = THEMES[initialTheme] || THEMES.interstellar;
    this.currentState = {
      core: new THREE.Color(theme.core),
      mid: new THREE.Color(theme.mid),
      outer: new THREE.Color(theme.outer),
      recede: new THREE.Color(theme.recede),
      dopplerStrength: theme.dopplerStrength,
      redshiftStrength: theme.redshiftStrength,
    };
    this.targetState = {
      core: this.currentState.core.clone(),
      mid: this.currentState.mid.clone(),
      outer: this.currentState.outer.clone(),
      recede: this.currentState.recede.clone(),
      dopplerStrength: theme.dopplerStrength,
      redshiftStrength: theme.redshiftStrength,
    };

    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();
    this._camForward = new THREE.Vector3();

    this.material = new THREE.ShaderMaterial({
      vertexShader: RAYMARCH_VERT,
      fragmentShader: RAYMARCH_FRAG,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uPhase: { value: 0 },
        uMaxSteps: { value: isMobile ? 96 : 128 },
        uAspect: { value: window.innerWidth / window.innerHeight },
        uTanHalfFov: {
          value: Math.tan(THREE.MathUtils.degToRad(DEFAULT_PARAMS.fov * 0.5)),
        },
        uCameraPos: { value: new THREE.Vector3() },
        uCamRight: { value: this._camRight },
        uCamUp: { value: this._camUp },
        uCamForward: { value: this._camForward },
        uColorCore: { value: this.currentState.core },
        uColorMid: { value: this.currentState.mid },
        uColorOuter: { value: this.currentState.outer },
        uColorRecede: { value: this.currentState.recede },
        uDopplerStrength: { value: this.currentState.dopplerStrength },
        uRedshiftStrength: { value: this.currentState.redshiftStrength },
      },
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    quad.frustumCulled = false;
    this.group.add(quad);
  }

  setQuality(isMobile) {
    this.material.uniforms.uMaxSteps.value = isMobile ? 96 : 128;
  }

  setTheme(themeKey) {
    const theme = THEMES[themeKey];
    if (!theme) return;
    this.targetState.core.set(theme.core);
    this.targetState.mid.set(theme.mid);
    this.targetState.outer.set(theme.outer);
    this.targetState.recede.set(theme.recede);
    this.targetState.dopplerStrength = theme.dopplerStrength;
    this.targetState.redshiftStrength = theme.redshiftStrength;
  }

  setSpeed(speed) {
    this.speed = speed;
  }

  update(dt, camera) {
    // 속도 슬라이더 조절 시 원반 위상이 튀지 않도록 deltaTime 기반 누적
    this.phase += dt * this.speed;

    // 프레임률 독립적 지수 감쇠 보간
    const alpha = 1 - Math.exp(-5.0 * dt);
    this.currentState.core.lerp(this.targetState.core, alpha);
    this.currentState.mid.lerp(this.targetState.mid, alpha);
    this.currentState.outer.lerp(this.targetState.outer, alpha);
    this.currentState.recede.lerp(this.targetState.recede, alpha);
    this.currentState.dopplerStrength +=
      (this.targetState.dopplerStrength - this.currentState.dopplerStrength) * alpha;
    this.currentState.redshiftStrength +=
      (this.targetState.redshiftStrength - this.currentState.redshiftStrength) * alpha;

    camera.updateMatrixWorld();
    this._camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    this._camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    this._camForward.setFromMatrixColumn(camera.matrixWorld, 2).negate().normalize();

    const u = this.material.uniforms;
    u.uPhase.value = this.phase;
    u.uAspect.value = camera.aspect;
    u.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    u.uCameraPos.value.copy(camera.position);
    u.uDopplerStrength.value = this.currentState.dopplerStrength;
    u.uRedshiftStrength.value = this.currentState.redshiftStrength;
  }
}