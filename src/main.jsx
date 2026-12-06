import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, BrainCircuit, CalendarDays, ChartNoAxesColumnIncreasing, Check, ChevronDown, ChevronRight, CircleHelp, ClipboardList, CodeXml, FolderKanban, GraduationCap, Layers, LayoutDashboard, ListChecks, LogOut, Megaphone, Menu, MessageCircle, Plus, Settings, Swords, Target, Users, X } from 'lucide-react'
import { attachmentTypes, maxAttachmentBytes } from '../shared/attachments.js'
import { parseQuizImport } from '../shared/quiz-import.js'
import './style.css'

const trackNames = { web: 'Web Development', ml: 'Machine Learning' }
const audienceName = track => track === 'all' ? 'All students' : trackNames[track]
const types = {
  task: { name: 'Tasks', single: 'Task', Icon: ClipboardList, tone: 'orange' },
  project: { name: 'Projects', single: 'Project', Icon: FolderKanban, tone: 'purple' },
  module: { name: 'Modules', single: 'Module', Icon: Layers, tone: 'purple' },
  note: { name: 'Notes', single: 'Note', Icon: BookOpen, tone: 'blue' },
  quiz: { name: 'Quizzes', single: 'Quiz', Icon: ListChecks, tone: 'green' }
}
const readingMaterial = kind => kind === 'note' || kind === 'module'
const attachmentAccept = Object.keys(attachmentTypes).map(ext => '.' + ext).join(',')
const empty = { content: [], submissions: [], doubts: [], students: [], program: null, reports: [], announcements: [] }
const studentNav = [['Overview', LayoutDashboard], ['Weekly Program', CalendarDays], ['Announcements', Megaphone], ['Personal Tasks', Target], ...Object.values(types).map(x => [x.name, x.Icon]), ['My Progress', ChartNoAxesColumnIncreasing], ['Ask a Doubt', MessageCircle]]
const adminNav = [['Overview', LayoutDashboard], ['Weekly Program', CalendarDays], ['Announcements', Megaphone], ['Course Library', BookOpen], ['Submissions', ClipboardList], ['Students', Users], ['Doubts', MessageCircle]]
const initials = name => name.split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase()
const date = value => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

