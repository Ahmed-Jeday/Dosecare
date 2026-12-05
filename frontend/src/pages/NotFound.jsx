import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <main className="min-h-screen w-full flex flex-col items-center justify-center gap-6 bg-[#1a1a1a] px-5 text-center">
      <p className="font-dm text-6xl text-white" style={{ fontWeight: 700, letterSpacing: '-0.05em' }}>
        404
      </p>
      <p className="font-inter text-base text-white/70">
        Cette page n’existe pas ou a été déplacée.
      </p>
      <Link
        to="/"
        className="rounded-full bg-brand-green px-6 py-3 font-inter font-semibold text-black transition-colors hover:bg-[#3bcc71]"
      >
        Retour à l’accueil
      </Link>
    </main>
  );
}
