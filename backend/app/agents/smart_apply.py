"""
SmartApply — Independent agents callable per-step.

Each agent is a standalone async function that can be called from its own API endpoint.
All agents use NVIDIA Nemotron with function calling for structured output.
"""

import json
import logging

from app.nemotron import chat_completion
from app.tools.profile_extractor import EXTRACT_PROFILE_SCHEMA
from app.tools.search import TOOL_SCHEMA as SEARCH_SCHEMA, TOOL_MAP as SEARCH_TOOLS
from app.tools.job_schema import (
    RETURN_JOBS_SCHEMA,
    RETURN_RESUME_SCHEMA,
    RETURN_COVER_LETTER_SCHEMA,
    RETURN_FILLED_APPLICATION_SCHEMA,
)

logger = logging.getLogger("smartapply")
logging.basicConfig(level=logging.INFO)

# ── Agent 1: Profile Extractor (Nemotron function calling) ──────────────────

PROFILE_SYSTEM = """\
You are a Profile Extraction Agent. Your ONLY job is to read the user's \
free-text description of themselves and call the extract_profile function \
with structured data. Be generous — infer reasonable skills from their \
job description even if not explicitly stated. For example, a truck driver \
likely has: CDL license, route planning, time management, safety compliance, \
vehicle inspection, customer service. Always call the function."""


async def run_profile_agent(user_input: str) -> dict:
    """Extract structured profile from casual user text via function calling."""
    logger.info("Profile Agent started")
    messages = [
        {"role": "system", "content": PROFILE_SYSTEM},
        {"role": "user", "content": user_input},
    ]
    response = await chat_completion(
        messages=messages,
        tools=[EXTRACT_PROFILE_SCHEMA],
        temperature=0.3,
    )
    choice = response.choices[0].message
    logger.info("Profile Agent done")

    if choice.tool_calls:
        return json.loads(choice.tool_calls[0].function.arguments)

    return {
        "current_role": "Not extracted",
        "skills": [],
        "location": "Not specified",
        "desired_role": "Not specified",
        "summary": choice.content or user_input,
    }


# ── Agent 2: Job Scout (ReAct + web search → structured JSON) ──────────────

JOB_SCOUT_SYSTEM = """\
You are a Job Scout Agent. Given a job seeker's profile, find relevant jobs.

Steps:
1. Use web_search to find jobs matching their skills, role, and location.
2. Once you have enough results, call return_jobs with a structured list of 4-6 jobs.

Each job must have: title, company, location, salary estimate, match_score (1-100), \
match_reasons (2-3 bullet points), and a brief description.
Be specific with real company names and realistic salary ranges for their area.
Always end by calling return_jobs."""


async def run_job_scout_agent(profile: dict) -> list[dict]:
    """Find matching jobs. Returns a list of structured job dicts."""
    logger.info("Job Scout Agent started")
    profile_text = json.dumps(profile, indent=2)
    messages = [
        {"role": "system", "content": JOB_SCOUT_SYSTEM},
        {"role": "user", "content": f"Find jobs for this person:\n\n{profile_text}"},
    ]

    tools = [SEARCH_SCHEMA, RETURN_JOBS_SCHEMA]
    steps = []

    for _ in range(4):
        response = await chat_completion(messages=messages, tools=tools, temperature=0.4)
        choice = response.choices[0].message

        if not choice.tool_calls:
            break

        messages.append(choice.model_dump())
        for tc in choice.tool_calls:
            fn_name = tc.function.name
            fn_args = json.loads(tc.function.arguments)

            if fn_name == "return_jobs":
                logger.info("Job Scout Agent done (structured)")
                return fn_args.get("jobs", [])

            if fn_name in SEARCH_TOOLS:
                result = await SEARCH_TOOLS[fn_name](**fn_args)
            else:
                result = f"Unknown tool: {fn_name}"

            steps.append({"tool": fn_name, "args": fn_args})
            messages.append({"role": "tool", "tool_call_id": tc.id, "content": str(result)[:2000]})

    logger.info("Job Scout Agent done (fallback)")
    return _fallback_jobs(profile)


