import mongoose from 'mongoose';

export async function connectDatabase(uri) {
  // Fail after 5s instead of the default 30s when MongoDB is not running.
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
