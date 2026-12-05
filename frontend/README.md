# DoseCare — Landing Page (React)

Reproduction de la landing page (anciennement un seul fichier HTML + Babel in-browser) sous forme de projet **React + Vite** avec une vraie architecture en composants.

## Structure

```
dosecare-react/
├── index.html                 # point d'entrée HTML (Vite)
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── public/
│   └── image.jpg              # ⚠️ à ajouter : image de fond du hero
└── src/
    ├── main.jsx                # bootstrap React
    ├── App.jsx                 # assemble les sections + état du menu mobile
    ├── index.css               # Tailwind + animations keyframes
    ├── constants.js             # avatar, image produit, liens de nav
    └── components/
        ├── Navbar.jsx
        ├── MobileMenu.jsx
        ├── Hero.jsx
        └── BottomPanels.jsx
```

## Installation et lancement

```bash
cd dosecare-react
npm install
npm run dev
```

Puis ouvrir l'URL affichée (en général http://localhost:5173).

## Notes

- Le fond du hero référence `/image.jpg` dans `src/constants.js` → place ton image dans `public/image.jpg` (ou change le chemin vers une URL).
- Tailwind est installé en "vrai" build (plus de `<script src="cdn.tailwindcss.com">`), avec les couleurs `brand-green` (#4ade80) et `brand-dark` (#0f392a) et les animations définies dans `tailwind.config.js`.
- Chaque section du HTML d'origine (navbar, menu mobile, hero, panneaux du bas) est devenue un composant séparé et réutilisable dans `src/components/`.
- `lucide-react` reste la librairie d'icônes, importée normalement via npm au lieu d'un import map CDN.
