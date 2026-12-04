import React from 'react';
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
  AlertTriangle,
  Users,
  User,
} from 'lucide-react';

export function StatusBadge({ status }) {
  switch (status) {
    case 'Paid':
      return (
        <span className="badge badge-paid">
          <CheckCircle2 size={13} />
          Paid
        </span>
      );
    case 'Pending':
      return (
        <span className="badge badge-pending">
          <Clock size={13} />
          Pending
        </span>
      );
    case 'Checked-In':
      return (
        <span className="badge badge-checked">
          <ShieldCheck size={13} />
          Checked-In
        </span>
      );
    case 'Not Checked-In':
      return (
        <span className="badge badge-neutral">
          <Clock size={13} />
          Not Checked-In
        </span>
      );
    case 'Capacity Full':
      return (
        <span className="badge badge-full">
          <AlertTriangle size={13} />
          Capacity Full
        </span>
      );
    case 'Team':
      return (
        <span className="badge badge-brand">
          <Users size={13} />
          Team
        </span>
      );
    case 'Solo':
      return (
        <span className="badge badge-neutral">
          <User size={13} />
          Solo
        </span>
      );
    default:
      return <span className="badge badge-neutral">{status}</span>;
  }
}
