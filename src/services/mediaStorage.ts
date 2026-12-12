import {idbDelete, idbGetAll, STORES} from '../db/indexedDb';
import {mediaRepo} from '../db/repositories';
import type {
  CookSession,
  Inspiration,
  MediaAsset,
  PantryItem,
  Recipe,
  ScreenTimeLog,
  ShoppingListItem,
  Skill,
  StorageBreakdown,
  WeeklyChallenge,
} from '../types/models';

async function compressImageFile(file: File, maxDim = 1440, quality = 0.85): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let {width, height} = img;
      if (width <= maxDim && height <= maxDim) {
        // Still re-encode huge PNGs to JPEG unless transparent PNG is tiny
        if (file.size <= 450 * 1024) {
          resolve(file);
          return;
        }
      }
      const scale = Math.min(1, maxDim / Math.max(width, height));
      width = Math.max(1, Math.round(width * scale));
      height = Math.max(1, Math.round(height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          resolve(blob ?? file);
        },
        'image/jpeg',
        quality,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export async function saveImageMedia(file: File): Promise<MediaAsset> {
  const compressed = await compressImageFile(file);
  const asset: MediaAsset = {
    id: `media_img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    mimeType: compressed.type || 'image/jpeg',
    blob: compressed,
    fileName: file.name || 'photo.jpg',
    byteSize: compressed.size,
    kind: 'image',
    createdAt: new Date().toISOString(),
  };
  await mediaRepo.save(asset);
  return asset;
}

export async function saveAudioMedia(blob: Blob, fileName = 'voice-note.webm'): Promise<MediaAsset> {
  const asset: MediaAsset = {
    id: `media_aud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    mimeType: blob.type || 'audio/webm',
    blob,
    fileName,
    byteSize: blob.size,
    kind: 'audio',
    createdAt: new Date().toISOString(),
  };
  await mediaRepo.save(asset);
  return asset;
}

export async function saveVideoMedia(file: File): Promise<MediaAsset> {
  const asset: MediaAsset = {
    id: `media_vid_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    mimeType: file.type || 'video/mp4',
    blob: file,
    fileName: file.name || 'clip.mp4',
    byteSize: file.size,
    kind: 'video',
    createdAt: new Date().toISOString(),
  };
  await mediaRepo.save(asset);
  return asset;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function collectReferencedMediaIds(): Promise<Set<string>> {
  const [inspirations, recipes, sessions] = await Promise.all([
    idbGetAll<Inspiration>(STORES.INSPIRATIONS),
    idbGetAll<Recipe>(STORES.RECIPES),
    idbGetAll<CookSession>(STORES.COOK_SESSIONS),
  ]);

  const refs = new Set<string>();
  for (const insp of inspirations) {
    if (insp.coverMediaId) refs.add(insp.coverMediaId);
    if (insp.voiceMediaId) refs.add(insp.voiceMediaId);
    for (const id of insp.extraMediaIds ?? []) refs.add(id);
  }
  for (const recipe of recipes) {
    if (recipe.coverMediaId) refs.add(recipe.coverMediaId);
    for (const step of recipe.steps ?? []) {
      if (step.stepMediaId) refs.add(step.stepMediaId);
    }
  }
  for (const session of sessions) {
    for (const id of session.finishedPhotoIds ?? []) refs.add(id);
  }
  return refs;
}

export async function getStorageBreakdown(): Promise<StorageBreakdown> {
  const [
    inspirations,
    recipes,
    pantryItems,
    shoppingListItems,
    cookSessions,
    skills,
    weeklyChallenges,
    screenTimeLogs,
    mediaAssets,
    referencedIds,
  ] = await Promise.all([
    idbGetAll<Inspiration>(STORES.INSPIRATIONS),
    idbGetAll<Recipe>(STORES.RECIPES),
    idbGetAll<PantryItem>(STORES.PANTRY_ITEMS),
    idbGetAll<ShoppingListItem>(STORES.SHOPPING_LIST),
    idbGetAll<CookSession>(STORES.COOK_SESSIONS),
    idbGetAll<Skill>(STORES.SKILLS),
    idbGetAll<WeeklyChallenge>(STORES.WEEKLY_CHALLENGES),
    idbGetAll<ScreenTimeLog>(STORES.SCREEN_TIME_LOGS),
    idbGetAll<MediaAsset>(STORES.MEDIA_ASSETS),
    collectReferencedMediaIds(),
  ]);

  let imageBytes = 0;
  let audioBytes = 0;
  let videoBytes = 0;
  let orphanBytes = 0;
  let orphanMediaCount = 0;

  for (const asset of mediaAssets) {
    const size = asset.byteSize || asset.blob?.size || 0;
    if (asset.kind === 'image') imageBytes += size;
    else if (asset.kind === 'audio') audioBytes += size;
    else videoBytes += size;

    if (!referencedIds.has(asset.id)) {
      orphanMediaCount += 1;
      orphanBytes += size;
    }
  }

  return {
    totalBytes: imageBytes + audioBytes + videoBytes,
    imageBytes,
    audioBytes,
    videoBytes,
    mediaCount: mediaAssets.length,
    orphanMediaCount,
    orphanBytes,
    recordCounts: {
      inspirations: inspirations.filter((i) => !i.isDeleted).length,
      recipes: recipes.filter((r) => !r.isDeleted).length,
      pantryItems: pantryItems.filter((p) => !p.isDeleted).length,
      shoppingListItems: shoppingListItems.length,
      cookSessions: cookSessions.length,
      skills: skills.length,
      weeklyChallenges: weeklyChallenges.length,
      screenTimeLogs: screenTimeLogs.length,
    },
  };
}

export async function cleanupOrphanMedia(): Promise<{removedCount: number; freedBytes: number}> {
  const [assets, refs] = await Promise.all([
    idbGetAll<MediaAsset>(STORES.MEDIA_ASSETS),
    collectReferencedMediaIds(),
  ]);

  let removedCount = 0;
  let freedBytes = 0;
  for (const asset of assets) {
    if (!refs.has(asset.id)) {
      await idbDelete(STORES.MEDIA_ASSETS, asset.id);
      removedCount += 1;
      freedBytes += asset.byteSize || asset.blob?.size || 0;
    }
  }
  return {removedCount, freedBytes};
}
