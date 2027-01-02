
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
  UserPlus,
  CheckCircle,
} from "lucide-react";
import { useConversation } from "@elevenlabs/react";
import "./App.css";

const API_BASE_URL = "http://127.0.0.1:8001";

async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem("voxly_access_token");

  if (!token) {
    throw new Error("Please log in to continue.");
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: `Bearer ${token}`,
    },
  });

  if (response.status === 401) {
    localStorage.removeItem("voxly_access_token");
    window.dispatchEvent(new Event("voxly:session-expired"));
    throw new Error("Your session has expired. Please log in again.");
  }

  return response;
}

const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Businesses", icon: Building2 },
  { name: "AI Agent", icon: Bot },
  { name: "Voice Studio", icon: Headphones },
  { name: "Customers", icon: Users },
  { name: "Leads", icon: Users },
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
  const [authMode, setAuthMode] = useState("login");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);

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
  const [analyticsRange, setAnalyticsRange] = useState("7");
  const [businesses, setBusinesses] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [expandedConversationId, setExpandedConversationId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [customerSearchQuery, setCustomerSearchQuery] = useState("");
  const [customerSortOrder, setCustomerSortOrder] = useState("newest");
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerActivities, setCustomerActivities] = useState([]);
  const [loadingCustomerActivities, setLoadingCustomerActivities] = useState(false);
  const [showCustomerForm, setShowCustomerForm] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [editCustomerName, setEditCustomerName] = useState("");
  const [editCustomerPhone, setEditCustomerPhone] = useState("");
  const [editCustomerEmail, setEditCustomerEmail] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerRequirement, setCustomerRequirement] = useState("");
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [leads, setLeads] = useState([]);
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [leadSearchQuery, setLeadSearchQuery] = useState("");
  const [showLeadForm, setShowLeadForm] = useState(false);
  const [leadName, setLeadName] = useState("");
  const [leadPhone, setLeadPhone] = useState("");
  const [leadEmail, setLeadEmail] = useState("");
  const [leadRequirement, setLeadRequirement] = useState("");
  const [savingLead, setSavingLead] = useState(false);
  const [convertingLeadId, setConvertingLeadId] = useState(null);
  const [loadingConversations, setLoadingConversations] = useState(false);

  const loadConversations = async (businessId) => {
    if (!businessId) {
      setConversations([]);
      return;
    }

    setConversations([]);
    setLoadingConversations(true);

    try {
      const response = await apiFetch(
        `/business/${businessId}/conversations`
      );

      if (!response.ok) {
        throw new Error("Failed to load conversations");
      }

      const data = await response.json();
      setConversations(data);
    } catch (error) {
      console.error("Unable to load conversations:", error);
      setConversations([]);
    } finally {
      setLoadingConversations(false);
    }
  };

  const loadCustomers = async (businessId) => {
    if (!businessId) {
      setCustomers([]);
      return;
    }

    setCustomers([]);
    setLoadingCustomers(true);

    try {
      const response = await apiFetch(
        `/business/${businessId}/customers`
      );

      if (!response.ok) {
        throw new Error("Failed to load customers");
      }

      const data = await response.json();
      setCustomers(data);
    } catch (error) {
      console.error("Unable to load customers:", error);
      setCustomers([]);
    } finally {
      setLoadingCustomers(false);
    }
  };

  const loadCustomerActivities = async (businessId, customerId) => {
    if (!businessId || !customerId) {
      setCustomerActivities([]);
      return;
    }

    try {
      setLoadingCustomerActivities(true);
      setCustomerActivities([]);

      const response = await apiFetch(
        `/business/${businessId}/customers/${customerId}/activities`
      );

      if (!response.ok) {
        throw new Error("Failed to load customer activities");
      }

      const data = await response.json();
      setCustomerActivities(data);

    } catch (error) {
      console.error("Customer activity error:", error);
      setCustomerActivities([]);
    } finally {
      setLoadingCustomerActivities(false);
    }
  };

  const loadLeads = async (businessId) => {
    if (!businessId) {
      setLeads([]);
      return;
    }

    setLeads([]);
    setLoadingLeads(true);

    try {
      const response = await apiFetch(
        `/business/${businessId}/leads`
      );

      if (!response.ok) {
        throw new Error("Failed to load leads");
      }

      const data = await response.json();
      setLeads(data);
    } catch (error) {
      console.error("Unable to load leads:", error);
      setLeads([]);
    } finally {
      setLoadingLeads(false);
    }
  };

  const handleAddLead = async () => {
    if (!leadName.trim() || !leadPhone.trim()) {
      alert("Please enter the lead name and phone number.");
      return;
    }

    const duplicateLead = leads.find(
      (lead) => lead.phone.replace(/\D/g, "") === leadPhone.replace(/\D/g, "")
    );

    if (duplicateLead) {
      alert("A lead with this phone number already exists.");
      return;
    }

    setSavingLead(true);

    try {
      const response = await apiFetch(
        `/business/${selectedBusinessId}/leads`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: leadName.trim(),
            phone: leadPhone.trim(),
            email: leadEmail.trim(),
            requirement: leadRequirement.trim(),
            source: "manual",
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to save lead");
      }

      await loadLeads(selectedBusinessId);

      setLeadName("");
      setLeadPhone("");
      setLeadEmail("");
      setLeadRequirement("");
      setShowLeadForm(false);

      alert("Lead added successfully!");
    } catch (error) {
      console.error("Unable to save lead:", error);
      alert(error.message);
    } finally {
      setSavingLead(false);
    }
  };

  const handleConvertLead = async (lead) => {
    const confirmed = window.confirm(
      `Convert ${lead.name} into a customer?\n\nTheir name, phone, email and requirement will be transferred.`
    );

    if (!confirmed) return;

    try {
      setConvertingLeadId(lead.id);

      const response = await apiFetch(
        `/business/${selectedBusinessId}/leads/${lead.id}/convert`,
        {
          method: "POST",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        const message =
          typeof data.detail === "object"
            ? data.detail.message
            : data.detail || "Lead conversion failed.";

        throw new Error(message);
      }

      await loadLeads(selectedBusinessId);
      await loadCustomers(selectedBusinessId);

      alert(
        `${lead.name} has been successfully added to Customers!`
      );

    } catch (error) {
      console.error("Lead conversion error:", error);
      alert(error.message);
    } finally {
      setConvertingLeadId(null);
    }
  };

  const [loadingBusinesses, setLoadingBusinesses] = useState(true);
  const [businessError, setBusinessError] = useState("");
  const [showAddBusiness, setShowAddBusiness] = useState(false);
  const [editingBusiness, setEditingBusiness] = useState(null);
  const [savingBusiness, setSavingBusiness] = useState(false);

  const [editBusinessForm, setEditBusinessForm] = useState({
    business_name: "",
    category: "",
    description: "",
    phone: "",
    email: "",
    website: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    working_days: "",
    opening_time: "",
    closing_time: "",
  });
  const [newBusiness, setNewBusiness] = useState({
    business_name: "",
    category: "",
    phone: "",
    description: "",
    language: "Telugu",
  });
  const [selectedBusinessId, setSelectedBusinessId] = useState("");

  useEffect(() => {
    if (activePage === "Customers" && selectedBusinessId) {
      loadCustomers(selectedBusinessId);
    }
  }, [activePage, selectedBusinessId]);

  useEffect(() => {
    if (selectedCustomer && selectedBusinessId) {
      loadCustomerActivities(
        selectedBusinessId,
        selectedCustomer.id
      );
    } else {
      setCustomerActivities([]);
    }
  }, [selectedCustomer, selectedBusinessId]);

  useEffect(() => {
    if (activePage === "Leads" && selectedBusinessId) {
      loadLeads(selectedBusinessId);
    }
  }, [activePage, selectedBusinessId]);

  useEffect(() => {
    if (activePage === "Call History" && selectedBusinessId) {
      loadConversations(selectedBusinessId);
    }
  }, [activePage, selectedBusinessId]);

  useEffect(() => {
    if (activePage === "Overview" && selectedBusinessId) {
      loadCustomers(selectedBusinessId);
      loadLeads(selectedBusinessId);
      loadConversations(selectedBusinessId);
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
  const [businessContext, setBusinessContext] = useState("");
  const [loadingBusinessContext, setLoadingBusinessContext] = useState(false);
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

  const loadAgentSettings = async (businessId) => {
    if (!businessId) {
      setAgentSettings(null);
      return;
    }

    setAgentSettings(null);

    try {
      const response = await apiFetch(
        `/business/${businessId}/agent`
      );

      if (!response.ok) {
        throw new Error("Failed to load agent settings");
      }

      const data = await response.json();
      setAgentSettings(data);
    } catch (error) {
      console.error("Unable to load agent settings:", error);
      setAgentSettings(null);
    }
  };

  const loadBusinessContext = async (businessId) => {
    if (!businessId) {
      setBusinessContext("");
      return;
    }

    try {
      setLoadingBusinessContext(true);

      const response = await apiFetch(
        `/business/${businessId}/agent`
      );

      if (!response.ok) {
        throw new Error("Failed to load business knowledge.");
      }

      const data = await response.json();
      setBusinessContext(data.business_context || "");
    } catch (error) {
      console.error("Business knowledge error:", error);
      setBusinessContext("");
    } finally {
      setLoadingBusinessContext(false);
    }
  };

  useEffect(() => {
    if (!selectedBusinessId) return;

    loadAgentSettings(selectedBusinessId);
    loadBusinessContext(selectedBusinessId);
  }, [selectedBusinessId, activePage]);

  useEffect(() => {
    const validateSession = async () => {
      const token = localStorage.getItem("voxly_access_token");

      if (!token) {
        setAuthChecking(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error("Invalid session");
        }

        const user = await response.json();
        setCurrentUser(user);
        setIsAuthenticated(true);
      } catch (error) {
        localStorage.removeItem("voxly_access_token");
        setIsAuthenticated(false);
        setCurrentUser(null);
      } finally {
        setAuthChecking(false);
      }
    };

    validateSession();
  }, []);

  useEffect(() => {
    const handleSessionExpired = () => {
      setIsAuthenticated(false);
      setCurrentUser(null);
      setBusinesses([]);
      setSelectedBusinessId("");
      setAuthError("Your session expired. Please log in again.");
    };

    window.addEventListener("voxly:session-expired", handleSessionExpired);

    return () => {
      window.removeEventListener(
        "voxly:session-expired",
        handleSessionExpired
      );
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      setBusinesses([]);
      setSelectedBusinessId("");
      setLoadingBusinesses(false);
      return;
    }

    const loadOwnedBusinesses = async () => {
      setLoadingBusinesses(true);

      try {
        const response = await apiFetch("/businesses");

        if (!response.ok) {
          throw new Error("Failed to load businesses");
        }

        const data = await response.json();

        setBusinesses(data);
        setBusinessError("");

        setSelectedBusinessId((previousId) => {
          const stillOwned = data.some(
            (business) => String(business.id) === String(previousId)
          );

          if (stillOwned) return previousId;

          return data.length > 0 ? String(data[0].id) : "";
        });
      } catch (error) {
        setBusinessError(error.message);
      } finally {
        setLoadingBusinesses(false);
      }
    };

    loadOwnedBusinesses();
  }, [isAuthenticated]);

  const handleAddBusiness = async () => {
    if (!newBusiness.business_name.trim()) {
      alert("Please enter a business name.");
      return;
    }

    try {
      const response = await apiFetch("/business", {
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

      const updatedResponse = await apiFetch(
        "/businesses"
      );

      const updatedBusinesses = await updatedResponse.json();
      setBusinesses(updatedBusinesses);

    } catch (error) {
      alert(error.message);
    }
  };

  const handleDeleteBusiness = async (businessId) => {
    try {
      const response = await apiFetch(
        `/business/${businessId}`,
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

  const handleEditBusiness = (business) => {
    setEditingBusiness(business.id);

    setEditBusinessForm({
      business_name: business.business_name || "",
      category: business.category || "",
      description: business.description || "",
      phone: business.phone || "",
      email: business.email || "",
      website: business.website || "",
      address: business.address || "",
      city: business.city || "",
      state: business.state || "",
      pincode: business.pincode || "",
      working_days: business.working_days || "",
      opening_time: business.opening_time || "",
      closing_time: business.closing_time || "",
    });
  };

  const handleSaveBusiness = async () => {
    if (!editBusinessForm.business_name.trim()) {
      alert("Business name is required.");
      return;
    }

    try {
      setSavingBusiness(true);

      const response = await apiFetch(
        `/business/${editingBusiness}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(editBusinessForm),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to update business profile.");
      }

      const updatedResponse = await apiFetch(
        "/businesses"
      );

      if (!updatedResponse.ok) {
        throw new Error("Profile saved, but businesses could not be reloaded.");
      }

      const updatedBusinesses = await updatedResponse.json();

      setBusinesses(updatedBusinesses);
      setEditingBusiness(null);

      alert("Business profile updated successfully!");
    } catch (error) {
      alert(error.message);
    } finally {
      setSavingBusiness(false);
    }
  };

  const handleSaveAgent = async () => {
    if (!selectedBusinessId) {
      alert("Please select a business first.");
      return;
    }

    try {
      const response = await apiFetch(
        `/business/${selectedBusinessId}/agent`,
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
      const response = await apiFetch(
        `/business/${selectedBusinessId}/elevenlabs/signed-url`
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

  const handleAuthSubmit = async (event) => {
    event.preventDefault();

    setAuthLoading(true);
    setAuthError("");

    try {
      const endpoint =
        authMode === "login" ? "/auth/login" : "/auth/register";

      const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: authEmail.trim().toLowerCase(),
          password: authPassword,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Authentication failed."
        );
      }

      if (!data.access_token) {
        throw new Error("The server did not return an access token.");
      }

      localStorage.setItem("voxly_access_token", data.access_token);

      setCurrentUser(data.user || null);
      setIsAuthenticated(true);
      setAuthPassword("");
      setAuthError("");
    } catch (error) {
      setAuthError(error.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("voxly_access_token");

    setIsAuthenticated(false);
    setCurrentUser(null);
    setBusinesses([]);
    setSelectedBusinessId("");
    setCustomers([]);
    setLeads([]);
    setConversations([]);
    setCustomerActivities([]);
    setTranscript([]);
    setAuthEmail("");
    setAuthPassword("");
    setAuthError("");
    setActivePage("Overview");
  };

  const extractLeadFromTranscript = (messages) => {
    const customerMessages = messages
      .filter((message) => message.source === "user")
      .map((message) => message.text || "");

    const customerText = customerMessages.join(" ");

    const phoneMatch = customerText.match(
      /(?:\+91[\s-]?)?[6-9]\d{9}\b/
    );

    const nameMatch = customerText.match(
      /\b(?:my name is|this is)\s+([a-zA-Z]+(?:\s+[a-zA-Z]+){0,2})/i
    );

    if (!phoneMatch || !nameMatch) {
      return null;
    }

    const requirement = customerMessages
      .filter((message) => message.trim().length > 0)
      .join(" ");

    return {
      name: nameMatch[1].trim(),
      phone: phoneMatch[0].replace(/[\s-]/g, ""),
      email: "",
      requirement,
      source: "voice_call",
    };
  };

  const handleStopConversation = async () => {
    try {
      await conversation.endSession();

      console.log("Transcript count:", transcript.length);
      console.log("Selected business ID:", selectedBusinessId);

      if (transcript.length > 0 && selectedBusinessId) {
        // Save conversation history.
        const response = await apiFetch(
          `/business/${selectedBusinessId}/conversations`,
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

        // Extract and save a lead if the required details exist.
        const lead = extractLeadFromTranscript(transcript);

        if (lead) {
          try {
            const leadResponse = await apiFetch(
              `/business/${selectedBusinessId}/leads`,
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify(lead),
              }
            );

            if (!leadResponse.ok) {
              throw new Error("Failed to create voice lead");
            }

            const savedLead = await leadResponse.json();
            console.log("Automatic lead created:", savedLead);

            alert("Call saved and new lead created successfully!");
          } catch (leadError) {
            console.error("Lead creation failed:", leadError);
            alert("Call saved, but automatic lead creation failed.");
          }
        } else {
          console.log(
            "No lead created: customer name or phone number was missing."
          );
          alert("Call saved. No lead created because customer details were incomplete.");
        }
      }
    } catch (error) {
      console.error("Unable to stop or save conversation:", error);
      alert(error.message);
    }
  };

  const currentDate = new Date();
  const currentHour = currentDate.getHours();

  const greeting =
    currentHour < 12
      ? "Good morning"
      : currentHour < 17
      ? "Good afternoon"
      : "Good evening";

  const formattedDate = currentDate.toLocaleDateString("en-IN", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  // Analytics date filtering
  const analyticsToday = new Date();
  analyticsToday.setHours(0, 0, 0, 0);

  const analyticsStartDate = new Date(analyticsToday);

  if (analyticsRange === "7") {
    analyticsStartDate.setDate(analyticsToday.getDate() - 6);
  } else if (analyticsRange === "30") {
    analyticsStartDate.setDate(analyticsToday.getDate() - 29);
  }

  const filteredConversations = conversations.filter((call) => {
    if (analyticsRange === "all") return true;
    if (!call.started_at) return false;

    return new Date(call.started_at) >= analyticsStartDate;
  });

  const filteredLeads = leads.filter((lead) => {
    if (analyticsRange === "all") return true;
    if (!lead.created_at) return false;

    return new Date(lead.created_at) >= analyticsStartDate;
  });

  const completedCalls = filteredConversations.filter(
    (call) => call.status === "completed"
  ).length;

  const convertedLeads = filteredLeads.filter(
    (lead) => lead.status === "converted"
  ).length;

  const leadConversionRate =
    filteredLeads.length > 0
      ? ((convertedLeads / filteredLeads.length) * 100).toFixed(1)
      : "0.0";

  // Build the last 7 days call chart
  const callActivity = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(analyticsToday);

    date.setDate(analyticsToday.getDate() - (6 - index));

    const count = conversations.filter((call) => {
      if (!call.started_at) return false;

      return new Date(call.started_at).toDateString() === date.toDateString();
    }).length;

    return {
      label: date.toLocaleDateString("en-IN", { weekday: "short" }),
      count,
    };
  });

  const maxDailyCalls = Math.max(
    ...callActivity.map((day) => day.count),
    1
  );

  if (authChecking) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <h2>Voxly<span>AI</span></h2>
          <p>Checking your session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="auth-screen">
        <form className="auth-card" onSubmit={handleAuthSubmit}>
          <div className="auth-brand">
            <Bot size={32} />
            <h1>Voxly<span>AI</span></h1>
          </div>

          <h2>
            {authMode === "login"
              ? "Welcome back"
              : "Create your account"}
          </h2>

          <p>
            {authMode === "login"
              ? "Log in to manage your AI business agents."
              : "Start managing your business conversations with Voxly."}
          </p>

          <label>Email address</label>
          <input
            type="email"
            value={authEmail}
            onChange={(event) => setAuthEmail(event.target.value)}
            placeholder="you@example.com"
            required
          />

          <label>Password</label>
          <input
            type="password"
            value={authPassword}
            onChange={(event) => setAuthPassword(event.target.value)}
            placeholder="Enter your password"
            minLength={8}
            required
          />

          {authError && (
            <p className="auth-error">{authError}</p>
          )}

          <button
            type="submit"
            className="auth-submit"
            disabled={authLoading}
          >
            {authLoading
              ? "Please wait..."
              : authMode === "login"
                ? "Log in"
                : "Create account"}
          </button>

          <div className="auth-switch">
            {authMode === "login"
              ? "Don't have an account?"
              : "Already have an account?"}

            <button
              type="button"
              onClick={() => {
                setAuthMode(
                  authMode === "login" ? "register" : "login"
                );
                setAuthError("");
              }}
            >
              {authMode === "login" ? "Sign up" : "Log in"}
            </button>
          </div>
        </form>
      </div>
    );
  }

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

        <div className="business-switcher sidebar-business-switcher">
          <label htmlFor="business-switch">CURRENT BUSINESS</label>

          <select
            id="business-switch"
            value={selectedBusinessId}
            onChange={(e) => setSelectedBusinessId(e.target.value)}
          >
            <option value="">Choose a business</option>

            {businesses.map((business) => (
              <option key={business.id} value={business.id}>
                {business.business_name}
              </option>
            ))}
          </select>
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
            <div className="profile-avatar">V</div>
            <div>
              <strong>
                {currentUser?.email || "Workspace Admin"}
              </strong>
              <small>Account</small>
            </div>
          </div>

          <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
          >
            <X size={19} />
            <span>Log out</span>
          </button>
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
                  <p className="eyebrow">{formattedDate.toUpperCase()}</p>
                  <h1>{greeting} 👋</h1>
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
                <button className="filter-button">All time <ChevronDown size={16} /></button>
              </div>

              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-top">
                    <span>Total Calls</span>
                    <div className="stat-icon"><Phone size={19} /></div>
                  </div>
                  <h3>{conversations.length}</h3>
                  <div className="stat-change">All recorded conversations</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Total Customers</span>
                    <div className="stat-icon"><Users size={19} /></div>
                  </div>
                  <h3>{customers.length}</h3>
                  <div className="stat-change">Registered customers</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Total Leads</span>
                    <div className="stat-icon"><UserPlus size={19} /></div>
                  </div>
                  <h3>{leads.length}</h3>
                  <div className="stat-change">Potential customers</div>
                </div>

                <div className="stat-card">
                  <div className="stat-top">
                    <span>Converted Leads</span>
                    <div className="stat-icon"><TrendingUp size={19} /></div>
                  </div>
                  <h3>
                    {leads.filter((lead) => lead.status === "converted").length}
                  </h3>
                  <div className="stat-change">Successfully converted</div>
                </div>
              </div>

              <section className="panel" style={{ marginBottom: "24px" }}>
                <div className="panel-heading">
                  <div>
                    <h3>Performance Analytics</h3>
                    <p>Real business activity from your saved records.</p>
                  </div>

                  <select
                    value={analyticsRange}
                    onChange={(e) => setAnalyticsRange(e.target.value)}
                    style={{ padding: "10px", borderRadius: "8px" }}
                  >
                    <option value="7">Last 7 days</option>
                    <option value="30">Last 30 days</option>
                    <option value="all">All time</option>
                  </select>
                </div>

                <div
                  className="stats-grid"
                  style={{ marginTop: "20px" }}
                >
                  <div className="stat-card">
                    <div className="stat-top">
                      <span>Total Calls</span>
                      <Phone size={19} />
                    </div>
                    <h3>{filteredConversations.length}</h3>
                    <p>Calls in selected period</p>
                  </div>

                  <div className="stat-card">
                    <div className="stat-top">
                      <span>Completed Calls</span>
                      <CheckCircle size={19} />
                    </div>
                    <h3>{completedCalls}</h3>
                    <p>Successfully completed</p>
                  </div>

                  <div className="stat-card">
                    <div className="stat-top">
                      <span>Total Leads</span>
                      <Users size={19} />
                    </div>
                    <h3>{filteredLeads.length}</h3>
                    <p>Leads generated</p>
                  </div>

                  <div className="stat-card">
                    <div className="stat-top">
                      <span>Lead Conversion</span>
                      <TrendingUp size={19} />
                    </div>
                    <h3>{leadConversionRate}%</h3>
                    <p>{convertedLeads} converted leads</p>
                  </div>
                </div>

                <div style={{ marginTop: "30px" }}>
                  <h3>Call Activity — Last 7 Days</h3>
                  <p style={{ color: "#888", fontSize: "13px" }}>
                    Daily recorded conversations.
                  </p>

                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-end",
                      justifyContent: "space-around",
                      gap: "12px",
                      height: "180px",
                      padding: "20px 10px 0",
                      borderBottom: "1px solid #ddd",
                    }}
                  >
                    {callActivity.map((day) => (
                      <div
                        key={day.label}
                        style={{
                          flex: 1,
                          display: "flex",
                          flexDirection: "column",
                          alignItems: "center",
                          justifyContent: "flex-end",
                          height: "100%",
                          gap: "8px",
                        }}
                      >
                        <span style={{ fontSize: "12px" }}>
                          {day.count}
                        </span>

                        <div
                          title={`${day.count} calls`}
                          style={{
                            width: "65%",
                            maxWidth: "45px",
                            height: `${Math.max(
                              6,
                              (day.count / maxDailyCalls) * 110
                            )}px`,
                            background: "#7665e8",
                            borderRadius: "6px 6px 0 0",
                            transition: "height 0.3s ease",
                          }}
                        />

                        <span style={{ fontSize: "12px", color: "#888" }}>
                          {day.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <div className="content-grid">
                <section className="panel activity-panel">
                  <div className="panel-heading"><div><h3>Recent calls</h3><p>Your latest customer conversations.</p></div><button className="text-button" onClick={() => setActivePage("Call History")}>View all <ArrowUpRight size={15} /></button></div>
                  <div className="table-wrap">
                    <table>
                      <thead><tr><th>CONTACT</th><th>CALL TYPE</th><th>STATUS</th><th>TIME</th></tr></thead>
                      <tbody>
                        {conversations.length === 0 ? (
                          <tr>
                            <td colSpan="4">No calls recorded yet.</td>
                          </tr>
                        ) : (
                          [...conversations]
                            .sort(
                              (a, b) =>
                                new Date(b.started_at) - new Date(a.started_at)
                            )
                            .slice(0, 5)
                            .map((call) => (
                              <tr key={call.id}>
                                <td>
                                  <div className="contact-cell">
                                    <div className="contact-avatar">C</div>
                                    <div>
                                      <strong>Customer #{call.id}</strong>
                                      <small>Conversation #{call.id}</small>
                                    </div>
                                  </div>
                                </td>

                                <td>Inbound voice</td>

                                <td>
                                  <span className={`status ${call.status}`}>
                                    {call.status}
                                  </span>
                                </td>

                                <td>
                                  {call.started_at
                                    ? new Date(call.started_at).toLocaleString()
                                    : "Unknown"}
                                </td>
                              </tr>
                            ))
                        )}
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

              {editingBusiness !== null && (
                <div className="stat-card" style={{ marginBottom: "24px" }}>
                  <h2>Edit Business Profile</h2>
                  <p>Update your business information and working hours.</p>

                  <h3 style={{ marginTop: "20px" }}>Basic Information</h3>

                  <div style={{ display: "grid", gap: "12px", marginTop: "12px" }}>
                    <input
                      placeholder="Business name"
                      value={editBusinessForm.business_name}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          business_name: e.target.value,
                        })
                      }
                    />

                    <input
                      placeholder="Business category"
                      value={editBusinessForm.category}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          category: e.target.value,
                        })
                      }
                    />

                    <textarea
                      placeholder="Business description"
                      rows="3"
                      value={editBusinessForm.description}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          description: e.target.value,
                        })
                      }
                    />
                  </div>

                  <h3 style={{ marginTop: "24px" }}>Contact Information</h3>

                  <div style={{ display: "grid", gap: "12px", marginTop: "12px" }}>
                    <input
                      placeholder="Phone number"
                      value={editBusinessForm.phone}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          phone: e.target.value,
                        })
                      }
                    />

                    <input
                      placeholder="Email address"
                      type="email"
                      value={editBusinessForm.email}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          email: e.target.value,
                        })
                      }
                    />

                    <input
                      placeholder="Website"
                      value={editBusinessForm.website}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          website: e.target.value,
                        })
                      }
                    />
                  </div>

                  <h3 style={{ marginTop: "24px" }}>Business Address</h3>

                  <div style={{ display: "grid", gap: "12px", marginTop: "12px" }}>
                    <textarea
                      placeholder="Street address"
                      rows="2"
                      value={editBusinessForm.address}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          address: e.target.value,
                        })
                      }
                    />

                    <input
                      placeholder="City"
                      value={editBusinessForm.city}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          city: e.target.value,
                        })
                      }
                    />

                    <input
                      placeholder="State"
                      value={editBusinessForm.state}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          state: e.target.value,
                        })
                      }
                    />

                    <input
                      placeholder="PIN code"
                      value={editBusinessForm.pincode}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          pincode: e.target.value,
                        })
                      }
                    />
                  </div>

                  <h3 style={{ marginTop: "24px" }}>Working Hours</h3>

                  <div style={{ display: "grid", gap: "12px", marginTop: "12px" }}>
                    <input
                      placeholder="Working days (e.g. Monday,Tuesday,Saturday)"
                      value={editBusinessForm.working_days}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          working_days: e.target.value,
                        })
                      }
                    />

                    <label>Opening time</label>
                    <input
                      type="time"
                      value={editBusinessForm.opening_time}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          opening_time: e.target.value,
                        })
                      }
                    />

                    <label>Closing time</label>
                    <input
                      type="time"
                      value={editBusinessForm.closing_time}
                      onChange={(e) =>
                        setEditBusinessForm({
                          ...editBusinessForm,
                          closing_time: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div style={{ display: "flex", gap: "12px", marginTop: "20px" }}>
                    <button
                      className="primary-button"
                      onClick={handleSaveBusiness}
                      disabled={savingBusiness}
                    >
                      {savingBusiness ? "Saving..." : "Save Changes"}
                    </button>

                    <button
                      className="primary-button"
                      onClick={() => setEditingBusiness(null)}
                      disabled={savingBusiness}
                    >
                      Cancel
                    </button>
                  </div>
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
                        style={{ marginTop: "12px" }}
                        onClick={() => handleEditBusiness(business)}
                      >
                        Edit Profile
                      </button>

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

              {selectedBusinessId && agentSettings && (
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

              <div className="panel" style={{ marginTop: "24px" }}>
                <div className="panel-heading">
                  <div>
                    <h3>Business Knowledge</h3>
                    <p>
                      Information automatically generated from your business profile.
                    </p>
                  </div>

                  <button
                    className="text-button"
                    onClick={() => loadBusinessContext(selectedBusinessId)}
                    disabled={loadingBusinessContext}
                  >
                    {loadingBusinessContext ? "Refreshing..." : "Refresh"}
                  </button>
                </div>

                <div
                  style={{
                    background: "#f7f8fa",
                    padding: "18px",
                    borderRadius: "10px",
                    marginTop: "16px",
                    whiteSpace: "pre-wrap",
                    lineHeight: "1.7",
                    color: "#333",
                  }}
                >
                  {loadingBusinessContext
                    ? "Loading business knowledge..."
                    : businessContext || "No business knowledge available."}
                </div>

                <p style={{ marginTop: "12px", fontSize: "12px", color: "#888" }}>
                  This information is read-only and comes from the selected business profile.
                </p>
              </div>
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

                  <textarea
                    placeholder="Customer requirement (optional)"
                    value={customerRequirement}
                    onChange={(e) => setCustomerRequirement(e.target.value)}
                  />

                  <button
                    className="primary-btn"
                    onClick={async () => {
                      if (!selectedBusinessId) {
                        alert("Please select a business first.");
                        return;
                      }

                      if (!customerName.trim() || !customerPhone.trim()) {
                        alert("Customer name and phone number are required");
                        return;
                      }

                      try {
                        const response = await apiFetch(
                          `/business/${selectedBusinessId}/customers`,
                          {
                            method: "POST",
                            headers: {
                              "Content-Type": "application/json",
                            },
                            body: JSON.stringify({
                              name: customerName.trim(),
                              phone: customerPhone.trim(),
                              email: customerEmail.trim(),
                              requirement: customerRequirement.trim(),
                              source: "manual",
                            }),
                          }
                        );

                        const data = await response.json();

                        if (!response.ok) {
                          throw new Error(data.detail || "Failed to save customer");
                        }

                        await loadCustomers(selectedBusinessId);

                        setCustomerName("");
                        setCustomerPhone("");
                        setCustomerEmail("");
                        setCustomerRequirement("");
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

              {editingCustomer && (
                <div className="modal-overlay">
                  <div className="history-card edit-customer-modal">
                    <h3>Edit Customer</h3>

                    <input
                      type="text"
                      placeholder="Customer name"
                      value={editCustomerName}
                      onChange={(e) => setEditCustomerName(e.target.value)}
                    />

                    <input
                      type="tel"
                      placeholder="Phone number"
                      value={editCustomerPhone}
                      onChange={(e) => setEditCustomerPhone(e.target.value)}
                    />

                    <input
                      type="email"
                      placeholder="Email address"
                      value={editCustomerEmail}
                      onChange={(e) => setEditCustomerEmail(e.target.value)}
                    />

                    <div className="customer-actions">
                      <button
                        className="primary-btn"
                        onClick={async () => {
                          if (!editCustomerName.trim() || !editCustomerPhone.trim()) {
                            alert("Name and phone number are required");
                            return;
                          }

                          try {
                            const response = await apiFetch(
                              `/business/${selectedBusinessId}/customers/${editingCustomer.id}`,
                              {
                                method: "PUT",
                                headers: {
                                  "Content-Type": "application/json",
                                },
                                body: JSON.stringify({
                                  name: editCustomerName,
                                  phone: editCustomerPhone,
                                  email: editCustomerEmail,
                                }),
                              }
                            );

                            if (!response.ok) {
                              throw new Error("Failed to update customer");
                            }

                            await loadCustomers(selectedBusinessId);
                            setEditingCustomer(null);
                            alert("Customer updated successfully!");
                          } catch (error) {
                            console.error("Update customer error:", error);
                            alert(error.message);
                          }
                        }}
                      >
                        Save Changes
                      </button>

                      <button
                        className="delete-btn"
                        onClick={() => setEditingCustomer(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {selectedCustomer && (
                <div className="modal-overlay">
                  <div className="history-card edit-customer-modal">
                    <h3>Customer Details</h3>

                    <div className="customer-detail-item">
                      <span>Customer ID</span>
                      <strong>#{selectedCustomer.id}</strong>
                    </div>

                    <div className="customer-detail-item">
                      <span>Full Name</span>
                      <strong>{selectedCustomer.name}</strong>
                    </div>

                    <div className="customer-detail-item">
                      <span>Phone Number</span>
                      <strong>{selectedCustomer.phone}</strong>
                    </div>

                    <div className="customer-detail-item">
                      <span>Email Address</span>
                      <strong>{selectedCustomer.email || "Not provided"}</strong>
                    </div>

                    <div className="customer-detail-item">
                      <span>Requirement</span>
                      <strong>
                        {selectedCustomer.requirement || "Not provided"}
                      </strong>
                    </div>

                    <div className="customer-detail-item">
                      <span>Customer Source</span>
                      <strong>
                        {selectedCustomer.source || "Manual"}
                      </strong>
                    </div>

                    <div className="customer-activity-section">
                      <h3>Activity History</h3>

                      {loadingCustomerActivities ? (
                        <p>Loading activity history...</p>
                      ) : customerActivities.length === 0 ? (
                        <p>No activity history available yet.</p>
                      ) : (
                        <div className="activity-timeline">
                          {customerActivities.map((activity) => (
                            <div className="activity-item" key={activity.id}>
                              <div className="activity-indicator"></div>

                              <div className="activity-content">
                                <strong>
                                  {activity.activity_type === "created"
                                    ? "Customer Created"
                                    : activity.activity_type === "converted"
                                    ? "Lead Converted"
                                    : activity.activity_type === "updated"
                                    ? "Customer Updated"
                                    : activity.activity_type === "deleted"
                                    ? "Customer Deleted"
                                    : activity.activity_type}
                                </strong>

                                <p>{activity.description}</p>

                                <span>
                                  {activity.created_at
                                    ? new Date(activity.created_at).toLocaleString("en-IN")
                                    : "Unknown date"}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      className="primary-btn"
                      onClick={() => setSelectedCustomer(null)}
                    >
                      Close
                    </button>
                  </div>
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

                <div className="customer-toolbar">
                  <select
                    value={customerSortOrder}
                    onChange={(e) => setCustomerSortOrder(e.target.value)}
                  >
                    <option value="newest">Newest First</option>
                    <option value="oldest">Oldest First</option>
                    <option value="az">Name: A to Z</option>
                    <option value="za">Name: Z to A</option>
                  </select>

                  <button
                    className="primary-btn"
                    onClick={() => {
                      const filtered = customers.filter((customer) =>
                        `${customer.name} ${customer.phone} ${customer.email || ""}`
                          .toLowerCase()
                          .includes(customerSearchQuery.toLowerCase())
                      );

                      if (filtered.length === 0) {
                        alert("No customers available to export.");
                        return;
                      }

                      const headers = [
                        "ID",
                        "Name",
                        "Phone",
                        "Email",
                        "Requirement",
                        "Source"
                      ];

                      const rows = filtered.map((customer) => [
                        customer.id,
                        customer.name,
                        customer.phone,
                        customer.email || "",
                        customer.requirement || "",
                        customer.source || "manual",
                      ]);

                      const csv = [headers, ...rows]
                        .map((row) =>
                          row.map((value) =>
                            `"${String(value).replace(/"/g, '""')}"`
                          ).join(",")
                        )
                        .join("\n");

                      const blob = new Blob(
                        ["\uFEFF" + csv],
                        { type: "text/csv;charset=utf-8;" }
                      );

                      const url = URL.createObjectURL(blob);
                      const link = document.createElement("a");

                      link.href = url;
                      link.download = "voxly-customers.csv";
                      link.click();

                      URL.revokeObjectURL(url);
                    }}
                  >
                    Export CSV
                  </button>

                  <button
                    className="edit-btn"
                    onClick={() => loadCustomers(selectedBusinessId)}
                  >
                    Refresh
                  </button>
                </div>

                <div className="customer-search-row">
                  <input
                    type="text"
                    placeholder="Search by name, phone or email..."
                    value={customerSearchQuery}
                    onChange={(e) => setCustomerSearchQuery(e.target.value)}
                    className="customer-search"
                  />

                  {customerSearchQuery && (
                    <button
                      className="edit-btn"
                      onClick={() => setCustomerSearchQuery("")}
                    >
                      Clear
                    </button>
                  )}
                </div>

                <p className="customer-search-count">
                  Showing {
                    customers.filter((customer) =>
                      `${customer.name} ${customer.phone} ${customer.email || ""}`
                        .toLowerCase()
                        .includes(customerSearchQuery.toLowerCase())
                    ).length
                  } of {customers.length} customers
                </p>

                {loadingCustomers ? (
                  <p>Loading customers...</p>
                ) : customers.length === 0 ? (
                  <p>No customers found. Add your first customer.</p>
                ) : customers.filter((customer) =>
                    `${customer.name} ${customer.phone} ${customer.email || ""}`
                      .toLowerCase()
                      .includes(customerSearchQuery.toLowerCase())
                  ).length === 0 ? (
                  <p>No matching customers found.</p>
                ) : (
                  <div className="customer-list">
                    {customers
                      .filter((customer) =>
                        `${customer.name} ${customer.phone} ${customer.email || ""}`
                          .toLowerCase()
                          .includes(customerSearchQuery.toLowerCase())
                      )
                      .sort((a, b) => {
                        if (customerSortOrder === "az") {
                          return a.name.localeCompare(b.name);
                        }

                        if (customerSortOrder === "za") {
                          return b.name.localeCompare(a.name);
                        }

                        if (customerSortOrder === "oldest") {
                          return a.id - b.id;
                        }

                        return b.id - a.id;
                      })
                      .map((customer) => (
                      <div className="customer-item" key={customer.id}>
                        <div>
                          <h3>{customer.name}</h3>
                          <p>Phone: {customer.phone}</p>
                          <p>Email: {customer.email || "Not provided"}</p>
                          <p>
                            Requirement: {customer.requirement || "Not provided"}
                          </p>
                          <p>
                            Source: {customer.source || "Manual"}
                          </p>
                        </div>

                        <div className="customer-actions">
                          <button
                            className="edit-btn"
                            onClick={() => setSelectedCustomer(customer)}
                          >
                            View
                          </button>

                          <span>#{customer.id}</span>

                          <button
                            className="edit-btn"
                            onClick={() => {
                              setEditingCustomer(customer);
                              setEditCustomerName(customer.name);
                              setEditCustomerPhone(customer.phone);
                              setEditCustomerEmail(customer.email || "");
                            }}
                          >
                            Edit
                          </button>

                          <button
                            className="delete-btn"
                            onClick={async () => {
                              const confirmDelete = window.confirm(
                                `Are you sure you want to delete ${customer.name}?`
                              );

                              if (!confirmDelete) return;

                              try {
                                const response = await apiFetch(
                                  `/business/${selectedBusinessId}/customers/${customer.id}`,
                                  {
                                    method: "DELETE",
                                  }
                                );

                                if (!response.ok) {
                                  throw new Error("Failed to delete customer");
                                }

                                await loadCustomers(selectedBusinessId);

                                alert("Customer deleted successfully!");
                              } catch (error) {
                                console.error("Delete customer error:", error);
                                alert(error.message);
                              }
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          ) : activePage === "Leads" ? (
            <div className="customers-page">
              <div className="page-header">
                <div>
                  <p className="eyebrow">SALES MANAGEMENT</p>
                  <h1>Leads</h1>
                  <p className="subheading">
                    Manage and track your potential customers.
                  </p>
                </div>

                <button
                  className="primary-btn"
                  onClick={() => loadLeads(selectedBusinessId)}
                >
                  Refresh Leads
                </button>
              </div>

              <div className="stats-grid">
                <div className="history-card">
                  <p>Total Leads</p>
                  <h2>{leads.length}</h2>
                </div>

                <div className="history-card">
                  <p>New Leads</p>
                  <h2>{leads.filter((lead) => lead.status === "new").length}</h2>
                </div>

                <div className="history-card">
                  <p>Contacted Leads</p>
                  <h2>
                    {leads.filter((lead) => lead.status === "contacted").length}
                  </h2>
                </div>

                <div className="history-card">
                  <p>Converted Leads</p>
                  <h2>{leads.filter((lead) => lead.status === "converted").length}</h2>
                </div>
              </div>

              <div className="history-card">
                <div className="customer-toolbar">
                  <h3>Lead Directory</h3>

                  <button
                    className="primary-btn"
                    onClick={() => setShowLeadForm(!showLeadForm)}
                  >
                    {showLeadForm ? "Cancel" : "+ Add Lead"}
                  </button>
                </div>

                {showLeadForm && (
                  <div className="customer-form">
                    <input
                      type="text"
                      placeholder="Lead name *"
                      value={leadName}
                      onChange={(e) => setLeadName(e.target.value)}
                    />

                    <input
                      type="tel"
                      placeholder="Phone number *"
                      value={leadPhone}
                      onChange={(e) => setLeadPhone(e.target.value)}
                    />

                    <input
                      type="email"
                      placeholder="Email address"
                      value={leadEmail}
                      onChange={(e) => setLeadEmail(e.target.value)}
                    />

                    <textarea
                      placeholder="Customer requirement"
                      value={leadRequirement}
                      onChange={(e) => setLeadRequirement(e.target.value)}
                    />

                    <button
                      className="primary-btn"
                      onClick={handleAddLead}
                      disabled={savingLead}
                    >
                      {savingLead ? "Saving..." : "Save Lead"}
                    </button>
                  </div>
                )}

                <input
                  type="text"
                  placeholder="Search leads by name, phone or requirement..."
                  value={leadSearchQuery}
                  onChange={(e) => setLeadSearchQuery(e.target.value)}
                  className="customer-search"
                />

                {loadingLeads ? (
                  <p>Loading leads...</p>
                ) : leads.length === 0 ? (
                  <p>No leads found. New leads will appear here.</p>
                ) : leads.filter((lead) =>
                    `${lead.name} ${lead.phone} ${lead.email || ""} ${lead.requirement || ""}`
                      .toLowerCase()
                      .includes(leadSearchQuery.toLowerCase())
                  ).length === 0 ? (
                  <p>No matching leads found.</p>
                ) : (
                  <div className="customer-list">
                    {leads
                      .filter((lead) =>
                        `${lead.name} ${lead.phone} ${lead.email || ""} ${lead.requirement || ""}`
                          .toLowerCase()
                          .includes(leadSearchQuery.toLowerCase())
                      )
                      .map((lead) => (
                        <div className="customer-item" key={lead.id}>
                          <div>
                            <h3>{lead.name}</h3>
                            <p>Phone: {lead.phone}</p>
                            <p>Email: {lead.email || "Not provided"}</p>
                            <p>
                              Requirement: {lead.requirement || "Not provided"}
                            </p>
                            <p>Source: {lead.source}</p>
                            <p>
                              Created:{" "}
                              {lead.created_at
                                ? new Date(lead.created_at).toLocaleString()
                                : "Unknown"}
                            </p>

                            <label>Lead Status</label>

                            <select
                              value={lead.status}
                              onChange={async (e) => {
                                const newStatus = e.target.value;

                                try {
                                  const response = await apiFetch(
                                    `/business/${selectedBusinessId}/leads/${lead.id}`,
                                    {
                                      method: "PUT",
                                      headers: {
                                        "Content-Type": "application/json",
                                      },
                                      body: JSON.stringify({
                                        status: newStatus,
                                      }),
                                    }
                                  );

                                  if (!response.ok) {
                                    throw new Error("Failed to update lead");
                                  }

                                  await loadLeads(selectedBusinessId);
                                } catch (error) {
                                  console.error(error);
                                  alert(error.message);
                                }
                              }}
                            >
                              <option value="new">New</option>
                              <option value="contacted">Contacted</option>
                              <option value="lost">Lost</option>
                            </select>

                            {lead.status !== "converted" && lead.status !== "lost" && (
                              <button
                                className="primary-btn"
                                style={{ marginTop: "12px" }}
                                onClick={() => handleConvertLead(lead)}
                                disabled={convertingLeadId === lead.id}
                              >
                                {convertingLeadId === lead.id
                                  ? "Converting..."
                                  : "Convert to Customer"}
                              </button>
                            )}

                            {lead.status === "converted" && (
                              <p style={{ color: "green", marginTop: "12px" }}>
                                ✓ Successfully converted to customer
                              </p>
                            )}
                          </div>

                          <span>#{lead.id}</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="placeholder-page">
              <div className="placeholder-icon">
                {activePage === "AI Agent" ? <Bot size={32} /> : activePage === "Voice Studio" ? <Headphones size={32} /> : activePage === "Customers" ? <Users size={32} /> : activePage === "Leads" ? <Users size={32} /> : activePage === "Call History" ? <Phone size={32} /> : <Settings size={32} />}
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
