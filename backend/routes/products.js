import express from 'express';
import prisma from '../lib/prisma.js';

const router = express.Router();

const LIMIT = 50;

function encodeCursor(item) {
  return Buffer.from(
    JSON.stringify({ c: item.createdAt, i: item.id.toString() })
  ).toString('base64');
}

function decodeCursor(raw) {
  if (!raw) return null;
  try {
    const { c, i } = JSON.parse(Buffer.from(raw, 'base64').toString('utf8'));
    if (!c || i == null) return null;
    return { createdAt: new Date(c), id: BigInt(i) };
  } catch {
    return null;
  }
}

router.get('/products', async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || LIMIT);
  const category = req.query.category || undefined;
  const cursor = decodeCursor(req.query.cursor);

  const where = {
    ...(category ? { category } : {}),
    ...(cursor
      ? {
        OR: [
          { createdAt: { lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, id: { lt: cursor.id } },
        ],
      }
      : {}),
  };

  try {
    const rows = await prisma.product.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });

    const hasMore = rows.length > limit;
    const items = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? encodeCursor(items[items.length - 1]) : null;

    const serializedItems = items.map((item) => ({
      ...item,
      id: item.id.toString(),
    }));

    res.json({ items: serializedItems, nextCursor, hasMore });
  } catch (err) {
    console.error('GET /products failed:', err);
    res.status(500).json({ error: 'Failed to load products' });
  }
});

router.get('/categories', async (req, res) => {
  try {
    const rows = await prisma.product.findMany({
      distinct: ['category'],
      select: { category: true },
      orderBy: { category: 'asc' },
    });
    res.json(rows.map((r) => r.category));
  } catch (err) {
    console.error('GET /categories failed:', err);
    res.status(500).json({ error: 'Failed to load categories' });
  }
});

export default router;
