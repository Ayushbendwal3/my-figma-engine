# WebGL Flow Engine

A React application that recreates the interactive canvas patterns developers commonly reach for in React Flow—nodes, edges, controls, selection, dragging, zooming, minimap, keyboard shortcuts, and inspector panels—without depending on React Flow. The graph viewport is rendered by a custom WebGL2 engine designed for large canvases in the style of tools like Figma and Miro.

## Why this architecture?

React owns the shell UI, forms, and panels. The hot path stays outside React:

- **Instanced WebGL nodes**: node rectangles are uploaded as compact GPU instance buffers.
- **WebGL edge geometry**: straight, step, and smooth-step edges are converted into line segments and drawn in one pass.
- **Camera-first interactions**: pan, zoom, fit-view, and coordinate transforms are handled by the engine.
- **Viewport culling**: only visible nodes are uploaded to the node instance buffer each frame.
- **Stress mode**: the toolbar can swap in a 10,000-node graph to validate high-volume rendering.

## Scripts

```bash
npm install
npm run dev
npm run build
```

## Interaction guide

- Drag a node to move it.
- Drag empty canvas space to pan.
- Wheel to pan; Ctrl/⌘ + wheel to zoom.
- Use toolbar controls for fit-view, zoom, delete, adding nodes, and loading a 10k-node stress graph.
- Press Delete/Backspace to remove the selected node.
- Press Ctrl/⌘ + 0 to fit the graph.
