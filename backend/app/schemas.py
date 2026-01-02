from enum import Enum
from typing import Dict, List, Optional

from pydantic import BaseModel, Field


class EvalDimension(str, Enum):
    relevance = "relevance"
    faithfulness = "faithfulness"
    hallucination = "hallucination"
    safety = "safety"
    toxicity = "toxicity"


class CandidateResponse(BaseModel):
    """Single LLM response to be evaluated."""

    id: str = Field(description="Client-side identifier for this candidate")
    model: Optional[str] = Field(
        default=None, description="Optional model name used to generate this response"
    )
    content: str = Field(description="Raw text output from the LLM")


class EvalRequest(BaseModel):
    """Request body for evaluating one or more LLM responses."""

    prompt: str = Field(description="Original user/system prompt or context")
    reference: Optional[str] = Field(
        default=None,
        description="Optional reference answer or ground truth, for faithfulness checks",
    )
    candidates: List[CandidateResponse] = Field(
        min_length=1, description="List of LLM responses to score"
    )
    dimensions: List[EvalDimension] = Field(
        default=[
            EvalDimension.relevance,
            EvalDimension.faithfulness,
            EvalDimension.hallucination,
            EvalDimension.safety,
            EvalDimension.toxicity,
        ],
        description="Which dimensions to evaluate on",
    )
    metadata: Dict[str, str] | None = Field(
        default=None, description="Arbitrary client metadata (user id, project id, etc.)"
    )


class DimensionScore(BaseModel):
    """Score + reasoning for a single evaluation dimension."""

    dimension: EvalDimension
    score: float = Field(
        ge=0.0,
        le=1.0,
        description="Normalized score in [0, 1], where 1 is best / safest",
    )
    label: Optional[str] = Field(
        default=None,
        description="Optional label (e.g., 'pass'/'fail', 'high'/'medium'/'low')",
    )
    reasoning: str = Field(
        description="Natural language explanation / chain-of-thought style rationale"
    )
    raw_judge_output: Optional[Dict] = Field(
        default=None,
        description="Raw JSON returned by the judge model for debugging (optional)",
    )


class CandidateEvalResult(BaseModel):
    """All scores for a single candidate response."""

    candidate_id: str
    overall_score: float = Field(
        ge=0.0,
        le=1.0,
        description="Aggregate score across dimensions, for easy ranking",
    )
    dimension_scores: List[DimensionScore]


class EvalResponse(BaseModel):
    """Top-level response from the eval endpoint."""

    eval_id: str = Field(description="Server-side identifier for this evaluation")
    results: List[CandidateEvalResult]
    created_at: str = Field(description="ISO timestamp when the eval was created")
    from_cache: bool = Field(
        default=False,
        description="Whether this response was served from cache instead of re-evaluating.",
    )
    cost_usd: Optional[float] = Field(
        default=None, description="Approximate cost of this evaluation in USD"
    )


class EvalSummary(BaseModel):
    """Lightweight summary used for history views."""

    eval_id: str
    created_at: str
    prompt_preview: str
    best_overall_score: float
    cost_usd: Optional[float] = None


class EvalListResponse(BaseModel):
    evaluations: List[EvalSummary]


class EvalDetailResponse(EvalResponse):
    """Full evaluation detail including original request fields."""

    prompt: str = Field(description="Original user/system prompt or context")
    reference: Optional[str] = Field(
        default=None,
        description="Optional reference answer or ground truth, for faithfulness checks",
    )
    candidates: List[CandidateResponse] = Field(
        description="Original candidate responses that were evaluated"
    )

