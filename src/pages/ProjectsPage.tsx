import { useAuth } from '../auth/AuthContext';

export function ProjectsPage() {
  const { user } = useAuth();
  return (
    <div>
      <h1>Projetos</h1>
      <p className="muted">Bem-vindo, {user?.name}. Listagem de projetos entra a seguir.</p>
    </div>
  );
}
