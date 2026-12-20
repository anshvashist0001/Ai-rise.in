import { useRef, useState } from "react";

export const DEMO_TRACKS = [
  {
    id: "website",
    code: "01 / DIGITAL",
    title: "Website development demo",
    summary:
      "See a modern, fast, conversion-focused website tailored to your brand identity and customer journey.",
    optionsLegend: "Website demo focus",
    options: [
      "High-converting landing page",
      "Full company website refresh",
      "Interactive product showcase",
      "Booking & lead-capture flow",
    ],
  },
  {
    id: "ai-agent",
    code: "02 / CONVERSATION",
    title: "AI agent demo",
    summary:
      "Test a trained conversational assistant that answers customer questions, qualifies leads, and guides visitors 24/7.",
    optionsLegend: "AI agent role",
    options: [
      "Customer support & FAQ concierge",
      "Lead qualification & booking agent",
      "Website sales guide",
      "Internal team knowledge assistant",
    ],
  },
  {
    id: "automation",
    code: "03 / WORKFLOWS",
    title: "Business automation demo",
    summary:
      "Watch repetitive tasks run automatically across your email, CRM, spreadsheets, and scheduling tools.",
    optionsLegend: "Automation workflow",
    options: [
      "Instant lead routing & follow-up",
      "Email, invoice & document triage",
      "CRM & spreadsheet sync",
      "Automated weekly reporting",
    ],
  },
  {
    id: "social-media",
    code: "04 / VISIBILITY",
    title: "Social media management demo",
    summary:
      "Explore an AI-assisted content engine for consistent posts, brand storytelling, and campaign momentum.",
    optionsLegend: "Social media focus",
    options: [
      "Content calendar & post generation",
      "Short-form video & reel scripts",
      "Brand voice & PR messaging kit",
      "Multi-channel scheduling workflow",
    ],
  },
];

const DEMO_FORMATS = [
  {
    id: "live",
    label: "Live 20-min walkthrough",
    detail: "Interactive screen-share tailored to your goals",
  },
  {
    id: "prototype",
    label: "Interactive preview link",
    detail: "Explore a custom sandbox at your own pace",
  },
  {
    id: "video",
    label: "Tailored video breakdown",
    detail: "A concise recorded demo sent straight to your inbox",
  },
];

const TIMELINES = [
  { id: "this-week", label: "This week" },
  { id: "two-weeks", label: "In 2–4 weeks" },
  { id: "exploring", label: "Just exploring ideas" },
];

