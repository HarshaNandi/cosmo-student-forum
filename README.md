# Cosmodex

Cosmodex is a learning portal for Web Development and Machine Learning. It uses React and Vite for the frontend, Express and Node.js for the API, and PostgreSQL via node-postgres.

## Run locally

Use Node.js 22 or later. Run `npm ci`, copy `.env.example` to `.env`, and set `DATABASE_URL` to a PostgreSQL connection string. Generate a session secret with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` and set it as `JWT_SECRET`.

Run `npm run dev` and open http://localhost:3000. Students choose their track before signing up. To create your first admin from a terminal, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your local environment and run `npm run seed`. Then open `/admin`.

## Deploy on Netlify with Neon

1. Create a Neon project. Open **Connect**, select the database and its owner role, turn on **Connection pooling**, and copy the complete connection string. Keep the TLS options Neon provides.
2. Import the GitHub repository in Netlify and select `main`. Leave the build command as `npm run build` and the publish directory as `dist`. The checked-in `netlify.toml` configures the API function.
3. Under **Keys and secrets**, add `DATABASE_URL` with the Neon string and `JWT_SECRET` with a freshly generated secret of at least 32 characters. Set the **Production** values and include **Functions** if your plan lets you pick scopes.
4. To create the first admin without a local checkout, also set production `ADMIN_EMAIL` and `ADMIN_PASSWORD` with a private password of at least 12 characters and at most 72 bytes. Deploy and visit `/admin`. The API creates the tables and admin account on its first request. Use an email that hasn't been registered as a student. After verifying admin login, remove both setup variables and redeploy. Removing them preserves the admin account.
5. On the live site, select a track and sign up with a student account. In the admin portal, verify the student appears under **Students**.

Use a database role that can create tables and indexes in the target database because Cosmodex initializes the schema. The API logs database error codes without logging the connection string. When changing a production environment variable, rebuild to apply it.

## Existing data

Neon starts with an empty PostgreSQL database. Previous MongoDB accounts, notes, submissions, and doubts require a separate data migration. The previous database is untouched.

## Four-week program

- In the admin **Weekly Program** page, set the start date in India time. Weeks open at midnight IST, seven days apart. The start date can be changed until the program begins.
- In **Course Library**, select **Program week** when publishing or editing a mission. Students can access weekly items after their week opens. Regular content can still be available immediately.
- Students can upload a PDF or Word report (up to 2 MB) and a GitHub repository link from day seven of each week. They can replace an existing report, and uploads remain available after the program ends. Admins can review and download reports by week.
- Use **Announcements** to publish updates for all students.

## Workflows

- In **Students**, open a student to see their progress, edit their name, login email, bio, and track, review submissions and doubts, and assign individual tasks.
- To publish the same task to both tracks, select **Course Library → Add material → Task → Audience → All students**. Each student submits their own answer and receives individual feedback.
- Personal tasks are visible to their assigned student and admins. They remain available if that student changes tracks.

- Students can switch tracks in their profile. Their earlier submissions and instructor replies stay in their account.
- Tasks and projects accept written answers or repository, notebook, and deployment links. An instructor evaluates them with a percentage score and feedback.
- MCQs are scored when submitted. Each student gets one recorded submission per item. Quiz answer keys are visible only to admins.
- Tasks, modules, projects, and notes can include one downloadable PDF, PowerPoint (.ppt or .pptx), Word (.doc or .docx), or plain-text attachment up to 2 MB. Students can mark modules and notes as read, and submit task or project answers in the portal.
- Student questions are private to the author and admins. Admins respond in the Doubts section.
- Archiving removes content from the active track while retaining its submission history. Active-track progress is completed items divided by published items.

## Import quiz questions

In **Course Library → Add material → Quiz**, choose **Import quiz JSON**. Upload a JSON array or an object with a `questions` array. Each question accepts `prompt` (or `question`), `options` (or `choices`), and a zero-based `correct` or `correctIndex`. The `correctAnswer` or `answer` field can also hold the exact text of a unique option. Import replaces the questions in the form and lets you review the answer key before publishing.

```json
{
  "questions": [
    {
      "prompt": "Which method returns a new array?",
      "options": ["push", "map", "sort"],
      "correct": 1
    }
  ]
}
```

Students see correct and incorrect feedback after submitting. Quiz attempts recorded before answer feedback was introduced retain their original score.
