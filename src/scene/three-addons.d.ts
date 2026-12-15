declare module 'three/addons/controls/OrbitControls.js' {
  import { Camera, Vector3 } from 'three';
  export class OrbitControls {
    constructor(camera: Camera, domElement?: HTMLElement);
    enabled: boolean;
    target: Vector3;
    enableDamping: boolean;
    dampingFactor: number;
    minDistance: number;
    maxDistance: number;
    minPolarAngle: number;
    maxPolarAngle: number;
    autoRotate: boolean;
    autoRotateSpeed: number;
    enablePan: boolean;
    update(): boolean;
    dispose(): void;
  }
}

declare module 'three/addons/environments/RoomEnvironment.js' {
  import { Scene } from 'three';
  export class RoomEnvironment extends Scene {}
}

declare module 'three/addons/postprocessing/EffectComposer.js' {
  import { WebGLRenderer } from 'three';
  export class EffectComposer {
    constructor(renderer: WebGLRenderer);
    addPass(pass: object): void;
    setSize(width: number, height: number): void;
    render(): void;
  }
}

declare module 'three/addons/postprocessing/RenderPass.js' {
  import { Camera, Scene } from 'three';
  export class RenderPass {
    constructor(scene: Scene, camera: Camera);
  }
}

declare module 'three/addons/postprocessing/UnrealBloomPass.js' {
  import { Vector2 } from 'three';
  export class UnrealBloomPass {
    constructor(resolution: Vector2, strength: number, radius: number, threshold: number);
  }
}

declare module 'three/addons/postprocessing/OutputPass.js' {
  export class OutputPass {}
}

declare module 'three/addons/loaders/GLTFLoader.js' {
  import { Loader, Object3D } from 'three';
  export class GLTFLoader extends Loader {
    setMeshoptDecoder(decoder: object): this;
    loadAsync(url: string): Promise<{ scene: Object3D }>;
  }
}

declare module 'three/addons/libs/meshopt_decoder.module.js' {
  export const MeshoptDecoder: { supported: boolean; ready: Promise<void> };
}

declare module 'three/addons/loaders/RGBELoader.js' {
  import { DataTexture, Loader } from 'three';
  export class RGBELoader extends Loader {
    load(url: string, onLoad: (texture: DataTexture) => void): void;
  }
}
