import { Link } from 'react-router-dom';
import { Pill } from 'lucide-react';
import { CARDS } from '../data.js';

export default function BottomPanels({ active, setActive }) {
  return (
    <div className="relative z-10 grid gap-1.5 grid-cols-1 md:grid-cols-[2fr_1.5fr_2fr]">
      {/* Panel 1 */}
      <div className="relative overflow-hidden bg-surface p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 min-h-[210px] lg:min-h-[250px] animate-panel-rise delay-900">
        <Pill
          aria-hidden="true"
          strokeWidth={1}
          className="pointer-events-none absolute -bottom-10 -right-8 h-44 w-44 text-brand-forest/10"
        />

        <p className="relative z-10 max-w-[350px] font-dm text-2xl font-normal leading-[1.1] tracking-[-0.05em] sm:text-[28px] lg:text-[35px]">
          Build a medication routine that fits your life
        </p>

        <Link
          to="/register"
          className="relative z-10 w-fit font-inter text-base font-normal tracking-[-0.03em] text-black underline underline-offset-2 transition-opacity duration-200 hover:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-forest focus-visible:ring-offset-2 lg:text-lg"
        >
          Start your assessment
        </Link>
      </div>

      {/* Panel 2 — rotating cards */}
      <div className="bg-panel p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 min-h-[210px] lg:min-h-[250px] animate-panel-rise delay-1000">
        <div className="relative flex-1 min-h-[76px] sm:min-h-[88px]">
          {CARDS.map(({ Icon, circle, text }, i) => (
            <div
              key={i}
              className={`absolute inset-0 flex items-center gap-3 sm:gap-4 transition-all duration-700 ease-out
                ${i === active ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}
            >
              <div
                className={`shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-full ${circle}
                            flex items-center justify-center text-white`}
              >
                <Icon size={20} strokeWidth={1.5} aria-hidden="true" />
              </div>

              <p className="font-inter text-sm font-normal leading-[1.2] tracking-[-0.03em] text-black/80 sm:text-base lg:text-lg">
                {text}
              </p>
            </div>
          ))}
        </div>

        {/* Progress bars */}
        <div className="flex items-center gap-1.5">
          {CARDS.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Slide ${i + 1}`}
              aria-pressed={i === active}
              onClick={() => setActive(i)}
              className={`h-0.5 flex-1 rounded-full transition-colors duration-500
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-forest
                ${i === active ? 'bg-brand-forest' : 'bg-brand-forest/20'}`}
            />
          ))}
        </div>
      </div>

      {/* Panel 3 */}
      <div className="bg-ink p-6 sm:p-8 lg:p-10 flex items-center gap-4 sm:gap-6 lg:gap-8 min-h-[210px] lg:min-h-[250px] animate-panel-rise delay-1100">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-green text-brand-dark sm:h-20 sm:w-20">
          <Pill size={28} strokeWidth={1.5} aria-hidden="true" />
        </div>

        <div className="min-w-0">
          <div className="text-white font-inter text-2xl font-normal leading-[1.1] tracking-[-0.05em] sm:text-3xl lg:text-[35px]">
            +14K
          </div>
          <p className="text-white/60 font-inter text-sm font-normal leading-[1.2] tracking-[-0.03em] mt-1 sm:text-base lg:text-lg">
            People already manage their doses with DoseCare
          </p>
        </div>
      </div>
    </div>
  );
}
