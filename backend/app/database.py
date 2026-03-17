"""SQLite database for tracking submitted job applications."""

import sqlite3
import json
import os
from datetime import datetime, timezone

DB_PATH = os.path.join(os.path.dirname(__file__), "..", "smartapply.db")


def _get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Create the applications table if it doesn't exist."""
    conn = _get_conn()
    conn.execute("""
        CREATE TABLE IF NOT EXISTS applications (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            submitted_at TEXT NOT NULL,
            applicant_name TEXT NOT NULL,
            job_title TEXT NOT NULL,
            company TEXT NOT NULL,
            location TEXT NOT NULL,
            salary TEXT,
            cover_letter TEXT,
            filled_form TEXT,
            app_details TEXT,
            status TEXT DEFAULT 'submitted',
            email_sent_to TEXT
        )
    """)
    conn.commit()
    conn.close()


def save_application(
    applicant_name: str,
    job_title: str,
    company: str,
    location: str,
    salary: str,
    cover_letter: dict,
    filled_form: dict,
    app_details: dict,
    email: str,
) -> dict:
    """Insert an application and return the record."""
    conn = _get_conn()
    now = datetime.now(timezone.utc).isoformat()
    cursor = conn.execute(
        """INSERT INTO applications
           (submitted_at, applicant_name, job_title, company, location, salary,
            cover_letter, filled_form, app_details, email_sent_to)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        (
            now,
            applicant_name,
            job_title,
            company,
            location,
            salary,
            json.dumps(cover_letter),
            json.dumps(filled_form),
            json.dumps(app_details),
            email,
        ),
    )
    conn.commit()
    app_id = cursor.lastrowid
    conn.close()
    return {
        "id": app_id,
        "submitted_at": now,
        "applicant_name": applicant_name,
        "job_title": job_title,
        "company": company,
        "location": location,
        "salary": salary,
        "status": "submitted",
        "email_sent_to": email,
    }


def get_all_applications() -> list[dict]:
    """Return all applications, newest first."""
    conn = _get_conn()
    rows = conn.execute(
        "SELECT * FROM applications ORDER BY submitted_at DESC"
    ).fetchall()
    conn.close()
    results = []
    for row in rows:
        r = dict(row)
        for key in ("cover_letter", "filled_form", "app_details"):
            if r.get(key):
                try:
                    r[key] = json.loads(r[key])
                except (json.JSONDecodeError, TypeError):
                    pass
        results.append(r)
    return results


def get_application_count() -> int:
    conn = _get_conn()
    count = conn.execute("SELECT COUNT(*) FROM applications").fetchone()[0]
    conn.close()
    return count