async function api(path, method = 'GET', body) {
  const response = await fetch('/api' + path, { method, ...(body !== undefined && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'The request failed.')
  return data
}
function Brand() {
  return <div className="brand"><span className="brand-mark"><img src="/cosmodex-logo.png" width="64" height="64" alt=""/></span> Cosmodex<span className="brand-dot">.</span></div>
}
function CosmodexLink({ className }) {
  return <a className={className} href="https://cosmodex.in" target="_blank" rel="noopener noreferrer">cosmodex.in <ArrowUpRight size={15}/></a>
}
function ErrorText({ error }) { return error && <p className="error" role="alert">{error}</p> }
function Button({ children, secondary = false, ...props }) {
  return <button className={secondary ? 'button secondary' : 'button'} {...props}>{children}</button>
}
function Auth({ onSession, adminPortal }) {
  const [screen, setScreen] = useState(adminPortal ? 'login' : 'tracks')
  const [track, setTrack] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const signup = screen === 'signup'

  function show(next) {
    setError('')
    setScreen(next)
  }
  async function send(path, data) {
    setBusy(true)
    setError('')
    try {
      onSession(await api(path, 'POST', data))
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return <div className="auth-page">
    <header className="auth-intro">
      <Brand/>
      <div><h1>{adminPortal ? 'Instructor workspace' : 'Student workspace'}</h1>
        <p>{adminPortal ? 'Manage course material, review submissions, and support your students.' : 'Course material, assignments, and feedback for your Cosmodex learning track.'}</p></div>
    </header>
    <main className="auth-form"><div className="auth-card">
      {screen === 'tracks' ? <>
        <h2>Choose your learning track</h2>
        <p className="muted">Select a track to start creating your student account.</p>
        <TrackPicker current={track} onPick={next => { setTrack(next); show('signup') }}/>
        <p>Already have an account? <button type="button" className="text-button" disabled={busy} onClick={() => show('login')}>Log in</button></p>
      </> : <>
        {adminPortal ? <a className="text-button" href="/"><ArrowLeft size={16}/> Student portal</a> :
          <button type="button" className="text-button" disabled={busy} onClick={() => show('tracks')}><ArrowLeft size={16}/>{signup ? 'Change track' : 'Back to tracks'}</button>}
        <h2>{adminPortal ? 'Admin portal' : signup ? 'Create your account' : 'Log in to Cosmodex'}</h2>
        {signup ? <span className="auth-track pill orange">{trackNames[track]}</span> : <p className="muted">{adminPortal ? 'Log in with your Cosmodex admin account.' : 'Use your Cosmodex account.'}</p>}
        <form key={screen} onSubmit={e => {
          e.preventDefault()
          const fields = Object.fromEntries(new FormData(e.currentTarget))
          const endpoint = adminPortal ? '/admin/login' : signup ? '/register' : '/login'
          send(endpoint, signup ? { ...fields, track } : fields)
        }}>
          {signup && <label>Full name<input name="name" required minLength="2" maxLength="80" autoComplete="name"/></label>}
          <label>Email<input name="email" type="email" required autoComplete="email"/></label>
          <label>Password<input name="password" type="password" required minLength={signup ? 8 : undefined} autoComplete={signup ? 'new-password' : 'current-password'}/></label>
          <Button disabled={busy}>{signup ? 'Sign up' : 'Log in'} <ArrowRight size={17}/></Button>
        </form>
        {!adminPortal && <p>{signup ? 'Already have an account?' : 'New to Cosmodex?'} <button type="button" className="text-button" disabled={busy} onClick={() => show(signup ? 'login' : 'tracks')}>{signup ? 'Log in' : 'Sign up'}</button></p>}
      </>}
      <ErrorText error={error}/>
      <CosmodexLink className="text-button"/>
    </div></main>
  </div>
}
function TrackPicker({ current, onPick }) {
  return <div className="track-grid">{Object.entries(trackNames).map(([key, name]) => {
    const Icon = key === 'web' ? CodeXml : BrainCircuit
    return <button type="button" className={'track-card ' + (current === key ? 'selected' : '')} key={key} onClick={() => onPick(key)}>
      <span className={'tile ' + (key === 'web' ? 'orange' : 'purple')}><Icon size={24}/></span><strong>{name}</strong>
      <span>{key === 'web' ? 'Build websites and full-stack applications.' : 'Explore data, train models, and evaluate results.'}</span>
      {current === key ? <Check size={18}/> : <ArrowUpRight size={18}/>}
    </button>
  })}</div>
}
function Metric({ Icon, tone, label, value, detail, children }) {
  return <div className="metric"><div className="metric-head"><span className={'tile ' + tone}><Icon size={19}/></span><span>{label}</span></div><strong>{value}</strong>{children}<small>{detail}</small></div>
}
function activeSubmissions(data) {
  const available = new Set(data.content.map(item => item._id))
  return data.submissions.filter(submission => available.has(submission.content?._id))
}
function CompletionBar({ completed, total }) {
  return <progress className="completion-bar" aria-label="Learning progress" aria-valuetext={completed + ' of ' + total + ' items completed'} value={completed} max={Math.max(total, 1)}/>
}
function Stats({ data }) {
  const active = activeSubmissions(data)
  const scored = active.filter(x => x.score != null)
  const percent = data.content.length ? Math.round(active.length * 100 / data.content.length) : 0
  return <div className="metrics">
    <Metric Icon={Target} tone="orange" label="Track progress" value={percent + '%'} detail={active.length + ' of ' + data.content.length + ' items completed'}>
      <CompletionBar completed={active.length} total={data.content.length}/>
    </Metric>
    <Metric Icon={ClipboardList} tone="purple" label="Tasks submitted" value={active.filter(x => x.content.kind === 'task').length} detail="Submitted assignments"/>
    <Metric Icon={FolderKanban} tone="blue" label="Projects submitted" value={active.filter(x => x.content.kind === 'project').length} detail="Hands-on learning"/>
    <Metric Icon={ChartNoAxesColumnIncreasing} tone="green" label="Average score" value={scored.length ? Math.round(scored.reduce((n, x) => n + x.score, 0) / scored.length) + '%' : '—'} detail="Graded work and quizzes"/>
  </div>
}
function Empty({ children }) { return <div className="empty">{children}</div> }
function ItemRow({ item, submission, onOpen }) {
  const { Icon, tone, single } = types[item.kind]
  return <button className="item-row" onClick={onOpen}><span className={'tile ' + tone}><Icon size={18}/></span><span className="row-copy"><strong>{item.title}</strong><small>{item.assignedStudentId ? 'Personal task' : item.track === 'all' ? 'All students' : single} · {item.description}</small></span>{submission && <span className="pill green">Completed</span>}<ChevronRight size={17}/></button>
}
function Hero({ user, data, open, navigate }) {
  const next = data.content.find(x => !data.submissions.some(s => s.content?._id === x._id))
  return <section className="hero" aria-label="Current learning track">
    <div>
      <p className="track-label">Your learning track</p>
      <h2>{trackNames[user.track]}</h2>
      {next && <p className="hero-next">Next up: {next.title}</p>}
    </div>
    <Button onClick={() => next ? open(next) : navigate('My Progress')}>{next ? 'Continue learning' : 'View progress'} <ArrowRight size={17}/></Button>
  </section>
}
function StudentOverview({ user, data, open, navigate }) {
  const next = data.content.filter(x => !data.submissions.some(s => s.content?._id === x._id)).slice(0, 3)
  return <><div className="welcome"><h1>Welcome back, {user.name.split(' ')[0]}.</h1></div>
    <Hero user={user} data={data} open={open} navigate={navigate}/><Stats data={data}/>
    <div className="dashboard-bottom"><section className="panel"><div className="panel-head"><div><h2>Up next</h2></div><button className="text-button" onClick={() => navigate('Tasks')}>View tasks <ArrowUpRight size={15}/></button></div>
      {next.length ? next.map(item => <ItemRow key={item._id} item={item} onOpen={() => open(item)}/>) : <Empty>{data.content.length ? 'You’re caught up on published material.' : 'Your instructor hasn’t published material for this track yet.'}</Empty>}
    </section><section className="panel activity"><div className="panel-head"><div><h2>Recent activity</h2></div></div>
      {data.submissions.length ? data.submissions.slice(0, 4).map(s => <div className="activity-row" key={s._id}><span className="tile green"><Check size={17}/></span><div><strong>{s.content?.title ?? 'Course material'}</strong><small>{s.score != null ? 'Scored ' + s.score + '%' : readingMaterial(s.content?.kind) ? 'Read' : 'Submitted'} · {date(s.updatedAt)}</small></div></div>) : <Empty>Activity will appear after your first submission.</Empty>}
      <button className="text-button activity-link" onClick={() => navigate('My Progress')}>View progress <ArrowRight size={15}/></button>
    </section></div></>
}
function PersonalTasks({ data, open }) {
  const tasks = data.content.filter(item => item.assignedStudentId)
  const submissions = new Map(data.submissions.map(submission => [submission.content?._id, submission]))
  return <>
    <Heading title="Personal Tasks" description="Open an assignment and submit your answer to complete it."/>
    {[['To do', false, 'No personal tasks to do.'], ['Completed', true, 'No personal tasks completed yet.']].map(([title, completed, emptyMessage]) => {
      const items = tasks.filter(task => submissions.has(task._id) === completed)
      return <section className="panel detail" key={title}><h2>{title}</h2>
        {items.length ? items.map(task => <ItemRow key={task._id} item={task} submission={submissions.get(task._id)} onOpen={() => open(task)}/>) : <Empty>{emptyMessage}</Empty>}
      </section>
    })}
  </>
}
function QuizFeedback({ feedback }) {
  return <ol className="quiz-feedback">{feedback.map((answer, index) =>
    <li className={answer.correct ? 'quiz-correct' : 'quiz-incorrect'} key={index}>
      <strong>{answer.prompt}</strong>
      <p>{answer.correct ? 'Correct' : 'Incorrect'} · Your answer: {answer.selected}</p>
      {!answer.correct && <p>Correct answer: {answer.correctAnswer}</p>}
    </li>)}</ol>
}
function StudentItem({ item, submission, data, save, back }) {
  const { Icon, tone, single } = types[item.kind]
  return <><button className="text-button back" onClick={back}><ArrowLeft size={16}/> Back</button><div className="welcome"><div className={'tile ' + tone}><Icon size={21}/></div><h1>{item.title}</h1><p>{item.description}</p></div><section className="panel detail">
    {item.body && <p className="preserve">{item.body}</p>}
    {item.attachment && <a className="button secondary download" href={'/api/content/' + item._id + '/attachment'}><ArrowDownToLine size={17}/> Download {item.attachment.name}</a>}
    {submission ? <div className="submission-result"><strong>{submission.score != null ? 'Score: ' + submission.score + '%' : readingMaterial(item.kind) ? 'Marked as read' : item.assignedStudentId ? 'Completed · submitted for review' : 'Submitted for review'}</strong>
      {submission.response && <p className="preserve">{submission.response}</p>}{submission.feedback && <><h3>Instructor feedback</h3><p className="preserve">{submission.feedback}</p></>}
      {item.kind === 'quiz' && (submission.quizFeedback?.length ? <QuizFeedback feedback={submission.quizFeedback}/> : <p>Your quiz attempt has been recorded.</p>)}
      <div className="submission-progress"><small>Track progress</small><CompletionBar completed={activeSubmissions(data).length} total={data.content.length}/></div>
    </div> :
      <form key={item._id} onSubmit={e => { e.preventDefault(); const fields = new FormData(e.currentTarget); save('/content/' + item._id + '/submit', 'POST', item.kind === 'quiz' ? { answers: item.questions.map((_, i) => Number(fields.get('q' + i))), questionIds: item.questions.map(q => q._id) } : { response: fields.get('response') }) }}>
        {item.kind === 'quiz' && item.questions.map((q, i) => <fieldset key={q._id}><legend>{i + 1}. {q.prompt}</legend>{q.options.map((option, j) => <label className="radio" key={j}><input type="radio" required name={'q' + i} value={j}/>{option}</label>)}</fieldset>)}
        {['task', 'project'].includes(item.kind) && <label>Your submission<textarea required minLength="3" maxLength="15000" placeholder="Paste a link or write your response…" name="response" rows="5"/></label>}
        <Button>{readingMaterial(item.kind) ? 'Mark as read' : item.assignedStudentId ? 'Submit answer' : 'Submit ' + single.toLowerCase()} <Check size={16}/></Button>
      </form>}
  </section></>
}
function Profile({ user, update }) {
  return <><Heading title="Profile" description="Manage your name, bio, and learning track."/><section className="panel detail"><form onSubmit={e => { e.preventDefault(); update(Object.fromEntries(new FormData(e.currentTarget))) }}><label>Name<input name="name" defaultValue={user.name} required minLength="2" maxLength="80"/></label><label>Email<input value={user.email} readOnly/></label><label>Bio<textarea name="bio" rows="4" maxLength="600" defaultValue={user.bio}/></label><Button>Save profile <Check size={16}/></Button></form></section>
    {user.role === 'student' && <section className="panel detail"><h2>Learning track</h2><TrackPicker current={user.track} onPick={track => update({ track })}/></section>}</>
}
function Heading({ title, description, children }) {
  return <div className="heading"><div><h1>{title}</h1><p>{description}</p></div>{children}</div>
}
function Doubts({ data, admin, save }) {
  return <><Heading title={admin ? 'Student doubts' : 'Ask a Doubt'} description={admin ? 'Read and respond to questions from students.' : 'Send a question to your instructor and follow the reply here.'}/>
    {!admin && <section className="panel detail"><form onSubmit={e => { e.preventDefault(); const form = e.currentTarget; save('/doubts', 'POST', Object.fromEntries(new FormData(form))).then(ok => { if (ok) form.reset() }) }}><label>Question title<input name="title" required minLength="3" maxLength="120"/></label><label>Details<textarea name="body" rows="4" required minLength="5" maxLength="4000"/></label><Button>Send question <ArrowRight size={16}/></Button></form></section>}
    <div className="stack">{data.doubts.length ? data.doubts.map(doubt => <section className="panel detail" key={doubt._id}><span className={'pill ' + (doubt.reply ? 'green' : 'orange')}>{doubt.reply ? 'Answered' : 'Awaiting reply'}</span><h2>{doubt.title}</h2><small className="muted">{admin && doubt.student?.name + ' · '}{trackNames[doubt.track]} · {date(doubt.createdAt)}</small><p className="preserve">{doubt.body}</p>
      {admin ? <form onSubmit={e => { e.preventDefault(); save('/doubts/' + doubt._id, 'PATCH', Object.fromEntries(new FormData(e.currentTarget))) }}><label>Instructor reply<textarea name="reply" defaultValue={doubt.reply} required minLength="3" maxLength="4000" rows="3"/></label><Button>Save reply</Button></form> : doubt.reply && <div className="submission-result"><strong>Instructor reply</strong><p className="preserve">{doubt.reply}</p></div>}</section>) : <Empty>No questions yet.</Empty>}</div>
  </>
}
function Progress({ data, title = 'My Progress' }) {
  return <><Heading title={title} description="Review completed work, scores, and instructor feedback."/><Stats data={data}/><section className="panel detail"><h2>Submission history</h2>{data.submissions.length ? data.submissions.map(s => <div className="history" key={s._id}><div><strong>{s.content?.title ?? 'Course material'}</strong><small>{audienceName(s.content?.track)} · {date(s.submittedAt)}</small>{s.feedback && <p className="preserve">{s.feedback}</p>}</div><span className="pill green">{s.score != null ? s.score + '%' : readingMaterial(s.content?.kind) ? 'Read' : 'Submitted'}</span></div>) : <Empty>No completed work yet.</Empty>}</section></>
}
async function readUpload(file) {
  if (file.size > maxAttachmentBytes) throw new Error('Choose a file no larger than 2 MB.')
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = () => reject(new Error('The file could not be read.'))
    reader.readAsDataURL(file)
  })
  return { name: file.name, data }
}
function ReportLinks({ report }) {
  return <div className="actions report-links">
    <a className="button secondary" href={'/api/reports/' + report._id + '/attachment'}><ArrowDownToLine size={16}/> Download {report.filename}</a>
    <a className="text-button" href={report.githubUrl} target="_blank" rel="noopener noreferrer">GitHub project <ArrowUpRight size={15}/></a>
  </div>
}
function ReportForm({ week, report, save, busy }) {
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  async function submit(e) {
    e.preventDefault()
    if (busy || reading) return
    const form = e.currentTarget
    const fields = new FormData(form)
    setError('')
    setReading(true)
    try {
      const attachment = await readUpload(fields.get('report'))
      if (await save('/reports/' + week, 'PUT', { githubUrl: fields.get('githubUrl'), attachment })) form.reset()
    } catch (error) {
      setError(error.message)
    } finally {
      setReading(false)
    }
  }
  return <form onSubmit={submit}>
    <label>Report file (PDF or Word, up to 2 MB)<input type="file" name="report" accept=".pdf,.doc,.docx" required/></label>
    <label>GitHub project URL<input type="url" name="githubUrl" defaultValue={report?.githubUrl} maxLength="500" placeholder="https://github.com/owner/project" required/></label>
    <ErrorText error={error}/>
    <Button disabled={busy || reading}>{report ? 'Replace report' : 'Submit weekly report'} <Check size={16}/></Button>
  </form>
}
const programDate = value => new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' }).format(new Date(value))
function WeeklyProgram({ data, admin, save, open, busy }) {
  const [weekFilter, setWeekFilter] = useState('')
  const program = data.program
  const reports = data.reports ?? []
  const submissions = new Map(data.submissions.map(item => [item.content?._id, item]))
  return <>
    <Heading title="Weekly Program" description={program ? 'Four weeks of missions and project reports · India time' : 'Four weeks of missions and project reports.'}/>
    {admin && <section className="panel detail">
      <h2>Program schedule</h2>
      {program?.started ? <p>Started {programDate(program.weeks[0].opensAt)} · Ends {programDate(program.endsAt)} (IST)</p> :
        <form onSubmit={e => { e.preventDefault(); save('/program', 'PATCH', Object.fromEntries(new FormData(e.currentTarget))) }}>
          <label>Program start date (IST)<input name="startDate" type="date" min="2000-01-01" max="2099-12-31" defaultValue={program?.startDate} required/></label>
          <Button disabled={busy}>Save schedule</Button>
        </form>}
      <p className="muted">Set a Program week when adding or editing material in Course Library. Report uploads open on day seven of each week.</p>
    </section>}
    {!program && !admin && <section className="panel detail"><Empty>Your instructor hasn’t set a start date yet.</Empty></section>}
    {program?.weeks.map(week => {
      const missions = data.content.filter(item => item.programWeek === week.week)
      const report = admin ? null : reports.find(item => item.week === week.week)
      return <section className="panel detail weekly-card" key={week.week}>
        <h2>Week {week.week}</h2>
        <span className={'pill ' + (week.unlocked ? 'green' : 'orange')}>{week.unlocked ? 'Open' : 'Locked until ' + programDate(week.opensAt)}</span>
        {(week.unlocked || admin) && (missions.length ? missions.map(item => admin
          ? <div className="history" key={item._id}><strong>{item.title}</strong><small>{audienceName(item.track)}</small></div>
          : <ItemRow key={item._id} item={item} submission={submissions.get(item._id)} onOpen={() => open(item)}/>) : <Empty>No missions published for this week.</Empty>)}
        {!admin && <div className="weekly-report">
          <h3>Weekly report</h3>
          {report && <><p>Submitted {programDate(report.submittedAt)}</p><ReportLinks report={report}/></>}
          {week.reportsOpen ? <ReportForm key={report?.submittedAt ?? 'new'} week={week.week} report={report} save={save} busy={busy}/> :
            <p className="muted">Uploads open {programDate(week.reportOpensAt)}.</p>}
        </div>}
      </section>
    })}
    {admin && <section className="panel detail">
      <h2>Student reports</h2>
      <label>Filter reports by week<select value={weekFilter} onChange={e => setWeekFilter(e.target.value)}>
        <option value="">All weeks</option>{[1, 2, 3, 4].map(week => <option value={week} key={week}>Week {week}</option>)}
      </select></label>
      {reports.filter(report => !weekFilter || report.week === Number(weekFilter)).map(report => <article className="report-entry" key={report._id}>
        <strong>{report.student.name} · Week {report.week}</strong><p className="muted">{report.student.email} · {programDate(report.submittedAt)}</p><ReportLinks report={report}/>
      </article>)}
      {!reports.some(report => !weekFilter || report.week === Number(weekFilter)) && <Empty>No submitted reports in this view.</Empty>}
    </section>}
  </>
}
function Announcements({ data, admin, save, busy }) {
  return <>
    <Heading title="Announcements" description={admin ? 'Publish updates for all students.' : 'Updates from your instructor.'}/>
    {admin && <section className="panel detail"><form onSubmit={async e => {
      e.preventDefault()
      const form = e.currentTarget
      if (await save('/announcements', 'POST', Object.fromEntries(new FormData(form)))) form.reset()
    }}>
      <label>Title<input name="title" required minLength="2" maxLength="120"/></label>
      <label>Message<textarea name="body" required minLength="2" maxLength="5000" rows="4"/></label>
      <Button disabled={busy}>Publish announcement <ArrowRight size={16}/></Button>
    </form></section>}
    {data.announcements?.length ? data.announcements.map(item => <article className="panel detail" key={item._id}>
      <h2>{item.title}</h2><small className="muted">{programDate(item.createdAt)}</small><p className="preserve">{item.body}</p>
      {admin && <button className="text-button back" disabled={busy} onClick={() => {
        if (window.confirm('Remove this announcement for all students?')) save('/announcements/' + item._id, 'DELETE')
      }}>Remove announcement</button>}
    </article>) : <Empty>No announcements yet.</Empty>}
  </>
}
function ContentEditor({ item, save, close, student }) {
  const [kind, setKind] = useState(item?.kind ?? 'task')
  const [track, setTrack] = useState(item?.track ?? student?.track ?? 'web')
  const [questions, setQuestions] = useState(item?.questions?.length ? item.questions : [{ prompt: '', options: ['', ''], correct: 0 }])
  const [error, setError] = useState('')
  const [importError, setImportError] = useState('')
  const [importedFile, setImportedFile] = useState('')
  const [importing, setImporting] = useState(false)
  async function importQuiz(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setImportError('')
    setImportedFile('')
    setImporting(true)
    try {
      if (file.size > 128 * 1024) throw new Error('Choose a JSON file under 128 KB.')
      const imported = parseQuizImport(await file.text())
      setQuestions(imported)
      setImportedFile(imported.length + ' questions imported from ' + file.name + '.')
    } catch (error) {
      setImportError(error.message)
    } finally {
      setImporting(false)
    }
  }
  const change = (i, update) => setQuestions(questions.map((q, index) => index === i ? { ...q, ...update } : q))
  async function submit(e) {
    e.preventDefault()
    setError('')
    const fields = new FormData(e.currentTarget)
    const file = fields.get('file')
    const data = { title: fields.get('title'), description: fields.get('description'), body: fields.get('body') ?? '', track, kind, questions, programWeek: fields.get('programWeek') || null, removeAttachment: fields.has('removeAttachment') }
    if (file?.size) {
      try {
        data.attachment = await readUpload(file)
      } catch (error) {
        setError(error.message)
        return
      }
    }
    const path = item ? '/content/' + item._id : student ? '/students/' + student._id + '/tasks' : '/content'
    if (await save(path, item ? 'PATCH' : 'POST', data)) close()
  }
  return <><button className="text-button back" onClick={close}><ArrowLeft size={16}/> {student ? 'Back to student' : 'Course library'}</button><Heading title={item ? 'Edit material' : student ? 'Assign a personal task' : 'Add material'} description={student ? 'Assigned only to ' + student.name + '.' : 'Choose who should receive this material.'}/><section className="panel detail"><form onSubmit={submit}>
    <div className="field-grid"><label>Type<select value={kind} disabled={!!item || !!student} onChange={e => { const next = e.target.value; setKind(next); if (next !== 'task' && track === 'all') setTrack('web') }}>{Object.entries(types).map(([key, x]) => <option key={key} value={key}>{x.single}</option>)}</select></label>
    <label>Audience<select name="track" value={track} onChange={e => setTrack(e.target.value)} disabled={!!item || !!student}>{Object.entries(trackNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}{kind === 'task' && !student && <option value="all">All students</option>}</select></label></div>
    <label>Program week<select name="programWeek" defaultValue={item?.programWeek ?? ''}>
      <option value="">Available immediately</option>{[1, 2, 3, 4].map(week => <option value={week} key={week}>Week {week}</option>)}
    </select></label>
    <label>Title<input name="title" defaultValue={item?.title} required minLength="2" maxLength="120"/></label><label>Summary<textarea name="description" defaultValue={item?.description} required minLength="2" maxLength="500" rows="2"/></label>
    <label>{readingMaterial(kind) ? types[kind].single + ' text' : 'Instructions'}<textarea name="body" defaultValue={item?.body} maxLength="15000" rows="4"/></label>
    {kind !== 'quiz' && <><label>Attach a PDF, PowerPoint, Word, or text file (up to 2 MB)<input name="file" type="file" accept={attachmentAccept}/></label>{item?.attachment && <label className="radio"><input name="removeAttachment" type="checkbox"/>Remove {item.attachment.name}</label>}</>}
    {kind === 'quiz' && <><h2>Questions</h2>
      <div className="quiz-import">
        <label>Import quiz JSON<input type="file" accept=".json,application/json" onChange={importQuiz} disabled={importing}/></label>
        <small className="muted">Import replaces the questions in this form. Review the correct answers before publishing.</small>
        <ErrorText error={importError}/>
        {importedFile && <p role="status">{importedFile}</p>}
      </div>
      {questions.map((q, i) => <fieldset key={i}><legend>Question {i + 1}</legend><label>Prompt<input value={q.prompt} required minLength="2" maxLength="500" onChange={e => change(i, { prompt: e.target.value })}/></label>
      {q.options.map((option, j) => <label key={j}>Option {j + 1}<input value={option} required maxLength="250" onChange={e => change(i, { options: q.options.map((value, index) => index === j ? e.target.value : value) })}/></label>)}
      <label>Correct answer<select value={q.correct} onChange={e => change(i, { correct: Number(e.target.value) })}>{q.options.map((_, j) => <option key={j} value={j}>Option {j + 1}</option>)}</select></label>
      <div className="actions">{q.options.length < 6 && <Button secondary type="button" onClick={() => change(i, { options: [...q.options, ''] })}>Add option</Button>}
      {q.options.length > 2 && <Button secondary type="button" onClick={() => change(i, { options: q.options.slice(0, -1), correct: Math.min(q.correct, q.options.length - 2) })}>Remove last option</Button>}
      {questions.length > 1 && <button className="text-button" type="button" onClick={() => setQuestions(questions.filter((_, index) => index !== i))}>Remove question</button>}</div>
      </fieldset>)}{questions.length < 30 && <Button secondary type="button" onClick={() => setQuestions([...questions, { prompt: '', options: ['', ''], correct: 0 }])}><Plus size={16}/> Add question</Button>}</>}
    <ErrorText error={error}/><Button disabled={importing}>{item ? 'Save changes' : student ? 'Assign task' : 'Publish material'} <Check size={16}/></Button>
  </form></section></>
}
function materialAvailability(item, program) {
  if (!item.programWeek) return 'Available now'
  const week = program?.weeks[item.programWeek - 1]
  if (!week) return 'Locked until a program start date is set'
  return week.unlocked ? 'Available now' : 'Opens ' + programDate(week.opensAt) + ' (IST)'
}
function AdminLibrary({ data, save }) {
  const [editor, setEditor] = useState(null)
  const [filter, setFilter] = useState('')
  if (editor) return <ContentEditor item={editor === 'new' ? null : editor} save={save} close={() => setEditor(null)}/>
  return <><Heading title="Course Library" description="Create tasks, modules, projects, notes, and quizzes."><Button onClick={() => setEditor('new')}><Plus size={17}/> Add material</Button></Heading>
    <section className="panel detail"><label>Filter by audience<select value={filter} onChange={e => setFilter(e.target.value)}><option value="">Any audience</option><option value="all">All students</option>{Object.entries(trackNames).map(([key, name]) => <option value={key} key={key}>{name}</option>)}</select></label>
      {data.content.filter(x => !filter || x.track === filter).map(item => <div className="history" key={item._id}><div><strong>{item.title}</strong><small>{audienceName(item.track)} · {types[item.kind].single}{item.programWeek && ' · Week ' + item.programWeek}{item.assignedStudentId && ' · Assigned to ' + (data.students.find(s => s._id === item.assignedStudentId)?.name ?? 'one student')} · {materialAvailability(item, data.program)}</small></div><div className="actions"><Button secondary onClick={() => setEditor(item)}>Edit</Button><button className="text-button" onClick={() => { if (window.confirm('Archive this material and remove it from the student track?')) save('/content/' + item._id, 'DELETE') }}>Archive</button></div></div>)}
      {!data.content.some(x => !filter || x.track === filter) && <Empty>No published material in this view.</Empty>}
    </section></>
}
function Review({ data, save, individual = false }) {
  const [filter, setFilter] = useState('')
  const submissions = data.submissions.filter(s => !filter || s.student?._id === filter)
  return <><Heading title="Submissions" description="Review student work and share grades and feedback."/>{!individual && <section className="panel detail"><label>Filter by student<select value={filter} onChange={e => setFilter(e.target.value)}><option value="">All students</option>{data.students.map(s => <option value={s._id} key={s._id}>{s.name} ({s.email})</option>)}</select></label></section>}
    <div className="stack">{submissions.length ? submissions.map(s => <section className="panel detail" key={s._id}><h2>{s.content?.title ?? 'Course material'}</h2><small className="muted">{s.student?.name} · {audienceName(s.content?.track)} · {date(s.submittedAt)}</small>
      {s.response && <p className="preserve">{s.response}</p>}
      {['task', 'project'].includes(s.content?.kind) ? <form onSubmit={e => { e.preventDefault(); const fields = new FormData(e.currentTarget); save('/submissions/' + s._id, 'PATCH', { score: Number(fields.get('score')), feedback: fields.get('feedback') }) }}>
        <label>Grade (%)<input name="score" type="number" min="0" max="100" required defaultValue={s.score}/></label><label>Feedback<textarea name="feedback" rows="3" maxLength="3000" defaultValue={s.feedback}/></label><Button>Save evaluation <Check size={16}/></Button>
      </form> : <p>{s.score == null ? 'Marked as read' : 'Quiz score: ' + s.score + '%'}</p>}
    </section>) : <Empty>No submissions in this view.</Empty>}</div></>
}
function studentContent(content, student) {
  return content.filter(item => item.assignedStudentId ? item.assignedStudentId === student._id : item.track === student.track || item.track === 'all')
}
function StudentDetails({ student, data, save, close }) {
  const [section, setSection] = useState('Progress')
  const [editor, setEditor] = useState(null)
  const sections = ['Progress', 'Profile', 'Personal tasks', 'Submissions', 'Doubts']
  const individual = {
    content: studentContent(data.content, student),
    submissions: data.submissions.filter(item => item.student?._id === student._id),
    doubts: data.doubts.filter(item => item.student?._id === student._id)
  }
  const assigned = individual.content.filter(item => item.assignedStudentId === student._id)
  const studentPath = '/students/' + student._id
  if (editor) return <ContentEditor item={editor === 'new' ? null : editor} student={student} save={save} close={() => setEditor(null)}/>
  return <>
    <button className="text-button back" onClick={close}><ArrowLeft size={16}/> All students</button>
    <Heading title={student.name} description={student.email + ' · ' + (trackNames[student.track] ?? 'No track selected')}/>
    <div className="actions student-sections" aria-label="Student details">
      {sections.map(label => <Button key={label} secondary={section !== label} aria-pressed={section === label} onClick={() => setSection(label)}>{label}</Button>)}
    </div>
    {section === 'Progress' && <>
      <Progress title="Student progress" data={individual}/>
      <section className="panel detail"><h2>Active learning material</h2>
        {individual.content.length ? individual.content.map(item => {
          const submission = individual.submissions.find(record => record.content?._id === item._id)
          return <div className="history" key={item._id}><div><strong>{item.title}</strong><small>{item.assignedStudentId ? 'Personal task' : item.track === 'all' ? 'All students' : types[item.kind].single}</small></div>
            <span className={'pill ' + (submission ? 'green' : 'orange')}>{submission ? submission.score == null ? 'Completed' : submission.score + '%' : 'Pending'}</span></div>
        }) : <Empty>No active material yet.</Empty>}
      </section>
    </>}
    {section === 'Profile' && <section className="panel detail"><h2>Edit student profile</h2>
      <form key={JSON.stringify([student.name, student.email, student.bio, student.track])} onSubmit={e => {
        e.preventDefault()
        const fields = Object.fromEntries(new FormData(e.currentTarget))
        if (!fields.track) delete fields.track
        save(studentPath, 'PATCH', fields)
      }}>
        <label>Name<input name="name" defaultValue={student.name} required minLength="2" maxLength="80"/></label>
        <label>Login email<input name="email" type="email" defaultValue={student.email} required maxLength="254"/></label>
        <label>Learning track<select name="track" defaultValue={student.track ?? ''}>
          {!student.track && <option value="">No track selected</option>}
          {Object.entries(trackNames).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
        </select></label>
        <label>Bio<textarea name="bio" defaultValue={student.bio} rows="4" maxLength="600"/></label>
        <Button>Save student profile <Check size={16}/></Button>
      </form>
    </section>}
    {section === 'Personal tasks' && <>
      <Heading title="Personal tasks" description={student.track ? 'These tasks are available only to this student.' : 'Set a learning track in Profile before assigning a task.'}>
        <Button disabled={!student.track} onClick={() => setEditor('new')}><Plus size={16}/> Assign task</Button>
      </Heading>
      <section className="panel detail">{assigned.length ? assigned.map(item => <div className="history" key={item._id}>
        <div><strong>{item.title}</strong><small>{individual.submissions.some(s => s.content?._id === item._id) ? 'Submitted' : 'Pending'}</small></div>
        <div className="actions"><Button secondary onClick={() => setEditor(item)}>Edit</Button><button className="text-button" onClick={() => {
          if (window.confirm('Archive this personal task?')) save('/content/' + item._id, 'DELETE')
        }}>Archive</button></div>
      </div>) : <Empty>No active personal tasks.</Empty>}</section>
    </>}
    {section === 'Submissions' && <Review data={individual} save={save} individual/>}
    {section === 'Doubts' && <Doubts data={individual} save={save} admin/>}
  </>
}
function Students({ data, save }) {
  const [search, setSearch] = useState('')
  const [selection, setSelection] = useState('')
  const selected = data.students.find(student => student._id === selection)
  if (selected) return <StudentDetails key={selected._id} student={selected} data={data} save={save} close={() => setSelection('')}/>
  const visible = data.students.filter(s => (s.name + ' ' + s.email).toLowerCase().includes(search.toLowerCase()))
  return <><Heading title="Students" description="Track enrollment, completion, and performance."/><section className="panel detail"><label>Search students<input placeholder="Search by name or email" value={search} onChange={e => setSearch(e.target.value)}/></label>
    {visible.length ? visible.map(s => {
      const active = studentContent(data.content, s)
      const done = data.submissions.filter(x => x.student?._id === s._id && active.some(item => item._id === x.content?._id))
      const graded = done.filter(x => x.score != null)
      return <div className="history" key={s._id}>
        <div><button className="text-button" onClick={() => { setSelection(s._id); window.scrollTo(0, 0) }}>{s.name}</button><small>{s.email} · {trackNames[s.track] ?? 'No track selected'}</small></div>
        <div className="student-stat"><strong>{done.length}/{active.length} completed</strong><small>{graded.length ? Math.round(graded.reduce((n, x) => n + x.score, 0) / graded.length) + '% average' : 'No grades yet'}</small></div>
      </div>
    }) : <Empty>No matching students.</Empty>}
  </section></>
}
function AdminOverview({ data, navigate }) {
  return <><Heading title="Admin overview" description="Manage learning content and follow student performance."/><div className="metrics">
    <Metric Icon={Users} tone="orange" label="Students" value={data.students.length} detail="Registered accounts"/>
    <Metric Icon={BookOpen} tone="purple" label="Published material" value={data.content.length} detail="Across both tracks"/>
    <Metric Icon={ClipboardList} tone="blue" label="Awaiting review" value={data.submissions.filter(s => s.score == null && ['task', 'project'].includes(s.content?.kind)).length} detail="Tasks and projects"/>
    <Metric Icon={MessageCircle} tone="green" label="Open doubts" value={data.doubts.filter(x => !x.reply).length} detail="Questions awaiting a reply"/>
  </div><section className="panel detail"><h2>Manage your workspace</h2><div className="actions"><Button onClick={() => navigate('Course Library')}>Course Library <ArrowRight size={16}/></Button><Button secondary onClick={() => navigate('Submissions')}>Review submissions</Button></div></section></>
}
function App() {
  const adminPortal = /^\/admin(?:\/|$)/i.test(window.location.pathname)
  const [user, setUser] = useState(undefined)
  const [data, setData] = useState(empty)
  const [page, setPage] = useState('Overview')
  const [openId, setOpenId] = useState(null)
  const [taskFilter, setTaskFilter] = useState('All')
  const [menu, setMenu] = useState(false)
  const [error, setError] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const studentPage = user?.role === 'student' ? page : null
  function navigate(next) { setPage(next); setOpenId(null); setMenu(false); setError(''); setSaved(false); window.scrollTo(0, 0) }
  function open(item) { setOpenId(item._id); setError(''); setSaved(false); window.scrollTo(0, 0) }
  function onSession(account) {
    if (account?.role === 'admin' && !adminPortal) window.history.replaceState(null, '', '/admin')
    setData(empty)
    setUser(account)
    navigate('Overview')
  }
  useEffect(() => {
    let active = true
    async function loadSession() {
      const current = await api('/me').catch(() => null)
      if (!active) return
      if (adminPortal && current && current.role !== 'admin') {
        window.location.replace('/')
        return
      }
      setUser(current)
    }
    loadSession()
    return () => { active = false }
  }, [])
  useEffect(() => {
    if (!user?._id || busy || (adminPortal && user.role !== 'admin')) return
    let active = true
    let latest = 0
    async function refresh() {
      const request = ++latest
      try {
        const value = await api('/workspace')
        if (active && request === latest) setData(value)
      } catch (error) {
        if (active && request === latest) setError(error.message)
      }
    }
    refresh()
    if (studentPage) window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
    }
  }, [adminPortal, user?._id, user?.track, user?.role, studentPage, busy, refreshVersion])

  async function save(path, method, payload) {
    if (busy) return false
    setBusy(true); setError(''); setSaved(false)
    try {
      await api(path, method, payload)
      setData(await api('/workspace'))
      setSaved(true)
      return true
    } catch (e) { setError(e.message); return false } finally { setBusy(false) }
  }
  async function update(payload) {
    if (busy) return
    setBusy(true); setError(''); setSaved(false)
    try {
      const account = await api('/me', 'PATCH', payload)
      if (account.track !== user.track) {
        setData(empty)
        navigate('Overview')
      }
      setUser(account)
      setSaved(true)
    } catch (e) { setError(e.message) } finally { setBusy(false) }
  }
  async function logout() {
    try { await api('/logout', 'POST', {}); onSession(null) } catch (e) { setError(e.message) }
  }
  if (user === undefined || (adminPortal && user && user.role !== 'admin')) return <div className="loading"><Brand/><p>Opening your workspace…</p></div>
  if (!user) return <Auth adminPortal={adminPortal} onSession={onSession}/>
  const admin = user.role === 'admin'
  const item = data.content.find(x => x._id === openId)
  const kind = Object.keys(types).find(key => types[key].name === page)
  const chosen = data.submissions.find(s => s.content?._id === item?._id)
  const nav = admin ? adminNav : studentNav
  const pending = admin ? [] : data.content.filter(item => !data.submissions.some(s => s.content?._id === item._id))
  const badges = { Tasks: pending.filter(item => item.kind === 'task').length, Quizzes: pending.filter(item => item.kind === 'quiz').length }
  let view
  if (!admin && !user.track && !['Profile', 'Announcements', 'Weekly Program'].includes(page)) view = <><Heading title="Choose your learning track" description="Pick a track to start. You can switch in your profile."/><TrackPicker current={user.track} onPick={track => update({ track })}/></>
  else if (item) view = <StudentItem item={item} submission={chosen} data={data} save={save} back={() => setOpenId(null)}/>
  else if (page === 'Profile') view = <Profile user={user} update={update}/>
  else if (page === 'Overview') view = admin ? <AdminOverview data={data} navigate={navigate}/> : <StudentOverview user={user} data={data} open={open} navigate={navigate}/>
  else if (page === 'Weekly Program') view = <WeeklyProgram data={data} admin={admin} save={save} open={open} busy={busy}/>
  else if (page === 'Announcements') view = <Announcements data={data} admin={admin} save={save} busy={busy}/>
  else if (page === 'Personal Tasks') view = <PersonalTasks data={data} open={open}/>
  else if (page === 'My Progress') view = <Progress data={data}/>
  else if (page === 'Ask a Doubt' || page === 'Doubts') view = <Doubts data={data} admin={admin} save={save}/>
  else if (page === 'Course Library') view = <AdminLibrary data={data} save={save}/>
  else if (page === 'Submissions') view = <Review data={data} save={save}/>
  else if (page === 'Students') view = <Students data={data} save={save}/>
  else if (kind) {
    const submissions = new Map(data.submissions.map(submission => [submission.content?._id, submission]))
    const items = data.content.filter(item => item.kind === kind)
    const visible = kind === 'task' && taskFilter !== 'All'
      ? items.filter(item => submissions.has(item._id) === (taskFilter === 'Completed'))
      : items
    view = <>
      <Heading title={page} description={'Explore ' + page.toLowerCase() + ' for ' + trackNames[user.track] + '.'}>
        {kind === 'quiz' && <Button secondary onClick={() => { setError(''); setRefreshVersion(version => version + 1) }}>Refresh quizzes</Button>}
      </Heading>
      {kind === 'task' && <div className="actions student-sections" role="group" aria-label="Filter tasks">
        {['All', 'To do', 'Completed'].map(label => <Button key={label} secondary={taskFilter !== label} aria-pressed={taskFilter === label} onClick={() => setTaskFilter(label)}>{label}</Button>)}
      </div>}
      <section className="panel detail">
        {visible.length ? visible.map(item => <ItemRow key={item._id} item={item} submission={submissions.get(item._id)} onOpen={() => open(item)}/>) :
          <Empty>{items.length ? 'No tasks in this view.' : kind === 'quiz' ? 'No quizzes are available for your track yet. Scheduled quizzes appear when their week opens.' : 'No ' + page.toLowerCase() + ' published for this track yet.'}</Empty>}
      </section>
    </>
  }
  return <div className="shell">{menu && <button className="scrim" onClick={() => setMenu(false)} aria-label="Close navigation"/>}
    <aside className={'sidebar ' + (menu ? 'menu-open' : '')}><Brand/><div className="side-content"><p className="nav-label">{admin ? 'Admin workspace' : 'Workspace'}</p>
      <nav aria-label="Workspace">{nav.map(([name, Icon]) => {
        const count = badges[name]
        const description = count ? count + ' pending ' + (name === 'Tasks' ? (count === 1 ? 'task' : 'tasks') : (count === 1 ? 'quiz' : 'quizzes')) : undefined
        return <button key={name} aria-current={page === name ? 'page' : undefined} aria-description={description} title={description} onClick={() => navigate(name)}>
          <Icon size={18}/>{name}{count ? <span className="nav-count" aria-hidden="true">{count}</span> : page === name && <span className="nav-current-dot"/>}
        </button>
      })}</nav>
      {!admin && <><p className="nav-label account-label">Cosmodex.in</p>
        <nav aria-label="Cosmodex resources">
          <a className="nav-external" href="https://cosmodex.in/learn" target="_blank" rel="noopener noreferrer"><BookOpen size={18}/> Courses <ArrowUpRight size={14} aria-hidden="true"/></a>
          <a className="nav-external" href="https://cosmodex.in/battle" target="_blank" rel="noopener noreferrer"><Swords size={18}/> Battle Arena <ArrowUpRight size={14} aria-hidden="true"/></a>
        </nav></>}
      <p className="nav-label account-label">Account</p><nav aria-label="Account"><button onClick={() => navigate('Profile')} aria-current={page === 'Profile' ? 'page' : undefined}><Settings size={18}/> Profile</button></nav></div>
      {!admin && <div className="help-card"><span className="tile orange"><CircleHelp size={18}/></span><strong>Need help?</strong><button className="text-button" onClick={() => navigate('Ask a Doubt')}>Ask a doubt <ArrowUpRight size={15}/></button></div>}
      <div className="side-footer"><CosmodexLink className="source-link"/><button onClick={logout}><LogOut size={17}/> Sign out</button></div>
    </aside>
    <div className="work-area"><header className="topbar"><div className="breadcrumb"><button className="mobile-menu icon-button" aria-label="Toggle menu" onClick={() => setMenu(!menu)}>{menu ? <X size={21}/> : <Menu size={21}/>}</button><span>{admin ? 'Admin' : 'Workspace'}</span><ChevronRight size={15}/><strong>{page}</strong></div>
      <div className="top-right"><button className="user-button" onClick={() => navigate('Profile')} aria-label="Open profile"><span className="avatar">{initials(user.name)}</span><span className="user-copy"><strong>{user.name}</strong><small>{admin ? 'Admin' : 'Student'}</small></span><ChevronDown size={15}/></button></div></header>
      <main className="main-content"><ErrorText error={error}/>{busy && <p className="status" role="status">Saving…</p>}{saved && <p className="status" role="status">Saved successfully.</p>}{view}</main>
    </div>
  </div>
}
createRoot(document.getElementById('root')).render(<App/>)
