import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  XCircle,
} from "lucide-react";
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
import {
  errorMessage,
  nowMinutes,
} from "../lib/doctor.js";
import DoctorSidebar from "../components/doctor/DoctorSidebar.jsx";
import DoctorHeader from "../components/doctor/DoctorHeader.jsx";
import DashboardOverview from "../components/doctor/DashboardOverview.jsx";
import PatientsView from "../components/doctor/PatientsView.jsx";
import MedicationTrackingView from "../components/doctor/MedicationTrackingView.jsx";
import AnalyticsView from "../components/doctor/AnalyticsView.jsx";
import InvitationManager from "../components/doctor/InvitationManager.jsx";
import SettingsView from "../components/doctor/SettingsView.jsx";
import AddMedicationModal from "../components/doctor/AddMedicationModal.jsx";
import { DashboardSkeleton } from "../components/doctor/ui.jsx";
import "../styles/doctor/dashboard.css";
import "../styles/doctor/sidebar.css";
import "../styles/doctor/overview.css";
import "../styles/doctor/patients.css";
import "../styles/doctor/components.css";
import "../styles/doctor/pages.css";

/* ------------------------------------------------------------------
   DoseCare – Portail médecin
   Le backend et les services API restent inchangés. Les données sont
   chargées via les Care Links acceptés :
   GET /api/links, /api/medicines, /api/patients/:id/medications,
   /doses, /stats, POST /api/patients/:id/medications,
   PATCH /api/patients/:id/medications/:medicationId,
   POST /api/links, PATCH /api/links/:id
------------------------------------------------------------------- */

const PAGE_META = {
  overview: {
    title: "Vue d’ensemble",
    subtitle: "Suivez l’observance et l’activité de vos patients en un coup d’œil.",
  },
  patients: {
    title: "Mes patients",
    subtitle: "Dossiers, traitements et observance de chaque patient suivi.",
  },
  medications: {
    title: "Suivi des traitements",
    subtitle: "Tous les traitements actifs et les prises planifiées aujourd’hui.",
  },
  analytics: {
    title: "Analyses",
    subtitle: "Observance globale et comparaison de vos patients.",
  },
  invitations: {
    title: "Invitations",
    subtitle: "Gérez les accès de vos patients et les demandes en attente.",
  },
  settings: {
    title: "Paramètres",
    subtitle: "Votre profil, les niveaux d’accès et la sécurité de la session.",
  },
};

