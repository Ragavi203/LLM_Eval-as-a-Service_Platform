from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import List, Optional

from sqlalchemy import JSON, Column, DateTime, Float, String, create_engine, func
from sqlalchemy.orm import Session, declarative_base, sessionmaker

from redis import Redis

from .config import get_settings
from .schemas import EvalRequest, EvalResponse


Base = declarative_base()


class Evaluation(Base):
    """Persisted evaluation (request + response JSON for history/golden sets)."""

    __tablename__ = "evaluations"

    id = Column(String, primary_key=True, index=True)  # eval_id
    request_json = Column(JSON, nullable=False)
    response_json = Column(JSON, nullable=False)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    cost_usd = Column(Float, nullable=True)
    user_id = Column(String, index=True, nullable=True)
    project_id = Column(String, index=True, nullable=True)


_engine = None
_SessionLocal = None
_redis_client: Optional[Redis] = None


def get_engine():
    global _engine
    if _engine is None:
        settings = get_settings()
        _engine = create_engine(settings.database_url, future=True)
    return _engine


def get_session_factory():
    global _SessionLocal
    if _SessionLocal is None:
        _SessionLocal = sessionmaker(
            autocommit=False,
            autoflush=False,
            bind=get_engine(),
            class_=Session,
        )
    return _SessionLocal


def get_db() -> Session:
    """FastAPI dependency helper (used with Depends in the future)."""
    factory = get_session_factory()
    return factory()


def init_db() -> None:
    """Create tables if they do not exist yet."""
    engine = get_engine()
    Base.metadata.create_all(bind=engine)


def get_redis() -> Optional[Redis]:
    """Return a Redis client if configured, otherwise None.

    Connection errors are intentionally not raised here; callers should
    treat Redis as an opportunistic cache.
    """
    global _redis_client
    if _redis_client is not None:
        return _redis_client

    settings = get_settings()
    try:
        _redis_client = Redis.from_url(settings.redis_url, decode_responses=True)
    except Exception:
        _redis_client = None
    return _redis_client


def save_evaluation(
    request: EvalRequest, response: EvalResponse, user_id: Optional[str] = None
) -> None:
    """Persist an evaluation to Postgres."""
    db = get_db()
    try:
        # Try to infer project_id from metadata if present
        project_id = None
        if request.metadata:
            project_id = request.metadata.get("project_id")

        record = Evaluation(
            id=response.eval_id,
            request_json=request.model_dump(),
            response_json=response.model_dump(),
            created_at=datetime.now(timezone.utc),
            cost_usd=response.cost_usd,
            user_id=user_id,
            project_id=project_id,
        )
        db.add(record)
        db.commit()
    finally:
        db.close()


def load_evaluation(eval_id: str) -> Optional[EvalResponse]:
    """Load a single evaluation by id and return its EvalResponse (without request)."""
    db = get_db()
    try:
        record: Evaluation | None = db.get(Evaluation, eval_id)
        if record is None:
            return None
        data = record.response_json
        return EvalResponse.model_validate(data)
    finally:
        db.close()


def load_evaluation_with_request(
    eval_id: str,
) -> Optional[tuple[EvalRequest, EvalResponse]]:
    """Load both the original request and response for a given evaluation."""
    db = get_db()
    try:
        record: Evaluation | None = db.get(Evaluation, eval_id)
        if record is None:
            return None
        req = EvalRequest.model_validate(record.request_json)
        resp = EvalResponse.model_validate(record.response_json)
        return req, resp
    finally:
        db.close()


def list_evaluations(
    user_id: Optional[str] = None, limit: int = 20, offset: int = 0
) -> List[EvalResponse]:
    """Return a list of EvalResponse objects (most recent first)."""
    db = get_db()
    try:
        query = db.query(Evaluation)
        if user_id:
            query = query.filter(Evaluation.user_id == user_id)
        records: List[Evaluation] = (
            query.order_by(Evaluation.created_at.desc())
            .offset(offset)
            .limit(limit)
            .all()
        )
        return [EvalResponse.model_validate(r.response_json) for r in records]
    finally:
        db.close()


def make_cache_key(request: EvalRequest) -> str:
    """Create a stable cache key from the request payload."""
    from hashlib import sha256

    payload = request.model_dump()
    # Versioning allows you to bust cache if evaluation logic changes.
    payload["__version"] = 1
    s = json.dumps(payload, sort_keys=True)
    return "eval_cache:" + sha256(s.encode("utf-8")).hexdigest()


def cache_get(request: EvalRequest) -> Optional[EvalResponse]:
    client = get_redis()
    if client is None:
        return None
    try:
        raw = client.get(make_cache_key(request))
        if not raw:
            return None
        data = json.loads(raw)
        return EvalResponse.model_validate(data)
    except Exception:
        return None


def cache_set(request: EvalRequest, response: EvalResponse, ttl_seconds: int = 3600):
    client = get_redis()
    if client is None:
        return
    try:
        key = make_cache_key(request)
        client.setex(key, ttl_seconds, response.model_dump_json())
    except Exception:
        # Fail silently; caching is best-effort.
        return


