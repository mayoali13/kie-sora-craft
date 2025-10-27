-- Add project_name column to generation_tasks table
ALTER TABLE generation_tasks 
ADD COLUMN project_name text NOT NULL DEFAULT 'Untitled Project';