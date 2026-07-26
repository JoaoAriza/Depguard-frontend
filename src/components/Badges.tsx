import type { MonitorAlertStatus, ScanStatus, Severity, TriageStatus } from '../api/types';

type StatusRole = 'good' | 'warning' | 'serious' | 'critical' | 'neutral';

/**
 * Ícone + rótulo, nunca só cor (dataviz skill: "status color never carries
 * meaning alone"). Papéis de status são reservados — não usar como paleta
 * categórica genérica.
 */
const ROLE_GLYPH: Record<StatusRole, string> = {
  good: '✓',
  warning: '!',
  serious: '▲',
  critical: '✕',
  neutral: '•',
};

function Badge({ role, label }: { role: StatusRole; label: string }) {
  return (
    <span className={`badge status-${role}`}>
      <span aria-hidden="true">{ROLE_GLYPH[role]}</span>
      {label}
    </span>
  );
}

const SEVERITY_ROLE: Record<Severity, StatusRole> = {
  CRITICAL: 'critical',
  HIGH: 'serious',
  MEDIUM: 'warning',
  LOW: 'neutral',
  INFO: 'neutral',
};

export function SeverityBadge({ severity }: { severity: Severity | null }) {
  if (!severity) {
    return <Badge role="neutral" label="—" />;
  }
  return <Badge role={SEVERITY_ROLE[severity]} label={severity} />;
}

const SCAN_STATUS_ROLE: Record<ScanStatus, StatusRole> = {
  QUEUED: 'neutral',
  RUNNING: 'neutral',
  DONE: 'good',
  FAILED: 'critical',
};

const SCAN_STATUS_LABEL: Record<ScanStatus, string> = {
  QUEUED: 'Na fila',
  RUNNING: 'Rodando',
  DONE: 'Concluído',
  FAILED: 'Falhou',
};

export function ScanStatusBadge({ status }: { status: ScanStatus }) {
  return <Badge role={SCAN_STATUS_ROLE[status]} label={SCAN_STATUS_LABEL[status]} />;
}

const TRIAGE_ROLE: Record<TriageStatus, StatusRole> = {
  OPEN: 'neutral',
  FALSE_POSITIVE: 'neutral',
  ACCEPTED_RISK: 'warning',
  FIXED: 'good',
};

const TRIAGE_LABEL: Record<TriageStatus, string> = {
  OPEN: 'Aberto',
  FALSE_POSITIVE: 'Falso positivo',
  ACCEPTED_RISK: 'Risco aceito',
  FIXED: 'Corrigido',
};

export function TriageStatusBadge({ status }: { status: TriageStatus }) {
  return <Badge role={TRIAGE_ROLE[status]} label={TRIAGE_LABEL[status]} />;
}

const MONITOR_ALERT_ROLE: Record<MonitorAlertStatus, StatusRole> = {
  OPEN: 'serious',
  RESOLVED: 'good',
};

const MONITOR_ALERT_LABEL: Record<MonitorAlertStatus, string> = {
  OPEN: 'Aberto',
  RESOLVED: 'Resolvido',
};

export function MonitorAlertStatusBadge({ status }: { status: MonitorAlertStatus }) {
  return <Badge role={MONITOR_ALERT_ROLE[status]} label={MONITOR_ALERT_LABEL[status]} />;
}

/** CISA KEV: explorado ativamente — o sinal de prioridade mais forte do DepGuard. */
export function KevBadge() {
  return <Badge role="critical" label="KEV" />;
}
