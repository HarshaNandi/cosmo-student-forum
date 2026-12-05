import serverless from 'serverless-http'
import { app } from '../../server/app.js'

export const handler = serverless(app, {
  binary: ['application/pdf'],
  request(req) {
    // The adapter marks its synthetic request complete before Express reads the body.
    req.socket.readable = true
  }
})
