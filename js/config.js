export const THEMES = {
  interstellar: {
    badge: 'GARGANTUA // SCHWARZSCHILD RAYMARCHING',
    desc: '영화적 색보정: 슈바르츠실트 광자 측지선 적분 기반의 황금·주황 강착 원반과 중력 렌즈 아치.',
    core: '#fff2cc',
    mid: '#ff6a00',
    outer: '#5c0900',
    recede: '#290300',
    dopplerStrength: 0.35,
    redshiftStrength: 0.22,
  },
  scientific: {
    badge: 'SCHWARZSCHILD METRIC // RELATIVISTIC BEAMING',
    desc: '상대론적 복사 모드: 고온 플라즈마 청백색 스펙트럼과 강한 중력·도플러 적색/청색편이 비대칭.',
    core: '#ffffff',
    mid: '#4db8ff',
    outer: '#0e2880',
    recede: '#6e1422',
    dopplerStrength: 0.85,
    redshiftStrength: 0.80,
  },
};

export const CAMERA_PRESETS = {
  cinematic: {
    position: [0, 1.45, 16.5],
    target: [0, 0, 0],
  },
  horizon: {
    position: [4.6, 0.85, 7.6],
    target: [0, 0, 0],
  },
  vortex: {
    position: [0, 18.0, 1.8],
    target: [0, 0, 0],
  },
  edge: {
    position: [0, 0.22, 16.8],
    target: [0, 0, 0],
  },
};

export const DEFAULT_PARAMS = {
  theme: 'interstellar',
  fov: 48,
  speed: 1.0,
  bloomStrength: 0.45,
  bloomRadius: 0.4,
  bloomThreshold: 0.42,
  exposure: 1.0,
  autoRotate: false,
  autoRotateSpeed: 0.35,
};