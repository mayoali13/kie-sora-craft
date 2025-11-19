-- Drop incorrect trigger if it exists (update_project_timestamp should not be on pricing_plans)
DROP TRIGGER IF EXISTS update_project_timestamp ON public.pricing_plans;

-- Add correct trigger to update the updated_at column
DROP TRIGGER IF EXISTS update_pricing_plans_updated_at ON public.pricing_plans;
CREATE TRIGGER update_pricing_plans_updated_at
  BEFORE UPDATE ON public.pricing_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();