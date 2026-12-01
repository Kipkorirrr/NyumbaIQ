import React from "react";
import { Link } from "react-router-dom";
import { alpha, useTheme } from "@mui/material/styles";
import { useAuth } from "../context/AuthContext";

export default function Dashboard() {
  const { user, logout } = useAuth();
  const theme = useTheme();

  return (
    <div
      className="dashboard-root"
      style={{
        "--dashboard-bg": theme.palette.background.default,
        "--dashboard-paper": theme.palette.background.paper,
        "--dashboard-text": theme.palette.text.primary,
        "--dashboard-text-secondary": theme.palette.text.secondary,
        "--dashboard-divider": theme.palette.divider,
        "--dashboard-primary": theme.palette.primary.main,
        "--dashboard-primary-text": theme.palette.primary.contrastText,
        "--dashboard-sidebar-text": theme.palette.common.white,
        "--dashboard-hover": theme.palette.action.hover,
        "--dashboard-card-shadow": `0 2px 8px ${alpha(theme.palette.common.black, 0.07)}`,
        "--dashboard-card-hover-shadow": `0 4px 16px ${alpha(theme.palette.primary.main, 0.16)}, 0 2px 8px ${alpha(theme.palette.common.black, 0.07)}`
      }}
    >
      <aside className="dashboard-sidebar">
        <div className="dashboard-brand">
          <span role="img" aria-label="building" style={{fontSize: 28, marginRight: 8}}>🏢</span>
          <span className="dashboard-app-title">NyumbaIQ</span>
        </div>
        <nav className="dashboard-nav">
          <Link className="dashboard-link" to="/dashboard">Dashboard Home</Link>
          <Link className="dashboard-link" to="/payments">Payments</Link>
          <Link className="dashboard-link" to="/tenants">Tenants</Link>
          <Link className="dashboard-link" to="/units">Units</Link>
          <Link className="dashboard-link" to="/caretakers">Caretakers</Link>
          <Link className="dashboard-link" to="/expenses">Expenses</Link>
          <Link className="dashboard-link" to="/notices">Notices</Link>
          <Link className="dashboard-link" to="/problems">Maintenance</Link>
          <Link className="dashboard-link" to="/receipts">Receipts</Link>
          <Link className="dashboard-link" to="/profile">Profile</Link>
          <button className="dashboard-logout" onClick={logout}>Log Out</button>
        </nav>
      </aside>
      <main className="dashboard-main">
        <header className="dashboard-header">
          <h1>
            Welcome{user && user.name ? `, ${user.name}` : ""}!
          </h1>
          <p className="dashboard-subtitle">Property Management Dashboard</p>
        </header>
        <section className="dashboard-cards">
          <Link to="/payments" className="dashboard-card payments">
            <span role="img" aria-label="payments">💰</span>
            <div>Payments</div>
          </Link>
          <Link to="/tenants" className="dashboard-card tenants">
            <span role="img" aria-label="tenants">👥</span>
            <div>Tenants</div>
          </Link>
          <Link to="/units" className="dashboard-card units">
            <span role="img" aria-label="units">🏠</span>
            <div>Units</div>
          </Link>
          <Link to="/caretakers" className="dashboard-card caretakers">
            <span role="img" aria-label="caretakers">🧑‍🔧</span>
            <div>Caretakers</div>
          </Link>
          <Link to="/expenses" className="dashboard-card expenses">
            <span role="img" aria-label="expenses">💸</span>
            <div>Expenses</div>
          </Link>
          <Link to="/notices" className="dashboard-card notices">
            <span role="img" aria-label="notices">📢</span>
            <div>Notices</div>
          </Link>
          <Link to="/problems" className="dashboard-card problems">
            <span role="img" aria-label="maintenance">🛠️</span>
            <div>Maintenance</div>
          </Link>
          <Link to="/receipts" className="dashboard-card receipts">
            <span role="img" aria-label="receipts">🧾</span>
            <div>Receipts</div>
          </Link>
          <Link to="/profile" className="dashboard-card profile">
            <span role="img" aria-label="profile">🙍‍♂️</span>
            <div>Profile</div>
          </Link>
        </section>
      </main>
      <style>{`
        .dashboard-root {
          display: flex;
          min-height: 100vh;
          background: var(--dashboard-bg);
          font-family: 'Segoe UI', 'Roboto', 'Arial', sans-serif;
        }
        .dashboard-sidebar {
          width: 235px;
          background: linear-gradient(135deg, #232526 0%, #414345 100%);
          color: var(--dashboard-sidebar-text);
          display: flex;
          flex-direction: column;
          align-items: stretch;
          padding: 0 0 2rem 0;
          box-shadow: 2px 0 16px rgba(60,60,60,0.1);
        }
        .dashboard-brand {
          font-size: 1.6rem;
          font-weight: bold;
          padding: 2.5rem 1rem 1.5rem 1.5rem;
          display: flex;
          align-items: center;
          border-bottom: 1px solid var(--dashboard-divider);
        }
        .dashboard-app-title {
          letter-spacing: 2px;
        }
        .dashboard-nav {
          display: flex;
          flex-direction: column;
          gap: 10px;
          margin-top: 1.5rem;
        }
        .dashboard-link {
          color: var(--dashboard-sidebar-text);
          text-decoration: none;
          padding: 0.75rem 2rem;
          border-radius: 6px;
          font-size: 1.02rem;
          transition: background 0.2s, color 0.2s;
        }
        .dashboard-link:hover,
        .dashboard-link.active {
          background: var(--dashboard-primary);
          color: var(--dashboard-primary-text);
        }
        .dashboard-logout {
          margin: 2rem 2rem 0 2rem;
          padding: 0.7rem 1.2rem;
          border: none;
          border-radius: 4px;
          background: #e74c3c;
          color: var(--dashboard-sidebar-text);
          font-weight: bold;
          cursor: pointer;
          transition: background 0.2s;
        }
        .dashboard-logout:hover {
          background: #c0392b;
        }
        .dashboard-main {
          flex: 1;
          padding: 2.5rem 3% 2.5rem 3%;
          display: flex;
          flex-direction: column;
        }
        .dashboard-header {
          margin-bottom: 2.5rem;
        }
        .dashboard-header h1 {
          margin: 0 0 0.35rem 0;
          font-size: 2.2rem;
          font-weight: 700;
          color: var(--dashboard-text);
        }
        .dashboard-subtitle {
          color: var(--dashboard-text-secondary);
          font-size: 1.12rem;
          font-weight: 400;
        }
        .dashboard-cards {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
          gap: 1.7rem;
          margin-top: 1.5rem;
        }
        .dashboard-card {
          background: var(--dashboard-paper);
          border-radius: 12px;
          box-shadow: var(--dashboard-card-shadow);
          padding: 2.3rem 1.3rem 1.3rem 1.3rem;
          text-align: center;
          font-size: 1.14rem;
          font-weight: 500;
          color: var(--dashboard-text);
          text-decoration: none;
          display: flex;
          flex-direction: column;
          align-items: center;
          transition: box-shadow 0.18s, transform 0.18s, background 0.18s;
          cursor: pointer;
        }
        .dashboard-card span {
          font-size: 2.1rem;
          margin-bottom: 0.7rem;
        }
        .dashboard-card:hover {
          box-shadow: var(--dashboard-card-hover-shadow);
          background: var(--dashboard-hover);
          transform: translateY(-4px) scale(1.03);
        }
        /* Responsive adjustments */
        @media (max-width: 900px) {
          .dashboard-sidebar {
            width: 60px;
            align-items: center;
          }
          .dashboard-brand {
            padding: 2.5rem 0.5rem 1.5rem 0.5rem;
            font-size: 1.1rem;
          }
          .dashboard-link {
            padding: 0.75rem 0.5rem;
            text-align: center;
            font-size: 0.98rem;
          }
          .dashboard-logout {
            padding: 0.6rem 0.7rem;
            margin: 2rem 0.5rem 0 0.5rem;
            font-size: 0.95rem;
          }
        }
        @media (max-width: 700px) {
          .dashboard-root {
            flex-direction: column;
          }
          .dashboard-sidebar {
            flex-direction: row;
            width: 100vw;
            height: auto;
            padding: 0.5rem 0.2rem;
            justify-content: space-between;
            align-items: center;
          }
          .dashboard-main {
            padding: 1.2rem 2% 2rem 2%;
          }
          .dashboard-cards {
            grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
            gap: 1rem;
          }
        }
      `}</style>
    </div>
  );
}