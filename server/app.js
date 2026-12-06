import express from 'express'
import cookieParser from 'cookie-parser'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { randomUUID } from 'node:crypto'
import { attachmentTypes, maxAttachmentBytes } from '../shared/attachments.js'
import { indiaMidnight, programSchedule, programWeeks } from './program.js'
import { connect, isId, one, provisionAdmin, query, tracks, kinds } from './db.js'

const api = express.Router()
let database
const cookie = 'cosmodex_session'
const cookieOptions = () => ({ httpOnly: true, sameSite: 'lax', secure: process.env.NETLIFY === 'true' || process.env.COOKIE_SECURE === 'true' })
const fail = (status, message) => { throw Object.assign(new Error(message), { status }) }
function string(value, max, min = 0) {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) fail(400, 'Check the required fields and their length.')
  return value.trim()
}
function emailAddress(value) {
  const email = string(value, 254, 3).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Enter a valid email address.')
  return email
}
function safeUser(user) {
  return { _id: user.id, name: user.name, email: user.email, track: user.track, bio: user.bio, role: user.role }
}
function session(res, user) {
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d', algorithm: 'HS256' })
  res.cookie(cookie, token, { ...cookieOptions(), maxAge: 7 * 86400000 }).json(safeUser(user))
}
function safeContent(item, admin) {
  const { id, attachment, questions, ...fields } = item
  return { _id: id, ...fields, attachment: attachment?.name ? { name: attachment.name } : undefined,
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
  database ??= connect().then(async () => {
    if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
      await provisionAdmin(process.env.ADMIN_EMAIL, process.env.ADMIN_PASSWORD)
    }
  }).catch(error => {
    database = undefined
    throw error
  })
  await database
  next()
})

