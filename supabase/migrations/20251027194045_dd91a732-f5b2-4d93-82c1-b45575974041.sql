-- Add 'combined' to the allowed generation_type values
ALTER TABLE generation_tasks 
DROP CONSTRAINT IF EXISTS generation_tasks_generation_type_check;

ALTER TABLE generation_tasks 
ADD CONSTRAINT generation_tasks_generation_type_check 
CHECK (generation_type = ANY (ARRAY['text'::text, 'image'::text, 'combined'::text]));