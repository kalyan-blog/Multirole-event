import React, { useState } from 'react';
import { Calendar, Ticket, CheckCircle2, Sparkles } from 'lucide-react';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { Navbar } from './components/Navbar';
import { EventList } from './components/EventList';
import { RegistrationForm } from './components/RegistrationForm';
import { PassCard } from './components/PassCard';
import { OrganizerDashboard } from './components/OrganizerDashboard';
import { VolunteerCheckIn } from './components/VolunteerCheckIn';

function AttendeeWorkspace({ onVerifyAtGate }) {
  const { registrations } = usePlatform();
  const [attendeeTab, setAttendeeTab] = useState('discover');
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [latestPass, setLatestPass] = useState(null);

  const handleRegistrationSuccess = (reg) => {
    setSelectedEvent(null);
    setLatestPass(reg);
    setAttendeeTab('passes');
  };

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="section-title">
            {attendeeTab === 'discover'
              ? 'Discover Campus Events'
              : 'My Event Passes'}
          </h1>
          <p className="section-subtitle">
            {attendeeTab === 'discover'
              ? 'Browse upcoming workshops, hackathons, and tech fests. Register solo or as a squad.'
              : 'Present your QR pass at the venue gate for instant verification.'}
          </p>
        </div>

        <div className="subnav-pills">
          <button
            type="button"
            className={`subnav-pill ${
              attendeeTab === 'discover' ? 'active' : ''
            }`}
            onClick={() => setAttendeeTab('discover')}
          >
            <Calendar size={15} />
            <span>Explore Events</span>
          </button>
          <button
            type="button"
            className={`subnav-pill ${attendeeTab === 'passes' ? 'active' : ''}`}
            onClick={() => setAttendeeTab('passes')}
          >
            <Ticket size={15} />
            <span>My Passes</span>
            <span className="pill-count">{registrations.length}</span>
          </button>
        </div>
      </div>

      {latestPass && attendeeTab === 'passes' && (
        <div className="alert alert-success">
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <div style={{ flex: 1 }}>
            Pass <span className="mono">{latestPass.passId}</span> generated!
            Show the QR code below at the gate, or click{' '}
            <strong>Verify at Gate</strong> to test check-in as a Gate
            Volunteer.
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setLatestPass(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      {attendeeTab === 'discover' ? (
        <EventList
          mode="attendee"
          onSelectEvent={(evt) => setSelectedEvent(evt)}
        />
      ) : registrations.length === 0 ? (
        <div className="card empty-state">
          <div className="empty-state-icon">
            <Sparkles size={24} />
          </div>
          <h3>No event passes yet</h3>
          <p style={{ marginBottom: '1rem' }}>
            Register for an upcoming event to generate your QR entry pass.
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setAttendeeTab('discover')}
          >
            Browse Events
          </button>
        </div>
      ) : (
        <div className="passes-grid">
          {registrations.map((reg) => (
            <PassCard
              key={reg.passId}
              registration={reg}
              onSimulateGateScan={onVerifyAtGate}
            />
          ))}
        </div>
      )}

      <RegistrationForm
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onSuccess={handleRegistrationSuccess}
      />
    </div>
  );
}

function AppContent() {
  const { activeRole, setActiveRole } = usePlatform();
  const [gatePassId, setGatePassId] = useState('');

  const handleVerifyAtGate = (passId) => {
    setGatePassId(passId);
    setActiveRole('volunteer');
  };

  return (
    <div className="app-shell">
      <Navbar />
      <main className="main-content">
        {activeRole === 'attendee' && (
          <AttendeeWorkspace onVerifyAtGate={handleVerifyAtGate} />
        )}
        {activeRole === 'organizer' && <OrganizerDashboard />}
        {activeRole === 'volunteer' && (
          <VolunteerCheckIn preselectedPassId={gatePassId} />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <PlatformProvider>
      <AppContent />
    </PlatformProvider>
  );
}
