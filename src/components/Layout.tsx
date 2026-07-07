import { Link, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';

export function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/projects" className="brand">
          DepGuard
        </Link>
        {user && (
          <div className="row">
            <span className="muted">{user.name}</span>
            <button type="button" className="secondary" onClick={logout}>
              Sair
            </button>
          </div>
        )}
      </header>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
