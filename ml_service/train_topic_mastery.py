from __future__ import annotations

import argparse
import json
from datetime import datetime, timezone
from importlib.metadata import version
from pathlib import Path
from time import perf_counter

import joblib
import numpy as np
import pandas as pd
from scipy.optimize import minimize
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, brier_score_loss, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler


ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "data" / "skill_builder_data.csv"
MODEL_DIR = ROOT / "models"
MODEL_PATH = MODEL_DIR / "topic_mastery_v1.joblib"
METRICS_PATH = MODEL_DIR / "topic_mastery_v1_metrics.json"
MODEL_VERSION = "topic-mastery-v1"
FEATURE_NAMES = [
    "previous_attempts",
    "previous_correct_ratio",
    "recent_result_1",
    "recent_result_2",
    "recent_result_3",
    "recent_result_4",
    "recent_result_5",
]


def stage(message: str, start: float) -> None:
    print(f"[stage] {message} ({perf_counter() - start:.2f}s)")


def build_prior_features(data: pd.DataFrame) -> pd.DataFrame:
    grouped = data.groupby(["user_id", "skill_id"], sort=False)["correct"]
    data["previous_attempts"] = grouped.cumcount()
    previous_correct_sum = grouped.cumsum() - data["correct"]
    data["previous_correct_ratio"] = (
        previous_correct_sum / data["previous_attempts"]
    ).fillna(0.5)
    for offset in range(1, 6):
        data[f"recent_result_{offset}"] = grouped.shift(offset).fillna(0.5)
    return data


def load_and_prepare_data(
    sample_students: int | None,
) -> tuple[pd.DataFrame, dict[str, int]]:
    started = perf_counter()
    print("[stage 1/6] Loading dataset")
    data = pd.read_csv(DATA_PATH, encoding="latin1", low_memory=False)
    rows_before = len(data)
    required = {"user_id", "skill_id", "order_id", "correct"}
    missing = required.difference(data.columns)
    if missing:
        raise ValueError(f"Missing required columns: {sorted(missing)}")
    stage(f"Loaded {rows_before} rows", started)

    started = perf_counter()
    print("[stage 2/6] Cleaning duplicates and invalid rows")
    data = data.drop_duplicates().copy()
    rows_after_deduplication = len(data)
    duplicate_rows = rows_before - rows_after_deduplication
    data["__source_row"] = np.arange(rows_after_deduplication)
    data = data[data["skill_id"].notna()].copy()
    data = data[data["correct"].isin([0, 1])].copy()
    data["correct"] = data["correct"].astype(int)
    same_user_skill_order_duplicates = data.duplicated(
        ["user_id", "skill_id", "order_id"],
        keep=False,
    ).sum()
    if same_user_skill_order_duplicates:
        raise ValueError(
            "The same user, skill and order_id occurs more than once; "
            "the answer sequence is ambiguous"
        )
    order_id_collision_rows = data["order_id"].duplicated(keep=False).sum()
    same_user_order_distinct_skills = (
        data.groupby(["user_id", "order_id"])["skill_id"]
        .nunique()
        .gt(1)
        .sum()
    )
    rows_after_cleaning = len(data)
    data = data.sort_values(
        ["order_id", "__source_row"],
        kind="mergesort",
    ).reset_index(drop=True)
    stage(
        f"Removed {duplicate_rows} duplicate rows; "
        f"{rows_after_cleaning} rows remain",
        started,
    )

    sampled_students = 0
    if sample_students is not None:
        answer_groups = data[["user_id", "order_id"]].drop_duplicates()
        eligible_users = (
            answer_groups.groupby("user_id").size()
            .loc[lambda sizes: sizes >= 3]
            .index.to_numpy()
        )
        sample_size = min(sample_students, len(eligible_users))
        rng = np.random.default_rng(42)
        selected_users = rng.choice(
            eligible_users,
            size=sample_size,
            replace=False,
        )
        data = data[data["user_id"].isin(selected_users)].copy()
        sampled_students = len(selected_users)
        print(
            f"[stage] Sampled {sampled_students} students "
            "with all of their history"
        )

    started = perf_counter()
    print("[stage 3/6] Building prior-history features")
    data = build_prior_features(data)
    stage(
        f"Built {len(FEATURE_NAMES)} features using prior outcomes only",
        started,
    )

    started = perf_counter()
    print("[stage 4/6] Splitting answer groups 60/20/20")
    answer_groups = data[["user_id", "order_id"]].drop_duplicates().copy()
    answer_sizes = answer_groups.groupby("user_id")["user_id"].transform("size")
    eligible_user_ids = answer_groups.loc[
        answer_sizes >= 3,
        "user_id",
    ].unique()
    eligible_answer_groups = answer_groups[
        answer_groups["user_id"].isin(eligible_user_ids)
    ].copy()
    eligible_answer_groups["position"] = (
        eligible_answer_groups.groupby("user_id").cumcount()
    )
    eligible_answer_groups["answer_count"] = (
        eligible_answer_groups.groupby("user_id")["user_id"].transform("size")
    )
    train_cut = (eligible_answer_groups["answer_count"] * 0.6).astype(int)
    validation_cut = (eligible_answer_groups["answer_count"] * 0.8).astype(int)
    eligible_answer_groups["split"] = np.where(
        eligible_answer_groups["position"] < train_cut,
        "train",
        np.where(
            eligible_answer_groups["position"] < validation_cut,
            "validation",
            "test",
        ),
    )
    data = data.merge(
        eligible_answer_groups[["user_id", "order_id", "split"]],
        on=["user_id", "order_id"],
        how="left",
    )
    data["split"] = data["split"].fillna("not_target")
    if (
        data.groupby(["user_id", "order_id"])["split"].nunique().max() != 1
    ):
        raise RuntimeError("A user/order_id answer group crossed split boundaries")

    train = data[data["split"] == "train"]
    validation = data[data["split"] == "validation"]
    test = data[data["split"] == "test"]
    if train.empty or validation.empty or test.empty:
        raise ValueError(
            "The per-student split produced an empty train, validation or test set"
        )
    stage(
        f"Train rows: {len(train)}, validation rows: {len(validation)}, "
        f"test rows: {len(test)}",
        started,
    )

    counts = {
        "rows_before_cleaning": rows_before,
        "rows_after_deduplication": rows_after_deduplication,
        "rows_after_cleaning": rows_after_cleaning,
        "duplicate_rows_removed": duplicate_rows,
        "sampled_students": sampled_students,
        "train_rows": len(train),
        "validation_rows": len(validation),
        "test_rows": len(test),
        "rows_neither_split": int((data["split"] == "not_target").sum()),
        "order_id_collision_rows": int(order_id_collision_rows),
        "same_user_order_id_distinct_skills": int(
            same_user_order_distinct_skills
        ),
        "same_user_skill_order_id_repeats": int(
            same_user_skill_order_duplicates
        ),
    }
    return data, counts


