/** Map COCO-SSD labels → civic complaint categories */
const CIVIC_MAP = {
  bottle: { category: 'garbage', label: 'Garbage / litter' },
  cup: { category: 'garbage', label: 'Garbage / litter' },
  'wine glass': { category: 'garbage', label: 'Garbage / litter' },
  bowl: { category: 'garbage', label: 'Garbage / litter' },
  banana: { category: 'garbage', label: 'Food waste' },
  apple: { category: 'garbage', label: 'Food waste' },
  orange: { category: 'garbage', label: 'Food waste' },
  sandwich: { category: 'garbage', label: 'Food waste' },
  broccoli: { category: 'garbage', label: 'Food waste' },
  carrot: { category: 'garbage', label: 'Food waste' },
  'hot dog': { category: 'garbage', label: 'Food waste' },
  pizza: { category: 'garbage', label: 'Food waste' },
  donut: { category: 'garbage', label: 'Food waste' },
  cake: { category: 'garbage', label: 'Food waste' },
  'traffic light': { category: 'streetlight', label: 'Streetlight / signal' },
  'fire hydrant': { category: 'water', label: 'Hydrant / water asset' },
  car: { category: 'roads', label: 'Road / traffic context' },
  truck: { category: 'roads', label: 'Road / traffic context' },
  bus: { category: 'roads', label: 'Road / traffic context' },
  motorcycle: { category: 'roads', label: 'Road context' },
  bicycle: { category: 'roads', label: 'Road / path context' },
  person: null,
};

export function mapDetectionToCivic(detections = []) {
  const civic = detections
    .map((d) => {
      const mapped = CIVIC_MAP[d.class];
      if (!mapped) return null;
      return {
        ...d,
        civicCategory: mapped.category,
        civicLabel: mapped.label,
      };
    })
    .filter(Boolean);

  if (!civic.length) return null;

  // Prefer garbage/streetlight over weak road context from vehicles
  const ranked = [...civic].sort((a, b) => {
    const weight = (c) =>
      c.civicCategory === 'garbage' || c.civicCategory === 'streetlight' || c.civicCategory === 'water'
        ? 2
        : 1;
    return weight(b) * b.score - weight(a) * a.score;
  });

  const top = ranked[0];
  return {
    category: top.civicCategory,
    label: top.civicLabel,
    confidence: top.score,
    rawClass: top.class,
    bbox: top.bbox,
    all: ranked,
  };
}

export const CATEGORY_OPTIONS = [
  { value: 'roads', label: 'Roads / Pothole' },
  { value: 'garbage', label: 'Garbage' },
  { value: 'streetlight', label: 'Streetlight' },
  { value: 'water', label: 'Water / Drainage' },
  { value: 'other', label: 'Other' },
];
