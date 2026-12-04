import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { INITIAL_EVENTS, INITIAL_REGISTRATIONS } from '../data/seedData';
import { generateEventId, generatePassId } from '../utils/helpers';

const STORAGE_KEYS = {
  EVENTS: 'eventpass_hq_events_v1',
  REGISTRATIONS: 'eventpass_hq_registrations_v1',
  ROLE: 'eventpass_hq_role_v1',
};

const PlatformContext = createContext(null);

function loadFromStorage(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export function PlatformProvider({ children }) {
  const [events, setEvents] = useState(() =>
    loadFromStorage(STORAGE_KEYS.EVENTS, INITIAL_EVENTS)
  );
  const [registrations, setRegistrations] = useState(() =>
    loadFromStorage(STORAGE_KEYS.REGISTRATIONS, INITIAL_REGISTRATIONS)
  );
  const [activeRole, setActiveRole] = useState(() =>
    loadFromStorage(STORAGE_KEYS.ROLE, 'attendee')
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.EVENTS, JSON.stringify(events));
    } catch {
      // Ignore storage quota errors
    }
  }, [events]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.REGISTRATIONS,
        JSON.stringify(registrations)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [registrations]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.ROLE, JSON.stringify(activeRole));
    } catch {
      // Ignore storage quota errors
    }
  }, [activeRole]);

  const eventsById = useMemo(() => {
    return events.reduce((acc, evt) => {
      acc[evt.id] = evt;
      return acc;
    }, {});
  }, [events]);

  const seatsUsedByEvent = useMemo(() => {
    const counts = {};
    for (const reg of registrations) {
      counts[reg.eventId] = (counts[reg.eventId] || 0) + (reg.seatsBooked || 1);
    }
    return counts;
  }, [registrations]);

  const getRemainingSeats = (eventId) => {
    const evt = eventsById[eventId];
    if (!evt) return 0;
    const used = seatsUsedByEvent[eventId] || 0;
    return Math.max(0, evt.capacity - used);
  };

  const createEvent = (payload) => {
    const newEvent = {
      id: generateEventId(events),
      title: payload.title.trim(),
      category: payload.category,
      date: payload.date,
      time: payload.time || '10:00 AM',
      venue: payload.venue.trim(),
      capacity: Number(payload.capacity),
      price: Number(payload.price),
      ticketType: payload.ticketType,
      maxTeamSize: payload.ticketType === 'Solo' ? 1 : Number(payload.maxTeamSize),
      description: payload.description.trim(),
    };
    setEvents((prev) => [newEvent, ...prev]);
    return newEvent;
  };

  const registerForEvent = ({
    eventId,
    mode,
    teamName,
    primaryName,
    primaryEmail,
    phone,
    members,
    paymentStatus,
  }) => {
    const evt = eventsById[eventId];
    if (!evt) {
      return { ok: false, error: 'Selected event could not be found.' };
    }

    const remaining = getRemainingSeats(eventId);
    if (remaining <= 0) {
      return {
        ok: false,
        error: 'Capacity Full: No seats remain for this event.',
      };
    }

    const normalizedMembers =
      mode === 'Team'
        ? members.map((m) => ({
            name: m.name.trim(),
            email: m.email.trim().toLowerCase(),
          }))
        : [{ name: primaryName.trim(), email: primaryEmail.trim().toLowerCase() }];

    const seatsNeeded = normalizedMembers.length;
    if (seatsNeeded > remaining) {
      return {
        ok: false,
        error: `Only ${remaining} seat${remaining === 1 ? '' : 's'} remaining, but your registration requires ${seatsNeeded} seat${seatsNeeded === 1 ? '' : 's'}.`,
      };
    }

    // Check duplicate emails within the submitted team itself
    const submittedEmails = normalizedMembers.map((m) => m.email);
    if (new Set(submittedEmails).size !== submittedEmails.length) {
      return {
        ok: false,
        error: 'Duplicate email addresses found within your team member list.',
      };
    }

    // Check duplicate registration for the same event/email
    const existingForEvent = registrations.filter((r) => r.eventId === eventId);
    const registeredEmails = new Set();
    for (const reg of existingForEvent) {
      registeredEmails.add(reg.primaryEmail.toLowerCase());
      for (const member of reg.members || []) {
        registeredEmails.add(member.email.toLowerCase());
      }
    }

    const duplicateEmail = submittedEmails.find((email) =>
      registeredEmails.has(email)
    );
    if (duplicateEmail) {
      return {
        ok: false,
        error: `Duplicate registration blocked: ${duplicateEmail} is already registered for "${evt.title}".`,
      };
    }

    const passId = generatePassId(registrations);
    const resolvedPayment = evt.price === 0 ? 'Paid' : paymentStatus;

    const newRegistration = {
      passId,
      eventId,
      mode,
      teamName: mode === 'Team' ? teamName.trim() : '',
      primaryName: primaryName.trim(),
      primaryEmail: primaryEmail.trim().toLowerCase(),
      phone: phone.trim(),
      members: normalizedMembers,
      seatsBooked: seatsNeeded,
      amountPaid: evt.price,
      paymentStatus: resolvedPayment,
      checkedIn: false,
      checkedInAt: null,
      createdAt: new Date().toISOString(),
    };

    setRegistrations((prev) => [newRegistration, ...prev]);
    return { ok: true, registration: newRegistration };
  };

  const togglePaymentStatus = (passId) => {
    setRegistrations((prev) =>
      prev.map((reg) => {
        if (reg.passId !== passId) return reg;
        return {
          ...reg,
          paymentStatus: reg.paymentStatus === 'Paid' ? 'Pending' : 'Paid',
        };
      })
    );
  };

  const markPassPaid = (passId) => {
    setRegistrations((prev) =>
      prev.map((reg) =>
        reg.passId === passId ? { ...reg, paymentStatus: 'Paid' } : reg
      )
    );
  };

  const checkInPass = (passId, { confirmPayment = false } = {}) => {
    const target = registrations.find(
      (r) => r.passId.toUpperCase() === passId.trim().toUpperCase()
    );
    if (!target) {
      return { ok: false, error: 'Pass ID not found in event registry.' };
    }
    if (target.checkedIn) {
      return {
        ok: false,
        error: 'Duplicate check-in prevented: Pass is already checked in.',
        registration: target,
      };
    }

    const timestamp = new Date().toISOString();
    const updated = {
      ...target,
      paymentStatus: confirmPayment ? 'Paid' : target.paymentStatus,
      checkedIn: true,
      checkedInAt: timestamp,
    };

    setRegistrations((prev) =>
      prev.map((reg) => (reg.passId === target.passId ? updated : reg))
    );

    return { ok: true, registration: updated };
  };

  const resetDemoData = () => {
    setEvents(INITIAL_EVENTS);
    setRegistrations(INITIAL_REGISTRATIONS);
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.EVENTS,
        JSON.stringify(INITIAL_EVENTS)
      );
      window.localStorage.setItem(
        STORAGE_KEYS.REGISTRATIONS,
        JSON.stringify(INITIAL_REGISTRATIONS)
      );
    } catch {
      // Ignore storage errors
    }
  };

  const value = {
    events,
    eventsById,
    registrations,
    activeRole,
    setActiveRole,
    seatsUsedByEvent,
    getRemainingSeats,
    createEvent,
    registerForEvent,
    togglePaymentStatus,
    markPassPaid,
    checkInPass,
    resetDemoData,
  };

  return (
    <PlatformContext.Provider value={value}>{children}</PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) {
    throw new Error('usePlatform must be used within a PlatformProvider');
  }
  return ctx;
}
