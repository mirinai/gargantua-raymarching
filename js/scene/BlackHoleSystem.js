import * as THREE from 'three';
import { THEMES, DEFAULT_PARAMS } from '../config.js';
import { RAYMARCH_VERT, RAYMARCH_FRAG } from '../shaders/blackHole.glsl.js';

export class BlackHoleSystem {
  constructor(initialTheme = DEFAULT_PARAMS.theme) {
    this.group = new THREE.Group();
    this.speed = DEFAULT_PARAMS.speed;

    const palette = THEMES[initialTheme];

    this.currentState = {
      core: new THREE.Color(palette.core),
      mid: new THREE.Color(palette.mid),
      outer: new THREE.Color(palette.outer),
      recede: new THREE.Color(palette.recede),
      dopplerStrength: palette.dopplerStrength,
      redshiftStrength: palette.redshiftStrength,
    };

    this.targetState = {
      core: new THREE.Color(palette.core),
      mid: new THREE.Color(palette.mid),
      outer: new THREE.Color(palette.outer),
      recede: new THREE.Color(palette.recede),
      dopplerStrength: palette.dopplerStrength,
      redshiftStrength: palette.redshiftStrength,
    };

    this._camRight = new THREE.Vector3();
    this._camUp = new THREE.Vector3();
    this._camForward = new THREE.Vector3();

    this._createRaymarchQuad();
  }

  _createRaymarchQuad() {
    const geo = new THREE.PlaneGeometry(2, 2);
    this.material = new THREE.ShaderMaterial({
      vertexShader: RAYMARCH_VERT,
      fragmentShader: RAYMARCH_FRAG,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        uTime: { value: 0 },
        uSpeed: { value: this.speed },
        uAspect: { value: window.innerWidth / window.innerHeight },
        uTanHalfFov: { value: Math.tan(THREE.MathUtils.degToRad(24)) },
        uCameraPos: { value: new THREE.Vector3() },
        uCamRight: { value: new THREE.Vector3(1, 0, 0) },
        uCamUp: { value: new THREE.Vector3(0, 1, 0) },
        uCamForward: { value: new THREE.Vector3(0, 0, -1) },
        uColorCore: { value: this.currentState.core.clone() },
        uColorMid: { value: this.currentState.mid.clone() },
        uColorOuter: { value: this.currentState.outer.clone() },
        uColorRecede: { value: this.currentState.recede.clone() },
        uDopplerStrength: { value: this.currentState.dopplerStrength },
        uRedshiftStrength: { value: this.currentState.redshiftStrength },
      },
    });

    const quad = new THREE.Mesh(geo, this.material);
    quad.frustumCulled = false;
    this.group.add(quad);
  }

  setTheme(themeKey) {
    const palette = THEMES[themeKey];
    if (!palette) return;
    this.targetState.core.set(palette.core);
    this.targetState.mid.set(palette.mid);
    this.targetState.outer.set(palette.outer);
    this.targetState.recede.set(palette.recede);
    this.targetState.dopplerStrength = palette.dopplerStrength;
    this.targetState.redshiftStrength = palette.redshiftStrength;
  }

  setSpeed(value) {
    this.speed = value;
    this.material.uniforms.uSpeed.value = value;
  }

  update(elapsed, camera) {
    this.currentState.core.lerp(this.targetState.core, 0.08);
    this.currentState.mid.lerp(this.targetState.mid, 0.08);
    this.currentState.outer.lerp(this.targetState.outer, 0.08);
    this.currentState.recede.lerp(this.targetState.recede, 0.08);
    this.currentState.dopplerStrength +=
      (this.targetState.dopplerStrength - this.currentState.dopplerStrength) * 0.08;
    this.currentState.redshiftStrength +=
      (this.targetState.redshiftStrength - this.currentState.redshiftStrength) * 0.08;

    camera.updateMatrixWorld();
    this._camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    this._camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    camera.getWorldDirection(this._camForward).normalize();

    const u = this.material.uniforms;
    u.uTime.value = elapsed;
    u.uAspect.value = camera.aspect;
    u.uTanHalfFov.value = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
    u.uCameraPos.value.copy(camera.position);
    u.uCamRight.value.copy(this._camRight);
    u.uCamUp.value.copy(this._camUp);
    u.uCamForward.value.copy(this._camForward);

    u.uColorCore.value.copy(this.currentState.core);
    u.uColorMid.value.copy(this.currentState.mid);
    u.uColorOuter.value.copy(this.currentState.outer);
    u.uColorRecede.value.copy(this.currentState.recede);
    u.uDopplerStrength.value = this.currentState.dopplerStrength;
    u.uRedshiftStrength.value = this.currentState.redshiftStrength;
  }
}