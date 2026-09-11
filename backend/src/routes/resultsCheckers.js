const express = require('express');

const { Prisma } = require('@prisma/client');
const { prisma } = require('../lib/prisma');
const { computePaystackGrossAmountPesewas } = require('../lib/paystackFees');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { asyncHandler } = require('../utils/asyncHandler');

const router = express.Router();

const RESULTS_CHECKER_PRICE_KEY = 'results_checker_price';
const DEFAULT_RESULTS_CHECKER_PRICE = '20';
const EXAM_TYPES = ['WAEC', 'BECE'];

function assertPaystackKey() {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) {
    const err = new Error('Paystack is not configured');
    err.statusCode = 500;
    throw err;
  }
  return key;
}

function toPesewas(decimal) {
  const n = Number(decimal);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100);
}

function pesewasToDecimal(pesewas) {
  const n = Number(pesewas);
  if (!Number.isFinite(n)) return new Prisma.Decimal('0');
  return new Prisma.Decimal((n / 100).toFixed(2));
}

function normalizeMsisdn(input) {
  const raw = String(input || '').trim().replace(/\s+/g, '');
  if (!raw) return '';
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('233') && digits.length === 12) return `0${digits.slice(3)}`;
  return digits;
}

function isValidGhanaMsisdn(phone) {
  return phone.startsWith('0') && phone.length === 10;
}

async function getResultsCheckerPrice() {
  const setting = await prisma.setting.findUnique({ where: { key: RESULTS_CHECKER_PRICE_KEY } });
  const raw = setting?.value != null ? String(setting.value) : DEFAULT_RESULTS_CHECKER_PRICE;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return DEFAULT_RESULTS_CHECKER_PRICE;
  return n.toFixed(2);
}

// Public: current price for the results checker
router.get(
  '/price',
  asyncHandler(async (req, res) => {
    const price = await getResultsCheckerPrice();
    return res.json({ price });
  })
);

// Authenticated: initialize a Paystack payment for a results checker purchase
router.post(
  '/initialize',
  requireAuth,
  asyncHandler(async (req, res) => {
    const userId = req.user.sub;
    const { examType, phone, callbackUrl, email } = req.body || {};

    const normalizedExamType = typeof examType === 'string' ? examType.trim().toUpperCase() : '';
    if (!EXAM_TYPES.includes(normalizedExamType)) {
      return res.status(400).json({ error: 'Invalid exam type. Choose WAEC or BECE.' });
    }

    const normalizedPhone = normalizeMsisdn(phone);
    if (!isValidGhanaMsisdn(normalizedPhone)) {
      return res.status(400).json({ error: 'Enter a valid Ghana phone number, e.g. 0551234567' });
    }

    if (!callbackUrl) {
      return res.status(400).json({ error: 'Missing callbackUrl' });
    }

    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const contactEmail = email || user.email;
    if (!contactEmail) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const price = await getResultsCheckerPrice();
    const netAmountPesewas = toPesewas(price);
    const { feePesewas, grossAmountPesewas } = computePaystackGrossAmountPesewas(netAmountPesewas);

    const secretKey = assertPaystackKey();

    const payload = {
      email: contactEmail,
      amount: grossAmountPesewas,
      callback_url: callbackUrl,
      metadata: {
        type: 'results_checker',
        userId,
        examType: normalizedExamType,
        phone: normalizedPhone,
        price,
        netAmountPesewas,
        grossAmountPesewas,
        feePesewas,
      },
    };

    const r = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await r.json();

    if (!r.ok || !data?.status) {
      return res.status(502).json({ error: data?.message || 'Failed to initialize payment' });
    }

    const reference = data?.data?.reference ? String(data.data.reference) : '';
    if (!reference) {
      return res.status(502).json({ error: 'Missing payment reference' });
    }

    return res.json({
      authorizationUrl: data.data.authorization_url,
      reference,
      examType: normalizedExamType,
      phone: normalizedPhone,
      price,
      fee: (feePesewas / 100).toFixed(2),
      total: (grossAmountPesewas / 100).toFixed(2),
    });
  })
);

