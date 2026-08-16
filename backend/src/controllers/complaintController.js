import { pool } from '../config/db.js';
import {
  categorizeComplaint,
  findNearbyDuplicate,
  optimizeRoute,
  badgeForScore,
} from './triageService.js';

function mapComplaint(row) {
  if (!row) return null;
  return {
    ...row,
    lat: row.lat != null ? Number(row.lat) : null,
    lng: row.lng != null ? Number(row.lng) : null,
  };
}

const SELECT_COMPLAINT = `
  SELECT c.*,
         c.lat,
         c.lng,
         w.name AS ward_name,
         d.name AS department_name,
         u.name AS citizen_name,
         o.name AS officer_name
  FROM complaints c
  LEFT JOIN wards w ON w.id = c.ward_id
  LEFT JOIN departments d ON d.id = c.department_id
  LEFT JOIN users u ON u.id = c.citizen_id
  LEFT JOIN users o ON o.id = c.assigned_officer_id
`;

async function awardCivicScore(userId, delta) {
  const { rows } = await pool.query(
    `UPDATE users SET civic_score = civic_score + $1 WHERE id = $2 RETURNING civic_score`,
    [delta, userId]
  );
  const score = rows[0]?.civic_score || 0;
  const countRes = await pool.query(
    `SELECT COUNT(*)::int AS n FROM complaints WHERE citizen_id = $1 AND status != 'duplicate'`,
    [userId]
  );
  const badges = badgeForScore(score, countRes.rows[0].n);
  await pool.query(`UPDATE users SET badges = $1 WHERE id = $2`, [badges, userId]);
  return { score, badges };
}

export async function createComplaint(req, res) {
  try {
    const {
      title,
      description,
      lat,
      lng,
      address,
      photo_url,
      category: requestedCategory,
      ai_category,
      ai_confidence,
      ai_source,
      force_create,
      ward_id,
    } = req.body;

    if (!title?.trim() || !description?.trim()) {
      return res.status(400).json({ error: 'Title and description required' });
    }

    let triage = categorizeComplaint({
      title,
      description,
      aiCategory: ai_category,
      aiConfidence: ai_confidence != null ? Number(ai_confidence) : undefined,
    });

    // Citizen override always wins when they pick a category explicitly
    if (requestedCategory) {
      const slaMap = { roads: 48, garbage: 24, streetlight: 48, water: 24, other: 72 };
      const priMap = { roads: 'high', garbage: 'high', streetlight: 'medium', water: 'critical', other: 'medium' };
      triage = {
        ...triage,
        category: requestedCategory,
        priority: priMap[requestedCategory] || triage.priority,
        slaHours: slaMap[requestedCategory] || triage.slaHours,
        source: ai_source || triage.source || 'user',
      };
    }

    const duplicate = await findNearbyDuplicate(pool, {
      lat: lat != null ? Number(lat) : null,
      lng: lng != null ? Number(lng) : null,
      category: triage.category,
    });

    if (duplicate && !force_create) {
      return res.status(409).json({
        error: 'Similar complaint nearby',
        duplicate: mapComplaint(duplicate),
        suggestion: 'upvote',
        triage,
      });
    }

    const dept = await pool.query(
      `SELECT id FROM departments WHERE category = $1 LIMIT 1`,
      [triage.category]
    );

    const publicId = `CC-${Date.now().toString(36).toUpperCase()}-${Math.random()
      .toString(36)
      .slice(2, 6)
      .toUpperCase()}`;

    const { rows } = await pool.query(
      `INSERT INTO complaints (
         public_id, citizen_id, title, description, category, priority, status,
         ward_id, department_id, lat, lng, address, photo_url,
         ai_confidence, ai_source, sla_hours, sla_deadline
       ) VALUES (
         $1,$2,$3,$4,$5,$6,'submitted',$7,$8,$9,$10,$11,$12,$13,$14,$15,
         NOW() + ($15 || ' hours')::interval
       ) RETURNING id`,
      [
        publicId,
        req.user.id,
        title.trim(),
        description.trim(),
        triage.category,
        triage.priority,
        ward_id || null,
        dept.rows[0]?.id || null,
        lat != null ? Number(lat) : null,
        lng != null ? Number(lng) : null,
        address || null,
        photo_url || null,
        triage.confidence,
        ai_source || triage.source,
        triage.slaHours,
      ]
    );

    await pool.query(
      `INSERT INTO complaint_status_history (complaint_id, status, note, changed_by)
       VALUES ($1, 'submitted', 'Complaint filed', $2)`,
      [rows[0].id, req.user.id]
    );

    const gamification = await awardCivicScore(req.user.id, 10);

    const full = await pool.query(`${SELECT_COMPLAINT} WHERE c.id = $1`, [rows[0].id]);
    const complaint = mapComplaint(full.rows[0]);

    const io = req.app.get('io');
    if (io) {
      io.emit('complaint:created', complaint);
      io.to('officers').emit('complaint:new', complaint);
    }

    res.status(201).json({ complaint, triage, gamification });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create complaint' });
  }
}

