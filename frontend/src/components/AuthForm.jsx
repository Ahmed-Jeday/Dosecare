import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, User, Stethoscope } from 'lucide-react';
import { PRODUCT_IMG } from '../constants.js';
import { useAuth } from '../context/AuthContext.jsx';
import Logo from './Logo.jsx';

const ROLES = [
  { value: 'patient', label: 'Patient', hint: 'Je cherche des soins', Icon: User },
  { value: 'doctor', label: 'Médecin', hint: 'Je suis professionnel de santé', Icon: Stethoscope },
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputClass = (hasError) =>
  `w-full h-12 rounded-xl border bg-white px-4 font-inter text-base text-black
   placeholder:text-black/40 outline-none transition-colors duration-200
   focus-visible:ring-2 focus-visible:ring-brand-green focus-visible:border-brand-green
   ${hasError ? 'border-red-600' : 'border-black/15 hover:border-black/40'}`;

function Field({ id, label, error, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-inter text-sm text-black/80" style={{ fontWeight: 500 }}>
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="font-inter text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function validate(mode, { name, email, password, role }) {
  const errors = {};
  if (mode === 'signup' && !name.trim()) errors.name = 'Entrez votre nom.';
  if (!EMAIL_RE.test(email)) errors.email = 'Entrez une adresse e-mail valide.';
  if (mode === 'signup') {
    if (password.length < 8) errors.password = 'Le mot de passe doit contenir au moins 8 caractères.';
    if (!role) errors.role = 'Choisissez un profil : patient ou médecin.';
  } else if (!password) {
    errors.password = 'Entrez votre mot de passe.';
  }
  return errors;
}

/**
 * Formulaire de connexion / inscription, partagé par les pages Login et Register.
 * Props :
 *   mode      — 'login' | 'signup'
 *   onSubmit  — appelé avec { mode, name?, email, password, role? } quand le formulaire est valide.
 */
export default function AuthForm({
  mode = 'login',
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signUp } = useAuth();
  const [values, setValues] = useState({ name: '', email: '', password: '', role: null });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [authError, setAuthError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSignup = mode === 'signup';
  const redirectAfterAuth = (user) => {
    const from = location.state?.from;
    const destination = user.role === 'doctor' ? '/d' : '/p';
    navigate(from || destination, { replace: true });
  };

  const setField = (key) => (e) => {
    const value = e.target.value;
    setValues((v) => ({ ...v, [key]: value }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
    setAuthError('');
    setNotice('');
  };

  const selectRole = (role) => {
    setValues((v) => ({ ...v, role }));
    if (errors.role) setErrors((er) => ({ ...er, role: undefined }));
    setAuthError('');
    setNotice('');
  };

  const switchMode = (next) => {
    setErrors({});
    setAuthError('');
    setNotice('');
    navigate(next === 'signup' ? '/register' : '/login');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validate(mode, values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    setAuthError('');
    setNotice('');

    try {
      if (isSignup) {
        const result = await signUp({
          name: values.name.trim(),
          email: values.email.trim(),
          password: values.password,
          role: values.role,
        });

        if (result.requiresEmailConfirmation) {
          setNotice('Compte créé. Consultez votre e-mail pour confirmer votre adresse avant de vous connecter.');
        } else {
          redirectAfterAuth(result.user);
        }
      } else {
        const result = await signIn({ email: values.email.trim(), password: values.password });
        redirectAfterAuth(result.user);
      }
    } catch (error) {
      const messages = {
        'Invalid login credentials': 'E-mail ou mot de passe incorrect.',
        'Email not confirmed': 'Confirmez votre e-mail avant de vous connecter.',
        'User already registered': 'Un compte existe déjà avec cette adresse.',
      };
      setAuthError(
        messages[error?.message] ||
          (error instanceof Error ? error.message : 'Une erreur est survenue. Veuillez réessayer.')
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main
      className="relative min-h-screen w-full flex items-center justify-center overflow-hidden bg-[#1a3c2a] px-5 py-10"
      style={{
        backgroundImage: `url("${PRODUCT_IMG}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      {/* Même voile sombre que la landing pour la lisibilité */}
      <div
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.35) 45%, rgba(0,0,0,0.15) 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-[460px] animate-fade-up">
        {/* Logo identique à la Navbar */}
        <Logo
          to="/"
          className="animate-slide-left delay-200 justify-center mb-6 text-white"
        />

        <div className="bg-[#FEFDF9]/95 backdrop-blur-md rounded-2xl border border-white/40 shadow-2xl p-6 sm:p-8">
          {/* Onglets Connexion / Inscription */}
          <div
            role="tablist"
            aria-label="Mode d’accès"
            className="grid grid-cols-2 gap-1 rounded-full bg-black/5 p-1 mb-6"
          >
            {[
              { id: 'login', label: 'Connexion' },
              { id: 'signup', label: 'Inscription' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={mode === tab.id}
                onClick={() => switchMode(tab.id)}
                className={`h-10 rounded-full font-inter text-base transition-colors duration-200
                  focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green
                  ${mode === tab.id ? 'bg-[#1a3c2a] text-white shadow' : 'text-black/60 hover:text-black'}`}
                style={{ fontWeight: 500, letterSpacing: '-0.02em' }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <h1
            className="font-dm text-3xl text-black mb-1"
            style={{ fontWeight: 400, letterSpacing: '-0.05em', lineHeight: 1.1 }}
          >
            {isSignup ? 'Créer un compte' : 'Bon retour'}
          </h1>
          <p className="font-inter text-base text-black/60 mb-6" style={{ letterSpacing: '-0.02em' }}>
            {isSignup
              ? 'Renseignez vos informations et choisissez votre profil.'
              : 'Connectez-vous avec votre e-mail et votre mot de passe.'}
          </p>

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4" aria-busy={submitting}>
            {isSignup && (
              <Field id="name" label="Nom complet" error={errors.name}>
                <input
                  id="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Nom Prénom"
                  value={values.name}
                  onChange={setField('name')}
                  aria-invalid={!!errors.name}
                  aria-describedby={errors.name ? 'name-error' : undefined}
                  className={inputClass(!!errors.name)}
                />
              </Field>
            )}

            <Field id="email" label="E-mail" error={errors.email}>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="vous@exemple.com"
                value={values.email}
                onChange={setField('email')}
                aria-invalid={!!errors.email}
                aria-describedby={errors.email ? 'email-error' : undefined}
                className={inputClass(!!errors.email)}
              />
            </Field>

            <Field id="password" label="Mot de passe" error={errors.password}>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isSignup ? 'new-password' : 'current-password'}
                  placeholder={isSignup ? '8 caractères minimum' : 'Votre mot de passe'}
                  value={values.password}
                  onChange={setField('password')}
                  aria-invalid={!!errors.password}
                  aria-describedby={errors.password ? 'password-error' : undefined}
                  className={`${inputClass(!!errors.password)} pr-12`}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-black/60 hover:text-black
                             focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green rounded"
                >
                  {showPassword ? <EyeOff size={20} strokeWidth={1.5} /> : <Eye size={20} strokeWidth={1.5} />}
                </button>
              </div>
            </Field>

            {/* Choix du profil — uniquement à l’inscription */}
            {isSignup && (
              <fieldset className="flex flex-col gap-1.5">
                <legend className="font-inter text-sm text-black/80 mb-1.5" style={{ fontWeight: 500 }}>
                  Je suis
                </legend>

                <div className="grid grid-cols-2 gap-3">
                  {ROLES.map(({ value, label, hint, Icon }) => {
                    const selected = values.role === value;
                    return (
                      <label
                        key={value}
                        className={`relative cursor-pointer rounded-xl border p-4 flex flex-col gap-2
                          transition-colors duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-green
                          ${selected ? 'border-[#1a3c2a] bg-[#1a3c2a] text-white' : 'border-black/15 bg-white text-black hover:border-brand-green'}`}
                      >
                        <input
                          type="radio"
                          name="role"
                          value={value}
                          checked={selected}
                          onChange={() => selectRole(value)}
                          className="sr-only"
                        />
                        <Icon size={22} strokeWidth={1.5} className={selected ? 'text-brand-green' : 'text-[#1a3c2a]'} />
                        <span className="font-dm text-lg" style={{ fontWeight: 500, letterSpacing: '-0.03em' }}>
                          {label}
                        </span>
                        <span className={`font-inter text-sm leading-tight ${selected ? 'text-white/70' : 'text-black/60'}`}>
                          {hint}
                        </span>
                      </label>
                    );
                  })}
                </div>

                {errors.role && (
                  <p role="alert" className="font-inter text-sm text-red-600">
                    {errors.role}
                  </p>
                )}
              </fieldset>
            )}

            {authError && (
              <p role="alert" className="font-inter text-sm text-red-600">
                {authError}
              </p>
            )}
            {notice && (
              <p role="status" className="font-inter text-sm text-[#1a3c2a]">
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 h-14 w-full rounded-full bg-brand-green text-black font-inter text-lg
                         transition-all duration-300 hover:bg-[#3bcc71] hover:-translate-y-0.5 active:translate-y-0
                         focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-green
                         disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
              style={{ fontWeight: 600, letterSpacing: '-0.03em' }}
            >
              {submitting ? 'Patientez…' : isSignup ? 'Créer mon compte' : 'Se connecter'}
            </button>
          </form>

          <p className="mt-6 text-center font-inter text-sm text-black/60">
            {isSignup ? 'Déjà un compte ?' : 'Pas encore de compte ?'}{' '}
            <button
              type="button"
              onClick={() => switchMode(isSignup ? 'login' : 'signup')}
              className="text-[#1a3c2a] font-semibold underline underline-offset-2 hover:text-brand-green transition-colors duration-200"
            >
              {isSignup ? 'Se connecter' : 'S’inscrire'}
            </button>
          </p>
        </div>

        <p className="mt-6 text-center font-inter text-sm text-white/70">
          <Link to="/" className="hover:text-brand-green transition-colors">
            ← Retour à l’accueil
          </Link>
        </p>
      </div>
    </main>
  );
}
