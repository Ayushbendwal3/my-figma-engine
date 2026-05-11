import { useEffect, useRef } from 'react';
import type { Camera, Graph } from '@my-figma-engine/flowgl';

type Props = {
  graph: Graph;
  camera: Camera;
};

export function MiniMap({ graph, camera }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
    ctx.fillStyle = 'rgba(11, 18, 32, 0.88)';
    ctx.fillRect(0, 0, canvas.clientWidth, canvas.clientHeight);

    if (!graph.nodes.length) return;
    const bounds = graph.nodes.reduce((acc, node) => ({
      minX: Math.min(acc.minX, node.x),
      minY: Math.min(acc.minY, node.y),
      maxX: Math.max(acc.maxX, node.x + node.width),
      maxY: Math.max(acc.maxY, node.y + node.height),
    }), { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity });
    const scale = Math.min(canvas.clientWidth / (bounds.maxX - bounds.minX || 1), canvas.clientHeight / (bounds.maxY - bounds.minY || 1)) * 0.9;
    const ox = (canvas.clientWidth - (bounds.maxX - bounds.minX) * scale) / 2;
    const oy = (canvas.clientHeight - (bounds.maxY - bounds.minY) * scale) / 2;

    graph.nodes.forEach((node) => {
      ctx.fillStyle = node.selected ? '#d7f8ff' : node.color;
      ctx.globalAlpha = node.selected ? 0.95 : 0.55;
      ctx.fillRect(ox + (node.x - bounds.minX) * scale, oy + (node.y - bounds.minY) * scale, Math.max(1.5, node.width * scale), Math.max(1.2, node.height * scale));
    });
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox + (camera.x - bounds.minX) * scale, oy + (camera.y - bounds.minY) * scale, (window.innerWidth / camera.zoom) * scale, (window.innerHeight / camera.zoom) * scale);
  }, [graph, camera]);

  return <canvas ref={ref} className="minimap glass" aria-label="Flow minimap" />;
}