export async function listComplaints(req, res) {
  try {
    const { status, priority, ward_id, mine, active } = req.query;
    const clauses = [];
    const params = [];

    const forceMine = mine === 'true' || req.user.role === 'citizen';
    if (forceMine) {
      params.push(req.user.id);
      clauses.push(`c.citizen_id = $${params.length}`);
    }
    if (status) {
      params.push(status);
      clauses.push(`c.status = $${params.length}`);
    }
    if (priority) {
      params.push(priority);
      clauses.push(`c.priority = $${params.length}`);
    }
    if (ward_id) {
      params.push(Number(ward_id));
      clauses.push(`c.ward_id = $${params.length}`);
    }
    if (active === 'true') {
      clauses.push(`c.status NOT IN ('resolved','rejected','duplicate')`);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const { rows } = await pool.query(
      `${SELECT_COMPLAINT} ${where} ORDER BY c.created_at DESC LIMIT 200`,
      params
    );
    res.json({ complaints: rows.map(mapComplaint) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to list complaints' });
  }
}

export async function getComplaint(req, res) {
  try {
    const { rows } = await pool.query(`${SELECT_COMPLAINT} WHERE c.id = $1`, [req.params.id]);
    if (!rows.length) return res.status(404).json({ error: 'Not found' });

    const history = await pool.query(
      `SELECT h.*, u.name AS changed_by_name
       FROM complaint_status_history h
       LEFT JOIN users u ON u.id = h.changed_by
       WHERE complaint_id = $1 ORDER BY created_at ASC`,
      [req.params.id]
    );

    res.json({ complaint: mapComplaint(rows[0]), history: history.rows });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load complaint' });
  }
}

export async function updateComplaintStatus(req, res) {
  try {
    const { status, note, after_photo_url } = req.body;
    const allowed = ['acknowledged', 'in_progress', 'resolved', 'rejected'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const updates = ['status = $1', 'updated_at = NOW()'];
    const params = [status];

    if (status === 'resolved') {
      updates.push('resolved_at = NOW()');
    }
    if (after_photo_url) {
      params.push(after_photo_url);
      updates.push(`after_photo_url = $${params.length}`);
    }
    params.push(req.user.id);
    updates.push(`assigned_officer_id = $${params.length}`);
    params.push(req.params.id);

    const { rows } = await pool.query(
      `UPDATE complaints SET ${updates.join(', ')} WHERE id = $${params.length} RETURNING id, citizen_id`,
      params
    );
    if (!rows.length) return res.status(404).json({ error: 'Not found' });

    await pool.query(
      `INSERT INTO complaint_status_history (complaint_id, status, note, changed_by)
       VALUES ($1, $2, $3, $4)`,
      [req.params.id, status, note || null, req.user.id]
    );

    if (status === 'resolved') {
      await awardCivicScore(rows[0].citizen_id, 25);
    }

    const full = await pool.query(`${SELECT_COMPLAINT} WHERE c.id = $1`, [req.params.id]);
    const complaint = mapComplaint(full.rows[0]);

    const io = req.app.get('io');
    if (io) {
      io.emit('complaint:updated', complaint);
      io.to(`user:${rows[0].citizen_id}`).emit('complaint:status', {
        complaint,
        message: `Your complaint ${complaint.public_id} is now ${status}`,
      });
    }

    res.json({ complaint });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update status' });
  }
}

export async function submitFeedback(req, res) {
  try {
    const rating = Number(req.body.rating);
    if (!rating || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating 1-5 required' });
    }
    const { rows } = await pool.query(
      `UPDATE complaints SET citizen_feedback = $1, updated_at = NOW()
       WHERE id = $2 AND citizen_id = $3 RETURNING id`,
      [rating, req.params.id, req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'Not found' });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit feedback' });
  }
}

export async function upvoteComplaint(req, res) {
  try {
    const complaintId = Number(req.params.id);

    const existing = await pool.query(
      `SELECT 1 FROM complaint_upvotes WHERE complaint_id = $1 AND user_id = $2`,
      [complaintId, req.user.id]
    );
    if (existing.rows.length) {
      return res.status(400).json({ error: 'Already upvoted' });
    }

    await pool.query(
      `INSERT INTO complaint_upvotes (complaint_id, user_id) VALUES ($1, $2)`,
      [complaintId, req.user.id]
    );

    const { rows } = await pool.query(
      `UPDATE complaints
       SET upvote_count = upvote_count + 1,
           priority = CASE
             WHEN upvote_count + 1 >= 10 THEN 'critical'
             WHEN upvote_count + 1 >= 5 AND priority IN ('low','medium') THEN 'high'
             ELSE priority
           END,
           updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [complaintId]
    );

    if (!rows.length) return res.status(404).json({ error: 'Not found' });

    await awardCivicScore(req.user.id, 2);

    const full = await pool.query(`${SELECT_COMPLAINT} WHERE c.id = $1`, [complaintId]);
    const complaint = mapComplaint(full.rows[0]);
    const io = req.app.get('io');
    if (io) io.emit('complaint:updated', complaint);

    res.json({ complaint });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to upvote' });
  }
}

export async function mapComplaints(req, res) {
  try {
    const { rows } = await pool.query(
      `${SELECT_COMPLAINT}
       WHERE c.lat IS NOT NULL AND c.lng IS NOT NULL
         AND c.status NOT IN ('rejected','duplicate')
       ORDER BY c.created_at DESC
       LIMIT 500`
    );
    res.json({ complaints: rows.map(mapComplaint) });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load map data' });
  }
}

export async function officerRoute(req, res) {
  try {
    const { rows } = await pool.query(
      `${SELECT_COMPLAINT}
       WHERE c.status IN ('submitted','acknowledged','in_progress')
         AND c.lat IS NOT NULL AND c.lng IS NOT NULL
         AND (c.assigned_officer_id = $1 OR c.assigned_officer_id IS NULL)
       ORDER BY
         CASE c.priority
           WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4
         END,
         c.created_at ASC
       LIMIT 50`,
      [req.user.id]
    );

    const points = rows
      .map(mapComplaint)
      .filter((c) => c.lat != null && c.lng != null)
      .map((c) => ({
        id: c.id,
        public_id: c.public_id,
        title: c.title,
        priority: c.priority,
        lat: c.lat,
        lng: c.lng,
        address: c.address,
      }));

    // Start from officer GPS if provided
    const startLat = req.query.lat != null ? Number(req.query.lat) : null;
    const startLng = req.query.lng != null ? Number(req.query.lng) : null;

    let ordered = points;
    if (startLat != null && startLng != null && points.length) {
      const withStart = [{ id: 'start', lat: startLat, lng: startLng }, ...points];
      const optimized = optimizeRoute(withStart);
      ordered = optimized.filter((p) => p.id !== 'start');
    } else {
      ordered = optimizeRoute(points);
    }

    res.json({ route: ordered, count: ordered.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to build route' });
  }
}

export async function liveStats(req, res) {
  try {
    const [active, resolvedWeek, total, avgHours] = await Promise.all([
      pool.query(`SELECT COUNT(*)::int AS n FROM complaints WHERE status NOT IN ('resolved','rejected','duplicate')`),
      pool.query(
        `SELECT COUNT(*)::int AS n FROM complaints
         WHERE status = 'resolved' AND resolved_at >= NOW() - INTERVAL '7 days'`
      ),
      pool.query(`SELECT COUNT(*)::int AS n FROM complaints`),
      pool.query(
        `SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))/3600),0) AS hours
         FROM complaints WHERE resolved_at IS NOT NULL`
      ),
    ]);

    res.json({
      active: active.rows[0].n,
      resolvedThisWeek: resolvedWeek.rows[0].n,
      total: total.rows[0].n,
      avgResolutionHours: Math.round(Number(avgHours.rows[0].hours) * 10) / 10,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load stats' });
  }
}

export async function transparency(req, res) {
  try {
    const [byStatus, byCategory, byWard, leaderboard, avg] = await Promise.all([
      pool.query(
        `SELECT status, COUNT(*)::int AS count FROM complaints GROUP BY status ORDER BY count DESC`
      ),
      pool.query(
        `SELECT category, COUNT(*)::int AS count FROM complaints GROUP BY category ORDER BY count DESC`
      ),
      pool.query(
        `SELECT w.name AS ward, COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE c.status = 'resolved')::int AS resolved,
                COALESCE(AVG(EXTRACT(EPOCH FROM (c.resolved_at - c.created_at))/3600)
                  FILTER (WHERE c.resolved_at IS NOT NULL), 0) AS avg_hours
         FROM wards w
         LEFT JOIN complaints c ON c.ward_id = w.id
         GROUP BY w.id, w.name
         ORDER BY total DESC`
      ),
      pool.query(
        `SELECT name, civic_score, badges, ward_id
         FROM users
         WHERE role = 'citizen'
         ORDER BY civic_score DESC
         LIMIT 10`
      ),
      pool.query(
        `SELECT COALESCE(AVG(EXTRACT(EPOCH FROM (resolved_at - created_at))/3600),0) AS hours
         FROM complaints WHERE resolved_at IS NOT NULL`
      ),
    ]);

    res.json({
      byStatus: byStatus.rows,
      byCategory: byCategory.rows,
      byWard: byWard.rows.map((r) => ({
        ...r,
        avg_hours: Math.round(Number(r.avg_hours) * 10) / 10,
      })),
      leaderboard: leaderboard.rows.map((u) => ({
        name: u.name ? `${u.name.split(' ')[0]} •••` : 'Citizen',
        civic_score: u.civic_score,
        badges: u.badges,
        ward_id: u.ward_id,
      })),
      avgResolutionHours: Math.round(Number(avg.rows[0].hours) * 10) / 10,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load transparency data' });
  }
}

export async function leaderboard(req, res) {
  try {
    const { rows } = await pool.query(
      `SELECT u.name, u.civic_score, u.badges, w.name AS ward_name,
              COUNT(c.id)::int AS reports
       FROM users u
       LEFT JOIN wards w ON w.id = u.ward_id
       LEFT JOIN complaints c ON c.citizen_id = u.id AND c.status != 'duplicate'
       WHERE u.role = 'citizen'
       GROUP BY u.id, w.name
       ORDER BY u.civic_score DESC
       LIMIT 20`
    );
    res.json({
      leaders: rows.map((r) => ({
        name: r.name ? `${r.name.split(' ')[0]}` : 'Citizen',
        civic_score: r.civic_score,
        badges: r.badges,
        ward_name: r.ward_name,
        reports: r.reports,
      })),
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load leaderboard' });
  }
}
