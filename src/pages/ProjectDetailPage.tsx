import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  downloadScanPdf,
  getProject,
  getScanStatus,
  listOrgUsers,
  listProjectScans,
  listScanFindings,
  submitScan,
  triageFinding,
} from '../api/resources';
import { extractErrorMessage } from '../api/errors';
import type { FindingDto, ProjectDto, ScanStatusDto, Severity, TriageStatus, UserSummaryDto } from '../api/types';
import { ScanStatusBadge, SeverityBadge, TriageStatusBadge } from '../components/Badges';
import { MonitorSection } from '../components/MonitorSection';
import { PolicyVerdict } from '../components/PolicyVerdict';

const POLL_MS = 2000;
const SEVERITIES: Severity[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'];

interface VulnDetail {
  osvId?: string;
  aliases?: string[];
  affectedPurl?: string;
  fixedVersion?: string | null;
}

interface SecretDetail {
  ruleId?: string;
  path?: string;
  lineStart?: number;
  maskedSample?: string;
}

export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [project, setProject] = useState<ProjectDto | null>(null);
  const [scans, setScans] = useState<ScanStatusDto[] | null>(null);
  const [selectedScanId, setSelectedScanId] = useState<string | null>(null);
  const [findings, setFindings] = useState<FindingDto[] | null>(null);
  const [typeFilter, setTypeFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [orgUsers, setOrgUsers] = useState<UserSummaryDto[]>([]);
  // Bumpado a cada triagem: o veredito da política desconta triagem, então
  // precisa re-avaliar quando um finding muda de status.
  const [policyRefresh, setPolicyRefresh] = useState(0);
  const pollTimer = useRef<number | null>(null);

  useEffect(() => {
    listOrgUsers()
      .then(setOrgUsers)
      .catch(() => {
        /* seletor de responsável só fica vazio; não é um erro que trava a página */
      });
  }, []);

  useEffect(() => {
    if (!projectId) return;
    getProject(projectId)
      .then(setProject)
      .catch(() => {
        /* nome/webhook só ficam vazios; não trava a página */
      });
  }, [projectId]);

  const refreshScans = useCallback(async () => {
    if (!projectId) return;
    try {
      const list = await listProjectScans(projectId);
      setScans(list);
      setSelectedScanId((current) => current ?? list[0]?.id ?? null);
      return list;
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível carregar os scans.'));
      return [];
    }
  }, [projectId]);

  useEffect(() => {
    refreshScans();
  }, [refreshScans]);

  // Faz polling enquanto o scan selecionado estiver QUEUED/RUNNING.
  useEffect(() => {
    if (!selectedScanId) return;
    const selected = scans?.find((s) => s.id === selectedScanId);
    if (!selected || selected.status === 'DONE' || selected.status === 'FAILED') {
      return;
    }

    pollTimer.current = window.setTimeout(async () => {
      const updated = await getScanStatus(selectedScanId);
      setScans((prev) => (prev ? prev.map((s) => (s.id === updated.id ? updated : s)) : prev));
    }, POLL_MS);

    return () => {
      if (pollTimer.current) window.clearTimeout(pollTimer.current);
    };
  }, [selectedScanId, scans]);

  const refreshFindings = useCallback(async () => {
    if (!selectedScanId) return;
    try {
      const list = await listScanFindings(selectedScanId, {
        type: (typeFilter as FindingDto['type']) || undefined,
        severity: (severityFilter as Severity) || undefined,
      });
      setFindings(list);
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível carregar os findings.'));
    }
  }, [selectedScanId, typeFilter, severityFilter]);

  useEffect(() => {
    const selected = scans?.find((s) => s.id === selectedScanId);
    if (selected?.status === 'DONE') {
      refreshFindings();
    } else {
      setFindings(selected?.status === 'FAILED' ? [] : null);
    }
  }, [selectedScanId, scans, refreshFindings]);

  const severityCounts = useMemo(() => {
    const counts: Record<Severity, number> = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0, INFO: 0 };
    for (const f of findings ?? []) {
      if (f.severity) counts[f.severity] += 1;
    }
    return counts;
  }, [findings]);

  async function handleTriage(fingerprint: string, status: TriageStatus) {
    if (!projectId) return;
    const current = findings?.find((f) => f.fingerprint === fingerprint);
    try {
      await triageFinding(projectId, fingerprint, {
        status,
        note: current?.triageNote ?? null,
        assigneeId: current?.triageAssigneeId ?? null,
      });
      setFindings((prev) =>
        prev ? prev.map((f) => (f.fingerprint === fingerprint ? { ...f, triageStatus: status } : f)) : prev,
      );
      setPolicyRefresh((n) => n + 1);
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível atualizar a triagem.'));
    }
  }

  async function handleTriageNote(fingerprint: string, note: string) {
    if (!projectId) return;
    const current = findings?.find((f) => f.fingerprint === fingerprint);
    if (!current) return;
    try {
      await triageFinding(projectId, fingerprint, {
        status: current.triageStatus,
        note: note || null,
        assigneeId: current.triageAssigneeId ?? null,
      });
      setFindings((prev) =>
        prev ? prev.map((f) => (f.fingerprint === fingerprint ? { ...f, triageNote: note || null } : f)) : prev,
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível salvar a nota.'));
    }
  }

  async function handleTriageAssignee(fingerprint: string, assigneeId: string) {
    if (!projectId) return;
    const current = findings?.find((f) => f.fingerprint === fingerprint);
    if (!current) return;
    try {
      await triageFinding(projectId, fingerprint, {
        status: current.triageStatus,
        note: current.triageNote ?? null,
        assigneeId: assigneeId || null,
      });
      const assignee = orgUsers.find((u) => u.id === assigneeId);
      setFindings((prev) =>
        prev
          ? prev.map((f) =>
              f.fingerprint === fingerprint
                ? { ...f, triageAssigneeId: assigneeId || null, triageAssigneeName: assignee?.name ?? null }
                : f,
            )
          : prev,
      );
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível atribuir o responsável.'));
    }
  }

  async function handleDownloadPdf(scanId: string) {
    try {
      const blob = await downloadScanPdf(scanId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `depguard-scan-${scanId}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível baixar o PDF.'));
    }
  }

  if (!projectId) return null;

  const selectedScan = scans?.find((s) => s.id === selectedScanId) ?? null;

  return (
    <div>
      <p className="muted">
        <Link to="/projects">← Projetos</Link>
      </p>
      <div className="row-between">
        <h1>{project?.name ?? 'Projeto'}</h1>
        <Link to={`/projects/${projectId}/policy`}>Política do projeto →</Link>
      </div>

      <div className="card">
        <TriggerScanForm
          projectId={projectId}
          onSubmitted={async (scanId) => {
            await refreshScans();
            setSelectedScanId(scanId);
          }}
        />
      </div>

      {error && <p className="error-text">{error}</p>}

      <h2 style={{ marginTop: 24 }}>Scans</h2>
      {scans === null ? (
        <p className="muted">Carregando…</p>
      ) : scans.length === 0 ? (
        <p className="muted">Nenhum scan ainda. Dispare um acima.</p>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Status</th>
                <th>Criado em</th>
                <th>Duração</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {scans.map((s) => (
                <tr key={s.id} style={{ background: s.id === selectedScanId ? 'var(--page)' : undefined }}>
                  <td>
                    <ScanStatusBadge status={s.status} />
                    {s.partial && <span className="muted"> (parcial)</span>}
                  </td>
                  <td className="muted">{s.createdAt ? new Date(s.createdAt).toLocaleString() : '—'}</td>
                  <td className="muted">{scanDuration(s)}</td>
                  <td>
                    <button type="button" className="secondary" onClick={() => setSelectedScanId(s.id)}>
                      Ver findings
                    </button>
                    {s.status === 'DONE' && (
                      <button
                        type="button"
                        className="secondary"
                        style={{ marginLeft: 8 }}
                        onClick={() => handleDownloadPdf(s.id)}
                      >
                        Baixar PDF
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selectedScan?.status === 'DONE' && (
        <>
          <h2 style={{ marginTop: 24 }}>Findings</h2>

          <PolicyVerdict scanId={selectedScan.id} projectId={projectId} refreshKey={policyRefresh} />

          <div className="stat-row" style={{ marginTop: 16 }}>
            {SEVERITIES.map((sev) => (
              <div className="stat-tile" key={sev}>
                <div className="value">{severityCounts[sev]}</div>
                <div className="label">{sev}</div>
              </div>
            ))}
          </div>

          <div className="row" style={{ marginBottom: 12 }}>
            <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
              <option value="">Todos os tipos</option>
              <option value="DEPENDENCY_VULN">Dependência vulnerável</option>
              <option value="SECRET">Segredo</option>
            </select>
            <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
              <option value="">Todas as severidades</option>
              {SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>
          </div>

          {findings === null ? (
            <p className="muted">Carregando…</p>
          ) : findings.length === 0 ? (
            <p className="muted">Nenhum finding com esse filtro.</p>
          ) : (
            <div className="card" style={{ padding: 0 }}>
              <table>
                <thead>
                  <tr>
                    <th>Severidade</th>
                    <th>Descrição</th>
                    <th>Triagem</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {findings.map((f) => (
                    <FindingRow
                      key={f.id}
                      finding={f}
                      orgUsers={orgUsers}
                      onTriage={handleTriage}
                      onNoteSave={handleTriageNote}
                      onAssigneeChange={handleTriageAssignee}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {selectedScan?.status === 'FAILED' && <p className="error-text">Esse scan falhou.</p>}

      <MonitorSection projectId={projectId} initialWebhookUrl={project?.notificationWebhookUrl ?? null} />
    </div>
  );
}

function scanDuration(s: ScanStatusDto): string {
  if (!s.startedAt || !s.finishedAt) return '—';
  const ms = new Date(s.finishedAt).getTime() - new Date(s.startedAt).getTime();
  return `${(ms / 1000).toFixed(1)}s`;
}

function FindingRow({
  finding,
  orgUsers,
  onTriage,
  onNoteSave,
  onAssigneeChange,
}: {
  finding: FindingDto;
  orgUsers: UserSummaryDto[];
  onTriage: (fingerprint: string, status: TriageStatus) => void;
  onNoteSave: (fingerprint: string, note: string) => void;
  onAssigneeChange: (fingerprint: string, assigneeId: string) => void;
}) {
  return (
    <tr>
      <td>
        <SeverityBadge severity={finding.severity} />
      </td>
      <td>
        <FindingDescription finding={finding} />
      </td>
      <td>
        <TriageStatusBadge status={finding.triageStatus} />
        {finding.triageAssigneeName && <div className="muted">→ {finding.triageAssigneeName}</div>}
      </td>
      <td>
        <select
          value={finding.triageStatus}
          onChange={(e) => onTriage(finding.fingerprint, e.target.value as TriageStatus)}
        >
          <option value="OPEN">Aberto</option>
          <option value="FALSE_POSITIVE">Falso positivo</option>
          <option value="ACCEPTED_RISK">Risco aceito</option>
          <option value="FIXED">Corrigido</option>
        </select>
        <select
          value={finding.triageAssigneeId ?? ''}
          onChange={(e) => onAssigneeChange(finding.fingerprint, e.target.value)}
          style={{ marginTop: 4, display: 'block', width: '100%' }}
        >
          <option value="">— Ninguém —</option>
          {orgUsers.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <input
          type="text"
          defaultValue={finding.triageNote ?? ''}
          placeholder="Nota (opcional)"
          onBlur={(e) => {
            if (e.target.value !== (finding.triageNote ?? '')) {
              onNoteSave(finding.fingerprint, e.target.value);
            }
          }}
          style={{ marginTop: 4, display: 'block', width: '100%' }}
        />
      </td>
    </tr>
  );
}

function FindingDescription({ finding }: { finding: FindingDto }) {
  if (finding.type === 'DEPENDENCY_VULN') {
    const d = finding.detail as VulnDetail;
    const id = d.aliases?.[0] ?? d.osvId ?? '—';
    return (
      <span>
        <strong>{d.affectedPurl}</strong> — {id}
        {d.fixedVersion && <span className="muted"> (corrigido em {d.fixedVersion})</span>}
      </span>
    );
  }
  const d = finding.detail as SecretDetail;
  return (
    <span>
      Segredo detectado ({d.ruleId}) em <code>{d.path}:{d.lineStart}</code> — {d.maskedSample}
    </span>
  );
}

function TriggerScanForm({
  projectId,
  onSubmitted,
}: {
  projectId: string;
  onSubmitted: (scanId: string) => void;
}) {
  const [repoPath, setRepoPath] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { scanId } = await submitScan(projectId, { repoPath });
      onSubmitted(scanId);
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível disparar o scan.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>Disparar scan</h2>
      <label>
        Caminho do repositório (no servidor)
        <input
          value={repoPath}
          onChange={(e) => setRepoPath(e.target.value)}
          placeholder="C:/caminho/para/o/repo"
          required
        />
      </label>
      {error && <p className="error-text">{error}</p>}
      <button type="submit" disabled={loading}>
        {loading ? 'Enviando…' : 'Escanear'}
      </button>
    </form>
  );
}
