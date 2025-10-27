-- Update video-source-images bucket to be public
UPDATE storage.buckets 
SET public = true 
WHERE id = 'video-source-images';