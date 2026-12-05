import { useMemo, useState } from "react";
import {
  Check,
  Clock3,
  Eye,
  Info,
  Link2Off,
  LockKeyhole,
  Mail,
  MailOpen,
  RefreshCw,
  Send,
  ShieldCheck,
  UserRoundCheck,
  X,
} from "lucide-react";
import {
  Avatar,
  Badge,
} from "./ui.jsx";

const FILTERS = [
  { id: "all", label: "Tous" },
  { id: "pending", label: "En attente" },
  { id: "accepted", label: "Actifs" },
  { id: "closed", label: "Clôturés" },
];

function statusMeta(link) {
  if (link.status === "accepted") {
    return { tone: "success", label: "Actif" };
  }
  if (link.status === "pending") {
    return {
      tone: "warning",
      label: link.direction === "in" ? "À accepter" : "En attente",
    };
  }
  if (link.status === "revoked") {
    return { tone: "neutral", label: "Révoqué" };
  }
  if (link.status === "refused") {
    return { tone: "danger", label: "Refusé" };
  }
  return { tone: "neutral", label: link.status };
}

export default function InvitationManager({
  links = [],
  busy,
  onAction,
  onInvite,
}) {
  const [email, setEmail] = useState("");
  const [type, setType] = useState("surveillance");
  const [formError, setFormError] = useState("");
  const [listError, setListError] = useState("");
  const [filter, setFilter] = useState("all");

  const counts = useMemo(
    () => ({
      pendingIn: links.filter(
        (link) => link.status === "pending" && link.direction === "in"
      ).length,
      pendingOut: links.filter(
        (link) => link.status === "pending" && link.direction === "out"
      ).length,
      accepted: links.filter((link) => link.status === "accepted").length,
      closed: links.filter(
        (link) => link.status === "revoked" || link.status === "refused"
      ).length,
    }),
    [links]
  );

  const filtered = useMemo(() => {
    if (filter === "pending") return links.filter((link) => link.status === "pending");
    if (filter === "accepted") return links.filter((link) => link.status === "accepted");
    if (filter === "closed") {
      return links.filter(
        (link) => link.status === "revoked" || link.status === "refused"
      );
    }
    return links;
  }, [links, filter]);

  const act = async (id, action) => {
    setListError("");
    try {
      await onAction(id, action);
    } catch (err) {
      setListError(err?.message || "Action impossible.");
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setFormError("Adresse e-mail invalide.");
      return;
    }
    setFormError("");
    try {
      await onInvite(email, type);
      setEmail("");
    } catch (err) {
      setFormError(err?.message || "Invitation impossible.");
    }
  };

  return (
    <>
      <div className="dd-invite-stats">
        <MiniStat
          icon={MailOpen}
          label="À accepter"
          value={counts.pendingIn}
          tone="warning"
        />
        <MiniStat
          icon={Send}
          label="Invitations envoyées"
          value={counts.pendingOut}
          tone="info"
        />
        <MiniStat
          icon={ShieldCheck}
          label="Liens actifs"
          value={counts.accepted}
          tone="success"
        />
        <MiniStat
          icon={Link2Off}
          label="Liens clôturés"
          value={counts.closed}
          tone="neutral"
        />
      </div>

      <div className="dd-invitations-grid">
        <section className="dd-card dd-link-list-card">
          <div className="dd-card-head">
            <div>
              <h2 className="dd-card-title">Liens et invitations</h2>
              <p className="dd-card-sub">
                {links.length} lien{links.length > 1 ? "s" : ""} au total
              </p>
            </div>
          </div>

          <div className="dd-filters">
            {FILTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`dd-filter ${filter === item.id ? "is-active" : ""}`}
                onClick={() => setFilter(item.id)}
              >
                {item.label}
                {item.id !== "all" && (
                  <span>
                    {item.id === "pending"
                      ? counts.pendingIn + counts.pendingOut
                      : item.id === "accepted"
                        ? counts.accepted
                        : counts.closed}
                  </span>
                )}
              </button>
            ))}
          </div>

          {!filtered.length ? (
            <div className="dd-inline-empty">
              <Mail size={20} />
              <p>
                {links.length
                  ? "Aucun lien ne correspond à ce filtre."
                  : "Aucun lien pour le moment. Envoyez votre première invitation."}
              </p>
            </div>
          ) : (
            <ul className="dd-link-list">
              {filtered.map((link) => {
                const status = statusMeta(link);
                const closed =
                  link.status === "revoked" || link.status === "refused";
                return (
                  <li
                    className={`dd-link-row ${closed ? "is-closed" : ""}`}
                    key={link.id}
                  >
                    <Avatar name={link.name} size="md" />
                    <div className="dd-link-main">
                      <strong>{link.name}</strong>
                      <span>{link.email || "Aucune adresse e-mail"}</span>
                    </div>
                    <Badge tone={link.type === "gestion" ? "success" : "warning"}>
                      {link.type === "gestion" ? (
                        <ShieldCheck size={13} />
                      ) : (
                        <LockKeyhole size={13} />
                      )}
                      {link.type === "gestion" ? "Gestion" : "Surveillance"}
                    </Badge>
                    <Badge tone={status.tone}>{status.label}</Badge>
                    <div className="dd-link-actions">
                      {link.status === "pending" && link.direction === "in" && (
                        <>
                          <button
                            type="button"
                            className="dd-btn dd-btn--primary dd-btn--small"
                            onClick={() => act(link.id, "accept")}
                            disabled={busy}
                          >
                            <Check size={14} /> Accepter
                          </button>
                          <button
                            type="button"
                            className="dd-btn dd-btn--secondary dd-btn--small"
                            onClick={() => act(link.id, "refuse")}
                            disabled={busy}
                          >
                            <X size={14} /> Refuser
                          </button>
                        </>
                      )}
                      {link.status === "pending" && link.direction === "out" && (
                        <span className="dd-pending-note">
                          <Clock3 size={14} /> Réponse attendue
                        </span>
                      )}
                      {link.status === "accepted" && (
                        <button
                          type="button"
                          className="dd-btn dd-btn--ghost dd-btn--small dd-btn--danger-text"
                          onClick={() => act(link.id, "revoke")}
                          disabled={busy}
                        >
                          <Link2Off size={14} /> Révoquer
                        </button>
                      )}
                      {closed && (
                        <span className="dd-pending-note">
                          <Info size={14} /> Accès fermé
                        </span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {listError && (
            <p className="dd-form-error" role="alert">
              {listError}
            </p>
          )}
          {busy && (
            <p className="dd-list-busy">
              <RefreshCw size={14} className="dd-spin" /> Mise à jour…
            </p>
          )}
        </section>

        <section className="dd-card dd-invite-form">
          <div className="dd-card-head">
            <div>
              <h2 className="dd-card-title">Inviter un patient</h2>
              <p className="dd-card-sub">
                Le patient doit déjà posséder un compte DoseCare.
              </p>
            </div>
            <span className="dd-side-card-icon">
              <Mail size={18} />
            </span>
          </div>

          <form onSubmit={submit} className="dd-form">
            <label className="dd-field">
              <span>Adresse e-mail</span>
              <input
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="patient@exemple.com"
                disabled={busy}
              />
            </label>

            <fieldset className="dd-access-options">
              <legend>Niveau d’accès</legend>
              <label
                className={`dd-access-option ${
                  type === "surveillance" ? "is-active" : ""
                }`}
              >
                <input
                  type="radio"
                  name="access-type"
                  checked={type === "surveillance"}
                  onChange={() => setType("surveillance")}
                  disabled={busy}
                />
                <span className="dd-access-option-icon">
                  <Eye size={18} />
                </span>
                <span>
                  <strong>Surveillance</strong>
                  <small>
                    Consulter les médicaments, les doses et les statistiques.
                  </small>
                </span>
              </label>

              <label
                className={`dd-access-option ${
                  type === "gestion" ? "is-active" : ""
                }`}
              >
                <input
                  type="radio"
                  name="access-type"
                  checked={type === "gestion"}
                  onChange={() => setType("gestion")}
                  disabled={busy}
                />
                <span className="dd-access-option-icon">
                  <UserRoundCheck size={18} />
                </span>
                <span>
                  <strong>Gestion</strong>
                  <small>
                    Surveillance + ajout et retrait des médicaments.
                  </small>
                </span>
              </label>
            </fieldset>

            <button
              type="submit"
              className="dd-btn dd-btn--primary dd-btn--block"
              disabled={busy}
            >
              <Send size={16} /> Envoyer l’invitation
            </button>

            {formError && (
              <p className="dd-form-error" role="alert">
                {formError}
              </p>
            )}

            <p className="dd-form-note">
              <Info size={15} /> Le serveur vérifie le niveau d’accès. Un patient
              en surveillance ne peut jamais modifier son traitement via votre
              compte.
            </p>
          </form>
        </section>
      </div>
    </>
  );
}

function MiniStat({ icon: Icon, label, value, tone }) {
  return (
    <article className={`dd-mini-stat dd-mini-stat--${tone}`}>
      <span className="dd-mini-stat-icon">
        <Icon size={18} />
      </span>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
    </article>
  );
}
