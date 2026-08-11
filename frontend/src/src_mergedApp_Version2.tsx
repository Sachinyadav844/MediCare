/**
 * mergedApp.tsx
 *
 * Single-file merged React + TypeScript application that consolidates the entire `src/` logic:
 * - Routing (react-router-dom)
 * - Layouts, Pages, and Components (Navbar, Hero, Footer, PredictionModule, ContactForm, etc.)
 * - API layer with timeout/retries
 * - Theme hook (dark/light)
 *
 * Notes:
 * - This file expects the styles from src/styles/ to remain as separate CSS files and be available at runtime.
 * - Keep this file at src/mergedApp.tsx and ensure your build imports it from src/main.tsx or replace main.tsx to import this file.
 * - Environment variable: import.meta.env.VITE_API_BASE should be set (Vercel env).
 *
 * Use: for quick prototyping or for creating a single-entry bundle of the app logic.
 */

import React, { useEffect, useState, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  Outlet,
} from 'react-router-dom';
import clsx from 'clsx';

/* -------------------------------------------------------------------------- */
/*                             Import global styles                             */
/* -------------------------------------------------------------------------- */
/* These CSS files should exist under src/styles/ (kept separate) */
import './styles/variables.css';
import './styles/global.css';
import './styles/typography.css';
import './styles/buttons.css';
import './styles/forms.css';
import './styles/navbar.css';
import './styles/hero.css';
import './styles/cards.css';
import './styles/prediction.css';
import './styles/dashboard.css';
import './styles/footer.css';
import './styles/animations.css';
import './styles/utilities.css';
import './styles/responsive.css';
import './styles/darkmode.css';

/* -------------------------------------------------------------------------- */
/*                                  API Layer                                   */
/* -------------------------------------------------------------------------- */

const API_BASE = (import.meta as any).env?.VITE_API_BASE || 'http://127.0.0.1:8000';

type FetchOptions = RequestInit & { timeout?: number; retries?: number };

async function fetchWithTimeout(input: RequestInfo, init: FetchOptions = {}) {
  const { timeout = 8000, retries = 2, ...rest } = init;
  let attempts = 0;

  async function run(): Promise<Response> {
    attempts++;
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await fetch(input, { ...rest, signal: controller.signal });
      clearTimeout(id);
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        const err: any = new Error(`HTTP ${res.status}: ${text}`);
        err.status = res.status;
        throw err;
      }
      return res;
    } catch (err) {
      clearTimeout(id);
      if (attempts <= retries) {
        await new Promise((r) => setTimeout(r, 300 * attempts));
        return run();
      }
      throw err;
    }
  }

  return run();
}

async function parseJsonSafe(res: Response) {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res.text();
}

const api = {
  async postPredict(payload: any) {
    const url = `${API_BASE}/predict`;
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      timeout: 12000,
      retries: 2,
    });
    const data = await parseJsonSafe(res);
    if (!data) throw new Error('Empty response from predict endpoint');
    if (typeof data === 'object' && data !== null && data.success === false) {
      throw new Error(data.error || 'Prediction request failed');
    }
    return data;
  },

  async getHistory(params?: Record<string, any>) {
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    const url = `${API_BASE}/history${qs}`;
    const res = await fetchWithTimeout(url, { timeout: 8000, retries: 2 });
    return parseJsonSafe(res);
  },

  async postContact(payload: any) {
    const url = `${API_BASE}/contact`;
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      timeout: 8000,
      retries: 1
    });
    return parseJsonSafe(res);
  },

  async getDoctors() {
    const url = `${API_BASE}/doctors`;
    const res = await fetchWithTimeout(url, { timeout: 8000, retries: 2 });
    return parseJsonSafe(res);
  },

  async postAppointment(payload: any) {
    const url = `${API_BASE}/appointments`;
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      timeout: 8000,
      retries: 1
    });
    return parseJsonSafe(res);
  }
};

/* -------------------------------------------------------------------------- */
/*                                   Hooks                                      */
/* -------------------------------------------------------------------------- */

