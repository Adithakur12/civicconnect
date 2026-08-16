import jwt from 'jsonwebtoken';
import { pool } from '../config/db.js';

function signToken(user) {
  return jwt.sign(
    { id: user.id, phone: user.phone, role: user.role, name: user.name },
    process.env.JWT_SECRET || 'dev-secret',
    { expiresIn: '7d' }
  );
}

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function requestOtp(req, res) {
  try {
    const phone = String(req.body.phone || '').replace(/\D/g, '');
    if (phone.length < 10) {
      return res.status(400).json({ error: 'Valid 10-digit phone required' });
    }

    const code = process.env.DEMO_OTP || generateOtp();
    const expires = new Date(Date.now() + 10 * 60 * 1000);

    await pool.query('DELETE FROM otps WHERE phone = $1', [phone]);
    await pool.query('INSERT INTO otps (phone, code, expires_at) VALUES ($1, $2, $3)', [
      phone,
      code,
      expires,
    ]);

    // Free-tier: no SMS provider required — log OTP for demo/hackathon
    console.log(`📱 OTP for ${phone}: ${code}`);

    res.json({
      ok: true,
      message: 'OTP sent',
      // Helpful for local demo only
      demoHint: process.env.NODE_ENV === 'production' ? undefined : 'Check server console for OTP',
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to send OTP' });
  }
}

export async function verifyOtp(req, res) {
  try {
    const phone = String(req.body.phone || '').replace(/\D/g, '');
    const code = String(req.body.code || '').trim();
    const name = req.body.name?.trim();
    const roleHint = req.body.role === 'officer' ? 'officer' : 'citizen';

    if (!phone || !code) return res.status(400).json({ error: 'Phone and OTP required' });

    const demoOk = process.env.DEMO_OTP && code === process.env.DEMO_OTP;
    if (!demoOk) {
      const { rows } = await pool.query(
        `SELECT * FROM otps WHERE phone = $1 AND code = $2 AND expires_at > NOW()
         ORDER BY created_at DESC LIMIT 1`,
        [phone, code]
      );
      if (!rows.length) return res.status(401).json({ error: 'Invalid or expired OTP' });
    }

    await pool.query('DELETE FROM otps WHERE phone = $1', [phone]);

    let userRes = await pool.query('SELECT * FROM users WHERE phone = $1', [phone]);
    if (!userRes.rows.length) {
      userRes = await pool.query(
        `INSERT INTO users (phone, name, role) VALUES ($1, $2, $3) RETURNING *`,
        [phone, name || `User ${phone.slice(-4)}`, roleHint]
      );
    } else if (name && !userRes.rows[0].name) {
      userRes = await pool.query(
        `UPDATE users SET name = $1 WHERE id = $2 RETURNING *`,
        [name, userRes.rows[0].id]
      );
    }

    const user = userRes.rows[0];
    const token = signToken(user);

    res.json({
      token,
      user: {
        id: user.id,
        phone: user.phone,
        name: user.name,
        role: user.role,
        civic_score: user.civic_score,
        badges: user.badges,
        ward_id: user.ward_id,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'OTP verification failed' });
  }
}

export async function me(req, res) {
  try {
    const { rows } = await pool.query(
      `SELECT id, phone, name, role, civic_score, badges, ward_id, department_id
       FROM users WHERE id = $1`,
      [req.user.id]
    );
    if (!rows.length) return res.status(404).json({ error: 'User not found' });
    res.json({ user: rows[0] });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load profile' });
  }
}
