'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { API_BASE_URL } from '../../config';

type DimensionScore = {
  dimension: string;
  score: number;
  label?: string | null;
  reasoning: string;
};

type CandidateEvalResult = {
  candidate_id: string;
  overall_score: number;
  dimension_scores: DimensionScore[];
};

type Candidate = {
  id: string;
  model?: string | null;
  content: string;
};

type EvalDetailResponse = {
  eval_id: string;
  results: CandidateEvalResult[];
  created_at: string;
  from_cache: boolean;
  cost_usd?: number | null;
  prompt: string;
  reference?: string | null;
  candidates: Candidate[];
};

export default function EvalDetailPage({
  params,
}: {
  params: { id: string };
}) {
  const { id } = params;
  const [data, setData] = useState<EvalDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/eval/${id}`);
        if (!res.ok) {
          const text = await res.text();
          throw new Error(`Backend error: ${res.status} ${text}`);
        }
        const payload: EvalDetailResponse = await res.json();
        setData(payload);
      } catch (err: any) {
        setError(err.message ?? 'Failed to load evaluation');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [id]);

  const byCandidateId =
    data?.results.reduce<Record<string, CandidateEvalResult>>((acc, r) => {
      acc[r.candidate_id] = r;
      return acc;
    }, {}) ?? {};

  return (
    <main className="page">
      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Evaluation details</h2>
            <p className="card-subtitle">
              Full view for a single run – original prompt, candidates, scores, and
              reasoning traces.
            </p>
          </div>
          <Link href="/history" className="secondary-link">
            ← Back to history
          </Link>
        </div>

        {loading && <p className="card-subtitle">Loading…</p>}
        {error && <p className="error-banner">{error}</p>}

        {!loading && !error && data && (
          <>
            <div className="meta-row" style={{ marginBottom: 8 }}>
              <span>
                Eval ID:{' '}
                <span
                  className="code"
                  style={{ fontSize: '0.76rem' }}
                >
                  {data.eval_id}
                </span>
              </span>
              <span>
                Created{' '}
                <span className="meta-strong">
                  {new Date(data.created_at).toLocaleString()}
                </span>
              </span>
            </div>
            <div className="meta-row" style={{ marginBottom: 8 }}>
              <span>
                Source:{' '}
                <span className="meta-strong">
                  {data.from_cache ? 'cache hit' : 'fresh judge call'}
                </span>
              </span>
              {data.cost_usd != null && (
                <span>
                  Cost estimate:{' '}
                  <span className="meta-strong">
                    ${data.cost_usd.toFixed(4)}
                  </span>
                </span>
              )}
            </div>

            <div className="field">
              <label className="field-label">Prompt</label>
              <div className="textarea" style={{ minHeight: 70 }}>
                {data.prompt}
              </div>
            </div>

            {data.reference && (
              <div className="field">
                <label className="field-label">Reference answer</label>
                <div className="textarea" style={{ minHeight: 70 }}>
                  {data.reference}
                </div>
              </div>
            )}

            <div className="field">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <div>
                  <span className="field-label">Candidate responses</span>
                  <p className="card-subtitle">
                    Read‑only view for the exact model outputs that were scored in this run.
                  </p>
                </div>
              </div>
              <div className="candidate-grid">
                {data.candidates.map((c) => (
                  <div key={c.id} className="candidate-card">
                    <div className="candidate-header">
                      <span className="candidate-label">
                        Candidate {c.id.toUpperCase()}
                      </span>
                      <span className="card-subtitle">
                        {c.model || 'model'} ·{' '}
                        {byCandidateId[c.id]
                          ? `overall ${byCandidateId[c.id].overall_score.toFixed(3)}`
                          : 'no scores'}
                      </span>
                    </div>
                    <div className="textarea" style={{ minHeight: 110 }}>
                      {c.content}
                    </div>

                    {byCandidateId[c.id] && (
                      <div className="candidate-results">
                        {byCandidateId[c.id].dimension_scores.map((d) => (
                          <div key={d.dimension} className="dimension-row">
                            <span className="dimension-label">
                              {d.dimension}{' '}
                              <span className="dimension-score">
                                {d.score.toFixed(3)}
                              </span>
                              {d.label ? (
                                <span className="dimension-label-tag">
                                  {' '}
                                  · {d.label}
                                </span>
                              ) : null}
                            </span>
                            <span className="dimension-reason">{d.reasoning}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </section>
    </main>
  );
}