type ThemeContextValue = {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
};

const ThemeContext = React.createContext<ThemeContextValue>({
  theme: 'light',
  toggleTheme: () => {},
});

const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('theme') : null;
    if (saved === 'dark' || saved === 'light') return saved;
    const prefersDark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
    return prefersDark ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('theme', theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) => (current === 'light' ? 'dark' : 'light'));
  };

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
};

const useTheme = () => useContext(ThemeContext);

/* -------------------------------------------------------------------------- */
/*                                  Utilities                                   */
/* -------------------------------------------------------------------------- */

const isEmail = (v: string) => /\S+@\S+\.\S+/.test(v);

/* -------------------------------------------------------------------------- */
/*                                 Components                                   */
/* -------------------------------------------------------------------------- */

const Navbar: React.FC = () => {
  const [open, setOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  return (
    <header className={clsx('nav', open && 'nav--open')}>
      <div className="nav__brand"><Link to="/">MedAI</Link></div>

      <nav className="nav__links" role="navigation" aria-label="Primary">
        <Link className="nav__item" to="/">Home</Link>
        <a className="nav__item" href="#features">Features</a>
        <a className="nav__item" href="#models">AI Models</a>
        <a className="nav__item" href="#how">How it works</a>
        <Link className="nav__item" to="/prediction">Predict</Link>
      </nav>

      <div className="nav__cta">
        <button className="btn btn--ghost" onClick={toggleTheme} aria-label="Toggle theme">
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
        <button className="btn btn--icon" aria-label="Notifications">🔔</button>
        <div className="nav__profile" role="navigation" aria-label="Profile">
          <button className="btn btn--icon" aria-haspopup="true" aria-expanded="false" aria-label="Profile">👤</button>
        </div>
        <button
          className="nav__toggle btn btn--icon"
          aria-label="Open menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          ☰
        </button>
      </div>
    </header>
  );
};

/* Small theme controller wrapper to provide toggle across this merged file */
let globalThemeToggle: (() => void) | null = null;
function useThemeController() {
  const [_, setTick] = useState(0);
  useEffect(() => {
    globalThemeToggle = () => setTick((t) => t + 1);
    return () => {
      if (globalThemeToggle === null) return;
      globalThemeToggle = null;
    };
  }, []);
  const toggle = () => {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem('theme', next);
    } catch {}
    if (globalThemeToggle) globalThemeToggle();
  };
  return { toggle };
}

const Footer: React.FC = () => (
  <footer className="site-footer">
    <div className="container site-footer__inner">
      <div>
        <Link className="nav__brand" to="/">MedAI</Link>
        <p className="text--muted">© {new Date().getFullYear()} MedAI, Inc.</p>
      </div>
      <nav className="footer__links" aria-label="Footer">
        <Link to="/about">About</Link>
        <Link to="/contact">Contact</Link>
        <Link to="/dashboard">Dashboard</Link>
      </nav>
      <div className="footer__col">
        <p className="text--muted">hello@medai.example</p>
      </div>
    </div>
  </footer>
);

/* ----------------------------- Hero & Home pieces ---------------------------- */

const Hero: React.FC = () => (
  <header className="hero section">
    <div className="container hero__content">
      <h1 className="hero__title">Clinical AI that augments care — fast, safe, explainable</h1>
      <p className="hero__lead">MedAI provides clinicians with evidence-based suggestions, patient summaries and predictive insights.</p>
      <div className="hero__actions">
        <Link className="btn btn--primary" to="/prediction">Try demo</Link>
        <a className="btn btn--ghost" href="#features">Learn more</a>
      </div>
    </div>

    <div className="hero__visual container">
      <div className="card card--glass">
        <pre className="code">1) Summary: 68-year-old M with CHF — recent weight gain, orthopnea.
2) Suggestion: Consider diuretic adjustment; check BMP within 24 hours.
3) Rationale: Prior similar presentation responded to furosemide + monitoring.</pre>
      </div>
    </div>
  </header>
);

