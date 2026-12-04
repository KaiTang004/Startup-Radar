-- Allow authenticated founders to write the new create-opening columns.
GRANT INSERT (
    founder_id,
    startup_id,
    company_name,
    title,
    description,
    location,
    application_deadline,
    application_url,
    questions,
    status
) ON public.job_opening TO authenticated;

-- Optional but recommended: only allow insert if founder owns the startup.
DROP POLICY IF EXISTS "Founders can create their own jobs" ON public.job_opening;
CREATE POLICY "Founders can create their own jobs"
    ON public.job_opening FOR INSERT TO authenticated
    WITH CHECK (
        founder_id = (SELECT auth.uid())
        AND EXISTS (
            SELECT 1 FROM public."user"
            WHERE user_id = (SELECT auth.uid()) AND account_type = 'founder'
        )
        AND EXISTS (
            SELECT 1 FROM public.startup_founder sf
            WHERE sf.startup_id = job_opening.startup_id
              AND sf.founder_id = (SELECT auth.uid())
        )
    );