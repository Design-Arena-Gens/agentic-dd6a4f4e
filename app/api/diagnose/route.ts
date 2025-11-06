import https from 'https';
import { NextRequest } from 'next/server';

function isValidDomain(domain: string): boolean {
  // Basic domain validation (no protocol, no path)
  return /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain) && !domain.includes('/') && !domain.includes(' ');
}

async function dnsResolve(domain: string, type: string) {
  const url = `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=${encodeURIComponent(type)}`;
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return [] as string[];
    const json = await res.json();
    const answers = json?.Answer as Array<{ data: string }> | undefined;
    if (!answers) return [] as string[];
    return answers.map(a => a.data);
  } catch {
    return [] as string[];
  }
}

async function tryFetch(url: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(url, { redirect: 'manual', signal: controller.signal, cache: 'no-store' });
    const location = res.headers.get('location');
    const finalUrl = res.headers.get('content-location') || null; // best effort
    return { ok: res.ok || (res.status >= 200 && res.status < 400), status: res.status, location, finalUrl };
  } catch (err: any) {
    return { ok: false, error: err?.name === 'AbortError' ? 'Timeout' : (err?.message || 'Network error') };
  } finally {
    clearTimeout(timeout);
  }
}

function getCertificate(domain: string): Promise<{
  present: boolean;
  error?: string;
  subjectCN?: string;
  issuer?: string;
  validFrom?: string;
  validTo?: string;
  daysRemaining?: number;
  san?: string;
}> {
  return new Promise((resolve) => {
    const req = https.request({
      method: 'GET',
      host: domain,
      servername: domain,
      port: 443,
      path: '/',
      rejectUnauthorized: false, // we still want to read the cert even if invalid
      timeout: 10000,
    }, (res) => {
      const cert = (res.socket as any).getPeerCertificate?.();
      if (!cert || Object.keys(cert).length === 0) {
        resolve({ present: false, error: 'No certificate presented' });
        res.resume();
        return;
      }
      const validTo = cert.valid_to ? new Date(cert.valid_to) : undefined;
      const now = new Date();
      const ms = validTo ? (validTo.getTime() - now.getTime()) : undefined;
      const daysRemaining = typeof ms === 'number' ? Math.floor(ms / (1000 * 60 * 60 * 24)) : undefined;
      resolve({
        present: true,
        subjectCN: cert.subject?.CN,
        issuer: cert.issuer?.CN,
        validFrom: cert.valid_from,
        validTo: cert.valid_to,
        daysRemaining,
        san: cert.subjectaltname,
      });
      res.resume();
    });

    req.on('error', (err) => {
      resolve({ present: false, error: err.message });
    });

    req.on('timeout', () => {
      req.destroy(new Error('Timeout'));
    });

    req.end();
  });
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const domain = (searchParams.get('domain') || '').trim().toLowerCase();
  if (!isValidDomain(domain)) {
    return new Response(JSON.stringify({ error: 'Invalid domain' }), { status: 400 });
  }

  const [a, aaaa, cname, ns, txt] = await Promise.all([
    dnsResolve(domain, 'A'),
    dnsResolve(domain, 'AAAA'),
    dnsResolve(domain, 'CNAME'),
    dnsResolve(domain, 'NS'),
    dnsResolve(domain, 'TXT'),
  ]);

  const [http, httpsRes, cert] = await Promise.all([
    tryFetch(`http://${domain}`),
    tryFetch(`https://${domain}`),
    getCertificate(domain),
  ]);

  const body = {
    domain,
    dns: { A: a, AAAA: aaaa, CNAME: cname, NS: ns, TXT: txt },
    http: { http, https: httpsRes },
    ssl: cert,
  };

  return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
