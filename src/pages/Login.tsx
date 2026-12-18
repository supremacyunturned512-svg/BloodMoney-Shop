import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, LockKeyhole } from 'lucide-react';
import { TextInput } from '../components/Field';
import Spinner, { PageLoader } from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { errorFields, errorMessage } from '../lib/api';

export function safeNext(raw: string | null): string {
  if (!raw) return '/account';
  if (!raw.startsWith('/') || raw.startsWith('//')) return '/account';
  return raw;
}

export default function Login() {
  const { user, loading, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <PageLoader label="Checking your session…" />;
  if (user) return <Navigate to={next} replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    setFields({});
    if (!email.trim() || !password) {
      setFields({
        ...(!email.trim() ? { email: 'Email is required.' } : {}),
        ...(!password ? { password: 'Password is required.' } : {}),
      });
      return;
    }
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      toast.success('Welcome back.');
      navigate(next, { replace: true });
    } catch (error) {
      setFields(errorFields(error));
      setFormError(errorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <span className="icon-tile">
          <LockKeyhole size={20} aria-hidden="true" />
        </span>
        <p className="eyebrow">Player account</p>
        <h1>Welcome back</h1>
        <p className="auth-lead">Sign in to buy upgrades, track orders, and manage your account.</p>

        {formError && !Object.keys(fields).length && (
          <div className="notice notice-error" role="alert">
            {formError}
          </div>
        )}
        {formError && Object.keys(fields).length > 0 && (
          <div className="notice notice-error" role="alert">
            Please fix the highlighted fields.
          </div>
        )}

        <form className="form-stack" onSubmit={onSubmit} noValidate>
          <TextInput
            id="login-email"
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            error={fields.email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (fields.email) setFields((prev) => ({ ...prev, email: '' }));
            }}
          />
          <TextInput
            id="login-password"
            label="Password"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            error={fields.password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (fields.password) setFields((prev) => ({ ...prev, password: '' }));
            }}
          />
          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? <Spinner label="Signing in…" small /> : <>Sign in <ArrowRight size={16} aria-hidden="true" /></>}
          </button>
        </form>

        <p className="auth-switch">
          New to BloodMoney RP?{' '}
          <Link to={`/register${next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''}`}>Create an account</Link>
        </p>
      </div>
    </div>
  );
}
