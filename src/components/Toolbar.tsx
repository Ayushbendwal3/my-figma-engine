import { Activity, Maximize2, MousePointer2, Plus, Trash2, ZoomIn, ZoomOut } from 'lucide-react';
import type { EngineStats, FlowNodeKind } from '@my-figma-engine/flowgl';

type Props = {
  stats?: EngineStats;
  selectedCount: number;
  onFit: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onDelete: () => void;
  onAdd: (type: FlowNodeKind) => void;
  onStress: () => void;
};

export function Toolbar({ stats, selectedCount, onFit, onZoomIn, onZoomOut, onDelete, onAdd, onStress }: Props) {
  return (
    <aside className="toolbar glass">
      <div className="brand">
        <div className="brand-mark">GL</div>
        <div>
          <strong>WebGL Flow</strong>
          <span>React-Flow style API, no React-Flow runtime</span>
        </div>
      </div>

      <div className="tool-section">
        <button onClick={onFit}><Maximize2 size={16} /> Fit view</button>
        <button onClick={onZoomIn}><ZoomIn size={16} /> Zoom in</button>
        <button onClick={onZoomOut}><ZoomOut size={16} /> Zoom out</button>
        <button disabled={!selectedCount} onClick={onDelete}><Trash2 size={16} /> Delete</button>
      </div>

      <div className="tool-section">
        <h3><Plus size={15} /> Add nodes</h3>
        {(['input', 'process', 'decision', 'output', 'group'] as FlowNodeKind[]).map((type) => (
          <button key={type} onClick={() => onAdd(type)}>{type}</button>
        ))}
      </div>

      <div className="tool-section performance">
        <h3><Activity size={15} /> Performance</h3>
        <button className="accent" onClick={onStress}>Load 10k graph</button>
        <dl>
          <div><dt>FPS</dt><dd>{stats?.fps ?? '—'}</dd></div>
          <div><dt>Frame</dt><dd>{stats ? `${stats.frameMs.toFixed(1)}ms` : '—'}</dd></div>
          <div><dt>Visible</dt><dd>{stats?.visibleNodes ?? '—'}</dd></div>
          <div><dt>Total</dt><dd>{stats ? `${stats.nodes} / ${stats.edges}` : '—'}</dd></div>
          <div><dt>Zoom</dt><dd>{stats ? `${Math.round(stats.zoom * 100)}%` : '—'}</dd></div>
        </dl>
      </div>

      <div className="hint"><MousePointer2 size={15} /> Drag nodes, wheel to pan, pinch/ctrl-wheel to zoom.</div>
    </aside>
  );
}
