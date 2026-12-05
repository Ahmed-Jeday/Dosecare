import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, ArrowRight, Play, X } from 'lucide-react';

export default function Hero() {
  const [demoOpen, setDemoOpen] = useState(false);
  const closeRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!demoOpen) return undefined;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setDemoOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      triggerRef.current?.focus();
    };
  }, [demoOpen]);

  return (
    <>
      <section
        aria-labelledby="hero-title"
        className="relative z-10 flex-1 flex flex-col justify-center px-6 sm:px-10 lg:px-16 pt-10 pb-20"
      >
        <div className="max-w-3xl">
          {/* Badge */}
          <div className="animate-fade-up flex items-center gap-2 border border-white/30 rounded-full px-4 py-1.5 w-fit mb-6 bg-black/20 backdrop-blur-sm">
            <CheckCircle2 size={16} className="text-brand-green" aria-hidden="true" />
            <span className="text-white/90 text-sm font-inter font-medium tracking-wide">
              Your Health, Our Priority
            </span>
          </div>

          {/* Headline */}
          <h1
            id="hero-title"
            className="font-dm font-bold text-[clamp(2rem,8vw,4.5rem)] leading-[1.1] tracking-tight text-balance"
          >
            <span className="block text-white animate-fade-up">DoseCare</span>
            <span className="block text-brand-green animate-fade-up delay-100 mt-1">Smart Reminders</span>
            <span className="block text-white animate-fade-up delay-100 mt-1">for a Healthier You</span>
          </h1>

          {/* Subtext */}
          <p className="animate-fade-up delay-200 text-white/80 font-inter text-base sm:text-lg mt-6 max-w-lg leading-relaxed">
            Never miss a dose again. Track your medications, get smart reminders, and take control of your health.
          </p>

          {/* CTA buttons */}
          <div className="animate-fade-up delay-300 mt-10 flex flex-col sm:flex-row items-center gap-4">
            <Link
              to="/register"
              className="w-full sm:w-auto bg-brand-green text-black px-8 py-3.5 rounded-full font-inter font-semibold text-base flex items-center justify-center gap-2 hover:bg-brand-green-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-forest"
            >
              Get Started Free <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <button
              ref={triggerRef}
              type="button"
              onClick={() => setDemoOpen(true)}
              aria-haspopup="dialog"
              className="w-full sm:w-auto border border-white/40 text-white px-8 py-3.5 rounded-full font-inter font-semibold text-base flex items-center justify-center gap-2 hover:bg-white/10 transition-colors backdrop-blur-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-forest"
            >
              <Play size={18} fill="currentColor" aria-hidden="true" /> Watch Demo
            </button>
          </div>
        </div>
      </section>

      {/* Demo modal */}
      {demoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="presentation"
          onClick={() => setDemoOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="demo-title"
            className="relative w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl bg-panel text-ink shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-black/10 px-5 py-4">
              <h2 id="demo-title" className="font-dm text-xl font-semibold">
                DoseCare Demo
              </h2>
              <button
                ref={closeRef}
                type="button"
                onClick={() => setDemoOpen(false)}
                aria-label="Close demo"
                className="rounded-full p-2 text-black/60 hover:bg-black/5 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-green"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className="aspect-video w-full bg-brand-forest">
              <div className="flex h-full flex-col items-center justify-center gap-4 px-6 text-center text-white">
                <span className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-green text-brand-dark">
                  <Play size={26} fill="currentColor" aria-hidden="true" />
                </span>
                <p className="font-dm text-2xl font-semibold">Demo video coming soon</p>
                <p className="max-w-md font-inter text-sm text-white/70">
                  In the meantime, create your free account to explore smart reminders and daily dose tracking.
                </p>
              </div>
            </div>

            <div className="flex justify-end border-t border-black/10 px-5 py-4">
              <Link
                to="/register"
                className="rounded-full bg-brand-green px-5 py-2.5 font-inter font-semibold text-brand-dark hover:bg-brand-green-hover transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-forest focus-visible:ring-offset-2"
              >
                Create free account
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