def _fallback_jobs(profile: dict) -> list[dict]:
    """Fallback sample jobs if the agent doesn't produce structured output."""
    role = profile.get("desired_role", profile.get("current_role", "Worker"))
    location = profile.get("location", "San Jose, CA")
    return [
        {
            "title": f"Senior {role}",
            "company": "FedEx Freight",
            "location": location,
            "salary": "$28-35/hr",
            "job_type": "Full-time",
            "match_score": 92,
            "match_reasons": ["Directly matches your experience", "Great benefits package", "Local to your area"],
            "url": "",
            "description": f"Looking for experienced {role.lower()} to join our growing team.",
        },
        {
            "title": role,
            "company": "Amazon",
            "location": location,
            "salary": "$22-28/hr",
            "job_type": "Full-time",
            "match_score": 85,
            "match_reasons": ["Competitive pay", "Flexible scheduling", "Career growth opportunities"],
            "url": "",
            "description": f"Join Amazon as a {role.lower()} with excellent benefits.",
        },
        {
            "title": f"{role} Lead",
            "company": "UPS",
            "location": location,
            "salary": "$30-38/hr",
            "job_type": "Full-time",
            "match_score": 88,
            "match_reasons": ["Higher pay than current role", "Union benefits", "Matches your years of experience"],
            "url": "",
            "description": f"UPS is seeking an experienced {role.lower()} lead.",
        },
        {
            "title": role,
            "company": "Sysco",
            "location": location,
            "salary": "$25-32/hr",
            "job_type": "Full-time",
            "match_score": 80,
            "match_reasons": ["Stable company", "Good work-life balance", "Skills match"],
            "url": "",
            "description": f"Sysco needs reliable {role.lower()}s for local routes.",
        },
    ]


# ── Agent 3: Resume Writer (structured JSON output) ────────────────────────

RESUME_SYSTEM = """\
You are a Professional Resume Writer Agent. Create an ATS-friendly resume \
for someone who may have never written one before.

You MUST call the return_resume function with structured data:
- name: their name or "Your Name"
- contact: placeholder contact line
- summary: 3-4 sentence professional summary
- skills: list of skills and certifications
- experience: array of job entries with title, company, duration, and bullet points
- education: education text

Use action verbs, quantify results where possible. Make their experience shine.
Always call return_resume."""


async def run_resume_agent(profile: dict, selected_jobs: list[dict]) -> dict:
    """Generate a structured resume. Returns dict with resume sections."""
    logger.info("Resume Agent started")
    jobs_text = "\n".join(f"- {j['title']} at {j['company']}" for j in selected_jobs)
    messages = [
        {"role": "system", "content": RESUME_SYSTEM},
        {
            "role": "user",
            "content": (
                f"Create a resume for:\n{json.dumps(profile, indent=2)}\n\n"
                f"Target jobs:\n{jobs_text}"
            ),
        },
    ]
    response = await chat_completion(
        messages=messages, tools=[RETURN_RESUME_SCHEMA], temperature=0.5, max_tokens=2048
    )
    choice = response.choices[0].message
    logger.info("Resume Agent done")

    if choice.tool_calls:
        return json.loads(choice.tool_calls[0].function.arguments)

    return {
        "name": profile.get("name", "Your Name"),
        "contact": f"{profile.get('location', 'Your City')} | your.email@email.com | (555) 000-0000",
        "summary": profile.get("summary", "Experienced professional seeking new opportunities."),
        "skills": profile.get("skills", []),
        "experience": [
            {
                "title": profile.get("current_role", "Professional"),
                "company": "Previous Employer",
                "duration": f"{profile.get('years_experience', 'Several')} years",
                "bullets": ["Demonstrated strong work ethic and reliability", "Consistently met performance targets"],
            }
        ],
        "education": profile.get("education", "High School Diploma"),
    }


