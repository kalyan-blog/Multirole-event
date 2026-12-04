import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  Search,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  formatEventDate,
  formatRupees,
  getTicketModeLabel,
} from '../utils/helpers';
import { StatusBadge } from './StatusBadge';

export function EventList({ onSelectEvent, mode = 'attendee' }) {
  const { events, seatsUsedByEvent, getRemainingSeats } = usePlatform();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [ticketFilter, setTicketFilter] = useState('All');

  const categories = useMemo(() => {
    const set = new Set(events.map((e) => e.category));
    return ['All', ...Array.from(set)];
  }, [events]);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return events.filter((evt) => {
      const matchesQuery =
        !q ||
        evt.title.toLowerCase().includes(q) ||
        evt.venue.toLowerCase().includes(q) ||
        evt.category.toLowerCase().includes(q);
      const matchesCat =
        categoryFilter === 'All' || evt.category === categoryFilter;
      const matchesTicket =
        ticketFilter === 'All' ||
        evt.ticketType === ticketFilter ||
        (ticketFilter !== 'All' && evt.ticketType === 'Both');
      return matchesQuery && matchesCat && matchesTicket;
    });
  }, [events, searchQuery, categoryFilter, ticketFilter]);

  return (
    <section aria-label="Upcoming Events">
      <div className="filter-bar">
        <div className="search-input-wrap">
          <Search size={16} className="search-input-icon" />
          <input
            type="search"
            className="input input-with-icon"
            placeholder="Search workshops, hackathons, venues..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search events"
          />
        </div>

        <select
          className="select select-inline"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'All' ? 'All Categories' : cat}
            </option>
          ))}
        </select>

        <select
          className="select select-inline"
          value={ticketFilter}
          onChange={(e) => setTicketFilter(e.target.value)}
          aria-label="Filter by ticket mode"
        >
          <option value="All">All Modes</option>
          <option value="Solo">Solo Eligible</option>
          <option value="Team">Team Eligible</option>
        </select>
      </div>

      {filteredEvents.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon">
            <Sparkles size={24} />
          </div>
          <h3>No matching events found</h3>
          <p>Try clearing your search or switching category filters.</p>
        </div>
      ) : (
        <div className="events-grid">
          {filteredEvents.map((evt) => {
            const used = seatsUsedByEvent[evt.id] || 0;
            const remaining = getRemainingSeats(evt.id);
            const isFull = remaining === 0;
            const pct = Math.min(100, Math.round((used / evt.capacity) * 100));
            const isLow = !isFull && remaining <= Math.max(3, evt.capacity * 0.2);

            return (
              <article key={evt.id} className="card event-card">
                <div className="event-card-top">
                  <div className="event-badges">
                    <span className="badge badge-neutral">{evt.category}</span>
                    <span className="badge badge-brand">
                      <Users size={12} />
                      {getTicketModeLabel(evt)}
                    </span>
                    {isFull && <StatusBadge status="Capacity Full" />}
                  </div>
                  <div className="event-price">{formatRupees(evt.price)}</div>
                </div>

                <h3 className="event-title">{evt.title}</h3>
                <p className="event-desc">{evt.description}</p>

                <div className="event-meta">
                  <div className="event-meta-row">
                    <Calendar size={14} />
                    <span>{formatEventDate(evt.date)}</span>
                    <Clock size={14} style={{ marginLeft: '0.5rem' }} />
                    <span>{evt.time}</span>
                  </div>
                  <div className="event-meta-row">
                    <MapPin size={14} />
                    <span>{evt.venue}</span>
                  </div>
                </div>

                <div className="capacity-block">
                  <div className="capacity-header">
                    <span>
                      {used} / {evt.capacity} seats filled
                    </span>
                    <span
                      style={{
                        color: isFull
                          ? 'var(--status-full-text)'
                          : isLow
                          ? 'var(--status-pending-text)'
                          : 'var(--status-paid-text)',
                      }}
                    >
                      {isFull ? '0 seats left' : `${remaining} seats remaining`}
                    </span>
                  </div>
                  <div className="progress-track">
                    <div
                      className={`progress-fill ${
                        isFull ? 'full' : isLow ? 'low' : ''
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="event-card-footer">
                  <span className="mono" style={{ color: 'var(--text-muted)' }}>
                    {evt.id}
                  </span>

                  {mode === 'attendee' ? (
                    <button
                      type="button"
                      className={`btn ${isFull ? 'btn-secondary' : 'btn-primary'} btn-sm`}
                      disabled={isFull}
                      onClick={() => onSelectEvent?.(evt)}
                    >
                      {isFull ? (
                        'Sold Out / Full'
                      ) : (
                        <>
                          <span>Register Now</span>
                          <ArrowRight size={14} />
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="badge badge-neutral">
                      {pct}% Booked
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
