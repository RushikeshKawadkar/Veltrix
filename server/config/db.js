import mongoose from 'mongoose';
import { env } from './env.js';

let dbConnected = false;
let dbStatusReason = 'MONGODB_URI not configured; using client local browser storage fallback.';

export async function connectDatabase() {
  if (!env.mongoUri) {
    dbConnected = false;
    dbStatusReason = 'MONGODB_URI not configured; using client local browser storage fallback.';
    return false;
  }

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    dbConnected = true;
    dbStatusReason = 'Connected to MongoDB.';
    console.log('[DB] Connected to MongoDB.');
    return true;
  } catch (err) {
    dbConnected = false;
    dbStatusReason = `MongoDB unavailable (${err.message}); using client local browser storage fallback.`;
    console.warn(`[DB] ${dbStatusReason}`);
    return false;
  }
}

export function isDbConnected() {
  return dbConnected && mongoose.connection.readyState === 1;
}

export function getPersistenceStatus() {
  return {
    mode: isDbConnected() ? 'mongodb' : 'local',
    dbConnected: isDbConnected(),
    label: isDbConnected() ? 'MongoDB Database' : 'Local Browser Storage (Fallback)',
    reason: dbStatusReason,
  };
}
