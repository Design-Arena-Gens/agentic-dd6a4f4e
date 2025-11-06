export const metadata = {
  title: "Domain Doctor",
  description: "Diagnose DNS, HTTP, and SSL issues",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{
        fontFamily: 'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Ubuntu, Cantarell, Noto Sans, Helvetica, Arial',
        background: '#0b1020',
        color: '#e6e9f0',
        minHeight: '100vh',
      }}>
        <div style={{ maxWidth: 960, margin: '0 auto', padding: '24px' }}>
          {children}
        </div>
      </body>
    </html>
  );
}
