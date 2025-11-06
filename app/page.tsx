"use client";

import { useState } from "react";

type DiagnoseResponse = {
  domain: string;
  dns: Record<string, string[]>;
  http: {
    http?: { ok: boolean; status?: number; error?: string; location?: string | null; finalUrl?: string | null };
    https?: { ok: boolean; status?: number; error?: string; location?: string | null; finalUrl?: string | null };
  };
  ssl: {
    present: boolean;
    error?: string;
    subjectCN?: string;
    issuer?: string;
    validFrom?: string;
    validTo?: string;
    daysRemaining?: number;
    san?: string;
  };
};

export default function Page() {
  const [domain, setDomain] = useState("");
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<DiagnoseResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setData(null);
    const d = domain.trim().toLowerCase();
    if (!d) { setError("Enter a domain"); return; }
    setLoading(true);
    try {
      const res = await fetch(`/api/diagnose?domain=${encodeURIComponent(d)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed");
      setData(json);
    } catch (err: any) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 8 }}>Domain Doctor</h1>
      <p style={{ opacity: 0.85, marginBottom: 20 }}>Quickly diagnose Hostinger-style DNS, HTTP, and SSL issues for any domain.</p>
      <form onSubmit={onSubmit} style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
        <input
          value={domain}
          onChange={(e) => setDomain(e.target.value)}
          placeholder="example.com"
          style={{
            flex: 1,
            padding: '12px 14px',
            borderRadius: 10,
            border: '1px solid #2b3455',
            background: '#0f1630',
            color: 'white'
          }}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <button
          type="submit"
          disabled={loading}
          style={{
            padding: '12px 16px',
            borderRadius: 10,
            background: loading ? '#334' : '#5865f2',
            color: 'white',
            border: 'none',
            cursor: loading ? 'default' : 'pointer',
            fontWeight: 700
          }}
        >{loading ? 'Diagnosing?' : 'Diagnose'}</button>
      </form>

      {error && (
        <div style={{ background: '#260d0d', border: '1px solid #612222', padding: 12, borderRadius: 8, marginBottom: 16 }}>
          {error}
        </div>
      )}

      {data && (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 16 }}>
          <section style={{ background: '#0f1630', border: '1px solid #273255', borderRadius: 12, padding: 16 }}>
            <h2 style={{ marginTop: 0 }}>DNS</h2>
            <ul>
              {Object.entries(data.dns).map(([type, values]) => (
                <li key={type}>
                  <strong>{type}:</strong> {values.length ? values.join(', ') : '?'}
                </li>
              ))}
            </ul>
          </section>

          <section style={{ background: '#0f1630', border: '1px solid #273255', borderRadius: 12, padding: 16 }}>
            <h2 style={{ marginTop: 0 }}>HTTP</h2>
            <div>
              <p><strong>http://</strong> {data.http.http?.ok ? `OK (${data.http.http?.status})` : `Error${data.http.http?.status ? ` (${data.http.http?.status})` : ''}${data.http.http?.error ? ` ? ${data.http.http?.error}` : ''}`}</p>
              {data.http.http?.location && <p style={{ opacity: 0.8 }}>Location: {data.http.http.location}</p>}
              {data.http.http?.finalUrl && <p style={{ opacity: 0.8 }}>Final URL: {data.http.http.finalUrl}</p>}
            </div>
            <div>
              <p><strong>https://</strong> {data.http.https?.ok ? `OK (${data.http.https?.status})` : `Error${data.http.https?.status ? ` (${data.http.https?.status})` : ''}${data.http.https?.error ? ` ? ${data.http.https?.error}` : ''}`}</p>
              {data.http.https?.location && <p style={{ opacity: 0.8 }}>Location: {data.http.https.location}</p>}
              {data.http.https?.finalUrl && <p style={{ opacity: 0.8 }}>Final URL: {data.http.https.finalUrl}</p>}
            </div>
          </section>

          <section style={{ background: '#0f1630', border: '1px solid #273255', borderRadius: 12, padding: 16 }}>
            <h2 style={{ marginTop: 0 }}>SSL</h2>
            {data.ssl.present ? (
              <ul>
                <li><strong>Subject CN:</strong> {data.ssl.subjectCN || '?'}</li>
                <li><strong>Issuer:</strong> {data.ssl.issuer || '?'}</li>
                <li><strong>Valid From:</strong> {data.ssl.validFrom || '?'}</li>
                <li><strong>Valid To:</strong> {data.ssl.validTo || '?'}</li>
                <li><strong>Days Remaining:</strong> {data.ssl.daysRemaining ?? '?'}</li>
                {data.ssl.san && <li><strong>SAN:</strong> {data.ssl.san}</li>}
              </ul>
            ) : (
              <p>{data.ssl.error || 'No certificate detected'}</p>
            )}
          </section>
        </div>
      )}

      <p style={{ marginTop: 20, opacity: 0.7, fontSize: 12 }}>
        Tip: For Hostinger, ensure your domain points to Hostinger nameservers or your A record points to your hosting IP, then issue an SSL certificate from hPanel.
      </p>
    </main>
  );
}
