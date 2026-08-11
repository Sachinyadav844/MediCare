import React, { useEffect, useState, useContext } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Link, Outlet } from 'react-router-dom';
import clsx from 'clsx';
import { getHealth, getModels, postPredict } from './api';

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
/*                                  Types                                     */
/* -------------------------------------------------------------------------- */

type HealthStatus = {
  status: string;
  model_loaded: boolean;
  encoder_loaded: boolean;
  medicine_db_entries: number;
  message: string;
};

type ModelsStatus = {
  available_models: string[];
  current_model: string;
  diseases_count: number;
  diseases: string[];
};

type PredictionResult = {
  success: boolean;
  disease: string;
  confidence: number;
  risk: string;
  medicines: string[];
  advice: string[];
  dosage_instructions: string[];
  foods_to_eat: string[];
  foods_to_avoid: string[];
  recovery_time: string;
  when_to_see_doctor: string;
  model_used: string;
  top5: Array<{ disease: string; confidence: number }>;
  timestamp: string;
};

type PredictionFormState = {
  age: number | null;
  gender: number | null;
  bloodPressure: number | null;
  cholesterol: number | null;
  fever: number | null;
  cough: number | null;
  fatigue: number | null;
  breathing: number | null;
};

/* -------------------------------------------------------------------------- */
/*                                  Theme                                     */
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
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) => (current === 'light' ? 'dark' : 'light'));
  };

  return <ThemeContext.Provider value={{ theme, toggleTheme }}>{children}</ThemeContext.Provider>;
};

const useTheme = () => useContext(ThemeContext);

/* -------------------------------------------------------------------------- */
/*                                 UI Helpers                                 */
/* -------------------------------------------------------------------------- */

const pulseSteps = [
  'Analyzing health profile',
  'Matching patterns to the trained model',
  'Preparing personalized guidance',
];

const riskColor = (risk: string) => {
  switch (risk?.toLowerCase()) {
    case 'high':
      return 'danger';
    case 'medium':
      return 'warning';
    default:
      return 'success';
  }
};

const formatConfidence = (value?: number) => {
  if (typeof value !== 'number' || Number.isNaN(value)) return '—';
  return `${Math.round(value)}%`;
};

const options = {
  gender: [
    { label: 'Female', value: 0 },
    { label: 'Male', value: 1 },
  ],
  binary: [
    { label: 'No', value: 0 },
    { label: 'Yes', value: 1 },
  ],
  bloodPressure: [
    { label: 'Low', value: 0 },
    { label: 'Normal', value: 1 },
    { label: 'High', value: 2 },
  ],
  cholesterol: [
    { label: 'Low', value: 0 },
    { label: 'Normal', value: 1 },
    { label: 'High', value: 2 },
  ],
};

const getRiskCopy = (risk: string) => {
  if (risk?.toLowerCase() === 'high') return 'Higher risk detected. Please consult a healthcare professional.';
  if (risk?.toLowerCase() === 'medium') return 'Moderate risk. Review recommendations and consider follow-up care.';
  return 'Low risk. Continue monitoring symptoms and follow guidance.';
};

const optionLabel = (value: number | null, set: Array<{ label: string; value: number }>) => {
  const found = set.find((item) => item.value === value);
  return found ? found.label : 'Select';
};

const buildTitle = (text: string) => text.replace(/([A-Z])/g, ' $1').trim();

const splitArray = (array: string[] | undefined) => (Array.isArray(array) && array.length > 0 ? array : []);

/* -------------------------------------------------------------------------- */
/*                                Shared Components                           */
/* -------------------------------------------------------------------------- */

const SectionHeader: React.FC<{ eyebrow: string; title: string; description: string }> = ({ eyebrow, title, description }) => (
  <div className="section__header">
    <span className="eyebrow">{eyebrow}</span>
    <h2>{title}</h2>
    <p className="section__subtitle">{description}</p>
  </div>
);

const StatusBadge: React.FC<{ status: 'online' | 'offline' | 'warning'; label: string }> = ({ status, label }) => (
  <span className={clsx('status-badge', `status-badge--${status}`)}>{label}</span>
);

const FeatureCard: React.FC<{ icon: string; title: string; description: string }> = ({ icon, title, description }) => (
  <article className="feature-card card card--soft">
    <div className="feature-card__icon">{icon}</div>
    <h3>{title}</h3>
    <p>{description}</p>
  </article>
);

