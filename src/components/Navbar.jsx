import React, { useState } from 'react';
import {
  Ticket,
  UserCheck,
  LayoutDashboard,
  QrCode,
  RotateCcw,
  Check,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';

const ROLES = [
  { id: 'attendee', label: 'Attendee', icon: Ticket },
  { id: 'organizer', label: 'Organizer', icon: LayoutDashboard },
  { id: 'volunteer', label: 'Gate Volunteer', icon: QrCode },
];

export function Navbar() {
  const { activeRole, setActiveRole, resetDemoData } = usePlatform();
  const [justReset, setJustReset] = useState(false);

  const handleReset = () => {
    resetDemoData();
    setJustReset(true);
    window.setTimeout(() => setJustReset(false), 2000);
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <UserCheck size={20} strokeWidth={2.3} />
          </div>
          <div>
            <div className="brand-title">EventPass HQ</div>
            <div className="brand-subtitle">
              Multi-Role Ticketing &amp; Gate Check-In
            </div>
          </div>
        </div>

        <nav className="role-switcher" aria-label="Role switcher">
          {ROLES.map((role) => {
            const Icon = role.icon;
            const isActive = activeRole === role.id;
            return (
              <button
                key={role.id}
                type="button"
                className={`role-tab ${isActive ? 'active' : ''}`}
                onClick={() => setActiveRole(role.id)}
                aria-pressed={isActive}
              >
                <Icon size={16} />
                <span>{role.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="navbar-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleReset}
            title="Restore initial sample events and passes"
          >
            {justReset ? <Check size={15} /> : <RotateCcw size={15} />}
            <span>{justReset ? 'Demo Reset!' : 'Reset Demo Data'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
