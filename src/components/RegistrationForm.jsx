import React, { useEffect, useState } from 'react';
import {
  X,
  User,
  Users,
  Plus,
  Trash2,
  AlertTriangle,
  CreditCard,
  Clock,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { formatEventDate, formatRupees } from '../utils/helpers';
import { StatusBadge } from './StatusBadge';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegistrationForm({ event, onClose, onSuccess }) {
  const { getRemainingSeats, registerForEvent } = usePlatform();

  const defaultMode = event?.ticketType === 'Team' ? 'Team' : 'Solo';
  const [mode, setMode] = useState(defaultMode);
  const [teamName, setTeamName] = useState('');
  const [primaryName, setPrimaryName] = useState('');
  const [primaryEmail, setPrimaryEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [extraMembers, setExtraMembers] = useState([{ name: '', email: '' }]);
  const [paymentStatus, setPaymentStatus] = useState('Paid');
  const [submitError, setSubmitError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    if (!event) return;
    setMode(event.ticketType === 'Team' ? 'Team' : 'Solo');
    setTeamName('');
    setPrimaryName('');
    setPrimaryEmail('');
    setPhone('');
    setExtraMembers([{ name: '', email: '' }]);
    setPaymentStatus(event.price === 0 ? 'Paid' : 'Paid');
    setSubmitError('');
    setFieldErrors({});
  }, [event]);

  if (!event) return null;

  const remainingSeats = getRemainingSeats(event.id);
  const isFull = remainingSeats <= 0;
  const canSwitchMode = event.ticketType === 'Both';
  const maxExtraMembers = Math.max(0, (event.maxTeamSize || 1) - 1);

  const handleAddMember = () => {
    if (extraMembers.length >= maxExtraMembers) return;
    setExtraMembers((prev) => [...prev, { name: '', email: '' }]);
  };

  const handleRemoveMember = (idx) => {
    if (extraMembers.length <= 1) return;
    setExtraMembers((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateExtraMember = (idx, key, value) => {
    setExtraMembers((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [key]: value } : m))
    );
  };

  const validate = () => {
    const errs = {};
    if (!primaryName.trim()) {
      errs.primaryName =
        mode === 'Team' ? 'Team lead name is required.' : 'Full name is required.';
    }
    if (!EMAIL_RE.test(primaryEmail.trim())) {
      errs.primaryEmail = 'Enter a valid email address.';
    }
    if (!phone.trim() || phone.trim().length < 7) {
      errs.phone = 'Enter a valid contact number.';
    }

    if (mode === 'Team') {
      if (!teamName.trim()) {
        errs.teamName = 'Team name is required.';
      }
      extraMembers.forEach((member, idx) => {
        if (!member.name.trim()) {
          errs[`memberName_${idx}`] = 'Member name required.';
        }
        if (!EMAIL_RE.test(member.email.trim())) {
          errs[`memberEmail_${idx}`] = 'Valid email required.';
        }
      });
    }

    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitError('');
    if (isFull) {
      setSubmitError('This event has reached full capacity.');
      return;
    }
    if (!validate()) return;

    const allMembers =
      mode === 'Team'
        ? [{ name: primaryName, email: primaryEmail }, ...extraMembers]
        : [{ name: primaryName, email: primaryEmail }];

    const result = registerForEvent({
      eventId: event.id,
      mode,
      teamName,
      primaryName,
      primaryEmail,
      phone,
      members: allMembers,
      paymentStatus,
    });

    if (!result.ok) {
      setSubmitError(result.error);
      return;
    }

    onSuccess?.(result.registration);
  };

  const seatsRequested = mode === 'Team' ? 1 + extraMembers.length : 1;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reg-modal-title"
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '0.4rem' }}>
              <span className="badge badge-neutral">{event.category}</span>
              {isFull ? (
                <StatusBadge status="Capacity Full" />
              ) : (
                <span className="badge badge-paid">
                  {remainingSeats} seats left
                </span>
              )}
            </div>
            <h2 id="reg-modal-title" className="modal-title">
              Register: {event.title}
            </h2>
            <p className="section-subtitle">
              {formatEventDate(event.date)} at {event.time} &bull; {event.venue} &bull;{' '}
              <strong>{formatRupees(event.price)}</strong>
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close registration modal"
          >
            <X size={18} />
          </button>
        </div>

        {isFull && (
          <div className="alert alert-error">
            <AlertTriangle size={18} style={{ flexShrink: 0 }} />
            <div>
              <strong>Registration Closed:</strong> Remaining capacity for this
              event is 0. Please choose another upcoming event.
            </div>
          </div>
        )}

        {submitError && (
          <div className="alert alert-error">
            <AlertTriangle size={18} style={{ flexShrink: 0 }} />
            <div>{submitError}</div>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-field" style={{ marginBottom: '1rem' }}>
            <span className="form-label">Registration Mode</span>
            <div className="mode-toggle">
              <button
                type="button"
                className={`mode-option ${mode === 'Solo' ? 'selected' : ''}`}
                disabled={!canSwitchMode && event.ticketType !== 'Solo'}
                onClick={() => setMode('Solo')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                  <User size={15} />
                  Solo Pass
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                  {event.ticketType === 'Team' ? 'Not available (Team event)' : '1 seat / individual entry'}
                </div>
              </button>

              <button
                type="button"
                className={`mode-option ${mode === 'Team' ? 'selected' : ''}`}
                disabled={!canSwitchMode && event.ticketType !== 'Team'}
                onClick={() => setMode('Team')}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                  <Users size={15} />
                  Team Pass
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                  {event.ticketType === 'Solo'
                    ? 'Not available (Solo event)'
                    : `2–${event.maxTeamSize} members`}
                </div>
              </button>
            </div>
          </div>

          <div className="form-grid">
            {mode === 'Team' && (
              <div className="form-field full-span">
                <label htmlFor="reg-team-name" className="form-label">
                  Team Name *
                </label>
                <input
                  id="reg-team-name"
                  type="text"
                  className="input"
                  placeholder="e.g., Quantum Coders"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                />
                {fieldErrors.teamName && (
                  <span className="form-error">{fieldErrors.teamName}</span>
                )}
              </div>
            )}

            <div className="form-field">
              <label htmlFor="reg-primary-name" className="form-label">
                {mode === 'Team' ? 'Team Lead Name *' : 'Full Name *'}
              </label>
              <input
                id="reg-primary-name"
                type="text"
                className="input"
                placeholder="e.g., Priya Nair"
                value={primaryName}
                onChange={(e) => setPrimaryName(e.target.value)}
              />
              {fieldErrors.primaryName && (
                <span className="form-error">{fieldErrors.primaryName}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="reg-primary-email" className="form-label">
                {mode === 'Team' ? 'Team Lead Email *' : 'Email Address *'}
              </label>
              <input
                id="reg-primary-email"
                type="email"
                className="input"
                placeholder="priya@campus.edu"
                value={primaryEmail}
                onChange={(e) => setPrimaryEmail(e.target.value)}
              />
              {fieldErrors.primaryEmail && (
                <span className="form-error">{fieldErrors.primaryEmail}</span>
              )}
            </div>

            <div className="form-field full-span">
              <label htmlFor="reg-phone" className="form-label">
                Phone Number *
              </label>
              <input
                id="reg-phone"
                type="tel"
                className="input"
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
              {fieldErrors.phone && (
                <span className="form-error">{fieldErrors.phone}</span>
              )}
            </div>
          </div>

          {mode === 'Team' && (
            <div style={{ marginTop: '1rem' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '0.6rem',
                }}
              >
                <span className="form-label">
                  Team Members ({1 + extraMembers.length} / {event.maxTeamSize} seats)
                </span>
                {extraMembers.length < maxExtraMembers && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleAddMember}
                  >
                    <Plus size={14} />
                    Add Member
                  </button>
                )}
              </div>

              <div style={{ display: 'grid', gap: '0.65rem' }}>
                {extraMembers.map((member, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr 1fr auto',
                      gap: '0.5rem',
                      alignItems: 'start',
                    }}
                  >
                    <div>
                      <input
                        type="text"
                        className="input"
                        placeholder={`Member ${idx + 2} Name`}
                        value={member.name}
                        onChange={(e) =>
                          updateExtraMember(idx, 'name', e.target.value)
                        }
                      />
                      {fieldErrors[`memberName_${idx}`] && (
                        <span className="form-error">
                          {fieldErrors[`memberName_${idx}`]}
                        </span>
                      )}
                    </div>
                    <div>
                      <input
                        type="email"
                        className="input"
                        placeholder={`Member ${idx + 2} Email`}
                        value={member.email}
                        onChange={(e) =>
                          updateExtraMember(idx, 'email', e.target.value)
                        }
                      />
                      {fieldErrors[`memberEmail_${idx}`] && (
                        <span className="form-error">
                          {fieldErrors[`memberEmail_${idx}`]}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={extraMembers.length <= 1}
                      onClick={() => handleRemoveMember(idx)}
                      title="Remove member"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {event.price > 0 && (
            <div style={{ marginTop: '1.15rem' }}>
              <span className="form-label" style={{ display: 'block', marginBottom: '0.45rem' }}>
                Simulated Payment Option ({formatRupees(event.price)})
              </span>
              <div className="mode-toggle">
                <button
                  type="button"
                  className={`mode-option ${
                    paymentStatus === 'Paid' ? 'selected' : ''
                  }`}
                  onClick={() => setPaymentStatus('Paid')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                    <CreditCard size={15} />
                    Pay Now (Simulated)
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Pass issued with Paid badge
                  </div>
                </button>
                <button
                  type="button"
                  className={`mode-option ${
                    paymentStatus === 'Pending' ? 'selected' : ''
                  }`}
                  onClick={() => setPaymentStatus('Pending')}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
                    <Clock size={15} />
                    Pay Later / At Gate
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Pass issued as Pending
                  </div>
                </button>
              </div>
            </div>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              marginTop: '1.35rem',
              paddingTop: '1rem',
              borderTop: '1px solid var(--border-color)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Booking <strong>{seatsRequested}</strong> seat
              {seatsRequested > 1 ? 's' : ''} &bull; Total:{' '}
              <strong>{formatRupees(event.price)}</strong>
            </div>
            <div style={{ display: 'flex', gap: '0.6rem' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={isFull}
              >
                Generate Event Pass
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