api.post('/register', async (req, res) => {
  const name = string(req.body.name, 80, 2)
  const email = emailAddress(req.body.email)
  const password = req.body.password
  if (typeof password !== 'string' || password.length < 8 || Buffer.byteLength(password) > 72) fail(400, 'Use a password of at least 8 characters and at most 72 bytes.')
  const { track } = req.body
  if (!tracks.includes(track)) fail(400, 'Choose a learning track to sign up.')
  const user = await one(
    'INSERT INTO users (id, name, email, track, password) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, track, bio, role',
    [randomUUID(), name, email, track, await bcrypt.hash(password, 12)]
  )
  session(res, user)
})
const login = (adminPortal = false) => async (req, res) => {
  const email = string(req.body.email, 254, 1).toLowerCase()
  const password = req.body.password
  if (typeof password !== 'string' || Buffer.byteLength(password) > 72) fail(401, 'Email or password is incorrect.')
  const user = await one('SELECT id, name, email, track, bio, role, password FROM users WHERE email = $1', [email])
  const matches = await bcrypt.compare(password, user?.password ?? '$2b$12$tU5cP0jdb9zDtfeSKzPov.7kYcF1FPtFdEhwYvF9.34oJrC7IGjEe')
  if (!user?.password || !matches) fail(401, 'Email or password is incorrect.')
  if (adminPortal && user.role !== 'admin') fail(403, 'Use a Cosmodex admin account.')
  session(res, user)
}
api.post('/login', login())
api.post('/admin/login', login(true))
api.post('/logout', (req, res) => res.clearCookie(cookie, cookieOptions()).json({ ok: true }))
api.use(async (req, res, next) => {
  let id
  try { id = jwt.verify(req.cookies[cookie], process.env.JWT_SECRET, { algorithms: ['HS256'] }).sub } catch { fail(401, 'Sign in to continue.') }
  if (!isId(id)) fail(401, 'Sign in to continue.')
  req.user = await one('SELECT id, name, email, track, bio, role FROM users WHERE id = $1', [id])
  if (!req.user) fail(401, 'Sign in to continue.')
  next()
})
const adminOnly = (req, res, next) => { if (req.user.role !== 'admin') fail(403, 'Admin access required.'); next() }
const studentOnly = (req, res, next) => { if (req.user.role !== 'student') fail(403, 'Student access required.'); next() }
api.get('/me', (req, res) => res.json(safeUser(req.user)))
api.patch('/me', async (req, res) => {
  const { name, bio, track } = req.body
  if (track !== undefined && (req.user.role !== 'student' || !tracks.includes(track))) fail(400, 'Choose a valid learning track.')
  const user = await one(
    'UPDATE users SET name = COALESCE($2, name), bio = COALESCE($3, bio), track = COALESCE($4, track) WHERE id = $1 RETURNING id, name, email, track, bio, role',
    [req.user.id, name === undefined ? null : string(name, 80, 2), bio === undefined ? null : string(bio, 600), track ?? null]
  )
  res.json(safeUser(user))
})
api.patch('/students/:id', adminOnly, async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Student unavailable.')
  const { name, email, bio, track } = req.body
  if (track !== undefined && !tracks.includes(track)) fail(400, 'Choose a valid learning track.')
  const student = await one(`
    UPDATE users SET name = COALESCE($2, name), email = COALESCE($3, email),
      bio = COALESCE($4, bio), track = COALESCE($5, track)
    WHERE id = $1 AND role = 'student' RETURNING id, name, email, bio, track, role
  `, [req.params.id, name === undefined ? null : string(name, 80, 2),
    email === undefined ? null : emailAddress(email), bio === undefined ? null : string(bio, 600), track ?? null])
  if (!student) fail(404, 'Student unavailable.')
  res.json(safeUser(student))
})
async function currentProgram() {
  const settings = await one('SELECT start_date::text AS "startDate" FROM program_settings WHERE id = 1')
  return settings ? programSchedule(settings.startDate) : null
}
function programWeek(value) {
  const week = typeof value === 'string' && /^[1-4]$/.test(value) ? Number(value) : value
  if (!Number.isInteger(week) || week < 1 || week > programWeeks) fail(400, 'Choose a week from 1 to 4.')
  return week
}
api.patch('/program', adminOnly, async (req, res) => {
  const start = req.body.startDate
  const time = typeof start === 'string' && /^20\d{2}-\d{2}-\d{2}$/.test(start) ? indiaMidnight(start) : NaN
  if (!Number.isFinite(time) || new Date(time + 19_800_000).toISOString().slice(0, 10) !== start) fail(400, 'Choose a valid program start date.')
  const updated = await one(`
    INSERT INTO program_settings (id, start_date) VALUES (1, $1)
    ON CONFLICT (id) DO UPDATE SET start_date = EXCLUDED.start_date
    WHERE program_settings.start_date > (now() AT TIME ZONE 'Asia/Kolkata')::date
      OR program_settings.start_date = EXCLUDED.start_date
    RETURNING start_date::text AS "startDate"
  `, [start])
  if (!updated) fail(409, 'The start date cannot be changed after the program begins.')
  res.json(programSchedule(updated.startDate))
})
api.post('/announcements', adminOnly, async (req, res) => {
  const announcement = await one(`
    INSERT INTO announcements (id, title, body) VALUES ($1, $2, $3)
    RETURNING id AS "_id", title, body, created_at AS "createdAt"
  `, [randomUUID(), string(req.body.title, 120, 2), string(req.body.body, 5000, 2)])
  res.status(201).json(announcement)
})
api.delete('/announcements/:id', adminOnly, async (req, res) => {
  const announcement = await one('DELETE FROM announcements WHERE id = $1 RETURNING id', [req.params.id])
  if (!announcement) fail(404, 'Announcement unavailable.')
  res.json({ ok: true })
})
api.put('/reports/:week', studentOnly, async (req, res) => {
  const week = programWeek(req.params.week)
  const program = await currentProgram()
  if (!program?.weeks[week - 1].reportsOpen) fail(403, 'Report submission for this week is still locked.')
  const link = string(req.body.githubUrl, 500, 1)
  let url
  try { url = new URL(link) } catch { fail(400, 'Enter a valid GitHub repository link.') }
  if (url.origin !== 'https://github.com' || url.username || url.password || !/^\/[\w.-]+\/[\w.-]+\/?$/.test(url.pathname)) {
    fail(400, 'Enter a GitHub repository link such as https://github.com/owner/project.')
  }
  const attachment = fileInput(req.body.attachment, ['pdf', 'doc', 'docx'])
  const report = await one(`
    INSERT INTO weekly_reports (id, student_id, week, github_url, attachment)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (student_id, week) DO UPDATE SET github_url = EXCLUDED.github_url,
      attachment = EXCLUDED.attachment, submitted_at = now()
    RETURNING id AS "_id", week, submitted_at AS "submittedAt"
  `, [randomUUID(), req.user.id, week, url.origin + url.pathname, attachment])
  res.json(report)
})
api.get('/reports/:id/attachment', async (req, res) => {
  const report = await one('SELECT attachment FROM weekly_reports WHERE id = $1 AND ($2 OR student_id = $3)',
    [req.params.id, req.user.role === 'admin', req.user.id])
  if (!report) fail(404, 'Report unavailable.')
  sendAttachment(res, report.attachment)
})
api.get('/workspace', async (req, res) => {
  const admin = req.user.role === 'admin'
  const program = await currentProgram()
  const unlockedWeek = program?.weeks.filter(week => week.unlocked).length ?? 0
  const [content, submissions, doubts, students, reports, announcements] = await Promise.all([
    query(`
      SELECT id, title, description, body, track, kind, questions, archived, assigned_student_id AS "assignedStudentId", program_week AS "programWeek",
        attachment - 'data' AS attachment, created_at AS "createdAt", updated_at AS "updatedAt"
      FROM content WHERE NOT archived AND ($1 OR assigned_student_id = $3 OR (assigned_student_id IS NULL AND track IN ($2, 'all'))) AND ($1 OR program_week IS NULL OR program_week <= $4) ORDER BY created_at, id
    `, [admin, req.user.track, req.user.id, unlockedWeek]),
    query(`
      SELECT s.id AS "_id", s.response, s.answers, s.score, s.feedback, s.quiz_feedback AS "quizFeedback",
        s.submitted_at AS "submittedAt", s.updated_at AS "updatedAt",
        jsonb_build_object('_id', c.id, 'title', c.title, 'kind', c.kind, 'track', c.track, 'archived', c.archived) AS content,
        jsonb_build_object('_id', u.id, 'name', u.name, 'email', u.email) AS student
      FROM submissions s JOIN content c ON c.id = s.content_id JOIN users u ON u.id = s.student_id
      WHERE ($1 OR s.student_id = $2) ORDER BY s.updated_at DESC, s.id
    `, [admin, req.user.id]),
    query(`
      SELECT d.id AS "_id", d.track, d.title, d.body, d.reply, d.created_at AS "createdAt",
        jsonb_build_object('_id', u.id, 'name', u.name, 'email', u.email) AS student
      FROM doubts d JOIN users u ON u.id = d.student_id
      WHERE ($1 OR d.student_id = $2) ORDER BY d.created_at DESC, d.id
    `, [admin, req.user.id]),
    admin ? query(`SELECT id AS "_id", name, email, track, bio, created_at AS "createdAt" FROM users WHERE role = 'student' ORDER BY created_at DESC, id`) : { rows: [] },
    query(`
      SELECT r.id AS "_id", r.week, r.github_url AS "githubUrl", r.attachment->>'name' AS filename,
        r.submitted_at AS "submittedAt", jsonb_build_object('_id', u.id, 'name', u.name, 'email', u.email) AS student
      FROM weekly_reports r JOIN users u ON u.id = r.student_id
      WHERE ($1 OR r.student_id = $2) ORDER BY r.week, r.submitted_at DESC, r.id
    `, [admin, req.user.id]),
    query('SELECT id AS "_id", title, body, created_at AS "createdAt" FROM announcements ORDER BY created_at DESC, id')
  ])
  res.json({ content: content.rows.map(item => safeContent(item, admin)), submissions: submissions.rows, doubts: doubts.rows, students: students.rows, program, reports: reports.rows, announcements: announcements.rows })
})
async function getContent(req, res, next) {
  if (!isId(req.params.id)) fail(404, 'Material unavailable.')
  req.material = await one(`
    SELECT id, track, kind, questions, program_week AS "programWeek", CASE WHEN $4 THEN attachment END AS attachment
    FROM content WHERE id = $1 AND NOT archived AND ($2 OR assigned_student_id = $5 OR (assigned_student_id IS NULL AND track IN ($3, 'all')))
  `, [req.params.id, req.user.role === 'admin', req.user.track, ['GET', 'HEAD'].includes(req.method), req.user.id])
  if (!req.material) fail(404, 'Material unavailable.')
  if (req.user.role !== 'admin' && req.material.programWeek && !(await currentProgram())?.weeks[req.material.programWeek - 1].unlocked) {
    fail(404, 'Material unavailable.')
  }
  next()
}
api.get('/content/:id/attachment', getContent, (req, res) => {
  if (!req.material.attachment?.data) fail(404, 'Attachment unavailable.')
  sendAttachment(res, req.material.attachment)
})
function sendAttachment(res, file) {
  res.set('X-Content-Type-Options', 'nosniff').attachment(file.name).type(file.type).send(Buffer.from(file.data, 'base64'))
}
function materialInput(body, previous) {
  const { track, kind } = body
  if (!kinds.includes(kind) || (!tracks.includes(track) && !(kind === 'task' && track === 'all'))) fail(400, 'Choose a valid audience and content type.')
  if (previous && (previous.kind !== kind || previous.track !== track)) fail(400, 'Create a new item to change its track or type.')
  const data = { track, kind, title: string(body.title, 120, 2), description: string(body.description, 500, 2), body: string(body.body ?? '', 15000), questions: [],
    programWeek: body.programWeek === undefined ? previous?.programWeek ?? null : body.programWeek === null ? null : programWeek(body.programWeek) }
  if (kind === 'quiz') {
    if (!Array.isArray(body.questions) || body.questions.length < 1 || body.questions.length > 30) fail(400, 'Add 1 to 30 questions.')
    data.questions = body.questions.map(q => {
      if (!Array.isArray(q?.options) || q.options.length < 2 || q.options.length > 6 || !Number.isInteger(q.correct) || q.correct < 0 || q.correct >= q.options.length) fail(400, 'Each question needs 2 to 6 options and a correct answer.')
      return { _id: randomUUID(), prompt: string(q.prompt, 500, 2), options: q.options.map(option => string(option, 250, 1)), correct: q.correct }
    })
  }
  if (body.removeAttachment) data.attachment = null
  if (body.attachment) {
    if (kind === 'quiz') fail(400, 'Attachments are unavailable for quizzes.')
    data.attachment = fileInput(body.attachment, Object.keys(attachmentTypes))
  }
  return data
}
function fileInput(file, extensions) {
  const { name, data: encoded } = file ?? {}
  const filename = string(name, 180, 1).replace(/[^-a-zA-Z0-9_. ]/g, '_')
  const extension = filename.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase()
  if (!extensions.includes(extension) || typeof encoded !== 'string' ||
      encoded.length > 4 * Math.ceil(maxAttachmentBytes / 3) || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    fail(400, 'Choose a supported file up to 2 MB.')
  }
  const bytes = Buffer.from(encoded, 'base64')
  const signature = bytes.subarray(0, 8).toString('hex')
  const expected = { pdf: '255044462d', ppt: 'd0cf11e0a1b11ae1', doc: 'd0cf11e0a1b11ae1', pptx: '504b0304', docx: '504b0304' }[extension]
  if (bytes.length > maxAttachmentBytes || (expected && !signature.startsWith(expected))) {
    fail(400, 'The attachment format or size is invalid.')
  }
  return { name: filename, type: attachmentTypes[extension], data: encoded }
}

