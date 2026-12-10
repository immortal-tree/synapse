"use client";

import React, { Component, ReactNode, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { EffectComposer, Bloom } from "@react-three/postprocessing";
import type { GraphResponse } from "@/lib/types";
import { useSpaceStore } from "@/lib/store";
import MemoryPoints from "./MemoryPoints";
import GraphEdges from "./GraphEdges";

interface ErrorBoundaryProps {
  children: ReactNode;
}
interface ErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.warn("WebGL Canvas failed to initialize:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-[#e8edf0] font-mono text-xs text-strata-text-dim">
          3D WebGL visualization unavailable.
        </div>
      );
    }
    return this.props.children;
  }
}

function CameraRig({ graph }: { graph: GraphResponse }) {
  const controlsRef = useRef<import("three-stdlib").OrbitControls>(null);
  const selectedId = useSpaceStore((s) => s.selectedId);
  const { camera } = useThree();

  const focusTarget = useMemo(() => {
    const node = graph.nodes.find((n) => n.id === selectedId);
    return node ? new THREE.Vector3(...node.position) : new THREE.Vector3(0, 0, 0);
  }, [graph.nodes, selectedId]);

  useFrame(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    controls.target.lerp(focusTarget, 0.06);
    if (selectedId) {
      const desired = focusTarget.clone().add(
        camera.position.clone().sub(controls.target).normalize().multiplyScalar(9)
      );
      camera.position.lerp(new THREE.Vector3(desired.x, Math.max(desired.y, 2), desired.z), 0.02);
    }
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.08}
      minDistance={4}
      maxDistance={55}
      makeDefault
    />
  );
}

export default function GraphCanvas({ graph }: { graph: GraphResponse }) {
  const setSelected = useSpaceStore((s) => s.setSelected);

  return (
    <WebGLErrorBoundary>
      <Canvas
        camera={{ position: [0, 8, 30], fov: 50, near: 0.1, far: 200 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        onPointerMissed={() => setSelected(null)}
      >
        <color attach="background" args={["#e8edf0"]} />
        <fog attach="fog" args={["#e8edf0", 20, 65]} />

        <MemoryPoints nodes={graph.nodes} clusters={graph.clusters} />
        <GraphEdges nodes={graph.nodes} edges={graph.edges} clusters={graph.clusters} />

        <CameraRig graph={graph} />

        <EffectComposer>
          <Bloom intensity={0.55} luminanceThreshold={0.15} luminanceSmoothing={0.4} mipmapBlur />
        </EffectComposer>
      </Canvas>
    </WebGLErrorBoundary>
  );
}
