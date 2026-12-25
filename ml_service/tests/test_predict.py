from fastapi.testclient import TestClient

from ml_service.main import app


client = TestClient(app)


def test_predict_empty_history_returns_not_enough_data() -> None:
    response = client.post("/predict", json={"history": []})

    assert response.status_code == 200
    assert response.json() == {
        "status": "not_enough_data",
        "mastery_probability": None,
        "mastery_score": None,
        "model_version": "topic-mastery-v1",
    }


def test_predict_history_returns_mastery_score() -> None:
    response = client.post(
        "/predict",
        json={"history": [True, False, True, True, False]},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["mastery_score"] == 63
    assert body["model_version"] == "topic-mastery-v1"
    assert 0.0 <= body["mastery_probability"] <= 1.0


def test_predict_rejects_invalid_history() -> None:
    response = client.post("/predict", json={"history": ["not-a-boolean"]})

    assert response.status_code == 422
