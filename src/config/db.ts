import { MongoClient } from 'mongodb';
import config from './env.ts';

const client = new MongoClient(config.MONGODB_URI);

export const mongoClient = client;
export const db = client.db(config.DB_NAME);

export async function connectToMongoDB() {
  await client.connect();
  await db.command({ ping: 1 });
  console.log('You successfully connected to MongoDB!');
  return client;
}

// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}
