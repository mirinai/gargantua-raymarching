export const RAYMARCH_VERT = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const RAYMARCH_FRAG = /* glsl */ `
  precision highp float;

  uniform float uPhase;
  uniform int uMaxSteps;
  uniform float uAspect;
  uniform float uTanHalfFov;
  uniform vec3 uCameraPos;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  uniform vec3 uCamForward;

  uniform vec3 uColorCore;
  uniform vec3 uColorMid;
  uniform vec3 uColorOuter;
  uniform vec3 uColorRecede;
  uniform float uDopplerStrength;
  uniform float uRedshiftStrength;

  varying vec2 vUv;

  // Schwarzschild 계량 단위 (Rs = 1.0, 광자 구 = 1.5, ISCO = 3.0)
  const float R_HORIZON = 1.02;
  const float R_INNER = 3.0;
  const float R_OUTER = 11.5;
  const float R_ESCAPE = 52.0;

  float safePow(float base, float exponent) {
    return pow(max(base, 0.0001), exponent);
  }

  // DirectX/ANGLE 환경에서 NaN 및 +Inf가 UnrealBloomPass를 오염시키는 현상 차단
  vec3 sanitizeHDR(vec3 col) {
    if (!(col.r >= 0.0 && col.r < 1e5 &&
          col.g >= 0.0 && col.g < 1e5 &&
          col.b >= 0.0 && col.b < 1e5)) {
      return vec3(0.0);
    }
    return clamp(col, vec3(0.0), vec3(10.0));
  }

  float hash31(vec3 p) {
    p = fract(p * vec3(443.8975, 397.2973, 491.1871));
    p += dot(p, p.yxz + 19.19);
    return fract((p.x + p.y) * p.z);
  }

  float vnoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);

    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

    float nx00 = mix(n000, n100, f.x);
    float nx10 = mix(n010, n110, f.x);
    float nx01 = mix(n001, n101, f.x);
    float nx11 = mix(n011, n111, f.x);

    float nxy0 = mix(nx00, nx10, f.y);
    float nxy1 = mix(nx01, nx11, f.y);
    return mix(nxy0, nxy1, f.z);
  }

  float fastFbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = p * 2.07 + vec3(11.3, 5.7, 3.1);
      a *= 0.5;
    }
    return v;
  }

  // 슈바르츠실트 광자 측지선 가속도: a = -1.5 * Rs * h^2 * r_vec / r^5
  vec3 getPhotonAccel(vec3 p, float h2) {
    float r2 = max(dot(p, p), 0.01);
    float r = sqrt(r2);
    return -1.5 * h2 * p / max(r2 * r2 * r, 0.001);
  }

  vec3 sampleLensedStars(vec3 dir) {
    vec3 p = dir * 130.0;
    vec3 id = floor(p);
    vec3 f = fract(p) - 0.5;

    float h = hash31(id);
    if (h < 0.992) return vec3(0.0);

    float dist = length(f);
    float star = smoothstep(0.28, 0.02, dist) * ((h - 0.992) / 0.008);
    vec3 tint = mix(vec3(0.75, 0.88, 1.0), vec3(1.0, 0.85, 0.68), fract(h * 173.1));
    return tint * star * 1.1;
  }

 // 단일 위상 레이어의 원반 플라즈마 패턴 (무한 감김 방지)
  float evalDiskLayer(float r, float baseAngle, float diffOmega, float localTime, float seed) {
    float spiral = log(max(r * 0.45, 0.1)) * 1.35;
    float a = baseAngle + diffOmega * localTime - spiral;

    vec3 c1 = vec3(cos(a) * 1.35, sin(a) * 1.35, r * 2.2 - localTime * 0.14 + seed);
    float warp = fastFbm(c1);
    float bands = fastFbm(vec3(
      cos(a) * 1.15,
      sin(a) * 1.15,
      r * 3.8 + warp * 1.55 - localTime * 0.08 + seed * 1.37
    ));
    return bands * 0.72 + warp * 0.40;
  }

  // 루프 외부에서 최대 3회만 호출되는 강착 원반 셰이더
  vec4 sampleAccretionDisk(vec3 hitPos, vec3 rayDir, float passBoost) {
    float r = length(hitPos.xz);
    if (r < R_INNER || r > R_OUTER) return vec4(0.0);

    float t = clamp((r - R_INNER) / (R_OUTER - R_INNER), 0.0, 1.0);
    float angle = atan(hitPos.z, hitPos.x);

    // 케플러 차등 회전 (omega ~ r^-1.5)
    float omega = 2.1 / safePow(r * 0.42, 1.5);

    // 10.0 주기 내로 래핑해 장시간 실행 시에도 부동소수점 정밀도 유지
    float cyclePos = mod(uPhase, 10.0);
    float baseOmega = 0.62831853; // 10.0 위상당 정확히 1회전 (2*PI / 10)
    float baseAngle = angle + cyclePos * baseOmega;
    float diffOmega = omega - baseOmega;

    // 이중 위상 순환 흐름 (주기 5.0, 반주기 오프셋 -> 무한 감김 & LP판 줄무늬 완전 차단)
    float p0 = fract(cyclePos * 0.2);
    float p1 = fract(cyclePos * 0.2 + 0.5);
    float w0 = 1.0 - abs(2.0 * p0 - 1.0);
    float w1 = 1.0 - w0;

    float layer0 = evalDiskLayer(r, baseAngle, diffOmega, (p0 - 0.5) * 5.0, 0.0);
    float layer1 = evalDiskLayer(r, baseAngle, diffOmega, (p1 - 0.5) * 5.0, 17.3);

    // 교차 블렌딩 시 대비가 옅어지지 않도록 분산 보정
    const float meanVal = 0.525;
    float norm = inversesqrt(max(w0 * w0 + w1 * w1, 0.25));
    float pattern = meanVal + ((layer0 - meanVal) * w0 + (layer1 - meanVal) * w1) * norm;

    float striation = safePow(max(pattern - 0.16, 0.0), 1.28);

    float innerEdge = smoothstep(0.0, 0.055, t);
    float outerEdge = safePow(1.0 - t, 1.65);
    float density = innerEdge * outerEdge * (0.28 + striation * 1.4);

    // 슈바르츠실트 원궤도 상대론적 진동수 이동:
    // g = sqrt(1 - 1.5*Rs/r) / (1 - beta * cosTheta), beta = sqrt(0.5*Rs / (r - Rs))
    vec3 tangent = normalize(vec3(hitPos.z, 0.0, -hitPos.x));
    float cosTheta = dot(tangent, -normalize(rayDir));
    float beta = sqrt(0.5 / max(r - 1.0, 0.5));
    float gTime = sqrt(max(1.0 - 1.5 / r, 0.1));
    float gFactor = clamp(gTime / max(1.0 - beta * cosTheta, 0.2), 0.25, 2.2);

    // 상대론적 도플러 비밍 (I_obs ~ g^p)
    float beamExp = mix(0.85, 2.9, uDopplerStrength);
    float beaming = clamp(safePow(gFactor, beamExp), 0.12, 2.6);

    // 중력 + 도플러 편이에 따른 색온도 이동
    float redshift = clamp((1.0 - gFactor) * 1.35, 0.0, 1.0) * uRedshiftStrength;
    float blueshift = clamp((gFactor - 1.0) * 1.15, 0.0, 1.0) * uRedshiftStrength;

    float heat = clamp((1.0 - t) * 0.60 + striation * 0.48 + (gFactor - 0.85) * 0.32, 0.0, 1.0);
    vec3 baseOuter = mix(uColorOuter, uColorRecede, redshift);
    vec3 col = mix(baseOuter, uColorMid, smoothstep(0.12, 0.62, heat) * (1.0 - redshift * 0.45));
    col = mix(col, uColorCore, clamp(smoothstep(0.62, 0.95, heat) + blueshift * 0.35, 0.0, 1.0) * (1.0 - redshift * 0.55));

    float alpha = clamp(density * 0.92, 0.0, 0.96);
    return vec4(col * density * beaming * passBoost * 1.45, alpha);
  }

  void main() {
    vec2 ndc = vUv * 2.0 - 1.0;

    vec3 pos = uCameraPos;
    vec3 dir = normalize(
      uCamForward +
      ndc.x * uAspect * uTanHalfFov * uCamRight +
      ndc.y * uTanHalfFov * uCamUp
    );

    vec3 L = cross(pos, dir);
    float h2 = dot(L, L);
    vec3 accel = getPhotonAccel(pos, h2);

    bool hitHorizon = false;
    int hitCount = 0;

    vec3 hitPos1 = vec3(0.0); vec3 hitDir1 = vec3(0.0);
    vec3 hitPos2 = vec3(0.0); vec3 hitDir2 = vec3(0.0);
    vec3 hitPos3 = vec3(0.0); vec3 hitDir3 = vec3(0.0);

    // 고정 상한 루프 + uMaxSteps 조기 종료 (WebGL1/2 & ANGLE 완전 호환)
    for (int i = 0; i < 128; i++) {
      if (i >= uMaxSteps) break;

      float r = length(pos);
      if (r < R_HORIZON) {
        hitHorizon = true;
        break;
      }
      if (r > R_ESCAPE && dot(pos, dir) > 0.0) {
        break;
      }

      float dt = clamp(r * 0.062, 0.035, 0.85);
      vec3 prevPos = pos;

      // 2차 Velocity Verlet 적분 (루프당 가속도 1회 평가로 정확도 향상)
      pos += dir * dt + 0.5 * accel * dt * dt;
      vec3 nextAccel = getPhotonAccel(pos, h2);
      dir = normalize(dir + 0.5 * (accel + nextAccel) * dt);
      accel = nextAccel;

      if ((prevPos.y > 0.0 && pos.y <= 0.0) || (prevPos.y < 0.0 && pos.y >= 0.0)) {
        float denom = prevPos.y - pos.y;
        float frac = clamp(prevPos.y / (abs(denom) > 1e-5 ? denom : 1e-5), 0.0, 1.0);
        vec3 hp = mix(prevPos, pos, frac);
        float hr = length(hp.xz);

        if (hr >= R_INNER && hr <= R_OUTER) {
          if (hitCount == 0) {
            hitPos1 = hp; hitDir1 = dir; hitCount = 1;
          } else if (hitCount == 1) {
            hitPos2 = hp; hitDir2 = dir; hitCount = 2;
          } else if (hitCount == 2) {
            hitPos3 = hp; hitDir3 = dir; hitCount = 3;
          }
        }
      }
    }

    vec3 accumColor = vec3(0.0);
    float transmittance = 1.0;

    if (hitCount >= 1) {
      vec4 d1 = sampleAccretionDisk(hitPos1, hitDir1, 1.0);
      accumColor += transmittance * d1.rgb;
      transmittance *= (1.0 - d1.a * 0.88);
    }
    if (hitCount >= 2 && transmittance > 0.01) {
      vec4 d2 = sampleAccretionDisk(hitPos2, hitDir2, 1.15);
      accumColor += transmittance * d2.rgb;
      transmittance *= (1.0 - d2.a * 0.88);
    }
    if (hitCount >= 3 && transmittance > 0.01) {
      vec4 d3 = sampleAccretionDisk(hitPos3, hitDir3, 1.35);
      accumColor += transmittance * d3.rgb;
      transmittance *= (1.0 - d3.a * 0.88);
    }

    if (!hitHorizon && transmittance > 0.01) {
      accumColor += transmittance * sampleLensedStars(normalize(dir));
    }

    gl_FragColor = vec4(sanitizeHDR(accumColor), 1.0);
  }
`;