const config = {
  mongodb: {
    url: process.env.MONGODB_URI || 'mongodb://localhost:27017',
    databaseName: process.env.MONGODB_DB || 'consentflow',
    options: {}
  },
  migrationsDir: 'migrations',
  changelogCollectionName: 'changelog'
};

module.exports = config;
