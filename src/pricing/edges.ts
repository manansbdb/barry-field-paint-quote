import pricing from '../../public/pricing.json';

export interface BlendEdge {
  axis: 'u' | 'v';
  end: 'min' | 'max';
  neighbour: string;
  /** Limit the edge to a span of the other axis (0–1). */
  from?: number;
  to?: number;
}

/**
 * UV convention used by the procedural car and the flat mark map:
 * side panels — u 0 = rear, u 1 = front, v 0 = bottom, v 1 = top.
 * bonnet / roof — u 0 = left, u 1 = right, v 0 = rear, v 1 = front.
 * bumpers / tailgate — u 0 = left, u 1 = right, v 0 = bottom, v 1 = top.
 * The seam map itself lives in public/pricing.json (`blendEdges`).
 * Right-hand panels mirror the L entries.
 * A mark blends a neighbour only when it is within blendDistance of that seam.
 */
const EDGES = pricing.blendEdges as Record<string, BlendEdge[]>;

function mirrorId(id: string): string {
  if (id.endsWith('L')) return `${id.slice(0, -1)}R`;
  if (id.endsWith('R')) return `${id.slice(0, -1)}L`;
  return id;
}

export function edgesFor(panelId: string): BlendEdge[] {
  if (EDGES[panelId]) return EDGES[panelId];
  if (panelId.endsWith('R')) {
    const left = `${panelId.slice(0, -1)}L`;
    if (EDGES[left]) return EDGES[left].map((edge) => ({ ...edge, neighbour: mirrorId(edge.neighbour) }));
  }
  return [];
}

export function pinForEdge(edge: BlendEdge): { u: number; v: number } {
  const near = 0.05;
  if (edge.axis === 'u') {
    const u = edge.end === 'max' ? 1 - near : near;
    const v = edge.from != null && edge.to != null ? (edge.from + edge.to) / 2 : 0.5;
    return { u, v };
  }
  const v = edge.end === 'max' ? 1 - near : near;
  const u = edge.from != null && edge.to != null ? (edge.from + edge.to) / 2 : 0.5;
  return { u, v };
}

/** Nearest seams only. A point in the middle of a panel matches nothing. */
export function neighboursForMarks(
  panelId: string,
  marks: { u: number; v: number }[],
  distance: number,
): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  for (const mark of marks) {
    for (const edge of edgesFor(panelId)) {
      const coord = edge.axis === 'u' ? mark.u : mark.v;
      const delta = edge.end === 'min' ? coord : 1 - coord;
      if (delta > distance) continue;
      const along = edge.axis === 'u' ? mark.v : mark.u;
      if (edge.from != null && along < edge.from) continue;
      if (edge.to != null && along > edge.to) continue;
      if (seen.has(edge.neighbour)) continue;
      seen.add(edge.neighbour);
      found.push(edge.neighbour);
    }
  }
  return found;
}
