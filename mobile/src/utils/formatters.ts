import {HandoverType} from '../types/models';

export function formatActivityTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const startOfDate = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ).getTime();
  const dayDiff = Math.round((startOfToday - startOfDate) / 86_400_000);

  const timeStr = date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (dayDiff === 0) {
    return `Today · ${timeStr}`;
  }
  if (dayDiff === 1) {
    return `Yesterday · ${timeStr}`;
  }

  const dateStr = date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
  return `${dateStr} · ${timeStr}`;
}

const HANDOVER_TYPE_LABELS: Record<HandoverType, string> = {
  DIRECT: 'Direct Pickup',
  NGO_COLLECTION: 'NGO Collection',
  VOLUNTEER_DELIVERY: 'Volunteer Delivery',
};

export function formatHandoverType(type: HandoverType): string {
  return HANDOVER_TYPE_LABELS[type] ?? type.replace(/_/g, ' ');
}

