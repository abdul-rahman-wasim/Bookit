import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb } from '../../src/db';

// A throwaway MongoDB per test file, so tests run real queries and indexes
// without needing Docker or touching a developer's database.
export async function startTestDb() {
  const server = await MongoMemoryServer.create();
  const db = await connectDb(server.getUri());
  // Build indexes (e.g. unique email) before tests run, so they behave like production.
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
