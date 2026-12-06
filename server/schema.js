export default `
CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  password text NOT NULL,
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  track text CHECK (track IN ('web', 'ml')),
  bio text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS content (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  body text NOT NULL,
  track text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('task', 'project', 'module', 'note', 'quiz')),
  questions jsonb NOT NULL DEFAULT '[]',
  attachment jsonb,
  assigned_student_id text REFERENCES users (id),
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT content_track_check CHECK (track IN ('web', 'ml') OR (track = 'all' AND kind = 'task' AND assigned_student_id IS NULL))
);
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute WHERE attrelid = 'content'::regclass
      AND attname = 'assigned_student_id' AND NOT attisdropped
  ) THEN
    ALTER TABLE content ADD COLUMN assigned_student_id text REFERENCES users (id);
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'content'::regclass AND conname = 'content_track_check'
      AND position('all' IN pg_get_constraintdef(oid)) = 0
  ) THEN
    ALTER TABLE content DROP CONSTRAINT content_track_check;
    ALTER TABLE content ADD CONSTRAINT content_track_check
      CHECK (track IN ('web', 'ml') OR (track = 'all' AND kind = 'task' AND assigned_student_id IS NULL));
  END IF;
  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'content'::regclass AND conname = 'content_kind_check'
      AND position('module' IN pg_get_constraintdef(oid)) = 0
  ) THEN
    ALTER TABLE content DROP CONSTRAINT content_kind_check;
    ALTER TABLE content ADD CONSTRAINT content_kind_check CHECK (kind IN ('task', 'project', 'module', 'note', 'quiz'));
  END IF;
END
$$;
CREATE INDEX IF NOT EXISTS content_assigned_student_idx ON content (assigned_student_id) WHERE NOT archived;
CREATE INDEX IF NOT EXISTS content_active_track_idx ON content (track, created_at) WHERE NOT archived;

CREATE TABLE IF NOT EXISTS submissions (
  id text PRIMARY KEY,
  student_id text NOT NULL REFERENCES users (id),
  content_id text NOT NULL REFERENCES content (id),
  response text,
  answers integer[],
  quiz_feedback jsonb,
  score integer CHECK (score BETWEEN 0 AND 100),
  feedback text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, content_id)
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute WHERE attrelid = 'submissions'::regclass
      AND attname = 'quiz_feedback' AND NOT attisdropped
  ) THEN
    ALTER TABLE submissions ADD COLUMN quiz_feedback jsonb;
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS doubts (
  id text PRIMARY KEY,
  student_id text NOT NULL REFERENCES users (id),
  track text NOT NULL CHECK (track IN ('web', 'ml')),
  title text NOT NULL,
  body text NOT NULL,
  reply text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS doubts_student_idx ON doubts (student_id, created_at);

CREATE TABLE IF NOT EXISTS program_settings (
  id integer PRIMARY KEY CHECK (id = 1),
  start_date date NOT NULL
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_attribute WHERE attrelid = 'content'::regclass
      AND attname = 'program_week' AND NOT attisdropped
  ) THEN
    ALTER TABLE content ADD COLUMN program_week integer CHECK (program_week BETWEEN 1 AND 4);
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS weekly_reports (
  id text PRIMARY KEY,
  student_id text NOT NULL REFERENCES users (id),
  week integer NOT NULL CHECK (week BETWEEN 1 AND 4),
  github_url text NOT NULL,
  attachment jsonb NOT NULL,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (student_id, week)
);

CREATE TABLE IF NOT EXISTS announcements (
  id text PRIMARY KEY,
  title text NOT NULL,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
`
