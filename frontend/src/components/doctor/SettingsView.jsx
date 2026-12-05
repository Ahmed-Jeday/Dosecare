import {
  CalendarDays,
  KeyRound,
  LockKeyhole,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Stethoscope,
  UserRound,
  UsersRound,
} from "lucide-react";
import {
  Avatar,
  Badge,
} from "./ui.jsx";

export default function SettingsView({
  user,
  patients,
  links,
  busy,
  onSignOut,
  onRefreshProfile,
}) {
  const gestionCount = patients.filter(
    (patient) => patient.access === "gestion"
  ).length;
  const surveillanceCount = patients.length - gestionCount;
  const pendingIn = links.filter(
    (link) => link.status === "pending" && link.direction === "in"
  ).length;
  const provider =
    user?.auth_provider === "supabase"
      ? "Compte Supabase"
      : user?.auth_provider === "local"
        ? "Compte local"
        : "—";

  return (
    <div className="dd-settings-grid">
      <section className="dd-card dd-settings-card dd-settings-profile">
        <div className="dd-card-head">
          <div>
            <h2 className="dd-card-title">Profil médecin</h2>
            <p className="dd-card-sub">Informations de votre compte</p>
          </div>
          <button
            type="button"
            className="dd-icon-btn"
            onClick={onRefreshProfile}
            disabled={busy}
            title="Actualiser le profil"
            aria-label="Actualiser le profil"
          >
            <RefreshCw size={18} />
          </button>
        </div>

        <div className="dd-profile-big">
          <Avatar name={user?.full_name || user?.email} size="xl" />
          <div>
            <strong>{user?.full_name || "Médecin"}</strong>
            <span>{user?.email || "Adresse inconnue"}</span>
            <div className="dd-profile-badges">
              <Badge tone="success">
                <Stethoscope size={13} /> Médecin
              </Badge>
              <Badge tone="neutral">
                <KeyRound size={13} /> {provider}
              </Badge>
            </div>
          </div>
        </div>

        <dl className="dd-detail-list">
          <div>
            <dt>
              <UserRound size={15} /> Nom complet
            </dt>
            <dd>{user?.full_name || "—"}</dd>
          </div>
          <div>
            <dt>
              <CalendarDays size={15} /> Adresse e-mail
            </dt>
            <dd>{user?.email || "—"}</dd>
          </div>
          <div>
            <dt>
              <ShieldCheck size={15} /> Rôle
            </dt>
            <dd>Médecin</dd>
          </div>
          {user?.age != null && (
            <div>
              <dt>
                <UserRound size={15} /> Âge
              </dt>
              <dd>{user.age} ans</dd>
            </div>
          )}
        </dl>
      </section>

      <section className="dd-card dd-settings-card">
        <div className="dd-card-head">
          <div>
            <h2 className="dd-card-title">Accès patients</h2>
            <p className="dd-card-sub">Répartition des niveaux d’accès</p>
          </div>
          <span className="dd-side-card-icon">
            <UsersRound size={18} />
          </span>
        </div>

        <div className="dd-settings-metrics">
          <div>
            <span>Patients suivis</span>
            <strong>{patients.length}</strong>
          </div>
          <div>
            <span>Accès gestion</span>
            <strong className="is-good">{gestionCount}</strong>
          </div>
          <div>
            <span>Accès surveillance</span>
            <strong>{surveillanceCount}</strong>
          </div>
          <div>
            <span>Invitations à accepter</span>
            <strong className={pendingIn ? "is-warning" : ""}>
              {pendingIn}
            </strong>
          </div>
        </div>

        <div className="dd-access-explainer">
          <div>
            <span className="dd-access-explainer-icon dd-access-explainer-icon--manage">
              <ShieldCheck size={17} />
            </span>
            <div>
              <strong>Gestion</strong>
              <p>
                Consultation complète, ajout et retrait de médicaments. Les
                actions de modification ne sont affichées que pour ce niveau.
              </p>
            </div>
          </div>
          <div>
            <span className="dd-access-explainer-icon dd-access-explainer-icon--read">
              <LockKeyhole size={17} />
            </span>
            <div>
              <strong>Surveillance</strong>
              <p>
                Lecture seule des médicaments, doses et statistiques. Aucune
                action de modification n’est proposée.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="dd-card dd-settings-card dd-danger-zone">
        <div className="dd-card-head">
          <div>
            <h2 className="dd-card-title">Session et sécurité</h2>
            <p className="dd-card-sub">Gérez votre connexion</p>
          </div>
        </div>
        <p className="dd-settings-text">
          Votre session est protégée par l’authentification DoseCare. La
          déconnexion ferme immédiatement l’accès au portail sur cet appareil.
        </p>
        <button
          type="button"
          className="dd-btn dd-btn--danger"
          onClick={onSignOut}
          disabled={busy}
        >
          <LogOut size={16} /> Se déconnecter
        </button>
      </section>
    </div>
  );
}