# ── Agent 4: Cover Letter Writer ───────────────────────────────────────────

COVER_LETTER_SYSTEM = """\
You are a Cover Letter Writer Agent. Write a warm, professional cover letter \
tailored to a specific job. The person may have never written one before — \
keep it simple and genuine.

You MUST call return_cover_letter with: greeting, opening, body, closing, sign_off.
Make it specific to the job and company. Reference their actual experience.
Always call return_cover_letter."""


async def run_cover_letter_agent(profile: dict, job: dict, resume: dict) -> dict:
    """Generate a cover letter tailored to a specific job."""
    logger.info("Cover Letter Agent started")
    messages = [
        {"role": "system", "content": COVER_LETTER_SYSTEM},
        {
            "role": "user",
            "content": (
                f"Write a cover letter for:\n"
                f"Person: {json.dumps(profile, indent=2)}\n"
                f"Job: {job.get('title')} at {job.get('company')} in {job.get('location')}\n"
                f"Job description: {job.get('description', '')}\n"
                f"Their skills: {', '.join(resume.get('skills', []))}"
            ),
        },
    ]
    response = await chat_completion(
        messages=messages, tools=[RETURN_COVER_LETTER_SCHEMA], temperature=0.6, max_tokens=1024
    )
    choice = response.choices[0].message
    logger.info("Cover Letter Agent done")

    if choice.tool_calls:
        return json.loads(choice.tool_calls[0].function.arguments)

    content = choice.content or ""
    return {
        "greeting": "Dear Hiring Manager,",
        "opening": content[:200] if content else "I am writing to express my interest in this position.",
        "body": content[200:600] if len(content) > 200 else "I bring relevant experience and skills to this role.",
        "closing": "I look forward to the opportunity to discuss how I can contribute to your team.",
        "sign_off": f"Sincerely,\n{profile.get('name', 'Your Name')}",
    }


# ── Agent 5: Application Form Filler (function calling) ────────────────────

FORM_FILL_SYSTEM = """\
You are an Application Form Fill Agent. Given a person's profile, a job listing, \
and their application details, fill out a job application form.

You MUST call return_filled_application with all the form fields populated.
Use realistic placeholder values for any missing info (e.g. email, phone).
Always call return_filled_application."""


async def run_form_fill_agent(profile: dict, job: dict, app_details: dict) -> dict:
    """Auto-fill a job application form. Returns dict of filled fields."""
    logger.info("Form Fill Agent started")
    messages = [
        {"role": "system", "content": FORM_FILL_SYSTEM},
        {
            "role": "user",
            "content": (
                f"Fill out the application form for:\n"
                f"Person: {json.dumps(profile, indent=2)}\n"
                f"Job: {job.get('title')} at {job.get('company')}\n"
                f"Job description: {job.get('description', '')}\n"
                f"Additional details: {json.dumps(app_details, indent=2)}"
            ),
        },
    ]
    response = await chat_completion(
        messages=messages, tools=[RETURN_FILLED_APPLICATION_SCHEMA], temperature=0.3, max_tokens=1024
    )
    choice = response.choices[0].message
    logger.info("Form Fill Agent done")

    if choice.tool_calls:
        return json.loads(choice.tool_calls[0].function.arguments)

    return {
        "full_name": profile.get("name", "Your Name"),
        "email": "your.email@email.com",
        "phone": "(555) 000-0000",
        "address": profile.get("location", ""),
        "cover_letter_summary": f"Experienced {profile.get('current_role', 'professional')} seeking this opportunity.",
        "years_experience": str(profile.get("years_experience", "")),
        "relevant_skills": ", ".join(profile.get("skills", [])[:5]),
        "why_good_fit": f"My {profile.get('years_experience', 'several')} years of experience make me well-suited for this role.",
        "availability": "Immediately",
    }
