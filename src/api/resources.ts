import { api } from './client';
import type {
  Engine,
  FindingDto,
  FindingType,
  MonitorAlertDto,
  MonitorRecheckDto,
  PolicyDecision,
  PolicyDto,
  PolicyRules,
  ProjectDto,
  ProjectProvider,
  ScanStatusDto,
  Severity,
  TriageStatus,
  UserSummaryDto,
} from './types';

export async function listProjects(): Promise<ProjectDto[]> {
  const { data } = await api.get<ProjectDto[]>('/projects');
  return data;
}

/** Não há GET /projects/{id} no backend; resolve pela lista da org. */
export async function getProject(projectId: string): Promise<ProjectDto | null> {
  const projects = await listProjects();
  return projects.find((p) => p.id === projectId) ?? null;
}

export interface CreateProjectInput {
  name: string;
  repoUrl?: string;
  provider: ProjectProvider;
  defaultBranch?: string;
}

export async function createProject(input: CreateProjectInput): Promise<ProjectDto> {
  const { data } = await api.post<ProjectDto>('/projects', input);
  return data;
}

export interface SubmitScanInput {
  repoPath: string;
  engines?: Engine[];
}

export async function submitScan(projectId: string, input: SubmitScanInput): Promise<{ scanId: string }> {
  const { data } = await api.post<{ scanId: string }>(`/projects/${projectId}/scans`, input);
  return data;
}

export async function getScanStatus(scanId: string): Promise<ScanStatusDto> {
  const { data } = await api.get<ScanStatusDto>(`/scans/${scanId}`);
  return data;
}

/**
 * Veredito da política para o scan — o mesmo que bloqueia (ou não) um PR, já
 * aplicando o filtro de triagem (FALSE_POSITIVE/ACCEPTED_RISK não contam).
 */
export async function getScanPolicyDecision(scanId: string): Promise<PolicyDecision> {
  const { data } = await api.get<PolicyDecision>(`/scans/${scanId}/policy-decision`);
  return data;
}

export async function listProjectScans(projectId: string): Promise<ScanStatusDto[]> {
  const { data } = await api.get<ScanStatusDto[]>(`/projects/${projectId}/scans`);
  return data;
}

export interface FindingFilters {
  type?: FindingType;
  severity?: Severity;
  status?: TriageStatus;
}

export async function listScanFindings(scanId: string, filters: FindingFilters = {}): Promise<FindingDto[]> {
  const { data } = await api.get<FindingDto[]>(`/scans/${scanId}/findings`, { params: filters });
  return data;
}

export async function listProjectFindings(projectId: string): Promise<FindingDto[]> {
  const { data } = await api.get<FindingDto[]>(`/projects/${projectId}/findings`);
  return data;
}

export interface TriageInput {
  status: TriageStatus;
  note?: string | null;
  assigneeId?: string | null;
}

export async function triageFinding(projectId: string, fingerprint: string, input: TriageInput): Promise<void> {
  await api.post(`/projects/${projectId}/findings/${fingerprint}/triage`, input);
}

export async function listOrgUsers(): Promise<UserSummaryDto[]> {
  const { data } = await api.get<UserSummaryDto[]>('/users');
  return data;
}

export async function downloadScanPdf(scanId: string): Promise<Blob> {
  const { data } = await api.get(`/scans/${scanId}/report.pdf`, { responseType: 'blob' });
  return data;
}

export async function listMonitorAlerts(projectId: string): Promise<MonitorAlertDto[]> {
  const { data } = await api.get<MonitorAlertDto[]>(`/projects/${projectId}/monitor/alerts`);
  return data;
}

export async function recheckMonitor(projectId: string): Promise<MonitorRecheckDto> {
  const { data } = await api.post<MonitorRecheckDto>(`/projects/${projectId}/monitor/recheck`, {});
  return data;
}

/** Define (string) ou limpa (null) o webhook de notificação de CVE-novo do projeto. */
export async function updateNotificationWebhook(
  projectId: string,
  webhookUrl: string | null,
): Promise<ProjectDto> {
  const { data } = await api.put<ProjectDto>(`/projects/${projectId}/notifications`, { webhookUrl });
  return data;
}

export async function getPolicy(projectId: string): Promise<PolicyDto> {
  const { data } = await api.get<PolicyDto>(`/projects/${projectId}/policy`);
  return data;
}

export async function updatePolicy(projectId: string, rules: PolicyRules): Promise<PolicyDto> {
  const { data } = await api.put<PolicyDto>(`/projects/${projectId}/policy`, { rules });
  return data;
}
