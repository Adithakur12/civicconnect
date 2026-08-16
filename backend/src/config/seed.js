import { initDb, pool } from './db.js';

const WARDS = [
  { name: 'Central Ward', code: 'W01' },
  { name: 'North Ward', code: 'W02' },
  { name: 'South Ward', code: 'W03' },
  { name: 'East Ward', code: 'W04' },
  { name: 'West Ward', code: 'W05' },
];

const DEPARTMENTS = [
  { name: 'Roads & Infrastructure', category: 'roads' },
  { name: 'Sanitation', category: 'garbage' },
  { name: 'Electrical', category: 'streetlight' },
  { name: 'Water Supply', category: 'water' },
  { name: 'Parks & Public Spaces', category: 'other' },
];

const CATEGORIES = ['roads', 'garbage', 'streetlight', 'water', 'other'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const STATUSES = ['submitted', 'acknowledged', 'in_progress', 'resolved'];

function rand(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function publicId() {
  return `CC-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

async function seed() {
  await initDb();
  await pool.query(
    'TRUNCATE complaint_upvotes, complaint_status_history, complaints, otps, offline_drafts, users, departments, wards RESTART IDENTITY CASCADE'
  );

  for (const w of WARDS) {
    await pool.query('INSERT INTO wards (name, code) VALUES ($1, $2)', [w.name, w.code]);
  }
  for (const d of DEPARTMENTS) {
    await pool.query('INSERT INTO departments (name, category) VALUES ($1, $2)', [d.name, d.category]);
  }

  const officer = await pool.query(
    `INSERT INTO users (phone, name, role, ward_id, department_id, civic_score, badges)
     VALUES ($1, $2, 'officer', 1, 1, 0, '{}') RETURNING id`,
    ['9999999999', 'Demo Officer']
  );

  const citizens = [];
  for (let i = 1; i <= 5; i++) {
    const res = await pool.query(
      `INSERT INTO users (phone, name, role, ward_id, civic_score, badges)
       VALUES ($1, $2, 'citizen', $3, $4, $5) RETURNING id`,
      [
        `900000000${i}`,
        `Citizen ${i}`,
        ((i - 1) % 5) + 1,
        40 + i * 15,
        i % 2 === 0 ? ['verified_reporter'] : ['first_report'],
      ]
    );
    citizens.push(res.rows[0].id);
  }

  const samples = [
    { title: 'Deep pothole near market', description: 'Large pothole causing traffic hazard near main market entrance', category: 'roads', lat: 28.6139, lng: 77.209 },
    { title: 'Garbage pile overflowing', description: 'Uncollected garbage pile smell for 3 days', category: 'garbage', lat: 28.62, lng: 77.21 },
    { title: 'Streetlight not working', description: 'Dark stretch of road, damaged streetlight pole', category: 'streetlight', lat: 28.61, lng: 77.22 },
    { title: 'Water leakage on road', description: 'Continuous water leak flooding sidewalk', category: 'water', lat: 28.615, lng: 77.205 },
    { title: 'Broken footpath tiles', description: 'Broken tiles dangerous for pedestrians', category: 'roads', lat: 28.618, lng: 77.215 },
  ];

  for (let i = 0; i < 18; i++) {
    const sample = samples[i % samples.length];
    const status = STATUSES[i % STATUSES.length];
    const priority = PRIORITIES[i % PRIORITIES.length];
    const citizenId = citizens[i % citizens.length];
    const wardId = (i % 5) + 1;
    const dept = await pool.query('SELECT id FROM departments WHERE category = $1 LIMIT 1', [sample.category]);
    const lat = sample.lat + (Math.random() - 0.5) * 0.02;
    const lng = sample.lng + (Math.random() - 0.5) * 0.02;
    const hours = priority === 'critical' ? 24 : priority === 'high' ? 48 : 72;
    const createdOffset = i * 8;

    const complaint = await pool.query(
      `INSERT INTO complaints (
         public_id, citizen_id, title, description, category, priority, status,
         ward_id, department_id, assigned_officer_id, lat, lng, address,
         photo_url, upvote_count, sla_hours, sla_deadline, resolved_at, created_at, updated_at
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,
         NOW() + ($17 || ' hours')::interval,
         CASE WHEN $7 = 'resolved' THEN NOW() - ($18 || ' hours')::interval ELSE NULL END,
         NOW() - ($18 || ' hours')::interval,
         NOW() - ($18 || ' hours')::interval
       ) RETURNING id`,
      [
        publicId(),
        citizenId,
        `${sample.title} #${i + 1}`,
        sample.description,
        sample.category,
        priority,
        status,
        wardId,
        dept.rows[0]?.id || 1,
        officer.rows[0].id,
        lat,
        lng,
        `Near ${WARDS[wardId - 1].name}`,
        null,
        Math.floor(Math.random() * 12),
        hours,
        String(hours),
        String(createdOffset),
      ]
    );

    await pool.query(
      `INSERT INTO complaint_status_history (complaint_id, status, note, changed_by)
       VALUES ($1, 'submitted', 'Complaint filed', $2)`,
      [complaint.rows[0].id, citizenId]
    );

    if (status !== 'submitted') {
      await pool.query(
        `INSERT INTO complaint_status_history (complaint_id, status, note, changed_by)
         VALUES ($1, $2, 'Status updated by officer', $3)`,
        [complaint.rows[0].id, status, officer.rows[0].id]
      );
    }
  }

  console.log('✅ Seed complete');
  console.log('   Officer phone: 9999999999 (OTP: use DEMO_OTP or console)');
  console.log('   Citizen phones: 9000000001 … 9000000005');
  await pool.end();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await pool.end();
  process.exit(1);
});
