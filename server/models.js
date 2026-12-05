import mongoose from 'mongoose'

const { Schema } = mongoose
export const tracks = ['web', 'ml']
export const kinds = ['task', 'project', 'note', 'quiz']
export const User = mongoose.model('User', new Schema({
  name: String, email: { type: String, unique: true }, password: { type: String, select: false },
  role: { type: String, enum: ['student', 'admin'], default: 'student' },
  track: { type: String, enum: tracks }, bio: { type: String, default: '' }
}, { timestamps: true }))
const attachmentSchema = new Schema({ name: String, type: { type: String }, data: String }, { _id: false })
export const Content = mongoose.model('Content', new Schema({
  title: String, description: String, body: String, track: { type: String, enum: tracks, index: true },
  kind: { type: String, enum: kinds }, attachment: attachmentSchema,
  questions: [{ prompt: String, options: [String], correct: Number }], archived: { type: Boolean, default: false }
}, { timestamps: true }))
const submissionSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User' }, content: { type: Schema.Types.ObjectId, ref: 'Content' },
  response: String, answers: [Number], score: Number, feedback: String, submittedAt: Date
}, { timestamps: true })
submissionSchema.index({ student: 1, content: 1 }, { unique: true })
export const Submission = mongoose.model('Submission', submissionSchema)
export const Doubt = mongoose.model('Doubt', new Schema({
  student: { type: Schema.Types.ObjectId, ref: 'User', index: true }, track: String,
  title: String, body: String, reply: String
}, { timestamps: true }))
export async function connect() {
  if (!process.env.MONGODB_URI) throw new Error('Set MONGODB_URI')
  return mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 7000 })
}
