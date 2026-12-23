import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import { supabaseConfigStatus } from '../../lib/supabaseClient';
import { AuthState, signInAdmin } from '../../services/authService';
import { ServiceError } from '../../services/serviceErrors';
import { KolamDiamondMark } from '../KolamMotif';

interface AdminLoginProps {
  onSuccess: (state: AuthState) => void;
  onExit: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onSuccess, onExit }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email.trim() || !password) {
      setErrorMessage('Please enter both your administrator email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const authState = await signInAdmin(email, password);
      setPassword('');
      onSuccess(authState);
    } catch (err) {
      if (err instanceof ServiceError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Unable to sign in right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-login-wrap">
      <div className="admin-login-card">
        <div className="admin-login-header">
          <div className="admin-login-crest" aria-hidden="true">
            <KolamDiamondMark size={20} />
          </div>
          <p className="admin-login-tamil tamil-text">நிர்வாகி உள்நுழைவு</p>
          <h1 className="admin-login-title">Curator Sign-In</h1>
          <p className="admin-login-desc">
            Private access to upload drafts, refine artwork notes, and manage the{' '}
            <strong>Rajiyin Kaivannam</strong> archive.
          </p>
        </div>

        {!supabaseConfigStatus.configured && (
          <div className="admin-alert admin-alert--info" style={{ marginBottom: '1.15rem' }}>
            <AlertCircle size={17} strokeWidth={1.7} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>
              {supabaseConfigStatus.reason ??
                'Supabase environment variables are not configured yet.'}
            </span>
          </div>
        )}

        {errorMessage && (
          <div
            className="admin-alert admin-alert--error"
            role="alert"
            style={{ marginBottom: '1.15rem' }}
          >
            <AlertCircle size={17} strokeWidth={1.7} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorMessage}</span>
          </div>
        )}

        <form className="admin-form" onSubmit={handleSubmit} noValidate>
          <div className="admin-field">
            <label htmlFor="admin-email">Administrator Email</label>
            <input
              id="admin-email"
              type="email"
              autoComplete="email"
              className="admin-input"
              placeholder="name@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting || !supabaseConfigStatus.configured}
              required
            />
          </div>

          <div className="admin-field">
            <label htmlFor="admin-password">Password</label>
            <div className="admin-password-wrap">
              <input
                id="admin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="admin-input"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={submitting || !supabaseConfigStatus.configured}
                required
              />
              <button
                type="button"
                className="admin-password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="btn-primary admin-login-submit"
            disabled={submitting || !supabaseConfigStatus.configured}
          >
            {submitting ? (
              <>
                <Loader2 size={15} className="admin-spinner" />
                <span>Verifying Access…</span>
              </>
            ) : (
              <>
                <ShieldCheck size={15} strokeWidth={1.8} />
                <span>Sign In as Curator</span>
              </>
            )}
          </button>
        </form>

        <div className="admin-login-note">
          <p>
            Access is verified against the server-side <code>admin_users</code> allowlist.
            Unauthorised accounts are signed out immediately.
          </p>
          <button
            type="button"
            className="admin-btn-ghost"
            onClick={onExit}
            style={{ marginTop: '1rem' }}
          >
            <ArrowLeft size={14} />
            <span>Return to Gallery</span>
          </button>
        </div>
      </div>
    </div>
  );
};