const StepItem: React.FC<{ number: string; title: string; description: string }> = ({ number, title, description }) => (
  <div className="step-item card card--glass">
    <div className="step-item__badge">{number}</div>
    <div>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  </div>
);

const OptionButtonGroup: React.FC<{
  label: string;
  value: number | null;
  options: Array<{ label: string; value: number }>;
  onChange: (value: number) => void;
  helper?: string;
}> = ({ label, value, options, onChange, helper }) => (
  <div className="field-group">
    <label className="field-label">{label}</label>
    <div className="option-group">
      {options.map((option) => (
        <button
          key={option.label}
          type="button"
          className={clsx('option-button', value === option.value && 'option-button--active')}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
    {helper && <p className="field-help">{helper}</p>}
  </div>
);

const InfoCard: React.FC<{ title: string; value: string | number; detail: string }> = ({ title, value, detail }) => (
  <article className="info-card card card--soft">
    <p className="info-card__label">{title}</p>
    <strong className="info-card__value">{value}</strong>
    <p className="info-card__detail">{detail}</p>
  </article>
);

const RiskPill: React.FC<{ risk: string }> = ({ risk }) => (
  <span className={clsx('pill', `pill--${riskColor(risk)}`)}>{risk?.toUpperCase() || 'UNKNOWN'}</span>
);

const DataStat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="data-stat">
    <span>{label}</span>
    <strong>{value}</strong>
  </div>
);

/* -------------------------------------------------------------------------- */
/*                                 Layouts                                    */
/* -------------------------------------------------------------------------- */

const Navbar: React.FC = () => {
  const [open, setOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();

  return (
    <header className={clsx('nav', open && 'nav--open')}>
      <div className="container nav__inner">
        <Link to="/" className="nav__brand">MediCare</Link>
        <button
          className="nav__mobile-toggle"
          aria-label="Toggle navigation"
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          <span />
          <span />
          <span />
        </button>

        <nav className="nav__links" aria-label="Primary">
          <Link className="nav__item" to="/">Home</Link>
          <Link className="nav__item" to="/#features">Features</Link>
          <Link className="nav__item" to="/#how">How it works</Link>
          <Link className="nav__item" to="/#models">AI Models</Link>
          <Link className="nav__item" to="/about">About</Link>
        </nav>

        <div className="nav__actions">
          <button className="btn btn--ghost" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === 'dark' ? '☀️' : '🌙'}
          </button>
          <Link className="btn btn--primary btn--large" to="/prediction">Start Health Assessment</Link>
        </div>
      </div>
    </header>
  );
};

const Footer: React.FC = () => (
  <footer className="site-footer">
    <div className="container site-footer__inner">
      <div>
        <Link className="nav__brand" to="/">MediCare</Link>
        <p className="text--muted">AI-assisted healthcare insights.</p>
      </div>

      <nav className="footer__links" aria-label="Footer">
        <Link to="/#features">Features</Link>
        <Link to="/#how">How it works</Link>
        <Link to="/prediction">Prediction</Link>
        <Link to="/about">About</Link>
      </nav>

      <div className="footer__note">
        <p className="text--muted">MediCare provides AI-assisted informational insights and does not replace professional medical diagnosis, treatment or emergency care.</p>
      </div>
    </div>
  </footer>
);

/* -------------------------------------------------------------------------- */
/*                                Home Sections                               */
/* -------------------------------------------------------------------------- */

const Hero: React.FC = () => (
  <section className="hero section hero--premium">
    <div className="container hero__inner">
      <div className="hero__content">
        <span className="eyebrow eyebrow--green">AI-POWERED HEALTH INTELLIGENCE</span>
        <h1>Understand your health. Make better decisions.</h1>
        <p className="hero__lead">
          MediCare uses machine learning to transform health information into clear, actionable insights while keeping professional medical guidance at the center.
        </p>

        <div className="hero__actions">
          <Link className="btn btn--primary btn--large" to="/prediction">Start Health Assessment</Link>
          <a className="btn btn--secondary" href="#how">Explore How It Works</a>
        </div>

        <div className="hero__badges">
          <div className="hero__badge">
            <span>Model</span>
            <strong>Random Forest</strong>
          </div>
          <div className="hero__badge">
            <span>Status</span>
            <strong>Online</strong>
          </div>
        </div>
      </div>

      <div className="hero__visual">
        <div className="hero__visual-card card card--glass">
          <div className="hero__visual-header">
            <span className="pill pill--success">Model Online</span>
            <span className="hero__visual-label">Trusted AI health insights</span>
          </div>
          <div className="hero__dashboard">
            <div className="hero__dashboard-top">
              <div>
                <span>Prediction confidence</span>
                <strong>78%</strong>
              </div>
              <span className="pill pill--info">Live</span>
            </div>
            <div className="confidence-bar">
              <div className="confidence-bar__fill" style={{ width: '78%' }} />
            </div>
            <div className="hero__dashboard-summary">
              <div>
                <strong>85%</strong>
                <span>Confidence</span>
              </div>
              <div>
                <strong>Low</strong>
                <span>Risk</span>
              </div>
              <div>
                <strong>10</strong>
                <span>Conditions</span>
              </div>
            </div>
          </div>
        </div>

        <div className="hero__mini-card card card--soft hero__mini-card--top">
          <span className="eyebrow eyebrow--green">AI Insight</span>
          <p>Clinically-minded health predictions powered by the real backend.</p>
        </div>

        <div className="hero__mini-card card card--soft hero__mini-card--bottom">
          <strong>85%</strong>
          <span>Average confidence</span>
        </div>
      </div>
    </div>
  </section>
);

const TrustStrip: React.FC = () => (
  <section className="status-strip">
    <div className="container status-strip__content">
      <div className="status-strip__item">
        <span className="status-strip__icon">🛡️</span>
        <p><strong>Secure health insights</strong> managed through safe, local backend connectivity.</p>
      </div>
      <div className="status-strip__item">
        <span className="status-strip__icon">✅</span>
        <p><strong>Transparent AI assessment</strong> with confidence and risk details for every prediction.</p>
      </div>
      <div className="status-strip__item">
        <span className="status-strip__icon">📊</span>
        <p><strong>Data-driven guidance</strong> that keeps the clinician in control.</p>
      </div>
    </div>
  </section>
);

const FeaturesSection: React.FC = () => (
  <section id="features" className="section section--feature-grid">
    <div className="container">
      <SectionHeader
        eyebrow="Core capabilities"
        title="A focused AI workflow for clinical decision support"
        description="MediCare helps care teams capture health signals, understand prediction confidence, and review tailored recommendations from the same backend model." 
      />

      <div className="feature-grid">
        <FeatureCard
          icon="🔍"
          title="AI health prediction"
          description="Transform basic patient signals into a model-backed condition prediction instantly."
        />
        <FeatureCard
          icon="📊"
          title="Prediction confidence"
          description="See backend confidence clearly so every prediction is easier to interpret."
        />
        <FeatureCard
          icon="🩺"
          title="Actionable recommendations"
          description="Review medicines, advice, recovery guidance and clinician referral notes."
        />
        <FeatureCard
          icon="⚕️"
          title="Risk classification"
          description="Understand low, medium or high risk from the same patient inputs."
        />
      </div>
    </div>
  </section>
);

const HowItWorksSection: React.FC = () => (
  <section id="how" className="section section--timeline">
    <div className="container">
      <SectionHeader
        eyebrow="How it works"
        title="A clear four-step assessment flow"
        description="MediCare converts patient inputs into a concise AI-backed health insight, without hiding the clinical context."
      />

      <div className="timeline-grid">
        <div className="timeline-step">
          <div className="timeline-step__marker">01</div>
          <h3>Enter health information</h3>
          <p>Capture age, gender, vitals and symptom signals in one polished assessment.</p>
        </div>
        <div className="timeline-step">
          <div className="timeline-step__marker">02</div>
          <h3>MediCare processes your data</h3>
          <p>The backend converts inputs into the exact model format and validates them securely.</p>
        </div>
        <div className="timeline-step">
          <div className="timeline-step__marker">03</div>
          <h3>AI generates predictions</h3>
          <p>The same Flask model engine returns a condition, confidence, risk and top predictions.</p>
        </div>
        <div className="timeline-step">
          <div className="timeline-step__marker">04</div>
          <h3>Review health insights</h3>
          <p>See the condition, confidence, risk badge and tailored recommendations in a premium dashboard.</p>
        </div>
      </div>
    </div>
  </section>
);

const AIStatusSection: React.FC = () => {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [models, setModels] = useState<ModelsStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadStatus() {
      setLoading(true);
      setError(null);
      try {
        const [healthResult, modelsResult] = await Promise.all([getHealth(), getModels()]);
        if (!active) return;
        setHealth(healthResult as HealthStatus);
        setModels(modelsResult as ModelsStatus);
      } catch (err) {
        if (!active) return;
        setError('Unable to connect to the MediCare AI service. Please ensure the backend is running.');
      } finally {
        if (active) setLoading(false);
      }
    }

    loadStatus();
    return () => {
      active = false;
    };
  }, []);

  const online = health?.status === 'healthy';

  return (
    <section id="models" className="section section--model-status">
      <div className="container model-grid">
        <div className="model-card card card--glass">
          <span className="eyebrow eyebrow--green">AI model status</span>
          <h3>{online ? 'Live model is ready' : 'Model status unavailable'}</h3>
          <p className="section__subtitle">MediCare connects directly to the Flask backend and the trained Random Forest engine.</p>
          <div className="model-card__stats">
            <div>
              <strong>{models?.current_model || 'Random Forest'}</strong>
              <span>Prediction engine</span>
            </div>
            <div>
              <strong>{models?.diseases_count ?? '—'}</strong>
              <span>Supported conditions</span>
            </div>
            <div>
              <strong>{String(health?.medicine_db_entries ?? '—')}</strong>
              <span>Medicine entries</span>
            </div>
          </div>
          <div className="model-card__diseases">
            <span>Top conditions</span>
            <div className="disease-tags">
              {models?.diseases.slice(0, 5).map((disease) => (
                <span key={disease} className="disease-tag">{disease}</span>
              ))}
            </div>
          </div>
        </div>

        <div className="status-panel card card--soft model-status-panel">
          <div className="status-panel__header">
            <span className="eyebrow eyebrow--green">Service connection</span>
            <StatusBadge status={online ? 'online' : 'offline'} label={online ? 'AI Service Online' : 'AI Service Offline'} />
          </div>
          <p className="status-panel__description">
            {loading ? 'Connecting to the backend service...' : error || health?.message || 'Health status is unavailable.'}
          </p>
          <div className="status-panel__stats">
            <DataStat label="Model loaded" value={health?.model_loaded ? 'Yes' : 'No'} />
            <DataStat label="Encoder loaded" value={health?.encoder_loaded ? 'Yes' : 'No'} />
            <DataStat label="Medicine entries" value={health ? String(health.medicine_db_entries) : '—'} />
          </div>
        </div>
      </div>
    </section>
  );
};

