# @my-figma-engine/flowgl

A small, installable WebGL2 engine for React-Flow-style node editors without a React-Flow runtime dependency. React, Vue, Svelte, or plain DOM apps can mount the engine on a canvas and keep their UI framework out of the rendering hot path.

## Install

```bash
npm install @my-figma-engine/flowgl
```

## Basic usage

```ts
import { FlowEngine, createDemoGraph } from '@my-figma-engine/flowgl';

const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!;
const engine = new FlowEngine(canvas);

engine.setGraph(createDemoGraph(5_000));
engine.fitView();

const unsubscribe = engine.on((event) => {
  if (event.type === 'stats') console.log(event.stats.fps);
});

// Later:
unsubscribe();
engine.destroy();
```

## Public API

- `FlowEngine` — WebGL2 renderer and interaction controller.
- `createDemoGraph(count)` — deterministic graph generator for stress tests.
- `createNode(id, x, y, type)` — helper for adding nodes from application UI.
- Types: `Graph`, `FlowNode`, `FlowEdge`, `Camera`, `EngineStats`, `FlowEvent`, and related unions.
