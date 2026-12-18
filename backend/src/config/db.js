const mongoose = require('mongoose')
// Cached connection so serverless invocations (Vercel) reuse it.
let cached = global._veripayMongo || (global._veripayMongo = { conn: null, p: null })
module.exports = async function connect() {
  if (cached.conn) return cached.conn
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set')
  cached.p = cached.p || mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 8000 })
  cached.conn = await cached.p
  return cached.conn
}
