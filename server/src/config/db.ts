import mongoose from 'mongoose';

export async function connectDB(uri?: string): Promise<typeof mongoose | null> {
  const mongoURI = uri || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/retail_pos';

  try {
    const conn = await mongoose.connect(mongoURI, { serverSelectionTimeoutMS: 2500 });
    console.log(`[MongoDB] Connected successfully to host: ${conn.connection.host}, database: ${conn.connection.name}`);
    return conn;
  } catch (error: any) {
    console.warn('[MongoDB] Local MongoDB service unavailable. API server operating in offline-first mode.');
    return null;
  }
}
