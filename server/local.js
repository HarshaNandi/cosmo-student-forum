import { app } from './app.js'
import express from 'express'
if (process.env.SOURCE_ARCHIVE_PATH) {
  app.get('/download/cosmodex.zip', (req, res) => res.download(process.env.SOURCE_ARCHIVE_PATH, 'cosmodex.zip'))
}
if (process.env.NODE_ENV === 'production') {
  app.use(express.static('dist'))
  app.get('/{*path}', (req, res) => res.sendFile('dist/index.html', { root: process.cwd() }))
} else {
  const { createServer } = await import('vite')
  const vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' })
  app.use(vite.middlewares)
}
app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0', () => console.log('Cosmodex is listening'))
