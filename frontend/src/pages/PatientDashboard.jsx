import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Logo from "../components/Logo.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import {
  addPatientMedication,
  confirmDose as confirmDoseRequest,
  createLink,
  getPatientStats,
  listLinks,
  listMedicines,
  listPatientDoses,
  listPatientMedications,
  stopPatientMedication,
  updateLink,
} from "../services/patient.js";
import "./PatientDashboard.css";

/* ------------------------------------------------------------------
   DoseCare – Tableau de bord patient (connecté à l’API)
   Endpoints : /api/medicines, /api/patients/:id/medications,
   /api/patients/:id/doses, /api/doses/:id/confirm,
   /api/patients/:id/stats, /api/links
------------------------------------------------------------------- */

const WINDOW_MIN = 60; // fenêtre de confirmation (configurable côté serveur)

/* ---------- utilitaires ---------- */
const toMin = (t) => parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3), 10);
const fmt = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
const ago = (min) => {
  const diff = Math.max(0, min);
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return h ? `il y a ${h} h ${String(m).padStart(2, "0")}` : `il y a ${m} min`;
};
const WEEKDAYS = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"];
const weekdayShort = (isoDate) => {
  const date = new Date(`${isoDate}T00:00:00`);
  return Number.isNaN(date.getTime()) ? "" : WEEKDAYS[date.getDay()];
};
const timeFromISO = (iso) => {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return fmt(date.getHours() * 60 + date.getMinutes());
};
const errorMessage = (err, fallback) => {
  if (!err) return fallback;
  const details =
    err.details && typeof err.details === "object"
      ? Object.values(err.details)
          .flat()
          .filter((value) => typeof value === "string" && value)
          .join(" ")
      : "";
  const base = err.message || fallback;
  return details && !base.includes(details) ? `${base} ${details}` : base;
};

const ICONS = {
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  pill: "M10.5 3.5a5 5 0 017 7l-7 7a5 5 0 01-7-7l7-7zM8 8l8 8",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  users: "M16 20v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7M21 20v-2a4 4 0 00-3-3.8M16 3.2a3.5 3.5 0 010 6.6",
  scan: "M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M4 12h16",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7",
  x: "M6 6l12 12M18 6L6 18",
  box: "M3 7l9-4 9 4v10l-9 4-9-4V7zM3 7l9 4 9-4M12 11v10",
  out: "M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4M16 8l4 4-4 4M20 12H9",
};
const Icon = ({ n, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[n]} />
  </svg>
);

