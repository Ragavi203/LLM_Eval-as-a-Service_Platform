'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { API_BASE_URL } from '../config';

type EvalSummary = {
  eval_id: string;
  created_at: string;
  prompt_preview: string;
  best_overall_score: number;
  cost_usd?: number | null;
};

type EvalListResponse = {
  evaluations: EvalSummary[];
};

export default function HistoryPage() {
  const [data, setData] = useState<EvalSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`${API_BASE_URL}/evals?limit=20`);
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Backend error: ${res.status} ${text}`);
        }
        const payload: EvalListResponse = await res.json();
        setData(payload.evaluations);
      } catch (err: any) {
        setError(err.message ?? 'Failed to load history');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  return (
    <main className="page">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Evaluation history</h2>
            <p className="card-subtitle">
              Recent evaluations across your prompts and models. Use this to spot regressions
              and track improvements over time.
            </p>
          </div>
        </div>

        {loading && <p className="card-subtitle">Loading…</p>}
        {error && <p className="error-banner">{error}</p>}
        {!loading && !error && data.length === 0 && (
          <p className="card-subtitle">
            No evaluations yet. Run one from the home page – new runs will show up here
            automatically.
          </p>
        )}
        {!loading && !error && data.length > 0 && (
          <div className="history-table-wrapper">
            <table className="history-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Prompt</th>
                  <th>Best score</th>
                  <th>Cost</th>
                  <th>Eval ID</th>
                </tr>
              </thead>
              <tbody>
                {data.map((e) => (
                  <tr key={e.eval_id}>
                    <td>{new Date(e.created_at).toLocaleString()}</td>
                    <td style={{ maxWidth: 260, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {e.prompt_preview || '(prompt)'}
                    </td>
                    <td style={{ color: '#4f46e5', fontWeight: 600 }}>
                      {e.best_overall_score.toFixed(3)}
                    </td>
                    <td>
                      {e.cost_usd != null ? `$${e.cost_usd.toFixed(4)}` : '—'}
                    </td>
                    <td className="code" style={{ maxWidth: 220, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      <Link href={`/eval/${e.eval_id}`}>{e.eval_id}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}


