// What you come across on the forest walk on the home page.
//
// Finds: real products set out along the trail. Each one points at a blend or a crystal
// by its slug (see blends.ts and crystals.ts), so when the catalogue changes, change the
// slugs here too. z is how far along the trail, from 15 (the treeline) to -150 (the
// clearing); side is -1 for left of the trail, 1 for right. Keep clear of the blue jay's
// stump (z -38, right), the fox's run (z -64 to -78) and the creek (z -110 to -122).
// Each card shows while you are 3 to 9 metres short of its find, so they sit in the
// gaps between the lines of text on the walk (Threshold.tsx `beats`).
//
// The hidden detail: a carving in an aspen beside the trail, unlabelled, for the one
// person who will know what it means. Put a short line in `carving.text` (initials, a
// date, a word: about 10 letters fit) or leave it empty for the heart alone.

export interface TrailFind {
  kind: 'tea' | 'crystal';
  slug: string;
  z: number;
  side: -1 | 1;
}

export const trailFinds: TrailFind[] = [
  { kind: 'tea', slug: 'first-light', z: -6, side: 1 },
  { kind: 'crystal', slug: 'amethyst-point', z: -55, side: -1 },
  { kind: 'tea', slug: 'moss-and-moon', z: -86, side: 1 },
  { kind: 'crystal', slug: 'labradorite', z: -124, side: 1 },
];

export const hiddenDetail = {
  carving: {
    enabled: true,
    /** Carved under the heart. Empty for the heart alone. */
    text: '',
    z: -45,
    side: -1 as -1 | 1,
  },
};
