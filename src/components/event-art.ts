/**
 * A deterministic flat surface per event, drawn from the design's pastel
 * "demo card" palette. Colour blocks replace imagery and gradients.
 */
const SURFACES = [
  "var(--signature-peach)",
  "var(--signature-mint)",
  "var(--signature-yellow)",
  "var(--signature-cream)",
  "var(--surface-strong)",
] as const;

export function eventSurface(id: string): string {
  // FNV-1a: ObjectIds created together differ only in their last characters,
  // and a well-mixed hash keeps neighbouring events on different colours.
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return SURFACES[hash % SURFACES.length];
}
