"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import type { GraphNode, ClusterMeta } from "@/lib/types";
import { useSpaceStore } from "@/lib/store";

interface MemoryPointsProps {
  nodes: GraphNode[];
  clusters: ClusterMeta[];
}

const BASE_SCALE = 0.42;
const tmpColor = new THREE.Color();
const tmpObject = new THREE.Object3D();

export default function MemoryPoints({ nodes, clusters }: MemoryPointsProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const scalesRef = useRef<Float32Array>(new Float32Array(nodes.length).fill(1));

  const hoveredId = useSpaceStore((s) => s.hoveredId);
  const selectedId = useSpaceStore((s) => s.selectedId);
  const activeClusterIds = useSpaceStore((s) => s.activeClusterIds);
  const setHovered = useSpaceStore((s) => s.setHovered);
  const setSelected = useSpaceStore((s) => s.setSelected);

  const clusterColor = useMemo(() => {
    const map = new Map<string, THREE.Color>();
    clusters.forEach((c) => map.set(c.id, new THREE.Color(c.color)));
    return map;
  }, [clusters]);

  const visible = useMemo(
    () => nodes.map((n) => !activeClusterIds || activeClusterIds.has(n.clusterId)),
    [nodes, activeClusterIds]
  );

  // base transform + color, set once (and whenever the node list changes)
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    nodes.forEach((node, i) => {
      tmpObject.position.set(...node.position);
      tmpObject.scale.setScalar(BASE_SCALE);
      tmpObject.updateMatrix();
      mesh.setMatrixAt(i, tmpObject.matrix);
      mesh.setColorAt(i, clusterColor.get(node.clusterId) ?? tmpColor.set("#ffffff"));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [nodes, clusterColor]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    let changed = false;

    nodes.forEach((node, i) => {
      const isHovered = node.id === hoveredId;
      const isSelected = node.id === selectedId;
      const isDimmed = !visible[i];
      const target = isDimmed ? 0.35 : isSelected ? 2.1 : isHovered ? 1.55 : 1;
      const current = scalesRef.current[i];
      const next = current + (target - current) * 0.15;
      if (Math.abs(next - current) > 0.001) {
        scalesRef.current[i] = next;
        tmpObject.position.set(...node.position);
        tmpObject.scale.setScalar(BASE_SCALE * next);
        tmpObject.updateMatrix();
        mesh.setMatrixAt(i, tmpObject.matrix);
        changed = true;
      }

      const base = clusterColor.get(node.clusterId);
      if (base) {
        tmpColor.copy(base);
        if (isSelected) tmpColor.lerp(new THREE.Color("#ffffff"), 0.35);
        else if (isHovered) tmpColor.lerp(new THREE.Color("#ffffff"), 0.18);
        if (isDimmed) tmpColor.multiplyScalar(0.25);
        mesh.setColorAt(i, tmpColor);
        changed = true;
      }
    });

    if (changed) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  function handlePointerMove(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    if (e.instanceId === undefined) return;
    const node = nodes[e.instanceId];
    if (node && visible[e.instanceId]) setHovered(node.id);
  }
  function handlePointerOut(e: ThreeEvent<PointerEvent>) {
    if (e.instanceId === undefined) return;
    setHovered(null);
  }
  function handleClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    if (e.instanceId === undefined) return;
    const node = nodes[e.instanceId];
    if (node && visible[e.instanceId]) setSelected(node.id);
  }

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, nodes.length]}
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      <sphereGeometry args={[1, 16, 16]} />
      <meshBasicMaterial vertexColors toneMapped={false} />
    </instancedMesh>
  );
}
