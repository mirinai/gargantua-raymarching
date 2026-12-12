export const THEMES = {
  interstellar: {
    badge: 'GARGANTUA // RELATIVISTIC RAYMARCHING',
    desc: '영화적 예술 각색: 일반상대성이론 광선 추적으로 렌더링한 황금·주황빛 강착 원반과 중력 렌즈 아치.',
    core: '#fff2cc',
    mid: '#ff6a00',
    outer: '#5c0900',
    recede: '#290300',
    dopplerStrength: 0.42,
    redshiftStrength: 0.18,
  },
  scientific: {
    badge: 'KERR SINGULARITY // RELATIVISTIC PHYSICS',
    desc: '실제 물리 고증: 수만~수백만 K 고온 플라즈마의 청백색 복사와 극단적인 청색/적색편이 도플러 분수 효과.',
    core: '#ffffff',
    mid: '#4db8ff',
    outer: '#0e2880',
    recede: '#6e1422',
    dopplerStrength: 0.78,
    redshiftStrength: 0.75,
  },
};

export const CAMERA_PRESETS = {
  cinematic: {
    position: [0, 1.45, 16.5],
    target: [0, 0, 0],
  },
  horizon: {
    position: [4.2, 0.75, 7.6],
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
  speed: 1.0,
  bloomStrength: 0.45,
  bloomRadius: 0.4,
  bloomThreshold: 0.42,
  exposure: 1.0,
  autoRotate: false,
  autoRotateSpeed: 0.35,
};