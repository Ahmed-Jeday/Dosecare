import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Logo from "../components/Logo.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import {
  addPatientMedication,
  createLink,
  getPatientStats,
  listLinks,
  listMedicines,
  listPatientDoses,
  listPatientMedications,
  stopPatientMedication,
  updateLink,
} from "../services/patient.js";
import "./DoctorDashboard.css";

/* ------------------------------------------------------------------
   DoseCare – Tableau de bord médecin (connecté à l’API)
   Le médecin suit ses patients via les Care Links acceptés :
   GET /api/links, /api/medicines, /api/patients/:id/medications,
   /doses, /stats, POST /api/patients/:id/medications,
   PATCH /api/patients/:id/medications/:medicationId,
   POST /api/links, PATCH /api/links/:id
------------------------------------------------------------------- */

const WINDOW_MIN = 60; // fenêtre de confirmation (configurable côté serveur)

/* ---------- utilitaires ---------- */
const toMin = (t) => parseInt(t.slice(0, 2), 10) * 60 + parseInt(t.slice(3), 10);
const fmt = (min) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const nowMin = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
const sum = (a) => a.reduce((x, y) => x + y, 0);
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
const initials = (n) =>
  String(n || "?")
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** Le serveur laisse les doses du jour en "pending" pour permettre au patient
 *  de les déclarer. On les affiche comme manquées après la fenêtre de prise. */
