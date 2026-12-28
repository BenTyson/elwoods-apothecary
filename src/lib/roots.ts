// Builds the Wood Wide Web: plants from the Apothecary plus every ingredient in
// the El Woods blends, joined underground by what they share.

import { getAllPlants } from './data';
import { blends, type BotanicalKey } from '@/data/shop/blends';

export interface RootNode {
  id: string;
  name: string;
  latin?: string;
  botanical: BotanicalKey;
  kind: 'plant' | 'tea' | 'seedling';
  href?: string;
  warmth: number; // -1 cooling .. +1 warming
  energy?: string;
  actions: string[];
  systems: string[];
  blends: string[]; // blend slugs that use it
}

export interface RootEdge {
  a: string;
  b: string;
  kind: 'kin' | 'blend';
  shared: string[]; // shared actions/systems, or blend names
  weight: number;
}

const botanicalFor: Record<string, BotanicalKey> = {
  chamomile: 'chamomile',
  lavender: 'lavender',
  peppermint: 'mint',
  ginger: 'ginger',
  elderberry: 'elderberry',
};

export function plantBotanical(id: string): BotanicalKey {
  return botanicalFor[id] ?? 'lemonbalm';
}

// Traditional energetics for ingredients that don't have a monograph yet.
const seedlingWarmth: Record<string, number> = {
  'lemon-balm': -0.6,
  rose: -0.5,
  lemongrass: -0.4,
  'orange-peel': 0.3,
  'cinnamon-bark': 0.95,
  cinnamon: 0.95,
  cardamom: 0.7,
  clove: 0.9,
  'fennel-seed': 0.4,
  hibiscus: -0.8,
  rosehip: -0.2,
  'roasted-dandelion-root': -0.3,
  'chicory-root': -0.35,
  'cacao-nibs': 0.45,
  bergamot: 0.1,
};

const alias: Record<string, string> = { 'cinnamon-bark': 'cinnamon', 'rose-petals': 'rose' };

function slug(s: string) {
  const id = s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  return alias[id] ?? id;
}

function warmthFromEnergy(energy: string) {
  const e = energy.toLowerCase();
  let w = 0;
  if (e.includes('warming')) w += 0.8;
  if (e.includes('cooling')) w -= 0.7;
  if (e.includes('intensely cooling')) w -= 0.25;
  return Math.max(-1, Math.min(1, w));
}

function cleanName(raw: string) {
  const n = raw.replace(/ (petals|bark|seed|nibs)$/i, '').replace(/^Roasted /, '');
  return n.charAt(0).toUpperCase() + n.slice(1);
}

export function buildRootWeb() {
  const nodes = new Map<string, RootNode>();
  for (const p of getAllPlants()) {
    nodes.set(p.id, {
      id: p.id,
      name: p.commonName,
      latin: p.latinName,
      botanical: botanicalFor[p.id] ?? 'tealeaf',
      kind: 'plant',
      href: `/browse/${p.id}`,
      warmth: warmthFromEnergy(p.energy),
      energy: p.energy,
      actions: p.actions,
      systems: p.bodySystems,
      blends: [],
    });
  }
  nodes.set('tea-plant', {
    id: 'tea-plant',
    name: 'Tea',
    latin: 'Camellia sinensis',
    botanical: 'tealeaf',
    kind: 'tea',
    href: '/browse',
    warmth: 0.1,
    energy: 'Green teas cool, black teas warm',
    actions: ['stimulant', 'antioxidant'],
    systems: ['nervous', 'cardiovascular'],
    blends: [],
  });

  const edges = new Map<string, RootEdge>();
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  for (const blend of blends) {
    const ids: string[] = [];
    for (const ing of blend.ingredients) {
      let id: string;
      if (ing.plantId && nodes.has(ing.plantId)) id = ing.plantId;
      else if (ing.teaId) id = 'tea-plant';
      else {
        id = slug(ing.name);
        if (!nodes.has(id)) {
          nodes.set(id, {
            id,
            name: cleanName(ing.name),
            botanical: ing.botanical,
            kind: 'seedling',
            warmth: seedlingWarmth[id] ?? 0,
            actions: [],
            systems: [],
            blends: [],
          });
        }
      }
      const n = nodes.get(id)!;
      if (!n.blends.includes(blend.slug)) n.blends.push(blend.slug);
      if (!ids.includes(id)) ids.push(id);
    }
    for (let i = 0; i < ids.length; i++)
      for (let j = i + 1; j < ids.length; j++) {
        const k = key(ids[i], ids[j]) + '|blend';
        const e = edges.get(k) ?? { a: ids[i], b: ids[j], kind: 'blend' as const, shared: [], weight: 0 };
        e.shared.push(blend.name);
        e.weight += 1;
        edges.set(k, e);
      }
  }

  // kinship between monograph plants: shared actions and body systems
  const plants = [...nodes.values()].filter((n) => n.kind !== 'seedling');
  for (let i = 0; i < plants.length; i++)
    for (let j = i + 1; j < plants.length; j++) {
      const A = plants[i],
        B = plants[j];
      const shared = [
        ...A.actions.filter((x) => B.actions.includes(x)),
        ...A.systems.filter((x) => B.systems.includes(x)).map((s) => `${s} system`),
      ];
      if (shared.length >= 2) edges.set(key(A.id, B.id) + '|kin', { a: A.id, b: B.id, kind: 'kin', shared, weight: shared.length });
    }

  // order along the ground from warming (sunny slope) to cooling (shade)
  const ordered = [...nodes.values()].sort((a, b) => b.warmth - a.warmth || (a.kind === 'seedling' ? 1 : -1));
  return { nodes: ordered, edges: [...edges.values()] };
}

export type RootWeb = ReturnType<typeof buildRootWeb>;
