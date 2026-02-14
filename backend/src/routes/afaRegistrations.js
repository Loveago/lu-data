const express = require('express');

const { prisma } = require('../lib/prisma');
const { asyncHandler } = require('../utils/asyncHandler');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// User submits an AFA registration
router.post(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { fullName, dateOfBirth, ghanaCardNumber, phone } = req.body || {};

    if (!fullName || typeof fullName !== 'string' || !fullName.trim()) {
      return res.status(400).json({ error: 'Full name is required' });
    }
    if (!dateOfBirth || typeof dateOfBirth !== 'string' || !dateOfBirth.trim()) {
      return res.status(400).json({ error: 'Date of birth is required' });
    }
    if (!ghanaCardNumber || typeof ghanaCardNumber !== 'string' || !ghanaCardNumber.trim()) {
      return res.status(400).json({ error: 'Ghana card number is required' });
    }
    if (!phone || typeof phone !== 'string' || !phone.trim()) {
      return res.status(400).json({ error: 'Phone number is required' });
    }

    const created = await prisma.afaRegistration.create({
      data: {
        userId: req.user.sub,
        fullName: fullName.trim(),
        dateOfBirth: dateOfBirth.trim(),
        ghanaCardNumber: ghanaCardNumber.trim(),
        phone: phone.trim(),
      },
    });

    return res.status(201).json(created);
  })
);

// User views their own AFA registrations
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await prisma.afaRegistration.findMany({
      where: { userId: req.user.sub },
      orderBy: { createdAt: 'desc' },
    });

    return res.json({ items });
  })
);

// Admin: list all AFA registrations
router.get(
  '/',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const where = {
      ...(status && ['PENDING', 'PROCESSING', 'COMPLETED', 'REJECTED'].includes(status) ? { status } : {}),
      ...(q
        ? {
            OR: [
              { fullName: { contains: q, mode: 'insensitive' } },
              { ghanaCardNumber: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q, mode: 'insensitive' } },
              { user: { email: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const items = await prisma.afaRegistration.findMany({
      where,
      include: { user: { select: { id: true, email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    return res.json({ items });
  })
);

// Admin: update AFA registration status
router.patch(
  '/:id/status',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const { status, adminNote } = req.body || {};

    if (!status || !['PENDING', 'PROCESSING', 'COMPLETED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const updated = await prisma.afaRegistration.update({
      where: { id },
      data: {
        status,
        ...(typeof adminNote === 'string' ? { adminNote: adminNote.trim() } : {}),
      },
      include: { user: { select: { id: true, email: true, name: true } } },
    });

    return res.json(updated);
  })
);

module.exports = router;
