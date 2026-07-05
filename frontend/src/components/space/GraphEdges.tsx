"use client";

import { useMemo } from "react";
import * as THREE from "three";
import type { GraphNode, GraphEdge, ClusterMeta } from "@/lib/types";
import { useSpaceStore } from "@/lib/store";

interface GraphEdgesProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  clusters: ClusterMeta[];
}

export default function GraphEdges({ nodes, edges, clusters }: GraphEdgesProps) {
  const hoveredId = useSpaceStore((s) => s.hoveredId);
  const selectedId = useSpaceStore((s) => s.selectedId);
  const activeId = hoveredId ?? selectedId;

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const colorById = useMemo(() => {
    const clusterColor = new Map(clusters.map((c) => [c.id, new THREE.Color(c.color)]));
    return new Map(nodes.map((n) => [n.id, clusterColor.get(n.clusterId) ?? new THREE.Color("#ffffff")]));
  }, [nodes, clusters]);

  const dimGeometry = useMemo(() => {
    const positions: number[] = [];
    const colors: number[] = [];
    edges.forEach((e) => {
      const a = nodeById.get(e.source);
      const b = nodeById.get(e.target);
      if (!a || !b) return;
      positions.push(...a.position, ...b.position);
      const ca = colorById.get(e.source)!;
      const cb = colorById.get(e.target)!;
      colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geo;
  }, [edges, nodeById, colorById]);

  const highlightGeometry = useMemo(() => {
    const positions: number[] = [];
    const colors: number[] = [];
    if (activeId) {
      edges.forEach((e) => {
        if (e.source !== activeId && e.target !== activeId) return;
        const a = nodeById.get(e.source);
        const b = nodeById.get(e.target);
        if (!a || !b) return;
        positions.push(...a.position, ...b.position);
        const ca = colorById.get(e.source)!;
        const cb = colorById.get(e.target)!;
        colors.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b);
      });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geo;
  }, [edges, activeId, nodeById, colorById]);

  return (
    <group>
      <lineSegments geometry={dimGeometry}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={0.12}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </lineSegments>
      <lineSegments geometry={highlightGeometry}>
        <lineBasicMaterial
          vertexColors
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          toneMapped={false}
        />
      </lineSegments>
    </group>
  );
}
