module.exports = {
  async up(db) {
    // Clean up old permission events; keep only recent website data
    const events = db.collection('permission_events');
    const websites = db.collection('websites');

    // Delete all permission events (optional: you can keep last N if you want)
    const eventsDeleted = await events.deleteMany({});
    console.log(`Deleted ${eventsDeleted.deletedCount} permission events`);

    // Keep only websites updated in the last 7 days
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const oldWebsites = await websites.deleteMany({
      lastAccess: { $lt: sevenDaysAgo }
    });
    console.log(`Deleted ${oldWebsites.deletedCount} old website entries (older than 7 days)`);

    // Optional: create an index for faster queries
    await websites.createIndex({ domain: 1 }, { unique: true });
    await websites.createIndex({ lastAccess: -1 });
    console.log('Created indexes on websites collection');
  },

  async down(db) {
    // No-op: we don't restore old events
  }
};
