import { useCallback, useEffect, useMemo, useState } from 'react';
import { listMonitorAlerts, recheckMonitor, updateNotificationWebhook } from '../api/resources';
import { extractErrorMessage } from '../api/errors';
import type { MonitorAlertDto, Severity } from '../api/types';
import { KevBadge, MonitorAlertStatusBadge, SeverityBadge } from './Badges';

const SEVERITY_RANK: Record<Severity, number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3, INFO: 4 };

/**
 * Ordena por relevância (não por data): abertos antes de resolvidos, depois por
 * severidade e, empatando, por EPSS — a mesma priorização por exploração que é o
 * diferencial do DepGuard (§2.4). O backend já devolve por detectedAt desc; aqui
 * reordena pro que exige ação primeiro.
 */
function byRelevance(a: MonitorAlertDto, b: MonitorAlertDto): number {
  if (a.status !== b.status) return a.status === 'OPEN' ? -1 : 1;
  const sa = a.severity ? SEVERITY_RANK[a.severity] : 5;
  const sb = b.severity ? SEVERITY_RANK[b.severity] : 5;
  if (sa !== sb) return sa - sb;
  return (b.epssScore ?? 0) - (a.epssScore ?? 0);
}

export function MonitorSection({
  projectId,
  initialWebhookUrl,
}: {
  projectId: string;
  initialWebhookUrl: string | null;
}) {
  const [alerts, setAlerts] = useState<MonitorAlertDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rechecking, setRechecking] = useState(false);
  const [recheckMsg, setRecheckMsg] = useState<string | null>(null);
  const [webhookUrl, setWebhookUrl] = useState('');
  const [savedWebhook, setSavedWebhook] = useState('');
  const [savingWebhook, setSavingWebhook] = useState(false);

  // Prefill do webhook chega assíncrono (o projeto é carregado à parte); sincroniza quando chega.
  useEffect(() => {
    setWebhookUrl(initialWebhookUrl ?? '');
    setSavedWebhook(initialWebhookUrl ?? '');
  }, [initialWebhookUrl]);

  const refresh = useCallback(async () => {
    try {
      setAlerts(await listMonitorAlerts(projectId));
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível carregar os alertas.'));
    }
  }, [projectId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const sorted = useMemo(() => [...(alerts ?? [])].sort(byRelevance), [alerts]);
  const openCount = useMemo(() => (alerts ?? []).filter((a) => a.status === 'OPEN').length, [alerts]);

  async function handleRecheck() {
    setRechecking(true);
    setError(null);
    setRecheckMsg(null);
    try {
      const r = await recheckMonitor(projectId);
      setRecheckMsg(
        `Re-check concluído: ${r.newAlertCount} novo(s), ${r.resolvedCount} resolvido(s) — ` +
          `${r.currentVulnCount} vulnerabilidade(s) em ${r.componentsChecked} dependência(s).`,
      );
      await refresh();
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível re-checar. O projeto tem algum scan concluído?'));
    } finally {
      setRechecking(false);
    }
  }

  async function handleSaveWebhook() {
    setSavingWebhook(true);
    setError(null);
    try {
      const updated = await updateNotificationWebhook(projectId, webhookUrl.trim() || null);
      const val = updated.notificationWebhookUrl ?? '';
      setWebhookUrl(val);
      setSavedWebhook(val);
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível salvar o webhook.'));
    } finally {
      setSavingWebhook(false);
    }
  }

  return (
    <section style={{ marginTop: 24 }}>
      <div className="row-between">
        <h2>Monitoramento contínuo</h2>
        <button type="button" onClick={handleRecheck} disabled={rechecking}>
          {rechecking ? 'Re-checando…' : 'Re-checar agora'}
        </button>
      </div>
      <p className="muted">
        Re-consulta o OSV sobre as dependências já shipadas (do último scan concluído) e alerta quando um CVE novo
        aparece numa dep já em produção. Roda automático 1x/dia; use o botão para forçar agora.
      </p>
      {recheckMsg && <p className="muted">{recheckMsg}</p>}

      <div className="card">
        <label>
          Webhook de notificação (opcional)
          <input
            value={webhookUrl}
            onChange={(e) => setWebhookUrl(e.target.value)}
            placeholder="https://exemplo.com/webhook — recebe POST JSON dos alertas novos"
          />
        </label>
        <div className="row">
          <button
            type="button"
            className="secondary"
            onClick={handleSaveWebhook}
            disabled={savingWebhook || webhookUrl.trim() === savedWebhook.trim()}
          >
            {savingWebhook ? 'Salvando…' : 'Salvar webhook'}
          </button>
          <span className="muted">{savedWebhook ? `Ativo: ${savedWebhook}` : 'Nenhum webhook configurado.'}</span>
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}

      {alerts === null ? (
        <p className="muted" style={{ marginTop: 16 }}>
          Carregando alertas…
        </p>
      ) : alerts.length === 0 ? (
        <p className="muted" style={{ marginTop: 16 }}>
          Nenhum alerta. Rode um re-check ou aguarde a varredura diária.
        </p>
      ) : (
        <>
          <p className="muted" style={{ marginTop: 16 }}>
            {openCount} aberto(s) de {alerts.length} alerta(s).
          </p>
          <div className="card" style={{ padding: 0 }}>
            <table>
              <thead>
                <tr>
                  <th>Severidade</th>
                  <th>CVE / dependência</th>
                  <th>Prioridade</th>
                  <th>Status</th>
                  <th>Detectado</th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <SeverityBadge severity={a.severity} />
                    </td>
                    <td>
                      <strong>{a.affectedPurl}</strong>
                      <div className="muted">
                        {a.cve ?? a.osvId}
                        {a.fixedVersion ? ` — corrigido em ${a.fixedVersion}` : ''}
                      </div>
                    </td>
                    <td>
                      <div className="row">
                        {a.kevListed && <KevBadge />}
                        {a.epssScore != null && (
                          <span className="muted">EPSS {(a.epssScore * 100).toFixed(1)}%</span>
                        )}
                        {!a.kevListed && a.epssScore == null && <span className="muted">—</span>}
                      </div>
                    </td>
                    <td>
                      <MonitorAlertStatusBadge status={a.status} />
                    </td>
                    <td className="muted">{new Date(a.detectedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
