"""Function calling schemas for structured outputs from Nemotron agents."""

RETURN_JOBS_SCHEMA = {
    "type": "function",
    "function": {
        "name": "return_jobs",
        "description": "Return a structured list of job opportunities found for the user.",
        "parameters": {
            "type": "object",
            "properties": {
                "jobs": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "title": {"type": "string", "description": "Job title"},
                            "company": {"type": "string", "description": "Company name"},
                            "location": {"type": "string", "description": "Job location"},
                            "salary": {"type": "string", "description": "Salary range (e.g. '$25-35/hr')"},
                            "job_type": {"type": "string", "description": "Full-time, Part-time, Contract"},
                            "match_score": {"type": "integer", "description": "How well this job matches the profile, 1-100"},
                            "match_reasons": {
                                "type": "array",
                                "items": {"type": "string"},
                                "description": "2-3 reasons why this is a good match",
                            },
                            "url": {"type": "string", "description": "Application URL if available, otherwise empty string"},
                            "description": {"type": "string", "description": "Brief 1-2 sentence job description"},
                        },
                        "required": ["title", "company", "location", "salary", "match_score", "match_reasons", "description"],
                    },
                    "description": "List of 4-6 matching job opportunities",
                },
            },
            "required": ["jobs"],
        },
    },
}

RETURN_RESUME_SCHEMA = {
    "type": "function",
    "function": {
        "name": "return_resume",
        "description": "Return a structured resume with editable sections.",
        "parameters": {
            "type": "object",
            "properties": {
                "name": {"type": "string", "description": "Full name or 'Your Name'"},
                "contact": {"type": "string", "description": "Contact line: email, phone, location placeholder"},
                "summary": {"type": "string", "description": "3-4 sentence professional summary"},
                "skills": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "List of skills and certifications",
                },
                "experience": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "title": {"type": "string"},
                            "company": {"type": "string"},
                            "duration": {"type": "string"},
                            "bullets": {
                                "type": "array",
                                "items": {"type": "string"},
                                "description": "3-5 achievement bullet points with action verbs",
                            },
                        },
                        "required": ["title", "company", "duration", "bullets"],
                    },
                },
                "education": {"type": "string", "description": "Education section text"},
            },
            "required": ["name", "summary", "skills", "experience", "education"],
        },
    },
}

RETURN_COVER_LETTER_SCHEMA = {
    "type": "function",
    "function": {
        "name": "return_cover_letter",
        "description": "Return a tailored cover letter for a specific job.",
        "parameters": {
            "type": "object",
            "properties": {
                "greeting": {"type": "string", "description": "Opening greeting"},
                "opening": {"type": "string", "description": "Opening paragraph - why you're applying"},
                "body": {"type": "string", "description": "Body paragraph - your relevant experience and skills"},
                "closing": {"type": "string", "description": "Closing paragraph - enthusiasm and call to action"},
                "sign_off": {"type": "string", "description": "Sign off line"},
            },
            "required": ["greeting", "opening", "body", "closing", "sign_off"],
        },
    },
}

RETURN_FILLED_APPLICATION_SCHEMA = {
    "type": "function",
    "function": {
        "name": "return_filled_application",
        "description": "Return a pre-filled job application form.",
        "parameters": {
            "type": "object",
            "properties": {
                "full_name": {"type": "string"},
                "email": {"type": "string"},
                "phone": {"type": "string"},
                "address": {"type": "string"},
                "cover_letter_summary": {"type": "string", "description": "2-3 sentence cover letter summary for the quick-apply field"},
                "years_experience": {"type": "string"},
                "relevant_skills": {"type": "string", "description": "Comma-separated relevant skills for this specific job"},
                "why_good_fit": {"type": "string", "description": "1-2 sentences on why you're a good fit for this role"},
                "availability": {"type": "string", "description": "When can you start"},
            },
            "required": ["full_name", "cover_letter_summary", "relevant_skills", "why_good_fit"],
        },
    },
}
