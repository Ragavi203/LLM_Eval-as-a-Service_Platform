import React from 'react';
import './globals.css';

export const metadata = {
  title: 'LLM Eval-as-a-Service',
  description:
    'Evaluate LLM outputs for relevance, faithfulness, hallucination, safety, and toxicity with a production-ready web UI.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="app-body">
        <div className="app-shell">
          <header className="app-header">
            <div className="app-brand">
              <div className="app-logo-orb" />
              <div>
                <h1 className="app-title">LLM Eval-as-a-Service</h1>
                <p className="app-subtitle">
                  Professional-grade evaluation for LLM outputs – relevance, faithfulness,
                  hallucination, safety, toxicity.
                </p>
              </div>
            </div>
            <nav className="app-nav">
              <a href="/" className="app-nav-link app-nav-link--primary">
                Run Eval
              </a>
              <a href="/history" className="app-nav-link">
                History
              </a>
            </nav>
          </header>

          {children}

          <footer className="app-footer">
            <span>Built for serious LLM evaluation workflows.</span>
            <span className="app-footer-dot">•</span>
            <span>Built by Ragavi.</span>
          </footer>
        </div>
      </body>
    </html>
  );
}

