-- Increase file size limit for video-source-images bucket to 100MB
-- Videos are typically larger than images, especially combined videos
UPDATE storage.buckets
SET file_size_limit = 104857600  -- 100MB in bytes
WHERE id = 'video-source-images';