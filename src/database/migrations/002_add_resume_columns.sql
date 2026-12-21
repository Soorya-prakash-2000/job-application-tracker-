ALTER TABLE job_applications ADD COLUMN resume_original_name TEXT NOT NULL DEFAULT '';
ALTER TABLE job_applications ADD COLUMN resume_stored_name TEXT NOT NULL DEFAULT '';
ALTER TABLE job_applications ADD COLUMN resume_mime_type TEXT NOT NULL DEFAULT '';
ALTER TABLE job_applications ADD COLUMN resume_size INTEGER NOT NULL DEFAULT 0;
