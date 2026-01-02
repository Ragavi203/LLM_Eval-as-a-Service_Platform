'use client';

import React, { useState } from 'react';
import { API_BASE_URL } from './config';

type CandidateInput = {
  id: string;
  model: string;
  content: string;
};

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

type EvalResponse = {
  eval_id: string;
  results: CandidateEvalResult[];
  created_at: string;
  from_cache: boolean;
  cost_usd?: number | null;
};

export default function HomePage() {
  const [prompt, setPrompt] = useState('');
  const [reference, setReference] = useState('');
  const [candidates, setCandidates] = useState<CandidateInput[]>([
    { id: 'a', model: 'model-a', content: '' },
    { id: 'b', model: 'model-b', content: '' },
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evalResult, setEvalResult] = useState<EvalResponse | null>(null);

  const updateCandidate =
    (index: number, field: keyof CandidateInput) =>
    (value: string) => {
      setCandidates((prev) => {
        const next = [...prev];
        next[index] = { ...next[index], [field]: value };
        return next;
      });
    };

  const addCandidate = () => {
    const id = String.fromCharCode(97 + candidates.length); // c, d, e...
    setCandidates((prev) => [
      ...prev,
      { id, model: `model-${id}`, content: '' },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setEvalResult(null);

    const nonEmptyCandidates = candidates.filter(
      (c) => c.content.trim().length > 0,
    );
    if (!prompt.trim() || nonEmptyCandidates.length === 0) {
      setError('Prompt and at least one candidate response are required.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/eval`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          reference: reference.trim() || null,
          candidates: nonEmptyCandidates,
        }),
      });

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`Backend error: ${res.status} ${text}`);
      }

      const data: EvalResponse = await res.json();
      setEvalResult(data);
    } catch (err: any) {
      setError(err.message ?? 'Unknown error calling backend');
    } finally {
      setIsLoading(false);
    }
  };

  const byCandidateId =
    evalResult?.results.reduce<Record<string, CandidateEvalResult>>(
      (acc, r) => {
        acc[r.candidate_id] = r;
        return acc;
      },
      {},
    ) ?? {};

  return (
    <main className="page">
      <div className="page-row">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Run evaluation</h2>
              <p className="card-subtitle">
                Compare multiple model outputs on relevance, faithfulness, hallucination,
                safety, and toxicity.
              </p>
            </div>
            <span className="chip">Judge: API-hosted LLM</span>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="field">
              <label className="field-label">
                Prompt <span>(what you asked the model)</span>
              </label>
              <textarea
                className="textarea"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Explain retrieval-augmented generation (RAG) to a PM who is new to LLMs..."
              />
            </div>

            <div className="field">
              <label className="field-label">
                Reference answer <span>(optional ground truth)</span>
              </label>
              <textarea
                className="textarea"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="If you have a golden answer or spec, paste it here so faithfulness can be scored precisely."
              />
            </div>

            <div className="field">
              <div className="card-header" style={{ marginBottom: 0 }}>
                <div>
                  <span className="field-label">Candidate responses</span>
                  <p className="card-subtitle">
                    Paste outputs from different models / prompts. We&apos;ll score and
                    surface reasoning traces for each.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addCandidate}
                  className="secondary-link"
                >
                  + Add candidate
                </button>
              </div>

              <div className="candidate-grid">
                {candidates.map((c, idx) => (
                  <div key={c.id} className="candidate-card">
                    <div className="candidate-header">
                      <span className="candidate-label">
                        Candidate {c.id.toUpperCase()}
                      </span>
                      <input
                        className="input input--compact candidate-meta-input"
                        value={c.model}
                        onChange={(e) =>
                          updateCandidate(idx, 'model')(e.target.value)
                        }
                        placeholder="model name"
                      />
                    </div>
                    <textarea
                      className="textarea"
                      style={{ minHeight: 110 }}
                      value={c.content}
                      onChange={(e) =>
                        updateCandidate(idx, 'content')(e.target.value)
                      }
                      placeholder="Paste the model output here..."
                    />

                    {byCandidateId[c.id] && (
                      <div className="candidate-results">
                        <div className="meta-row">
                          <span className="candidate-score-pill">
                            Overall score{' '}
                            {byCandidateId[c.id].overall_score.toFixed(3)}
                          </span>
                        </div>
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

            {error && <p className="error-banner">{error}</p>}

            <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
              <button type="submit" disabled={isLoading} className="primary-button">
                {isLoading ? 'Running evaluation…' : 'Run evaluation'}
              </button>
            </div>
          </form>
        </section>

        <section className="card card--soft">
          <div className="card-header">
            <div>
              <h2 className="card-title">Evaluation summary</h2>
              <p className="card-subtitle">
                High-level trace for the most recent run. Use this view in live reviews and
                demos.
              </p>
            </div>
          </div>

          {!evalResult && (
            <p className="card-subtitle">
              No evaluation yet. Run an eval on the left to see scores, reasoning traces,
              and cache status here.
            </p>
          )}

          {evalResult && (
            <>
              <div className="meta-row" style={{ marginBottom: 8 }}>
                <span>
                  Created{' '}
                  <span className="meta-strong">
                    {new Date(evalResult.created_at).toLocaleString()}
                  </span>
                </span>
                <span>
                  Source:{' '}
                  <span className="meta-strong">
                    {evalResult.from_cache ? 'cache hit' : 'fresh judge call'}
                  </span>
                </span>
              </div>
              <div className="meta-row" style={{ marginBottom: 8 }}>
                <span className="card-subtitle">
                  Eval ID:{' '}
                  <span style={{ fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}>
                    {evalResult.eval_id}
                  </span>
                </span>
                {evalResult.cost_usd != null && (
                  <span className="card-subtitle">
                    Cost estimate:{' '}
                    <span className="meta-strong">
                      ${evalResult.cost_usd.toFixed(4)}
                    </span>
                  </span>
                )}
              </div>
              <p className="card-subtitle">
                Tip: In a real production deployment you&apos;d wire this into your CI and
                dashboards. For now, you can use these IDs to fetch evals via the API.
              </p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}


