import { useCallback, useEffect, useMemo, useRef, useState } from "react";

const STATUS_FILTERS = [
  "All",
  "New",
  "Requirements Uploaded",
  "Delivered",
];

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx === -1 ? result : result.slice(idx + 1));
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export default function AdminPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [adminUser, setAdminUser] = useState(null);

  // Login state
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard state
  const [leads, setLeads] = useState([]);
  const [deliveryMode, setDeliveryMode] = useState("portal");
  const [loadingLeads, setLoadingLeads] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortConfig, setSortConfig] = useState({ key: "createdAt", dir: "descending" });
  const [toast, setToast] = useState("");
  const [busyLeadId, setBusyLeadId] = useState(null);

  // Upload requirements modal (<dialog>)
  const uploadDialogRef = useRef(null);
  const [activeLead, setActiveLead] = useState(null);
  const [reqNotes, setReqNotes] = useState("");
  const [reqDemoUrl, setReqDemoUrl] = useState("");
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [savingReq, setSavingReq] = useState(false);

  // Settings modal (<dialog>)
  const settingsDialogRef = useRef(null);
  const [settingsForm, setSettingsForm] = useState({
    newUsername: "",
    newPassword: "",
    mode: "portal",
    fromEmail: "info@ai-rise.in",
    fromName: "Ai-Rise Demos",
    resendApiKey: "",
    webhookUrl: "",
    smtpHost: "",
    smtpPort: 587,
    smtpSecure: false,
    smtpUser: "",
    smtpPass: "",
    hasResendKey: false,
    hasSmtpPass: false,
  });
  const [savingSettings, setSavingSettings] = useState(false);

  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? "" : curr));
    }, 4500);
  }, []);

  const fetchLeads = useCallback(async (silent = false) => {
    if (!silent) setLoadingLeads(true);
    try {
      const res = await fetch("/api/admin/leads", { credentials: "same-origin" });
      if (res.status === 401) {
        setAdminUser(null);
        return;
      }
      if (!res.ok) throw new Error("Failed to load client feed");
      const data = await res.json();
      setLeads(Array.isArray(data.leads) ? data.leads : []);
      if (data.deliveryMode) setDeliveryMode(data.deliveryMode);
    } catch (err) {
      if (!silent) showToast(err.message);
    } finally {
      if (!silent) setLoadingLeads(false);
    }
  }, [showToast]);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/session", { credentials: "same-origin" });
        const data = await res.json();
        if (data.authenticated) {
          setAdminUser(data.username);
        }
      } catch {
        // Server not reachable
      } finally {
        setAuthChecked(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!adminUser) return;
    fetchLeads();
    const timer = setInterval(() => fetchLeads(true), 8000);
    return () => clearInterval(timer);
  }, [adminUser, fetchLeads]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.error || "Invalid credentials.");
        return;
      }
      setAdminUser(data.username);
      setPassword("");
    } catch {
      setLoginError("Unable to reach server. Make sure node server.js is running.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST", credentials: "same-origin" });
    setAdminUser(null);
    setLeads([]);
  };

  const openUploadModal = (lead) => {
    setActiveLead(lead);
    setReqNotes(lead.requirements?.notes || "");
    setReqDemoUrl(lead.requirements?.demoUrl || "");
    setQueuedFiles([]);
    uploadDialogRef.current?.showModal();
  };

  const closeUploadModal = () => {
    uploadDialogRef.current?.close();
    setActiveLead(null);
  };

  const saveRequirements = async (deliverAfter = false) => {
    if (!activeLead) return;
    setSavingReq(true);
    try {
      const encodedFiles = await Promise.all(
        queuedFiles.map(async (file) => ({
          name: file.name,
          type: file.type || "application/octet-stream",
          dataBase64: await fileToBase64(file),
        }))
      );

      const res = await fetch(`/api/admin/leads/${activeLead.id}/requirements`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          notes: reqNotes,
          demoUrl: reqDemoUrl,
          files: encodedFiles,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save requirements");

      setLeads((prev) =>
        prev.map((item) => (item.id === activeLead.id ? data.lead : item))
      );
      setActiveLead(data.lead);
      setQueuedFiles([]);

      if (deliverAfter) {
        await triggerAutomatedDelivery(activeLead.id);
        closeUploadModal();
      } else {
        showToast(`Requirements saved for ${activeLead.name}.`);
        closeUploadModal();
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setSavingReq(false);
    }
  };

  const removeAttachedFile = async (leadId, fileId) => {
    try {
      const res = await fetch(`/api/admin/leads/${leadId}/files/${fileId}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not remove file");
      setLeads((prev) => prev.map((item) => (item.id === leadId ? data.lead : item)));
      if (activeLead?.id === leadId) setActiveLead(data.lead);
    } catch (err) {
      showToast(err.message);
    }
  };

  const triggerAutomatedDelivery = async (leadId) => {
    setBusyLeadId(leadId);
    try {
      const res = await fetch(`/api/admin/leads/${leadId}/deliver`, {
        method: "POST",
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Automated delivery failed");
      setLeads((prev) => prev.map((item) => (item.id === leadId ? data.lead : item)));
      showToast(
        `${data.lead.delivery?.dispatchStatus || "Delivered"} for ${data.lead.name}.`
      );
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusyLeadId(null);
    }
  };

  const deleteLead = async (lead) => {
    if (!window.confirm(`Remove ${lead.name} (${lead.email}) from the feed?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/leads/${lead.id}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      if (res.ok) {
        setLeads((prev) => prev.filter((item) => item.id !== lead.id));
        showToast(`Removed ${lead.name}.`);
      }
    } catch (err) {
      showToast(err.message);
    }
  };

  const openSettingsModal = async () => {
    try {
      const res = await fetch("/api/admin/settings", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        setSettingsForm((prev) => ({
          ...prev,
          newUsername: data.adminUser || "",
          newPassword: "",
          mode: data.delivery?.mode || "portal",
          fromEmail: data.delivery?.fromEmail || "info@ai-rise.in",
          fromName: data.delivery?.fromName || "Ai-Rise Demos",
          webhookUrl: data.delivery?.webhookUrl || "",
          smtpHost: data.delivery?.smtpHost || "",
          smtpPort: data.delivery?.smtpPort || 587,
          smtpSecure: Boolean(data.delivery?.smtpSecure),
          smtpUser: data.delivery?.smtpUser || "",
          resendApiKey: "",
          smtpPass: "",
          hasResendKey: Boolean(data.delivery?.hasResendKey),
          hasSmtpPass: Boolean(data.delivery?.hasSmtpPass),
        }));
      }
    } catch {
      // ignore
    }
    settingsDialogRef.current?.showModal();
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({
          newUsername: settingsForm.newUsername,
          newPassword: settingsForm.newPassword || undefined,
          delivery: {
            mode: settingsForm.mode,
            fromEmail: settingsForm.fromEmail,
            fromName: settingsForm.fromName,
            resendApiKey: settingsForm.resendApiKey || undefined,
            webhookUrl: settingsForm.webhookUrl,
            smtpHost: settingsForm.smtpHost,
            smtpPort: Number(settingsForm.smtpPort || 587),
            smtpSecure: settingsForm.smtpSecure,
            smtpUser: settingsForm.smtpUser,
            smtpPass: settingsForm.smtpPass || undefined,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update settings");
      setAdminUser(data.adminUser);
      setDeliveryMode(settingsForm.mode);
      settingsDialogRef.current?.close();
      showToast("Admin & automated delivery settings saved.");
    } catch (err) {
      showToast(err.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      dir:
        prev.key === key && prev.dir === "ascending"
          ? "descending"
          : "ascending",
    }));
  };

  const filteredAndSortedLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const collator = new Intl.Collator(undefined, {
      numeric: true,
      sensitivity: "base",
    });

    const filtered = leads.filter((lead) => {
      if (statusFilter !== "All" && lead.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        lead.name,
        lead.email,
        lead.company,
        lead.goals,
        ...(lead.demoTracks || []).map((t) => t.title),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });

    const factor = sortConfig.dir === "ascending" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sortConfig.key === "createdAt") {
        return factor * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      }
      const valA = String(a[sortConfig.key] || "");
      const valB = String(b[sortConfig.key] || "");
      return factor * collator.compare(valA, valB);
    });
  }, [leads, searchQuery, statusFilter, sortConfig]);

  const counts = useMemo(() => {
    return {
      total: leads.length,
      newCount: leads.filter((l) => l.status === "New").length,
      readyCount: leads.filter((l) => l.status === "Requirements Uploaded").length,
      deliveredCount: leads.filter((l) => l.status === "Delivered").length,
    };
  }, [leads]);

  if (!authChecked) {
    return (
      <main className="admin-login-shell">
        <p className="admin-loading">Checking admin session…</p>
      </main>
    );
  }

  if (!adminUser) {
    return (
      <main className="admin-login-shell">
        <div className="sunrise-stage planner-sunrise" aria-hidden="true">
          <div className="solar-sky" />
          <div className="solar-rays" />
          <div className="rising-logo-wrap">
            <img className="rising-logo" src="/ai-rise-logo.png" alt="" />
          </div>
        </div>

        <section className="admin-login-card" aria-labelledby="admin-login-heading">
          <div className="admin-brand-row">
            <img className="brand-logo" src="/ai-rise-logo.png" alt="" />
            <span className="admin-brand-text">
              Ai-<em>Rise</em> Console
            </span>
          </div>

          <div className="eyebrow">Restricted access</div>
          <h1 id="admin-login-heading">
            Admin <span>Sign In.</span>
          </h1>
          <p className="admin-login-sub">
            Sign in with your administrator credentials to manage incoming client
            demo requests, upload requirements, and deliver demos automatically.
          </p>

          <form className="admin-login-form" onSubmit={handleLogin}>
            <div className="field">
              <label htmlFor="admin-username">Admin username</label>
              <input
                id="admin-username"
                name="username"
                type="text"
                required
                autoComplete="username"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter username"
              />
            </div>

            <div className="field">
              <label htmlFor="admin-password">Password</label>
              <div className="password-wrap">
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-pressed={showPassword}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {loginError && (
              <p className="field-error" role="alert">
                <span role="img" aria-label="Error">
                  ⚠
                </span>{" "}
                {loginError}
              </p>
            )}

            <button type="submit" className="btn admin-login-btn" disabled={loggingIn}>
              {loggingIn ? "Signing in…" : "Sign in to Admin Console ↗"}
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="admin-wrap admin-topbar-row">
          <div className="admin-brand-row">
            <img className="brand-logo" src="/ai-rise-logo.png" alt="" />
            <span className="admin-brand-text">
              Ai-<em>Rise</em> Admin
            </span>
            <span className="admin-mode-pill">
              Delivery mode: <strong>{deliveryMode.toUpperCase()}</strong>
            </span>
          </div>

          <div className="admin-top-actions">
            <button
              type="button"
              className="btn-admin-ghost"
              onClick={() => fetchLeads()}
            >
              ↻ Refresh feed
            </button>
            <button
              type="button"
              className="btn-admin-ghost"
              onClick={openSettingsModal}
            >
              ⚙ Automation &amp; Account
            </button>
            <button
              type="button"
              className="btn-admin-ghost"
              onClick={handleLogout}
            >
              Sign out ({adminUser})
            </button>
          </div>
        </div>
      </header>

      <main className="admin-wrap admin-main">
        {toast && (
          <div className="admin-toast" role="status" aria-live="polite">
            {toast}
          </div>
        )}

        <section className="admin-stats" aria-label="Pipeline metrics">
          <div className="stat-card">
            <span>Total Client Requests</span>
            <strong>{counts.total}</strong>
          </div>
          <div className="stat-card">
            <span>New / Awaiting Upload</span>
            <strong>{counts.newCount}</strong>
          </div>
          <div className="stat-card">
            <span>Requirements Ready</span>
            <strong>{counts.readyCount}</strong>
          </div>
          <div className="stat-card accent">
            <span>Delivered Automatically</span>
            <strong>{counts.deliveredCount}</strong>
          </div>
        </section>

        <section className="admin-controls">
          <search className="admin-search">
            <label htmlFor="lead-search" className="visually-hidden">
              Search client requests
            </label>
            <input
              id="lead-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search client name, email, business, or demo plan…"
            />
          </search>

          <div className="status-tabs" role="group" aria-label="Filter by status">
            {STATUS_FILTERS.map((status) => (
              <button
                key={status}
                type="button"
                className={`status-tab ${statusFilter === status ? "active" : ""}`}
                onClick={() => setStatusFilter(status)}
              >
                {status}
              </button>
            ))}
          </div>
        </section>

        <section className="table-panel" aria-labelledby="leads-table-caption">
          <div className="table-header-bar">
            <h2 id="leads-table-caption" className="table-panel-title">
              Live Client Demo Requests &amp; Automated Delivery Table
            </h2>
            <span className="table-count-pill">
              {filteredAndSortedLeads.length} shown
            </span>
          </div>

          <div
            tabIndex={0}
            role="region"
            aria-labelledby="leads-table-caption"
            className="table-wrapper"
          >
            <table className="admin-table">
              <caption className="visually-hidden">
                Live Client Demo Requests and Automated Delivery Table
              </caption>
            <thead>
              <tr>
                <th
                  scope="col"
                  aria-sort={sortConfig.key === "name" ? sortConfig.dir : undefined}
                >
                  <button
                    type="button"
                    aria-description="Sortable"
                    onClick={() => handleSort("name")}
                  >
                    Client Details <span aria-hidden="true">⇅</span>
                  </button>
                </th>
                <th
                  scope="col"
                  aria-sort={
                    sortConfig.key === "createdAt" ? sortConfig.dir : undefined
                  }
                >
                  <button
                    type="button"
                    aria-description="Sortable"
                    onClick={() => handleSort("createdAt")}
                  >
                    Submitted <span aria-hidden="true">⇅</span>
                  </button>
                </th>
                <th scope="col">Requested Demo Plans</th>
                <th scope="col">Format &amp; Timeline</th>
                <th scope="col">Client Goals</th>
                <th scope="col">Uploaded Requirements &amp; Demo</th>
                <th
                  scope="col"
                  aria-sort={sortConfig.key === "status" ? sortConfig.dir : undefined}
                >
                  <button
                    type="button"
                    aria-description="Sortable"
                    onClick={() => handleSort("status")}
                  >
                    Status <span aria-hidden="true">⇅</span>
                  </button>
                </th>
                <th scope="col">Automated Delivery</th>
              </tr>
            </thead>
            <tbody>
              {loadingLeads && leads.length === 0 ? (
                <tr>
                  <td colSpan={8} className="table-empty">
                    Loading client feed…
                  </td>
                </tr>
              ) : filteredAndSortedLeads.length === 0 ? (
                <tr>
                  <td colSpan={8} className="table-empty">
                    No client demo submissions match this filter yet. Submissions
                    from the public Custom Demo Builder automatically appear here.
                  </td>
                </tr>
              ) : (
                filteredAndSortedLeads.map((lead) => {
                  const files = lead.requirements?.files || [];
                  const isDelivered = lead.status === "Delivered";
                  const isBusy = busyLeadId === lead.id;

                  return (
                    <tr key={lead.id}>
                      <th>
                        <div className="cell-client-name">{lead.name}</div>
                        <div className="cell-client-email">{lead.email}</div>
                        {lead.company && (
                          <div className="cell-client-company">{lead.company}</div>
                        )}
                      </th>

                      <td>
                        <span className="cell-mono">{formatDate(lead.createdAt)}</span>
                      </td>

                      <td>
                        <div className="cell-tracks">
                          {(lead.demoTracks || []).map((t) => {
                            const focus = (lead.focusOptions?.[t.id] || []).join(", ");
                            return (
                              <div key={t.id} className="track-pill">
                                <strong>{t.title}</strong>
                                {focus && <span>{focus}</span>}
                              </div>
                            );
                          })}
                        </div>
                      </td>

                      <td>
                        <div className="cell-meta-stack">
                          <span>{lead.format || "live"}</span>
                          <small>{lead.timeline || "this-week"}</small>
                        </div>
                      </td>

                      <td>
                        <p className="cell-goals">
                          {lead.goals || <span className="muted-dash">No notes provided</span>}
                        </p>
                      </td>

                      <td>
                        <div className="cell-package">
                          <div className="pkg-summary">
                            {files.length > 0 ? (
                              <span>
                                📎 {files.length} file{files.length > 1 ? "s" : ""} attached
                              </span>
                            ) : (
                              <span className="muted-dash">No files yet</span>
                            )}
                            {lead.requirements?.demoUrl && (
                              <a
                                className="pkg-link"
                                href={lead.requirements.demoUrl}
                                target="_blank"
                                rel="noreferrer"
                              >
                                Demo link ↗
                              </a>
                            )}
                          </div>
                          {files.length > 0 && (
                            <ul className="pkg-file-list">
                              {files.map((f) => (
                                <li key={f.id}>{f.originalName}</li>
                              ))}
                            </ul>
                          )}
                          <button
                            type="button"
                            className="btn-row-upload"
                            onClick={() => openUploadModal(lead)}
                          >
                            {files.length > 0 || lead.requirements?.demoUrl
                              ? "Edit / Upload more"
                              : "+ Upload requirements"}
                          </button>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`status-badge status-${lead.status
                            .toLowerCase()
                            .replace(/\s+/g, "-")}`}
                        >
                          {isDelivered
                            ? "✓ Delivered"
                            : lead.status === "Requirements Uploaded"
                            ? "● Ready to Send"
                            : "○ New"}
                        </span>
                        {lead.delivery?.deliveredAt && (
                          <div className="delivery-receipt">
                            <small>{lead.delivery.dispatchStatus}</small>
                            <a
                              href={lead.delivery.portalUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              Client portal ↗
                            </a>
                          </div>
                        )}
                      </td>

                      <td>
                        <div className="row-actions">
                          <button
                            type="button"
                            className="btn btn-deliver"
                            disabled={isBusy}
                            onClick={() => triggerAutomatedDelivery(lead.id)}
                          >
                            {isBusy
                              ? "Sending…"
                              : isDelivered
                              ? "Resend Demo ↗"
                              : "Send Demo ↗"}
                          </button>
                          <button
                            type="button"
                            className="btn-row-delete"
                            aria-label={`Delete ${lead.name}`}
                            onClick={() => deleteLead(lead)}
                          >
                            ✕
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        </section>
      </main>

      {/* Native Modal Dialog for Uploading Requirements & Demo Package */}
      <dialog
        ref={uploadDialogRef}
        className="admin-dialog"
        aria-labelledby="upload-dialog-title"
      >
        {activeLead && (
          <div className="dialog-body">
            <div className="dialog-head">
              <div>
                <div className="eyebrow">Client requirement package</div>
                <h2 id="upload-dialog-title">
                  Upload for <span>{activeLead.name}</span>
                </h2>
                <p className="dialog-sub">
                  {activeLead.email}
                  {activeLead.company ? ` · ${activeLead.company}` : ""}
                </p>
              </div>
              <button
                type="button"
                className="dialog-close"
                aria-label="Close modal"
                onClick={closeUploadModal}
              >
                ×
              </button>
            </div>

            <div className="dialog-fields">
              <div className="field">
                <label htmlFor="req-files">
                  Upload demo files &amp; requirements (PDF, video, ZIP, images, docs)
                </label>
                <input
                  id="req-files"
                  type="file"
                  multiple
                  onChange={(e) =>
                    setQueuedFiles(Array.from(e.target.files || []))
                  }
                />
                {queuedFiles.length > 0 && (
                  <p className="field-hint">
                    Queued to upload: {queuedFiles.map((f) => f.name).join(", ")}
                  </p>
                )}
              </div>

              {(activeLead.requirements?.files || []).length > 0 && (
                <div className="attached-files-box">
                  <div className="attached-title">Already attached files</div>
                  <ul>
                    {activeLead.requirements.files.map((f) => (
                      <li key={f.id}>
                        <span>
                          {f.originalName} ({Math.max(1, Math.round(f.size / 1024))} KB)
                        </span>
                        <button
                          type="button"
                          onClick={() => removeAttachedFile(activeLead.id, f.id)}
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="field">
                <label htmlFor="req-demo-url">
                  Live interactive demo URL (optional)
                </label>
                <input
                  id="req-demo-url"
                  type="url"
                  value={reqDemoUrl}
                  onChange={(e) => setReqDemoUrl(e.target.value)}
                  placeholder="https://demo.ai-rise.in/client-preview"
                />
              </div>

              <div className="field">
                <label htmlFor="req-notes">
                  Tailored requirements &amp; delivery message for {activeLead.name}
                </label>
                <textarea
                  id="req-notes"
                  rows={4}
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                  placeholder="Walkthrough instructions, credentials, or requirement breakdown for this client…"
                />
              </div>
            </div>

            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn-ghost"
                disabled={savingReq}
                onClick={() => saveRequirements(false)}
              >
                {savingReq ? "Saving…" : "Save Requirements"}
              </button>
              <button
                type="button"
                className="btn"
                disabled={savingReq}
                onClick={() => saveRequirements(true)}
              >
                {savingReq
                  ? "Delivering…"
                  : "Upload & Send Demo Automatically ↗"}
              </button>
            </div>
          </div>
        )}
      </dialog>

      {/* Native Modal Dialog for Delivery Automation & Admin Credentials */}
      <dialog
        ref={settingsDialogRef}
        className="admin-dialog"
        aria-labelledby="settings-dialog-title"
      >
        <form className="dialog-body" onSubmit={handleSaveSettings}>
          <div className="dialog-head">
            <div>
              <div className="eyebrow">Automation &amp; Security</div>
              <h2 id="settings-dialog-title">
                Delivery &amp; <span>Admin Settings</span>
              </h2>
            </div>
            <button
              type="button"
              className="dialog-close"
              aria-label="Close settings"
              onClick={() => settingsDialogRef.current?.close()}
            >
              ×
            </button>
          </div>

          <div className="dialog-fields">
            <fieldset className="settings-group">
              <legend>Automated Email / Webhook Delivery</legend>
              <div className="field">
                <label htmlFor="delivery-mode">Delivery channel</label>
                <select
                  id="delivery-mode"
                  value={settingsForm.mode}
                  onChange={(e) =>
                    setSettingsForm((p) => ({ ...p, mode: e.target.value }))
                  }
                >
                  <option value="portal">
                    Client Demo Portal (Instant Link, No External Email Server)
                  </option>
                  <option value="resend">
                    Resend Email API (Automatic Email + Portal)
                  </option>
                  <option value="smtp">
                    Direct SMTP Server (Automatic Email + Portal)
                  </option>
                  <option value="webhook">
                    Automation Webhook (Make / Zapier / n8n + Portal)
                  </option>
                </select>
              </div>

              <div className="settings-two-col">
                <div className="field">
                  <label htmlFor="from-name">Sender name</label>
                  <input
                    id="from-name"
                    type="text"
                    value={settingsForm.fromName}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, fromName: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="from-email">Sender email</label>
                  <input
                    id="from-email"
                    type="email"
                    value={settingsForm.fromEmail}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, fromEmail: e.target.value }))
                    }
                  />
                </div>
              </div>

              {settingsForm.mode === "resend" && (
                <div className="field">
                  <label htmlFor="resend-key">
                    Resend API Key {settingsForm.hasResendKey ? "(saved)" : ""}
                  </label>
                  <input
                    id="resend-key"
                    type="password"
                    value={settingsForm.resendApiKey}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, resendApiKey: e.target.value }))
                    }
                    placeholder={
                      settingsForm.hasResendKey
                        ? "Leave blank to keep existing key"
                        : "re_..."
                    }
                  />
                </div>
              )}

              {settingsForm.mode === "webhook" && (
                <div className="field">
                  <label htmlFor="webhook-url">Automation Webhook URL</label>
                  <input
                    id="webhook-url"
                    type="url"
                    value={settingsForm.webhookUrl}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, webhookUrl: e.target.value }))
                    }
                    placeholder="https://hook.eu2.make.com/..."
                  />
                </div>
              )}

              {settingsForm.mode === "smtp" && (
                <>
                  <div className="settings-two-col">
                    <div className="field">
                      <label htmlFor="smtp-host">SMTP Host</label>
                      <input
                        id="smtp-host"
                        type="text"
                        value={settingsForm.smtpHost}
                        onChange={(e) =>
                          setSettingsForm((p) => ({ ...p, smtpHost: e.target.value }))
                        }
                        placeholder="smtp.gmail.com"
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="smtp-port">SMTP Port</label>
                      <input
                        id="smtp-port"
                        type="text"
                        inputMode="numeric"
                        value={settingsForm.smtpPort}
                        onChange={(e) =>
                          setSettingsForm((p) => ({ ...p, smtpPort: e.target.value }))
                        }
                      />
                    </div>
                  </div>
                  <div className="settings-two-col">
                    <div className="field">
                      <label htmlFor="smtp-user">SMTP Username</label>
                      <input
                        id="smtp-user"
                        type="text"
                        value={settingsForm.smtpUser}
                        onChange={(e) =>
                          setSettingsForm((p) => ({ ...p, smtpUser: e.target.value }))
                        }
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="smtp-pass">
                        SMTP Password {settingsForm.hasSmtpPass ? "(saved)" : ""}
                      </label>
                      <input
                        id="smtp-pass"
                        type="password"
                        value={settingsForm.smtpPass}
                        onChange={(e) =>
                          setSettingsForm((p) => ({ ...p, smtpPass: e.target.value }))
                        }
                        placeholder={
                          settingsForm.hasSmtpPass
                            ? "Leave blank to keep existing"
                            : "App password"
                        }
                      />
                    </div>
                  </div>
                </>
              )}
            </fieldset>

            <fieldset className="settings-group">
              <legend>Admin Account Credentials</legend>
              <div className="settings-two-col">
                <div className="field">
                  <label htmlFor="new-admin-user">Admin username</label>
                  <input
                    id="new-admin-user"
                    type="text"
                    minLength={3}
                    value={settingsForm.newUsername}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, newUsername: e.target.value }))
                    }
                  />
                </div>
                <div className="field">
                  <label htmlFor="new-admin-pass">New password (optional)</label>
                  <input
                    id="new-admin-pass"
                    type="password"
                    minLength={6}
                    value={settingsForm.newPassword}
                    onChange={(e) =>
                      setSettingsForm((p) => ({ ...p, newPassword: e.target.value }))
                    }
                    placeholder="Leave blank to keep current"
                  />
                </div>
              </div>
            </fieldset>
          </div>

          <div className="dialog-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => settingsDialogRef.current?.close()}
            >
              Cancel
            </button>
            <button type="submit" className="btn" disabled={savingSettings}>
              {savingSettings ? "Saving…" : "Save Settings"}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
