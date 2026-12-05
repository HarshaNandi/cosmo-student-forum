import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import { connect, User } from './models.js'
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD
if (!email || !password || password.length < 12 || Buffer.byteLength(password) > 72) throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of 12 or more characters (maximum 72 bytes).')
await connect()
try {
  await User.init()
  const existing = await User.findOne({ email })
  if (existing?.role === 'student') throw new Error('Use an email address that is not registered as a student.')
  if (!existing) await User.create({ name: 'Cosmodex Admin', email, password: await bcrypt.hash(password, 12), role: 'admin' })
  console.log('Admin is ready.')
} finally {
  await mongoose.disconnect()
}