def metrics(y_true: pd.Series, probabilities: np.ndarray) -> dict[str, float]:
    predictions = (probabilities >= 0.5).astype(int)
    return {
        "auc": float(roc_auc_score(y_true, probabilities)),
        "accuracy": float(accuracy_score(y_true, predictions)),
        "brier": float(brier_score_loss(y_true, probabilities)),
    }


def bkt_probability(mastery: float, guess: float, slip: float) -> float:
    return mastery * (1.0 - slip) + (1.0 - mastery) * guess


def bkt_update(
    mastery: float,
    outcome: int,
    guess: float,
    slip: float,
    learn: float,
) -> float:
    probability = bkt_probability(mastery, guess, slip)
    if outcome == 1:
        posterior = mastery * (1.0 - slip) / probability
    else:
        posterior = mastery * slip / (1.0 - probability)
    return float(np.clip(posterior + (1.0 - posterior) * learn, 0.001, 0.999))


def prepare_bkt_chunks(
    data: pd.DataFrame,
    chunk_size: int = 512,
) -> list[tuple[np.ndarray, np.ndarray, np.ndarray]]:
    sequences: list[tuple[np.ndarray, np.ndarray]] = []
    for _, sequence in data.groupby(["user_id", "skill_id"], sort=False):
        sequences.append(
            (
                sequence["correct"].to_numpy(dtype=np.int8),
                (sequence["split"].to_numpy() == "train"),
            )
        )

    chunks = []
    for start in range(0, len(sequences), chunk_size):
        batch = sequences[start : start + chunk_size]
        max_length = max(len(outcomes) for outcomes, _ in batch)
        outcomes_matrix = np.zeros(
            (len(batch), max_length),
            dtype=np.int8,
        )
        train_matrix = np.zeros(
            (len(batch), max_length),
            dtype=bool,
        )
        active_matrix = np.zeros(
            (len(batch), max_length),
            dtype=bool,
        )
        for index, (outcomes, train_mask) in enumerate(batch):
            length = len(outcomes)
            outcomes_matrix[index, :length] = outcomes
            train_matrix[index, :length] = train_mask
            active_matrix[index, :length] = True
        chunks.append((outcomes_matrix, train_matrix, active_matrix))
    return chunks


