CREATE OR REPLACE FUNCTION public.radar_update_startup(
    p_startup_id uuid,
    p_name text,
    p_description text DEFAULT NULL,
    p_location text DEFAULT NULL,
    p_funding_round text DEFAULT NULL,
    p_website text DEFAULT NULL,
    p_industry_ids uuid[] DEFAULT NULL
)
RETURNS public.startup
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $$
DECLARE
    updated public.startup;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'You must be logged in'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM public.startup_founder sf
        WHERE sf.startup_id = p_startup_id AND sf.founder_id = auth.uid()
    ) THEN
        RAISE EXCEPTION 'Only a founder of this startup can edit it'
            USING ERRCODE = 'insufficient_privilege';
    END IF;

    IF p_name IS NULL OR btrim(p_name) = '' THEN
        RAISE EXCEPTION 'Startup name is required'
            USING ERRCODE = 'invalid_parameter_value';
    END IF;

    UPDATE public.startup
    SET
        name = btrim(p_name),
        description = NULLIF(btrim(p_description), ''),
        location = NULLIF(btrim(p_location), ''),
        funding_round = NULLIF(btrim(p_funding_round), ''),
        website = NULLIF(btrim(p_website), '')
    WHERE startup_id = p_startup_id
    RETURNING * INTO updated;

    IF updated.startup_id IS NULL THEN
        RAISE EXCEPTION 'Startup not found'
            USING ERRCODE = 'no_data_found';
    END IF;

    DELETE FROM public.startup_industry WHERE startup_id = p_startup_id;

    IF p_industry_ids IS NOT NULL AND array_length(p_industry_ids, 1) IS NOT NULL THEN
        INSERT INTO public.startup_industry (startup_id, industry_id)
        SELECT p_startup_id, unnest(p_industry_ids);
    END IF;

    RETURN updated;
END;
$$;

REVOKE ALL ON FUNCTION public.radar_update_startup(uuid, text, text, text, text, text, uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.radar_update_startup(uuid, text, text, text, text, text, uuid[]) TO authenticated;