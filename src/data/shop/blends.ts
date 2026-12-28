// El Woods tea blends.
// PLACEHOLDER CATALOG: names, ingredients and prices are stand-ins until the real
// blend list is filled in. Each ingredient can point at a plant or tea monograph
// (plantId / teaId) so the Wood Wide Web and "learn more" links connect.

export interface BlendIngredient {
  name: string;
  plantId?: string; // links to /browse/[slug]
  teaId?: string; // links to /browse/tea/[slug]
  botanical: BotanicalKey;
}

export type BotanicalKey =
  | 'chamomile'
  | 'lavender'
  | 'mint'
  | 'ginger'
  | 'elderberry'
  | 'rose'
  | 'hibiscus'
  | 'cinnamon'
  | 'citrus'
  | 'tealeaf'
  | 'lemongrass'
  | 'cardamom'
  | 'fennel'
  | 'root'
  | 'rosehip'
  | 'lemonbalm'
  | 'clove'
  | 'cacao';

export interface Blend {
  slug: string;
  name: string;
  tagline: string;
  story: string;
  mood: string; // one word for filtering ("calm", "bright"...)
  hero: BotanicalKey; // the drawing printed on the tin label
  ingredients: BlendIngredient[];
  tasting: string[];
  caffeine: 'none' | 'low' | 'moderate' | 'high';
  steep: { tempF: number; minutes: number; teaspoons: number };
  liquor: string; // brewed colour (hex)
  label: string; // tin label accent colour (hex)
  price: number;
  size: string;
  placeholder: true;
}

