// El Woods crystals.
// PLACEHOLDER CATALOG: the stones she carries are filled in as stand-ins until the
// real list arrives. Geology facts are real; "folklore" is framed as tradition,
// never as a medical claim.

export type CrystalForm = 'point' | 'tumbled' | 'cluster' | 'raw' | 'sphere' | 'slab';

export interface Crystal {
  slug: string;
  name: string;
  mineral: string;
  form: CrystalForm;
  colors: [string, string]; // body colour, highlight/edge colour
  opacity: 'clear' | 'translucent' | 'opaque';
  sheen?: 'iridescent' | 'silky' | 'glassy' | 'pearly';
  hardness: string; // Mohs
  origin: string;
  formation: string; // the geology story
  folklore: string; // traditional associations
  keywords: string[];
  price: number;
  size: string;
  placeholder: true;
}

export const crystals: Crystal[] = [
  {
    slug: 'amethyst-point',
    name: 'Amethyst',
    mineral: 'Quartz (SiO₂) with iron',
    form: 'point',
    colors: ['#a050d0', '#f0a6ff'],
    opacity: 'translucent',
    sheen: 'glassy',
    hardness: '7',
    origin: 'Brazil and Uruguay',
    formation:
      'Grew inside gas bubbles in cooling lava. Traces of iron, touched by natural radiation over millions of years, turn the quartz violet.',
    folklore:
      'The ancient Greeks named it "not drunk" and kept it close for a clear head. Today it is a classic bedside stone for calm and quiet sleep.',
    keywords: ['calm', 'clarity', 'sleep'],
    price: 28,
    size: 'about 2 in',
    placeholder: true,
  },
  {
    slug: 'rose-quartz',
    name: 'Rose Quartz',
    mineral: 'Quartz (SiO₂)',
    form: 'tumbled',
    colors: ['#e7a9b4', '#fff0f2'],
    opacity: 'translucent',
    sheen: 'silky',
    hardness: '7',
    origin: 'Madagascar',
    formation:
      'Formed in pegmatites, the last molten pockets of granite to cool. Microscopic fibers of a pink mineral give it its milky blush.',
    folklore: 'Long linked with love and tenderness, it is the stone people give to someone they care about.',
    keywords: ['love', 'tenderness', 'self-care'],
    price: 12,
    size: 'palm stone',
    placeholder: true,
  },
  {
    slug: 'clear-quartz-point',
    name: 'Clear Quartz',
    mineral: 'Quartz (SiO₂)',
    form: 'point',
    colors: ['#e9f3f8', '#ffffff'],
    opacity: 'clear',
    sheen: 'glassy',
    hardness: '7',
    origin: 'Arkansas, USA',
    formation:
      'Grew slowly from hot, silica-rich water in rock fractures. Its six-sided points are the natural shape of the quartz crystal lattice.',
    folklore: 'Called the master healer in crystal traditions, used to focus intention and amplify other stones.',
    keywords: ['focus', 'intention', 'light'],
    price: 22,
    size: 'about 3 in',
    placeholder: true,
  },
  {
    slug: 'citrine',
    name: 'Citrine',
    mineral: 'Quartz (SiO₂) with iron',
    form: 'cluster',
    colors: ['#e9a83a', '#fff1b8'],
    opacity: 'translucent',
    sheen: 'glassy',
    hardness: '7',
    origin: 'Brazil',
    formation:
      'Golden quartz coloured by iron. Natural citrine is rare; much of what is sold is heat-treated amethyst, which we always label honestly.',
    folklore: 'The merchant\u2019s stone, kept by the till for warmth, optimism and abundance.',
    keywords: ['joy', 'warmth', 'abundance'],
    price: 34,
    size: 'small cluster',
    placeholder: true,
  },
  {
    slug: 'labradorite',
    name: 'Labradorite',
    mineral: 'Feldspar',
    form: 'slab',
    colors: ['#3d4a52', '#6fd1ff'],
    opacity: 'opaque',
    sheen: 'iridescent',
    hardness: '6 to 6.5',
    origin: 'Madagascar and Canada',
    formation:
      'Thin layers inside the feldspar bend light like a soap bubble, so a grey stone suddenly flashes blue, gold and green as you turn it.',
    folklore: 'Inuit legend says the northern lights were once trapped in these rocks. It is a stone for intuition and magic.',
    keywords: ['magic', 'intuition', 'transformation'],
    price: 26,
    size: 'palm slab',
    placeholder: true,
  },
  {
    slug: 'moss-agate',
    name: 'Moss Agate',
    mineral: 'Chalcedony with chlorite',
    form: 'tumbled',
    colors: ['#a9b9a0', '#4f7a43'],
    opacity: 'translucent',
    sheen: 'silky',
    hardness: '6.5 to 7',
    origin: 'India',
    formation:
      'Not moss at all: green mineral threads grew through the stone like a tiny forest frozen in glass.',
    folklore: 'The gardener\u2019s stone. Traditionally buried with seeds or carried for growth and new beginnings.',
    keywords: ['growth', 'nature', 'grounding'],
    price: 10,
    size: 'tumbled',
    placeholder: true,
  },
  {
    slug: 'smoky-quartz',
    name: 'Smoky Quartz',
    mineral: 'Quartz (SiO₂)',
    form: 'point',
    colors: ['#5a4434', '#c8a888'],
    opacity: 'translucent',
    sheen: 'glassy',
    hardness: '7',
    origin: 'Colorado, USA',
    formation:
      'Clear quartz darkened by natural radiation from the granite around it. The Pikes Peak region near Denver is famous for it.',
    folklore: 'A grounding stone, used to let go of heavy feelings and come back to the earth.',
    keywords: ['grounding', 'release', 'protection'],
    price: 30,
    size: 'about 3 in',
    placeholder: true,
  },
  {
    slug: 'fluorite',
    name: 'Rainbow Fluorite',
    mineral: 'Fluorite (CaF₂)',
    form: 'raw',
    colors: ['#6bbfa6', '#b69cf0'],
    opacity: 'translucent',
    sheen: 'glassy',
    hardness: '4',
    origin: 'China',
    formation:
      'Bands of purple, green and blue record changes in the mineral water as the crystal grew. It glows under ultraviolet light; the word fluorescence comes from it.',
    folklore: 'Known as the student\u2019s stone, for focus, order and a clear mind.',
    keywords: ['focus', 'order', 'study'],
    price: 18,
    size: 'raw chunk',
    placeholder: true,
  },
  {
    slug: 'obsidian-sphere',
    name: 'Obsidian',
    mineral: 'Volcanic glass',
    form: 'sphere',
    colors: ['#121214', '#8a8f9a'],
    opacity: 'opaque',
    sheen: 'glassy',
    hardness: '5 to 5.5',
    origin: 'Mexico',
    formation:
      'Lava that cooled so fast it had no time to crystallize. It breaks into edges sharper than surgical steel.',
    folklore: 'Used as scrying mirrors for centuries; a protective stone for truth and reflection.',
    keywords: ['protection', 'truth', 'reflection'],
    price: 32,
    size: '2 in sphere',
    placeholder: true,
  },
];

export function getCrystal(slug: string) {
  return crystals.find((c) => c.slug === slug);
}
