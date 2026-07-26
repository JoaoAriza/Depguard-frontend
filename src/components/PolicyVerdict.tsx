import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getScanPolicyDecision } from '../api/resources';
import { extractErrorMessage } from '../api/errors';
import type { PolicyDecision } from '../api/types';

/**
 * Veredito da política para o scan selecionado. O backend já expunha
 * {@code GET /scans/{id}/policy-decision} (o mesmo veredito que bloqueia um PR),
 * mas sem UI: quem olhava um scan no dashboard não sabia se ele passa na
 * política do projeto. Aqui mostra passa/bloqueia + os motivos.
 */
/**
 * @param refreshKey muda quando a triagem do scan muda — o veredito desconta
 *   FALSE_POSITIVE/ACCEPTED_RISK, então precisa re-avaliar após uma triagem.
 */
export function PolicyVerdict({
  scanId,
  projectId,
  refreshKey = 0,
}: {
  scanId: string;
  projectId: string;
  refreshKey?: number;
}) {
  const [decision, setDecision] = useState<PolicyDecision | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setDecision(null);
    setError(null);
    getScanPolicyDecision(scanId)
      .then((d) => {
        if (active) setDecision(d);
      })
      .catch((err) => {
        if (active) setError(extractErrorMessage(err, 'Não foi possível avaliar a política.'));
      });
    return () => {
      active = false;
    };
  }, [scanId, refreshKey]);

  return (
    <div className="card">
      <div className="row-between">
        <div className="row">
          {error ? (
            <span className="badge status-neutral">
              <span aria-hidden="true">•</span>Política
            </span>
          ) : !decision ? (
            <span className="badge status-neutral">
              <span aria-hidden="true">•</span>Avaliando…
            </span>
          ) : decision.blocking ? (
            <span className="badge status-critical">
              <span aria-hidden="true">✕</span>Bloqueia
            </span>
          ) : (
            <span className="badge status-good">
              <span aria-hidden="true">✓</span>Passa
            </span>
          )}
          <strong>Veredito da política</strong>
        </div>
        <Link to={`/projects/${projectId}/policy`}>Ajustar política →</Link>
      </div>

      {error ? (
        <p className="error-text" style={{ marginTop: 8 }}>
          {error}
        </p>
      ) : !decision ? (
        <p className="muted" style={{ marginTop: 8 }}>
          Avaliando…
        </p>
      ) : decision.blocking ? (
        <ul style={{ margin: '8px 0 0', paddingLeft: 20 }}>
          {decision.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      ) : (
        <p className="muted" style={{ marginTop: 8 }}>
          Nenhuma regra da política disparou (triagem já descontada).
        </p>
      )}
    </div>
  );
}
