"use client";

import { useState, useRef, useEffect, useCallback } from "react";

const API = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

// ── Types ──────────────────────────────────────────────────────────────────

interface Profile {
  name?: string;
  current_role?: string;
  years_experience?: number;
  skills?: string[];
  location?: string;
  desired_role?: string;
  education?: string;
  languages?: string[];
  summary?: string;
}

interface Job {
  title: string;
  company: string;
  location: string;
  salary: string;
  job_type?: string;
  match_score: number;
  match_reasons: string[];
  url?: string;
  description: string;
}

interface ResumeData {
  name: string;
  contact?: string;
  summary: string;
  skills: string[];
  experience: Array<{ title: string; company: string; duration: string; bullets: string[] }>;
  education: string;
}

interface CoverLetter {
  greeting: string;
  opening: string;
  body: string;
  closing: string;
  sign_off: string;
}

interface AppDetails {
  disability: string;
  ethnicity: string;
  gender: string;
  veteran: string;
  work_auth: string;
  relocate: string;
  salary_range: string;
}

interface FilledApp {
  full_name: string;
  email?: string;
  phone?: string;
  address?: string;
  cover_letter_summary: string;
  relevant_skills: string;
  why_good_fit: string;
  years_experience?: string;
  availability?: string;
}

interface EmailPreview {
  to: string;
  subject: string;
  body: string;
}

interface HistoryApp {
  id: number;
  submitted_at: string;
  applicant_name: string;
  job_title: string;
  company: string;
  location: string;
  salary: string;
  status: string;
  email_sent_to: string;
}

type Step = 1 | 2 | 3 | 4 | 5 | 6;

const STEPS: { num: Step; label: string }[] = [
  { num: 1, label: "About You" },
  { num: 2, label: "Details" },
  { num: 3, label: "Pick Jobs" },
  { num: 4, label: "Resume" },
  { num: 5, label: "Apply" },
  { num: 6, label: "History" },
];

const EXAMPLES = [
  "I drive delivery trucks in San Jose, 5 years, CDL license.",
  "House cleaner in the Bay Area, 3 years. English and Spanish.",
  "Line cook in San Francisco, 4 years. Want a bigger kitchen.",
  "Caregiver in Oakland, 6 years, CPR certified. Need benefits.",
];

// ── Main Component ─────────────────────────────────────────────────────────

