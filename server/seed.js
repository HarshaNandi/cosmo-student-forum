import { connect, disconnect, provisionAdmin } from './db.js'

try {
  await connect()
  await provisionAdmin(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD)
  console.log('Admin is ready.')
} finally {
  await disconnect()
}
