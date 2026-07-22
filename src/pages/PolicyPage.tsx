import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPolicy, updatePolicy } from '../api/resources';
import { extractErrorMessage } from '../api/errors';
import type { PolicyRules, Severity } from '../api/types';

const SEVERITIES: Severity[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'];

/**
 * Defaults do servidor (PolicyRules.defaults() no core). O GET devolve as
 * rules cruas — `{}` quando não há policy —, então mesclamos aqui pra mostrar
 * o que está DE FATO em vigor, não campos em branco.
 */
const DEFAULTS: Required<PolicyRules> = {
  failOnSecrets: true,
  failOnSeverity: 'HIGH',
  failOnKev: false,
  failOnEpssAbove: null,
  deniedLicenses: [],
  verifySecrets: false,
};

export function PolicyPage() {
  const { projectId } = useParams<{ projectId: string }>();

  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [failOnSecrets, setFailOnSecrets] = useState(DEFAULTS.failOnSecrets);
  const [failOnSeverity, setFailOnSeverity] = useState<string>(DEFAULTS.failOnSeverity ?? '');
  const [failOnKev, setFailOnKev] = useState(DEFAULTS.failOnKev);
  const [failOnEpssAbove, setFailOnEpssAbove] = useState('');
  const [deniedLicenses, setDeniedLicenses] = useState('');
  const [verifySecrets, setVerifySecrets] = useState(DEFAULTS.verifySecrets);

  useEffect(() => {
    if (!projectId) return;
    getPolicy(projectId)
      .then((dto) => {
        const r = { ...DEFAULTS, ...dto.rules };
        setFailOnSecrets(r.failOnSecrets);
        setFailOnSeverity(r.failOnSeverity ?? '');
        setFailOnKev(r.failOnKev);
        setFailOnEpssAbove(r.failOnEpssAbove == null ? '' : String(r.failOnEpssAbove));
        setDeniedLicenses((r.deniedLicenses ?? []).join(', '));
        setVerifySecrets(r.verifySecrets);
        setLoaded(true);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Não foi possível carregar a política.')));
  }, [projectId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!projectId) return;
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const rules: PolicyRules = {
        failOnSecrets,
        // vazio no select = não bloquear por severidade (null explícito)
        failOnSeverity: failOnSeverity ? (failOnSeverity as Severity) : null,
        failOnKev,
        failOnEpssAbove: failOnEpssAbove.trim() === '' ? null : Number(failOnEpssAbove),
        deniedLicenses: deniedLicenses
          .split(/[,\n]/)
          .map((s) => s.trim())
          .filter((s) => s.length > 0),
        verifySecrets,
      };
      await updatePolicy(projectId, rules);
      setSaved(true);
    } catch (err) {
      // O servidor devolve 400 com mensagem clara (ex.: EPSS fora de 0–1).
      setError(extractErrorMessage(err, 'Não foi possível salvar a política.'));
    } finally {
      setSaving(false);
    }
  }

  if (!projectId) return null;

  const checkboxStyle = { flexDirection: 'row' as const, alignItems: 'center', gap: 8 };

  return (
    <div>
      <p className="muted">
        <Link to={`/projects/${projectId}`}>← Projeto</Link>
      </p>
      <h1>Política do projeto</h1>
      <p className="muted" style={{ marginTop: -8, marginBottom: 16 }}>
        Define o que bloqueia o merge de um PR. Sem política configurada, valem os defaults
        (qualquer segredo, ou vulnerabilidade CRITICAL/HIGH).
      </p>

      {!loaded && !error ? (
        <p className="muted">Carregando…</p>
      ) : (
        <div className="card">
          <form onSubmit={handleSubmit}>
            <label style={checkboxStyle}>
              <input
                type="checkbox"
                checked={failOnSecrets}
                onChange={(e) => setFailOnSecrets(e.target.checked)}
              />
              Bloquear se houver qualquer segredo
            </label>

            <label>
              Bloquear vulnerabilidades a partir da severidade
              <select value={failOnSeverity} onChange={(e) => setFailOnSeverity(e.target.value)}>
                <option value="">Não bloquear por severidade</option>
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s} ou acima
                  </option>
                ))}
              </select>
            </label>

            <label style={checkboxStyle}>
              <input type="checkbox" checked={failOnKev} onChange={(e) => setFailOnKev(e.target.checked)} />
              Bloquear vulnerabilidades no catálogo CISA KEV (exploração conhecida)
            </label>

            <label>
              Bloquear vulnerabilidades com EPSS acima de
              <input
                type="number"
                min="0"
                max="1"
                step="0.01"
                placeholder="0–1 (vazio = desligado)"
                value={failOnEpssAbove}
                onChange={(e) => setFailOnEpssAbove(e.target.value)}
              />
            </label>

            <label>
              <span>Licenças de risco (bloqueiam o merge; separe por vírgula, curinga com *)</span>
              <input
                type="text"
                placeholder="ex.: GPL-*, AGPL-*"
                value={deniedLicenses}
                onChange={(e) => setDeniedLicenses(e.target.value)}
              />
            </label>

            <label style={checkboxStyle}>
              <input
                type="checkbox"
                checked={verifySecrets}
                onChange={(e) => setVerifySecrets(e.target.checked)}
              />
              Verificar ao vivo se segredos são credenciais ativas (envia o valor pro provedor legítimo)
            </label>

            {error && <p className="error-text">{error}</p>}
            {saved && <p className="muted">Política salva.</p>}
            <button type="submit" disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar política'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
