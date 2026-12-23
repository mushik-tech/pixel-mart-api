import { MongoClient, type Db } from 'mongodb';

const SERVER_SELECTION_TIMEOUT_MS = 5_000;

let mongoClient: MongoClient | undefined;
let database: Db | undefined;

/**
 * Connects to MongoDB using the native driver and verifies the connection with
 * a ping. The database name is taken from the connection string path.
 */
export async function connectDatabase(uri: string): Promise<Db> {
  if (mongoClient && database) {
    return database;
  }

  const client = new MongoClient(uri, {
    appName: 'pixelmart-server',
    serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
  });

  try {
    await client.connect();
    const db = client.db();
    await db.command({ ping: 1 });

    mongoClient = client;
    database = db;
    return db;
  } catch (error) {
    await client.close().catch(() => undefined);
    throw error;
  }
}

/**
 * Returns the active database handle for feature modules.
 * Throws when called before a successful connection.
 */
export function getDatabase(): Db {
  if (!database) {
    throw new Error('MongoDB is not connected. Call connectDatabase() before accessing the database.');
  }

  return database;
}

/**
 * Closes the active MongoDB client. Safe to call when no connection exists.
 */
export async function disconnectDatabase(): Promise<void> {
  const client = mongoClient;
  mongoClient = undefined;
  database = undefined;

  if (client) {
    await client.close();
  }
}
