import { Router } from 'express';
import { DEPARTMENT_CONTACTS } from '../data/departmentContacts.js';

const router = Router();

router.get('/contacts', (_req, res) => {
  res.json({
    count: DEPARTMENT_CONTACTS.length,
    contacts: DEPARTMENT_CONTACTS,
    note: 'Public helplines aggregated from Google / official portals. Numbers may vary by city — always verify on the official site.',
  });
});

router.get('/contacts/:id', (req, res) => {
  const item = DEPARTMENT_CONTACTS.find((c) => c.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Not found' });
  res.json({ contact: item });
});

export default router;
