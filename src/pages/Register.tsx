import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, UserPlus } from 'lucide-react';
import { TextInput } from '../components/Field';
import Spinner, { PageLoader } from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { errorFields, errorMessage } from '../lib/api';
import { emailError, ingameNameError, passwordError, usernameError } from '../lib/validation';
import { safeNext } from './Login';

export default function Register() {
  const { user, loading, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const next = safeNext(searchParams.get('next'));

  const [values, setValues] = useState({
    username: '',
    ingame_name: '',
    email: '',
    password: '',
    confirm: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <PageLoader label="Checking your session…" />;
  if (user) return <Navigate to={next} replace />;

  const validateField = (name: keyof typeof values, value: string): string => {
    switch (name) {
      case 'username':
        return usernameError(value);
      case 'ingame_name':
        return ingameNameError(value);
      case 'email':
        return emailError(value);
      case 'password':
        return passwordError(value);
      case 'confirm':
        return value !== values.password ? 'Passwords do not match.' : '';
      default:
        return '';
    }
  };

  const setField = (name: keyof typeof values, value: string) => {
    setValues((prev) => ({ ...prev, [name]: value }));
    // Re-validate live only after the field already has an error.
    if (errors[name]) {
      const message = name === 'confirm' && value !== values.password ? 'Passwords do not match.' : validateField(name, value);
      setErrors((prev) => ({ ...prev, [name]: message }));
    }
  };

  const blurField = (name: keyof typeof values) => {
    const message = validateField(name, values[name]);
    setErrors((prev) => ({ ...prev, [name]: message }));
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    const nextErrors: Record<string, string> = {};
    (Object.keys(values) as Array<keyof typeof values>).forEach((name) => {
      const message = validateField(name, values[name]);
      if (message) nextErrors[name] = message;
    });
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setSubmitting(true);
    try {
      await register({
        email: values.email.trim(),
        password: values.password,
        username: values.username.trim(),
        ingame_name: values.ingame_name.trim(),
      });
      toast.success(`Welcome to BloodMoney RP, ${values.username.trim()}!`);
      navigate(next, { replace: true });
    } catch (error) {
      const serverFields = errorFields(error);
      if (Object.keys(serverFields).length > 0) {
        setErrors(serverFields);
      } else {
        setFormError(errorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card auth-card-wide">
        <span className="icon-tile">
          <UserPlus size={20} aria-hidden="true" />
        </span>
        <p className="eyebrow">Player account</p>
        <h1>Create your account</h1>
        <p className="auth-lead">One account for the store, your upgrades, and your order history.</p>

        {formError && (
          <div className="notice notice-error" role="alert">
            {formError}
          </div>
        )}

        <form className="form-stack" onSubmit={onSubmit} noValidate>
          <div className="form-grid-2">
            <TextInput
              id="reg-username"
              label="Username"
              type="text"
              autoComplete="username"
              placeholder="3–20 characters"
              hint="Letters, numbers, and underscores only."
              value={values.username}
              error={errors.username}
              onChange={(event) => setField('username', event.target.value)}
              onBlur={() => blurField('username')}
            />
            <TextInput
              id="reg-ingame"
              label="In-game name"
              type="text"
              placeholder="Your character name"
              optional
              value={values.ingame_name}
              error={errors.ingame_name}
              onChange={(event) => setField('ingame_name', event.target.value)}
              onBlur={() => blurField('ingame_name')}
            />
          </div>
          <TextInput
            id="reg-email"
            label="Email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            error={errors.email}
            onChange={(event) => setField('email', event.target.value)}
            onBlur={() => blurField('email')}
          />
          <div className="form-grid-2">
            <TextInput
              id="reg-password"
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              value={values.password}
              error={errors.password}
              onChange={(event) => setField('password', event.target.value)}
              onBlur={() => blurField('password')}
            />
            <TextInput
              id="reg-confirm"
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              placeholder="Repeat your password"
              value={values.confirm}
              error={errors.confirm}
              onChange={(event) => setField('confirm', event.target.value)}
              onBlur={() => blurField('confirm')}
            />
          </div>
          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? (
              <Spinner label="Creating account…" small />
            ) : (
              <>
                Create account <ArrowRight size={16} aria-hidden="true" />
              </>
            )}
          </button>
        </form>

        <p className="auth-switch">
          Already have an account?{' '}
          <Link to={`/login${next !== '/account' ? `?next=${encodeURIComponent(next)}` : ''}`}>Sign in</Link>
        </p>
      </div>
    </div>
  );
}
