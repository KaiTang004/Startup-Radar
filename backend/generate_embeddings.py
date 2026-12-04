import os
from dotenv import load_dotenv
from supabase import create_client
from sentence_transformers import SentenceTransformer

load_dotenv()

supabase = create_client(
    os.getenv("SUPABASE_URL"),
    os.getenv("SUPABASE_SERVICE_ROLE_KEY")
)

model = SentenceTransformer("all-MiniLM-L6-v2")

startups = supabase.table("startup").select(
    "startup_id, name, description"
).execute().data

for startup in startups:
    description = startup["description"] or ""
    text = startup["name"] + " " + description

    embedding = model.encode(text).tolist()

    supabase.table("startup").update({
        "embedding": embedding
    }).eq("startup_id", startup["startup_id"]).execute()

    print("Updated:", startup["name"])

print("Finished generating embeddings!")