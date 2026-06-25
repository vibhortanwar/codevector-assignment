import express from 'express';
import { exec } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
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

router.post('/generate', async (req, res) => {
  const count = parseInt(req.body.count || req.query.count, 10);
  if (isNaN(count) || count <= 0) {
    return res.status(400).json({ error: 'Please provide a valid count greater than 0' });
  }

  // Cap the count to prevent system overload
  if (count > 500000) {
    return res.status(400).json({ error: 'Count cannot exceed 500,000' });
  }

  try {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const backendDir = path.resolve(__dirname, '..');

    console.log(`Executing: npx tsx script.ts ${count} in ${backendDir}`);
    exec(`npx tsx script.ts ${count}`, { cwd: backendDir }, (error, stdout, stderr) => {
      if (error) {
        console.error('Failed to run script.ts:', error);
        console.error('Stderr:', stderr);
        return res.status(500).json({
          error: 'Failed to run data generation script',
          details: stderr || error.message
        });
      }

      console.log('Script output:', stdout);
      res.json({
        success: true,
        message: `Successfully generated ${count} products`,
        count,
        output: stdout
      });
    });
  } catch (err) {
    console.error('Failed to execute generation process:', err);
    res.status(500).json({ error: 'Failed to trigger product generation process' });
  }
});

export default router;
