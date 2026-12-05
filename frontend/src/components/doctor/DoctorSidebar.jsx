import {
  BarChart3,
  LayoutDashboard,
  LogOut,
  Mail,
  Pill,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import Logo from "../Logo.jsx";
import { Avatar } from "./ui.jsx";

const NAV_ITEMS = [
  { id: "overview", label: "Vue d’ensemble", icon: LayoutDashboard },
  { id: "patients", label: "Mes patients", icon: Users },
  { id: "medications", label: "Suivi des traitements", icon: Pill },
  { id: "analytics", label: "Analyses", icon: BarChart3 },
  { id: "invitations", label: "Invitations", icon: Mail },
  { id: "settings", label: "Paramètres", icon: Settings },
];

export default function DoctorSidebar({
  view,
  onChange,
  pendingInvitations = 0,
  user,
  onSignOut,
  open,
  onClose,
}) {
  const displayName = user?.full_name || user?.email || "Médecin";

  return (
    <>
      <button
        type="button"
        className={`dd-sidebar-backdrop ${open ? "is-open" : ""}`}
        onClick={onClose}
        aria-label="Fermer le menu"
        tabIndex={open ? 0 : -1}
      />
      <aside className={`dd-sidebar ${open ? "is-open" : ""}`}>
        <div className="dd-brand-block">
          <Logo
            asLink={false}
            className="dd-brand"
            imageClassName="dd-brand-logo"
            textClassName="dd-brand-name"
          />
          <span className="dd-brand-role">Doctor Portal</span>
        </div>

        <nav className="dd-nav" aria-label="Navigation principale">
          <span className="dd-nav-label">Menu</span>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`dd-nav-item ${active ? "is-active" : ""}`}
                onClick={() => onChange(item.id)}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={19} strokeWidth={active ? 2.2 : 1.9} />
                <span>{item.label}</span>
                {item.id === "invitations" && pendingInvitations > 0 && (
                  <em className="dd-nav-count">{pendingInvitations}</em>
                )}
              </button>
            );
          })}
        </nav>

        <div className="dd-sidebar-foot">
          <div className="dd-secure-card">
            <span>
              <ShieldCheck size={17} />
            </span>
            <div>
              <strong>Accès sécurisé</strong>
              <p>Vos données patients restent confidentielles.</p>
            </div>
          </div>

          <div className="dd-profile-mini">
            <Avatar name={displayName} size="md" />
            <div className="dd-profile-mini-text">
              <strong>{displayName}</strong>
              <span>Médecin</span>
            </div>
            <button
              type="button"
              className="dd-icon-btn dd-icon-btn--ghost"
              onClick={onSignOut}
              title="Se déconnecter"
              aria-label="Se déconnecter"
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
