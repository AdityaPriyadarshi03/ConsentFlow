module.exports = {
  async up(db) {
    await db.createCollection('permission_events').catch(() => {});
    await db.createCollection('websites').catch(() => {});

    await db.collection('permission_events').createIndex({ domain: 1, timestamp: -1 });
    await db.collection('permission_events').createIndex({ permissionType: 1, timestamp: -1 });
    await db.collection('permission_events').createIndex({ action: 1, timestamp: -1 });

    await db.collection('websites').createIndex({ domain: 1 }, { unique: true });
    await db.collection('websites').createIndex({ lastAccess: -1 });
  },

  async down(db) {
    try { await db.collection('permission_events').dropIndexes(); } catch (e) {}
    try { await db.collection('websites').dropIndexes(); } catch (e) {}
  }
};
