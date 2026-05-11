import type { Camera, EngineStats, FlowEdge, FlowEvent, FlowNode, Graph, Vec2 } from './types';
import { createProgram, hexToRgb } from './webgl';

type Listener = (event: FlowEvent) => void;
type DragState = { mode: 'pan'; start: Vec2; camera: Camera } | { mode: 'node'; id: string; offset: Vec2 } | null;

const NODE_VERTEX = `#version 300 es
in vec2 a_unit;
in vec4 i_rect;
in vec4 i_color;
in float i_selected;
uniform vec2 u_resolution;
uniform vec3 u_camera;
out vec4 v_color;
out vec2 v_local;
out float v_selected;
void main() {
  vec2 world = i_rect.xy + a_unit * i_rect.zw;
  vec2 screen = (world - u_camera.xy) * u_camera.z;
  vec2 clip = (screen / u_resolution) * 2.0 - 1.0;
  gl_Position = vec4(clip * vec2(1.0, -1.0), 0.0, 1.0);
  v_color = i_color;
  v_local = a_unit;
  v_selected = i_selected;
}`;

const NODE_FRAGMENT = `#version 300 es
precision highp float;
in vec4 v_color;
in vec2 v_local;
in float v_selected;
out vec4 outColor;
void main() {
  vec2 edge = smoothstep(vec2(0.0), vec2(0.035), v_local) * (1.0 - smoothstep(vec2(0.965), vec2(1.0), v_local));
  float alpha = edge.x * edge.y;
  vec3 color = mix(v_color.rgb, vec3(1.0), v_selected * 0.18);
  float border = max(step(v_local.x, 0.025), max(step(v_local.y, 0.025), max(step(0.975, v_local.x), step(0.975, v_local.y))));
  color = mix(color, vec3(0.79, 0.9, 1.0), border * (0.28 + v_selected * 0.55));
  outColor = vec4(color, alpha * v_color.a);
}`;

const EDGE_VERTEX = `#version 300 es
in vec2 a_position;
in vec4 a_color;
uniform vec2 u_resolution;
uniform vec3 u_camera;
out vec4 v_color;
void main() {
  vec2 screen = (a_position - u_camera.xy) * u_camera.z;
  vec2 clip = (screen / u_resolution) * 2.0 - 1.0;
  gl_Position = vec4(clip * vec2(1.0, -1.0), 0.0, 1.0);
  v_color = a_color;
}`;

const EDGE_FRAGMENT = `#version 300 es
precision highp float;
in vec4 v_color;
out vec4 outColor;
void main() { outColor = v_color; }`;

const GRID_VERTEX = `#version 300 es
const vec2 POSITIONS[6] = vec2[6](vec2(-1.,-1.), vec2(1.,-1.), vec2(-1.,1.), vec2(-1.,1.), vec2(1.,-1.), vec2(1.,1.));
out vec2 v_screen;
void main() {
  vec2 p = POSITIONS[gl_VertexID];
  v_screen = (p + 1.0) * 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const GRID_FRAGMENT = `#version 300 es
