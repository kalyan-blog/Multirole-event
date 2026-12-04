import React, { useEffect, useMemo, useState } from 'react';
import {
  QrCode,
  Search,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Users,
  User,
  ScanLine,
  Clock,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  formatEventDate,
  formatRupees,
  formatTimestamp,
} from '../utils/helpers';
import { StatusBadge } from './StatusBadge';

export function VolunteerCheckIn({ preselectedPassId }) {
  const { registrations, eventsById, checkInPass } = usePlatform();

  const [scanInput, setScanInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPassId, setSelectedPassId] = useState(
    preselectedPassId || registrations[0]?.passId || ''
  );
  const [scanFeedback, setScanFeedback] = useState(null);

  useEffect(() => {
    if (preselectedPassId) {
      setSelectedPassId(preselectedPassId);
      setScanInput(preselectedPassId);
      setScanFeedback(null);
    }
  }, [preselectedPassId]);

  const selectedPass = useMemo(() => {
    if (!selectedPassId) return null;
    return (
      registrations.find(
        (r) => r.passId.toUpperCase() === selectedPassId.trim().toUpperCase()
      ) || null
    );
  }, [registrations, selectedPassId]);

  const lookupResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return registrations;
    return registrations.filter((reg) => {
      const memberMatch = (reg.members || []).some(
        (m) =>
          m.name.toLowerCase().includes(q) || m.email.toLowerCase().includes(q)
      );
      return (
        reg.passId.toLowerCase().includes(q) ||
        reg.primaryName.toLowerCase().includes(q) ||
        reg.primaryEmail.toLowerCase().includes(q) ||
        (reg.teamName && reg.teamName.toLowerCase().includes(q)) ||
        memberMatch
      );
    });
  }, [registrations, searchQuery]);

  const recentCheckIns = useMemo(() => {
    return registrations
      .filter((r) => r.checkedIn)
      .sort(
        (a, b) =>
          new Date(b.checkedInAt || 0).getTime() -
          new Date(a.checkedInAt || 0).getTime()
      );
  }, [registrations]);

  const triggerScan = (rawPassId) => {
    const cleaned = rawPassId.trim();
    if (!cleaned) return;
    setScanInput(cleaned);
    setSelectedPassId(cleaned);
    setScanFeedback(null);
  };

  const handleScanSubmit = (e) => {
    e.preventDefault();
    triggerScan(scanInput);
  };

  const handleCheckIn = ({ confirmPayment = false } = {}) => {
    if (!selectedPass) return;
    const result = checkInPass(selectedPass.passId, { confirmPayment });
    if (result.ok) {
      setScanFeedback({
        type: 'success',
        message: `${result.registration.passId} checked in successfully at ${formatTimestamp(
          result.registration.checkedInAt
        )}.`,
      });
    } else {
      setScanFeedback({
        type: 'error',
        message: result.error,
      });
    }
  };

  // Pick illustrative passes for quick simulation
  const sampleUncheckedPaid = registrations.find(
    (r) => r.paymentStatus === 'Paid' && !r.checkedIn
  );
  const samplePending = registrations.find(
    (r) => r.paymentStatus === 'Pending' && !r.checkedIn
  );
  const sampleCheckedIn = registrations.find((r) => r.checkedIn);

  const selectedEvent = selectedPass ? eventsById[selectedPass.eventId] : null;

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="section-title">Gate Volunteer Check-In Console</h1>
          <p className="section-subtitle">
            Scan QR Pass IDs, look up attendees or teams, verify payment status,
            and prevent duplicate entries.
          </p>
        </div>
        <div className="badge badge-checked" style={{ padding: '0.45rem 0.85rem' }}>
          <ShieldCheck size={15} />
          <span>
            {recentCheckIns.length} / {registrations.length} Checked-In
          </span>
        </div>
      </div>

      <div className="volunteer-layout">
        {/* Left Column: Scanner + Search Lookup */}
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <section className="card scanner-box" aria-label="QR Pass Scanner">
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                marginBottom: '0.85rem',
              }}
            >
              <QrCode size={18} color="var(--brand-primary)" />
              <h2 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
                QR / Pass ID Scanner
              </h2>
            </div>

            <div className="scanner-reticle">
              <ScanLine
                size={32}
                color="var(--brand-primary)"
                style={{ marginBottom: '0.45rem' }}
              />
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>
                Ready to Scan Pass
              </div>
              <div
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--text-secondary)',
                  marginTop: '0.15rem',
                }}
              >
                Enter a Pass ID below or trigger a simulated QR scan
              </div>

              <form
                onSubmit={handleScanSubmit}
                style={{
                  display: 'flex',
                  gap: '0.5rem',
                  marginTop: '0.9rem',
                }}
              >
                <input
                  type="text"
                  className="input mono"
                  placeholder="e.g., PASS-EVT-1041"
                  value={scanInput}
                  onChange={(e) => setScanInput(e.target.value)}
                  aria-label="Scan or enter Pass ID"
                />
                <button type="submit" className="btn btn-primary">
                  Lookup
                </button>
              </form>

              <div className="quick-scan-chips">
                <span
                  style={{
                    fontSize: '0.74rem',
                    color: 'var(--text-muted)',
                    alignSelf: 'center',
                  }}
                >
                  Simulate Scan:
                </span>
                {sampleUncheckedPaid && (
                  <button
                    type="button"
                    className="scan-chip"
                    onClick={() => triggerScan(sampleUncheckedPaid.passId)}
                  >
                    <CheckCircle2 size={12} color="#059669" />
                    {sampleUncheckedPaid.passId} (Paid)
                  </button>
                )}
                {samplePending && (
                  <button
                    type="button"
                    className="scan-chip"
                    onClick={() => triggerScan(samplePending.passId)}
                  >
                    <Clock size={12} color="#d97706" />
                    {samplePending.passId} (Pending)
                  </button>
                )}
                {sampleCheckedIn && (
                  <button
                    type="button"
                    className="scan-chip"
                    onClick={() => triggerScan(sampleCheckedIn.passId)}
                  >
                    <ShieldCheck size={12} color="#1e40af" />
                    {sampleCheckedIn.passId} (Used)
                  </button>
                )}
                <button
                  type="button"
                  className="scan-chip"
                  onClick={() => triggerScan('PASS-EVT-9999')}
                >
                  <XCircle size={12} color="#dc2626" />
                  Invalid Pass Test
                </button>
              </div>
            </div>

            <div className="search-input-wrap">
              <Search size={16} className="search-input-icon" />
              <input
                type="search"
                className="input input-with-icon"
                placeholder="Search attendee name, team name, email, or Pass ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search attendees or teams"
              />
            </div>

            <div className="lookup-list">
              {lookupResults.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '1.5rem',
                    color: 'var(--text-muted)',
                    fontSize: '0.86rem',
                  }}
                >
                  No passes matched &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                lookupResults.map((reg) => {
                  const evt = eventsById[reg.eventId];
                  const isSelected =
                    selectedPass && selectedPass.passId === reg.passId;
                  return (
                    <button
                      key={reg.passId}
                      type="button"
                      className={`lookup-item ${isSelected ? 'active' : ''}`}
                      onClick={() => triggerScan(reg.passId)}
                    >
                      <div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.45rem',
                          }}
                        >
                          <span className="mono">{reg.passId}</span>
                          <span style={{ fontWeight: 700, fontSize: '0.88rem' }}>
                            {reg.mode === 'Team'
                              ? reg.teamName
                              : reg.primaryName}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: '0.76rem',
                            color: 'var(--text-secondary)',
                            marginTop: '0.15rem',
                          }}
                        >
                          {evt ? evt.title : reg.eventId}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                        <StatusBadge status={reg.paymentStatus} />
                        <StatusBadge
                          status={
                            reg.checkedIn ? 'Checked-In' : 'Not Checked-In'
                          }
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Live Verification Result + Recent Activity */}
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <section className="card" style={{ padding: '1.35rem' }}>
            <h2
              style={{
                fontSize: '1.05rem',
                fontWeight: 700,
                marginBottom: '1rem',
              }}
            >
              Pass Verification Result
            </h2>

            {scanFeedback && (
              <div
                className={`alert ${
                  scanFeedback.type === 'success'
                    ? 'alert-success'
                    : 'alert-error'
                }`}
              >
                {scanFeedback.type === 'success' ? (
                  <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
                ) : (
                  <AlertTriangle size={18} style={{ flexShrink: 0 }} />
                )}
                <span>{scanFeedback.message}</span>
              </div>
            )}

            {!selectedPass ? (
              <div className="alert alert-error">
                <XCircle size={20} style={{ flexShrink: 0 }} />
                <div>
                  <strong>Invalid Pass ID:</strong> No registration found for{' '}
                  <span className="mono">{selectedPassId || '—'}</span>. Ask
                  the attendee to verify their Pass ID or register at the help
                  desk.
                </div>
              </div>
            ) : (
              <div>
                {/* Validity Banner */}
                {selectedPass.checkedIn ? (
                  <div className="alert alert-info">
                    <ShieldCheck size={20} style={{ flexShrink: 0 }} />
                    <div>
                      <strong>Already Checked-In:</strong> This pass was scanned
                      at {formatTimestamp(selectedPass.checkedInAt)}. Duplicate
                      check-in is blocked to prevent double entry.
                    </div>
                  </div>
                ) : selectedPass.paymentStatus === 'Pending' ? (
                  <div className="alert alert-warning">
                    <AlertTriangle size={20} style={{ flexShrink: 0 }} />
                    <div>
                      <strong>Valid Pass — Payment Pending:</strong> Collect{' '}
                      <strong>{formatRupees(selectedPass.amountPaid)}</strong>{' '}
                      at the gate before admitting, or confirm cash collection
                      below.
                    </div>
                  </div>
                ) : (
                  <div className="alert alert-success">
                    <CheckCircle2 size={20} style={{ flexShrink: 0 }} />
                    <div>
                      <strong>Valid Pass &amp; Paid:</strong> Ready for
                      immediate gate check-in.
                    </div>
                  </div>
                )}

                {/* Pass Details Card */}
                <div
                  style={{
                    border: '1px solid var(--border-color)',
                    borderRadius: 'var(--radius-md)',
                    padding: '1rem',
                    background: 'var(--bg-hover)',
                    display: 'grid',
                    gap: '0.8rem',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '0.5rem',
                    }}
                  >
                    <span
                      className="mono"
                      style={{
                        fontSize: '0.95rem',
                        color: 'var(--brand-primary)',
                      }}
                    >
                      {selectedPass.passId}
                    </span>
                    <div style={{ display: 'flex', gap: '0.4rem' }}>
                      <StatusBadge status={selectedPass.mode} />
                      <StatusBadge status={selectedPass.paymentStatus} />
                      <StatusBadge
                        status={
                          selectedPass.checkedIn
                            ? 'Checked-In'
                            : 'Not Checked-In'
                        }
                      />
                    </div>
                  </div>

                  <div>
                    <div
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                        fontWeight: 600,
                      }}
                    >
                      EVENT
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '1.02rem' }}>
                      {selectedEvent ? selectedEvent.title : selectedPass.eventId}
                    </div>
                    {selectedEvent && (
                      <div
                        style={{
                          fontSize: '0.8rem',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {formatEventDate(selectedEvent.date)} &bull;{' '}
                        {selectedEvent.time} &bull; {selectedEvent.venue}
                      </div>
                    )}
                  </div>

                  <div>
                    <div
                      style={{
                        fontSize: '0.75rem',
                        color: 'var(--text-muted)',
                        fontWeight: 600,
                      }}
                    >
                      {selectedPass.mode === 'Team'
                        ? 'TEAM & MEMBERS'
                        : 'ATTENDEE'}
                    </div>
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        fontWeight: 700,
                        marginTop: '0.15rem',
                      }}
                    >
                      {selectedPass.mode === 'Team' ? (
                        <Users size={15} />
                      ) : (
                        <User size={15} />
                      )}
                      <span>
                        {selectedPass.mode === 'Team'
                          ? `${selectedPass.teamName} — Lead: ${selectedPass.primaryName}`
                          : selectedPass.primaryName}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: '0.8rem',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      {selectedPass.primaryEmail} &bull; {selectedPass.phone}
                    </div>

                    {selectedPass.mode === 'Team' && (
                      <div className="member-chip-list">
                        {selectedPass.members.map((m) => (
                          <span key={m.email} className="member-chip">
                            {m.name} ({m.email})
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      paddingTop: '0.75rem',
                      borderTop: '1px solid var(--border-color)',
                      flexWrap: 'wrap',
                      gap: '0.65rem',
                    }}
                  >
                    <div style={{ fontSize: '0.84rem' }}>
                      Seats: <strong>{selectedPass.seatsBooked}</strong> &bull;
                      Ticket: <strong>{formatRupees(selectedPass.amountPaid)}</strong>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                      {selectedPass.checkedIn ? (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled
                        >
                          <ShieldCheck size={16} />
                          <span>Already Checked-In</span>
                        </button>
                      ) : selectedPass.paymentStatus === 'Pending' ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-success"
                            onClick={() =>
                              handleCheckIn({ confirmPayment: true })
                            }
                          >
                            <CheckCircle2 size={16} />
                            <span>
                              Collect {formatRupees(selectedPass.amountPaid)} &amp;
                              Check In
                            </span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-warning"
                            onClick={() =>
                              handleCheckIn({ confirmPayment: false })
                            }
                          >
                            <span>Check In (Keep Pending)</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-primary btn-lg"
                          onClick={() => handleCheckIn({ confirmPayment: false })}
                        >
                          <ShieldCheck size={18} />
                          <span>Check In Attendee</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="card" style={{ padding: '1.25rem' }}>
            <h3
              style={{
                fontSize: '0.95rem',
                fontWeight: 700,
                marginBottom: '0.75rem',
              }}
            >
              Recent Gate Check-Ins
            </h3>

            {recentCheckIns.length === 0 ? (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                No attendees checked in yet.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '0.55rem' }}>
                {recentCheckIns.slice(0, 6).map((reg) => {
                  const evt = eventsById[reg.eventId];
                  return (
                    <div
                      key={reg.passId}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '0.6rem 0.75rem',
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-subtle)',
                        fontSize: '0.82rem',
                        gap: '0.5rem',
                      }}
                    >
                      <div>
                        <span className="mono">{reg.passId}</span> &bull;{' '}
                        <strong>
                          {reg.mode === 'Team' ? reg.teamName : reg.primaryName}
                        </strong>
                        <div
                          style={{
                            fontSize: '0.74rem',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          {evt ? evt.title : reg.eventId}
                        </div>
                      </div>
                      <span
                        style={{
                          fontSize: '0.74rem',
                          fontWeight: 600,
                          color: 'var(--status-checked-text)',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {formatTimestamp(reg.checkedInAt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
