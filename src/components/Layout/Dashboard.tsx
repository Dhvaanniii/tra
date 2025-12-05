import { useState } from 'react';
import { LogOut, User, TrendingUp, Settings } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { TransactionForm } from '../Transaction/TransactionForm';
import { CartView } from '../Cart/CartView';
import { TransactionHistory } from '../Transaction/TransactionHistory';
import { UserProfile } from '../User/UserProfile';
import '../../styles/dashboard.css';

// Main dashboard component
export function Dashboard() {
  const { user, client, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<'transaction' | 'history'>('transaction');
  const [cartRefreshKey, setCartRefreshKey] = useState(0);
  const [showUserProfile, setShowUserProfile] = useState(false);

  // Refresh cart when item is added
  const handleAddToCart = () => {
    setCartRefreshKey((prev) => prev + 1);
  };

  return (
    <div className="dashboard-shell">
      <nav className="dashboard-nav">
        <div className="dashboard-nav-content">
          <div className="dashboard-brand">
            <TrendingUp className="dashboard-brand-icon" />
            <h1 className="dashboard-brand-title">Transaction System</h1>
          </div>

          <div className="dashboard-user">
            <div className="dashboard-user-info">
              <p className="dashboard-user-name">{client?.c_name}</p>
              <p className="dashboard-user-email">{user?.email}</p>
            </div>
            <button className="dashboard-logout" onClick={() => setShowUserProfile(true)} title="Edit Profile">
              <Settings className="w-5 h-5" />
            </button>
            <User className="dashboard-user-icon" />
            <button className="dashboard-logout" onClick={signOut} title="Logout">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>
      </nav>

      <div className="dashboard-tabs">
        <button
          className={`dashboard-tab ${activeTab === 'transaction' ? 'active' : ''}`}
          onClick={() => setActiveTab('transaction')}
        >
          New Transaction
        </button>
        <button
          className={`dashboard-tab ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          Transaction History
        </button>
      </div>

      <div className="dashboard-content">
        {activeTab === 'transaction' ? (
          <div className="dashboard-column">
            <TransactionForm onAddToCart={handleAddToCart} />
            <CartView refreshKey={cartRefreshKey} />
          </div>
        ) : (
          <TransactionHistory />
        )}
      </div>

      {showUserProfile && <UserProfile onClose={() => setShowUserProfile(false)} />}
    </div>
  );
}
