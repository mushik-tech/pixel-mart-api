import { MongoClient } from 'mongodb';
import config from './env.ts';

const client = new MongoClient(config.MONGODB_URI);

export async function connectToMongoDB() {
  try {
    await client.connect();
    console.log("You successfully connected to MongoDB!");
    return client;
  } catch (err) {
    console.dir(err);
  }
}

export const db = client.db()

// Call this only when your application terminates
export async function disconnectFromMongoDB() {
  await client.close();
}