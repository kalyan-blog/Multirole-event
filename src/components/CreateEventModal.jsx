import React, { useState } from 'react';
import { X, PlusCircle, AlertCircle } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';

const INITIAL_FORM = {
  title: '',
  category: 'Workshop',
  date: '2026-12-30',
  time: '10:00 AM',
  venue: '',
  capacity: '30',
  price: '299',
  ticketType: 'Solo',
  maxTeamSize: '4',
  description: '',
};

export function CreateEventModal({ isOpen, onClose, onCreated }) {
  const { createEvent } = usePlatform();
  const [form, setForm] = useState(INITIAL_FORM);
  const [errors, setErrors] = useState({});

  if (!isOpen) return null;

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validate = () => {
    const next = {};
    if (!form.title.trim() || form.title.trim().length < 4) {
      next.title = 'Enter an event title (at least 4 characters).';
    }
    if (!form.date) {
      next.date = 'Select an event date.';
    }
    if (!form.venue.trim()) {
      next.venue = 'Enter the event venue or hall.';
    }
    const cap = Number(form.capacity);
    if (!Number.isInteger(cap) || cap < 1 || cap > 5000) {
      next.capacity = 'Capacity must be a whole number between 1 and 5000.';
    }
    const price = Number(form.price);
    if (Number.isNaN(price) || price < 0) {
      next.price = 'Ticket price must be ₹0 or greater.';
    }
    if (form.ticketType !== 'Solo') {
      const maxTeam = Number(form.maxTeamSize);
      if (!Number.isInteger(maxTeam) || maxTeam < 2 || maxTeam > 10) {
        next.maxTeamSize = 'Max team size must be between 2 and 10.';
      } else if (cap < maxTeam) {
        next.maxTeamSize = 'Max team size cannot exceed total event capacity.';
      }
    }
    if (!form.description.trim() || form.description.trim().length < 10) {
      next.description = 'Add a short description (at least 10 characters).';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    const created = createEvent(form);
    setForm(INITIAL_FORM);
    setErrors({});
    onCreated?.(created);
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-event-title"
    >
      <div className="modal-panel">
        <div className="modal-header">
          <div>
            <h2 id="create-event-title" className="modal-title">
              Create New Event
            </h2>
            <p className="section-subtitle">
              Publish a new campus workshop, hackathon, or tech fest event.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {Object.keys(errors).length > 0 && (
          <div className="alert alert-error">
            <AlertCircle size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
            <span>Please fix the highlighted fields before publishing.</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-grid">
            <div className="form-field full-span">
              <label htmlFor="evt-title" className="form-label">
                Event Title *
              </label>
              <input
                id="evt-title"
                type="text"
                className="input"
                placeholder="e.g., Campus DevOps & Docker Sprint"
                value={form.title}
                onChange={(e) => updateField('title', e.target.value)}
              />
              {errors.title && <span className="form-error">{errors.title}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="evt-category" className="form-label">
                Category *
              </label>
              <select
                id="evt-category"
                className="select"
                value={form.category}
                onChange={(e) => updateField('category', e.target.value)}
              >
                <option value="Workshop">Workshop</option>
                <option value="Hackathon">Hackathon</option>
                <option value="Tech Fest">Tech Fest</option>
                <option value="Competition">Competition</option>
                <option value="Seminar">Seminar</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="evt-venue" className="form-label">
                Venue *
              </label>
              <input
                id="evt-venue"
                type="text"
                className="input"
                placeholder="e.g., Auditorium B"
                value={form.venue}
                onChange={(e) => updateField('venue', e.target.value)}
              />
              {errors.venue && <span className="form-error">{errors.venue}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="evt-date" className="form-label">
                Date *
              </label>
              <input
                id="evt-date"
                type="date"
                className="input"
                value={form.date}
                onChange={(e) => updateField('date', e.target.value)}
              />
              {errors.date && <span className="form-error">{errors.date}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="evt-time" className="form-label">
                Start Time
              </label>
              <input
                id="evt-time"
                type="text"
                className="input"
                placeholder="e.g., 10:00 AM"
                value={form.time}
                onChange={(e) => updateField('time', e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="evt-capacity" className="form-label">
                Total Seat Capacity *
              </label>
              <input
                id="evt-capacity"
                type="number"
                min="1"
                max="5000"
                className="input"
                value={form.capacity}
                onChange={(e) => updateField('capacity', e.target.value)}
              />
              {errors.capacity && (
                <span className="form-error">{errors.capacity}</span>
              )}
            </div>

            <div className="form-field">
              <label htmlFor="evt-price" className="form-label">
                Ticket Price (₹ INR) *
              </label>
              <input
                id="evt-price"
                type="number"
                min="0"
                step="1"
                className="input"
                value={form.price}
                onChange={(e) => updateField('price', e.target.value)}
              />
              {errors.price && <span className="form-error">{errors.price}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="evt-ticket-type" className="form-label">
                Ticket Type *
              </label>
              <select
                id="evt-ticket-type"
                className="select"
                value={form.ticketType}
                onChange={(e) => updateField('ticketType', e.target.value)}
              >
                <option value="Solo">Solo Only</option>
                <option value="Team">Team Only</option>
                <option value="Both">Solo &amp; Team</option>
              </select>
            </div>

            {form.ticketType !== 'Solo' && (
              <div className="form-field">
                <label htmlFor="evt-max-team" className="form-label">
                  Max Team Size *
                </label>
                <input
                  id="evt-max-team"
                  type="number"
                  min="2"
                  max="10"
                  className="input"
                  value={form.maxTeamSize}
                  onChange={(e) => updateField('maxTeamSize', e.target.value)}
                />
                {errors.maxTeamSize && (
                  <span className="form-error">{errors.maxTeamSize}</span>
                )}
              </div>
            )}

            <div className="form-field full-span">
              <label htmlFor="evt-desc" className="form-label">
                Event Description *
              </label>
              <textarea
                id="evt-desc"
                rows={3}
                className="textarea"
                placeholder="Describe prerequisites, schedule highlights, and what attendees should bring..."
                value={form.description}
                onChange={(e) => updateField('description', e.target.value)}
              />
              {errors.description && (
                <span className="form-error">{errors.description}</span>
              )}
            </div>
          </div>

          <div
            style={{
              display: 'flex',
              justifyContent: 'flex-end',
              gap: '0.65rem',
              marginTop: '1.25rem',
            }}
          >
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              <PlusCircle size={16} />
              <span>Publish Event</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
