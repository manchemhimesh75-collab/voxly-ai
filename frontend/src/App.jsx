
import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  Building2,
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
import { useConversation } from "@elevenlabs/react";
import "./App.css";

const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Businesses", icon: Building2 },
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
  const [transcript, setTranscript] = useState([]);

  const conversation = useConversation({
    overrides: {
      tts: {
        voiceId: "oyjIr5XAhIyRjfNq6spl",
      },
    },
    onMessage: (message) => {
      console.log("Voxly transcript event:", message);

      setTranscript((previous) => [
        ...previous,
        {
          source: message.source,
          text: message.message,
          id: message.event_id,
        },
      ]);
    },
    onError: (error) => {
      console.error("Voice error:", error);
      console.error("Error details:", error?.message);
      console.error("Error stack:", error?.stack);
    },
    onDisconnect: () => {
      console.log("ElevenLabs session disconnected");
    },
    onDebug: (event) => {
      console.log("ElevenLabs debug:", event);
    },
  });

  const [activePage, setActivePage] = useState("Overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [businesses, setBusinesses] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [expandedConversationId, setExpandedConversationId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [loadingConversations, setLoadingConversations] = useState(false);

  const loadConversations = async (businessId) => {
    console.log("Loading conversations for business:", businessId);

    if (!businessId) return;

    setLoadingConversations(true);

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/business/${businessId}/conversations`
      );

      if (!response.ok) {
        throw new Error("Failed to load conversations");
      }

      const data = await response.json();
      setConversations(data);
    } catch (error) {
      console.error("Unable to load conversations:", error);
    } finally {
      setLoadingConversations(false);
    }
  };

  const loadCustomers = async (businessId) => {
    if (!businessId) return;

    setLoadingCustomers(true);

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/business/${businessId}/customers`
      );

      if (!response.ok) {
        throw new Error("Failed to load customers");
      }

      const data = await response.json();
      setCustomers(data);
    } catch (error) {
      console.error("Unable to load customers:", error);
    } finally {
      setLoadingCustomers(false);
    }
  };

  const [loadingBusinesses, setLoadingBusinesses] = useState(true);
  const [businessError, setBusinessError] = useState("");
  const [showAddBusiness, setShowAddBusiness] = useState(false);
  const [newBusiness, setNewBusiness] = useState({
    business_name: "",
    category: "",
    phone: "",
    description: "",
    language: "Telugu",
  });
  const [selectedBusinessId, setSelectedBusinessId] = useState("1");

  useEffect(() => {
    if (activePage === "Customers" && selectedBusinessId) {
      loadCustomers(selectedBusinessId);
    }
  }, [activePage, selectedBusinessId]);

  const [agentSettings, setAgentSettings] = useState({
    language: "Telugu",
    personality: "Friendly",
    voice_style: "Natural",
    inbound_enabled: true,
    outbound_enabled: false,
    instructions: "",
  });
  const [voiceText, setVoiceText] = useState(
    "Welcome to Jyothi Tailors! How can I help you today?"
  );
  const [voiceLanguage, setVoiceLanguage] = useState("te-IN");
  const [selectedVoice, setSelectedVoice] = useState("Female");
  const [availableVoices, setAvailableVoices] = useState([]);
  useEffect(() => {
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices();
      setAvailableVoices(voices);
    };

    loadVoices();

    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);

    return () => {
      window.speechSynthesis.removeEventListener(
        "voiceschanged",
        loadVoices
      );
    };
  }, []);

  useEffect(() => {
    if (!selectedBusinessId) return;

    fetch(`http://127.0.0.1:8000/business/${selectedBusinessId}/agent`)
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to load agent settings");
        }
        return response.json();
      })
      .then((data) => {
        setAgentSettings(data);
      })
      .catch((error) => {
        console.error(error);
        alert(error.message);
      });
  }, [selectedBusinessId]);

  useEffect(() => {
    fetch("http://127.0.0.1:8000/businesses")
      .then((response) => {
        if (!response.ok) {
          throw new Error("Failed to load businesses");
        }
        return response.json();
      })
      .then((data) => {
        setBusinesses(data);
        setBusinessError("");
      })
      .catch((error) => {
        setBusinessError(error.message);
      })
      .finally(() => {
        setLoadingBusinesses(false);
      });
  }, []);

  const handleAddBusiness = async () => {
    if (!newBusiness.business_name.trim()) {
      alert("Please enter a business name.");
      return;
    }

    try {
      const response = await fetch("http://127.0.0.1:8000/business", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...newBusiness,
          language: newBusiness.language,
          personality: "Friendly",
          voice_style: "Natural",
          inbound_enabled: true,
          outbound_enabled: false,
          instructions: "Help customers with business enquiries.",
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create business.");
      }

      const data = await response.json();

      alert(data.message);

      setNewBusiness({
        business_name: "",
        category: "",
        phone: "",
        description: "",
        language: "Telugu",
      });

      setShowAddBusiness(false);

      const updatedResponse = await fetch(
        "http://127.0.0.1:8000/businesses"
      );

      const updatedBusinesses = await updatedResponse.json();
      setBusinesses(updatedBusinesses);

    } catch (error) {
      alert(error.message);
    }
  };

  const handleDeleteBusiness = async (businessId) => {
    try {
      const response = await fetch(
        `http://127.0.0.1:8000/business/${businessId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete business.");
      }

      setBusinesses((previousBusinesses) =>
        previousBusinesses.filter(
          (business) => business.id !== businessId
        )
      );

      alert("Business deleted successfully!");

    } catch (error) {
      alert(error.message);
    }
  };

  const handleSaveAgent = async () => {
    if (!selectedBusinessId) {
      alert("Please select a business first.");
      return;
    }

    try {
      const response = await fetch(
        `http://127.0.0.1:8000/business/${selectedBusinessId}/agent`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(agentSettings),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to save agent settings.");
      }

      const data = await response.json();
      alert(data.message);

    } catch (error) {
      alert(error.message);
    }
  };

  const handlePlayVoice = () => {
    if (!voiceText.trim()) {
      alert("Please enter some text first.");
      return;
    }

    window.speechSynthesis.cancel();

    const speech = new SpeechSynthesisUtterance(voiceText);

    speech.lang = voiceLanguage;
    speech.rate = 0.95;

    const selectedSystemVoice = availableVoices.find(
      (voice) => voice.name === selectedVoice
    );

    if (selectedSystemVoice) {
      speech.voice = selectedSystemVoice;
    }

    window.speechSynthesis.speak(speech);
  };

  const handleStartConversation = async () => {
    setTranscript([]);

    try {
      const response = await fetch(
        "http://127.0.0.1:8000/elevenlabs/signed-url"
      );

      if (!response.ok) {
        throw new Error("Could not connect to the backend.");
      }

      const data = await response.json();

      await conversation.startSession({
        signedUrl: data.signed_url,
        connectionType: "websocket",
      });

    } catch (error) {
      console.error(error);
      alert(error.message);
    }
  };

  const handleStopConversation = async () => {
    try {
      await conversation.endSession();

      console.log("Transcript count:", transcript.length);
      console.log("Selected business ID:", selectedBusinessId);

      if (transcript.length > 0 && selectedBusinessId) {
        const response = await fetch(
          `http://127.0.0.1:8000/business/${selectedBusinessId}/conversations`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              transcript: transcript,
              started_at: new Date().toISOString(),
            }),
          }
        );

        if (!response.ok) {
          throw new Error("Failed to save conversation");
        }

        const result = await response.json();
        console.log("Conversation saved:", result);
        alert("Conversation saved successfully!");
      }
    } catch (error) {
      console.error("Unable to stop or save conversation:", error);
      alert(error.message);
    }
  };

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
          ) : activePage === "Businesses" ? (
            <div>
              <div className="welcome-row">
                <div>
                  <p className="eyebrow">BUSINESS MANAGEMENT</p>
                  <h1>Your businesses</h1>
                  <p className="subheading">
                    Manage all businesses connected to your Voxly AI workspace.
                  </p>
                </div>

                <button
                  className="primary-button"
                  onClick={() => setShowAddBusiness(true)}
                >
                  <Plus size={18} /> Add business
                </button>
              </div>

              {showAddBusiness && (
                <div className="stat-card" style={{ marginBottom: "24px" }}>
                  <h2>Add a new business</h2>
                  <p>Register a business and configure its AI agent.</p>

                  <div style={{ display: "grid", gap: "12px", marginTop: "20px" }}>
                    <input
                      type="text"
                      placeholder="Business name"
                      value={newBusiness.business_name}
                      onChange={(e) =>
                        setNewBusiness({ ...newBusiness, business_name: e.target.value })
                      }
                    />

                    <input
                      type="text"
                      placeholder="Business category"
                      value={newBusiness.category}
                      onChange={(e) =>
                        setNewBusiness({ ...newBusiness, category: e.target.value })
                      }
                    />

                    <input
                      type="text"
                      placeholder="Phone number"
                      value={newBusiness.phone}
                      onChange={(e) =>
                        setNewBusiness({ ...newBusiness, phone: e.target.value })
                      }
                    />

                    <textarea
                      placeholder="Business description"
                      rows="3"
                      value={newBusiness.description}
                      onChange={(e) =>
                        setNewBusiness({ ...newBusiness, description: e.target.value })
                      }
                    />

                    <select
                      value={newBusiness.language}
                      onChange={(e) =>
                        setNewBusiness({ ...newBusiness, language: e.target.value })
                      }
                    >
                      <option value="Telugu">Telugu</option>
                      <option value="English">English</option>
                      <option value="Hindi">Hindi</option>
                    </select>
                  </div>

                  <button
                    className="primary-button"
                    style={{ marginTop: "16px" }}
                    onClick={handleAddBusiness}
                  >
                    Save business
                  </button>

                  <button
                    className="primary-button"
                    onClick={() => setShowAddBusiness(false)}
                  >
                    Cancel
                  </button>
                </div>
              )}

              <div className="section-heading">
                <div>
                  <h2>Registered businesses</h2>
                  <p>{businesses.length} businesses registered</p>
                </div>
              </div>

              {loadingBusinesses ? (
                <p>Loading businesses...</p>
              ) : businessError ? (
                <p style={{ color: "red" }}>{businessError}</p>
              ) : businesses.length === 0 ? (
                <p>No businesses registered yet.</p>
              ) : (
                <div className="stats-grid">
                  {businesses.map((business) => (
                    <div className="stat-card" key={business.id}>
                      <div className="stat-top">
                        <span>{business.category || "Business"}</span>
                        <div className="stat-icon">
                          <Building2 size={19} />
                        </div>
                      </div>

                      <h3>{business.business_name}</h3>

                      <p>{business.phone || "No phone number"}</p>

                      <div className="stat-change">
                        <Globe size={14} />
                        {business.agent?.language || "Not configured"}
                      </div>

                      <p>
                        Personality: {business.agent?.personality || "Not configured"}
                      </p>

                      <p>
                        Inbound calls:{" "}
                        {business.agent?.inbound_enabled ? "Enabled" : "Disabled"}
                      </p>

                      <p>
                        Outbound calls:{" "}
                        {business.agent?.outbound_enabled ? "Enabled" : "Disabled"}
                      </p>

                      <button
                        className="primary-button"
                        style={{ marginTop: "12px", background: "#dc3545" }}
                        onClick={() => {
                          if (window.confirm(`Delete ${business.business_name}?`)) {
                            handleDeleteBusiness(business.id);
                          }
                        }}
                      >
                        Delete business
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : activePage === "AI Agent" ? (
            <div className="placeholder-page">
              <h1>AI Agent Settings</h1>
              <p>Configure the AI agent for your registered businesses.</p>

              <div style={{ marginTop: "24px", maxWidth: "500px" }}>
                <label>Select business</label>

                <select
                  value={selectedBusinessId}
                  onChange={(e) => {
                    console.log("Business selected:", e.target.value);
                    setSelectedBusinessId(e.target.value);
                  }}
                >
                  <option value="">Choose a business</option>
                  {businesses.map((business) => (
                    <option key={business.id} value={business.id}>
                      {business.business_name}
                    </option>
                  ))}
                </select>
              </div>

              {selectedBusinessId && (
                <div style={{ marginTop: "24px", maxWidth: "500px" }}>
                  <h2>Agent Configuration</h2>

                  <label>Communication language</label>
                  <select
                    value={agentSettings.language}
                    onChange={(e) =>
                      setAgentSettings({
                        ...agentSettings,
                        language: e.target.value,
                      })
                    }
                  >
                    <option value="Telugu">Telugu</option>
                    <option value="English">English</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Tamil">Tamil</option>
                    <option value="Kannada">Kannada</option>
                  </select>

                  <div style={{ marginTop: "20px" }}>
                    <label>AI Personality</label>

                    <select
                      value={agentSettings.personality}
                      onChange={(e) =>
                        setAgentSettings({
                          ...agentSettings,
                          personality: e.target.value,
                        })
                      }
                    >
                      <option value="Friendly">Friendly</option>
                      <option value="Professional">Professional</option>
                      <option value="Funny">Funny</option>
                      <option value="Sales-focused">Sales-focused</option>
                      <option value="Supportive">Supportive</option>
                    </select>
                  </div>

                  <div style={{ marginTop: "20px" }}>
                    <label>Voice Style</label>

                    <select
                      value={agentSettings.voice_style}
                      onChange={(e) =>
                        setAgentSettings({
                          ...agentSettings,
                          voice_style: e.target.value,
                        })
                      }
                    >
                      <option value="Natural">Natural</option>
                      <option value="Energetic">Energetic</option>
                      <option value="Calm">Calm</option>
                      <option value="Professional">Professional</option>
                    </select>
                  </div>

                  <div style={{ marginTop: "24px" }}>
                    <h3>Call Settings</h3>

                    <label style={{ display: "block", marginTop: "12px" }}>
                      <input
                        type="checkbox"
                        checked={agentSettings.inbound_enabled}
                        onChange={(e) =>
                          setAgentSettings({
                            ...agentSettings,
                            inbound_enabled: e.target.checked,
                          })
                        }
                      />
                      Enable inbound calls
                    </label>

                    <label style={{ display: "block", marginTop: "12px" }}>
                      <input
                        type="checkbox"
                        checked={agentSettings.outbound_enabled}
                        onChange={(e) =>
                          setAgentSettings({
                            ...agentSettings,
                            outbound_enabled: e.target.checked,
                          })
                        }
                      />
                      Enable outbound calls
                    </label>
                  </div>

                  <div style={{ marginTop: "24px" }}>
                    <label>Custom AI Instructions</label>

                    <textarea
                      rows="5"
                      placeholder="Example: You are the AI assistant for Jyothi Tailors. Speak naturally in Telugu. Help customers with stitching, alterations, pricing and order enquiries."
                      value={agentSettings.instructions}
                      onChange={(e) =>
                        setAgentSettings({
                          ...agentSettings,
                          instructions: e.target.value,
                        })
                      }
                      style={{
                        display: "block",
                        width: "100%",
                        marginTop: "10px",
                        padding: "12px",
                      }}
                    />
                  </div>

                  <button
                    className="primary-button"
                    style={{ marginTop: "24px" }}
                    onClick={handleSaveAgent}
                  >
                    Save Agent Settings
                  </button>
                </div>
              )}
            </div>
          ) : activePage === "Voice Studio" ? (
            <div className="placeholder-page">
              <h1>Voice Studio</h1>

              <div style={{ marginTop: "20px", marginBottom: "24px" }}>
                <h2>Live Conversation Transcript</h2>

                <button
                  onClick={() => setTranscript([])}
                  style={{
                    marginTop: "10px",
                    marginBottom: "10px",
                    padding: "8px 14px",
                    borderRadius: "8px",
                    border: "none",
                    background: "#6d5dfc",
                    color: "white",
                    cursor: "pointer",
                  }}
                >
                  Clear Transcript
                </button>

                <div
                  style={{
                    background: "#17172b",
                    borderRadius: "12px",
                    padding: "16px",
                    minHeight: "120px",
                    maxHeight: "300px",
                    overflowY: "auto",
                    marginTop: "12px",
                    marginBottom: "24px",
                  }}
                >
                  {transcript.length === 0 ? (
                    <p style={{ color: "#999" }}>
                      Conversation messages will appear here...
                    </p>
                  ) : (
                    transcript.map((item, index) => (
                      <div key={index} style={{ marginBottom: "14px" }}>
                        <strong style={{ color: item.source === "ai" ? "#a78bfa" : "#60a5fa" }}>
                          {item.source === "ai" ? "Voxly AI" : "Customer"}
                        </strong>
                        <p style={{ margin: "5px 0 0", color: "#fff" }}>
                          {item.text}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div style={{ marginTop: "20px", marginBottom: "24px" }}>
                <h2>Live AI Conversation</h2>

                <p>
                  Connection status: <strong>{conversation.status}</strong>
                </p>

                {conversation.status !== "connected" ? (
                  <button
                    className="primary-button"
                    onClick={handleStartConversation}
                    disabled={conversation.status === "connecting"}
                  >
                    <Play size={18} />
                    {conversation.status === "connecting"
                      ? "Connecting..."
                      : "Start Conversation"}
                  </button>
                ) : (
                  <>
                    <button
                      className="primary-button"
                      onClick={() => conversation.setMuted(!conversation.isMuted)}
                    >
                      {conversation.isMuted ? "Unmute Microphone" : "Mute Microphone"}
                    </button>

                    <button
                      className="primary-button"
                      style={{ marginLeft: "12px", background: "#dc3545" }}
                      onClick={handleStopConversation}
                    >
                      End Conversation
                    </button>

                    <p style={{ marginTop: "12px" }}>
                      {conversation.isSpeaking
                        ? "AI agent is speaking..."
                        : "Listening for your voice..."}
                    </p>
                  </>
                )}
              </div>
              <div style={{ maxWidth: "600px", marginTop: "24px" }}>
                <div style={{ marginBottom: "20px" }}>
                  <label>Voice Language</label>
                  <select
                    value={voiceLanguage}
                    onChange={(e) => setVoiceLanguage(e.target.value)}
                  >
                    <option value="te-IN">Telugu</option>
                    <option value="en-IN">English (India)</option>
                    <option value="hi-IN">Hindi</option>
                  </select>
                </div>

                <div style={{ marginBottom: "20px" }}>
                  <label>Available System Voices</label>

                  <select
                    onChange={(e) => {
                      setSelectedVoice(e.target.value);
                    }}
                  >
                    <option value="Female">Default voice</option>

                    {availableVoices
                      .filter((voice) =>
                        voice.lang.toLowerCase().startsWith(
                          voiceLanguage.split("-")[0]
                        )
                      )
                      .map((voice, index) => (
                        <option key={index} value={voice.name}>
                          {voice.name} ({voice.lang})
                        </option>
                      ))}
                  </select>

                  <p style={{ marginTop: "8px" }}>
                    {availableVoices.length} system voices detected.
                  </p>
                </div>

                <div style={{ marginBottom: "20px" }}>
                  <label>Voice Type</label>
                  <select
                    value={selectedVoice}
                    onChange={(e) => setSelectedVoice(e.target.value)}
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                  </select>
                </div>

                <div style={{ marginBottom: "20px" }}>
                  <label>Text to Speech</label>
                  <textarea
                    rows="5"
                    value={voiceText}
                    onChange={(e) => setVoiceText(e.target.value)}
                    style={{ width: "100%", padding: "12px", marginTop: "10px" }}
                    placeholder="Enter text for your AI agent to speak..."
                  />
                </div>

                <button
                  className="primary-button"
                  style={{ marginTop: "16px" }}
                  onClick={handlePlayVoice}
                >
                  <Play size={18} /> Preview Voice
                </button>

                <button
                  className="primary-button"
                  style={{
                    marginTop: "16px",
                    marginLeft: "12px",
                    background: "#dc3545",
                  }}
                  onClick={() => window.speechSynthesis.cancel()}
                >
                  Stop Voice
                </button>
              </div>
            </div>
          ) : activePage === "Call History" ? (
            <div className="call-history-page">
              <div className="stats-grid">
                <div className="stat-card">
                  <h3>Total Conversations</h3>
                  <h2>{conversations.length}</h2>
                </div>

                <div className="stat-card">
                  <h3>Completed Conversations</h3>
                  <h2>
                    {conversations.filter((item) => item.status === "completed").length}
                  </h2>
                </div>

                <div className="stat-card">
                  <h3>Total Messages</h3>
                  <h2>
                    {conversations.reduce(
                      (total, item) => total + item.transcript.length,
                      0
                    )}
                  </h2>
                </div>
              </div>

              <div className="welcome-row">
                <div>
                  <p className="eyebrow">VOXLY AI WORKSPACE</p>
                  <h1>Call History</h1>
                  <p className="subheading">View your saved customer conversations.</p>
                </div>

                <button
                  className="primary-button"
                  onClick={() => loadConversations(selectedBusinessId)}
                >
                  Refresh History
                </button>
              </div>

              <div className="search-container">
                <input
                  type="text"
                  placeholder="Search conversations..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {loadingConversations ? (
                <p>Loading conversations...</p>
              ) : conversations.length === 0 ? (
                <p>No conversations found. Click Refresh History.</p>
              ) : (
                conversations
                  .filter((item) =>
                    item.transcript.some((message) =>
                      message.text.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                  )
                  .map((item) => (
                  <div className="history-card" key={item.id}>
                    <h3
                      style={{ cursor: "pointer" }}
                      onClick={() =>
                        setExpandedConversationId(
                          expandedConversationId === item.id ? null : item.id
                        )
                      }
                    >
                      Conversation #{item.id} {expandedConversationId === item.id ? "▲" : "▼"}
                    </h3>
                    <p>Status: {item.status}</p>
                    <p>Started: {new Date(item.started_at).toLocaleString()}</p>

                    {expandedConversationId === item.id && (
                      <div className="conversation-transcript">
                        {item.transcript.map((message, index) => (
                          <p key={index}>
                            <strong>
                              {message.source === "user" ? "Customer" : "Voxly AI"}:
                            </strong>{" "}
                            {message.text}
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : activePage === "Customers" ? (
            <div className="customers-page">
              <div className="welcome-row">
                <div>
                  <p className="eyebrow">VOXLY AI WORKSPACE</p>
                  <div className="customers-heading">
                    <h1>Customers</h1>
                    <button
                      className="primary-btn"
                      onClick={() => setShowCustomerForm(!showCustomerForm)}
                    >
                      + Add Customer
                    </button>
                  </div>
                  <p className="subheading">
                    Manage your business customers in one place.
                  </p>
                </div>
              </div>

              {showCustomerForm && (
                <div className="history-card">
                  <h3>Add New Customer</h3>

                  <input
                    type="text"
                    placeholder="Customer name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />

                  <input
                    type="tel"
                    placeholder="Phone number"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                  />

                  <input
                    type="email"
                    placeholder="Email address (optional)"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                  />

                  <button
                    className="primary-btn"
                    onClick={async () => {
                      if (!customerName.trim() || !customerPhone.trim()) {
                        alert("Customer name and phone number are required");
                        return;
                      }

                      try {
                        const response = await fetch(
                          `http://127.0.0.1:8000/business/${selectedBusinessId}/customers`,
                          {
                            method: "POST",
                            headers: {
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                              name: customerName,
                              phone: customerPhone,
                              email: customerEmail,
                            }),
                          }
                        );

                        if (!response.ok) {
                          throw new Error("Failed to save customer");
                        }

                        await response.json();

                        await loadCustomers(selectedBusinessId);

                        setCustomerName("");
                        setCustomerPhone("");
                        setCustomerEmail("");
                        setShowCustomerForm(false);

                        alert("Customer saved successfully!");
                      } catch (error) {
                        console.error("Customer save error:", error);
                        alert(error.message);
                      }
                    }}
                  >
                    Save Customer
                  </button>
                </div>
              )}

              <div className="stats-grid">
                <div className="stat-card">
                  <h3>Total Customers</h3>
                  <h2>{customers.length}</h2>
                </div>
              </div>

              <div className="history-card">
                <h3>Customer Directory</h3>

                {loadingCustomers ? (
                  <p>Loading customers...</p>
                ) : customers.length === 0 ? (
                  <p>No customers found. Add your first customer.</p>
                ) : (
                  <div className="customer-list">
                    {customers.map((customer) => (
                      <div className="customer-item" key={customer.id}>
                        <div>
                          <h3>{customer.name}</h3>
                          <p>Phone: {customer.phone}</p>
                          <p>Email: {customer.email || "Not provided"}</p>
                        </div>
                        <span>#{customer.id}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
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
