import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';

export type ModelProgressCallback = (percent: number, loaded: number, total: number) => void;
export type GlbLoaderLike = Pick<GLTFLoader, 'load'>;

let sharedGltfLoader: GLTFLoader | null = null;

/**
 * Single shared GLTFLoader instance reused across all on-demand 3D `.glb` loads.
 */
export function getSharedGltfLoader(): GLTFLoader {
  if (!sharedGltfLoader) {
    sharedGltfLoader = new GLTFLoader();
  }
  return sharedGltfLoader;
}

/**
 * Removes embedded KHR_lights_punctual / Camera nodes from exported GLB scenes
 * so they never pollute or blow out the stage lighting or duplicate lights in mirror matches.
 */
export function stripEmbeddedLightsAndCameras(root: THREE.Object3D): void {
  const toRemove: THREE.Object3D[] = [];
  root.traverse((obj) => {
    if (obj === root) return;
    if ((obj as THREE.Light).isLight || (obj as THREE.Camera).isCamera) {
      toRemove.push(obj);
    }
  });
  for (const node of toRemove) {
    node.parent?.remove(node);
  }
}

/**
 * In-memory cache of in-flight and completed GLTF loads keyed by URL.
 * Storing the Promise before load begins deduplicates concurrent requests & double-clicks.
 */
const modelCache = new Map<string, Promise<GLTF>>();
const resolvedGltfCache = new Map<string, GLTF>();
const progressSubscribers = new Map<string, Set<ModelProgressCallback>>();

/**
 * Returns a clean clone of a loaded GLTF scene with independent material instances and
 * `userData.sharedGeometry = true` on child meshes so disposing instances never frees cached geometry.
 */
export function cloneCleanModelScene(templateScene: THREE.Object3D): THREE.Group {
  const cloned = templateScene.clone(true) as THREE.Group;
  stripEmbeddedLightsAndCameras(cloned);
  cloned.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.userData.sharedGeometry = true;
    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map((m) => (m ? m.clone() : m));
    } else if (mesh.material) {
      mesh.material = mesh.material.clone();
    }
  });
  return cloned;
}

/**
 * Loads a GLB model template once and caches its `Promise<GLTF>` in `Map<string, Promise<GLTF>>`.
 * Concurrent callers for the same URL share the exact same in-flight Promise and progress stream.
 */
export function loadModelTemplate(
  url: string,
  onProgress?: ModelProgressCallback,
  loaderOverride?: GlbLoaderLike,
): Promise<GLTF> {
  const cachedGltf = resolvedGltfCache.get(url);
  if (cachedGltf) {
    onProgress?.(100, 1, 1);
    return Promise.resolve(cachedGltf);
  }

  if (onProgress) {
    let subs = progressSubscribers.get(url);
    if (!subs) {
      subs = new Set();
      progressSubscribers.set(url, subs);
    }
    subs.add(onProgress);
  }

  const existing = modelCache.get(url);
  if (existing) {
    return existing;
  }

  let failedSync = false;
  const promise = new Promise<GLTF>((resolve, reject) => {
    const failLoad = (err: unknown) => {
      failedSync = true;
      modelCache.delete(url);
      progressSubscribers.delete(url);
      reject(err instanceof Error ? err : new Error(String(err ?? `Failed to load ${url}`)));
    };

    if (typeof window === 'undefined' && !loaderOverride) {
      failLoad(new Error(`Cannot load GLB model "${url}" outside browser environment`));
      return;
    }

    const loader = loaderOverride ?? getSharedGltfLoader();

    const notifyProgress = (pct: number, loaded: number, total: number) => {
      const subs = progressSubscribers.get(url);
      if (!subs) return;
      for (const cb of subs) {
        try {
          cb(pct, loaded, total);
        } catch {
          // Ignore progress listener exceptions
        }
      }
    };

    try {
      loader.load(
        url,
        (gltf) => {
          if (!gltf || !gltf.scene) {
            failLoad(new Error(`Invalid GLTF payload for ${url}`));
            return;
          }
          stripEmbeddedLightsAndCameras(gltf.scene);
          resolvedGltfCache.set(url, gltf);
          notifyProgress(100, 1, 1);
          progressSubscribers.delete(url);
          resolve(gltf);
        },
        (xhr) => {
          if (xhr && xhr.lengthComputable && xhr.total > 0) {
            const pct = Math.max(0, Math.min(99, Math.round((xhr.loaded / xhr.total) * 100)));
            notifyProgress(pct, xhr.loaded, xhr.total);
          } else if (xhr && xhr.loaded > 0) {
            notifyProgress(50, xhr.loaded, xhr.total || 0);
          }
        },
        (error) => {
          failLoad(error);
        },
      );
    } catch (err) {
      failLoad(err);
    }
  });

  if (!failedSync) {
    modelCache.set(url, promise);
  }
  return promise;
}

/**
 * Centralized on-demand `.glb` loader.
 * Downloads ONLY when requested, deduplicates concurrent/in-flight requests via
 * `Map<string, Promise<GLTF>>`, and returns a clean clone from cache when already loaded.
 */
export async function loadModel(
  url: string,
  onProgress?: ModelProgressCallback,
  loaderOverride?: GlbLoaderLike,
): Promise<THREE.Group> {
  const gltf = await loadModelTemplate(url, onProgress, loaderOverride);
  return cloneCleanModelScene(gltf.scene);
}

export function isModelCached(url: string): boolean {
  return resolvedGltfCache.has(url);
}

export function isModelInFlight(url: string): boolean {
  return modelCache.has(url) && !resolvedGltfCache.has(url);
}

export function getCachedModelTemplateScene(url: string): THREE.Group | null {
  return resolvedGltfCache.get(url)?.scene ?? null;
}

export function getCachedModelCount(): number {
  return resolvedGltfCache.size;
}

export function evictCachedModel(url: string): void {
  modelCache.delete(url);
  resolvedGltfCache.delete(url);
  progressSubscribers.delete(url);
}

export function clearModelLoaderCacheForTests(): void {
  modelCache.clear();
  resolvedGltfCache.clear();
  progressSubscribers.clear();
  sharedGltfLoader = null;
}

export const ModelLoader = {
  loadModel,
  loadModelTemplate,
  isCached: isModelCached,
  isInFlight: isModelInFlight,
  getCachedScene: getCachedModelTemplateScene,
  getCachedCount: getCachedModelCount,
  getSharedLoader: getSharedGltfLoader,
  evict: evictCachedModel,
  clearCache: clearModelLoaderCacheForTests,
};