precision highp float;
in vec2 v_screen;
uniform vec2 u_resolution;
uniform vec3 u_camera;
out vec4 outColor;
float line(float value, float width) {
  float grid = abs(fract(value - 0.5) - 0.5) / fwidth(value);
  return 1.0 - smoothstep(width, width + 1.0, grid);
}
void main() {
  vec2 world = u_camera.xy + (v_screen * u_resolution) / u_camera.z;
  float minor = max(line(world.x / 48.0, 0.65), line(world.y / 48.0, 0.65));
  float major = max(line(world.x / 240.0, 0.9), line(world.y / 240.0, 0.9));
  vec3 base = vec3(0.035, 0.045, 0.07);
  vec3 color = base + minor * vec3(0.025, 0.035, 0.055) + major * vec3(0.045, 0.065, 0.09);
  outColor = vec4(color, 1.0);
}`;

export class FlowEngine {
  readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGL2RenderingContext;
  private readonly listeners = new Set<Listener>();
  private graph: Graph = { nodes: [], edges: [] };
  private camera: Camera = { x: -120, y: -90, zoom: 0.65 };
  private animationFrame = 0;
  private nodeProgram: WebGLProgram;
  private edgeProgram: WebGLProgram;
  private gridProgram: WebGLProgram;
  private nodeVao: WebGLVertexArrayObject;
  private edgeVao: WebGLVertexArrayObject;
  private nodeBuffer: WebGLBuffer;
  private edgeBuffer: WebGLBuffer;
  private dragState: DragState = null;
  private dirtyNodes = true;
  private dirtyEdges = true;
  private nodeInstanceCount = 0;
  private edgeVertexCount = 0;
  private lastFrame = performance.now();
  private frameSamples: number[] = [];
  private selectedIds = new Set<string>();
  private hoveredId: string | null = null;
  private nodeIndex = new Map<string, FlowNode>();
  private readonly handlePointerDown = (event: PointerEvent) => this.onPointerDown(event);
  private readonly handlePointerMove = (event: PointerEvent) => this.onPointerMove(event);
  private readonly handlePointerUp = () => this.onPointerUp();
  private readonly handleWheel = (event: WheelEvent) => this.onWheel(event);

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is required for the flow engine');
    this.gl = gl;
    this.nodeProgram = createProgram(gl, NODE_VERTEX, NODE_FRAGMENT);
    this.edgeProgram = createProgram(gl, EDGE_VERTEX, EDGE_FRAGMENT);
    this.gridProgram = createProgram(gl, GRID_VERTEX, GRID_FRAGMENT);
    this.nodeBuffer = this.mustBuffer();
    this.edgeBuffer = this.mustBuffer();
    this.nodeVao = this.createNodeVao();
    this.edgeVao = this.createEdgeVao();
    this.attachEvents();
    this.resize();
    this.loop = this.loop.bind(this);
    this.animationFrame = requestAnimationFrame(this.loop);
  }

  destroy() {
    cancelAnimationFrame(this.animationFrame);
    window.removeEventListener('resize', this.resize);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointerleave', this.handlePointerUp);
    this.canvas.removeEventListener('wheel', this.handleWheel);
  }

  on(listener: Listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  setGraph(graph: Graph) {
    this.graph = graph;
    this.nodeIndex = new Map(graph.nodes.map((node) => [node.id, node]));
    this.selectedIds.clear();
    this.dirtyNodes = true;
    this.dirtyEdges = true;
    this.emit({ type: 'selection', ids: [] });
  }

  getGraph(): Graph {
    return this.graph;
  }

  addNode(node: FlowNode) {
    this.graph.nodes.push(node);
    this.nodeIndex.set(node.id, node);
    this.dirtyNodes = true;
  }

  addEdge(edge: FlowEdge) {
    this.graph.edges.push(edge);
    this.dirtyEdges = true;
  }

  deleteSelection() {
    if (!this.selectedIds.size) return;
    this.graph.nodes = this.graph.nodes.filter((node) => !this.selectedIds.has(node.id));
    this.graph.edges = this.graph.edges.filter((edge) => !this.selectedIds.has(edge.source) && !this.selectedIds.has(edge.target) && !this.selectedIds.has(edge.id));
    this.nodeIndex = new Map(this.graph.nodes.map((node) => [node.id, node]));
    this.selectedIds.clear();
    this.dirtyNodes = true;
    this.dirtyEdges = true;
    this.emit({ type: 'selection', ids: [] });
  }

  fitView() {
    const bounds = this.getBounds();
    if (!bounds) return;
    const padding = 160;
    const zoom = Math.min(this.canvas.clientWidth / (bounds.width + padding), this.canvas.clientHeight / (bounds.height + padding));
    this.camera = { x: bounds.x - padding / 2, y: bounds.y - padding / 2, zoom: Math.max(0.08, Math.min(2.8, zoom)) };
    this.dirtyNodes = true;
    this.emit({ type: 'camera', camera: this.camera });
  }

  zoomBy(delta: number) {
    const center = { x: this.canvas.clientWidth / 2, y: this.canvas.clientHeight / 2 };
    this.zoomAt(center, delta);
  }

  setZoom(zoom: number) {
    this.camera.zoom = Math.max(0.04, Math.min(4, zoom));
    this.dirtyNodes = true;
    this.emit({ type: 'camera', camera: this.camera });
  }

  screenToWorld(point: Vec2): Vec2 {
    return { x: this.camera.x + point.x / this.camera.zoom, y: this.camera.y + point.y / this.camera.zoom };
  }

  worldToScreen(point: Vec2): Vec2 {
    return { x: (point.x - this.camera.x) * this.camera.zoom, y: (point.y - this.camera.y) * this.camera.zoom };
  }

  getCamera() {
    return this.camera;
  }

  private emit(event: FlowEvent) {
    this.listeners.forEach((listener) => listener(event));
  }

  private mustBuffer() {
    const buffer = this.gl.createBuffer();
    if (!buffer) throw new Error('Unable to create WebGL buffer');
    return buffer;
  }

  private createNodeVao() {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Unable to create node VAO');
    const unit = new Float32Array([0, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1, 1]);
    const unitBuffer = this.mustBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, unitBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, unit, gl.STATIC_DRAW);
    const aUnit = gl.getAttribLocation(this.nodeProgram, 'a_unit');
    gl.enableVertexAttribArray(aUnit);
    gl.vertexAttribPointer(aUnit, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.nodeBuffer);
    const stride = 9 * 4;
    this.enableInstanced('i_rect', 4, stride, 0);
    this.enableInstanced('i_color', 4, stride, 4 * 4);
    this.enableInstanced('i_selected', 1, stride, 8 * 4);
    gl.bindVertexArray(null);
    return vao;
  }

  private createEdgeVao() {
    const gl = this.gl;
    const vao = gl.createVertexArray();
    if (!vao) throw new Error('Unable to create edge VAO');
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.edgeBuffer);
    const stride = 6 * 4;
    const aPosition = gl.getAttribLocation(this.edgeProgram, 'a_position');
    const aColor = gl.getAttribLocation(this.edgeProgram, 'a_color');
    gl.enableVertexAttribArray(aPosition);
    gl.vertexAttribPointer(aPosition, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(aColor);
    gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, stride, 2 * 4);
    gl.bindVertexArray(null);
    return vao;
  }

  private enableInstanced(name: string, size: number, stride: number, offset: number) {
    const gl = this.gl;
    const location = gl.getAttribLocation(this.nodeProgram, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset);
    gl.vertexAttribDivisor(location, 1);
  }

  private attachEvents() {
    window.addEventListener('resize', this.resize);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointerleave', this.handlePointerUp);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  private resize = () => {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const height = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.gl.viewport(0, 0, width, height);
  };

  private onPointerDown(event: PointerEvent) {
    this.canvas.setPointerCapture(event.pointerId);
    const point = this.eventPoint(event);
    const world = this.screenToWorld(point);
    const hit = this.hitTest(world);

    if (hit && !event.shiftKey) {
      if (!this.selectedIds.has(hit.id)) this.select([hit.id]);
      this.dragState = { mode: 'node', id: hit.id, offset: { x: world.x - hit.x, y: world.y - hit.y } };
    } else {
      if (!event.shiftKey) this.select([]);
      this.dragState = { mode: 'pan', start: point, camera: { ...this.camera } };
    }
  }

  private onPointerMove(event: PointerEvent) {
    const point = this.eventPoint(event);
    const world = this.screenToWorld(point);
    const nextHover = this.hitTest(world)?.id ?? null;
    if (nextHover !== this.hoveredId) {
      this.hoveredId = nextHover;
      this.dirtyNodes = true;
    }

    if (!this.dragState) return;

    if (this.dragState.mode === 'pan') {
      this.camera = {
        ...this.dragState.camera,
        x: this.dragState.camera.x - (point.x - this.dragState.start.x) / this.camera.zoom,
        y: this.dragState.camera.y - (point.y - this.dragState.start.y) / this.camera.zoom,
      };
      this.dirtyNodes = true;
      this.emit({ type: 'camera', camera: this.camera });
      return;
    }

    const primary = this.nodeIndex.get(this.dragState.id);
    if (!primary || primary.locked) return;
    const nextX = world.x - this.dragState.offset.x;
    const nextY = world.y - this.dragState.offset.y;
    const dx = nextX - primary.x;
    const dy = nextY - primary.y;

    this.graph.nodes.forEach((node) => {
      if (this.selectedIds.has(node.id) && !node.locked) {
        node.x += dx;
        node.y += dy;
      }
    });
    this.dirtyNodes = true;
    this.dirtyEdges = true;
    this.emit({ type: 'nodeMoved', id: primary.id, x: primary.x, y: primary.y });
  }

  private onPointerUp() {
    this.dragState = null;
  }

  private onWheel(event: WheelEvent) {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      this.zoomAt(this.eventPoint(event), Math.exp(-event.deltaY * 0.001));
    } else {
      this.camera.x += event.deltaX / this.camera.zoom;
      this.camera.y += event.deltaY / this.camera.zoom;
      this.dirtyNodes = true;
      this.emit({ type: 'camera', camera: this.camera });
    }
  }

  private zoomAt(point: Vec2, factor: number) {
    const before = this.screenToWorld(point);
    this.camera.zoom = Math.max(0.04, Math.min(4, this.camera.zoom * factor));
    const after = this.screenToWorld(point);
    this.camera.x += before.x - after.x;
    this.camera.y += before.y - after.y;
    this.dirtyNodes = true;
    this.emit({ type: 'camera', camera: this.camera });
  }

  private eventPoint(event: MouseEvent | PointerEvent | WheelEvent): Vec2 {
    const rect = this.canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  private select(ids: string[]) {
    this.selectedIds = new Set(ids);
    this.graph.nodes.forEach((node) => { node.selected = this.selectedIds.has(node.id); });
    this.dirtyNodes = true;
    this.emit({ type: 'selection', ids });
  }

  private hitTest(point: Vec2): FlowNode | undefined {
    for (let index = this.graph.nodes.length - 1; index >= 0; index -= 1) {
      const node = this.graph.nodes[index];
      if (point.x >= node.x && point.x <= node.x + node.width && point.y >= node.y && point.y <= node.y + node.height) {
        return node;
      }
    }
    return undefined;
  }

  private updateNodeBuffer() {
    if (!this.dirtyNodes) return;
    const visible = this.visibleNodes();
    const data = new Float32Array(visible.length * 9);
    visible.forEach((node, index) => {
      const [r, g, b] = hexToRgb(node.color);
      const offset = index * 9;
      data.set([node.x, node.y, node.width, node.height, r, g, b, 0.92, node.selected || node.id === this.hoveredId ? 1 : 0], offset);
    });
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.nodeBuffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, data, this.gl.DYNAMIC_DRAW);
    this.nodeInstanceCount = visible.length;
    this.dirtyNodes = false;
  }

  private updateEdgeBuffer() {
    if (!this.dirtyEdges) return;
    const floats: number[] = [];
    this.graph.edges.forEach((edge) => {
      const source = this.nodeIndex.get(edge.source);
      const target = this.nodeIndex.get(edge.target);
      if (!source || !target) return;
      const [r, g, b] = hexToRgb(edge.color);
      const alpha = edge.selected ? 1 : 0.72;
      const points = this.edgePoints(source, target, edge.type);
      for (let i = 0; i < points.length - 1; i += 1) {
        floats.push(points[i].x, points[i].y, r, g, b, alpha, points[i + 1].x, points[i + 1].y, r, g, b, alpha);
      }
    });
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.edgeBuffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, new Float32Array(floats), this.gl.DYNAMIC_DRAW);
    this.edgeVertexCount = floats.length / 6;
    this.dirtyEdges = false;
  }

  private edgePoints(source: FlowNode, target: FlowNode, type: FlowEdge['type']): Vec2[] {
    const start = { x: source.x + source.width, y: source.y + source.height / 2 };
    const end = { x: target.x, y: target.y + target.height / 2 };
    if (type === 'straight') return [start, end];
    if (type === 'step') {
      const midX = (start.x + end.x) / 2;
      return [start, { x: midX, y: start.y }, { x: midX, y: end.y }, end];
    }
    const points: Vec2[] = [];
    const dx = Math.max(90, Math.abs(end.x - start.x) * 0.42);
    for (let i = 0; i <= 14; i += 1) {
      const t = i / 14;
      points.push(cubic(start, { x: start.x + dx, y: start.y }, { x: end.x - dx, y: end.y }, end, t));
    }
    return points;
  }

  private visibleNodes() {
    const left = this.camera.x - 300;
    const top = this.camera.y - 220;
    const right = this.camera.x + this.canvas.clientWidth / this.camera.zoom + 300;
    const bottom = this.camera.y + this.canvas.clientHeight / this.camera.zoom + 220;
    return this.graph.nodes.filter((node) => node.x + node.width >= left && node.x <= right && node.y + node.height >= top && node.y <= bottom);
  }

  private getBounds() {
    if (!this.graph.nodes.length) return null;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    this.graph.nodes.forEach((node) => {
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
      maxX = Math.max(maxX, node.x + node.width);
      maxY = Math.max(maxY, node.y + node.height);
    });
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  private loop(now: number) {
    this.resize();
    this.updateNodeBuffer();
    this.updateEdgeBuffer();
    this.render();
    const frameMs = now - this.lastFrame;
    this.lastFrame = now;
    this.frameSamples.push(frameMs);
    if (this.frameSamples.length > 45) this.frameSamples.shift();
    const avg = this.frameSamples.reduce((sum, sample) => sum + sample, 0) / this.frameSamples.length;
    const stats: EngineStats = {
      fps: Math.round(1000 / Math.max(1, avg)),
      frameMs: avg,
      visibleNodes: this.nodeInstanceCount,
      nodes: this.graph.nodes.length,
      edges: this.graph.edges.length,
      zoom: this.camera.zoom,
    };
    this.emit({ type: 'stats', stats });
    this.animationFrame = requestAnimationFrame(this.loop);
  }

  private render() {
    const gl = this.gl;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this.drawGrid();
    this.uniformCamera(this.edgeProgram);
    gl.useProgram(this.edgeProgram);
    gl.bindVertexArray(this.edgeVao);
    gl.lineWidth(1.5);
    gl.drawArrays(gl.LINES, 0, this.edgeVertexCount);
    this.uniformCamera(this.nodeProgram);
    gl.useProgram(this.nodeProgram);
    gl.bindVertexArray(this.nodeVao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, this.nodeInstanceCount);
    gl.bindVertexArray(null);
  }

  private drawGrid() {
    const gl = this.gl;
    gl.useProgram(this.gridProgram);
    this.uniformCamera(this.gridProgram);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  private uniformCamera(program: WebGLProgram) {
    const gl = this.gl;
    gl.useProgram(program);
    gl.uniform2f(gl.getUniformLocation(program, 'u_resolution'), gl.canvas.width, gl.canvas.height);
    gl.uniform3f(gl.getUniformLocation(program, 'u_camera'), this.camera.x, this.camera.y, this.camera.zoom * Math.min(2, window.devicePixelRatio || 1));
  }
}

function cubic(a: Vec2, b: Vec2, c: Vec2, d: Vec2, t: number): Vec2 {
  const mt = 1 - t;
  return {
    x: mt ** 3 * a.x + 3 * mt ** 2 * t * b.x + 3 * mt * t ** 2 * c.x + t ** 3 * d.x,
    y: mt ** 3 * a.y + 3 * mt ** 2 * t * b.y + 3 * mt * t ** 2 * c.y + t ** 3 * d.y,
  };
}