export const blends: Blend[] = [
  {
    slug: 'moss-and-moon',
    name: 'Moss & Moon',
    tagline: 'For the slow hour before sleep',
    story:
      'A soft, floral cup for when the woods go quiet. Chamomile and lavender settle the mind while lemon balm keeps it bright and green.',
    mood: 'calm',
    hero: 'chamomile',
    ingredients: [
      { name: 'Chamomile', plantId: 'chamomile', botanical: 'chamomile' },
      { name: 'Lavender', plantId: 'lavender', botanical: 'lavender' },
      { name: 'Lemon balm', botanical: 'lemonbalm' },
      { name: 'Rose petals', botanical: 'rose' },
    ],
    tasting: ['honeyed apple', 'meadow flowers', 'soft lemon'],
    caffeine: 'none',
    steep: { tempF: 208, minutes: 6, teaspoons: 2 },
    liquor: '#d9b44a',
    label: '#9cc7ea',
    price: 16,
    size: '2 oz tin',
    placeholder: true,
  },
  {
    slug: 'first-light',
    name: 'First Light',
    tagline: 'Morning sun through the canopy',
    story:
      'A green tea morning blend with lemongrass and a spark of ginger. Clean, awake and gentle on the stomach.',
    mood: 'bright',
    hero: 'lemongrass',
    ingredients: [
      { name: 'Sencha green tea', teaId: 'sencha', botanical: 'tealeaf' },
      { name: 'Lemongrass', botanical: 'lemongrass' },
      { name: 'Ginger', plantId: 'ginger', botanical: 'ginger' },
      { name: 'Orange peel', botanical: 'citrus' },
    ],
    tasting: ['fresh-cut grass', 'citrus zest', 'warm finish'],
    caffeine: 'moderate',
    steep: { tempF: 175, minutes: 2, teaspoons: 1 },
    liquor: '#b9c46a',
    label: '#e2ad62',
    price: 15,
    size: '2 oz tin',
    placeholder: true,
  },
  {
    slug: 'wildwood-chai',
    name: 'Wildwood Chai',
    tagline: 'Woodsmoke, spice and a warm mug',
    story:
      'Malty Assam simmered with cinnamon bark, cardamom, ginger and clove. Built for oat milk and cold mornings.',
    mood: 'cozy',
    hero: 'cinnamon',
    ingredients: [
      { name: 'Assam black tea', teaId: 'assam', botanical: 'tealeaf' },
      { name: 'Cinnamon bark', botanical: 'cinnamon' },
      { name: 'Cardamom', botanical: 'cardamom' },
      { name: 'Ginger', plantId: 'ginger', botanical: 'ginger' },
      { name: 'Clove', botanical: 'clove' },
    ],
    tasting: ['malt', 'sweet spice', 'peppery warmth'],
    caffeine: 'high',
    steep: { tempF: 212, minutes: 5, teaspoons: 2 },
    liquor: '#8a4a22',
    label: '#c9773f',
    price: 16,
    size: '2 oz tin',
    placeholder: true,
  },
  {
    slug: 'creekside',
    name: 'Creekside',
    tagline: 'Cool water over smooth stones',
    story:
      'Peppermint, fennel and ginger for after a big meal. Cooling first, then a gentle warmth that settles everything down.',
    mood: 'settle',
    hero: 'mint',
    ingredients: [
      { name: 'Peppermint', plantId: 'peppermint', botanical: 'mint' },
      { name: 'Fennel seed', botanical: 'fennel' },
      { name: 'Ginger', plantId: 'ginger', botanical: 'ginger' },
    ],
    tasting: ['cool mint', 'licorice sweetness', 'gentle heat'],
    caffeine: 'none',
    steep: { tempF: 208, minutes: 5, teaspoons: 2 },
    liquor: '#a9a548',
    label: '#8fc7b8',
    price: 14,
    size: '2 oz tin',
    placeholder: true,
  },
  {
    slug: 'elder-grove',
    name: 'Elder Grove',
    tagline: 'A deep-red cup for the cold season',
    story:
      'Elderberry, hibiscus and rosehip brew into a jewel-red, tart and fruity tea. Lovely hot with honey or iced in summer.',
    mood: 'restore',
    hero: 'elderberry',
    ingredients: [
      { name: 'Elderberry', plantId: 'elderberry', botanical: 'elderberry' },
      { name: 'Hibiscus', botanical: 'hibiscus' },
      { name: 'Rosehip', botanical: 'rosehip' },
      { name: 'Ginger', plantId: 'ginger', botanical: 'ginger' },
    ],
    tasting: ['dark berries', 'cranberry tartness', 'spice'],
    caffeine: 'none',
    steep: { tempF: 212, minutes: 7, teaspoons: 2 },
    liquor: '#8e1f3a',
    label: '#c9697a',
    price: 17,
    size: '2 oz tin',
    placeholder: true,
  },
  {
    slug: 'forest-floor',
    name: 'Forest Floor',
    tagline: 'Roasted roots and cacao, like a walk after rain',
    story:
      'A caffeine-free coffee alternative. Roasted dandelion and chicory root with cacao nibs and cinnamon: dark, earthy and a little sweet.',
    mood: 'grounded',
    hero: 'cacao',
    ingredients: [
      { name: 'Roasted dandelion root', botanical: 'root' },
      { name: 'Chicory root', botanical: 'root' },
      { name: 'Cacao nibs', botanical: 'cacao' },
      { name: 'Cinnamon', botanical: 'cinnamon' },
    ],
    tasting: ['dark chocolate', 'toasted bread', 'earth'],
    caffeine: 'none',
    steep: { tempF: 212, minutes: 6, teaspoons: 2 },
    liquor: '#4a2a17',
    label: '#a38b6b',
    price: 15,
    size: '2 oz tin',
    placeholder: true,
  },
  {
    slug: 'hollow-rose',
    name: 'Hollow Rose',
    tagline: 'A blush-pink cup with a soft heart',
    story:
      'Delicate jasmine green tea with rose petals and a little hibiscus for colour. Floral, gentle and made for sharing.',
    mood: 'tender',
    hero: 'rose',
    ingredients: [
      { name: 'Jasmine green tea', teaId: 'jasmine-green', botanical: 'tealeaf' },
      { name: 'Rose petals', botanical: 'rose' },
      { name: 'Hibiscus', botanical: 'hibiscus' },
    ],
    tasting: ['rose', 'jasmine', 'soft berry'],
    caffeine: 'low',
    steep: { tempF: 180, minutes: 3, teaspoons: 1 },
    liquor: '#c97a6e',
    label: '#e3a2a8',
    price: 16,
    size: '2 oz tin',
    placeholder: true,
  },
  {
    slug: 'evergreen-earl',
    name: 'Evergreen Earl',
    tagline: 'Bergamot, lavender and a little cedar air',
    story:
      'Ceylon black tea scented with bergamot, with lavender buds folded through. An Earl Grey that went for a walk in the pines.',
    mood: 'classic',
    hero: 'lavender',
    ingredients: [
      { name: 'Ceylon black tea', teaId: 'ceylon', botanical: 'tealeaf' },
      { name: 'Bergamot', teaId: 'earl-grey', botanical: 'citrus' },
      { name: 'Lavender', plantId: 'lavender', botanical: 'lavender' },
    ],
    tasting: ['bergamot', 'lavender', 'brisk black tea'],
    caffeine: 'high',
    steep: { tempF: 205, minutes: 4, teaspoons: 1 },
    liquor: '#a5541f',
    label: '#b9a2e0',
    price: 16,
    size: '2 oz tin',
    placeholder: true,
  },
];

export function getBlend(slug: string) {
  return blends.find((b) => b.slug === slug);
}
