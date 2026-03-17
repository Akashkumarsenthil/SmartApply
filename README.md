<p align="center">
  <img src="https://img.shields.io/badge/NVIDIA-Nemotron-76B900?style=for-the-badge&logo=nvidia&logoColor=white" alt="NVIDIA Nemotron" />
  <img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" alt="Tailwind" />
  <img src="https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white" alt="SQLite" />
</p>

<h1 align="center">SmartApply</h1>
<p align="center"><strong>AI-powered job application assistant for people who've never written a resume.</strong></p>
<p align="center">
  Built with 5 NVIDIA Nemotron agents at the <a href="https://shortest-live.vercel.app/">Agents for Impact Hackathon</a> (March 2026)
</p>

---

## The Problem

Millions of workers — truck drivers, caregivers, house cleaners, cooks — are locked out of better opportunities because they've **never written a resume**, don't know how to **search for jobs**, and have never **prepared for an interview**. Job applications are overwhelming: they ask for cover letters, skills summaries, disability/ethnicity disclosures, and more. Most people give up before they start.

## The Solution

**SmartApply** is a guided, step-by-step wizard that turns a single sentence like:

> *"I drive delivery trucks in San Jose, been doing it for 5 years"*

...into a **complete set of tailored job applications** — automatically. No resume writing. No job searching. No form filling. 5 NVIDIA Nemotron AI agents handle everything.

---

## How It Works

```
Step 1: About You       → Type a sentence, AI extracts your full profile
Step 2: Your Details    → Fill in common application fields (disability, ethnicity, etc.)
Step 3: Pick Jobs       → Browse AI-found job matches, select the ones you want
Step 4: Your Resume     → AI generates an editable resume tailored to your picks
Step 5: Apply           → Pre-filled applications + cover letters, one-click submit
Step 6: History         → Track every application in your personal dashboard
```

Each "Submit" saves the application to a local database and sends a simulated email confirmation for tracking.

---

## NVIDIA Nemotron Integration

This project uses **5 specialized Nemotron agents**, each leveraging different AI capabilities:

| # | Agent | Nemotron Capability | What It Does |
|---|-------|--------------------|----|
| 1 | **Profile Agent** | Function Calling | Extracts structured data (name, skills, location, experience) from casual text |
| 2 | **Job Scout Agent** | ReAct + Tool Use + Function Calling | Autonomously searches the web for matching jobs, returns structured results |
| 3 | **Resume Agent** | Function Calling (Structured Output) | Generates a professional, ATS-friendly resume with editable sections |
| 4 | **Cover Letter Agent** | Multi-Step Reasoning | Writes a personalized cover letter tailored to each specific job |
| 5 | **Form Fill Agent** | Function Calling | Auto-fills application form fields (skills, fit summary, availability) |

All agents run on **NVIDIA Nemotron** via the free [build.nvidia.com](https://build.nvidia.com) serverless API.

---

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                    Next.js Frontend (Wizard)                  │
│  Step 1 → Step 2 → Step 3 → Step 4 → Step 5 → Step 6       │
└──────────┬───────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────────────────────────────────────────────┐
│                     FastAPI Backend                           │
│                                                              │
│  POST /api/profile         → Profile Agent                   │
│  POST /api/jobs            → Job Scout Agent (+ web search)  │
│  POST /api/resume          → Resume Agent                    │
│  POST /api/cover-letter    → Cover Letter Agent              │
│  POST /api/fill-application → Form Fill Agent                │
│  POST /api/submit          → Save to SQLite + email preview  │
│  GET  /api/applications    → Application history             │
│                                                              │
│  All agents → NVIDIA Nemotron API (build.nvidia.com)         │
└──────────────────────────────────────────────────────────────┘
           │
           ▼
┌──────────────────────┐
│  SQLite Database     │
│  (application history│
│   + tracking)        │
└──────────────────────┘
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Next.js 16, React 19, Tailwind CSS 4, TypeScript |
| **Backend** | FastAPI, Python 3.13, Pydantic |
| **AI** | NVIDIA Nemotron (llama-3.1-nemotron-nano-8b-v1) via OpenAI-compatible API |
| **Database** | SQLite (zero-config, file-based) |
| **Search** | Tavily API (optional, for real-time job search) |

---

## Quick Start

### Prerequisites

- Python 3.11+ and Node.js 18+
- An NVIDIA API key (free) from [build.nvidia.com](https://build.nvidia.com)

### 1. Clone & Setup Backend

```bash
git clone https://github.com/Akashkumarsenthil/smartapply-ai.git
cd smartapply-ai/backend

python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Create .env with your API key
cp .env.example .env
# Edit .env → add your NVIDIA_API_KEY

python run.py   # Starts on http://localhost:8080
```

### 2. Setup Frontend

```bash
cd frontend
npm install
npm run dev     # Starts on http://localhost:3000
```

### 3. Open http://localhost:3000 and try it!

---

## Environment Variables

Create `backend/.env` from `backend/.env.example`:

```env
# Required — get yours free at build.nvidia.com
NVIDIA_API_KEY=nvapi-your-key-here

# Optional — for real-time job search
TAVILY_API_KEY=tvly-your-key-here

# Model (default works great)
NVIDIA_MODEL=nvidia/llama-3.1-nemotron-nano-8b-v1
```

---

## Project Structure

```
smartapply-ai/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI endpoints (7 routes)
│   │   ├── nemotron.py          # NVIDIA API wrapper
│   │   ├── config.py            # Environment config
│   │   ├── database.py          # SQLite operations
│   │   ├── agents/
│   │   │   └── smart_apply.py   # 5 Nemotron agents
│   │   └── tools/
│   │       ├── profile_extractor.py  # Profile function-calling schema
│   │       ├── job_schema.py         # Job/Resume/CoverLetter schemas
│   │       └── search.py             # Web search tool (Tavily)
│   ├── run.py                   # Dev server entry point
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/app/
│   │   ├── page.tsx             # 6-step wizard UI
│   │   ├── layout.tsx
│   │   └── globals.css
│   └── package.json
└── README.md
```

---

## What Judges Should Look For

- **5 distinct Nemotron agents** — not just a chatbot, but specialized agents with different capabilities
- **Function calling** — structured data extraction (Profile, Resume, Jobs, Form Fill)
- **ReAct pattern** — Job Scout reasons about what to search, calls tools, observes results
- **Real-world impact** — designed for people who are excluded from the job market
- **Multi-step agentic workflow** — agents build on each other's output
- **Full application lifecycle** — from profile intake to application submission to email tracking

---

## Hackathon

Built in 2 hours at the **NVIDIA Agents for Impact Hackathon** (March 16, 2026) at SJSU.

<p align="center">
  <strong>Powered by NVIDIA Nemotron</strong>
</p>