function normalizeDoses(rawDoses, now) {
  return (rawDoses || [])
    .map((dose) => {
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
    .sort((a, b) => a.time.localeCompare(b.time));
}

const adherenceOf = (p) => p?.stats?.totals?.adherence ?? 0;
const tone = (r) => (r >= 85 ? "good" : r >= 60 ? "mid" : "bad");

const ICONS = {
  users: "M16 20v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7M21 20v-2a4 4 0 00-3-3.8M16 3.2a3.5 3.5 0 010 6.6",
  mail: "M3 6h18v12H3zM3 7l9 6 9-6",
  pill: "M10.5 3.5a5 5 0 017 7l-7 7a5 5 0 01-7-7l7-7zM8 8l8 8",
  scan: "M4 8V5a1 1 0 011-1h3M16 4h3a1 1 0 011 1v3M20 16v3a1 1 0 01-1 1h-3M8 20H5a1 1 0 01-1-1v-3M4 12h16",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7",
  x: "M6 6l12 12M18 6L6 18",
  search: "M11 19a8 8 0 100-16 8 8 0 000 16zM21 21l-4.3-4.3",
  lock: "M6 11V8a6 6 0 0112 0v3M5 11h14v10H5z",
  alert: "M12 3l10 18H2L12 3zM12 10v5M12 18v.5",
  out: "M9 4H5a1 1 0 00-1 1v14a1 1 0 001 1h4M16 8l4 4-4 4M20 12H9",
};
const Icon = ({ n, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={ICONS[n]} />
  </svg>
);

/* ---------- composant principal ---------- */
export default function DoctorDashboard() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const displayName = user?.full_name || user?.email || "Médecin";
  const displayInitials = initials(displayName);

  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  const [view, setView] = useState("patients");
  const [catalog, setCatalog] = useState([]);
  const [links, setLinks] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selId, setSelId] = useState(null);
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [now, setNow] = useState(() => nowMin());

  const notify = useCallback((message, type = "success") => setToast({ message, type }), []);

  useEffect(() => {
    const t = setInterval(() => setNow(nowMin()), 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  /* ---------- chargement ---------- */
  const fetchPatients = useCallback(async (acceptedLinks) => {
    return Promise.all(
      acceptedLinks.map(async (link) => {
        const patient = link.patient || {};
        const base = {
          id: patient.id,
          linkId: link.id,
          full_name: patient.full_name || patient.email || "Patient",
          email: patient.email || "",
          role: patient.role,
          access: link.type === "gestion" ? "gestion" : "surveillance",
          meds: [],
          rawDoses: [],
          stats: null,
          dataError: "",
        };

        try {
          const [medsRes, dosesRes, statsRes] = await Promise.all([
            listPatientMedications(patient.id, { status: "active" }),
            listPatientDoses(patient.id),
            getPatientStats(patient.id, { period: "week" }),
          ]);
          return {
            ...base,
            meds: medsRes.medications ?? [],
            rawDoses: dosesRes.doses ?? [],
            stats: statsRes,
          };
        } catch (err) {
          return {
            ...base,
            dataError: errorMessage(err, "Données du patient indisponibles."),
          };
        }
      })
    );
  }, []);

  const loadDashboard = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError("");
      try {
        const [medicinesRes, linksRes] = await Promise.all([listMedicines(), listLinks()]);
        const allLinks = linksRes.links ?? [];
        const accepted = allLinks.filter(
          (link) => link.side === "monitor" && link.status === "accepted" && link.patient?.id
        );
        const enriched = await fetchPatients(accepted);

        setCatalog(medicinesRes.medicines ?? []);
        setLinks(allLinks);
        setPatients(enriched);
        setSelId((prev) =>
          prev && enriched.some((p) => p.id === prev) ? prev : enriched[0]?.id ?? null
        );
      } catch (err) {
        const message = errorMessage(err, "Impossible de charger vos patients.");
        if (silent) notify(message, "error");
        else setError(message);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [fetchPatients, notify]
  );

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const refreshPatient = useCallback(async (patientId) => {
    try {
      const [medsRes, dosesRes, statsRes] = await Promise.all([
        listPatientMedications(patientId, { status: "active" }),
        listPatientDoses(patientId),
        getPatientStats(patientId, { period: "week" }),
      ]);
      setPatients((ps) =>
        ps.map((p) =>
          p.id === patientId
            ? {
                ...p,
                meds: medsRes.medications ?? [],
                rawDoses: dosesRes.doses ?? [],
                stats: statsRes,
                dataError: "",
              }
            : p
        )
      );
    } catch (err) {
      const message = errorMessage(err, "Impossible d’actualiser ce patient.");
      setPatients((ps) =>
        ps.map((p) => (p.id === patientId ? { ...p, dataError: message } : p))
      );
      throw err;
    }
  }, []);

  const sel = patients.find((p) => p.id === selId);
  const pendingIn = links.filter((l) => l.direction === "in" && l.status === "pending").length;

  /* ---------- actions ---------- */
  const addMedication = async (patientId, medicineId, times) => {
    const res = await addPatientMedication(patientId, {
      medicine_id: medicineId,
      times,
      doses_per_day: times.length,
    });
    setAdding(false);
    notify(`${res?.medication?.medicine?.name || "Médicament"} ajouté`);

    // L’ajout est enregistré : un échec de rafraîchissement ne doit pas
    // faire croire à l’utilisateur que l’action a échoué.
    try {
      await refreshPatient(patientId);
    } catch (err) {
      notify(errorMessage(err, "Médicament ajouté, mais les données n’ont pas pu être actualisées."), "error");
    }
  };

  const stopMedication = async (patientId, medicationId) => {
    if (busy) return;
    setBusy(true);
    try {
      await stopPatientMedication(patientId, medicationId);
      notify("Médicament retiré de la liste");
      try {
        await refreshPatient(patientId);
      } catch (err) {
        notify(errorMessage(err, "Médicament retiré, mais les données n’ont pas pu être actualisées."), "error");
      }
    } catch (err) {
      notify(errorMessage(err, "Impossible de retirer ce médicament"), "error");
    } finally {
      setBusy(false);
    }
  };

  // Les erreurs sont propagées à LinksView qui les affiche sous le formulaire.
  const handleLinkAction = async (linkId, action) => {
    setBusy(true);
    try {
      await updateLink(linkId, action);
      notify(
        action === "accept"
          ? "Invitation acceptée"
          : action === "refuse"
            ? "Invitation refusée"
            : "Lien révoqué, accès coupé"
      );
      await loadDashboard(true);
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async (email, type) => {
    setBusy(true);
    try {
      await createLink({ email, side: "monitor", type });
      notify("Invitation envoyée");
      await loadDashboard(true);
    } finally {
      setBusy(false);
    }
  };

  /* ---------- liens : le médecin est toujours le surveillant ---------- */
  const myLinks = useMemo(
    () =>
      links.map((link) => {
        const patient = link.patient || {};
        return {
          id: link.id,
          name: patient.full_name || patient.email || "Patient",
          email: patient.email || "",
          type: link.type,
          status: link.status,
          direction: link.direction,
        };
      }),
    [links]
  );

  return (
    <div className="dd">
      <aside className="side">
        <div className="brand-block">
          <Logo
            asLink={false}
            className="brand"
            imageClassName="brand-logo"
            textClassName="brand-name"
          />
          <span className="brand-role">Médecin</span>
        </div>
        <nav>
          <button className={view === "patients" ? "nav on" : "nav"} onClick={() => setView("patients")}>
            <Icon n="users" /> <span>Mes patients</span>
          </button>
          <button className={view === "links" ? "nav on" : "nav"} onClick={() => setView("links")}>
            <Icon n="mail" /> <span>Invitations</span>
            {pendingIn > 0 && <em className="count">{pendingIn}</em>}
          </button>
        </nav>
        <div className="me">
          <span className="avatar">{displayInitials}</span>
          <div><strong>{displayName}</strong><small>Médecin</small></div>
          <button className="icon-btn" onClick={handleSignOut} aria-label="Se déconnecter" title="Se déconnecter"><Icon n="out" size={18} /></button>
        </div>
      </aside>

      <main className="main">
        {error && (
          <section className="card">
            <p className="err" role="alert">{error}</p>
            <button className="btn" onClick={() => loadDashboard()} style={{ marginTop: 12 }}>Réessayer</button>
          </section>
        )}

        {loading && !error && (
          <section className="card">
            <p className="empty">Chargement de vos patients…</p>
          </section>
        )}

        {!loading && !error && view === "patients" && (
          <PatientsView
            patients={patients}
            sel={sel}
            now={now}
            busy={busy}
            setSelId={setSelId}
            onAdd={() => setAdding(true)}
            onStop={stopMedication}
            onRetry={refreshPatient}
          />
        )}

        {!loading && !error && view === "links" && (
          <LinksView
            links={myLinks}
            busy={busy}
            onAction={handleLinkAction}
            onInvite={handleInvite}
          />
        )}
      </main>

      {adding && sel && (
        <AddMedModal
          patient={sel}
          catalog={catalog}
          onClose={() => setAdding(false)}
          onSave={(medicineId, times) => addMedication(sel.id, medicineId, times)}
        />
      )}
      {toast && (
        <div className={toast.type === "error" ? "toast error" : "toast"} role="status">
          <Icon n={toast.type === "error" ? "x" : "check"} size={18} /> {toast.message}
        </div>
      )}
    </div>
  );
}

/* ---------- Vue patients (liste + fiche) ---------- */
function PatientsView({ patients, sel, now, busy, setSelId, onAdd, onStop, onRetry }) {
  const [q, setQ] = useState("");
  const [tab, setTab] = useState("overview");
  const query = q.trim().toLowerCase();
  const list = patients.filter(
    (p) =>
      p.full_name.toLowerCase().includes(query) ||
      p.email.toLowerCase().includes(query)
  );
  const totalMissed = sum(
    patients.map((p) => normalizeDoses(p.rawDoses, now).filter((d) => d.status === "missed").length)
  );

  return (
    <div className="split">
      <section className="plist">
        <div className="plist-head">
          <h1>Patients</h1>
          <p className="muted">{patients.length} suivi{patients.length > 1 ? "s" : ""} · {totalMissed} prise{totalMissed > 1 ? "s" : ""} manquée{totalMissed > 1 ? "s" : ""} aujourd’hui</p>
          <label className="search">
            <Icon n="search" size={18} />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un patient" aria-label="Rechercher un patient" />
          </label>
        </div>
        <ul>
          {list.map((p) => {
            const r = adherenceOf(p);
            const missed = normalizeDoses(p.rawDoses, now).filter((d) => d.status === "missed").length;
            return (
              <li key={p.id}>
                <button className={p.id === sel?.id ? "prow on" : "prow"} onClick={() => { setSelId(p.id); setTab("overview"); }}>
                  <span className="avatar">{initials(p.full_name)}</span>
                  <div className="dinfo">
                    <strong>{p.full_name}</strong>
                    <small className="muted">{p.email || "—"} · {p.access === "gestion" ? "Gestion" : "Surveillance"}</small>
                  </div>
                  <div className="prow-r">
                    <span className={`rate ${p.dataError ? "" : tone(r)}`}>{p.dataError ? "—" : `${r}%`}</span>
                    {missed > 0 && <small className="miss-flag"><Icon n="alert" size={13} /> {missed}</small>}
                  </div>
                </button>
              </li>
            );
          })}
          {!list.length && (
            <li className="empty">
              {patients.length
                ? "Aucun patient trouvé."
                : "Aucun patient suivi. Invitez un patient depuis l’onglet Invitations."}
            </li>
          )}
        </ul>
      </section>

      {sel ? (
        <PatientSheet
          p={sel}
          tab={tab}
          setTab={setTab}
          now={now}
          busy={busy}
          onAdd={onAdd}
          onStop={onStop}
          onRetry={onRetry}
        />
      ) : (
        <section className="sheet">
          <p className="empty">Sélectionnez un patient pour voir son suivi.</p>
        </section>
      )}
    </div>
  );
}

function PatientSheet({ p, tab, setTab, now, busy, onAdd, onStop, onRetry }) {
  const doses = useMemo(() => normalizeDoses(p.rawDoses, now), [p.rawDoses, now]);
  const canManage = p.access === "gestion";
  const r = adherenceOf(p);
  const count = (s) => doses.filter((d) => d.status === s).length;
  const tabs = [["overview", "Aperçu"], ["meds", `Médicaments (${p.meds.length})`], ["doses", "Doses du jour"], ["stats", "Statistiques"]];

  return (
    <section className="sheet">
      <header className="sheet-head">
        <span className="avatar xl">{initials(p.full_name)}</span>
        <div className="grow">
          <h2>{p.full_name}</h2>
          <p className="muted">{p.email || "—"} · {canManage ? "Peut gérer la liste" : "Lecture seule"}</p>
        </div>
        <span className={canManage ? "access manage" : "access"}>
          {!canManage && <Icon n="lock" size={14} />} {canManage ? "Lien de gestion" : "Surveillance"}
        </span>
      </header>

      {p.dataError ? (
        <div className="card">
          <p className="err" role="alert">{p.dataError}</p>
          <button className="btn" onClick={() => onRetry(p.id)} disabled={busy} style={{ marginTop: 12 }}>
            Réessayer
          </button>
        </div>
      ) : (
        <>
          <div className="tabs" role="tablist">
            {tabs.map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}>{label}</button>
            ))}
          </div>

          {tab === "overview" && (
            <>
              <div className="kpis">
                <div className="kpi"><span className="muted">Observance (7 j)</span><strong className={tone(r)}>{r}%</strong></div>
                <div className="kpi"><span className="muted">Déclarées</span><strong>{count("confirmed") + count("late")}<small>/{doses.length}</small></strong></div>
                <div className="kpi"><span className="muted">En retard</span><strong>{count("late")}</strong></div>
                <div className="kpi"><span className="muted">Manquées</span><strong className={count("missed") ? "bad" : ""}>{count("missed")}</strong></div>
              </div>
              {count("missed") > 0 && (
                <p className="callout"><Icon n="alert" size={18} /> {count("missed")} prise{count("missed") > 1 ? "s" : ""} non déclarée{count("missed") > 1 ? "s" : ""} aujourd’hui. Une prise est déclarée par le patient : contactez-le pour vérifier.</p>
              )}
              <WeekChart stats={p.stats} />
            </>
          )}

          {tab === "meds" && (
            <>
              <div className="row-between">
                <p className="muted">{canManage ? "Vous pouvez modifier la liste de ce patient." : "Votre lien est en surveillance : la liste est en lecture seule."}</p>
                {canManage && <button className="btn primary" onClick={onAdd} disabled={busy}><Icon n="plus" size={18} /> Ajouter un médicament</button>}
              </div>
              <ul className="medlist">
                {p.meds.map((pm) => {
                  const m = pm.medicine || { name: "Médicament", dosage: "", form: "" };
                  return (
                    <li key={pm.id}>
                      <span className="med-ic"><Icon n="pill" /></span>
                      <div className="dinfo">
                        <strong>{m.name} <span className="muted">{m.dosage}</span></strong>
                        <small className="muted">{m.form} · {pm.times.length} prise{pm.times.length > 1 ? "s" : ""} par jour</small>
                      </div>
                      <div className="chips">{pm.times.map((t) => <span className="chip" key={t}>{t}</span>)}</div>
                      {canManage && <button className="btn small danger" onClick={() => onStop(p.id, pm.id)} disabled={busy}>Retirer</button>}
                    </li>
                  );
                })}
                {!p.meds.length && <li className="empty">Aucun médicament actif.</li>}
              </ul>
            </>
          )}

          {tab === "doses" && (
            <>
              <p className="muted">État à {fmt(now)}. Seul le patient peut déclarer une prise.</p>
              <ul className="doses">
                {doses.map((d) => (
                  <li key={d.key} className="dose">
                    <span className="dtime">{d.time}</span>
                    <div className="dinfo"><strong>{d.med.name}</strong><small className="muted">{d.med.dosage}</small></div>
                    <Badge s={d.status} at={d.at} />
                  </li>
                ))}
                {!doses.length && <li className="empty">Aucune dose planifiée aujourd’hui.</li>}
              </ul>
            </>
          )}

          {tab === "stats" && <WeekChart stats={p.stats} detailed />}
        </>
      )}
    </section>
  );
}

function Badge({ s, at }) {
  const map = {
    pending: ["En attente", "b-pending"],
    confirmed: [`Déclarée à ${at}`, "b-ok"],
    late: [`En retard (${at})`, "b-late"],
    missed: ["Manquée", "b-miss"],
  };
  const [label, cls] = map[s] || map.pending;
  return <span className={`badge ${cls}`}>{label}</span>;
}

function WeekChart({ stats, detailed }) {
  const days = stats?.days ?? [];
  if (!days.length) {
    return (
      <div className="card chart">
        <p className="empty">Aucune statistique disponible pour le moment.</p>
      </div>
    );
  }

  const max = Math.max(1, ...days.map((d) => d.confirmed + d.late + d.missed));
  const tot = stats.totals || { confirmed: 0, late: 0, missed: 0 };

  return (
    <div className="card chart">
      <div className="row-between">
        <h3>Prises sur 7 jours</h3>
        <ul className="legend">
          <li><i className="dot ok" />À l’heure {tot.confirmed ?? 0}</li>
          <li><i className="dot late" />En retard {tot.late ?? 0}</li>
          <li><i className="dot miss" />Manquées {tot.missed ?? 0}</li>
        </ul>
      </div>
      <div className="bars">
        {days.map((d) => {
          const total = d.confirmed + d.late + d.missed;
          return (
            <div className="bar-col" key={d.date}>
              {detailed && <small>{total}</small>}
              <div className="bar" style={{ height: `${(total / max) * 100}%` }}>
                <span className="seg miss" style={{ flex: d.missed }} />
                <span className="seg late" style={{ flex: d.late }} />
                <span className="seg ok" style={{ flex: d.confirmed }} />
              </div>
              <small className="muted">{weekdayShort(d.date)}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* ---------- Invitations ---------- */
function LinksView({ links, busy, onAction, onInvite }) {
  const [email, setEmail] = useState("");
  const [type, setType] = useState("surveillance");
  const [listError, setListError] = useState("");
  const [formError, setFormError] = useState("");

  const act = async (id, action) => {
    setListError("");
    try {
      await onAction(id, action);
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
      await onInvite(email, type);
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
    <div className="links-page">
      <header><h1>Invitations et accès</h1><p className="muted">Gérez les liens avec vos patients.</p></header>
      <div className="two">
        <section className="card">
          <h2>Liens</h2>
          <ul className="people">
            {links.map((l) => (
              <li key={l.id} className={l.status === "revoked" || l.status === "refused" ? "off" : ""}>
                <span className="avatar">{initials(l.name)}</span>
                <div className="dinfo">
                  <strong>{l.name}</strong>
                  <small className="muted">{l.email || "—"} · {l.type === "gestion" ? "Gestion" : "Surveillance"}</small>
                </div>
                <span className={`badge ${statusClass(l)}`}>{statusLabel(l)}</span>
                {l.status === "pending" && l.direction === "in" && (
                  <>
                    <button className="btn small primary" onClick={() => act(l.id, "accept")} disabled={busy}>Accepter</button>
                    <button className="btn small" onClick={() => act(l.id, "refuse")} disabled={busy}>Refuser</button>
                  </>
                )}
                {l.status === "pending" && l.direction === "out" && <small className="muted">Réponse attendue</small>}
                {l.status === "accepted" && (
                  <button className="btn small danger" onClick={() => act(l.id, "revoke")} disabled={busy}>Révoquer</button>
                )}
              </li>
            ))}
            {!links.length && <li className="empty">Aucun lien pour le moment.</li>}
          </ul>
          {listError && <p className="err" role="alert">{listError}</p>}
        </section>

        <section className="card">
          <h2>Inviter un patient</h2>
          <form onSubmit={invite} className="invite">
            <label htmlFor="em">Adresse e-mail</label>
            <input id="em" type="email" placeholder="patient@exemple.com" value={email} onChange={(e) => setEmail(e.target.value)} disabled={busy} />
            <fieldset>
              <legend>Type d’accès</legend>
              <label className={type === "surveillance" ? "radio on" : "radio"}>
                <input type="radio" name="t" checked={type === "surveillance"} onChange={() => setType("surveillance")} disabled={busy} />
                <span><strong>Surveillance</strong><small>Voir médicaments, doses et statistiques</small></span>
              </label>
              <label className={type === "gestion" ? "radio on" : "radio"}>
                <input type="radio" name="t" checked={type === "gestion"} onChange={() => setType("gestion")} disabled={busy} />
                <span><strong>Gestion</strong><small>Surveillance + ajouter et retirer des médicaments</small></span>
              </label>
            </fieldset>
            <button className="btn primary" type="submit" disabled={busy}>Envoyer l’invitation</button>
            {formError && <p className="err" role="alert">{formError}</p>}
            <small className="muted">Le patient doit accepter. Le serveur vérifie le type d’accès.</small>
          </form>
        </section>
      </div>
    </div>
  );
}

/* ---------- Modal : ajout (scan QR ou catalogue) ---------- */
function AddMedModal({ patient, catalog, onClose, onSave }) {
  const [mode, setMode] = useState("scan");
  const [picked, setPicked] = useState(null);
  const [times, setTimes] = useState([]);
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const activeIds = patient.meds.map((m) => m.medicine_id);

  const findMedicine = (raw) => {
    const id = raw.trim().toUpperCase().replace("DOSECARE://MED/", "");
    return catalog.find((m) => String(m.id).toUpperCase() === id);
  };

  const choose = (m) => {
    if (activeIds.includes(m.id)) return setError(`${m.name} est déjà dans la liste de ${patient.full_name}.`);
    setError("");
    setPicked(m);
    setTimes(m.default_times ?? m.times ?? []);
  };

  // QR : dosecare://med/MED-xxx (caméra réelle : html5-qrcode ou react-qr-reader)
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
        <div className="row-between">
          <div>
            <h2>{picked ? "Régler les horaires" : "Ajouter un médicament"}</h2>
            <p className="muted">Pour {patient.full_name}</p>
          </div>
          <button className="icon-btn" onClick={close} disabled={saving} aria-label="Fermer"><Icon n="x" /></button>
        </div>

        {!picked && (
          <>
            <div className="seg-ctl">
              <button className={mode === "scan" ? "on" : ""} onClick={() => { setMode("scan"); setError(""); }}>Scanner un QR code</button>
              <button className={mode === "cat" ? "on" : ""} onClick={() => { setMode("cat"); setError(""); }}>Catalogue</button>
            </div>
            {mode === "scan" ? (
              <>
                <div className="viewfinder">
                  <span className="c tl" /><span className="c tr" /><span className="c bl" /><span className="c br" />
                  <span className="laser" />
                  <p>Placez le QR code de la boîte dans le cadre</p>
                </div>
                <form onSubmit={simulateScan} className="sim">
                  <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="MED-004" aria-label="Identifiant du médicament" />
                  <button className="btn" type="submit">Simuler un scan</button>
                </form>
              </>
            ) : (
              <ul className="catalog">
                {catalog.map((m) => (
                  <li key={m.id}>
                    <button onClick={() => choose(m)} disabled={activeIds.includes(m.id)}>
                      <div className="dinfo"><strong>{m.name}</strong><small className="muted">{m.dosage} · {m.form}</small></div>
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
          <>
            <div className="med-top">
              <span className="med-ic"><Icon n="pill" /></span>
              <div>
                <h3>{picked.name} {picked.dosage}</h3>
                <p className="muted">{picked.form} · {times.length} prise{times.length > 1 ? "s" : ""} par jour</p>
              </div>
            </div>
            <div className="times">
              {times.map((t, i) => (
                <label key={i}>Prise {i + 1}
                  <input type="time" value={t} onChange={(e) => setTimes((a) => a.map((x, j) => (j === i ? e.target.value : x)))} disabled={saving} />
                </label>
              ))}
            </div>
            <div className="actions">
              <button className="btn" onClick={() => setPicked(null)} disabled={saving}>Retour</button>
              <button className="btn primary" disabled={saving || times.some((t) => !t)} onClick={save}>
                {saving ? "Ajout…" : "Ajouter à la liste"}
              </button>
            </div>
          </>
        )}
        <p className="muted foot">L’application accompagne le patient, elle ne décide jamais de son traitement.</p>
      </div>
    </div>
  );
}
