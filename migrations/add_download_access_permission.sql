-- Add download access permission column to profiles
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS can_download_reports boolean NOT NULL DEFAULT true;
