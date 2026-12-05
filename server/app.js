import express from 'express'
import cookieParser from 'cookie-parser'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'
import { connect, User, Content, Submission, Doubt, tracks, kinds } from './models.js'

const api = express.Router()
let database
const cookie = 'cosmodex_session'
const cookieOptions = () => ({ httpOnly: true, sameSite: 'lax', secure: process.env.NETLIFY === 'true' || process.env.COOKIE_SECURE === 'true' })
const fail = (status, message) => { throw Object.assign(new Error(message), { status }) }
function string(value, max, min = 0) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) fail(400, 'Check the required fields and their length.')
  return value.trim()
}
function safeUser(user) {
  return { _id: user.id, name: user.name, email: user.email, track: user.track, bio: user.bio, role: user.role }
}
function session(res, user) {
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d', algorithm: 'HS256' })
  res.cookie(cookie, token, { ...cookieOptions(), maxAge: 7 * 86400000 }).json(safeUser(user))
}
function safeContent(item, admin) {
  const { attachment, questions, ...fields } = item.toObject()
  return { ...fields, attachment: attachment?.name ? { name: attachment.name } : undefined,
    questions: questions.map(({ _id, prompt, options, correct }) => ({ _id, prompt, options, ...(admin ? { correct } : {}) })) }
}

api.use(express.json({ limit: '3mb' }), cookieParser())
api.use(async (req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.body == null) req.body = {}
  if (!req.get('host')) fail(400, 'Missing host.')
  if (!['GET', 'HEAD'].includes(req.method)) {
    const origin = req.get('origin')
    if (req.get('sec-fetch-site') === 'cross-site' || (origin && new URL(origin).host !== req.get('x-forwarded-host') && new URL(origin).host !== req.get('host'))) fail(403, 'Use this site to perform that action.')
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) fail(503, 'The server needs a JWT secret of at least 32 characters.')
  database ??= connect().catch(error => {
    database = undefined
    const uri = process.env.MONGODB_URI ?? ''
    const format = uri.startsWith('mongodb+srv://') ? 'SRV' : uri.startsWith('mongodb://') ? 'direct' : 'missing or invalid'
    const hostname = error.hostname ?? error.cause?.hostname
    const atlasHostname = typeof hostname === 'string' && /^(?:_mongodb\._tcp\.)?(?:[a-z0-9-]+\.)+mongodb\.net\.?$/i.test(hostname)
    const category = /bad auth|authentication failed/i.test(error.message) ? 'database authentication rejected' : 'connection failed'
    const frames = (error.stack ?? '').split('\n').slice(1)
      .filter(line => /^\s+at (?:[\w.$<> ]+ \()?[/\w.:-]+:\d+:\d+\)?$/.test(line))
      .slice(0, 5).map(line => line.trim())
    console.error('Atlas connection diagnostic', { format, category, hostname: atlasHostname ? hostname : undefined })
    if (frames.length) console.error('Atlas connection frames', frames.join(' | '))
    throw error
  })
  await database
  next()
})

