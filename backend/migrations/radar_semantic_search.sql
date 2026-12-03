-- Enable pgvector
CREATE EXTENSION IF NOT EXISTS vector
WITH SCHEMA extensions;

-- Add startup embedding column
ALTER TABLE public.startup
ADD COLUMN IF NOT EXISTS embedding extensions.vector(384);

-- Find startups by semantic similarity
CREATE OR REPLACE FUNCTION public.match_startups(
    query_embedding extensions.vector(384),
    match_count integer DEFAULT 10
)
RETURNS TABLE (
    startup_id uuid,
    name text,
    description text,
    similarity double precision
)
LANGUAGE sql
STABLE
SET search_path = public, extensions
AS $$
    SELECT
        s.startup_id,
        s.name,
        s.description,
        1 - (s.embedding <=> query_embedding) AS similarity
    FROM public.startup s
    WHERE s.embedding IS NOT NULL
    ORDER BY s.embedding <=> query_embedding
    LIMIT match_count;
$$;