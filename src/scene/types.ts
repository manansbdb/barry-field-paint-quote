export type BodyStyle = 'hatchback' | 'saloon' | 'estate' | 'suv' | 'van';
export type Finish = 'solid' | 'metallic' | 'pearl3' | 'matte';
export type MarkTool = 'pen' | 'pin' | 'orbit';
export type ViewPreset = 'threeQuarter' | 'side' | 'front' | 'rear' | 'top';

export interface StrokePoint {
  u: number;
  v: number;
}

export interface Stroke {
  id: string;
  tool: 'pen' | 'pin';
  points: StrokePoint[];
}

export interface StageApi {
  kind: '2d' | '3d';
  setBody(body: BodyStyle): void;
  setPaint(color: string, finish: Finish, animate: boolean): void;
  setSelected(id: string | null): void;
  setHighlights(ids: string[]): void;
  setMarks(marks: Record<string, Stroke[]>): void;
  focus(id: string | null): void;
  preset(name: ViewPreset): void;
  setTool(tool: MarkTool): void;
  setPaused(paused: boolean): void;
  setWheels(diamond: boolean, finish: string): void;
  snapshot(): Promise<string | null>;
  onPick(fn: (id: string) => void): void;
  onStroke(fn: (panelId: string, stroke: Stroke) => void): void;
}
