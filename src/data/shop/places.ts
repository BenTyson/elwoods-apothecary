export interface Place {
  key: 'tea' | 'crystals' | 'apothecary' | 'roots';
  name: string;
  href: string;
  line: string;
  label: string;
}

export const places: Place[] = [
  { key: 'tea', name: 'The Tea Grove', href: '/tea', line: 'Small-batch blends, steeped slowly', label: 'Shop teas' },
  { key: 'crystals', name: 'The Crystal Hollow', href: '/crystals', line: 'Stones older than stories', label: 'Shop crystals' },
  { key: 'apothecary', name: 'The Apothecary', href: '/browse', line: 'A living library of plants and teas', label: 'Learn' },
  { key: 'roots', name: 'The Wood Wide Web', href: '/roots', line: 'Follow the roots between every plant', label: 'Explore' },
];