const PreviewCTA: React.FC = () => (
  <section className="section section--cta">
    <div className="container cta-card card card--glass">
      <div>
        <span className="eyebrow eyebrow--green">Ready to assess your health?</span>
        <h2>Start the assessment and receive AI-backed care guidance.</h2>
        <p>Use the same Flask backend model to generate a prediction with confidence, risk and personalized recommendations.</p>
      </div>
      <Link className="btn btn--primary btn--large" to="/prediction">Analyze My Health</Link>
    </div>
  </section>
);

const HomePage: React.FC = () => (
  <>
    <Hero />
    <TrustStrip />
    <FeaturesSection />
    <HowItWorksSection />
    <AIStatusSection />
    <PreviewCTA />
  </>
);

/* -------------------------------------------------------------------------- */
/*                              Prediction Page                               */
/* -------------------------------------------------------------------------- */

const PredictionModule: React.FC = () => {
  const [form, setForm] = useState<PredictionFormState>({
    age: null,
    gender: null,
    bloodPressure: null,
    cholesterol: null,
    fever: null,
    cough: null,
    fatigue: null,
    breathing: null,
  });
  const [result, setResult] = useState<PredictionResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phaseIndex, setPhaseIndex] = useState(0);

  const hasTreatment = [result?.medicines, result?.advice, result?.foods_to_eat, result?.foods_to_avoid, result?.dosage_instructions].some(
    (item) => Array.isArray(item) && item.length > 0,
  );

  const activePhase = pulseSteps[phaseIndex % pulseSteps.length];

  useEffect(() => {
    if (!loading) return;
    const timeout = window.setInterval(() => {
      setPhaseIndex((current) => current + 1);
    }, 1800);
    return () => window.clearInterval(timeout);
  }, [loading]);

  const updateField = <K extends keyof PredictionFormState>(field: K, value: PredictionFormState[K]) => {
    setForm((current) => ({ ...current, [field]: value }));
    setError(null);
  };

  const resetForm = () => {
    setError(null);
    setResult(null);
    setForm({
      age: null,
      gender: null,
      bloodPressure: null,
      cholesterol: null,
      fever: null,
      cough: null,
      fatigue: null,
      breathing: null,
    });
  };

  const validateForm = () => {
    if (form.age === null || Number.isNaN(form.age)) return 'Please enter a valid age between 0 and 120.';
    if (form.age < 0 || form.age > 120) return 'Age must be between 0 and 120.';
    if (form.gender === null) return 'Please select a gender.';
    if (form.bloodPressure === null) return 'Please select blood pressure.';
    if (form.cholesterol === null) return 'Please select cholesterol level.';
    if (form.fever === null) return 'Please select whether fever is present.';
    if (form.cough === null) return 'Please select whether cough is present.';
    if (form.fatigue === null) return 'Please select whether fatigue is present.';
    if (form.breathing === null) return 'Please select whether breathing difficulty is present.';
    return null;
  };

  const submitPrediction = async () => {
    const validation = validateForm();
    if (validation) {
      setError(validation);
      return;
    }

    setError(null);
    setResult(null);
    setLoading(true);
    setPhaseIndex(0);

    try {
      const payload = {
        age: form.age,
        gender: form.gender,
        bloodPressure: form.bloodPressure,
        cholesterol: form.cholesterol,
        fever: form.fever,
        cough: form.cough,
        fatigue: form.fatigue,
        breathing: form.breathing,
      };
      const response = await postPredict(payload);
      setResult(response as PredictionResult);
    } catch (err: any) {
      setError(err?.message || 'Unable to connect to the backend service. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="prediction-grid">
      <aside className="prediction-panel card card--soft">
        <div className="section__header">
          <span className="eyebrow eyebrow--green">Patient information</span>
          <h2>Enter the key data points</h2>
          <p className="section__subtitle">All fields are required. MediCare converts answers into the correct clinical input format.</p>
        </div>

        <div className="form-panel">
          <div className="field-row">
            <div className="field-block">
              <label className="field-label">Age</label>
              <input
                className="field-input"
                type="number"
                min={0}
                max={120}
                value={form.age ?? ''}
                onChange={(event) => updateField('age', event.target.value === '' ? null : Number(event.target.value))}
                placeholder="e.g. 42"
              />
            </div>
            <div className="field-block">
              <OptionButtonGroup
                label="Gender"
                value={form.gender}
                options={options.gender}
                onChange={(value) => updateField('gender', value)}
              />
            </div>
          </div>

          <div className="field-row">
            <OptionButtonGroup
              label="Blood pressure"
              value={form.bloodPressure}
              options={options.bloodPressure}
              onChange={(value) => updateField('bloodPressure', value)}
              helper="Low, normal or high"
            />
            <OptionButtonGroup
              label="Cholesterol"
              value={form.cholesterol}
              options={options.cholesterol}
              onChange={(value) => updateField('cholesterol', value)}
              helper="Low, normal or high"
            />
          </div>

          <div className="field-row">
            <OptionButtonGroup
              label="Fever"
              value={form.fever}
              options={options.binary}
              onChange={(value) => updateField('fever', value)}
            />
            <OptionButtonGroup
              label="Cough"
              value={form.cough}
              options={options.binary}
              onChange={(value) => updateField('cough', value)}
            />
          </div>

          <div className="field-row">
            <OptionButtonGroup
              label="Fatigue"
              value={form.fatigue}
              options={options.binary}
              onChange={(value) => updateField('fatigue', value)}
            />
            <OptionButtonGroup
              label="Difficulty breathing"
              value={form.breathing}
              options={options.binary}
              onChange={(value) => updateField('breathing', value)}
            />
          </div>

          {error && <div className="form-error" role="alert">{error}</div>}

          <div className="form-actions">
            <button className="btn btn--secondary" type="button" onClick={resetForm} disabled={loading}>
              Reset form
            </button>
            <button className="btn btn--primary" type="button" onClick={submitPrediction} disabled={loading}>
              {loading ? 'Analyzing…' : 'Submit prediction'}
            </button>
          </div>

          <p className="form-note">MediCare is an informational tool only. It does not replace professional medical diagnosis.</p>
        </div>
      </aside>

      <section className="prediction-result-panel">
        {loading && (
          <div className="loading-panel card card--glass">
            <span className="eyebrow eyebrow--green">Analyzing your health profile</span>
            <p className="loading-copy">{activePhase}</p>
            <ul className="loading-list">
              {pulseSteps.map((step, index) => (
                <li key={step} className={clsx(index === phaseIndex % pulseSteps.length && 'loading-list__active')}>
                  {step}
                </li>
              ))}
            </ul>
          </div>
        )}

        {!loading && result && (
          <div className="result-card card card--surface">
            <div className="result-card__header">
              <div>
                <span className="eyebrow eyebrow--green">AI health assessment</span>
                <h2>{result.disease}</h2>
                <p className="section__subtitle">This result reflects the prediction from the backend model.</p>
              </div>
              <div className="result-metrics">
                <div className="metric-card">
                  <span className="metric-card__label">Confidence</span>
                  <strong>{formatConfidence(result.confidence)}</strong>
                  <div className="metric-bar">
                    <div className="metric-bar__fill" style={{ width: `${Math.min(Math.max(result.confidence, 0), 100)}%` }} />
                  </div>
                </div>
                <div className="metric-card">
                  <span className="metric-card__label">Risk level</span>
                  <RiskPill risk={result.risk} />
                </div>
                <div className="metric-card">
                  <span className="metric-card__label">Model</span>
                  <span className="pill pill--info">{result.model_used || 'rf'}</span>
                </div>
              </div>
            </div>

            <div className="result-notice">
              <p>{getRiskCopy(result.risk)}</p>
              {result.confidence < 60 && (
                <p className="notice-warning">Confidence is lower than 60%. Consult a healthcare professional for next steps.</p>
              )}
            </div>

            <div className="result-grid-large">
              <article className="result-section card card--soft">
                <h3>Recommended actions</h3>
                {hasTreatment ? (
                  <div className="result-list-grid">
                    <div>
                      <h4>Medicines</h4>
                      {splitArray(result.medicines).length ? (
                        <ul>{splitArray(result.medicines).map((item, index) => <li key={index}>{item}</li>)}</ul>
                      ) : <p className="muted">No medicine details available.</p>}
                    </div>
                    <div>
                      <h4>Advice</h4>
                      {splitArray(result.advice).length ? (
                        <ul>{splitArray(result.advice).map((item, index) => <li key={index}>{item}</li>)}</ul>
                      ) : <p className="muted">No advice available.</p>}
                    </div>
                    <div>
                      <h4>Foods to eat</h4>
                      {splitArray(result.foods_to_eat).length ? (
                        <ul>{splitArray(result.foods_to_eat).map((item, index) => <li key={index}>{item}</li>)}</ul>
                      ) : <p className="muted">No recommendations available.</p>}
                    </div>
                    <div>
                      <h4>Foods to avoid</h4>
                      {splitArray(result.foods_to_avoid).length ? (
                        <ul>{splitArray(result.foods_to_avoid).map((item, index) => <li key={index}>{item}</li>)}</ul>
                      ) : <p className="muted">No avoidance guidance available.</p>}
                    </div>
                  </div>
                ) : (
                  <p className="muted">Specific treatment information is not available for this prediction. Please consult a qualified healthcare professional.</p>
                )}
              </article>

              <div className="result-summary-grid">
                <article className="result-summary card card--soft">
                  <h4>Recovery time</h4>
                  <p>{result.recovery_time || 'Not specified'}</p>
                </article>
                <article className="result-summary card card--soft">
                  <h4>When to see a doctor</h4>
                  <p>{result.when_to_see_doctor || 'When symptoms persist or worsen.'}</p>
                </article>
                <article className="result-summary card card--soft">
                  <h4>Prediction timestamp</h4>
                  <p>{new Date(result.timestamp).toLocaleString()}</p>
                </article>
              </div>
            </div>

            <article className="result-section card card--soft">
              <h3>Top predictions</h3>
              {Array.isArray(result.top5) && result.top5.length ? (
                <ul className="top-predictions">
                  {result.top5.map((item, index) => (
                    <li key={`${item.disease}-${index}`}>
                      <span>{index + 1}. {item.disease}</span>
                      <strong>{formatConfidence(item.confidence)}</strong>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Top prediction details are unavailable.</p>
              )}
            </article>
          </div>
        )}

        {!loading && !result && (
          <div className="result-placeholder card card--soft">
            <span className="eyebrow eyebrow--green">Prediction summary</span>
            <h3>Complete the form to generate an assessment</h3>
            <p className="muted">MediCare will show the disease prediction, confidence, risk and care guidance when the backend returns a result.</p>
          </div>
        )}
      </section>
    </div>
  );
};

const PredictionPage: React.FC = () => (
  <div className="section section--assessment">
    <div className="container">
      <div className="section__header section__header--wide">
        <span className="eyebrow eyebrow--green">Health assessment</span>
        <h2>Start your health assessment</h2>
        <p className="section__subtitle">Provide a few health details to generate an AI-powered health insight.</p>
      </div>
      <PredictionModule />
    </div>
  </div>
);

const AboutPage: React.FC = () => (
  <div className="section section--about">
    <div className="container">
      <div className="section__header">
        <span className="eyebrow eyebrow--green">About MediCare</span>
        <h2>AI-powered health insights designed for clinicians</h2>
        <p className="section__subtitle">MediCare connects patient inputs to a vetted backend model, surfacing condition predictions, confidence and guidance with a polished interface.</p>
      </div>
      <div className="about-grid">
        <article className="about-card card card--soft">
          <h3>What is MediCare?</h3>
          <p>A front-end platform that uses the existing Flask backend to turn basic health data into actionable prediction summaries.</p>
        </article>
        <article className="about-card card card--soft">
          <h3>How AI is used</h3>
          <p>The app sends validated patient signals to the backend model and displays the returned disease, confidence, risk and recommendation data clearly.</p>
        </article>
        <article className="about-card card card--soft">
          <h3>Why it matters</h3>
          <p>MediCare is built to support informed decisions with a premium interface, while leaving clinical judgement and diagnosis to healthcare professionals.</p>
        </article>
      </div>
    </div>
  </div>
);

const ContactPage: React.FC = () => (
  <div className="section">
    <div className="container">
      <div className="section__header">
        <span className="eyebrow eyebrow--green">Get in touch</span>
        <h2>Contact the MediCare team</h2>
        <p className="section__subtitle">Use the form below for general inquiries or questions about the AI assessment experience.</p>
      </div>
      <form className="contact-form card card--soft" noValidate>
        <div className="field-row">
          <div className="field-block">
            <label className="field-label">Name</label>
            <input className="field-input" type="text" required />
          </div>
          <div className="field-block">
            <label className="field-label">Email</label>
            <input className="field-input" type="email" required />
          </div>
        </div>

        <div className="field-block">
          <label className="field-label">Message</label>
          <textarea className="field-input" rows={6} required />
        </div>

        <div className="form-actions">
          <button className="btn btn--primary" type="submit">Send message</button>
        </div>
      </form>
    </div>
  </div>
);

const DashboardPage: React.FC = () => (
  <div className="section">
    <div className="container">
      <div className="section__header">
        <span className="eyebrow eyebrow--green">Dashboard</span>
        <h2>Operational overview</h2>
        <p className="section__subtitle">Summary widgets remain available for future analytics and clinician metrics.</p>
      </div>
      <div className="widgets">
        <div className="widget card">Line chart placeholder</div>
        <div className="widget card">Pie chart placeholder</div>
        <div className="widget card">Recent predictions placeholder</div>
      </div>
    </div>
  </div>
);

const NotFoundPage: React.FC = () => (
  <div className="section section--centered">
    <div className="container">
      <div className="card card--soft notfound-card">
        <h2>404 — Page not found</h2>
        <p className="muted">The page you are looking for does not exist.</p>
        <Link className="btn btn--primary" to="/">Return home</Link>
      </div>
    </div>
  </div>
);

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

const AppRoot: React.FC = () => (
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

const root = createRoot(document.getElementById('root') as HTMLElement);
root.render(<AppRoot />);
