
import { useState } from "react";
import {
  LayoutDashboard,
  Bot,
  Phone,
  Users,
  Settings,
  MessageSquare,
  TrendingUp,
  PhoneCall,
  Clock,
  ArrowUpRight,
  Search,
  Bell,
  Plus,
  Play,
  ChevronDown,
  Menu,
  X,
  Headphones,
  Globe,
} from "lucide-react";
import "./App.css";

const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "AI Agent", icon: Bot },
  { name: "Voice Studio", icon: Headphones },
  { name: "Customers", icon: Users },
  { name: "Call History", icon: Phone },
  { name: "Settings", icon: Settings },
];

const stats = [
  { title: "Total Calls", value: "1,284", change: "+12.8%", icon: PhoneCall },
  { title: "New Leads", value: "356", change: "+8.2%", icon: Users },
  { title: "Conversion Rate", value: "24.8%", change: "+4.3%", icon: TrendingUp },
  { title: "Avg. Call Duration", value: "3m 42s", change: "+2.1%", icon: Clock },
];

const recentCalls = [
  { name: "Rahul Sharma", number: "+91 98765 43210", type: "Inbound", status: "Completed", time: "10:42 AM" },
  { name: "Priya Reddy", number: "+91 98765 12345", type: "Outbound", status: "Completed", time: "10:18 AM" },
  { name: "Arjun Kumar", number: "+91 99887 66554", type: "Inbound", status: "Missed", time: "09:56 AM" },
  { name: "Sneha Patel", number: "+91 91234 56789", type: "Outbound", status: "Completed", time: "09:30 AM" },
];

function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-icon"><Bot size={25} /></div>
          <div>
            <h2>Voxly<span>AI</span></h2>
            <small>BUSINESS VOICE PLATFORM</small>
          </div>
          <button className="mobile-close" onClick={() => setSidebarOpen(false)}><X /></button>
        </div>

        <div className="workspace">
          <div className="workspace-avatar">S</div>
          <div className="workspace-info">
            <strong>My Workspace</strong>
            <small>Free Plan</small>
          </div>
          <ChevronDown size={16} />
        </div>

        <p className="nav-label">WORKSPACE</p>
        <nav>
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.name}
                className={`nav-item ${activePage === item.name ? "active" : ""}`}
                onClick={() => {
                  setActivePage(item.name);
                  setSidebarOpen(false);
                }}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Headphones size={19} /></div>
            <strong>Need some help?</strong>
            <p>Our team is here to help you.</p>
            <button onClick={() => alert("Support will be available soon!")}>Contact support <ArrowUpRight size={14} /></button>
          </div>
          <div className="profile">
            <div className="profile-avatar">H</div>
            <div><strong>Workspace Admin</strong><small>Administrator</small></div>
            <ChevronDown size={16} />
          </div>
        </div>
      </aside>

      {sidebarOpen && <div className="overlay" onClick={() => setSidebarOpen(false)} />}

      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setSidebarOpen(true)}><Menu /></button>
          <div className="breadcrumbs">Workspace <span>/</span> <strong>{activePage}</strong></div>
          <div className="top-actions">
            <div className="system-status"><span /> All systems operational</div>
            <button className="icon-button" aria-label="Notifications"><Bell size={19} /></button>
            <div className="top-avatar">H</div>
          </div>
        </header>

        <div className="page-content">
          {activePage === "Overview" ? (
            <>
              <div className="welcome-row">
                <div>
                  <p className="eyebrow">SUNDAY, DECEMBER 27, 2026</p>
                  <h1>Good evening 👋</h1>
                  <p className="subheading">Here's what's happening with your AI voice agent today.</p>
                </div>
                <button className="primary-button" onClick={() => setActivePage("AI Agent")}><Plus size={18} /> Configure agent</button>
              </div>

              <section className="agent-banner">
                <div className="banner-content">
                  <div className="live-label"><span /> YOUR AI AGENT</div>
                  <h2>Your business, always available.</h2>
                  <p>Set up your AI voice agent to handle calls, answer questions and capture leads around the clock.</p>
                  <button onClick={() => setActivePage("AI Agent")}>Set up your agent <ArrowUpRight size={16} /></button>
                </div>
                <div className="banner-art"><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="robot-circle"><Bot size={64} /></div></div>
              </section>

              <div className="section-heading">
                <div><h2>Performance overview</h2><p>Track your business activity at a glance.</p></div>
                <button className="filter-button">Last 7 days <ChevronDown size={16} /></button>
              </div>

              <div className="stats-grid">
                {stats.map((stat) => {
                  const Icon = stat.icon;
                  return (
                    <div className="stat-card" key={stat.title}>
                      <div className="stat-top"><span>{stat.title}</span><div className="stat-icon"><Icon size={19} /></div></div>
                      <h3>{stat.value}</h3>
                      <div className="stat-change"><TrendingUp size={14} /> {stat.change} <span>vs last week</span></div>
                    </div>
                  );
                })}
              </div>

              <div className="content-grid">
                <section className="panel activity-panel">
                  <div className="panel-heading"><div><h3>Recent calls</h3><p>Your latest customer conversations.</p></div><button className="text-button" onClick={() => setActivePage("Call History")}>View all <ArrowUpRight size={15} /></button></div>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>CONTACT</th><th>CALL TYPE</th><th>STATUS</th><th>TIME</th></tr></thead>
                      <tbody>
                        {recentCalls.map((call) => (
                          <tr key={call.number}>
                            <td><div className="contact-cell"><div className="contact-avatar">{call.name[0]}</div><div><strong>{call.name}</strong><small>{call.number}</small></div></div></td>
                            <td>{call.type}</td>
                            <td><span className={`status ${call.status.toLowerCase()}`}>{call.status}</span></td>
                            <td>{call.time}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="panel quick-panel">
                  <div className="panel-heading"><div><h3>Quick actions</h3><p>Manage your voice agent.</p></div></div>
                  <button className="quick-action" onClick={() => setActivePage("Voice Studio")}><div className="quick-icon purple"><Play size={18} /></div><div><strong>Test your AI agent</strong><small>Try a sample conversation</small></div><ArrowUpRight size={17} /></button>
                  <button className="quick-action" onClick={() => setActivePage("Customers")}><div className="quick-icon blue"><Users size={18} /></div><div><strong>View customers</strong><small>Manage your leads</small></div><ArrowUpRight size={17} /></button>
                  <button className="quick-action" onClick={() => setActivePage("AI Agent")}><div className="quick-icon orange"><Globe size={18} /></div><div><strong>Configure languages</strong><small>Reach more customers</small></div><ArrowUpRight size={17} /></button>
                </section>
              </div>
            </>
          ) : (
            <div className="placeholder-page">
              <div className="placeholder-icon">
                {activePage === "AI Agent" ? <Bot size={32} /> : activePage === "Voice Studio" ? <Headphones size={32} /> : activePage === "Customers" ? <Users size={32} /> : activePage === "Call History" ? <Phone size={32} /> : <Settings size={32} />}
              </div>
              <p className="eyebrow">VOXLY AI WORKSPACE</p>
              <h1>{activePage}</h1>
              <p className="subheading">Your {activePage.toLowerCase()} workspace is ready for the next step.</p>
              <button className="primary-button" onClick={() => setActivePage("Overview")}>Back to overview</button>
            </div>
          )}
          <footer>© 2026 Voxly AI. Built for businesses that never miss a conversation.</footer>
        </div>
      </main>
    </div>
  );
}

export default App;
