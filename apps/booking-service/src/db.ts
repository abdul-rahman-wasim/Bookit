import mongoose from 'mongoose';

// Fail fast if MongoDB is unreachable for 5 s at startup.
export async function connectDb(uri: string): Promise<mongoose.Connection> {
  // Operator injection guard: { $gt: '' } in a filter is matched literally.
  mongoose.set('sanitizeFilter', true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5_000 });
  return mongoose.connection;
}

export function isConnected(connection: mongoose.Connection): boolean {
  return connection.readyState === mongoose.ConnectionStates.connected;
}
