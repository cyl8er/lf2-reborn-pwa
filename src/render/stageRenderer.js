import { ARENA_VIEW_W, ARENA_VIEW_H } from '../engine/physics.js';
import { LF2_HUD_Y_OFFSET } from '../data/stages.js';
import { getImage } from './assetLoader.js';

// Renders all 9 authentic LF2 classic stages with exact parallax ratio, looping tiles,
// RGB565 ground rects, and animated cc/c1/c2 flickering layers (torches, stadium lights, water).
export function drawStageBackground(ctx, stage, cameraX, tick) {
  // Deep base fill behind any transparent sky seams
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, ARENA_VIEW_W, ARENA_VIEW_H);

  const mapW = stage.width || ARENA_VIEW_W;
  const denom = Math.max(1, mapW - ARENA_VIEW_W);

  for (const layer of stage.layers || []) {
    // Classic LF2 animated frame counter (cc / c1..c2)
    if (layer.cc > 0) {
      const c = tick % layer.cc;
      if (c < layer.c1 || c > layer.c2) continue;
    }

    const drawY = layer.y - LF2_HUD_Y_OFFSET;

    // Solid color ground / ledge rect layer (authentic LF2 RGB565 rect)
    if (layer.rectColor) {
      ctx.fillStyle = layer.rectColor;
      ctx.fillRect(layer.x, drawY, Math.max(layer.width, ARENA_VIEW_W), layer.height);
      continue;
    }

    const img = getImage(layer.src);
    if (!img) continue;

    // Exact LF2 parallax ratio formula from GameMapLayer.js:
    // ratio = (layer.width - viewW) / (map.width - viewW)
    let ratio = 0;
    if (mapW > ARENA_VIEW_W && layer.width > ARENA_VIEW_W) {
      ratio = (layer.width - ARENA_VIEW_W) / denom;
    }

    let drawX = Math.round(-cameraX * ratio) + layer.x;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;

    if (layer.loop > 0) {
      // Shift start leftward so looped tiles never show gaps at left edge
      while (drawX > 0) {
        drawX -= layer.loop;
      }
      while (drawX < ARENA_VIEW_W) {
        if (drawX + iw > 0) {
          ctx.drawImage(img, drawX, drawY, iw, ih);
        }
        drawX += layer.loop;
      }
    } else {
      if (drawX + iw > -10 && drawX < ARENA_VIEW_W + 10) {
        ctx.drawImage(img, drawX, drawY, iw, ih);
      }
    }
  }
}
