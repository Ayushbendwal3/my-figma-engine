import type { FlowNode } from '@my-figma-engine/flowgl';

type Props = {
  node?: FlowNode;
};

export function Inspector({ node }: Props) {
  return (
    <section className="inspector glass">
      <h2>Inspector</h2>
      {node ? (
        <div className="inspector-grid">
          <label>ID <input readOnly value={node.id} /></label>
          <label>Type <input readOnly value={node.type} /></label>
          <label>Label <input readOnly value={node.label} /></label>
          <label>Position <input readOnly value={`${Math.round(node.x)}, ${Math.round(node.y)}`} /></label>
          <label>Size <input readOnly value={`${node.width} × ${node.height}`} /></label>
          <label>Color <input readOnly value={node.color} /></label>
        </div>
      ) : (
        <p>Select a node to inspect its data. The renderer keeps node geometry in GPU buffers; React only owns panels and forms.</p>
      )}
    </section>
  );
}