const FeaturesSection: React.FC = () => (
  <section id="features" className="section container">
    <h2>Features clinicians use every day</h2>
    <p className="text--muted">From concise patient summaries to risk predictions, MedAI blends accuracy and interpretability.</p>
    <div className="cards">
      <div className="card">
        <h3>Clinical summarization</h3>
        <p className="text--muted">Auto-generate structured problem-oriented summaries that align with charting workflows.</p>
      </div>
      <div className="card">
        <h3>Risk & prognosis</h3>
        <p className="text--muted">Patient-specific risk scores with transparent factors and citations to support decisions.</p>
      </div>
      <div className="card">
        <h3>Specialty-tuned AI</h3>
        <p className="text--muted">Models trained on curated specialty datasets for cardiology, oncology, and primary care.</p>
      </div>
    </div>
  </section>
);

const ModelsSection: React.FC = () => (
  <section id="models" className="section container">
    <h2>AI Models</h2>
    <div className="cards">
      <div className="card">
        <h3>Cardio-GPT</h3>
        <p className="text--muted">ECG trends, CHF decompensation predictions, med guidance</p>
      </div>
      <div className="card">
        <h3>OncoAssist</h3>
        <p className="text--muted">Tumor summary, guideline mapping, treatment sequencing</p>
      </div>
      <div className="card">
        <h3>PrimaryCare-AI</h3>
        <p className="text--muted">Problem lists, med reconciliations, screening reminders</p>
      </div>
    </div>
  </section>
);

const HowItWorksSection: React.FC = () => (
  <section id="how" className="section container">
    <h2>How it works</h2>
    <ol>
      <li><strong>Connect securely:</strong> Integrate with your EHR via SMART on FHIR or our secure API.</li>
      <li><strong>Choose a model:</strong> Select a pre-trained specialty model or fine-tune with de-identified datasets.</li>
      <li><strong>Review & act:</strong> Clinicians review suggestions with clear rationales and confidence scores.</li>
    </ol>
  </section>
);

const TestimonialsSection: React.FC = () => {
  const testimonials = [
    { quote: "MedAI's summaries cut my charting time in half and the rationale helps me trust suggestions.", author: "— Dr. Anita Rao, Cardiology" },
    { quote: "We improved guideline adherence across clinics after adding OncoAssist to tumor boards.", author: "— Dr. Marcus Lee, Oncology" },
    { quote: "Running models in our private cloud made compliance comfortable for deployment.", author: "— Chief Security Officer, Regional Health" }
  ];
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setIndex((i) => (i + 1) % testimonials.length), 6000);
    return () => clearInterval(t);
  }, []);

  return (
    <section id="testimonials" className="section container">
      <h2>What clinicians say</h2>
      <div className="card">
        <blockquote>"{testimonials[index].quote}"</blockquote>
        <cite>{testimonials[index].author}</cite>
      </div>
    </section>
  );
};

const FAQSection: React.FC = () => {
  const faqs = [
    { q: 'Is MedAI HIPAA compliant?', a: 'Yes — deployment options and controls support HIPAA compliance, audit logging, and RBAC.' },
    { q: 'Can we run models on-prem?', a: 'Yes — on-prem, private cloud, or hybrid deployments are supported.' },
    { q: 'How are models validated?', a: 'Each model is validated on held-out curated datasets with clinical review.' }
  ];
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  return (
    <section id="faq" className="section container">
      <h2>Frequently asked questions</h2>
      <div>
        {faqs.map((f, i) => (
          <div key={i} className="form__group">
            <button
              className="faq-q"
              aria-expanded={openIdx === i}
              onClick={() => setOpenIdx((cur) => (cur === i ? null : i))}
            >
              {f.q}
            </button>
            {openIdx === i && <div className="faq-a">{f.a}</div>}
          </div>
        ))}
      </div>
    </section>
  );
};