export default function DoctorDashboard() {
  const { user, signOut, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [view, setView] = useState("overview");
  const [catalog, setCatalog] = useState([]);
  const [links, setLinks] = useState([]);
  const [patients, setPatients] = useState([]);
  const [selId, setSelId] = useState(null);
  const [patientTab, setPatientTab] = useState("overview");
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const [now, setNow] = useState(() => nowMinutes());
  const [mobileOpen, setMobileOpen] = useState(false);

  const notify = useCallback(
    (message, type = "success") => setToast({ message, type }),
    []
  );

  useEffect(() => {
    const timer = setInterval(() => setNow(nowMinutes()), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(timer);
  }, [toast]);

  /* ------------------------------ Chargement ------------------------------ */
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
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError("");
      try {
        const [medicinesRes, linksRes] = await Promise.all([
          listMedicines(),
          listLinks(),
        ]);
        const allLinks = linksRes.links ?? [];
        const accepted = allLinks.filter(
          (link) =>
            link.side === "monitor" &&
            link.status === "accepted" &&
            link.patient?.id
        );
        const enriched = await fetchPatients(accepted);

        setCatalog(medicinesRes.medicines ?? []);
        setLinks(allLinks);
        setPatients(enriched);
        setSelId((previous) =>
          previous && enriched.some((patient) => patient.id === previous)
            ? previous
            : enriched[0]?.id ?? null
        );
      } catch (err) {
        const message = errorMessage(err, "Impossible de charger vos patients.");
        if (silent) notify(message, "error");
        else setError(message);
      } finally {
        if (silent) setRefreshing(false);
        else setLoading(false);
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
      setPatients((current) =>
        current.map((patient) =>
          patient.id === patientId
            ? {
                ...patient,
                meds: medsRes.medications ?? [],
                rawDoses: dosesRes.doses ?? [],
                stats: statsRes,
                dataError: "",
              }
            : patient
        )
      );
    } catch (err) {
      const message = errorMessage(err, "Impossible d’actualiser ce patient.");
      setPatients((current) =>
        current.map((patient) =>
          patient.id === patientId
            ? { ...patient, dataError: message }
            : patient
        )
      );
      throw err;
    }
  }, []);

  const selected = useMemo(
    () => patients.find((patient) => patient.id === selId),
    [patients, selId]
  );

  const pendingIn = links.filter(
    (link) => link.direction === "in" && link.status === "pending"
  ).length;

  /* ------------------------------- Actions -------------------------------- */
  const handleSignOut = async () => {
    await signOut();
    navigate("/login");
  };

  const handleViewChange = (nextView) => {
    setView(nextView);
    setMobileOpen(false);
  };

  const handleSelectPatient = (patientId) => {
    setSelId(patientId);
    setPatientTab("overview");
  };

  const handleOpenPatient = (patientId, tab = "overview") => {
    setSelId(patientId);
    setPatientTab(tab);
    setView("patients");
    setMobileOpen(false);
  };

  const handleRetryPatient = async (patientId) => {
    try {
      await refreshPatient(patientId);
    } catch (err) {
      notify(errorMessage(err, "Actualisation impossible."), "error");
    }
  };

  const handleRefresh = () => {
    loadDashboard(true);
  };

  const handleRefreshProfile = async () => {
    try {
      await refreshUser();
      notify("Profil actualisé");
    } catch (err) {
      notify(errorMessage(err, "Impossible d’actualiser le profil."), "error");
    }
  };

  const addMedication = async (patientId, medicineId, times) => {
    const response = await addPatientMedication(patientId, {
      medicine_id: medicineId,
      times,
      doses_per_day: times.length,
    });
    setAdding(false);
    notify(
      `${response?.medication?.medicine?.name || "Médicament"} ajouté`
    );

    try {
      await refreshPatient(patientId);
    } catch (err) {
      notify(
        errorMessage(
          err,
          "Médicament ajouté, mais les données n’ont pas pu être actualisées."
        ),
        "error"
      );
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
        notify(
          errorMessage(
            err,
            "Médicament retiré, mais les données n’ont pas pu être actualisées."
          ),
          "error"
        );
      }
    } catch (err) {
      notify(errorMessage(err, "Impossible de retirer ce médicament"), "error");
    } finally {
      setBusy(false);
    }
  };

  // Les erreurs sont propagées à InvitationManager pour être affichées.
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

  /* -------------------------- Liens du médecin ---------------------------- */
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

  const meta = PAGE_META[view] || PAGE_META.overview;

  return (
    <div className="dd">
      <DoctorSidebar
        view={view}
        onChange={handleViewChange}
        pendingInvitations={pendingIn}
        user={user}
        onSignOut={handleSignOut}
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
      />

      <main className="dd-main">
        <DoctorHeader
          title={meta.title}
          subtitle={meta.subtitle}
          user={user}
          pendingInvitations={pendingIn}
          loading={loading || refreshing}
          onRefresh={handleRefresh}
          onOpenInvitations={() => handleViewChange("invitations")}
          onOpenMenu={() => setMobileOpen(true)}
        />

        <div className="dd-content">
          {error ? (
            <section className="dd-card dd-error-card">
              <span className="dd-error-icon">
                <AlertTriangle size={24} />
              </span>
              <div>
                <h2>Impossible de charger le tableau de bord</h2>
                <p>{error}</p>
                <button
                  className="dd-btn dd-btn--primary"
                  onClick={() => loadDashboard()}
                >
                  <RefreshCw size={16} /> Réessayer
                </button>
              </div>
            </section>
          ) : loading && !patients.length ? (
            <DashboardSkeleton />
          ) : (
            <>
              {view === "overview" && (
                <DashboardOverview
                  user={user}
                  patients={patients}
                  links={links}
                  now={now}
                  onOpenPatient={handleOpenPatient}
                  onViewPatients={() => handleViewChange("patients")}
                  onInvite={() => handleViewChange("invitations")}
                  onOpenInvitations={() => handleViewChange("invitations")}
                />
              )}

              {view === "patients" && (
                <PatientsView
                  patients={patients}
                  selected={selected}
                  tab={patientTab}
                  now={now}
                  busy={busy}
                  onSelect={handleSelectPatient}
                  onTabChange={setPatientTab}
                  onAdd={() => setAdding(true)}
                  onStop={(medicationId) =>
                    stopMedication(selected?.id, medicationId)
                  }
                  onRetry={handleRetryPatient}
                  onInvite={() => handleViewChange("invitations")}
                />
              )}

              {view === "medications" && (
                <MedicationTrackingView
                  patients={patients}
                  now={now}
                  onOpenPatient={handleOpenPatient}
                />
              )}

              {view === "analytics" && (
                <AnalyticsView
                  patients={patients}
                  now={now}
                  onOpenPatient={handleOpenPatient}
                  onRefresh={handleRefresh}
                />
              )}

              {view === "invitations" && (
                <InvitationManager
                  links={myLinks}
                  busy={busy}
                  onAction={handleLinkAction}
                  onInvite={handleInvite}
                />
              )}

              {view === "settings" && (
                <SettingsView
                  user={user}
                  patients={patients}
                  links={links}
                  busy={busy}
                  onSignOut={handleSignOut}
                  onRefreshProfile={handleRefreshProfile}
                />
              )}
            </>
          )}
        </div>
      </main>

      {adding && selected && (
        <AddMedicationModal
          patient={selected}
          catalog={catalog}
          onClose={() => setAdding(false)}
          onSave={(medicineId, times) =>
            addMedication(selected.id, medicineId, times)
          }
        />
      )}

      {toast && (
        <div
          className={`dd-toast ${toast.type === "error" ? "is-error" : ""}`}
          role="status"
        >
          {toast.type === "error" ? (
            <XCircle size={18} />
          ) : (
            <CheckCircle2 size={18} />
          )}
          {toast.message}
        </div>
      )}
    </div>
  );
}
