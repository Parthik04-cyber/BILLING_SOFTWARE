const { MongoClient } = require('mongodb');

const MONGO_URI =
  process.env.MONGO_URI ||
  process.env.MONGODB_URI ||
  process.env.MONGODB_URL ||
  'mongodb://127.0.0.1:27017/billing_app';

let client;
let db;

const connectMongo = async () => {
  if (db) return db;

  if (!client) {
    client = new MongoClient(MONGO_URI);
  }

  if (!client.topology || client.topology.isDestroyed()) {
    await client.connect();
  }

  db = client.db();
  return db;
};

const getDb = () => {
  if (!db) {
    throw new Error('MongoDB not initialized. Call connectMongo() first.');
  }
  return db;
};

module.exports = {
  connectMongo,
  getDb,
};

