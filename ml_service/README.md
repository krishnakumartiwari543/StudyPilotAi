# Topic mastery model

This workspace builds and evaluates a model that predicts whether the next
answer on a skill will be correct. The probability is used as topic mastery.

## Dataset

The dataset is the **ASSISTments 2009-2010 Skill Builder** data. It contains
maths questions only. Do not use it for other subjects.

Official download page:
https://sites.google.com/site/assistmentsdata/home/2009-2010-assistment-data/skill-builder-data-2009-2010

Download the CSV from that page and put it here:

`ml_service/data/skill_builder_data.csv`

The `ml_service/data/` directory and `ml_service/.venv/` virtual environment
are intentionally ignored by Git.

## Setup

Python 3.14.6 was detected. Create the virtual environment and install the
requirements with:

```powershell
python -m venv ml_service/.venv
ml_service/.venv/Scripts/python -m pip install -r ml_service/requirements.txt
```

The requirements are pinned to the tested versions:

- numpy==2.5.5
- pandas==3.1.1
- scikit-learn==1.9.1
- scipy==1.18.1
- joblib==1.6.0
- fastapi==0.115.12
- uvicorn[standard]==0.34.2

## What the model does

The model predicts the chance that the next answer on a skill is correct.
That probability is the topic mastery score.

It uses only information the app can also provide:

- previous attempts on the same skill
- previous correct ratio on the same skill
- the last five results on the same skill

The dataset has no usable timestamp column. The `ms_first_response` column
is response time, not an answer timestamp, so it is not used as a time feature.
No time-since-last-practice feature is included.

The current answer's `attempt_count`, `ms_first_response`, hint columns and
all other current-answer details are excluded. The features are calculated
only from earlier answers for the same student and skill.

## Cleaning and answer order

The full dataset has 346,860 rows. Exact duplicate removal found 0 duplicate
rows. The 63,755 removed rows had no `skill_id`; there were no invalid answer
labels. The remaining 283,105 rows are used for model preparation.

The earlier 80/20 run had 43,180 cleaned rows in neither train nor test:

- 42,995 were the first answer for a student/skill sequence, so they had no
  previous answer to predict.
- 185 were target rows for users with fewer than two target rows. Those users
  could not form a train/test split.

The final 60/20/20 run uses unique `user_id + order_id` answer groups. Users
with fewer than three answer groups are excluded, leaving 486 cleaned rows
outside train, validation and test.

`order_id` is used only as the answer-order key, not as a timestamp or model
feature. The current file has no repeated `order_id` values. If an export
contains repeated `order_id` values for multiple skills, all rows sharing a
user and `order_id` receive the same split. The original source-row position
is a stable tie-breaker for ordering tied rows.

## Leakage-free split

The script creates features from earlier answers only, then splits each
student's answer groups into the first 60% for training, the next 20% for
validation and the final 20% for testing. All rows sharing a user and
`order_id` stay in the same split. The model never sees validation or test
answers during fitting.

The constant baseline uses the training positive ratio. Logistic regression
uses the seven prior-history features. Bayesian Knowledge Tracing (BKT)
updates a mastery probability from earlier answers and fits its parameters
only on training sequences.

## Run

Start the topic mastery API from the repository root:

```powershell
cd ml_service
.venv/Scripts/python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

The service exposes:

- `GET /health` - confirms the model bundle loaded
- `POST /predict` - accepts `{"history":[true,false,...]}` and returns a
  mastery score plus model version

An empty history returns `status: "not_enough_data"` without a made-up
score.

Start the other services in separate terminals from the repository root:

```powershell
npm install
npm start
```

```powershell
cd client
npm install
npm run dev
```

Express uses `ML_SERVICE_URL` when set and otherwise calls
`http://127.0.0.1:8000`. Prediction failures are non-fatal: quiz submission
and progress reporting continue without a mastery score.

Test on 50 students first, keeping each selected student's full history:

```powershell
ml_service/.venv/Scripts/python ml_service/train_topic_mastery.py --sample-students 50
```

Run the full dataset and save the best model:

```powershell
ml_service/.venv/Scripts/python ml_service/train_topic_mastery.py
```

The script prints the progress and elapsed time for loading, cleaning,
feature building, splitting, model fitting and saving.

The model is selected using validation metrics only. Test metrics are
calculated once after selection.

## Full-dataset results

Validation metrics used for selection:

| Model | AUC | Accuracy | Brier score |
|---|---:|---:|---:|
| Constant baseline | 0.500000 | 0.664596 | 0.222929 |
| Logistic regression | 0.707514 | 0.710660 | 0.193900 |
| Bayesian Knowledge Tracing | 0.691752 | 0.712359 | 0.196384 |

Final test metrics:

| Model | AUC | Accuracy | Brier score |
|---|---:|---:|---:|
| Constant baseline | 0.500000 | 0.646843 | 0.228612 |
| Logistic regression | 0.719849 | 0.705918 | 0.195366 |
| Bayesian Knowledge Tracing | 0.704660 | 0.707107 | 0.198904 |

The full run used 168,100 training rows, 56,508 validation rows and 58,011
test rows.

- AUC measures how well the model ranks correct answers above incorrect ones.
- Accuracy is the percentage of test answers predicted correctly at a 0.5
  probability threshold.
- Brier score measures probability error; lower is better.

Logistic regression was selected because it had the lowest validation Brier
score. The saved model is:

`ml_service/models/topic_mastery_v1.joblib`

Its version and metrics are also saved in:

`ml_service/models/topic_mastery_v1_metrics.json`
