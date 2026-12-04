/**
 * Design package for product variants («Фруктовый взрыв», «Космические шары»…).
 *
 * The build injects `window.__DESIGN__` into index.html; this module is the
 * only place that reads it, so every other module (palette, themes, levels)
 * stays independent of where the JSON came from.
 */
const raw = typeof window !== 'undefined' && window.__DESIGN__ ? window.__DESIGN__ : null;

export const design = raw && typeof raw === 'object' ? raw : null;

/** Levels use this offset so the same catalogue paints different colour layouts. */
export const designSeedOffset = Math.trunc(Number(design?.seedOffset)) || 0;

export const designName = String(design?.name || 'Лопни пузыри');

export const designId = String(design?.id || 'classic');
