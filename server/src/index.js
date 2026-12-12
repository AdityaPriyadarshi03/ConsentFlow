const express = require('express');
const cors = require('cors');
const { MongoClient, ObjectId } = require('mongodb');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017';
const DB_NAME = process.env.MONGODB_DB || 'consentflow';
const PORT = process.env.PORT ? Number(process.env.PORT) : 5050;

async function main() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  const client = new MongoClient(MONGODB_URI);
  await client.connect();
  const db = client.db(DB_NAME);

  const events = db.collection('permission_events');
  const websites = db.collection('websites');

  app.get('/health', async (req, res) => {
    try {
      await db.command({ ping: 1 });
      res.json({ ok: true, db: DB_NAME });
    } catch (e) {
      res.status(500).json({ ok: false, error: String(e && e.message ? e.message : e) });
    }
  });

  app.post('/api/events', async (req, res) => {
    const { domain, url, permissionType, action, timestamp, details, tabId } = req.body || {};
    if (!domain || !permissionType || !action) {
      res.status(400).json({ ok: false, error: 'domain, permissionType, action are required' });
      return;
    }

    const doc = {
      domain,
      url: url || null,
      permissionType,
      action,
      timestamp: timestamp ? new Date(timestamp) : new Date(),
      details: details || null,
      tabId: typeof tabId === 'number' ? tabId : null
    };

    const result = await events.insertOne(doc);
    res.json({ ok: true, id: result.insertedId.toString() });
  });

  app.get('/api/events', async (req, res) => {
    const { domain, permissionType, action, limit, skip } = req.query;

    const query = {};
    if (domain) query.domain = String(domain);
    if (permissionType) query.permissionType = String(permissionType);
    if (action) query.action = String(action);

    const lim = Math.min(Number(limit || 100), 1000);
    const sk = Math.max(Number(skip || 0), 0);

    const items = await events
      .find(query)
      .sort({ timestamp: -1 })
      .skip(sk)
      .limit(lim)
      .toArray();

    res.json({ ok: true, items });
  });

  app.delete('/api/events', async (req, res) => {
    const result = await events.deleteMany({});
    res.json({ ok: true, deleted: result.deletedCount });
  });

  app.delete('/api/events/:id', async (req, res) => {
    const { id } = req.params;
    const result = await events.deleteOne({ _id: new ObjectId(id) });
    res.json({ ok: true, deleted: result.deletedCount });
  });

  app.post('/api/websites/upsert', async (req, res) => {
    const { domain, url, trustLevel, favicon } = req.body || {};
    if (!domain) {
      res.status(400).json({ ok: false, error: 'domain is required' });
      return;
    }

    const now = new Date();

    const update = {
      $set: {
        domain,
        url: url || null,
        trustLevel: trustLevel || 'neutral',
        favicon: favicon || null,
        lastAccess: now
      },
      $setOnInsert: {
        firstAccess: now
      },
      $inc: {
        accessCount: 1
      }
    };

    const result = await websites.updateOne({ domain }, update, { upsert: true });
    res.json({ ok: true, website: result.upsertedId ? { _id: result.upsertedId, ...update.$set } : await websites.findOne({ domain }) });
  });

  app.post('/api/websites/bulk', async (req, res) => {
    const { websites: websiteList } = req.body || {};
    if (!Array.isArray(websiteList)) {
      res.status(400).json({ ok: false, error: 'websites array is required' });
      return;
    }

    const now = new Date();
    for (const site of websiteList) {
      const update = {
        $set: {
          domain: site.domain,
          url: site.url || null,
          favicon: site.favicon || null,
          permissions: site.permissions || [],
          totalDuration: site.totalDuration || 0,
          lastAccess: site.lastAccess ? new Date(site.lastAccess) : now,
          trustLevel: site.trustLevel || 'neutral'
        },
        $setOnInsert: {
          firstAccess: site.firstAccess ? new Date(site.firstAccess) : now,
          accessCount: site.accessCount || 0
        }
      };
      await websites.updateOne(
        { domain: site.domain },
        update,
        { upsert: true }
      );
    }

    res.json({ ok: true, upsertedCount: websiteList.length });
  });

  app.get('/api/websites', async (req, res) => {
    const { limit, skip } = req.query;
    const lim = Math.min(Number(limit || 100), 1000);
    const sk = Math.max(Number(skip || 0), 0);

    const items = await websites
      .find({})
      .sort({ lastAccess: -1 })
      .skip(sk)
      .limit(lim)
      .toArray();

    res.json({ ok: true, items });
  });

  app.delete('/api/websites/:domain', async (req, res) => {
    const { domain } = req.params;
    const result = await websites.deleteOne({ domain });
    res.json({ ok: true, deleted: result.deletedCount });
  });

  // DELETE /api/websites - Clear all website data
  app.delete('/api/websites', async (req, res) => {
    try {
      await websites.deleteMany({});
      await events.deleteMany({});
      res.json({ ok: true, message: 'All website data cleared' });
    } catch (error) {
      console.error('Error clearing website data:', error);
      res.status(500).json({ ok: false, error: error.message });
    }
  });

  const server = app.listen(PORT, () => {
    console.log(`ConsentFlow server running on http://localhost:${PORT} (db: ${DB_NAME})`);
  });

  const shutdown = async () => {
    server.close(() => {
      // noop
    });
    await client.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
