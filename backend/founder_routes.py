"""Founder pages and tools."""
from typing import Optional
from uuid import UUID

from fastapi import HTTPException, Depends
from pydantic import BaseModel, ConfigDict, Field, field_validator, HttpUrl

from account_routes import execute
from database import supabase
from job_routes import require_role

class StartupInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=200)
    description: Optional[str] = Field(default=None, max_length=5000)
    location: Optional[str] = Field(default=None, max_length=300)
    funding_round: Optional[str] = Field(default=None, max_length=100)
    website: Optional[str] = Field(default=None, max_length=500)
    industry_ids: list[UUID] = Field(default_factory=list)

    @field_validator("name", "description", "location", "funding_round", "website", mode="before")
    @classmethod
    def trim_fields(cls, value):
        return value.strip() if isinstance(value, str) else value

def register_founder_routes(app, authenticated_account):
    @app.post("/founder/startups", status_code=201)
    def register_startup(body: StartupInput, account=Depends(authenticated_account)):
        client, user = require_role(account, "founder")
        result = execute(
            client.rpc(
                "radar_register_startup",
                {
                    "p_name": body.name,
                    "p_description": body.description,
                    "p_location": body.location,
                    "p_funding_round": body.funding_round,
                    "p_website": body.website,
                    "p_industry_ids": [str(i) for i in body.industry_ids],
                },
            )
        )
        if not result:
            raise HTTPException(503, "Startup was created but nothing was returned.")
        return result[0] if isinstance(result, list) else result
        
    @app.patch("/founder/startups/{startup_id}")
    def update_startup(startup_id: UUID, body: StartupInput, account=Depends(authenticated_account)):
        client, user = require_role(account, "founder")
        result = execute(
            client.rpc(
                "radar_update_startup",
                {
                    "p_startup_id": str(startup_id),
                    "p_name": body.name,
                    "p_description": body.description,
                    "p_location": body.location,
                    "p_funding_round": body.funding_round,
                    "p_website": body.website,
                    "p_industry_ids": [str(i) for i in body.industry_ids],
                },
            )
        )
        if not result:
            raise HTTPException(503, "Startup was updated but nothing was returned.")
        return result[0] if isinstance(result, list) else result

    @app.get("/founders/{user_id}")
    def founder_public_profile(user_id: UUID):
        rows = execute(supabase.table("founder_public_profile").select("*").eq("user_id", str(user_id)))
        if not rows:
            raise HTTPException(404, "Founder profile not found.")
        return rows[0]

    @app.get("/startups/{startup_id}")
    def get_startup(startup_id: UUID):
        rows = execute(
            supabase.table("startup")
            .select("*, startup_industry(industry_id, industry:industry(industry_id, name))")
            .eq("startup_id", str(startup_id))
        )
        if not rows:
            raise HTTPException(404, "Startup not found.")

        startup = rows[0]
        links = execute(
            supabase.table("startup_founder")
            .select("founder_id")
            .eq("startup_id", str(startup_id))
        ) or []

        people = []
        for row in links:
            profiles = execute(
                supabase.table("founder_public_profile")
                .select("user_id, name")
                .eq("user_id", row["founder_id"])
            ) or []
            if profiles:
                people.append(profiles[0])

        startup["startup_founder"] = [{"user": person} for person in people]
        return startup