export default function DemoPlanner({ onBackHome, onCardPointerMove }) {
  const [selectedTracks, setSelectedTracks] = useState(["website"]);
  const [selectedOptions, setSelectedOptions] = useState({
    website: ["High-converting landing page"],
    "ai-agent": [],
    automation: [],
    "social-media": [],
  });
  const [format, setFormat] = useState("live");
  const [timeline, setTimeline] = useState("this-week");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");
  const [goals, setGoals] = useState("");

  const [touched, setTouched] = useState({ name: false, email: false });
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [copied, setCopied] = useState(false);

  const tracksFieldsetRef = useRef(null);
  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const confirmationRef = useRef(null);

  const toggleTrack = (trackId) => {
    setSelectedTracks((prev) => {
      if (prev.includes(trackId)) {
        return prev.filter((id) => id !== trackId);
      }
      return [...prev, trackId];
    });
  };

  const toggleOption = (trackId, option) => {
    setSelectedOptions((prev) => {
      const current = prev[trackId] || [];
      const next = current.includes(option)
        ? current.filter((item) => item !== option)
        : [...current, option];
      return { ...prev, [trackId]: next };
    });
  };

  const isNameInvalid =
    (touched.name || submitAttempted) && name.trim().length < 2;
  const isEmailInvalid =
    (touched.email || submitAttempted) &&
    (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()));
  const isTracksInvalid = submitAttempted && selectedTracks.length === 0;

  const chosenTrackDetails = DEMO_TRACKS.filter((track) =>
    selectedTracks.includes(track.id)
  );
  const chosenFormat = DEMO_FORMATS.find((item) => item.id === format);
  const chosenTimeline = TIMELINES.find((item) => item.id === timeline);

  const buildSummaryText = () => {
    const trackLines = chosenTrackDetails.map((track) => {
      const picks = selectedOptions[track.id] || [];
      const focusPart = picks.length ? ` (${picks.join(", ")})` : "";
      return `- ${track.title}${focusPart}`;
    });

    return [
      `Custom Ai-Rise Demo Request`,
      `Name: ${name.trim()}`,
      `Email: ${email.trim()}`,
      company.trim() ? `Business / Website: ${company.trim()}` : null,
      `Format: ${chosenFormat?.label || format}`,
      `Timeline: ${chosenTimeline?.label || timeline}`,
      ``,
      `Selected Demo Plans:`,
      ...trackLines,
      goals.trim() ? `\nGoals & Notes:\n${goals.trim()}` : null,
    ]
      .filter(Boolean)
      .join("\n");
  };

  const mailtoHref = `mailto:info@ai-rise.in?subject=${encodeURIComponent(
    `Custom Ai-Rise Demo (${chosenTrackDetails.map((t) => t.title).join(" + ")})`
  )}&body=${encodeURIComponent(buildSummaryText())}`;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitAttempted(true);
    setSubmitError("");

    if (selectedTracks.length === 0) {
      tracksFieldsetRef.current?.focus();
      return;
    }

    if (name.trim().length < 2) {
      nameRef.current?.focus();
      return;
    }

    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      emailRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          company: company.trim(),
          goals: goals.trim(),
          demoTracks: chosenTrackDetails.map((t) => ({ id: t.id, title: t.title })),
          focusOptions: selectedOptions,
          format,
          timeline,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not submit your request.");
      }
      setSubmitted(true);
      requestAnimationFrame(() => {
        confirmationRef.current?.focus();
      });
    } catch (err) {
      setSubmitError(err.message || "Unable to submit right now.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(buildSummaryText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="planner-page" aria-labelledby="planner-heading">
      <div className="sunrise-stage planner-sunrise" aria-hidden="true">
        <div className="solar-sky" />
        <div className="solar-rays" />
        <div className="solar-corona" />
        <div className="rising-logo-wrap">
          <img className="rising-logo" src="/ai-rise-logo.png" alt="" />
        </div>
      </div>

      <div className="wrap planner-wrap">
        <div className="planner-top">
          <button
            type="button"
            className="back-link"
            onClick={onBackHome}
          >
            <span aria-hidden="true">←</span> Back to Ai-Rise home
          </button>

          <div className="planner-header">
            <div className="eyebrow">Custom demo builder</div>
            <h1 id="planner-heading" tabIndex={-1}>
              Shape your free <span>demo plan.</span>
            </h1>
            <p className="planner-sub">
              Pick one or combine multiple areas below, customize what you want
              to see in action, and we’ll tailor a practical walkthrough around
              your business.
            </p>
          </div>
        </div>

        {submitted ? (
          <div
            className="planner-confirmation"
            ref={confirmationRef}
            tabIndex={-1}
            role="status"
            aria-live="polite"
          >
            <div className="eyebrow">Request received</div>
            <h2>
              Your custom demo plan is <span>submitted.</span>
            </h2>
            <p>
              Thanks, <strong>{name.trim()}</strong>. Your tailored demo request
              has been saved for our team. We’ll prepare your custom demo
              requirements and deliver your package to{" "}
              <strong>{email.trim()}</strong>.
            </p>

            <div className="blueprint-review">
              <div className="blueprint-meta">
                <span>
                  <strong>Format:</strong> {chosenFormat?.label}
                </span>
                <span>
                  <strong>Timeline:</strong> {chosenTimeline?.label}
                </span>
                {company.trim() && (
                  <span>
                    <strong>Business:</strong> {company.trim()}
                  </span>
                )}
              </div>
              <ul className="blueprint-list">
                {chosenTrackDetails.map((track) => {
                  const picks = selectedOptions[track.id] || [];
                  return (
                    <li key={track.id}>
                      <strong>{track.title}</strong>
                      {picks.length > 0 && (
                        <span> — {picks.join(" · ")}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
              {goals.trim() && (
                <p className="blueprint-notes">
                  <strong>Notes:</strong> {goals.trim()}
                </p>
              )}
            </div>

            <div className="actions">
              <a className="btn" href={mailtoHref}>
                Send via email app <span className="arrow">↗</span>
              </a>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={handleCopySummary}
              >
                {copied ? "Copied summary ✓" : "Copy demo summary"}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setSubmitted(false)}
              >
                Edit demo plan
              </button>
            </div>
          </div>
        ) : (
          <div className="planner-grid">
            <form
              id="demo-planner-form"
              className="planner-form"
              onSubmit={handleSubmit}
              noValidate
              aria-labelledby="planner-heading"
            >
              <fieldset
                className="planner-fieldset"
                ref={tracksFieldsetRef}
                tabIndex={-1}
                aria-invalid={isTracksInvalid ? "true" : "false"}
                aria-describedby={isTracksInvalid ? "tracks-error" : undefined}
              >
                <legend className="fieldset-legend">
                  1. Choose your demo plan(s)
                </legend>
                <p className="fieldset-hint">
                  Select one or combine multiple tracks to customize your demo.
                </p>

                {isTracksInvalid && (
                  <p id="tracks-error" className="field-error" role="alert">
                    <span role="img" aria-label="Error">
                      ⚠
                    </span>{" "}
                    Please select at least one demo option to continue.
                  </p>
                )}

                <div className="track-grid">
                  {DEMO_TRACKS.map((track) => {
                    const checked = selectedTracks.includes(track.id);
                    const inputId = `track-${track.id}`;
                    return (
                      <div
                        key={track.id}
                        className={`track-card spotlight-card ${
                          checked ? "selected" : ""
                        }`}
                        onPointerMove={onCardPointerMove}
                      >
                        <input
                          type="checkbox"
                          id={inputId}
                          name="demoTracks"
                          value={track.id}
                          checked={checked}
                          onChange={() => toggleTrack(track.id)}
                          className="visually-hidden track-checkbox"
                        />
                        <label htmlFor={inputId} className="track-label">
                          <div className="track-top">
                            <span className="track-code">{track.code}</span>
                            <span className="track-check" aria-hidden="true">
                              {checked ? "Selected ✓" : "+ Add"}
                            </span>
                          </div>
                          <h3>{track.title}</h3>
                          <p>{track.summary}</p>
                        </label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>

              {chosenTrackDetails.length > 0 && (
                <fieldset className="planner-fieldset">
                  <legend className="fieldset-legend">
                    2. Customize focus areas
                  </legend>
                  <p className="fieldset-hint">
                    Fine-tune what you want us to demonstrate inside your chosen
                    tracks.
                  </p>
                  <div className="focus-groups">
                    {chosenTrackDetails.map((track) => (
                      <div key={track.id} className="focus-group">
                        <div className="focus-group-title">
                          {track.optionsLegend}
                        </div>
                        <div className="chip-row">
                          {track.options.map((option) => {
                            const active = (
                              selectedOptions[track.id] || []
                            ).includes(option);
                            const optId = `opt-${track.id}-${option
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, "-")}`;
                            return (
                              <div key={option} className="chip-item">
                                <input
                                  type="checkbox"
                                  id={optId}
                                  name={`focus-${track.id}`}
                                  value={option}
                                  checked={active}
                                  onChange={() =>
                                    toggleOption(track.id, option)
                                  }
                                  className="visually-hidden chip-input"
                                />
                                <label
                                  htmlFor={optId}
                                  className={`chip-label ${
                                    active ? "active" : ""
                                  }`}
                                >
                                  {option}
                                </label>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </fieldset>
              )}

              <fieldset className="planner-fieldset">
                <legend className="fieldset-legend">
                  3. Preferred demo format
                </legend>
                <div className="format-grid">
                  {DEMO_FORMATS.map((item) => {
                    const fmtId = `format-${item.id}`;
                    const isChecked = format === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`format-card ${isChecked ? "selected" : ""}`}
                      >
                        <input
                          type="radio"
                          id={fmtId}
                          name="demoFormat"
                          value={item.id}
                          checked={isChecked}
                          onChange={() => setFormat(item.id)}
                          className="visually-hidden format-radio"
                        />
                        <label htmlFor={fmtId} className="format-label">
                          <strong>{item.label}</strong>
                          <span>{item.detail}</span>
                        </label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="planner-fieldset">
                <legend className="fieldset-legend">4. Target timeline</legend>
                <div className="chip-row">
                  {TIMELINES.map((item) => {
                    const tlId = `timeline-${item.id}`;
                    const isChecked = timeline === item.id;
                    return (
                      <div key={item.id} className="chip-item">
                        <input
                          type="radio"
                          id={tlId}
                          name="timeline"
                          value={item.id}
                          checked={isChecked}
                          onChange={() => setTimeline(item.id)}
                          className="visually-hidden chip-input"
                        />
                        <label
                          htmlFor={tlId}
                          className={`chip-label ${isChecked ? "active" : ""}`}
                        >
                          {item.label}
                        </label>
                      </div>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="planner-fieldset">
                <legend className="fieldset-legend">
                  5. Where should we send your custom demo?
                </legend>

                <div className="form-fields">
                  <div className="field">
                    <label htmlFor="demo-name">
                      Your name <span aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={nameRef}
                      id="demo-name"
                      name="name"
                      type="text"
                      required
                      minLength={2}
                      autoComplete="name"
                      enterKeyHint="next"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onBlur={() =>
                        setTouched((prev) => ({ ...prev, name: true }))
                      }
                      aria-invalid={isNameInvalid ? "true" : "false"}
                      aria-describedby={
                        isNameInvalid ? "demo-name-error" : undefined
                      }
                      className={isNameInvalid ? "input-error" : ""}
                      placeholder="Alex Rivera"
                    />
                    {isNameInvalid && (
                      <p id="demo-name-error" className="field-error">
                        <span role="img" aria-label="Error">
                          ⚠
                        </span>{" "}
                        Please enter your name (at least 2 characters).
                      </p>
                    )}
                  </div>

                  <div className="field">
                    <label htmlFor="demo-email">
                      Work email <span aria-hidden="true">*</span>
                    </label>
                    <span id="demo-email-hint" className="field-hint">
                      Format: you@company.com
                    </span>
                    <input
                      ref={emailRef}
                      id="demo-email"
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="next"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      onBlur={() =>
                        setTouched((prev) => ({ ...prev, email: true }))
                      }
                      aria-invalid={isEmailInvalid ? "true" : "false"}
                      aria-describedby={
                        isEmailInvalid
                          ? "demo-email-hint demo-email-error"
                          : "demo-email-hint"
                      }
                      className={isEmailInvalid ? "input-error" : ""}
                      placeholder="alex@company.com"
                    />
                    {isEmailInvalid && (
                      <p id="demo-email-error" className="field-error">
                        <span role="img" aria-label="Error">
                          ⚠
                        </span>{" "}
                        Enter an email address in the format you@company.com.
                      </p>
                    )}
                  </div>

                  <div className="field">
                    <label htmlFor="demo-company">
                      Business name or website (optional)
                    </label>
                    <input
                      id="demo-company"
                      name="company"
                      type="text"
                      autoComplete="organization"
                      enterKeyHint="next"
                      value={company}
                      onChange={(e) => setCompany(e.target.value)}
                      placeholder="Sunrise Studio · sunrisestudio.com"
                    />
                  </div>

                  <div className="field">
                    <label htmlFor="demo-goals">
                      What would you like this demo to solve? (optional)
                    </label>
                    <textarea
                      id="demo-goals"
                      name="goals"
                      rows={3}
                      value={goals}
                      onChange={(e) => setGoals(e.target.value)}
                      placeholder="Share a quick goal—e.g. automate incoming inquiries or redesign our homepage."
                    />
                  </div>
                </div>
              </fieldset>

              {submitError && (
                <p className="field-error" role="alert">
                  <span role="img" aria-label="Error">
                    ⚠
                  </span>{" "}
                  {submitError}
                </p>
              )}

              <div className="planner-mobile-submit">
                <button type="submit" className="btn" disabled={submitting}>
                  {submitting ? "Submitting…" : "Build my custom demo"}{" "}
                  <span className="arrow">↗</span>
                </button>
              </div>
            </form>

            <aside className="planner-summary" aria-label="Demo summary">
              <div className="summary-card">
                <div className="eyebrow">Your custom blueprint</div>
                <h3>
                  {selectedTracks.length === 0
                    ? "Select a demo track"
                    : `${selectedTracks.length} demo ${
                        selectedTracks.length === 1 ? "track" : "tracks"
                      } selected`}
                </h3>

                {chosenTrackDetails.length > 0 ? (
                  <ul className="summary-list">
                    {chosenTrackDetails.map((track) => {
                      const picks = selectedOptions[track.id] || [];
                      return (
                        <li key={track.id}>
                          <div className="summary-track-name">{track.title}</div>
                          {picks.length > 0 ? (
                            <div className="summary-track-picks">
                              {picks.join(" · ")}
                            </div>
                          ) : (
                            <div className="summary-track-picks muted">
                              General overview
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="summary-empty">
                    Choose Website development, AI agent, Business automation,
                    or Social media management to customize your session.
                  </p>
                )}

                <div className="summary-meta">
                  <div>
                    <span>Format</span>
                    <strong>{chosenFormat?.label}</strong>
                  </div>
                  <div>
                    <span>Timeline</span>
                    <strong>{chosenTimeline?.label}</strong>
                  </div>
                </div>

                <button
                  type="submit"
                  form="demo-planner-form"
                  className="btn summary-submit"
                  disabled={submitting}
                >
                  {submitting ? "Submitting…" : "Build my custom demo"}{" "}
                  <span className="arrow">↗</span>
                </button>
                <p className="summary-footnote">
                  Free &amp; zero obligation. Tailored around your business.
                </p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
