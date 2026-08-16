import { pool } from './db.js';

/**
 * Hourly SLA sweep: escalate overdue open complaints to high priority.
 * Preserves existing lifecycle — only bumps priority + flags breach.
 */
export function startSlaCron(io) {
  const run = async () => {
    try {
      const { rows } = await pool.query(
        `UPDATE complaints
         SET priority = CASE
               WHEN priority IN ('low', 'medium') THEN 'high'
               ELSE priority
             END,
             sla_breached = TRUE,
             updated_at = NOW()
         WHERE sla_deadline IS NOT NULL
           AND sla_deadline < NOW()
           AND status NOT IN ('resolved', 'rejected', 'duplicate')
           AND sla_breached = FALSE
         RETURNING id, public_id, priority, status`
      );

      if (rows.length && io) {
        io.emit('sla:breached', { count: rows.length, complaints: rows });
        rows.forEach((c) => io.emit('complaint:updated', c));
      }

      if (rows.length) {
        console.log(`⏱️  SLA escalated ${rows.length} complaint(s)`);
      }
    } catch (err) {
      console.error('SLA cron error:', err.message);
    }
  };

  run();
  return setInterval(run, 60 * 60 * 1000);
}
