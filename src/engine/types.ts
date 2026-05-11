export type Vec2 = { x: number; y: number };

export type FlowNodeKind = 'input' | 'process' | 'decision' | 'output' | 'group';

export type FlowNode = {
  id: string;
  type: FlowNodeKind;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  selected?: boolean;
  locked?: boolean;
  data?: Record<string, string | number | boolean>;
};

export type FlowEdgeKind = 'smoothstep' | 'straight' | 'step';

export type FlowEdge = {
  id: string;
  source: string;
  target: string;
  label?: string;
  type: FlowEdgeKind;
  color: string;
  animated?: boolean;
  selected?: boolean;
};

export type Camera = {
  x: number;
  y: number;
  zoom: number;
};

export type Graph = {
  nodes: FlowNode[];
  edges: FlowEdge[];
};

export type EngineStats = {
  fps: number;
  frameMs: number;
  visibleNodes: number;
  nodes: number;
  edges: number;
  zoom: number;
};

export type FlowEvent =
  | { type: 'selection'; ids: string[] }
  | { type: 'camera'; camera: Camera }
  | { type: 'stats'; stats: EngineStats }
  | { type: 'nodeMoved'; id: string; x: number; y: number }
  | { type: 'connect'; source: string; target: string };