def bkt_objective(
    parameters: np.ndarray,
    chunks: list[tuple[np.ndarray, np.ndarray, np.ndarray]],
) -> float:
    initial, learn, guess, slip = parameters
    log_likelihood = 0.0

    for outcomes, train_mask, active_mask in chunks:
        mastery = np.full(outcomes.shape[0], initial)
        for position in range(outcomes.shape[1]):
            active = active_mask[:, position]
            if not active.any():
                continue

            current_mastery = mastery[active]
            probability = (
                current_mastery * (1.0 - slip)
                + (1.0 - current_mastery) * guess
            )
            score = train_mask[active, position]
            score_outcome = outcomes[active, position][score]
            score_probability = probability[score]
            correct = score_outcome == 1
            log_likelihood += float(
                np.log(score_probability[correct]).sum()
                + np.log1p(-score_probability[~correct]).sum()
            )

            outcome = outcomes[active, position]
            posterior = np.where(
                outcome == 1,
                current_mastery * (1.0 - slip) / probability,
                current_mastery * slip / (1.0 - probability),
            )
            updated = posterior + (1.0 - posterior) * learn
            mastery[active] = np.clip(updated, 0.001, 0.999)

    return -float(log_likelihood)


def fit_bkt(data: pd.DataFrame) -> dict[str, float]:
    started = perf_counter()
    print("[stage 5/6] Fitting BKT on full training sequences")
    chunks = prepare_bkt_chunks(data)
    result = minimize(
        bkt_objective,
        np.array([0.5, 0.1, 0.2, 0.1]),
        args=(chunks,),
        method="L-BFGS-B",
        bounds=[
            (0.001, 0.999),
            (0.001, 0.5),
            (0.001, 0.5),
            (0.001, 0.5),
        ],
        options={"maxiter": 100, "ftol": 1e-8},
    )
    if not result.success:
        raise RuntimeError(f"BKT fitting failed: {result.message}")
    initial, learn, guess, slip = result.x
    stage(
        f"BKT fit complete in {result.nit} iterations",
        started,
    )
    return {
        "initial_mastery": float(initial),
        "learn": float(learn),
        "guess": float(guess),
        "slip": float(slip),
    }


def bkt_split_probabilities(
    data: pd.DataFrame,
    parameters: dict[str, float],
    split_name: str,
) -> tuple[pd.Index, np.ndarray]:
    indices: list[int] = []
    probabilities: list[float] = []
    initial = parameters["initial_mastery"]
    learn = parameters["learn"]
    guess = parameters["guess"]
    slip = parameters["slip"]

    for _, sequence in data.groupby(["user_id", "skill_id"], sort=False):
        mastery = initial
        for row in sequence.itertuples(index=True):
            probability = bkt_probability(mastery, guess, slip)
            if row.split == split_name:
                indices.append(row.Index)
                probabilities.append(probability)
            mastery = bkt_update(mastery, row.correct, guess, slip, learn)

    return pd.Index(indices), np.asarray(probabilities)


