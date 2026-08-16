export function categorizeFromText(text = '') {
  const t = text.toLowerCase();
  const rules = [
    { category: 'garbage', keys: ['garbage', 'trash', 'waste', 'dump', 'litter', 'bin'] },
    { category: 'roads', keys: ['pothole', 'road', 'footpath', 'crack', 'asphalt'] },
    { category: 'streetlight', keys: ['streetlight', 'street light', 'lamp', 'dark', 'light'] },
    { category: 'water', keys: ['water', 'leak', 'pipe', 'flood', 'drain', 'sewage'] },
  ];
  for (const r of rules) {
    if (r.keys.some((k) => t.includes(k))) {
      return { category: r.category, title: text.slice(0, 80), description: text };
    }
  }
  return { category: 'other', title: text.slice(0, 80), description: text };
}
