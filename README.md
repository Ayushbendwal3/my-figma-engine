# WebGL Flow Engine

A React application and companion npm library that recreate the interactive canvas patterns developers commonly reach for in React Flow—nodes, edges, controls, selection, dragging, zooming, minimap, keyboard shortcuts, and inspector panels—without depending on React Flow. The graph viewport is rendered by a custom WebGL2 engine designed for large canvases in the style of tools like Figma and Miro.

## Packages

- `@my-figma-engine/flowgl` — installable WebGL2 graph engine exported from `packages/flowgl`.
- Root app — Vite + React demo shell that consumes `@my-figma-engine/flowgl` through a workspace/file dependency.

## Library usage

```bash
npm install @my-figma-engine/flowgl
```

```ts
import { FlowEngine, createDemoGraph } from '@my-figma-engine/flowgl';

const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!;
const engine = new FlowEngine(canvas);

engine.setGraph(createDemoGraph(5_000));
engine.fitView();

const unsubscribe = engine.on((event) => {
  if (event.type === 'stats') console.log(event.stats.fps);
});

// Cleanup when unmounting your route/component.
unsubscribe();
engine.destroy();
```

## Why this architecture?

React owns the shell UI, forms, and panels. The hot path stays outside React:

- **Instanced WebGL nodes**: node rectangles are uploaded as compact GPU instance buffers.
- **WebGL edge geometry**: straight, step, and smooth-step edges are converted into line segments and drawn in one pass.
- **Camera-first interactions**: pan, zoom, fit-view, and coordinate transforms are handled by the engine.
- **Viewport culling**: only visible nodes are uploaded to the node instance buffer each frame.
- **Stress mode**: the toolbar can swap in a 10,000-node graph to validate high-volume rendering.
- **Package boundary**: apps can install `@my-figma-engine/flowgl` and mount it on any `<canvas>` without bringing along React UI code.

## Scripts

```bash
npm install
npm run dev
npm run build
npm run build:lib
npm run build:app
npm run lint
```

## Interaction guide

- Drag a node to move it.
- Drag empty canvas space to pan.
- Wheel to pan; Ctrl/⌘ + wheel to zoom.
- Use toolbar controls for fit-view, zoom, delete, adding nodes, and loading a 10k-node stress graph.
- Press Delete/Backspace to remove the selected node.
- Press Ctrl/⌘ + 0 to fit the graph.
