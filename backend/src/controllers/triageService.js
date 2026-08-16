const CATEGORY_RULES = [
  { category: 'roads', keywords: ['pothole', 'road', 'footpath', 'asphalt', 'crack', 'speed breaker', 'manhole'], sla: 48, priority: 'high' },
  { category: 'garbage', keywords: ['garbage', 'trash', 'waste', 'dump', 'litter', 'bin', 'rubbish', 'smell'], sla: 24, priority: 'high' },
  { category: 'streetlight', keywords: ['streetlight', 'street light', 'lamp', 'dark', 'pole', 'electric', 'light not'], sla: 48, priority: 'medium' },
  { category: 'water', keywords: ['water', 'leak', 'pipe', 'flood', 'sewage', 'drain', 'drainage'], sla: 24, priority: 'critical' },
];

const DUPLICATE_RADIUS_METERS = 80;

export function categorizeComplaint({ title = '', description = '', aiCategory, aiConfidence }) {
  if (aiCategory && typeof aiConfidence === 'number' && aiConfidence >= 0.55) {
    const rule = CATEGORY_RULES.find((r) => r.category === aiCategory) || {
      category: aiCategory,
      sla: 72,
      priority: 'medium',
    };
    return {
      category: rule.category,
      priority: rule.priority || 'medium',
      slaHours: rule.sla || 72,
      source: 'ai',
      confidence: aiConfidence,
    };
  }

  const text = `${title} ${description}`.toLowerCase();
  let best = { category: 'other', priority: 'medium', slaHours: 72, score: 0 };

  for (const rule of CATEGORY_RULES) {
    const hits = rule.keywords.filter((k) => text.includes(k)).length;
    if (hits > best.score) {
      best = {
        category: rule.category,
        priority: rule.priority,
        slaHours: rule.sla,
        score: hits,
      };
    }
  }

  return {
    category: best.category,
    priority: best.priority,
    slaHours: best.slaHours,
    source: 'rules',
    confidence: best.score > 0 ? Math.min(0.5 + best.score * 0.15, 0.95) : 0.35,
  };
}

export async function findNearbyDuplicate(pool, { lat, lng, category }) {
  if (lat == null || lng == null) return null;

  // Haversine — works without PostGIS
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT id, public_id, title, status, upvote_count,
              (
                6371000 * acos(
                  LEAST(1.0, GREATEST(-1.0,
                    cos(radians($2)) * cos(radians(lat)) *
                    cos(radians(lng) - radians($1)) +
                    sin(radians($2)) * sin(radians(lat))
                  ))
                )
              ) AS meters
       FROM complaints
       WHERE category = $3
         AND status NOT IN ('resolved', 'rejected', 'duplicate')
         AND lat IS NOT NULL AND lng IS NOT NULL
     ) d
     WHERE meters <= $4
     ORDER BY meters ASC
     LIMIT 1`,
    [lng, lat, category, DUPLICATE_RADIUS_METERS]
  );

  return rows[0] || null;
}

/** Nearest-neighbor route order for officer visits (simple, not full TSP). */
export function optimizeRoute(points) {
  if (!points.length) return [];
  const remaining = [...points];
  const route = [remaining.shift()];

  while (remaining.length) {
    const last = route[route.length - 1];
    let bestIdx = 0;
    let bestDist = Infinity;
    remaining.forEach((p, i) => {
      const d = haversine(last.lat, last.lng, p.lat, p.lng);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    route.push(remaining.splice(bestIdx, 1)[0]);
  }
  return route;
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function badgeForScore(score, reportCount) {
  const badges = [];
  if (reportCount >= 1) badges.push('first_report');
  if (reportCount >= 5) badges.push('civic_champion');
  if (score >= 100) badges.push('verified_reporter');
  if (score >= 250) badges.push('ward_guardian');
  return badges;
}
