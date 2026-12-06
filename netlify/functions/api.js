import serverless from 'serverless-http'
import { attachmentTypes } from '../../shared/attachments.js'
import { app } from '../../server/app.js'

export const handler = serverless(app, {
  binary: Object.values(attachmentTypes).filter(type => type !== 'text/plain'),
  request(req) {
    // The adapter marks its synthetic request complete before Express reads the body.
    req.socket.readable = true
  }
})
