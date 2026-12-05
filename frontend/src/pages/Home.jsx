import { useState, useEffect } from 'react';
import Navbar from '../components/Navbar.jsx';
import MobileMenu from '../components/MobileMenu.jsx';
import Hero from '../components/Hero.jsx';
import BottomPanels from '../components/BottomPanels.jsx';
import { PRODUCT_IMG } from '../constants.js';
import { CARDS } from '../data.js';

export default function Home() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setActive((prev) => (prev + 1) % CARDS.length);
    }, 3500);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className="min-h-[100svh] w-full flex flex-col relative overflow-hidden bg-brand-forest"
      style={{
        backgroundImage: `url("${PRODUCT_IMG}")`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      {/* Dark overlay for readability */}
      <div
        className="absolute inset-0 pointer-events-none z-0"
        style={{
          background:
            'linear-gradient(90deg, rgba(0,0,0,0.65) 0%, rgba(0,0,0,0.35) 45%, rgba(0,0,0,0.15) 100%)',
        }}
      />

      <Navbar menuOpen={menuOpen} onToggleMenu={() => setMenuOpen((v) => !v)} />

      {menuOpen && <MobileMenu onClose={() => setMenuOpen(false)} />}

      <div id="home">
        <Hero />
      </div>

      <div id="features">
        <BottomPanels active={active} setActive={setActive} />
      </div>
    </div>
  );
}