export default function Home() {
  const [step, setStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");

  // Step 1
  const [freeText, setFreeText] = useState("");
  const [profile, setProfile] = useState<Profile>({
    name: "", current_role: "", years_experience: 0, skills: [],
    location: "", desired_role: "", education: "", languages: [], summary: "",
  });
  const [skillInput, setSkillInput] = useState("");

  // Step 2
  const [appDetails, setAppDetails] = useState<AppDetails>({
    disability: "Prefer not to say", ethnicity: "Prefer not to say",
    gender: "Prefer not to say", veteran: "No", work_auth: "Yes",
    relocate: "No", salary_range: "",
  });

  // Step 3
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selectedJobs, setSelectedJobs] = useState<Set<number>>(new Set());

  // Step 4
  const [resume, setResume] = useState<ResumeData | null>(null);

  // Step 5
  const [coverLetters, setCoverLetters] = useState<Record<number, CoverLetter>>({});
  const [filledApps, setFilledApps] = useState<Record<number, FilledApp>>({});
  const [submitted, setSubmitted] = useState<Set<number>>(new Set());
  const [submitting, setSubmitting] = useState<number | null>(null);

  // Email confirmation modal
  const [emailModal, setEmailModal] = useState<EmailPreview | null>(null);

  // Step 6: History
  const [history, setHistory] = useState<HistoryApp[]>([]);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // ── API Helpers ──────────────────────────────────────────────────────────

  async function autoFillProfile() {
    if (!freeText.trim()) return;
    setLoading(true);
    setLoadingMsg("AI is reading your description...");
    try {
      const res = await fetch(`${API}/api/profile`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: freeText }),
      });
      const data = await res.json();
      if (data.profile) setProfile({ ...profile, ...data.profile });
    } catch { /* keep current */ }
    setLoading(false);
  }

  async function fetchJobs() {
    setLoading(true);
    setLoadingMsg("Searching for matching jobs...");
    try {
      const res = await fetch(`${API}/api/jobs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile }),
      });
      const data = await res.json();
      setJobs(data.jobs || []);
    } catch { setJobs([]); }
    setLoading(false);
  }

  async function fetchResume() {
    const selJobs = Array.from(selectedJobs).map((i) => jobs[i]);
    setLoading(true);
    setLoadingMsg("Writing your resume...");
    try {
      const res = await fetch(`${API}/api/resume`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile, selected_jobs: selJobs }),
      });
      const data = await res.json();
      setResume(data.resume || null);
    } catch { /* keep null */ }
    setLoading(false);
  }

  async function fetchApplications() {
    const selJobs = Array.from(selectedJobs).map((i) => jobs[i]);
    setLoading(true);
    setLoadingMsg("Preparing your applications...");
    try {
      const promises = selJobs.map(async (job, idx) => {
        const [clRes, appRes] = await Promise.all([
          fetch(`${API}/api/cover-letter`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ profile, job, resume: resume || {} }),
          }),
          fetch(`${API}/api/fill-application`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ profile, job, app_details: appDetails }),
          }),
        ]);
        const clData = await clRes.json();
        const appData = await appRes.json();
        return { idx, coverLetter: clData.cover_letter, filledApp: appData.application };
      });
      const results = await Promise.all(promises);
      const cls: Record<number, CoverLetter> = {};
      const apps: Record<number, FilledApp> = {};
      results.forEach((r) => {
        cls[r.idx] = r.coverLetter;
        apps[r.idx] = r.filledApp;
      });
      setCoverLetters(cls);
      setFilledApps(apps);
    } catch { /* fallback */ }
    setLoading(false);
  }

  async function submitApplication(cardIdx: number, jobIdx: number) {
    const job = jobs[jobIdx];
    const cl = coverLetters[cardIdx] || {};
    const fa = filledApps[cardIdx] || {};
    setSubmitting(cardIdx);

    try {
      const res = await fetch(`${API}/api/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          applicant_name: fa.full_name || profile.name || "Applicant",
          email: fa.email || "your.email@email.com",
          job,
          cover_letter: cl,
          filled_form: fa,
          app_details: appDetails,
        }),
      });
      const data = await res.json();
      setSubmitted(new Set([...submitted, cardIdx]));
      if (data.email_preview) {
        setEmailModal(data.email_preview);
      }
    } catch { /* still mark as submitted locally */ 
      setSubmitted(new Set([...submitted, cardIdx]));
    }
    setSubmitting(null);
  }

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch(`${API}/api/applications`);
      const data = await res.json();
      setHistory(data.applications || []);
    } catch { setHistory([]); }
  }, []);

  // ── Navigation ───────────────────────────────────────────────────────────

  async function goNext() {
    if (step === 2) await fetchJobs();
    if (step === 3) await fetchResume();
    if (step === 4) await fetchApplications();
    if (step === 5) { await fetchHistory(); }
    setStep((s) => Math.min(s + 1, 6) as Step);
  }

  function goBack() {
    setStep((s) => Math.max(s - 1, 1) as Step);
  }

  function addSkill() {
    if (!skillInput.trim()) return;
    setProfile({ ...profile, skills: [...(profile.skills || []), skillInput.trim()] });
    setSkillInput("");
  }

  function removeSkill(idx: number) {
    setProfile({ ...profile, skills: (profile.skills || []).filter((_, i) => i !== idx) });
  }

  function toggleJob(idx: number) {
    const next = new Set(selectedJobs);
    next.has(idx) ? next.delete(idx) : next.add(idx);
    setSelectedJobs(next);
  }

  // Auto-fetch history when entering step 6
  useEffect(() => {
    if (step === 6) fetchHistory();
  }, [step, fetchHistory]);

  // ── Loading Overlay ──────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center font-[family-name:var(--font-geist-sans)]">
        <div className="text-center animate-fade-up">
          <div className="mx-auto mb-4 h-12 w-12 rounded-full border-2 border-nvidia/30 border-t-nvidia animate-spin-slow" />
          <p className="text-sm font-medium">{loadingMsg}</p>
          <p className="text-xs text-muted mt-1">NVIDIA Nemotron is working...</p>
        </div>
      </div>
    );
  }

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="min-h-screen font-[family-name:var(--font-geist-sans)] flex flex-col">
      {/* Email Confirmation Modal */}
      {emailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setEmailModal(null)}>
          <div className="w-full max-w-lg rounded-2xl border border-border bg-surface p-6 animate-fade-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center gap-2 mb-4">
              <span className="text-2xl">📧</span>
              <h3 className="text-sm font-bold">Email Confirmation Sent</h3>
            </div>
            <div className="rounded-lg bg-background border border-border p-4 space-y-2 text-xs">
              <div className="flex gap-2">
                <span className="text-muted shrink-0">To:</span>
                <span>{emailModal.to}</span>
              </div>
              <div className="flex gap-2">
                <span className="text-muted shrink-0">Subject:</span>
                <span className="font-medium">{emailModal.subject}</span>
              </div>
              <hr className="border-border" />
              <pre className="whitespace-pre-wrap text-foreground/80 leading-relaxed font-[family-name:var(--font-geist-sans)]">
                {emailModal.body}
              </pre>
            </div>
            <button onClick={() => setEmailModal(null)}
              className="mt-4 w-full rounded-lg bg-nvidia py-2 text-xs font-semibold text-black hover:bg-nvidia-dark">
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="border-b border-border px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-nvidia/10 flex items-center justify-center text-lg">💼</div>
          <div>
            <h1 className="text-sm font-semibold">SmartApply</h1>
            <p className="text-[10px] text-muted">AI Job Coach &bull; NVIDIA Nemotron</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { setStep(6); fetchHistory(); }}
            className="text-xs text-muted hover:text-nvidia border border-border rounded-lg px-3 py-1.5 transition-all">
            My Applications
          </button>
          <button
            onClick={() => { setStep(1); setJobs([]); setResume(null); setSelectedJobs(new Set()); setCoverLetters({}); setFilledApps({}); setSubmitted(new Set()); }}
            className="text-xs text-muted hover:text-foreground border border-border rounded-lg px-3 py-1.5 transition-all">
            Start Over
          </button>
        </div>
      </header>

      {/* Step indicator */}
      <div className="px-6 py-4 border-b border-border">
        <div className="max-w-3xl mx-auto flex items-center gap-2">
          {STEPS.map((s, i) => (
            <div key={s.num} className="flex items-center gap-2 flex-1">
              <button
                onClick={() => s.num < step && setStep(s.num)}
                className={`flex items-center gap-2 text-xs font-medium transition-all ${
                  s.num === step ? "text-nvidia" : s.num < step ? "text-foreground cursor-pointer" : "text-muted/40"
                }`}
              >
                <span className={`h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                  s.num === step ? "bg-nvidia text-black" : s.num < step ? "bg-nvidia/20 text-nvidia" : "bg-surface text-muted/40"
                }`}>
                  {s.num < step ? "✓" : s.num}
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </button>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-px ${s.num < step ? "bg-nvidia/30" : "bg-border"}`} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Content */}
      <main className="flex-1 overflow-y-auto px-6 py-8">
        <div className="max-w-3xl mx-auto animate-fade-up">

          {/* ── Step 1: About You ──────────────────────────────────────── */}
          {step === 1 && (
            <div>
              <h2 className="text-xl font-bold mb-1">Tell us about yourself</h2>
              <p className="text-sm text-muted mb-6">Fill in the fields below, or paste a description and let AI do it.</p>

              <div className="mb-6 rounded-xl border border-border bg-surface p-4">
                <label className="text-xs font-medium text-muted block mb-2">Quick fill with AI</label>
                <div className="flex gap-2">
                  <textarea ref={textareaRef} value={freeText} onChange={(e) => setFreeText(e.target.value)}
                    placeholder="e.g. I drive delivery trucks in San Jose, 5 years..."
                    rows={2}
                    className="flex-1 resize-none rounded-lg border border-border bg-background px-3 py-2 text-xs placeholder:text-muted/40 focus:border-nvidia/50 focus:outline-none" />
                  <button onClick={autoFillProfile} disabled={!freeText.trim()}
                    className="self-end rounded-lg bg-nvidia px-4 py-2 text-xs font-medium text-black disabled:opacity-40 shrink-0">
                    Auto-Fill
                  </button>
                </div>
                <div className="flex gap-2 mt-2 flex-wrap">
                  {EXAMPLES.map((ex) => (
                    <button key={ex} onClick={() => setFreeText(ex)}
                      className="text-[10px] text-muted hover:text-nvidia border border-border rounded-md px-2 py-1 transition-all">
                      {ex.slice(0, 40)}...
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Full Name" value={profile.name || ""} onChange={(v) => setProfile({ ...profile, name: v })} placeholder="John Doe" />
                <Field label="Current / Last Job" value={profile.current_role || ""} onChange={(v) => setProfile({ ...profile, current_role: v })} placeholder="Delivery Driver" />
                <Field label="Years of Experience" value={String(profile.years_experience || "")} onChange={(v) => setProfile({ ...profile, years_experience: parseInt(v) || 0 })} placeholder="5" type="number" />
                <Field label="Location" value={profile.location || ""} onChange={(v) => setProfile({ ...profile, location: v })} placeholder="San Jose, CA" />
                <Field label="Desired Role" value={profile.desired_role || ""} onChange={(v) => setProfile({ ...profile, desired_role: v })} placeholder="Same or new role" />
                <Field label="Education" value={profile.education || ""} onChange={(v) => setProfile({ ...profile, education: v })} placeholder="High School, GED, etc." />
              </div>

              <div className="mt-4">
                <label className="text-xs font-medium text-muted block mb-1.5">Skills & Certifications</label>
                <div className="flex gap-2">
                  <input value={skillInput} onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addSkill())}
                    placeholder="Type a skill and press Enter"
                    className="flex-1 rounded-lg border border-border bg-surface px-3 py-2 text-xs placeholder:text-muted/40 focus:border-nvidia/50 focus:outline-none" />
                  <button onClick={addSkill} className="rounded-lg bg-surface-hover px-3 py-2 text-xs text-muted hover:text-foreground">Add</button>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {(profile.skills || []).map((s, i) => (
                    <span key={i} className="flex items-center gap-1 rounded-md bg-nvidia/10 px-2 py-1 text-[11px] text-nvidia">
                      {s}
                      <button onClick={() => removeSkill(i)} className="text-nvidia/50 hover:text-nvidia ml-0.5">&times;</button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Step 2: Application Details ─────────────────────────────── */}
          {step === 2 && (
            <div>
              <h2 className="text-xl font-bold mb-1">Application Details</h2>
              <p className="text-sm text-muted mb-6">These are common fields on job applications. We&apos;ll auto-fill them for you.</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Dropdown label="Disability Status" value={appDetails.disability}
                  onChange={(v) => setAppDetails({ ...appDetails, disability: v })}
                  options={["Prefer not to say", "Yes", "No"]} />
                <Dropdown label="Ethnicity" value={appDetails.ethnicity}
                  onChange={(v) => setAppDetails({ ...appDetails, ethnicity: v })}
                  options={["Prefer not to say", "American Indian or Alaska Native", "Asian", "Black or African American", "Hispanic or Latino", "Native Hawaiian or Pacific Islander", "White", "Two or More Races"]} />
                <Dropdown label="Gender" value={appDetails.gender}
                  onChange={(v) => setAppDetails({ ...appDetails, gender: v })}
                  options={["Prefer not to say", "Male", "Female", "Non-binary", "Other"]} />
                <Dropdown label="Veteran Status" value={appDetails.veteran}
                  onChange={(v) => setAppDetails({ ...appDetails, veteran: v })}
                  options={["No", "Yes", "Prefer not to say"]} />
                <Dropdown label="Work Authorization (US)" value={appDetails.work_auth}
                  onChange={(v) => setAppDetails({ ...appDetails, work_auth: v })}
                  options={["Yes", "No", "Need sponsorship"]} />
                <Dropdown label="Willing to Relocate" value={appDetails.relocate}
                  onChange={(v) => setAppDetails({ ...appDetails, relocate: v })}
                  options={["No", "Yes", "Maybe"]} />
                <Field label="Desired Salary Range" value={appDetails.salary_range}
                  onChange={(v) => setAppDetails({ ...appDetails, salary_range: v })} placeholder="e.g. $25-35/hr" />
              </div>
            </div>
          )}

          {/* ── Step 3: Pick Jobs ───────────────────────────────────────── */}
          {step === 3 && (
            <div>
              <h2 className="text-xl font-bold mb-1">Jobs Found for You</h2>
              <p className="text-sm text-muted mb-6">Select the jobs you want to apply for.</p>

              {jobs.length === 0 ? (
                <p className="text-muted text-sm">No jobs found. Try going back and adjusting your profile.</p>
              ) : (
                <div className="space-y-3">
                  {jobs.map((job, i) => (
                    <button key={i} onClick={() => toggleJob(i)}
                      className={`w-full text-left rounded-xl border p-4 transition-all ${
                        selectedJobs.has(i) ? "border-nvidia bg-nvidia/5" : "border-border bg-surface hover:border-border-light"
                      }`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="text-sm font-semibold">{job.title}</h3>
                            <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              job.match_score >= 85 ? "bg-nvidia/20 text-nvidia" : "bg-surface-hover text-muted"
                            }`}>{job.match_score}% match</span>
                          </div>
                          <p className="text-xs text-muted">{job.company} &bull; {job.location} &bull; {job.salary}</p>
                          <p className="text-xs text-foreground/70 mt-1.5">{job.description}</p>
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {job.match_reasons.map((r, j) => (
                              <span key={j} className="text-[10px] text-nvidia/80 bg-nvidia/5 rounded px-1.5 py-0.5">{r}</span>
                            ))}
                          </div>
                        </div>
                        <div className={`mt-1 h-5 w-5 rounded-md border-2 flex items-center justify-center shrink-0 ${
                          selectedJobs.has(i) ? "border-nvidia bg-nvidia" : "border-muted/30"
                        }`}>
                          {selectedJobs.has(i) && <span className="text-black text-xs">✓</span>}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Step 4: Resume ──────────────────────────────────────────── */}
          {step === 4 && resume && (
            <div>
              <h2 className="text-xl font-bold mb-1">Your Resume</h2>
              <p className="text-sm text-muted mb-6">Click any section to edit it. Tailored for your selected jobs.</p>

              <div className="rounded-xl border border-border bg-surface p-6 space-y-5">
                <div className="text-center border-b border-border pb-4">
                  <EditableText value={resume.name} onChange={(v) => setResume({ ...resume, name: v })} className="text-lg font-bold" />
                  <EditableText value={resume.contact || ""} onChange={(v) => setResume({ ...resume, contact: v })} className="text-xs text-muted mt-1" />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-nvidia mb-2">Professional Summary</h3>
                  <EditableText value={resume.summary} onChange={(v) => setResume({ ...resume, summary: v })} className="text-xs text-foreground/80 leading-relaxed" multiline />
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-nvidia mb-2">Skills</h3>
                  <div className="flex flex-wrap gap-1.5">
                    {resume.skills.map((s, i) => (
                      <span key={i} className="rounded-md bg-nvidia/10 px-2 py-1 text-[11px] text-nvidia">{s}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-nvidia mb-2">Experience</h3>
                  {resume.experience.map((exp, i) => (
                    <div key={i} className="mb-3">
                      <div className="flex justify-between items-baseline">
                        <span className="text-sm font-semibold">{exp.title}</span>
                        <span className="text-[10px] text-muted">{exp.duration}</span>
                      </div>
                      <p className="text-xs text-muted mb-1">{exp.company}</p>
                      <ul className="space-y-0.5">
                        {exp.bullets.map((b, j) => (
                          <li key={j} className="text-xs text-foreground/70 pl-3 relative before:content-['•'] before:absolute before:left-0 before:text-nvidia">{b}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-nvidia mb-2">Education</h3>
                  <EditableText value={resume.education} onChange={(v) => setResume({ ...resume, education: v })} className="text-xs text-foreground/80" />
                </div>
              </div>
            </div>
          )}
          {step === 4 && !resume && <p className="text-muted text-sm">No resume generated yet.</p>}

          {/* ── Step 5: Apply ───────────────────────────────────────────── */}
          {step === 5 && (
            <div>
              <h2 className="text-xl font-bold mb-1">Apply to Jobs</h2>
              <p className="text-sm text-muted mb-6">Your applications are pre-filled. Review and submit.</p>

              {Array.from(selectedJobs).map((jobIdx, cardIdx) => {
                const job = jobs[jobIdx];
                const cl = coverLetters[cardIdx];
                const fa = filledApps[cardIdx];
                const isSubmitted = submitted.has(cardIdx);
                const isSubmitting = submitting === cardIdx;

                return (
                  <div key={cardIdx} className={`rounded-xl border p-5 mb-4 transition-all ${
                    isSubmitted ? "border-success/30 bg-success/5" : "border-border bg-surface"
                  }`}>
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-sm font-semibold">{job.title}</h3>
                        <p className="text-xs text-muted">{job.company} &bull; {job.location}</p>
                      </div>
                      {isSubmitted && (
                        <span className="rounded-full bg-success/20 px-3 py-1 text-[11px] font-bold text-success">Submitted</span>
                      )}
                    </div>

                    {fa && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                        <AppField label="Full Name" value={fa.full_name} />
                        <AppField label="Email" value={fa.email || "your.email@email.com"} />
                        <AppField label="Phone" value={fa.phone || "(555) 000-0000"} />
                        <AppField label="Experience" value={fa.years_experience || String(profile.years_experience || "")} />
                        <AppField label="Relevant Skills" value={fa.relevant_skills} full />
                        <AppField label="Why You're a Good Fit" value={fa.why_good_fit} full />
                        <AppField label="Disability" value={appDetails.disability} />
                        <AppField label="Ethnicity" value={appDetails.ethnicity} />
                        <AppField label="Gender" value={appDetails.gender} />
                        <AppField label="Veteran Status" value={appDetails.veteran} />
                        <AppField label="Work Authorization" value={appDetails.work_auth} />
                        <AppField label="Availability" value={fa.availability || "Immediately"} />
                      </div>
                    )}

                    {cl && (
                      <details className="mb-4">
                        <summary className="text-xs text-nvidia cursor-pointer hover:underline font-medium">View Cover Letter</summary>
                        <div className="mt-2 rounded-lg bg-background border border-border p-4 text-xs leading-relaxed space-y-2">
                          <p>{cl.greeting}</p>
                          <p>{cl.opening}</p>
                          <p>{cl.body}</p>
                          <p>{cl.closing}</p>
                          <p className="font-medium">{cl.sign_off}</p>
                        </div>
                      </details>
                    )}

                    {!isSubmitted && (
                      <button
                        onClick={() => submitApplication(cardIdx, jobIdx)}
                        disabled={isSubmitting}
                        className="w-full rounded-lg bg-nvidia py-2.5 text-xs font-semibold text-black hover:bg-nvidia-dark disabled:opacity-60 transition-all"
                      >
                        {isSubmitting ? "Submitting..." : "Submit Application"}
                      </button>
                    )}
                  </div>
                );
              })}

              {submitted.size === selectedJobs.size && selectedJobs.size > 0 && (
                <div className="text-center mt-8 animate-fade-up">
                  <div className="text-4xl mb-3">🎉</div>
                  <h3 className="text-lg font-bold">All Applications Submitted!</h3>
                  <p className="text-sm text-muted mt-1">
                    SmartApply sent {submitted.size} application{submitted.size > 1 ? "s" : ""} for you. Check your email for confirmations.
                  </p>
                  <button onClick={() => { fetchHistory(); setStep(6); }}
                    className="mt-4 rounded-lg border border-nvidia text-nvidia px-5 py-2 text-xs font-medium hover:bg-nvidia/10 transition-all">
                    View Application History
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── Step 6: Application History ─────────────────────────────── */}
          {step === 6 && (
            <div>
              <h2 className="text-xl font-bold mb-1">Application History</h2>
              <p className="text-sm text-muted mb-6">
                All jobs you&apos;ve applied to through SmartApply. {history.length > 0 && `(${history.length} total)`}
              </p>

              {history.length === 0 ? (
                <div className="text-center py-16">
                  <span className="text-4xl block mb-3">📋</span>
                  <p className="text-sm text-muted">No applications yet. Start by telling us about yourself!</p>
                  <button onClick={() => setStep(1)}
                    className="mt-4 rounded-lg bg-nvidia px-5 py-2 text-xs font-semibold text-black hover:bg-nvidia-dark">
                    Get Started
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {history.map((app) => (
                    <div key={app.id} className="rounded-xl border border-border bg-surface p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="text-sm font-semibold">{app.job_title}</h3>
                            <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-bold text-success">
                              {app.status}
                            </span>
                          </div>
                          <p className="text-xs text-muted">{app.company} &bull; {app.location}</p>
                          {app.salary && <p className="text-xs text-foreground/60 mt-0.5">{app.salary}</p>}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-[10px] text-muted">#{app.id}</p>
                          <p className="text-[10px] text-muted">
                            {new Date(app.submitted_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 pt-2 border-t border-border/50 flex items-center gap-3 text-[10px] text-muted">
                        <span>Applied as: {app.applicant_name}</span>
                        <span>&bull;</span>
                        <span>Confirmation sent to: {app.email_sent_to}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {/* Footer nav */}
      <footer className="border-t border-border px-6 py-4">
        <div className="max-w-3xl mx-auto flex justify-between">
          <button onClick={goBack} disabled={step === 1}
            className="rounded-lg border border-border px-5 py-2 text-xs font-medium text-muted hover:text-foreground disabled:opacity-30 transition-all">
            Back
          </button>
          {step < 5 ? (
            <button onClick={goNext}
              disabled={(step === 3 && selectedJobs.size === 0)}
              className="rounded-lg bg-nvidia px-6 py-2 text-xs font-semibold text-black hover:bg-nvidia-dark disabled:opacity-40 transition-all">
              {step === 2 ? "Find Jobs" : step === 3 ? `Continue with ${selectedJobs.size} job${selectedJobs.size !== 1 ? "s" : ""}` : step === 4 ? "Prepare Applications" : "Next"}
            </button>
          ) : step === 5 ? (
            <button onClick={() => { fetchHistory(); setStep(6); }}
              className="rounded-lg border border-nvidia text-nvidia px-5 py-2 text-xs font-medium hover:bg-nvidia/10 transition-all">
              View History
            </button>
          ) : (
            <button onClick={() => setStep(1)}
              className="rounded-lg bg-nvidia px-5 py-2 text-xs font-semibold text-black hover:bg-nvidia-dark transition-all">
              New Application
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}

// ── Reusable Components ────────────────────────────────────────────────────

function Field({ label, value, onChange, placeholder, type = "text" }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-muted block mb-1.5">{label}</label>
      <input type={type} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs placeholder:text-muted/40 focus:border-nvidia/50 focus:outline-none transition-colors" />
    </div>
  );
}

function Dropdown({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: string[];
}) {
  return (
    <div>
      <label className="text-xs font-medium text-muted block mb-1.5">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-border bg-surface px-3 py-2 text-xs focus:border-nvidia/50 focus:outline-none transition-colors appearance-none">
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}

function EditableText({ value, onChange, className = "", multiline = false }: {
  value: string; onChange: (v: string) => void; className?: string; multiline?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  if (editing) {
    const C = multiline ? "textarea" : "input";
    return multiline ? (
      <textarea value={value} onChange={(e) => onChange(e.target.value)} onBlur={() => setEditing(false)}
        autoFocus rows={3}
        className={`w-full bg-background border border-nvidia/30 rounded px-2 py-1 focus:outline-none ${className}`} />
    ) : (
      <input value={value} onChange={(e) => onChange(e.target.value)} onBlur={() => setEditing(false)}
        autoFocus
        className={`bg-background border border-nvidia/30 rounded px-2 py-0.5 focus:outline-none ${className}`} />
    );
  }
  return (
    <p onClick={() => setEditing(true)}
      className={`cursor-pointer hover:bg-nvidia/5 rounded px-1 -mx-1 transition-colors ${className}`}>
      {value || <span className="text-muted italic">Click to edit</span>}
    </p>
  );
}

function AppField({ label, value, full = false }: { label: string; value: string; full?: boolean }) {
  return (
    <div className={full ? "sm:col-span-2" : ""}>
      <label className="text-[10px] text-muted uppercase tracking-wider">{label}</label>
      <p className="text-xs text-foreground mt-0.5 bg-background rounded px-2 py-1.5 border border-border">{value || "—"}</p>
    </div>
  );
}
