export const RAYMARCH_VERT = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const RAYMARCH_FRAG = /* glsl */ `
  precision highp float;

  uniform float uTime;
  uniform float uSpeed;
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

  float safePow(float base, float exponent) {
    return pow(max(base, 0.0001), exponent);
  }

  vec3 sanitizeHDR(vec3 col) {
    if (!(col.r >= 0.0 && col.g >= 0.0 && col.b >= 0.0)) return vec3(0.0);
    return clamp(col, vec3(0.0), vec3(10.0));
  }

  // 초경량 3D 해시 & Value 노이즈 (DirectX 컴파일러 0.05초 컷!)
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

  // 중력 렌즈에 휘어지는 심우주 별빛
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

  // 루프 밖에서만 호출되는 NASA 스타일 강착 원반 화염 셰이더!
  vec4 sampleAccretionDisk(vec3 hitPos, vec3 rayDir, float passBoost) {
    float r = length(hitPos.xz);
    float rInner = 2.6;
    float rOuter = 11.2;

    if (r < rInner || r > rOuter) return vec4(0.0);

    float t = clamp((r - rInner) / (rOuter - rInner), 0.0, 1.0);
    float angle = atan(hitPos.z, hitPos.x);

    // 케플러 차등 회전 + NASA 스타일의 길게 늘어지는 화염 띠
    float omega = 2.2 / safePow(r * 0.45, 1.2);
    float rotAngle = angle + uTime * uSpeed * omega;

    vec3 c1 = vec3(cos(rotAngle) * 1.4, sin(rotAngle) * 1.4, r * 2.4);
    float warp = fastFbm(c1 + vec3(0.0, 0.0, -uTime * uSpeed * 0.15));
    float bands = fastFbm(vec3(cos(rotAngle) * 1.15, sin(rotAngle) * 1.15, r * 4.2 + warp * 1.8));
    float fine = fastFbm(vec3(cos(rotAngle * 2.0) * 1.6, sin(rotAngle * 2.0) * 1.6, r * 7.0 - warp * 1.2));

    float striation = safePow(max(bands * 0.65 + fine * 0.5 - 0.16, 0.0), 1.25);

    float innerEdge = smoothstep(0.0, 0.055, t);
    float outerEdge = safePow(1.0 - t, 1.65);
    float density = innerEdge * outerEdge * (0.28 + striation * 1.4);

    // 상대론적 도플러 편이 (왼쪽 다가옴 -> 밝게, 오른쪽 멀어짐 -> 어둡게)
    vec3 tangent = normalize(vec3(hitPos.z, 0.0, -hitPos.x) + vec3(1e-5));
    float doppler = dot(tangent, -normalize(rayDir));
    float beaming = clamp(1.0 + doppler * uDopplerStrength, 0.24, 1.9);
    float redshift = clamp(-doppler, 0.0, 1.0) * uRedshiftStrength;

    float heat = clamp((1.0 - t) * 0.62 + striation * 0.52 + doppler * 0.18, 0.0, 1.0);
    vec3 baseOuter = mix(uColorOuter, uColorRecede, redshift);
    vec3 col = mix(baseOuter, uColorMid, smoothstep(0.12, 0.62, heat) * (1.0 - redshift * 0.4));
    col = mix(col, uColorCore, smoothstep(0.64, 0.96, heat) * (1.0 - redshift * 0.5));

    float alpha = clamp(density * 0.92, 0.0, 0.96);
    return vec4(col * density * beaming * passBoost * 1.28, alpha);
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

    bool hitHorizon = false;
    int hitCount = 0;

    // 루프 안에서는 오직 좌표 3개만 초고속으로 기록!
    vec3 hitPos1 = vec3(0.0); vec3 hitDir1 = vec3(0.0);
    vec3 hitPos2 = vec3(0.0); vec3 hitDir2 = vec3(0.0);
    vec3 hitPos3 = vec3(0.0); vec3 hitDir3 = vec3(0.0);

    for (int i = 0; i < 120; i++) {
      float r = length(pos);
      if (r < 1.02) {
        hitHorizon = true;
        break;
      }
      if (r > 42.0) break;

      float dt = clamp(r * 0.06, 0.04, 0.6);
      float r2 = max(r * r, 0.01);
      float r5 = r2 * r2 * r;
      vec3 accel = -1.5 * h2 * pos / max(r5, 0.001);

      vec3 prevPos = pos;
      dir = normalize(dir + accel * dt);
      pos += dir * dt;

      if ((prevPos.y > 0.0 && pos.y <= 0.0) || (prevPos.y < 0.0 && pos.y >= 0.0)) {
        float denom = prevPos.y - pos.y;
        float frac = clamp(prevPos.y / (abs(denom) > 1e-5 ? denom : 1e-5), 0.0, 1.0);
        vec3 hp = mix(prevPos, pos, frac);
        float hr = length(hp.xz);

        if (hr >= 2.6 && hr <= 11.2) {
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

    // 루프 밖에서 깔끔하게 1~3번만 화염 질감 합성!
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