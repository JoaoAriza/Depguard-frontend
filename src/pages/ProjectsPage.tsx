import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { createProject, listProjects } from '../api/resources';
import { extractErrorMessage } from '../api/errors';
import type { ProjectDto, ProjectProvider } from '../api/types';

export function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectDto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  async function refresh() {
    try {
      setProjects(await listProjects());
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível carregar os projetos.'));
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div>
      <div className="row-between">
        <h1>Projetos</h1>
        <button type="button" onClick={() => setShowForm((v) => !v)}>
          {showForm ? 'Cancelar' : 'Novo projeto'}
        </button>
      </div>

      {showForm && (
        <div className="card">
          <CreateProjectForm
            onCreated={() => {
              setShowForm(false);
              refresh();
            }}
          />
        </div>
      )}

      {error && <p className="error-text">{error}</p>}

      {projects === null ? (
        <p className="muted">Carregando…</p>
      ) : projects.length === 0 ? (
        <p className="muted">Nenhum projeto ainda. Crie o primeiro acima.</p>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <table>
            <thead>
              <tr>
                <th>Nome</th>
                <th>Provider</th>
                <th>Repo</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr key={p.id}>
                  <td>
                    <Link to={`/projects/${p.id}`}>{p.name}</Link>
                  </td>
                  <td>{p.provider}</td>
                  <td className="muted">{p.repoUrl ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function CreateProjectForm({ onCreated }: { onCreated: () => void }) {
  const [name, setName] = useState('');
  const [provider, setProvider] = useState<ProjectProvider>('LOCAL');
  const [repoUrl, setRepoUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await createProject({ name, provider, repoUrl: repoUrl || undefined });
      onCreated();
    } catch (err) {
      setError(extractErrorMessage(err, 'Não foi possível criar o projeto.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>Novo projeto</h2>
      <label>
        Nome
        <input value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
      </label>
      <label>
        Provider
        <select value={provider} onChange={(e) => setProvider(e.target.value as ProjectProvider)}>
          <option value="LOCAL">Local (escaneado via caminho no servidor)</option>
          <option value="GITHUB">GitHub</option>
          <option value="GITLAB">GitLab</option>
        </select>
      </label>
      <label>
        URL do repositório (opcional)
        <input value={repoUrl} onChange={(e) => setRepoUrl(e.target.value)} placeholder="https://github.com/org/repo" />
      </label>
      {error && <p className="error-text">{error}</p>}
      <button type="submit" disabled={loading}>
        {loading ? 'Criando…' : 'Criar projeto'}
      </button>
    </form>
  );
}
