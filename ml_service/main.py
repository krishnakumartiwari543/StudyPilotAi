from __future__ import annotations

from pathlib import Path
from typing import Literal

import joblib
import pandas as pd
from fastapi import FastAPI
from pydantic import BaseModel, Field


ROOT = Path(__file__).resolve().parent
MODEL_PATH = ROOT / "models" / "topic_mastery_v1.joblib"
FEATURE_NAMES = [
    "previous_attempts",
    "previous_correct_ratio",
    "recent_result_1",
    "recent_result_2",
    "recent_result_3",
    "recent_result_4",
    "recent_result_5",
]


class PredictionRequest(BaseModel):
    history: list[bool] = Field(default_factory=list)


class PredictionResponse(BaseModel):
    status: Literal["ok", "not_enough_data"]
    mastery_probability: float | None
    mastery_score: int | None
    model_version: str


class HealthResponse(BaseModel):
    status: Literal["ok"]
    model_version: str


def load_model_bundle() -> dict[str, object]:
    bundle = joblib.load(MODEL_PATH)
    if not isinstance(bundle, dict):
        raise RuntimeError("The topic mastery model bundle is invalid")
    if bundle.get("feature_names") != FEATURE_NAMES:
        raise RuntimeError("The topic mastery feature schema does not match")
    return bundle


MODEL_BUNDLE = load_model_bundle()
MODEL = MODEL_BUNDLE["model"]
MODEL_VERSION = str(MODEL_BUNDLE["version"])
app = FastAPI(title="StudyPilot Topic Mastery Service")


def build_features(history: list[bool]) -> pd.DataFrame:
    previous_attempts = len(history)
    previous_correct_ratio = (
        float(sum(history)) / previous_attempts
        if previous_attempts
        else 0.5
    )
    recent_results = [
        float(history[-offset]) if offset <= previous_attempts else 0.5
        for offset in range(1, 6)
    ]
    return pd.DataFrame(
        [[previous_attempts, previous_correct_ratio, *recent_results]],
        columns=FEATURE_NAMES,
        dtype=float,
    )


@app.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok", model_version=MODEL_VERSION)


@app.post("/predict", response_model=PredictionResponse)
def predict(request: PredictionRequest) -> PredictionResponse:
    if not request.history:
        return PredictionResponse(
            status="not_enough_data",
            mastery_probability=None,
            mastery_score=None,
            model_version=MODEL_VERSION,
        )

    features = build_features(request.history)
    probability = float(MODEL.predict_proba(features)[0, 1])
    return PredictionResponse(
        status="ok",
        mastery_probability=probability,
        mastery_score=round(probability * 100),
        model_version=MODEL_VERSION,
    )
