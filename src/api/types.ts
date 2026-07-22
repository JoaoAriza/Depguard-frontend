export type Role = 'OWNER' | 'ADMIN' | 'MEMBER';
export type Engine = 'DEPENDENCIES' | 'SECRETS';
export type ProjectProvider = 'GITHUB' | 'GITLAB' | 'LOCAL';
export type ScanStatus = 'QUEUED' | 'RUNNING' | 'DONE' | 'FAILED';
export type FindingType = 'DEPENDENCY_VULN' | 'SECRET';
export type Severity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
export type TriageStatus = 'OPEN' | 'FALSE_POSITIVE' | 'ACCEPTED_RISK' | 'FIXED';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  organizationId: string;
}

export interface AuthResponse {
  token: string;
  user: UserDto;
}

export interface ProjectDto {
  id: string;
  name: string;
  repoUrl: string | null;
  provider: ProjectProvider;
  defaultBranch: string | null;
  createdAt: string;
}

export interface ScanStatusDto {
  id: string;
  status: ScanStatus;
  partial: boolean;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  /** JSON serializado: { components, vulnFindings, secretFindings, durationMillis } */
  summary: string | null;
}

export interface FindingDto {
  id: string;
  type: FindingType;
  severity: Severity | null;
  fingerprint: string;
  /** VulnFinding ou SecretFinding do core, conforme `type` */
  detail: Record<string, unknown>;
  triageStatus: TriageStatus;
  triageNote: string | null;
  triageAssigneeId: string | null;
  triageAssigneeName: string | null;
}

export interface UserSummaryDto {
  id: string;
  name: string;
  email: string;
}

/**
 * Condições de fail do projeto (o que bloqueia um PR). Campos ausentes herdam
 * o default do servidor; `null` explícito desliga a regra.
 */
export interface PolicyRules {
  failOnSecrets?: boolean;
  failOnSeverity?: Severity | null;
  failOnKev?: boolean;
  failOnEpssAbove?: number | null;
  deniedLicenses?: string[];
  verifySecrets?: boolean;
}

export interface PolicyDto {
  id: string | null;
  rules: PolicyRules;
}

export interface ApiErrorBody {
  status: number;
  error: string;
  timestamp?: string;
}
