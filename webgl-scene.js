import * as THREE from 'three';

export function initWebGLScene(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );
  camera.position.set(0, 0, 5.5);

  const uniforms = {
    uTime: { value: 0 },
    uMouse: { value: new THREE.Vector2(0, 0) },
    uVelocity: { value: 0 },
    uScroll: { value: 0 },
    uTurbulence: { value: 1.2 },
    uSpeed: { value: 1.0 },
    uDispersion: { value: 0.45 },
    uMode: { value: 0 }, // 0: Silk, 1: Prism, 2: Terrain
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) }
  };

  // 1. Ambient Fullscreen Atmospheric Shader Plane
  const bgGeo = new THREE.PlaneGeometry(16, 10, 1, 1);
  const bgMat = new THREE.ShaderMaterial({
    uniforms,
    depthWrite: false,
    transparent: true,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform vec2 uMouse;
      uniform float uVelocity;
      uniform float uScroll;
      uniform float uTurbulence;
      uniform float uDispersion;
      uniform float uMode;

      // Simplex-inspired 2D wave curl
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.02;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        vec2 m = uMouse * 0.35;
        float t = uTime * 0.18;

        vec2 q = vec2(
          fbm(uv * (1.8 * uTurbulence) + vec2(t, -t) + m),
          fbm(uv * (1.8 * uTurbulence) + vec2(-t * 0.8, t * 0.6) - m)
        );

        float field = fbm(uv * 2.2 + q * (1.2 + uVelocity * 0.4) + uScroll * 1.4);

        // Mode palettes
        vec3 silkA = vec3(0.96, 0.97, 1.00);
        vec3 silkB = vec3(0.145, 0.388, 0.922); // #2563EB
        vec3 prismA = vec3(0.98, 0.96, 1.00);
        vec3 prismB = vec3(0.06, 0.72, 0.51);
        vec3 terrA = vec3(0.95, 0.95, 0.94);
        vec3 terrB = vec3(0.09, 0.09, 0.11);

        vec3 baseCol = mix(silkA, prismA, step(0.5, uMode) * (1.0 - step(1.5, uMode)));
        baseCol = mix(baseCol, terrA, step(1.5, uMode));

        vec3 accentCol = mix(silkB, prismB, step(0.5, uMode) * (1.0 - step(1.5, uMode)));
        accentCol = mix(accentCol, terrB, step(1.5, uMode));

        float dist = length(uv - (0.5 + uMouse * 0.25));
        float lens = smoothstep(0.65, 0.05, dist);

        vec3 col = mix(baseCol, accentCol, smoothstep(0.32, 0.88, field) * (0.16 + uDispersion * 0.16 + lens * 0.12));
        gl_FragColor = vec4(col, 0.55);
      }
    `
  });
  const bgMesh = new THREE.Mesh(bgGeo, bgMat);
  bgMesh.position.z = -3;
  scene.add(bgMesh);

  // 2. Central Sculptural Wireframe TorusKnot (responds to scroll + pointer + turbulence)
  const knotGeo = new THREE.TorusKnotGeometry(1.15, 0.34, 140, 24);
  const knotMat = new THREE.ShaderMaterial({
    uniforms,
    wireframe: true,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uTurbulence;
      uniform float uVelocity;
      varying float vWave;

      void main() {
        vec3 pos = position;
        float wave = sin(pos.x * 2.5 + uTime * 1.4) * cos(pos.y * 2.5 - uTime * 1.1);
        pos += normal * wave * (0.045 * uTurbulence + min(uVelocity * 0.05, 0.12));
        vWave = wave;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uMode;
      uniform float uDispersion;
      varying float vWave;
      void main() {
        vec3 c0 = vec3(0.145, 0.388, 0.922); // Royal Blue
        vec3 c1 = vec3(0.06, 0.72, 0.51);    // Emerald
        vec3 c2 = vec3(0.12, 0.12, 0.14);    // Charcoal
        vec3 col = mix(c0, c1, step(0.5, uMode) * (1.0 - step(1.5, uMode)));
        col = mix(col, c2, step(1.5, uMode));
        float alpha = 0.22 + abs(vWave) * (0.25 + uDispersion * 0.2);
        gl_FragColor = vec4(col, alpha);
      }
    `
  });
  const knotMesh = new THREE.Mesh(knotGeo, knotMat);
  knotMesh.position.set(1.65, 0.1, -0.4);
  scene.add(knotMesh);

  // 3. 2,400 Orbital Depth Nodes
  const count = 2400;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 2.2 + Math.random() * 5.2;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi) - 1.0;
  }
  const ptsGeo = new THREE.BufferGeometry();
  ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const ptsMat = new THREE.PointsMaterial({
    color: 0x2563eb,
    size: 0.024,
    transparent: true,
    opacity: 0.48
  });
  const points = new THREE.Points(ptsGeo, ptsMat);
  scene.add(points);

  // State + Gating
  let isVisible = true;
  let rafId = null;
  let lastTime = performance.now();
  const targetMouse = new THREE.Vector2(0, 0);

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.01 }
  );
  observer.observe(canvas);

  function onResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    uniforms.uResolution.value.set(window.innerWidth, window.innerHeight);
  }
  window.addEventListener('resize', onResize, { passive: true });

  function renderFrame(now) {
    rafId = requestAnimationFrame(renderFrame);
    if (!isVisible || document.hidden) {
      lastTime = now;
      return;
    }
    const dt = Math.min((now - lastTime) * 0.001, 0.05);
    lastTime = now;

    uniforms.uTime.value += dt * uniforms.uSpeed.value;
    uniforms.uMouse.value.lerp(targetMouse, 0.08);
    uniforms.uVelocity.value *= 0.92;

    const scrollAngle = uniforms.uScroll.value * Math.PI * 2.0;
    knotMesh.rotation.x = uniforms.uTime.value * 0.22 + scrollAngle * 0.4 + uniforms.uMouse.value.y * 0.35;
    knotMesh.rotation.y = uniforms.uTime.value * 0.31 + scrollAngle * 0.7 + uniforms.uMouse.value.x * 0.45;
    knotMesh.position.x = 1.65 - uniforms.uScroll.value * 2.2;
    knotMesh.position.y = 0.1 - Math.sin(uniforms.uScroll.value * Math.PI) * 0.45;

    points.rotation.y = uniforms.uTime.value * 0.04 + uniforms.uScroll.value * 0.8;
    points.rotation.x = uniforms.uMouse.value.y * 0.12;

    renderer.render(scene, camera);
  }
  rafId = requestAnimationFrame(renderFrame);

  return {
    setMouse(nx, ny, vel) {
      targetMouse.set(nx, ny);
      uniforms.uVelocity.value = Math.min(vel, 3.0);
    },
    setScroll(progress) {
      uniforms.uScroll.value = progress;
    },
    setMode(modeIndex) {
      uniforms.uMode.value = modeIndex;
      const palette = [0x2563eb, 0x10b981, 0x18181b];
      ptsMat.color.setHex(palette[modeIndex] ?? 0x2563eb);
    },
    setUniform(key, val) {
      if (uniforms[key]) uniforms[key].value = val;
    },
    destroy() {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    }
  };
}