// Public (reference-based): verify a results checker payment and record the purchase
router.post(
  '/complete-public',
  asyncHandler(async (req, res) => {
    const { reference } = req.body || {};
    if (!reference) {
      return res.status(400).json({ error: 'Missing reference' });
    }

    const secretKey = assertPaystackKey();
    const vr = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(String(reference))}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${secretKey}` },
    });

    const vdata = await vr.json();
    if (!vr.ok || !vdata?.status) {
      return res.status(502).json({ error: vdata?.message || 'Failed to verify payment' });
    }

    const status = vdata?.data?.status;
    const paidAmount = Number(vdata?.data?.amount);
    if (status !== 'success') {
      return res.status(400).json({ error: 'Payment not successful' });
    }

    const meta = vdata?.data?.metadata || {};
    if (meta.type && String(meta.type) !== 'results_checker') {
      return res.status(400).json({ error: 'Invalid payment metadata' });
    }

    const userId = meta.userId;
    const examType = typeof meta.examType === 'string' ? meta.examType.toUpperCase() : '';
    const phone = typeof meta.phone === 'string' ? meta.phone : '';
    if (!userId || !EXAM_TYPES.includes(examType) || !isValidGhanaMsisdn(phone)) {
      return res.status(400).json({ error: 'Invalid purchase metadata' });
    }

    const netAmountPesewas = meta.netAmountPesewas != null ? Number(meta.netAmountPesewas) : null;
    const { grossAmountPesewas } = computePaystackGrossAmountPesewas(
      netAmountPesewas != null ? netAmountPesewas : toPesewas(DEFAULT_RESULTS_CHECKER_PRICE)
    );

    if (paidAmount !== grossAmountPesewas) {
      return res.status(400).json({ error: 'Payment amount mismatch' });
    }

    const existing = await prisma.resultsCheckerPurchase.findUnique({
      where: { paymentReference: String(reference) },
      include: { user: { select: { id: true, email: true, name: true } } },
    });
    if (existing) {
      return res.json(existing);
    }

    const created = await prisma.resultsCheckerPurchase.create({
      data: {
        userId: String(userId),
        examType,
        phone,
        amount: pesewasToDecimal(netAmountPesewas != null ? netAmountPesewas : grossAmountPesewas),
        paymentProvider: 'paystack',
        paymentReference: String(reference),
      },
      include: { user: { select: { id: true, email: true, name: true } } },
    });

    return res.status(201).json(created);
  })
);

// Authenticated: user's own purchases
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    const items = await prisma.resultsCheckerPurchase.findMany({
      where: { userId: req.user.sub },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    return res.json({ items });
  })
);

// Admin: price setting
router.get(
  '/settings',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const price = await getResultsCheckerPrice();
    return res.json({ price });
  })
);

router.put(
  '/settings',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { price } = req.body || {};
    const raw = typeof price === 'string' ? price.trim() : typeof price === 'number' ? String(price) : '';
    if (!/^\d+(?:\.\d{1,2})?$/.test(raw) || Number(raw) <= 0) {
      return res.status(400).json({ error: 'Enter a valid price, e.g. 20 or 20.50' });
    }

    await prisma.setting.upsert({
      where: { key: RESULTS_CHECKER_PRICE_KEY },
      update: { value: Number(raw).toFixed(2) },
      create: { key: RESULTS_CHECKER_PRICE_KEY, value: Number(raw).toFixed(2) },
    });

    return res.json({ price: Number(raw).toFixed(2) });
  })
);

// Admin: list results checker purchases
router.get(
  '/admin',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const status = typeof req.query.status === 'string' ? req.query.status.trim().toUpperCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const where = {
      ...(status && ['PAID', 'DELIVERED'].includes(status) ? { status } : {}),
      ...(q
        ? {
            OR: [
              { phone: { contains: q, mode: 'insensitive' } },
              { examType: { contains: q, mode: 'insensitive' } },
              { paymentReference: { contains: q, mode: 'insensitive' } },
              { user: { email: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const items = await prisma.resultsCheckerPurchase.findMany({
      where,
      include: { user: { select: { id: true, email: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });

    return res.json({ items });
  })
);

// Admin: update purchase status
router.patch(
  '/admin/:id/status',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = req.params.id;
    const { status } = req.body || {};
    if (!status || !['PAID', 'DELIVERED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const updated = await prisma.resultsCheckerPurchase.update({
      where: { id },
      data: { status },
      include: { user: { select: { id: true, email: true, name: true } } },
    });

    return res.json(updated);
  })
);

module.exports = router;

