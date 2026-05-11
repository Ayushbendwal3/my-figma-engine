import type { FlowEdge, FlowNode, Graph } from './types';

const palette = ['#65d6ad', '#7aa2ff', '#ffb86b', '#ff6b9d', '#c792ea', '#4dd0e1'];

export function createDemoGraph(count = 1200): Graph {
  const nodes: FlowNode[] = [];
  const edges: FlowEdge[] = [];
  const columns = Math.ceil(Math.sqrt(count * 1.6));

  for (let i = 0; i < count; i += 1) {
    const column = i % columns;
    const row = Math.floor(i / columns);
    const jitterX = Math.sin(i * 12.9898) * 26;
    const jitterY = Math.cos(i * 78.233) * 18;
    const type = i % 9 === 0 ? 'decision' : i % 11 === 0 ? 'input' : i % 13 === 0 ? 'output' : 'process';

    nodes.push({
      id: `node-${i}`,
      type,
      label: `${type.toUpperCase()} ${i}`,
      x: column * 260 + jitterX,
      y: row * 160 + jitterY,
      width: type === 'decision' ? 168 : 190,
      height: type === 'decision' ? 92 : 86,
      color: palette[i % palette.length],
      data: {
        owner: ['Design', 'Platform', 'Growth', 'AI'][i % 4],
        latency: `${Math.round(8 + Math.abs(Math.sin(i) * 70))}ms`,
      },
    });
  }

  for (let i = 0; i < count - 1; i += 1) {
    if (i % 5 !== 0) {
      edges.push({
        id: `edge-${i}-${i + 1}`,
        source: `node-${i}`,
        target: `node-${i + 1}`,
        type: i % 3 === 0 ? 'smoothstep' : i % 3 === 1 ? 'straight' : 'step',
        color: i % 7 === 0 ? '#f6d365' : '#61708f',
        animated: i % 11 === 0,
      });
    }

    if (i + columns < count && i % 4 === 0) {
      edges.push({
        id: `edge-${i}-${i + columns}`,
        source: `node-${i}`,
        target: `node-${i + columns}`,
        type: 'smoothstep',
        color: '#52617d',
      });
    }
  }

  return { nodes, edges };
}

export function createNode(id: string, x: number, y: number, type: FlowNode['type']): FlowNode {
  return {
    id,
    type,
    label: `${type.toUpperCase()} ${id.replace('node-', '')}`,
    x,
    y,
    width: type === 'decision' ? 168 : 190,
    height: type === 'decision' ? 92 : 86,
    color: type === 'input' ? '#65d6ad' : type === 'decision' ? '#ffb86b' : type === 'output' ? '#ff6b9d' : '#7aa2ff',
  };
}
