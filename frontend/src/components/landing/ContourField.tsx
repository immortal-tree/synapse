"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { createNoise2D } from "simplex-noise";

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform vec2 uProbe;
  uniform float uProbeRadius;
  uniform float uProbeStrength;
  uniform float uIdleEnabled;
  uniform float uAspect;

  attribute vec2 aClusterCenter;
  attribute vec2 aTickOffset;
  attribute float aRotation;
  attribute vec2 aScale;
  attribute float aPhase;
  attribute float aAmplitude;

  varying float vAlpha;
  varying vec2 vUv;

  void main() {
    vUv = uv;

    // 1. Cluster center in world coordinates (height is [-1, 1], width is [-aspect, aspect])
    vec2 clusterWorldPos = vec2(aClusterCenter.x * uAspect, aClusterCenter.y);

    // 2. Idle motion: independent floating/drift per cluster (disabled under reduced-motion)
    float floatY = sin(uTime * 0.45 + aPhase) * aAmplitude * 0.015 * uIdleEnabled;
    float floatX = cos(uTime * 0.3 + aPhase * 1.5) * aAmplitude * 0.01 * uIdleEnabled;
    vec2 driftedClusterPos = clusterWorldPos + vec2(floatX, floatY);

    // 3. Cursor interaction: magnetic push away from the spring-eased probe
    vec2 toCluster = driftedClusterPos - uProbe;
    float dist = length(toCluster);
    float falloff = smoothstep(uProbeRadius, 0.0, dist);
    vec2 pushDir = dist > 0.0001 ? normalize(toCluster) : vec2(0.0);
    vec2 push = pushDir * falloff * uProbeStrength;

    vec2 finalClusterPos = driftedClusterPos + push;

    // 4. Local geometry transformation (scale, rotate, then add offsets)
    // Local quad vertex coordinates scaled by the specific tick size
    vec2 localPos = position.xy * aScale;

    // Randomize rotation direction per cluster/tick and rotate based on cursor push proximity
    float extraRotation = falloff * 0.22 * (fract(aPhase * 10.0) - 0.5);
    float totalRotation = aRotation + extraRotation;
    float cosRot = cos(totalRotation);
    float sinRot = sin(totalRotation);

    // Scale down slightly when pushed to give a squeezing/receding effect
    float localScaleFactor = 1.0 - falloff * 0.2;
    vec2 scaledLocalPos = localPos * localScaleFactor;

    vec2 rotatedPos = vec2(
      scaledLocalPos.x * cosRot - scaledLocalPos.y * sinRot,
      scaledLocalPos.x * sinRot + scaledLocalPos.y * cosRot
    );

    vec2 worldPos2D = rotatedPos + aTickOffset + finalClusterPos;

    // 5. Breathing alpha (slow opacity pulsing)
    float breathing = 0.65 + 0.35 * sin(uTime * 0.35 + aPhase * 2.0);
    vAlpha = (0.24 + aAmplitude * 0.11) * breathing * (1.0 - falloff * 0.4);

    // 6. Project onto 2D screen space
    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos2D, 0.0, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  precision mediump float;

  varying float vAlpha;
  varying vec2 vUv;

  void main() {
    // Map UVs from [0, 1] to [-1, 1] to center coordinates
    vec2 st = vUv * 2.0 - 1.0;
    
    // Distance to a vertical line segment representing the core of the tick
    float d = length(st - vec2(0.0, clamp(st.y, -0.7, 0.7)));
    
    // Core: sharp center tick
    float coreThickness = 0.06;
    float coreBlur = 0.15;
    float coreIntensity = smoothstep(coreThickness + coreBlur, coreThickness, d);
    
    // Glow: wide, very soft halo
    float glowThickness = 0.15;
    float glowBlur = 0.85;
    float glowIntensity = smoothstep(glowThickness + glowBlur, glowThickness, d);
    glowIntensity = pow(glowIntensity, 1.8) * 0.6; // soft and faint
    
    // Combine core and glow for a high-quality in-shader bloom effect
    float intensity = max(coreIntensity, glowIntensity);
    
    // Cream/off-white color
    vec3 color = vec3(0.98, 0.96, 0.92);
    
    gl_FragColor = vec4(color, intensity * vAlpha);
  }
`;

function generateHatchMarkData(noise2D: (x: number, y: number) => number) {
  const clusters: {
    cx: number;
    cy: number;
    rotation: number;
    numTicks: number;
    scaleX: number;
    scaleY: number;
  }[] = [];

  let attempts = 0;
  const targetClusters = 2000;
  
  // Rejection sampling based on domain-warped simplex noise to create organic clumping
  while (clusters.length < targetClusters && attempts < 40000) {
    attempts++;
    // normalized coordinates spanning [-1.15, 1.15] to slightly overflow screen boundaries
    const cx = Math.random() * 2.3 - 1.15;
    const cy = Math.random() * 2.3 - 1.15;

    const n1 = noise2D(cx * 1.3, cy * 1.3);
    const n2 = noise2D(cx * 2.6 + n1 * 0.5, cy * 2.6 + n1 * 0.5);
    const density = Math.pow((n2 + 1) / 2, 2.2);

    if (Math.random() < density) {
      const r = Math.random();
      let numTicks = 3;
      if (r < 0.15) {
        numTicks = 1;
      } else if (r < 0.65) {
        numTicks = Math.floor(Math.random() * 3) + 2; // 2, 3, 4
      } else if (r < 0.88) {
        numTicks = Math.floor(Math.random() * 3) + 5; // 5, 6, 7
      } else {
        numTicks = Math.floor(Math.random() * 5) + 8; // 8 to 12
      }

      // 30 degree slanting tilt base + small organic variation
      const baseRotation = Math.PI / 6;
      const rotation = baseRotation + (Math.random() - 0.5) * 0.25;

      const scaleX = 0.0035 + Math.random() * 0.0015; // individual tick thickness
      const scaleY = 0.025 + Math.random() * 0.03;   // individual tick height

      clusters.push({ cx, cy, rotation, numTicks, scaleX, scaleY });
    }
  }

  const totalTicks = clusters.reduce((sum, c) => sum + c.numTicks, 0);

  const clusterCenters = new Float32Array(totalTicks * 2);
  const tickOffsets = new Float32Array(totalTicks * 2);
  const rotations = new Float32Array(totalTicks);
  const scales = new Float32Array(totalTicks * 2);
  const phases = new Float32Array(totalTicks);
  const amplitudes = new Float32Array(totalTicks);

  let tickIdx = 0;
  for (const c of clusters) {
    const spacing = 0.007 + Math.random() * 0.004;

    for (let j = 0; j < c.numTicks; j++) {
      // Offset perpendicular to tick direction (along local X)
      const localOffset = (j - (c.numTicks - 1) / 2) * spacing;
      
      // Jitter along local Y (tick length) to create hand-drawn uneven ends
      const jitterY = (Math.random() - 0.5) * c.scaleY * 0.25;

      // Rotate local offsets to cluster orientation
      const cosRot = Math.cos(c.rotation);
      const sinRot = Math.sin(c.rotation);
      const offsetX = localOffset * cosRot - jitterY * sinRot;
      const offsetY = localOffset * sinRot + jitterY * cosRot;

      // Tiny rotation jitter per tick within the cluster
      const tickRotation = c.rotation + (Math.random() - 0.5) * 0.08;

      // Tiny scale jitter per tick
      const tickScaleX = c.scaleX * (0.85 + Math.random() * 0.3);
      const tickScaleY = c.scaleY * (0.85 + Math.random() * 0.3);

      const aPhase = Math.random() * Math.PI * 2;
      const aAmplitude = 0.3 + Math.random() * 0.7;

      clusterCenters[tickIdx * 2] = c.cx;
      clusterCenters[tickIdx * 2 + 1] = c.cy;

      tickOffsets[tickIdx * 2] = offsetX;
      tickOffsets[tickIdx * 2 + 1] = offsetY;

      rotations[tickIdx] = tickRotation;

      scales[tickIdx * 2] = tickScaleX;
      scales[tickIdx * 2 + 1] = tickScaleY;

      phases[tickIdx] = aPhase;
      amplitudes[tickIdx] = aAmplitude;

      tickIdx++;
    }
  }

  return {
    totalTicks,
    clusterCenters,
    tickOffsets,
    rotations,
    scales,
    phases,
    amplitudes,
  };
}

export default function ContourField() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // ---- Scene Setup -----------------------------------------------------
    const scene = new THREE.Scene();
    
    // Orthographic Camera to guarantee edge-to-edge coverage without perspective wedges
    const aspect = container.clientWidth / container.clientHeight;
    const camera = new THREE.OrthographicCamera(
      -aspect,
      aspect,
      1,
      -1,
      0.1,
      100
    );
    camera.position.set(0, 0, 1);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    
    // Apply blending styles directly to the WebGL canvas element
    renderer.domElement.className = "pointer-events-none w-full h-full select-none";
    renderer.domElement.style.mixBlendMode = "screen";
    container.appendChild(renderer.domElement);

    // ---- Generate Geometry & Instanced Attributes ------------------------
    const noise2D = createNoise2D();
    const data = generateHatchMarkData(noise2D);

    const baseGeometry = new THREE.PlaneGeometry(1, 1);
    const instancedGeom = new THREE.InstancedBufferGeometry();
    
    instancedGeom.index = baseGeometry.index;
    instancedGeom.attributes.position = baseGeometry.attributes.position;
    instancedGeom.attributes.uv = baseGeometry.attributes.uv;
    instancedGeom.instanceCount = data.totalTicks;

    instancedGeom.setAttribute(
      "aClusterCenter",
      new THREE.InstancedBufferAttribute(data.clusterCenters, 2)
    );
    instancedGeom.setAttribute(
      "aTickOffset",
      new THREE.InstancedBufferAttribute(data.tickOffsets, 2)
    );
    instancedGeom.setAttribute(
      "aRotation",
      new THREE.InstancedBufferAttribute(data.rotations, 1)
    );
    instancedGeom.setAttribute(
      "aScale",
      new THREE.InstancedBufferAttribute(data.scales, 2)
    );
    instancedGeom.setAttribute(
      "aPhase",
      new THREE.InstancedBufferAttribute(data.phases, 1)
    );
    instancedGeom.setAttribute(
      "aAmplitude",
      new THREE.InstancedBufferAttribute(data.amplitudes, 1)
    );

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProbe: { value: new THREE.Vector2(9999, 9999) },
        uProbeRadius: { value: 0.38 },    // Interaction radius in world coordinates
        uProbeStrength: { value: 0.08 },  // Magnetic push strength
        uIdleEnabled: { value: prefersReducedMotion ? 0 : 1 },
        uAspect: { value: aspect },
      },
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const mesh = new THREE.Mesh(instancedGeom, material);
    scene.add(mesh);

    // ---- Pointer Tracking (Spring-eased) ---------------------------------
    const pointerNDC = new THREE.Vector2(999, 999);
    const hasTarget = { current: false };

    const springPos = new THREE.Vector2(9999, 9999);
    const springVel = new THREE.Vector2(0, 0);
    const STIFFNESS = 85;
    const DAMPING = 13;

    function onPointerMove(e: PointerEvent) {
      const rect = container!.getBoundingClientRect();
      pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      hasTarget.current = true;
    }

    function onPointerLeave() {
      hasTarget.current = false;
    }

    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerleave", onPointerLeave);

    // ---- Resize Handler --------------------------------------------------
    function onResize() {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      const newAspect = w / h;

      camera.left = -newAspect;
      camera.right = newAspect;
      camera.top = 1;
      camera.bottom = -1;
      camera.updateProjectionMatrix();

      material.uniforms.uAspect.value = newAspect;

      renderer.setSize(w, h);
    }
    window.addEventListener("resize", onResize);

    // ---- Animation Loop --------------------------------------------------
    const clock = new THREE.Clock();
    let rafId = 0;

    function animate() {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();

      // Ambient camera drift (slow, continuous)
      const ambientX = Math.sin(t * 0.15) * 0.015;
      const ambientY = Math.cos(t * 0.12) * 0.015;
      
      // Pointer parallax (if idle motion isn't reduced)
      let parallaxX = 0;
      let parallaxY = 0;
      if (!prefersReducedMotion && hasTarget.current) {
        parallaxX = pointerNDC.x * 0.025;
        parallaxY = pointerNDC.y * 0.025;
      }
      
      camera.position.x = ambientX + parallaxX;
      camera.position.y = ambientY + parallaxY;
      camera.lookAt(0, 0, 0);

      // Critically-damped spring interpolation for pointer interaction
      // Target moves with camera position to prevent drift offset relative to cursor
      const targetX = hasTarget.current ? (camera.position.x + pointerNDC.x * camera.right) : 9999;
      const targetY = hasTarget.current ? (camera.position.y + pointerNDC.y) : 9999;
      
      const ax = (targetX - springPos.x) * STIFFNESS - springVel.x * DAMPING;
      const ay = (targetY - springPos.y) * STIFFNESS - springVel.y * DAMPING;
      
      springVel.x += ax * dt;
      springVel.y += ay * dt;
      springPos.x += springVel.x * dt;
      springPos.y += springVel.y * dt;

      material.uniforms.uTime.value = t;
      material.uniforms.uProbe.value.copy(springPos);

      renderer.render(scene, camera);
    }
    animate();

    // ---- Cleanup ---------------------------------------------------------
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      
      baseGeometry.dispose();
      instancedGeom.dispose();
      material.dispose();
      renderer.dispose();

      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0 z-0"
      aria-hidden="true"
    />
  );
}
