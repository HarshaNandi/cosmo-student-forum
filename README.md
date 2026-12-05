# Cosmodex

Cosmodex is a MERN learning portal for Web Development and Machine Learning. It uses React and Vite for the frontend, Express and Node.js for the API, and MongoDB via Mongoose.

## Run locally

Use Node.js 22 or later. Run `npm ci`, copy `.env.example` to `.env`, and set `MONGODB_URI` to your MongoDB database and `JWT_SECRET` to a random secret with at least 32 characters. Generate a secret with `openssl rand -hex 32`.

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your local `.env` and run `npm run seed` to create the admin. The seed command does not change existing passwords or promote a student account.

Run `npm run dev` and open http://localhost:3000. Students choose Web Development or Machine Learning first, then sign up. Returning students and admins can log in from the track selection page. Open `/admin` or select **Admin portal** on the welcome page and sign in with the account created by the seed command.


## Deploy on Netlify

1. Create a MongoDB Atlas database user with read/write access to the Cosmodex database. Configure the Atlas network access list for your Netlify Functions' outbound connectivity.
2. Put this project in a repository and import it using **Add new site → Import an existing project** in Netlify. Use the project root as the base directory.
3. Add `MONGODB_URI` and `JWT_SECRET` as runtime environment variables available to Netlify Functions. Keep `.env` and the seed credentials local.
4. Run the seed command locally against the same Atlas database to provision the first admin. Sign in as the admin and publish your course material.
5. Deploy from Netlify. The checked-in `netlify.toml` builds `dist`, bundles the Express API as a Netlify Function, and routes `/api/*` to it. Deploy from source so both the frontend and the Functions are built.
6. On the deployed site, select a track, create a student account, and submit sample work. Open `/admin` and sign in as the seeded administrator to check that the submission appears and can be graded.

## Troubleshoot a Netlify deployment

After changing a production environment variable, rebuild the production branch so the Functions pick up the new settings. Verify the build under **Manage → Build and deploy → Deploys**.

If the site loads but login returns HTTP 500, open **Manage → Functions → api** and check the latest logs:

- `MongooseServerSelectionError` indicates the driver could not select an Atlas server. Check the cluster status, hostname, and Atlas IP access list.
- `MongoServerError 8000` can indicate a database authentication failure. Verify the Atlas database user's credentials in Netlify's production `MONGODB_URI`, URL-encode special characters in the password, and check the authentication database. Atlas password users typically authenticate against `admin`.

## Workflows

- Students can switch tracks in their profile. Their earlier submissions and instructor replies stay in their account.
- Tasks and projects accept written answers or repository, notebook, and deployment links. An instructor evaluates them with a percentage score and feedback.
- MCQs are scored when submitted. Each student gets one recorded submission per item. Quiz answer keys are visible only to admins.
- Notes support text and an optional PDF or plain-text attachment up to 2 MB. Marking a note as read counts toward track progress.
- Student questions are private to the author and admins. Admins respond in the Doubts section.
- Archiving removes content from the active track while retaining its submission history. Active-track progress is completed items divided by published items.
