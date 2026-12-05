import {
  Bell,
  CalendarDays,
  Menu,
  RefreshCw,
} from "lucide-react";
import { formatLongDate } from "../../lib/doctor.js";
import { Avatar } from "./ui.jsx";

export default function DoctorHeader({
  title,
  subtitle,
  user,
  pendingInvitations = 0,
  loading,
  onRefresh,
  onOpenInvitations,
  onOpenMenu,
}) {
  const displayName = user?.full_name || user?.email || "Médecin";

  return (
    <header className="dd-topbar">
      <div className="dd-topbar-left">
        <button
          type="button"
          className="dd-icon-btn dd-menu-btn"
          onClick={onOpenMenu}
          aria-label="Ouvrir le menu"
        >
          <Menu size={20} />
        </button>
        <div className="dd-page-heading">
          <p className="dd-breadcrumb">Portail médecin</p>
          <h1>{title}</h1>
          {subtitle && <p className="dd-page-sub">{subtitle}</p>}
        </div>
      </div>

      <div className="dd-topbar-actions">
        <span className="dd-topbar-date">
          <CalendarDays size={15} /> {formatLongDate()}
        </span>
        <button
          type="button"
          className="dd-icon-btn"
          onClick={onRefresh}
          disabled={loading}
          title="Actualiser les données"
          aria-label="Actualiser les données"
        >
          <RefreshCw size={18} className={loading ? "dd-spin" : ""} />
        </button>
        <button
          type="button"
          className="dd-icon-btn dd-bell"
          onClick={onOpenInvitations}
          title="Invitations en attente"
          aria-label={`Invitations en attente : ${pendingInvitations}`}
        >
          <Bell size={18} />
          {pendingInvitations > 0 && (
            <span className="dd-bell-dot">{pendingInvitations}</span>
          )}
        </button>
        <div className="dd-topbar-user">
          <Avatar name={displayName} size="sm" />
          <span>
            <strong>{displayName}</strong>
            <small>Médecin</small>
          </span>
        </div>
      </div>
    </header>
  );
}