def train_and_evaluate(
    sample_students: int | None = None,
) -> dict[str, object]:
    data, counts = load_and_prepare_data(sample_students)
    train = data[data["split"] == "train"].copy()
    validation = data[data["split"] == "validation"].copy()
    test = data[data["split"] == "test"].copy()
    x_train = train[FEATURE_NAMES]
    x_validation = validation[FEATURE_NAMES]
    x_test = test[FEATURE_NAMES]
    y_train = train["correct"]
    y_validation = validation["correct"]
    y_test = test["correct"]

    started = perf_counter()
    print("[stage 5/6] Evaluating constant and logistic models")
    constant_probability = float(y_train.mean())
    constant_probabilities = np.full(len(y_test), constant_probability)

    logistic = make_pipeline(
        StandardScaler(),
        LogisticRegression(max_iter=1000, random_state=42),
    )
    logistic.fit(x_train, y_train)
    logistic_validation_probabilities = logistic.predict_proba(
        x_validation
    )[:, 1]
    logistic_probabilities = logistic.predict_proba(x_test)[:, 1]
    stage("Constant and logistic evaluation complete", started)

    bkt_parameters = fit_bkt(data)
    bkt_validation_indices, bkt_validation_probabilities = (
        bkt_split_probabilities(data, bkt_parameters, "validation")
    )
    bkt_test_indices, bkt_test_probabilities = bkt_split_probabilities(
        data,
        bkt_parameters,
        "test",
    )
    bkt_validation_probability_series = pd.Series(
        bkt_validation_probabilities,
        index=bkt_validation_indices,
    )
    bkt_test_probability_series = pd.Series(
        bkt_test_probabilities,
        index=bkt_test_indices,
    )
    if set(bkt_validation_probability_series.index) != set(validation.index):
        raise RuntimeError(
            "BKT validation rows did not align with the validation split"
        )
    if set(bkt_test_probability_series.index) != set(test.index):
        raise RuntimeError("BKT test rows did not align with the test split")
    bkt_validation_probabilities = bkt_validation_probability_series.reindex(
        validation.index
    ).to_numpy()
    bkt_test_probabilities = bkt_test_probability_series.reindex(
        test.index
    ).to_numpy()

    validation_metrics = {
        "constant": metrics(
            y_validation,
            np.full(len(y_validation), constant_probability),
        ),
        "logistic": metrics(
            y_validation,
            logistic_validation_probabilities,
        ),
        "bkt": metrics(y_validation, bkt_validation_probabilities),
    }
    test_metrics = {
        "constant": metrics(y_test, constant_probabilities),
        "logistic": metrics(y_test, logistic_probabilities),
        "bkt": metrics(y_test, bkt_test_probabilities),
    }
    best_name = min(
        validation_metrics,
        key=lambda name: (
            validation_metrics[name]["brier"],
            -validation_metrics[name]["auc"],
        ),
    )

    if best_name == "constant":
        best_model = {"constant_probability": constant_probability}
    elif best_name == "logistic":
        best_model = logistic
    else:
        best_model = bkt_parameters

    result = {
        "version": MODEL_VERSION,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "best_model": best_name,
        "selection_rule": (
            "Validation: lowest Brier score; AUC breaks ties. "
            "Test metrics reported once."
        ),
        "model": best_model,
        "feature_names": FEATURE_NAMES,
        "validation_metrics": validation_metrics,
        "test_metrics": test_metrics,
        "dataset": "ASSISTments 2009-2010 Skill Builder",
        "dataset_is_maths_only": True,
        "timestamp_feature_used": False,
        "timestamp_columns_available": False,
        "split": "60/20/20 by each student's unique answer-order groups",
        "package_versions": {
            package: version(package)
            for package in ("numpy", "pandas", "scikit-learn", "scipy", "joblib")
        },
        **counts,
    }

    if sample_students is None:
        started = perf_counter()
        print("[stage 6/6] Saving best model and metrics")
        MODEL_DIR.mkdir(parents=True, exist_ok=True)
        joblib.dump(result, MODEL_PATH)
        if not MODEL_PATH.exists():
            raise RuntimeError("The model file was not saved")
        result["model_file_saved"] = True
        result["model_file"] = str(MODEL_PATH)
        result["metrics_file"] = str(METRICS_PATH)
        METRICS_PATH.write_text(
            json.dumps(result, indent=2, default=str),
            encoding="utf-8",
        )
        stage("Model and metrics saved", started)
    else:
        result["model_file_saved"] = False
        print("[stage 6/6] Sample run complete; model file not saved")

    return result


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--sample-students",
        type=int,
        default=None,
        help="Run a quick test on this many students, keeping full history",
    )
    args = parser.parse_args()
    output = train_and_evaluate(args.sample_students)
    print(json.dumps(output, indent=2, default=str))


if __name__ == "__main__":
    main()