api.post('/register', async (req, res) => {
  const name = string(req.body.name, 80, 2)
  const email = string(req.body.email, 254, 3).toLowerCase()
  const password = req.body.password
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid email address.')
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) fail(400, 'Use a password of at least 8 characters and at most 72 bytes.')
  const { track } = req.body
  if (!tracks.includes(track)) fail(400, 'Choose a learning track to sign up.')
  session(res, await User.create({ name, email, track, password: await bcrypt.hash(password, 12) }))
})
api.post(['/login', '/admin/login'], async (req, res) => {
  const email = string(req.body.email, 254, 1).toLowerCase()
  const password = req.body.password
  if (typeof password !== 'string' || Buffer.byteLength(password) > 72) fail(401, 'Email or password is incorrect.')
  const user = await User.findOne({ email }).select('+password')
  const matches = await bcrypt.compare(password, user?.password ?? '$2b$12$tU5cP0jdb9zDtfeSKzPov.7kYcF1FPtFdEhwYvF9.34oJrC7IGjEe')
  if (!user?.password || !matches) fail(401, 'Email or password is incorrect.')
  if (req.path === '/admin/login' && user.role !== 'admin') fail(403, 'Use a Cosmodex admin account.')
  session(res, user)
})
api.post('/logout', (req, res) => res.clearCookie(cookie, cookieOptions()).json({ ok: true }))
api.use(async (req, res, next) => {
  let id
  try { id = jwt.verify(req.cookies[cookie], process.env.JWT_SECRET, { algorithms: ['HS256'] }).sub } catch { fail(401, 'Sign in to continue.') }
  req.user = await User.findById(id)
  if (!req.user) fail(401, 'Sign in to continue.')
  next()
})
const adminOnly = (req, res, next) => { if (req.user.role !== 'admin') fail(403, 'Admin access required.'); next() }
const studentOnly = (req, res, next) => { if (req.user.role !== 'student') fail(403, 'Student access required.'); next() }
api.get('/me', (req, res) => res.json(safeUser(req.user)))
api.patch('/me', async (req, res) => {
  const { name, bio, track } = req.body
  if (name !== undefined) req.user.name = string(name, 80, 2)
  if (bio !== undefined) req.user.bio = string(bio, 600)
  if (track !== undefined) {
    if (req.user.role !== 'student' || !tracks.includes(track)) fail(400, 'Choose a valid learning track.')
    req.user.track = track
  }
  await req.user.save()
  res.json(safeUser(req.user))
})
api.get('/workspace', async (req, res) => {
  const admin = req.user.role === 'admin'
  const [content, submissions, doubts, students] = await Promise.all([
    Content.find(admin ? { archived: false } : { track: req.user.track ?? null, archived: false }).select('-attachment.data').sort({ createdAt: 1 }),
    Submission.find(admin ? {} : { student: req.user.id }).populate('content', 'title kind track archived').populate('student', 'name email').sort({ updatedAt: -1 }),
    Doubt.find(admin ? {} : { student: req.user.id }).populate('student', 'name email').sort({ createdAt: -1 }),
    admin ? User.find({ role: 'student' }).select('name email track createdAt').sort({ createdAt: -1 }) : []
  ])
  res.json({ content: content.map(item => safeContent(item, admin)), submissions, doubts, students })
})
async function getContent(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) fail(404, 'Material unavailable.')
  const query = Content.findOne({ _id: req.params.id, archived: false })
  if (req.method !== 'GET') query.select('-attachment.data')
  req.material = await query
  if (!req.material || (req.user.role !== 'admin' && req.material.track !== req.user.track)) fail(404, 'Material unavailable.')
  next()
}
api.get('/content/:id/attachment', getContent, (req, res) => {
  const file = req.material.attachment
  if (!file?.data) fail(404, 'Attachment unavailable.')
  res.set('X-Content-Type-Options', 'nosniff').attachment(file.name).type(file.type).send(Buffer.from(file.data, 'base64'))
})
function materialInput(body, previous) {
  const { track, kind } = body
  if (!tracks.includes(track) || !kinds.includes(kind)) fail(400, 'Choose a track and content type.')
  if (previous && (previous.kind !== kind || previous.track !== track)) fail(400, 'Create a new item to change its track or type.')
  const data = { track, kind, title: string(body.title, 120, 2), description: string(body.description, 500, 2), body: string(body.body ?? '', 15000), questions: [] }
  if (kind === 'quiz') {
    if (!Array.isArray(body.questions) || body.questions.length < 1 || body.questions.length > 30) fail(400, 'Add 1 to 30 questions.')
    data.questions = body.questions.map(q => {
      if (!Array.isArray(q.options) || q.options.length < 2 || q.options.length > 6 || !Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length) fail(400, 'Each question needs 2 to 6 options and a correct answer.')
      return { prompt: string(q.prompt, 500, 2), options: q.options.map(option => string(option, 250, 1)), correct: q.correct }
    })
  }
  if (body.removeAttachment) data.attachment = null
  if (body.attachment) {
    const { name, type, data: encoded } = body.attachment
    if (kind !== 'note' || !['application/pdf', 'text/plain'].includes(type) || typeof encoded !== 'string' || encoded.length > 2_800_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) fail(400, 'Upload a PDF or plain-text file under 2 MB.')
    const bytes = Buffer.from(encoded, 'base64')
    if (bytes.length > 2 * 1024 * 1024 || (type === 'application/pdf' && bytes.subarray(0, 5).toString() !== '%PDF-')) fail(400, 'The attachment format or size is invalid.')
    data.attachment = { name: string(name, 180, 1).replace(/[^-a-zA-Z0-9_. ]/g, '_'), type, data: encoded }
  }
  return data
}
api.post('/content', adminOnly, async (req, res) => res.status(201).json(safeContent(await Content.create(materialInput(req.body)), true)))
api.patch('/content/:id', adminOnly, getContent, async (req, res) => {
  Object.assign(req.material, materialInput(req.body, req.material))
  res.json(safeContent(await req.material.save(), true))
})
api.delete('/content/:id', adminOnly, getContent, async (req, res) => {
  req.material.archived = true
  await req.material.save()
  res.json({ ok: true })
})
api.post('/content/:id/submit', studentOnly, getContent, async (req, res) => {
  const material = req.material
  const data = { submittedAt: new Date() }
  if (material.kind === 'quiz') {
    const { answers } = req.body
    if (!Array.isArray(answers) || answers.length !== material.questions.length || answers.some((answer, index) => !Number.isInteger(answer) || answer < 0 || answer >= material.questions[index].options.length)) fail(400, 'Answer every question.')
    data.answers = answers
    data.score = Math.round(100 * answers.filter((answer, index) => answer === material.questions[index].correct).length / answers.length)
  }
  if (['task', 'project'].includes(material.kind)) data.response = string(req.body.response, 15000, 3)
  const filter = { student: req.user.id, content: material.id }
  const submission = await Submission.findOneAndUpdate(filter, { $setOnInsert: data }, { upsert: true, new: true, setDefaultsOnInsert: true })
  res.json(submission)
})
api.patch('/submissions/:id', adminOnly, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) fail(404, 'Submission unavailable.')
  const submission = await Submission.findById(req.params.id).populate('content', 'kind')
  if (!submission || !['task', 'project'].includes(submission.content?.kind)) fail(404, 'This submission cannot be reviewed.')
  if (!Number.isInteger(req.body.score) || req.body.score < 0 || req.body.score > 100) fail(400, 'Enter a whole-number grade between 0 and 100.')
  submission.score = req.body.score
  submission.feedback = string(req.body.feedback ?? '', 3000)
  res.json(await submission.save())
})
api.post('/doubts', studentOnly, async (req, res) => {
  if (!req.user.track) fail(400, 'Choose a learning track first.')
  res.status(201).json(await Doubt.create({ student: req.user.id, track: req.user.track, title: string(req.body.title, 120, 3), body: string(req.body.body, 4000, 5) }))
})
api.patch('/doubts/:id', adminOnly, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) fail(404, 'Question unavailable.')
  const doubt = await Doubt.findByIdAndUpdate(req.params.id, { reply: string(req.body.reply, 4000, 3) }, { new: true })
  if (!doubt) fail(404, 'Question unavailable.')
  res.json(doubt)
})
api.use((req, res) => res.status(404).json({ error: 'Endpoint unavailable.' }))
api.use((error, req, res, next) => {
  if (error.code === 11000) return res.status(409).json({ error: 'This record already exists.' })
  if (error.status && error.status < 500) return res.status(error.status).json({ error: error.type ? 'Invalid request body.' : error.message })
  console.error(error.name, error.code ?? '')
  res.status(error.status ?? 500).json({ error: error.status === 503 ? error.message : 'The server could not complete the request.' })
})
export const app = express()
app.disable('x-powered-by')
app.use(['/api', '/.netlify/functions/api'], api)