async function publishMaterial(data, studentId = null) {
  return one(`
    INSERT INTO content (id, track, kind, title, description, body, questions, attachment, assigned_student_id, program_week)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
    RETURNING id, track, kind, title, description, body, questions, attachment - 'data' AS attachment,
      assigned_student_id AS "assignedStudentId", program_week AS "programWeek"
  `, [randomUUID(), data.track, data.kind, data.title, data.description, data.body, JSON.stringify(data.questions), data.attachment ?? null, studentId, data.programWeek])
}
api.post('/content', adminOnly, async (req, res) => {
  res.status(201).json(safeContent(await publishMaterial(materialInput(req.body)), true))
})
api.post('/students/:id/tasks', adminOnly, async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Student unavailable.')
  const student = await one("SELECT id, track FROM users WHERE id = $1 AND role = 'student'", [req.params.id])
  if (!student) fail(404, 'Student unavailable.')
  if (!student.track) fail(400, 'Set the student’s learning track before assigning a task.')
  const data = materialInput({ ...req.body, track: student.track, kind: 'task' })
  res.status(201).json(safeContent(await publishMaterial(data, student.id), true))
})
api.patch('/content/:id', adminOnly, getContent, async (req, res) => {
  const data = materialInput(req.body, req.material)
  const item = await one(`
    UPDATE content SET title = $2, description = $3, body = $4, questions = $5,
      attachment = CASE WHEN $6 THEN $7::jsonb ELSE attachment END, program_week = $8, updated_at = now()
    WHERE id = $1 AND NOT archived
    RETURNING id, track, kind, title, description, body, questions, attachment - 'data' AS attachment,
      assigned_student_id AS "assignedStudentId", program_week AS "programWeek"
  `, [req.material.id, data.title, data.description, data.body, JSON.stringify(data.questions), data.attachment !== undefined, data.attachment ?? null, data.programWeek])
  if (!item) fail(404, 'Material unavailable.')
  res.json(safeContent(item, true))
})
api.delete('/content/:id', adminOnly, getContent, async (req, res) => {
  await query('UPDATE content SET archived = true, updated_at = now() WHERE id = $1', [req.material.id])
  res.json({ ok: true })
})
api.post('/content/:id/submit', studentOnly, getContent, async (req, res) => {
  const material = req.material
  const data = {}
  if (material.kind === 'quiz') {
    const { answers, questionIds } = req.body
    if (questionIds !== undefined && (!Array.isArray(questionIds) || questionIds.length !== material.questions.length ||
        questionIds.some((id, index) => id !== material.questions[index]._id))) {
      fail(409, 'This quiz was updated. Reload it before submitting.')
    }
    if (!Array.isArray(answers) || answers.length !== material.questions.length || answers.some((answer, index) => !Number.isInteger(answer) || answer < 0 || answer >= material.questions[index].options.length)) fail(400, 'Answer every question.')
    data.answers = answers
    data.quizFeedback = material.questions.map((question, index) => ({
      prompt: question.prompt,
      selected: question.options[answers[index]],
      correctAnswer: question.options[question.correct],
      correct: answers[index] === question.correct
    }))
    data.score = Math.round(100 * data.quizFeedback.filter(answer => answer.correct).length / answers.length)
  }
  if (['task', 'project'].includes(material.kind)) data.response = string(req.body.response, 15000, 3)
  const ids = [req.user.id, material.id]
  const fields = 'id AS "_id", student_id AS student, content_id AS content, response, answers, score, feedback, quiz_feedback AS "quizFeedback", submitted_at AS "submittedAt", updated_at AS "updatedAt"'
  const submission = await one(`
    INSERT INTO submissions (student_id, content_id, id, response, answers, score, quiz_feedback)
    SELECT u.id, c.id, $3, $4, $5, $6, $8 FROM content c JOIN users u ON u.id = $1
    WHERE c.id = $2 AND NOT c.archived AND c.program_week IS NOT DISTINCT FROM $7::integer AND (c.assigned_student_id = u.id OR (c.assigned_student_id IS NULL AND c.track IN (u.track, 'all')))
      AND ($9::jsonb IS NULL OR c.questions = $9::jsonb)
    ON CONFLICT (student_id, content_id) DO NOTHING RETURNING ${fields}
  `, [...ids, randomUUID(), data.response ?? null, data.answers ?? null, data.score ?? null, material.programWeek,
    data.quizFeedback ? JSON.stringify(data.quizFeedback) : null, data.quizFeedback ? JSON.stringify(material.questions) : null])
  const saved = submission ?? await one(`SELECT ${fields} FROM submissions WHERE student_id = $1 AND content_id = $2`, ids)
  if (!saved) fail(404, 'Material unavailable.')
  res.json(saved)
})
api.patch('/submissions/:id', adminOnly, async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Submission unavailable.')
  if (!Number.isInteger(req.body.score) || req.body.score < 0 || req.body.score > 100) fail(400, 'Enter a whole-number grade between 0 and 100.')
  const submission = await one(`
    UPDATE submissions s SET score = $2, feedback = $3, updated_at = now()
    FROM content c WHERE s.id = $1 AND c.id = s.content_id AND c.kind IN ('task', 'project')
    RETURNING s.id AS "_id", s.score, s.feedback
  `, [req.params.id, req.body.score, string(req.body.feedback ?? '', 3000)])
  if (!submission) fail(404, 'This submission cannot be reviewed.')
  res.json(submission)
})
api.post('/doubts', studentOnly, async (req, res) => {
  if (!req.user.track) fail(400, 'Choose a learning track first.')
  const doubt = await one(`
    INSERT INTO doubts (id, student_id, track, title, body) VALUES ($1, $2, $3, $4, $5)
    RETURNING id AS "_id", student_id AS student, track, title, body, created_at AS "createdAt"
  `, [randomUUID(), req.user.id, req.user.track, string(req.body.title, 120, 3), string(req.body.body, 4000, 5)])
  res.status(201).json(doubt)
})
api.patch('/doubts/:id', adminOnly, async (req, res) => {
  if (!isId(req.params.id)) fail(404, 'Question unavailable.')
  const doubt = await one('UPDATE doubts SET reply = $2 WHERE id = $1 RETURNING id AS "_id", reply', [req.params.id, string(req.body.reply, 4000, 3)])
  if (!doubt) fail(404, 'Question unavailable.')
  res.json(doubt)
})
api.use((req, res) => res.status(404).json({ error: 'Endpoint unavailable.' }))
api.use((error, req, res, next) => {
  if (error.code === '23505') return res.status(409).json({ error: 'This record already exists.' })
  if (error.status && error.status < 500) return res.status(error.status).json({ error: error.type ? 'Invalid request body.' : error.message })
  console.error(error.name, error.code ?? '')
  res.status(error.status ?? 500).json({ error: error.status === 503 ? error.message : 'The server could not complete the request.' })
})
export const app = express()
app.disable('x-powered-by')
app.use(['/api', '/.netlify/functions/api'], api)
