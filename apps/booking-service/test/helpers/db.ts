import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb } from '../../src/db';

// Throwaway MongoDB per test file: real queries and indexes, no Docker.
export async function startTestDb() {
  const server = await MongoMemoryServer.create();
  const db = await connectDb(server.getUri());
  // Build indexes (e.g. unique email) before tests run.
  await db.syncIndexes();

  return {
    db,
    async clear() {
      await Promise.all(Object.values(db.collections).map((c) => c.deleteMany({})));
    },
    async stop() {
      await db.close();
      await server.stop();
    },
  };
}
