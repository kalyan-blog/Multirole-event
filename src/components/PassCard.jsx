import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Calendar,
  MapPin,
  Users,
  User,
  CreditCard,
  QrCode,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  formatEventDate,
  formatRupees,
  formatTimestamp,
} from '../utils/helpers';
import { StatusBadge } from './StatusBadge';

export function PassCard({ registration, onSimulateGateScan }) {
  const { eventsById, markPassPaid } = usePlatform();
  const event = eventsById[registration.eventId];

  const qrPayload = JSON.stringify({
    passId: registration.passId,
    eventId: registration.eventId,
    mode: registration.mode,
    team: registration.teamName || undefined,
  });

  return (
    <article className="card pass-card">
      <div className="pass-card-banner">
        <div>
          <div style={{ fontSize: '0.72rem', opacity: 0.8, fontWeight: 600 }}>
            {event ? event.category.toUpperCase() : 'EVENT PASS'} &bull;{' '}
            {registration.mode.toUpperCase()} ENTRY
          </div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginTop: '0.2rem' }}>
            {event ? event.title : registration.eventId}
          </h3>
        </div>
        <span className="pass-id-chip">{registration.passId}</span>
      </div>

      <div className="pass-card-body">
        <div style={{ display: 'grid', gap: '0.6rem' }}>
          <div>
            <div
              style={{
                fontSize: '0.74rem',
                fontWeight: 600,
                color: 'var(--text-muted)',
                textTransform: 'uppercase',
              }}
            >
              {registration.mode === 'Team' ? 'Team & Lead' : 'Attendee'}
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
              {registration.mode === 'Team' ? (
                <Users size={15} />
              ) : (
                <User size={15} />
              )}
              <span>
                {registration.mode === 'Team'
                  ? `${registration.teamName} (${registration.primaryName})`
                  : registration.primaryName}
              </span>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              {registration.primaryEmail}
            </div>
          </div>

          {registration.mode === 'Team' && registration.members?.length > 0 && (
            <div>
              <div
                style={{
                  fontSize: '0.74rem',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                }}
              >
                Team Roster ({registration.seatsBooked} seats)
              </div>
              <div className="member-chip-list">
                {registration.members.map((m) => (
                  <span key={m.email} className="member-chip">
                    {m.name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {event && (
            <div
              style={{
                display: 'grid',
                gap: '0.3rem',
                fontSize: '0.8rem',
                color: 'var(--text-secondary)',
                marginTop: '0.25rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Calendar size={13} />
                <span>
                  {formatEventDate(event.date)} &bull; {event.time}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <MapPin size={13} />
                <span>{event.venue}</span>
              </div>
            </div>
          )}
        </div>

        <div className="pass-qr-box">
          <QRCodeSVG
            value={qrPayload}
            size={108}
            level="M"
            includeMargin={false}
          />
          <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            SCAN AT GATE
          </span>
        </div>
      </div>

      <hr className="pass-divider" />

      <div className="pass-card-footer">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
          <StatusBadge status={registration.paymentStatus} />
          <StatusBadge
            status={registration.checkedIn ? 'Checked-In' : 'Not Checked-In'}
          />
          <span
            style={{
              fontSize: '0.8rem',
              fontWeight: 700,
              color: 'var(--text-primary)',
              marginLeft: '0.2rem',
            }}
          >
            {formatRupees(registration.amountPaid)}
          </span>
        </div>

        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          {registration.paymentStatus === 'Pending' && (
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={() => markPassPaid(registration.passId)}
            >
              <CreditCard size={14} />
              Pay {formatRupees(registration.amountPaid)}
            </button>
          )}
          {onSimulateGateScan && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onSimulateGateScan(registration.passId)}
            >
              <QrCode size={14} />
              Verify at Gate
            </button>
          )}
        </div>

        {registration.checkedIn && registration.checkedInAt && (
          <div
            style={{
              width: '100%',
              fontSize: '0.76rem',
              color: 'var(--status-checked-text)',
              fontWeight: 600,
            }}
          >
            Checked in on {formatTimestamp(registration.checkedInAt)}
          </div>
        )}
      </div>
    </article>
  );
}
