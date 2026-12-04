import React, { useMemo, useState } from 'react';
import {
  PlusCircle,
  Download,
  Search,
  Users,
  CreditCard,
  ShieldCheck,
  IndianRupee,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  downloadRegistrationsCsv,
  formatRupees,
  formatTimestamp,
} from '../utils/helpers';
import { StatusBadge } from './StatusBadge';
import { CreateEventModal } from './CreateEventModal';
import { EventList } from './EventList';

export function OrganizerDashboard() {
  const { events, eventsById, registrations, togglePaymentStatus } =
    usePlatform();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [recentCreatedEvent, setRecentCreatedEvent] = useState(null);
  const [activeTab, setActiveTab] = useState('registrations');
  const [searchQuery, setSearchQuery] = useState('');
  const [eventFilter, setEventFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const metrics = useMemo(() => {
    const totalRegistrations = registrations.length;
    const paidCount = registrations.filter(
      (r) => r.paymentStatus === 'Paid'
    ).length;
    const pendingCount = registrations.filter(
      (r) => r.paymentStatus === 'Pending'
    ).length;
    const checkedInCount = registrations.filter((r) => r.checkedIn).length;
    const collectedRevenue = registrations
      .filter((r) => r.paymentStatus === 'Paid')
      .reduce((sum, r) => sum + (Number(r.amountPaid) || 0), 0);
    const totalSeatsBooked = registrations.reduce(
      (sum, r) => sum + (r.seatsBooked || 1),
      0
    );

    return {
      totalRegistrations,
      paidCount,
      pendingCount,
      checkedInCount,
      collectedRevenue,
      totalSeatsBooked,
    };
  }, [registrations]);

  const filteredRegistrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return registrations.filter((reg) => {
      const matchesEvent =
        eventFilter === 'All' || reg.eventId === eventFilter;

      let matchesStatus = true;
      if (statusFilter === 'Paid') matchesStatus = reg.paymentStatus === 'Paid';
      else if (statusFilter === 'Pending')
        matchesStatus = reg.paymentStatus === 'Pending';
      else if (statusFilter === 'Checked-In') matchesStatus = reg.checkedIn;
      else if (statusFilter === 'Not Checked-In')
        matchesStatus = !reg.checkedIn;

      const evt = eventsById[reg.eventId];
      const matchesQuery =
        !q ||
        reg.passId.toLowerCase().includes(q) ||
        reg.primaryName.toLowerCase().includes(q) ||
        reg.primaryEmail.toLowerCase().includes(q) ||
        (reg.teamName && reg.teamName.toLowerCase().includes(q)) ||
        (evt && evt.title.toLowerCase().includes(q));

      return matchesEvent && matchesStatus && matchesQuery;
    });
  }, [registrations, eventsById, searchQuery, eventFilter, statusFilter]);

  const handleExportCsv = () => {
    const timestamp = new Date().toISOString().slice(0, 10);
    downloadRegistrationsCsv(
      filteredRegistrations,
      eventsById,
      `eventpass-registrations-${timestamp}.csv`
    );
  };

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="section-title">Organizer Command Center</h1>
          <p className="section-subtitle">
            Manage campus events, track ₹ ticket payments, monitor check-ins,
            and export registration records.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleExportCsv}
            disabled={filteredRegistrations.length === 0}
          >
            <Download size={16} />
            <span>Export CSV ({filteredRegistrations.length})</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setIsCreateOpen(true)}
          >
            <PlusCircle size={16} />
            <span>Create Event</span>
          </button>
        </div>
      </div>

      {recentCreatedEvent && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            Published <strong>{recentCreatedEvent.title}</strong> (
            <span className="mono">{recentCreatedEvent.id}</span>) with{' '}
            {recentCreatedEvent.capacity} seats at{' '}
            {formatRupees(recentCreatedEvent.price)}. It is now live in Event
            Discovery!
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setRecentCreatedEvent(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="stats-grid">
        <div className="card stat-card">
          <div>
            <div className="stat-label">Total Registrations</div>
            <div className="stat-value">{metrics.totalRegistrations}</div>
            <div className="stat-sub">
              {metrics.totalSeatsBooked} total seats booked
            </div>
          </div>
          <div
            className="stat-icon"
            style={{
              background: 'var(--brand-primary-soft)',
              color: 'var(--brand-primary)',
            }}
          >
            <Users size={22} />
          </div>
        </div>

        <div className="card stat-card">
          <div>
            <div className="stat-label">Paid vs Pending</div>
            <div className="stat-value">
              {metrics.paidCount}{' '}
              <span
                style={{
                  fontSize: '1.05rem',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                }}
              >
                / {metrics.pendingCount}
              </span>
            </div>
            <div className="stat-sub">
              {metrics.paidCount} paid &bull; {metrics.pendingCount} pending
            </div>
          </div>
          <div
            className="stat-icon"
            style={{
              background: 'var(--status-paid-bg)',
              color: 'var(--status-paid-text)',
            }}
          >
            <CreditCard size={22} />
          </div>
        </div>

        <div className="card stat-card">
          <div>
            <div className="stat-label">Check-In Count</div>
            <div className="stat-value">{metrics.checkedInCount}</div>
            <div className="stat-sub">
              of {metrics.totalRegistrations} passes verified at gate
            </div>
          </div>
          <div
            className="stat-icon"
            style={{
              background: 'var(--status-checked-bg)',
              color: 'var(--status-checked-text)',
            }}
          >
            <ShieldCheck size={22} />
          </div>
        </div>

        <div className="card stat-card">
          <div>
            <div className="stat-label">Collected Revenue</div>
            <div className="stat-value">
              ₹{metrics.collectedRevenue.toLocaleString('en-IN')}
            </div>
            <div className="stat-sub">Across {events.length} active events</div>
          </div>
          <div
            className="stat-icon"
            style={{
              background: 'var(--status-pending-bg)',
              color: 'var(--status-pending-text)',
            }}
          >
            <IndianRupee size={22} />
          </div>
        </div>
      </div>

      <div style={{ marginBottom: '1.25rem' }}>
        <div className="subnav-pills">
          <button
            type="button"
            className={`subnav-pill ${
              activeTab === 'registrations' ? 'active' : ''
            }`}
            onClick={() => setActiveTab('registrations')}
          >
            <ClipboardList size={15} />
            <span>Registrations</span>
            <span className="pill-count">{registrations.length}</span>
          </button>
          <button
            type="button"
            className={`subnav-pill ${activeTab === 'events' ? 'active' : ''}`}
            onClick={() => setActiveTab('events')}
          >
            <CalendarDays size={15} />
            <span>Manage Events</span>
            <span className="pill-count">{events.length}</span>
          </button>
        </div>
      </div>

      {activeTab === 'events' ? (
        <EventList mode="organizer" />
      ) : (
        <>
          <div className="filter-bar">
            <div className="search-input-wrap">
              <Search size={16} className="search-input-icon" />
              <input
                type="search"
                className="input input-with-icon"
                placeholder="Search Pass ID, attendee, team, email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search registrations"
              />
            </div>

            <select
              className="select select-inline"
              value={eventFilter}
              onChange={(e) => setEventFilter(e.target.value)}
              aria-label="Filter registrations by event"
            >
              <option value="All">All Events ({events.length})</option>
              {events.map((evt) => (
                <option key={evt.id} value={evt.id}>
                  {evt.title}
                </option>
              ))}
            </select>

            <select
              className="select select-inline"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter registrations by status"
            >
              <option value="All">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Checked-In">Checked-In</option>
              <option value="Not Checked-In">Not Checked-In</option>
            </select>
          </div>

          <div className="card">
            {filteredRegistrations.length === 0 ? (
              <div className="empty-state">
                <div className="empty-state-icon">
                  <ClipboardList size={24} />
                </div>
                <h3>No matching registrations</h3>
                <p>
                  Adjust your event or status filters, or clear the search box.
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Pass ID</th>
                      <th>Event</th>
                      <th>Attendee / Team</th>
                      <th>Mode</th>
                      <th>Seats</th>
                      <th>Amount</th>
                      <th>Payment</th>
                      <th>Check-In</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredRegistrations.map((reg) => {
                      const evt = eventsById[reg.eventId];
                      return (
                        <tr key={reg.passId}>
                          <td>
                            <span className="mono">{reg.passId}</span>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>
                              {evt ? evt.title : reg.eventId}
                            </div>
                            <div
                              style={{
                                fontSize: '0.75rem',
                                color: 'var(--text-muted)',
                              }}
                            >
                              {formatTimestamp(reg.createdAt)}
                            </div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600 }}>
                              {reg.mode === 'Team'
                                ? reg.teamName
                                : reg.primaryName}
                            </div>
                            <div
                              style={{
                                fontSize: '0.76rem',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {reg.mode === 'Team'
                                ? `Lead: ${reg.primaryName} (${reg.primaryEmail})`
                                : reg.primaryEmail}
                            </div>
                          </td>
                          <td>
                            <StatusBadge status={reg.mode} />
                          </td>
                          <td style={{ fontWeight: 600 }}>{reg.seatsBooked}</td>
                          <td style={{ fontWeight: 700 }}>
                            {formatRupees(reg.amountPaid)}
                          </td>
                          <td>
                            <StatusBadge status={reg.paymentStatus} />
                          </td>
                          <td>
                            <StatusBadge
                              status={
                                reg.checkedIn ? 'Checked-In' : 'Not Checked-In'
                              }
                            />
                            {reg.checkedInAt && (
                              <div
                                style={{
                                  fontSize: '0.72rem',
                                  color: 'var(--text-muted)',
                                  marginTop: '0.2rem',
                                }}
                              >
                                {formatTimestamp(reg.checkedInAt)}
                              </div>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => togglePaymentStatus(reg.passId)}
                            >
                              {reg.paymentStatus === 'Paid'
                                ? 'Mark Pending'
                                : 'Mark Paid'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <CreateEventModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={(evt) => setRecentCreatedEvent(evt)}
      />
    </div>
  );
}
