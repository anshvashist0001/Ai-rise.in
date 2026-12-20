import { useEffect, useState } from "react";

export default function ClientDelivery({ token, onBackHome }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/delivery/${encodeURIComponent(token)}`);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Demo package not found.");
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <section className="planner-page" aria-labelledby="delivery-heading">
      <div className="sunrise-stage planner-sunrise" aria-hidden="true">
        <div className="solar-sky" />
        <div className="solar-rays" />
        <div className="solar-corona" />
        <div className="rising-logo-wrap">
          <img className="rising-logo" src="/ai-rise-logo.png" alt="" />
        </div>
      </div>

      <div className="wrap planner-wrap">
        <button type="button" className="back-link" onClick={onBackHome}>
          <span aria-hidden="true">←</span> Back to Ai-Rise home
        </button>

        {loading ? (
          <div className="planner-confirmation">
            <p>Loading your custom demo package…</p>
          </div>
        ) : error ? (
          <div className="planner-confirmation">
            <div className="eyebrow">Demo portal</div>
            <h1 id="delivery-heading">
              Package <span>unavailable.</span>
            </h1>
            <p>{error}</p>
          </div>
        ) : (
          <div className="planner-confirmation" style={{ maxWidth: 840 }}>
            <div className="eyebrow">Your custom Ai-Rise demo</div>
            <h1 id="delivery-heading">
              Ready for you, <span>{data.client?.name}.</span>
            </h1>
            <p>
              {data.requirements?.notes ||
                "We prepared your tailored demo package and requirement files below."}
            </p>

            <div className="blueprint-review">
              <div className="blueprint-meta">
                {data.client?.company && (
                  <span>
                    <strong>Business:</strong> {data.client.company}
                  </span>
                )}
                <span>
                  <strong>Format:</strong> {data.client?.format}
                </span>
              </div>

              <ul className="blueprint-list">
                {(data.client?.demoTracks || []).map((track) => {
                  const picks = data.client?.focusOptions?.[track.id] || [];
                  return (
                    <li key={track.id}>
                      <strong>{track.title}</strong>
                      {picks.length > 0 && <span> — {picks.join(" · ")}</span>}
                    </li>
                  );
                })}
              </ul>
            </div>

            {data.requirements?.demoUrl && (
              <div className="actions" style={{ marginTop: 22 }}>
                <a
                  className="btn"
                  href={data.requirements.demoUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open Interactive Demo <span className="arrow">↗</span>
                </a>
              </div>
            )}

            {(data.requirements?.files || []).length > 0 && (
              <div style={{ marginTop: 28 }}>
                <h2 style={{ fontSize: 19, marginBottom: 12, color: "var(--ray-ivory)" }}>
                  Attached Requirements &amp; Demo Files
                </h2>
                <div className="summary-list">
                  {data.requirements.files.map((file) => (
                    <li
                      key={file.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <div>
                        <div className="summary-track-name">{file.originalName}</div>
                        <div className="summary-track-picks muted">
                          {Math.max(1, Math.round(file.size / 1024))} KB
                        </div>
                      </div>
                      <a
                        className="btn btn-ghost"
                        style={{ minHeight: 38, padding: "0 14px" }}
                        href={`/api/delivery/${encodeURIComponent(token)}/files/${file.id}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Download / View ↗
                      </a>
                    </li>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
