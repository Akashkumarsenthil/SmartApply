"""Tool schema for structured profile extraction via Nemotron function calling."""

EXTRACT_PROFILE_SCHEMA = {
    "type": "function",
    "function": {
        "name": "extract_profile",
        "description": "Extract a structured job seeker profile from the user's free-text description.",
        "parameters": {
            "type": "object",
            "properties": {
                "name": {
                    "type": "string",
                    "description": "Person's name if mentioned, otherwise 'Not provided'.",
                },
                "current_role": {
                    "type": "string",
                    "description": "Their current or most recent job title / role.",
                },
                "years_experience": {
                    "type": "integer",
                    "description": "Approximate years of work experience.",
                },
                "skills": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "List of skills, certifications, and abilities extracted from the description.",
                },
                "location": {
                    "type": "string",
                    "description": "City/area where they are looking for work.",
                },
                "desired_role": {
                    "type": "string",
                    "description": "The type of job they want (may be same as current role if not specified).",
                },
                "education": {
                    "type": "string",
                    "description": "Education level if mentioned, otherwise 'Not specified'.",
                },
                "languages": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": "Languages spoken.",
                },
                "summary": {
                    "type": "string",
                    "description": "A 2-sentence professional summary of this person.",
                },
            },
            "required": ["current_role", "skills", "location", "desired_role", "summary"],
        },
    },
}
