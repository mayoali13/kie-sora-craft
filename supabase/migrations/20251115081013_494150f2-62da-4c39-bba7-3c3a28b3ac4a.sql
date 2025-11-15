-- Allow admins to view all generation tasks
CREATE POLICY "Admins can view all generation tasks"
ON public.generation_tasks
FOR SELECT
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));