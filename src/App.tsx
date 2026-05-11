import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Inspector } from './components/Inspector';
import { MiniMap } from './components/MiniMap';
import { Toolbar } from './components/Toolbar';
import { createDemoGraph, createNode } from '@my-figma-engine/flowgl';
import { FlowEngine } from '@my-figma-engine/flowgl';
import type { Camera, EngineStats, FlowEvent, FlowNode, FlowNodeKind, Graph } from '@my-figma-engine/flowgl';

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FlowEngine | null>(null);
  const [graph, setGraph] = useState<Graph>(() => createDemoGraph());
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [stats, setStats] = useState<EngineStats>();
  const [camera, setCamera] = useState<Camera>({ x: -120, y: -90, zoom: 0.65 });
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new FlowEngine(canvasRef.current);
    engineRef.current = engine;
    engine.setGraph(graph);
    engine.fitView();

    const unsubscribe = engine.on((event: FlowEvent) => {
      if (event.type === 'selection') setSelectedIds(event.ids);
      if (event.type === 'camera') setCamera({ ...event.camera });
      if (event.type === 'stats') setStats(event.stats);
      if (event.type === 'nodeMoved') setRevision((value) => value + 1);
    });

    return () => {
      unsubscribe();
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const selectedNode = useMemo<FlowNode | undefined>(() => {
    if (!selectedIds.length) return undefined;
    return graph.nodes.find((node) => node.id === selectedIds[0]);
  }, [graph.nodes, revision, selectedIds]);

  const replaceGraph = useCallback((nextGraph: Graph) => {
    setGraph(nextGraph);
    setSelectedIds([]);
    setRevision((value) => value + 1);
    engineRef.current?.setGraph(nextGraph);
    requestAnimationFrame(() => engineRef.current?.fitView());
  }, []);

  const addNode = useCallback((type: FlowNodeKind) => {
    const engine = engineRef.current;
    if (!engine) return;
    const center = engine.screenToWorld({ x: window.innerWidth / 2, y: window.innerHeight / 2 });
    const node = createNode(`node-${Date.now().toString(36)}`, center.x, center.y, type);
    engine.addNode(node);
    setGraph(engine.getGraph());
    setRevision((value) => value + 1);
  }, []);

  const deleteSelection = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.deleteSelection();
    setGraph(engine.getGraph());
    setRevision((value) => value + 1);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Delete' || event.key === 'Backspace') deleteSelection();
      if ((event.metaKey || event.ctrlKey) && event.key === '0') engineRef.current?.fitView();
      if ((event.metaKey || event.ctrlKey) && event.key === '=') engineRef.current?.zoomBy(1.18);
      if ((event.metaKey || event.ctrlKey) && event.key === '-') engineRef.current?.zoomBy(0.84);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [deleteSelection]);

  const graphForMiniMap = useMemo(() => graph, [graph, revision]);

  return (
    <main className="app-shell">
      <canvas ref={canvasRef} className="flow-canvas" aria-label="WebGL node graph canvas" />
      <Toolbar
        stats={stats}
        selectedCount={selectedIds.length}
        onFit={() => engineRef.current?.fitView()}
        onZoomIn={() => engineRef.current?.zoomBy(1.18)}
        onZoomOut={() => engineRef.current?.zoomBy(0.84)}
        onDelete={deleteSelection}
        onAdd={addNode}
        onStress={() => replaceGraph(createDemoGraph(10000))}
      />
      <Inspector node={selectedNode} />
      <MiniMap graph={graphForMiniMap} camera={camera} />
      <div className="feature-card glass">
        <strong>Built from scratch</strong>
        <span>Nodes, edges, controls, minimap, background, selection, dragging, zooming, keyboard shortcuts, and high-volume rendering are implemented by a custom WebGL engine.</span>
      </div>
    </main>
  );
}