const CTASection: React.FC = () => (
  <section id="cta" className="cta section">
    <div className="container cta-inner">
      <div>
        <h2>Ready to augment clinical decision making?</h2>
        <p className="text--muted">Book a demo, request a pilot, or try a live interactive case — it takes minutes to start.</p>
      </div>
      <div className="cta-actions">
        <Link className="btn btn--primary" to="/contact">Book a demo</Link>
        <Link className="btn btn--ghost" to="/contact">Contact sales</Link>
      </div>
    </div>
  </section>
);

/* --------------------------- Prediction Module ---------------------------- */

type PredictionFormState = {
  model?: string;
  age?: number;
  gender?: number;
  bloodPressure?: number;
  cholesterol?: number;
  fever?: number;
  cough?: number;
  fatigue?: number;
  breathing?: number;
};

const PredictionModule: React.FC = () => {
  const [form, setForm] = useState<PredictionFormState>({
    model: 'rf',
    age: undefined,
    gender: undefined,
    bloodPressure: undefined,
    cholesterol: undefined,
    fever: undefined,
    cough: undefined,
    fatigue: undefined,
    breathing: undefined,
  });
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  function handleChange<K extends keyof PredictionFormState>(k: K, v: PredictionFormState[K]) {
    setForm((p) => ({ ...p, [k]: v }));
  }

  function validateForm() {
    const requiredFields: Array<keyof PredictionFormState> = [
      'age',
      'gender',
      'bloodPressure',
      'cholesterol',
      'fever',
      'cough',
      'fatigue',
      'breathing',
    ];
    const missing = requiredFields.filter((field) => form[field] === undefined || form[field] === null || Number.isNaN(form[field]));
    if (missing.length > 0) {
      return 'Please complete all required fields before submitting.';
    }
    if (!(form.age! >= 0 && form.age! <= 120)) {
      return 'Age must be between 0 and 120.';
    }
    if (!(form.bloodPressure! >= 0 && form.bloodPressure! <= 2)) {
      return 'Blood pressure must be low, normal, or high.';
    }
    if (!(form.cholesterol! === 0 || form.cholesterol! === 1)) {
      return 'Cholesterol must be low or high.';
    }
    return null;
  }

  async function submit() {
    setError(null);
    setResult(null);
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      const payload = {
        model: form.model,
        age: form.age,
        gender: form.gender,
        bloodPressure: form.bloodPressure,
        cholesterol: form.cholesterol,
        fever: form.fever,
        cough: form.cough,
        fatigue: form.fatigue,
        breathing: form.breathing,
      };
      const res = await api.postPredict(payload);
      setResult(res);
    } catch (err: any) {
      setError(err?.message || 'Prediction failed. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  const shouldConsultDoctor = result?.risk === 'high' || (result?.confidence ?? 100) < 60;

  return (
    <div className="prediction container section">
      <aside className="prediction__summary card card--glass" aria-label="Patient form">
        <h3>Patient Input</h3>

        <div className="form__group">
          <label className="form__label">Model</label>
          <select
            className="form__control"
            value={form.model ?? 'rf'}
            onChange={(e) => handleChange('model', e.target.value)}
          >
            <option value="rf">Random Forest</option>
          </select>
        </div>

        <div className="form__group">
          <label className="form__label">Age</label>
          <input
            className="form__control"
            type="number"
            min={0}
            max={120}
            value={form.age ?? ''}
            onChange={(e) => handleChange('age', Number(e.target.value))}
          />
        </div>

        <div className="form__group">
          <label className="form__label">Gender</label>
          <select
            className="form__control"
            value={form.gender ?? ''}
            onChange={(e) => handleChange('gender', Number(e.target.value))}
          >
            <option value="">Select</option>
            <option value={0}>Female</option>
            <option value={1}>Male</option>
          </select>
        </div>

        <div className="form__group">
          <label className="form__label">Blood Pressure</label>
          <select
            className="form__control"
            value={form.bloodPressure ?? ''}
            onChange={(e) => handleChange('bloodPressure', Number(e.target.value))}
          >
            <option value="">Select</option>
            <option value={0}>Low</option>
            <option value={1}>Normal</option>
            <option value={2}>High</option>
          </select>
        </div>

        <div className="form__group">
          <label className="form__label">Cholesterol</label>
          <select
            className="form__control"
            value={form.cholesterol ?? ''}
            onChange={(e) => handleChange('cholesterol', Number(e.target.value))}
          >
            <option value="">Select</option>
            <option value={0}>Low</option>
            <option value={1}>High</option>
          </select>
        </div>

        <div className="form__group">
          <label className="form__label">Fever</label>
          <select
            className="form__control"
            value={form.fever ?? ''}
            onChange={(e) => handleChange('fever', Number(e.target.value))}
          >
            <option value="">Select</option>
            <option value={1}>Yes</option>
            <option value={0}>No</option>
          </select>
        </div>

        <div className="form__group">
          <label className="form__label">Cough</label>
          <select
            className="form__control"
            value={form.cough ?? ''}
            onChange={(e) => handleChange('cough', Number(e.target.value))}
          >
            <option value="">Select</option>
            <option value={1}>Yes</option>
            <option value={0}>No</option>
          </select>
        </div>

        <div className="form__group">
          <label className="form__label">Fatigue</label>
          <select
            className="form__control"
            value={form.fatigue ?? ''}
            onChange={(e) => handleChange('fatigue', Number(e.target.value))}
          >
            <option value="">Select</option>
            <option value={1}>Yes</option>
            <option value={0}>No</option>
          </select>
        </div>

        <div className="form__group">
          <label className="form__label">Difficulty Breathing</label>
          <select
            className="form__control"
            value={form.breathing ?? ''}
            onChange={(e) => handleChange('breathing', Number(e.target.value))}
          >
            <option value="">Select</option>
            <option value={1}>Yes</option>
            <option value={0}>No</option>
          </select>
        </div>

        <div className="form__group">
          <button className="btn btn--primary" onClick={submit} disabled={loading}>
            {loading ? 'Predicting…' : 'Submit Prediction'}
          </button>
        </div>

        {error && (
          <div className="form__error" role="alert">
            {error}
          </div>
        )}

        <div className="form__note">
          This tool is for informational/educational purposes only and is not a substitute for professional medical advice.
        </div>
      </aside>

      <section className="prediction__chart">
        {loading && <div className="loader">Loading…</div>}

        {!loading && result && (
          <div className="card">
            <h3>Prediction Result</h3>
            <p>
              <strong>Disease:</strong> {result.disease}
            </p>
            <p>
              <strong>Confidence:</strong> {result.confidence}%
            </p>
            <p>
              <strong>Risk Level:</strong> {result.risk}
            </p>
            {shouldConsultDoctor && (
              <div className="form__error" role="alert">
                High risk or lower confidence prediction detected. Please consult a healthcare professional.
              </div>
            )}

            <div className="prediction__details">
              <h4>Top 5 Predictions</h4>
              <ul>
                {Array.isArray(result.top5) && result.top5.map((item: any, idx: number) => (
                  <li key={idx}>{item.disease} — {item.confidence}%</li>
                ))}
              </ul>

              <h4>Medicines</h4>
              <ul>{result.medicines?.map((item: string, idx: number) => <li key={idx}>{item}</li>)}</ul>

              <h4>Advice</h4>
              <ul>{result.advice?.map((item: string, idx: number) => <li key={idx}>{item}</li>)}</ul>

              <h4>Foods to Eat</h4>
              <ul>{result.foods_to_eat?.map((item: string, idx: number) => <li key={idx}>{item}</li>)}</ul>

              <h4>Foods to Avoid</h4>
              <ul>{result.foods_to_avoid?.map((item: string, idx: number) => <li key={idx}>{item}</li>)}</ul>

              <p>
                <strong>Recovery Time:</strong> {result.recovery_time || 'N/A'}
              </p>
              <p>
                <strong>When to See a Doctor:</strong> {result.when_to_see_doctor || 'N/A'}
              </p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};

/* --------------------------- Contact Form Component ------------------------- */

const ContactForm: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function submit(e?: React.FormEvent) {
    e && e.preventDefault();
    if (!name || !email || !msg) {
      setStatus('Please complete all fields.');
      return;
    }
    if (!isEmail(email)) {
      setStatus('Email looks invalid.');
      return;
    }
    setLoading(true);
    setStatus(null);
    try {
      await api.postContact({ name, email, message: msg });
      setStatus('Message sent');
      setName(''); setEmail(''); setMsg('');
    } catch (err: any) {
      setStatus(err?.message || 'Failed to send');
    } finally {
      setLoading(false);
      setTimeout(() => setStatus(null), 4000);
    }
  }

  return (
    <form className="form container" onSubmit={submit} noValidate>
      <div className="form__group">
        <label className="form__label">Name</label>
        <input className="form__control" value={name} onChange={(e) => setName(e.target.value)} required />
      </div>

      <div className="form__group">
        <label className="form__label">Email</label>
        <input className="form__control" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </div>

      <div className="form__group">
        <label className="form__label">Message</label>
        <textarea className="form__control" value={msg} onChange={(e) => setMsg(e.target.value)} rows={6} required />
      </div>

      <button className="btn btn--primary" type="submit" disabled={loading}>
        {loading ? 'Sending…' : 'Send'}
      </button>

      {status && <div role="status" aria-live="polite" className="u-mt-2">{status}</div>}
    </form>
  );
};

/* ------------------------------- Layouts ---------------------------------- */

const MainLayout: React.FC = () => (
  <>
    <Navbar />
    <main>
      <Outlet />
    </main>
    <Footer />
  </>
);

const DashboardLayout: React.FC = () => (
  <div className="dashboard">
    <aside className="dashboard__sidebar card card--glass">
      <h3>Dashboard</h3>
      <nav>
        <Link to="/dashboard">Overview</Link>
      </nav>
    </aside>
    <div className="dashboard__main">
      <Outlet />
    </div>
  </div>
);

/* -------------------------------- Pages ------------------------------------ */

const HomePage: React.FC = () => (
  <>
    <Hero />
    <FeaturesSection />
    <ModelsSection />
    <HowItWorksSection />
    <TestimonialsSection />
    <FAQSection />
    <CTASection />
  </>
);

const PredictionPage: React.FC = () => (
  <div className="container section">
    <h2>Prediction</h2>
    <PredictionModule />
  </div>
);

const AboutPage: React.FC = () => (
  <div className="container section">
    <h2>About MedAI</h2>
    <p className="text--lead">Mission: To augment clinical decision making with specialty-trained AI while preserving privacy and explainability.</p>
    <section>
      <h3>Technology</h3>
      <p className="text--muted">Our models are validated on curated datasets, with per-call provenance and audit logs.</p>
    </section>
  </div>
);

const ContactPage: React.FC = () => (
  <div className="container section">
    <h2>Contact</h2>
    <ContactForm />
  </div>
);

const DashboardPage: React.FC = () => (
  <div className="container section">
    <h2>Dashboard</h2>
    <div className="widgets">
      <div className="widget card">Line Chart placeholder</div>
      <div className="widget card">Pie Chart placeholder</div>
      <div className="widget card">Recent Predictions placeholder</div>
    </div>
  </div>
);

const NotFoundPage: React.FC = () => (
  <div className="container section u-text-center">
    <h2>404 — Not Found</h2>
    <p className="text--muted">The requested page doesn't exist.</p>
  </div>
);

/* --------------------------------- App ------------------------------------- */

const AppRoot: React.FC = () => {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<HomePage />} />
            <Route path="prediction" element={<PredictionPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="contact" element={<ContactPage />} />
          </Route>

          <Route path="dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
};

/* ---------------------------------- Mount ---------------------------------- */

const root = createRoot(document.getElementById('root') as Element);
root.render(<AppRoot />);