/* ---------- composant principal ---------- */
export default function PatientDashboard() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const patientId = user?.id;
  const displayName = user?.full_name || user?.email || "Patient";
  const displayInitials = displayName
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  const [tab, setTab] = useState("home");
  const [catalog, setCatalog] = useState([]);
  const [meds, setMeds] = useState([]);
  const [rawDoses, setRawDoses] = useState([]);
  const [stats, setStats] = useState(null);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(null);
  const [now, setNow] = useState(() => nowMin());
  const [adding, setAdding] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const t = setInterval(() => setNow(nowMin()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const notify = useCallback((message, type = "success") => setToast({ message, type }), []);

  /* ---------- chargement initial ---------- */
  const loadDashboard = useCallback(async () => {
    if (!patientId) {
      setLoading(false);
      setError("Profil patient introuvable. Reconnectez-vous.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const [medicinesRes, medsRes, dosesRes, statsRes, linksRes] = await Promise.all([
        listMedicines(),
        listPatientMedications(patientId, { status: "active" }),
        listPatientDoses(patientId),
        getPatientStats(patientId, { period: "week" }),
        listLinks(),
      ]);

      setCatalog(medicinesRes.medicines ?? []);
      setMeds(medsRes.medications ?? []);
      setRawDoses(dosesRes.doses ?? []);
      setStats(statsRes);
      setLinks(linksRes.links ?? []);
    } catch (err) {
      setError(errorMessage(err, "Impossible de charger vos données."));
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  /* ---------- rafraîchissements ciblés ---------- */
  const refreshDosesAndStats = useCallback(async () => {
    if (!patientId) return;
    const [dosesRes, statsRes] = await Promise.all([
      listPatientDoses(patientId),
      getPatientStats(patientId, { period: "week" }),
    ]);
    setRawDoses(dosesRes.doses ?? []);
    setStats(statsRes);
  }, [patientId]);

  const refreshMeds = useCallback(async () => {
    if (!patientId) return;
    const [medsRes, dosesRes, statsRes] = await Promise.all([
      listPatientMedications(patientId, { status: "active" }),
      listPatientDoses(patientId),
      getPatientStats(patientId, { period: "week" }),
    ]);
    setMeds(medsRes.medications ?? []);
    setRawDoses(dosesRes.doses ?? []);
    setStats(statsRes);
  }, [patientId]);

  const refreshLinks = useCallback(async () => {
    const linksRes = await listLinks();
    setLinks(linksRes.links ?? []);
  }, []);

  /* ---------- doses du jour : normalisation pour l’UI ---------- */
  const doses = useMemo(
    () =>
      rawDoses
        .map((dose) => {
          // Le serveur laisse une dose du jour en "pending" afin que le patient
          // puisse encore la déclarer. On l’affiche comme manquée après la fenêtre.
          const missedToday =
            dose.status === "pending" && now > toMin(dose.time) + WINDOW_MIN;

          return {
            key: dose.id,
            id: dose.id,
            time: dose.time,
            med: dose.medicine || { name: "Médicament", dosage: "", form: "" },
            at: timeFromISO(dose.confirmed_at),
            status: missedToday ? "missed" : dose.status,
            rawStatus: dose.status,
          };
        })
        .sort((a, b) => a.time.localeCompare(b.time)),
    [rawDoses, now]
  );

  const done = doses.filter((d) => d.status === "confirmed" || d.status === "late").length;
  const next = doses.find((d) => d.status === "pending");

  /* ---------- actions ---------- */
  const confirmDose = async (doseId) => {
    if (!doseId || busy) return;
    setBusy(true);
    try {
      const res = await confirmDoseRequest(doseId);
      notify(res?.dose?.status === "late" ? "Prise déclarée (en retard)" : "Prise déclarée");
      try {
        await refreshDosesAndStats();
      } catch (err) {
        notify(errorMessage(err, "Prise déclarée, mais les données n’ont pas pu être actualisées."), "error");
      }
    } catch (err) {
      notify(errorMessage(err, "Impossible de déclarer la prise"), "error");
    } finally {
      setBusy(false);
    }
  };

  const addMedication = async (medicineId, times) => {
    if (!patientId) throw new Error("Profil patient introuvable.");
    const res = await addPatientMedication(patientId, {
      medicine_id: medicineId,
      times,
      doses_per_day: times.length,
    });
    setAdding(false);
    notify(`${res?.medication?.medicine?.name || "Médicament"} ajouté`);

    // Le médicament est bien enregistré : un échec de rafraîchissement ne doit
    // pas faire croire à l’utilisateur que l’ajout a échoué.
    try {
      await refreshMeds();
    } catch (err) {
      notify(errorMessage(err, "Médicament ajouté, mais la liste n’a pas pu être actualisée."), "error");
    }
  };

  const stopMedication = async (medicationId) => {
    if (!patientId || busy) return;
    setBusy(true);
    try {
      await stopPatientMedication(patientId, medicationId);
      notify("Médicament arrêté");
      try {
        await refreshMeds();
      } catch (err) {
        notify(errorMessage(err, "Médicament arrêté, mais la liste n’a pas pu être actualisée."), "error");
      }
    } catch (err) {
      notify(errorMessage(err, "Impossible d’arrêter ce médicament"), "error");
    } finally {
      setBusy(false);
    }
  };

  // Les erreurs sont volontairement propagées à LinksView qui les affiche.
  const handleLinkAction = async (linkId, action) => {
    setBusy(true);
    try {
      await updateLink(linkId, action);
      notify(
        action === "accept"
          ? "Invitation acceptée"
          : action === "refuse"
            ? "Invitation refusée"
            : "Accès révoqué"
      );
      try {
        await refreshLinks();
      } catch (err) {
        notify(errorMessage(err, "Action effectuée, mais la liste n’a pas pu être actualisée."), "error");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async (email) => {
    setBusy(true);
    try {
      await createLink({ email, side: "patient" });
      notify("Invitation envoyée");
      try {
        await refreshLinks();
      } catch (err) {
        notify(errorMessage(err, "Invitation envoyée, mais la liste n’a pas pu être actualisée."), "error");
      }
    } finally {
      setBusy(false);
    }
  };

  /* ---------- liens : uniquement les personnes qui me suivent ---------- */
  const myLinks = useMemo(
    () =>
      links
        .filter((link) => link.side === "patient")
        .map((link) => {
          const other = link.monitor || {};
          return {
            id: link.id,
            name: other.full_name || other.email || "Invité",
            role: other.role === "doctor" ? "Médecin" : "Proche",
            type: link.type,
            status: link.status,
            direction: link.direction,
          };
        }),
    [links]
  );

  const activeMedIds = useMemo(
    () => meds.map((m) => m.medicine_id).filter(Boolean),
    [meds]
  );

  const nav = [
    ["home", "Aujourd’hui", "home"],
    ["meds", "Mes médicaments", "pill"],
    ["stats", "Historique", "chart"],
    ["links", "Mes accès", "users"],
  ];

  return (
    <div className="dc">
      <aside className="side">
        <Logo
          asLink={false}
          className="brand"
          imageClassName="brand-logo"
          textClassName="brand-name"
        />
        <nav>
          {nav.map(([id, label, icon]) => (
            <button key={id} className={tab === id ? "nav on" : "nav"} onClick={() => setTab(id)}>
              <Icon n={icon} /> <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="me">
          <span className="avatar">{displayInitials}</span>
          <div>
            <strong>{displayName}</strong>
            <small>Patiente</small>
          </div>
          <button className="icon-btn" onClick={handleSignOut} title="Se déconnecter" aria-label="Se déconnecter"><Icon n="out" size={18} /></button>
        </div>
      </aside>

      <main className="main">
        <header className="top">
          <div>
            <h1>{tab === "home" ? `Bonjour ${displayName}` : nav.find((n) => n[0] === tab)[1]}</h1>
            <p className="muted">
              {new Date().toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
            </p>
          </div>
          <button
            className="btn primary"
            onClick={() => setAdding(true)}
            disabled={loading || busy || !catalog.length}
          >
            <Icon n="plus" size={18} /> Ajouter un médicament
          </button>
        </header>

        {error && (
          <section className="card">
            <p className="err" role="alert">{error}</p>
            <button className="btn" onClick={loadDashboard} style={{ marginTop: 12 }}>Réessayer</button>
          </section>
        )}

        {loading && !error && (
          <section className="card">
            <p className="empty">Chargement de vos données…</p>
          </section>
        )}

        {!loading && !error && (
          <>
            {tab === "home" && (
              <HomeView
                doses={doses}
                done={done}
                next={next}
                now={now}
                opening={opening}
                busy={busy}
                onConfirm={confirmDose}
                onOpen={() => {
                  setOpening(nowMin());
                  notify("Ouverture détectée");
                }}
              />
            )}
            {tab === "meds" && (
              <MedsView meds={meds} onStop={stopMedication} onAdd={() => setAdding(true)} busy={busy} />
            )}
            {tab === "stats" && <StatsView stats={stats} />}
            {tab === "links" && (
              <LinksView
                links={myLinks}
                onAction={handleLinkAction}
                onInvite={handleInvite}
                busy={busy}
              />
            )}
          </>
        )}
      </main>

      {adding && (
        <AddMedModal
          catalog={catalog}
          activeIds={activeMedIds}
          onClose={() => setAdding(false)}
          onSave={addMedication}
        />
      )}
      {toast && (
        <div className={`toast ${toast.type === "error" ? "error" : ""}`} role="status">
          <Icon n={toast.type === "error" ? "x" : "check"} size={18} /> {toast.message}
        </div>
      )}
    </div>
  );
}

/* ---------- Accueil ---------- */
function HomeView({ doses, done, next, now, opening, busy, onConfirm, onOpen }) {
  const pct = doses.length ? Math.round((done / doses.length) * 100) : 0;
  // pilulier : vert si une ouverture est proche de la dernière prise planifiée
  const lastDue = [...doses].reverse().find((d) => toMin(d.time) <= now);
  const ok =
    opening != null && lastDue
      ? opening >= toMin(lastDue.time) - 15 && opening <= toMin(lastDue.time) + WINDOW_MIN
      : false;
  const openingLabel = opening != null ? fmt(opening) : "—";
  const openingAgo = opening != null ? ago(now - opening) : "Aucune ouverture enregistrée";

  return (
    <div className="grid home">
      <section className="card next">
        <p className="muted">Prochaine prise</p>
        {next ? (
          <>
            <div className="big">{next.time}</div>
            <p className="next-name">{next.med.name} <span className="muted">{next.med.dosage}</span></p>
            <button className="btn primary lg" onClick={() => onConfirm(next.id)} disabled={busy}>
              <Icon n="check" size={20} /> J’ai pris ce médicament
            </button>
          </>
        ) : (
          <>
            <div className="big small">Tout est à jour</div>
            <p className="muted">Aucune prise en attente pour le moment.</p>
          </>
        )}
        <div className="progress" aria-label={`${pct}% des prises déclarées`}>
          <div style={{ width: `${pct}%` }} />
        </div>
        <p className="muted">{done} sur {doses.length} prises déclarées aujourd’hui</p>
      </section>

      <section className={ok ? "card box ok" : "card box warn"}>
        <div className="box-head">
          <span className="box-ic"><Icon n="box" size={22} /></span>
          <div>
            <p className="muted">Dernière ouverture du pilulier</p>
            <strong className="box-time">{openingLabel}</strong>
          </div>
        </div>
        <p>{openingAgo}</p>
        <span className="pill-tag">
          {opening == null ? "Non disponible" : ok ? "Ouverture détectée" : "À vérifier"}
        </span>
        <button className="btn ghost" onClick={onOpen}>Simuler une ouverture</button>
        <small className="muted">Une ouverture ne prouve pas qu’une prise a eu lieu.</small>
      </section>

      <section className="card today">
        <h2>Prises du jour</h2>
        <ul className="doses">
          {doses.map((d) => (
            <li key={d.key} className={`dose ${d.status}`}>
              <span className="dtime">{d.time}</span>
              <div className="dinfo">
                <strong>{d.med.name}</strong>
                <small className="muted">{d.med.dosage} · {d.med.form}</small>
              </div>
              <StatusBadge status={d.status} at={d.at} />
              {d.status === "pending" || d.status === "missed" ? (
                <button className="btn small" onClick={() => onConfirm(d.id)} disabled={busy}>Déclarer</button>
              ) : (
                <span className="spacer" />
              )}
            </li>
          ))}
          {!doses.length && <li className="empty">Aucun médicament actif. Ajoutez-en un pour commencer.</li>}
        </ul>
      </section>
    </div>
  );
}

function StatusBadge({ status, at }) {
  const map = {
    pending: ["En attente", "b-pending"],
    confirmed: [`Déclarée${at ? ` à ${at}` : ""}`, "b-ok"],
    late: [`En retard${at ? ` (${at})` : ""}`, "b-late"],
    missed: ["Manquée", "b-miss"],
  };
  const [label, cls] = map[status] || map.pending;
  return <span className={`badge ${cls}`}>{label}</span>;
}

/* ---------- Médicaments ---------- */
function MedsView({ meds, onStop, onAdd, busy }) {
  return (
    <div className="grid meds">
      {meds.map((pm) => {
        const m = pm.medicine || { name: "Médicament", dosage: "", form: "" };
        return (
          <article className="card med" key={pm.id}>
            <div className="med-top">
              <span className="med-ic"><Icon n="pill" /></span>
              <div>
                <h3>{m.name}</h3>
                <p className="muted">{m.dosage} · {m.form}</p>
              </div>
            </div>
            <p>{pm.times.length} prise{pm.times.length > 1 ? "s" : ""} par jour</p>
            <div className="chips">{pm.times.map((t) => <span key={t} className="chip">{t}</span>)}</div>
            <p className="muted small-t">Ajouté par {pm.added_by?.full_name || "—"}</p>
            <button className="btn danger" onClick={() => onStop(pm.id)} disabled={busy}>Arrêter ce médicament</button>
          </article>
        );
      })}
      <button className="card med add-tile" onClick={onAdd}>
        <Icon n="scan" size={28} />
        <strong>Scanner ou choisir un médicament</strong>
      </button>
    </div>
  );
}

/* ---------- Statistiques ---------- */
function StatsView({ stats }) {
  if (!stats || !Array.isArray(stats.days) || !stats.days.length) {
    return (
      <div className="grid stats">
        <section className="card">
          <p className="empty">Aucune statistique disponible pour le moment.</p>
        </section>
      </div>
    );
  }

  const week = stats.days.map((day) => ({
    d: weekdayShort(day.date),
    ok: day.confirmed,
    late: day.late,
    missed: day.missed,
  }));
  const totals = stats.totals || {};
  const rate = totals.adherence ?? 0;
  const max = Math.max(1, ...week.map((d) => d.ok + d.late + d.missed));

  return (
    <div className="grid stats">
      <section className="card rate">
        <p className="muted">Observance sur 7 jours</p>
        <div className="big">{rate}%</div>
        <ul className="legend">
          <li><i className="dot ok" /> {totals.confirmed ?? 0} à l’heure</li>
          <li><i className="dot late" /> {totals.late ?? 0} en retard</li>
          <li><i className="dot miss" /> {totals.missed ?? 0} manquées</li>
        </ul>
      </section>
      <section className="card chart">
        <h2>Prises par jour</h2>
        <div className="bars">
          {week.map((d, i) => (
            <div className="bar-col" key={`${d.d}-${i}`}>
              <div className="bar" style={{ height: `${((d.ok + d.late + d.missed) / max) * 100}%` }}>
                <span className="seg miss" style={{ flex: d.missed }} />
                <span className="seg late" style={{ flex: d.late }} />
                <span className="seg ok" style={{ flex: d.ok }} />
              </div>
              <small>{d.d}</small>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

/* ---------- Accès (liens) ---------- */
function LinksView({ links, onAction, onInvite, busy }) {
  const [email, setEmail] = useState("");
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");

  const action = async (id, kind) => {
    setListError("");
    try {
      await onAction(id, kind);
    } catch (err) {
      setListError(errorMessage(err, "Action impossible."));
    }
  };

  const invite = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setFormError("Adresse e-mail invalide");
      return;
    }
    setFormError("");
    try {
      await onInvite(email);
      setEmail("");
    } catch (err) {
      setFormError(errorMessage(err, "Invitation impossible."));
    }
  };

  const statusLabel = (l) => {
    if (l.status === "accepted") return "Actif";
    if (l.status === "pending") return l.direction === "in" ? "À accepter" : "En attente";
    if (l.status === "revoked") return "Révoqué";
    if (l.status === "refused") return "Refusé";
    return l.status;
  };
  const statusClass = (l) =>
    l.status === "accepted" ? "b-ok" : l.status === "pending" ? "b-pending" : "b-miss";

  return (
    <div className="grid links">
      <section className="card">
        <h2>Personnes qui me suivent</h2>
        <ul className="people">
          {links.map((l) => (
            <li key={l.id} className={l.status === "revoked" || l.status === "refused" ? "off" : ""}>
              <span className="avatar">{l.name[0]?.toUpperCase() || "?"}</span>
              <div className="dinfo">
                <strong>{l.name}</strong>
                <small className="muted">
                  {l.role} · {l.type === "gestion" ? "peut gérer la liste" : "lecture seule"}
                </small>
              </div>
              <span className={`badge ${statusClass(l)}`}>{statusLabel(l)}</span>
              {l.status === "pending" && l.direction === "in" && (
                <>
                  <button className="btn small" onClick={() => action(l.id, "accept")} disabled={busy}>Accepter</button>
                  <button className="btn small ghost" onClick={() => action(l.id, "refuse")} disabled={busy}>Refuser</button>
                </>
              )}
              {l.status === "pending" && l.direction === "out" && (
                <small className="muted">Réponse attendue</small>
              )}
              {l.status === "accepted" && (
                <button className="btn small danger" onClick={() => action(l.id, "revoke")} disabled={busy}>Révoquer</button>
              )}
            </li>
          ))}
          {!links.length && <li className="empty">Personne ne suit encore votre traitement.</li>}
        </ul>
        {listError && <p className="err" role="alert">{listError}</p>}
      </section>
      <section className="card">
        <h2>Inviter quelqu’un à me suivre</h2>
        <form onSubmit={invite} className="invite">
          <label htmlFor="em">Adresse e-mail</label>
          <input
            id="em"
            type="email"
            placeholder="proche@exemple.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={busy}
          />
          <button className="btn primary" type="submit" disabled={busy}>Envoyer l’invitation</button>
          {formError && <p className="err" role="alert">{formError}</p>}
          <small className="muted">La personne doit avoir un compte DoseCare. L’accès est en lecture seule et peut être révoqué à tout moment.</small>
        </form>
      </section>
    </div>
  );
}

/* ---------- Modal : ajout par catalogue ou scan QR ---------- */
function AddMedModal({ catalog, activeIds, onClose, onSave }) {
  const [mode, setMode] = useState("scan");
  const [picked, setPicked] = useState(null);
  const [times, setTimes] = useState([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const findMedicine = (raw) => {
    const id = raw.trim().toUpperCase().replace("DOSECARE://MED/", "");
    return catalog.find((m) => String(m.id).toUpperCase() === id);
  };

  const choose = (m) => {
    if (activeIds.includes(m.id)) return setError(`${m.name} est déjà dans votre liste.`);
    setError("");
    setPicked(m);
    setTimes(m.default_times ?? m.times ?? []);
  };

  // Le QR contient dosecare://med/MED-xxx (mobile_scanner côté Flutter, ici simulé)
  const simulateScan = (e) => {
    e.preventDefault();
    const m = findMedicine(code);
    if (!m) return setError("QR code non reconnu. Vérifiez l’identifiant (ex. MED-004).");
    choose(m);
  };

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      await onSave(picked.id, [...times].sort());
    } catch (err) {
      setError(errorMessage(err, "Impossible d’ajouter ce médicament."));
      setSaving(false);
    }
  };

  const close = () => {
    if (!saving) onClose();
  };

  return (
    <div className="overlay" onClick={close}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Ajouter un médicament" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{picked ? "Régler les horaires" : "Ajouter un médicament"}</h2>
          <button className="icon-btn" onClick={close} disabled={saving} aria-label="Fermer"><Icon n="x" /></button>
        </div>

        {!picked && (
          <>
            <div className="seg-ctl">
              <button className={mode === "scan" ? "on" : ""} onClick={() => { setMode("scan"); setError(""); }}>Scanner un QR code</button>
              <button className={mode === "cat" ? "on" : ""} onClick={() => { setMode("cat"); setError(""); }}>Catalogue</button>
            </div>

            {mode === "scan" ? (
              <div className="scan">
                <div className="viewfinder">
                  <span className="c tl" /><span className="c tr" /><span className="c bl" /><span className="c br" />
                  <span className="laser" />
                  <p>Placez le QR code du médicament dans le cadre</p>
                </div>
                <form onSubmit={simulateScan} className="sim">
                  <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="MED-004" aria-label="Identifiant du médicament" />
                  <button className="btn" type="submit">Simuler un scan</button>
                </form>
              </div>
            ) : (
              <ul className="catalog">
                {catalog.map((m) => (
                  <li key={m.id}>
                    <button onClick={() => choose(m)} disabled={activeIds.includes(m.id)}>
                      <div className="dinfo">
                        <strong>{m.name}</strong>
                        <small className="muted">{m.dosage} · {m.form}</small>
                      </div>
                      <span className="chip">{(m.default_times ?? m.times ?? []).length} / jour</span>
                    </button>
                  </li>
                ))}
                {!catalog.length && <li className="empty">Catalogue indisponible.</li>}
              </ul>
            )}
            {error && <p className="err" role="alert">{error}</p>}
          </>
        )}

        {picked && (
          <div className="cfg">
            <div className="med-top">
              <span className="med-ic"><Icon n="pill" /></span>
              <div>
                <h3>{picked.name}</h3>
                <p className="muted">{picked.dosage} · {picked.form} · {times.length} prise{times.length > 1 ? "s" : ""} par jour</p>
              </div>
            </div>
            <div className="times">
              {times.map((t, i) => (
                <label key={i}>
                  Prise {i + 1}
                  <input type="time" value={t} onChange={(e) => setTimes((arr) => arr.map((x, j) => (j === i ? e.target.value : x)))} />
                </label>
              ))}
            </div>
            <div className="actions">
              <button className="btn ghost" onClick={() => setPicked(null)} disabled={saving}>Retour</button>
              <button className="btn primary" disabled={saving || times.some((t) => !t)} onClick={save}>
                {saving ? "Ajout…" : "Ajouter à ma liste"}
              </button>
            </div>
          </div>
        )}
        <p className="muted foot">L’application vous accompagne, elle ne décide jamais de votre traitement.</p>
      </div>
    </div>
  );
}
