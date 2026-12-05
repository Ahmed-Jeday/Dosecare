import { HeartPulse, Pill, ShieldCheck, Users } from 'lucide-react';

/* ---------- Navigation ---------- */

export const NAV_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Features', to: '/#features' },
];

/* ---------- Landing content ---------- */

export const CARDS = [
  {
    Icon: Pill,
    circle: 'bg-blue-900',
    text: 'Never miss a dose with smart medication reminders',
  },
  {
    Icon: HeartPulse,
    circle: 'bg-emerald-800',
    text: 'Track your medication adherence and daily health routine',
  },
  {
    Icon: ShieldCheck,
    circle: 'bg-cyan-800',
    text: 'Keep your medication schedule safe and organized',
  },
  {
    Icon: Users,
    circle: 'bg-violet-800',
    text: 'Stay connected with doctors and family caregivers',
  },
];
