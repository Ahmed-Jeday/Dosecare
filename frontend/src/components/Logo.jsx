import { Link } from 'react-router-dom';
import { LOGO } from '../constants.js';

/**
 * Logo DoseCare réutilisable.
 *
 * Props :
 *   to              — route du lien (défaut : "/")
 *   asLink          — false pour rendre un <span> (ex. sidebar du dashboard)
 *   showText        — afficher ou non le mot "DoseCare"
 *   text            — texte du logo (défaut : "DoseCare")
 *   className       — classes du conteneur
 *   imageClassName  — classes de l'image
 *   textClassName   — classes du texte
 */
export default function Logo({
  to = '/',
  asLink = true,
  showText = true,
  text = 'DoseCare',
  className = '',
  imageClassName = 'h-10 w-auto object-contain',
  textClassName = 'font-dm font-bold text-2xl tracking-tight',
  ...rest
}) {
  const content = (
    <>
      <img src={LOGO} alt="DoseCare logo" className={imageClassName} />
      {showText && <span className={textClassName}>{text}</span>}
    </>
  );

  const classes = `flex items-center gap-2.5 select-none ${className}`.trim();

  if (asLink) {
    return (
      <Link to={to} className={classes} {...rest}>
        {content}
      </Link>
    );
  }

  return (
    <span className={classes} {...rest}>
      {content}
    </span>
  );
}
