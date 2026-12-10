import mongoose from 'mongoose';

// Mongoose keeps one shared connection that every model uses.
// Fail fast if the database can't be reached within 5 seconds at startup.
export async function connectDb(uri: string): Promise<mongoose.Connection> {
  // Defence against operator injection: a filter value like { $gt: '' } is matched
  // literally (wrapped in $eq) instead of being run as a query operator.
  mongoose.set('sanitizeFilter', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5_000 });
  return mongoose.connection;
}

export function isConnected(connection: mongoose.Connection): boolean {
  return connection.readyState === mongoose.ConnectionStates.connected;
}
