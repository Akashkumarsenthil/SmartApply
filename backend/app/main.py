"""SmartApply — Step-by-step AI Job Coach API powered by NVIDIA Nemotron."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.agents.smart_apply import (
    run_profile_agent,
    run_job_scout_agent,
    run_resume_agent,
    run_cover_letter_agent,
    run_form_fill_agent,
)
from app.database import init_db, save_application, get_all_applications, get_application_count


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yield

app = FastAPI(title="SmartApply API", version="0.3.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Request / Response models ───────────────────────────────────────────────

class ProfileRequest(BaseModel):
    description: str


class JobsRequest(BaseModel):
    profile: dict


class ResumeRequest(BaseModel):
    profile: dict
    selected_jobs: list[dict]


class CoverLetterRequest(BaseModel):
    profile: dict
    job: dict
    resume: dict


class FormFillRequest(BaseModel):
    profile: dict
    job: dict
    app_details: dict = {}


class SubmitRequest(BaseModel):
    applicant_name: str
    email: str
    job: dict
    cover_letter: dict
    filled_form: dict
    app_details: dict = {}


# ── Endpoints ───────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    count = get_application_count()
    return {"status": "ok", "service": "SmartApply", "version": "0.3.0", "applications_submitted": count}


@app.post("/api/profile")
async def extract_profile(req: ProfileRequest):
    try:
        profile = await run_profile_agent(req.description)
        return {"profile": profile}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/jobs")
async def find_jobs(req: JobsRequest):
    try:
        jobs = await run_job_scout_agent(req.profile)
        return {"jobs": jobs}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/resume")
async def generate_resume(req: ResumeRequest):
    try:
        resume = await run_resume_agent(req.profile, req.selected_jobs)
        return {"resume": resume}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/cover-letter")
async def generate_cover_letter(req: CoverLetterRequest):
    try:
        letter = await run_cover_letter_agent(req.profile, req.job, req.resume)
        return {"cover_letter": letter}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/fill-application")
async def fill_application(req: FormFillRequest):
    try:
        filled = await run_form_fill_agent(req.profile, req.job, req.app_details)
        return {"application": filled}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/submit")
async def submit_application(req: SubmitRequest):
    """Save application to DB and return a simulated email confirmation."""
    try:
        record = save_application(
            applicant_name=req.applicant_name,
            job_title=req.job.get("title", "Unknown"),
            company=req.job.get("company", "Unknown"),
            location=req.job.get("location", ""),
            salary=req.job.get("salary", ""),
            cover_letter=req.cover_letter,
            filled_form=req.filled_form,
            app_details=req.app_details,
            email=req.email,
        )

        now = datetime.now(timezone.utc).strftime("%B %d, %Y at %I:%M %p UTC")
        email_preview = {
            "to": req.email,
            "subject": f"SmartApply: Application Submitted — {req.job.get('title')} at {req.job.get('company')}",
            "body": (
                f"Hi {req.applicant_name},\n\n"
                f"Your application has been submitted successfully!\n\n"
                f"Job: {req.job.get('title')}\n"
                f"Company: {req.job.get('company')}\n"
                f"Location: {req.job.get('location')}\n"
                f"Salary: {req.job.get('salary', 'Not specified')}\n\n"
                f"Submitted on: {now}\n"
                f"Application ID: #{record['id']}\n\n"
                f"You can track all your applications in the SmartApply dashboard.\n\n"
                f"Good luck!\n"
                f"— SmartApply (powered by NVIDIA Nemotron)"
            ),
        }

        return {
            "application": record,
            "email_preview": email_preview,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/applications")
async def list_applications():
    """Return all submitted applications for the history view."""
    try:
        apps = get_all_applications()
        return {"applications": apps, "total": len(apps)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
