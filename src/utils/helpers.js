export function formatRupees(amount) {
  const num = Number(amount) || 0;
  if (num === 0) return 'Free (₹0)';
  return `₹${num.toLocaleString('en-IN')}`;
}

export function formatEventDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTimestamp(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function generatePassId(existingRegistrations = []) {
  const used = new Set(existingRegistrations.map((r) => r.passId));
  let counter = 1049 + existingRegistrations.length;
  let candidate = `PASS-EVT-${counter}`;
  while (used.has(candidate)) {
    counter += 1;
    candidate = `PASS-EVT-${counter}`;
  }
  return candidate;
}

export function generateEventId(existingEvents = []) {
  const used = new Set(existingEvents.map((e) => e.id));
  let counter = 107 + existingEvents.length;
  let candidate = `EVT-${counter}`;
  while (used.has(candidate)) {
    counter += 1;
    candidate = `EVT-${counter}`;
  }
  return candidate;
}

export function getTicketModeLabel(event) {
  if (!event) return 'Solo';
  if (event.ticketType === 'Team') {
    return `Team (Max ${event.maxTeamSize})`;
  }
  if (event.ticketType === 'Both') {
    return `Solo / Team (Max ${event.maxTeamSize})`;
  }
  return 'Solo';
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadRegistrationsCsv(registrations, eventsById, filename = 'event-registrations.csv') {
  const headers = [
    'Pass ID',
    'Event ID',
    'Event Title',
    'Mode',
    'Team Name',
    'Primary Attendee',
    'Primary Email',
    'Phone',
    'Members',
    'Seats Booked',
    'Ticket Amount (INR)',
    'Payment Status',
    'Check-In Status',
    'Checked-In Timestamp',
    'Registered At',
  ];

  const rows = registrations.map((reg) => {
    const evt = eventsById[reg.eventId];
    const memberSummary = (reg.members || [])
      .map((m) => `${m.name} <${m.email}>`)
      .join('; ');

    return [
      reg.passId,
      reg.eventId,
      evt ? evt.title : 'Unknown Event',
      reg.mode,
      reg.teamName || '-',
      reg.primaryName,
      reg.primaryEmail,
      reg.phone || '-',
      memberSummary,
      reg.seatsBooked,
      reg.amountPaid,
      reg.paymentStatus,
      reg.checkedIn ? 'Checked-In' : 'Not Checked-In',
      reg.checkedInAt ? formatTimestamp(reg.checkedInAt) : '-',
      formatTimestamp(reg.createdAt),
    ];
  });

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
