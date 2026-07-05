"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { buildContourField } from "./contourField";
import { contourVertexShader, contourFragmentShader } from "./contourShaders";

const GLOW_COLOR = new THREE.Color(0xbfe9ff);

export default function ContourField() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // ---- scene setup -----------------------------------------------------
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      container.clientWidth / container.clientHeight,
      0.1,
      200
    );
    const baseCamPos = new THREE.Vector3(0, 15, 24);
    camera.position.copy(baseCamPos);
    camera.lookAt(0, 1, -2);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: "high-performance",
    });
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    // ---- contour field -----------------------------------------------------
    const field = buildContourField({
      halfWidth: 34,
      halfDepth: 20,
      resolutionX: 220,
      resolutionZ: 130,
      levels: 7,
      bandWidth: 0.01,
    });

    const geometry = new THREE.BoxGeometry(0.16, 1, 0.16);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 },
        uProbe: { value: new THREE.Vector2(9999, 9999) },
        uProbeRadius: { value: 6.5 },
        uProbeStrength: { value: 1.4 },
        uIdleEnabled: { value: prefersReducedMotion ? 0 : 1 },
        uColor: { value: GLOW_COLOR },
      },
      vertexShader: contourVertexShader,
      fragmentShader: contourFragmentShader,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const mesh = new THREE.InstancedMesh(geometry, material, field.count);
    mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < field.count; i++) {
      const o = i * 5;
      dummy.position.set(field.transforms[o], field.transforms[o + 1], field.transforms[o + 2]);
      dummy.rotation.set(0, field.transforms[o + 3], 0);
      dummy.scale.set(1, field.transforms[o + 4], 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    geometry.setAttribute(
      "aPhase",
      new THREE.InstancedBufferAttribute(field.phases, 1)
    );
    geometry.setAttribute(
      "aAmplitude",
      new THREE.InstancedBufferAttribute(field.amplitudes, 1)
    );
    scene.add(mesh);

    // ---- postprocessing (soft bloom for the glow) --------------------------
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      0.55, // strength
      0.6, // radius
      0.15 // threshold
    );
    composer.addPass(bloom);

    // ---- pointer -> ground-plane projection, spring-eased -----------------
    const raycaster = new THREE.Raycaster();
    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const pointerNDC = new THREE.Vector2(999, 999);
    const targetGround = new THREE.Vector3();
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

    // ---- resize -------------------------------------------------------------
    function onResize() {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloom.setSize(w, h);
    }
    window.addEventListener("resize", onResize);

    // ---- animation loop -------------------------------------------------------------
    const clock = new THREE.Clock();
    let rafId = 0;

    function animate() {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.getElapsedTime();

      if (hasTarget.current) {
        raycaster.setFromCamera(pointerNDC, camera);
        if (raycaster.ray.intersectPlane(groundPlane, targetGround)) {
          // critically-under-damped spring toward the raycast hit point
          const ax = (targetGround.x - springPos.x) * STIFFNESS - springVel.x * DAMPING;
          const az = (targetGround.z - springPos.y) * STIFFNESS - springVel.y * DAMPING;
          springVel.x += ax * dt;
          springVel.y += az * dt;
          springPos.x += springVel.x * dt;
          springPos.y += springVel.y * dt;
        }
      }

      material.uniforms.uTime.value = t;
      material.uniforms.uProbe.value.set(springPos.x, springPos.y);

      if (!prefersReducedMotion) {
        // gentle ambient camera parallax, independent of the fragment field
        const px = hasTarget.current ? pointerNDC.x : 0;
        const py = hasTarget.current ? pointerNDC.y : 0;
        camera.position.x += (baseCamPos.x + px * 1.6 - camera.position.x) * 0.03;
        camera.position.y += (baseCamPos.y - py * 0.8 - camera.position.y) * 0.03;
        camera.lookAt(0, 1, -2);
      }

      composer.render();
    }
    animate();

    // ---- cleanup -------------------------------------------------------------
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerleave", onPointerLeave);
      geometry.dispose();
      material.dispose();
      composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      aria-hidden="true"
    />
  );
}
