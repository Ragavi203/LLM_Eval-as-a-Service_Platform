from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from .config import get_settings
from .judge import JudgeError, run_evaluation
from .schemas import (
    EvalDetailResponse,
    EvalListResponse,
    EvalRequest,
    EvalResponse,
    EvalSummary,
)
from .storage import (
    cache_get,
    cache_set,
    init_db,
    list_evaluations,
    load_evaluation,
    load_evaluation_with_request,
    save_evaluation,
)


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="LLM Eval-as-a-Service", version="0.1.0")

    # Initialize database schema at startup.
    @app.on_event("startup")
    async def on_startup() -> None:  # type: ignore[override]
        init_db()

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health")
    async def health() -> dict:
        return {"status": "ok"}

    @app.post("/eval", response_model=EvalResponse)
    async def evaluate(
        request: EvalRequest,
        user_id: Optional[str] = Query(
            default=None,
            description="Optional user identifier for history/analytics.",
        ),
    ) -> EvalResponse:
        # 1) Try Redis cache first
        cached = cache_get(request)
        if cached:
            cached.from_cache = True
            return cached

        try:
            response = await run_evaluation(request)
            # 2) Persist to Postgres
            save_evaluation(request, response, user_id=user_id)
            # 3) Populate cache (best-effort)
            cache_set(request, response)
            return response
        except JudgeError as exc:
            # In production you might map to a 502/503 and log this.
            raise RuntimeError(str(exc)) from exc

    @app.get("/eval/{eval_id}", response_model=EvalDetailResponse)
    async def get_evaluation(eval_id: str) -> EvalDetailResponse:
        loaded = load_evaluation_with_request(eval_id)
        if loaded is None:
            raise HTTPException(status_code=404, detail="Evaluation not found")
        req, resp = loaded
        # Merge EvalResponse fields with original request fields
        return EvalDetailResponse(
            **resp.model_dump(),
            prompt=req.prompt,
            reference=req.reference,
            candidates=req.candidates,
        )

    @app.get("/evals", response_model=EvalListResponse)
    async def list_eval_history(
        user_id: Optional[str] = Query(
            default=None, description="Filter evals by user id, if provided."
        ),
        limit: int = Query(default=20, ge=1, le=100),
        offset: int = Query(default=0, ge=0),
    ) -> EvalListResponse:
        evals = list_evaluations(user_id=user_id, limit=limit, offset=offset)
        summaries = []
        for e in evals:
            prompt_preview = e.results[0].candidate_id if e.results else ""
            # Better: preview from the original request, but we stored full JSON in DB.
            best_overall = 0.0
            if e.results:
                best_overall = max(r.overall_score for r in e.results)
            summaries.append(
                EvalSummary(
                    eval_id=e.eval_id,
                    created_at=e.created_at,
                    prompt_preview=prompt_preview,
                    best_overall_score=best_overall,
                    cost_usd=e.cost_usd,
                )
            )
        return EvalListResponse(evaluations=summaries)

    return app


app = create_app()


