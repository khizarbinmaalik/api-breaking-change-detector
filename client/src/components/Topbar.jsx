import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Icon } from './Ui';

export default function Topbar() {
  const { user, logout } = useAuth();

  return (
    <header className="topbar">
      <div className="topbar-inner">
        <Link to="/dashboard" className="brand">
          <span className="brand-mark"><Icon name="shield" size={18} /></span>
          API Guard
        </Link>
        <div className="user-chip">
          <img src={user.avatarUrl} alt="" width="30" height="30" />
          <span className="user-name">{user.username}</span>
          <button className="icon-btn" onClick={logout} aria-label="Log out" title="Log out">
            <Icon name="logout" size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}
