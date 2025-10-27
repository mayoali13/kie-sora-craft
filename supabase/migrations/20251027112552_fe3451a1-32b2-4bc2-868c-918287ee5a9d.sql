-- Add support for image-to-video generation
ALTER TABLE generation_tasks 
ADD COLUMN generation_type TEXT DEFAULT 'text' CHECK (generation_type IN ('text', 'image')),
ADD COLUMN source_image_url TEXT;

-- Create storage bucket for source images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'video-source-images',
  'video-source-images',
  false,
  5242880, -- 5MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/jpg']
);

-- RLS policies for video source images bucket
CREATE POLICY "Users can upload their own source images"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'video-source-images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can view their own source images"
ON storage.objects FOR SELECT
USING (
  bucket_id = 'video-source-images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);

CREATE POLICY "Users can delete their own source images"
ON storage.objects FOR DELETE
USING (
  bucket_id = 'video-source-images' AND
  auth.uid()::text = (storage.foldername(name))[1]
);