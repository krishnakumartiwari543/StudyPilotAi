# StudyPilot AI
## 🚀 Live Demo

**[Open StudyPilot AI](https://studypilotai-1-bjgs.onrender.com)**

> Hosted on Render's free plan, so the first load may take about a minute.
> Topic mastery needs the ML service to wake up too: open its
> [health check](https://studypilotai-gq0m.onrender.com/health) first.
StudyPilot AI is a full-stack personalized study workspace for planning
subjects, generating study material, taking quizzes, chatting with a tutor,
and reviewing progress.

The application combines a React client, an Express API, MongoDB persistence,
a FastAPI topic-mastery service, and Google Gemini generation. It is designed
for authenticated users and keeps study tasks, quiz attempts, chat history,
and progress data in MongoDB.

## Problem

Students often have a syllabus, a calendar, and quiz results spread across
different tools. StudyPilot AI brings those workflows into one workspace:

- turn syllabus text or uploads into a study plan;
- study a topic with generated notes;
- take quizzes and save the results;
- review mastery and quiz trends;
- ask a tutor for explanations;
- schedule tasks and mark them complete or missed.

## Features

- Email/password registration and login with JWT sessions.
- Password change for the signed-in account.
- Syllabus-based plan generation from text, PDF, text/Markdown, or image
  uploads.
- Manual topic/task creation and task completion tracking.
- Gemini-generated study notes from a topic or uploaded PDF, text/Markdown,
  or image material.
- Five-question quiz generation and server-side answer submission.
- Topic-mastery predictions from the FastAPI model.
- Progress report with quiz score trends, subject progress, and topic mastery.
- Tutor chat with MongoDB conversation history.
- Browser speech recognition and text-to-speech in the tutor interface.
- Calendar view, browser notifications, and in-app reminder notifications.
- Responsive React interface with light/dark themes.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, Tailwind CSS, Chart.js |
| API | Node.js, Express, JWT, bcryptjs |
| Database | MongoDB with Mongoose |
| ML service | Python, FastAPI, Uvicorn, scikit-learn, joblib |
| AI generation | Google Gemini REST API |
| Tests | Node test runner, pytest |

## Architecture

```mermaid
flowchart LR
    Browser["React client<br/>Vite / Tailwind"]
    Express["Express API<br/>Node.js"]
    MongoDB[(MongoDB)]
    FastAPI["FastAPI topic-mastery service"]
    Gemini["Google Gemini API"]

    Browser -->|HTTP /api| Express
    Express -->|Mongoose| MongoDB
    Express -->|POST /predict| FastAPI
    Express -->|Generate content| Gemini
```

The Vite development server proxies `/api` requests to the Express server.
The Express server serves the built frontend from `public/` in production.

## Project Structure

```text
client/                  React frontend
ml_service/              FastAPI service and topic-mastery training
models/                  Mongoose models
routes/                  Express route modules
services/                Gemini and topic-mastery integrations
tests/                   Node/Express tests
middleware/              Authentication and rate limiting
public/                  Built frontend output
server.js                Express entry point
```

## Prerequisites

- Node.js 20.19.0 or newer (required by Mongoose 9).
- npm.
- Python 3.14.6 was used for the tested ML environment.
- A running MongoDB instance.
- A Google Gemini API key for AI-generated plans, notes, quizzes, and tutor
  replies.

## Environment Configuration

Create a `.env` file in the repository root. The values below are placeholders
only; replace them with your own local configuration.

```dotenv
PORT=<express-port>
MONGO_URI=<mongodb-uri>
JWT_SECRET=<jwt-secret>
GEMINI_API_KEY=<gemini-api-key>
CORS_ALLOWED_ORIGINS=<comma-separated-frontend-origin-list>
ML_SERVICE_URL=<fastapi-base-url>
```

Environment variable use:

| Variable | Purpose |
|---|---|
| `PORT` | Express listening port. |
| `MONGO_URI` | MongoDB connection URI. |
| `JWT_SECRET` | Signing key for JWT sessions. |
| `GEMINI_API_KEY` | Google Gemini API key. |
| `CORS_ALLOWED_ORIGINS` | Comma-separated allowed browser origins. |
| `ML_SERVICE_URL` | FastAPI base URL; defaults to `http://127.0.0.1:8000`. |

The Express server exits at startup if `JWT_SECRET` is missing.

## Setup and Run

### 1. Install the Express API dependencies

From the repository root:

```powershell
npm install
```

Start MongoDB separately, then start Express:

```powershell
npm start
```

Express listens on `PORT` or port 5000 by default.

### 2. Install and run the React client

In a second terminal:

```powershell
cd client
npm install
npm run dev
```

Vite listens on port 3000 and proxies `/api` to `http://localhost:5000`.

### 3. Install and run the FastAPI ML service

In a third terminal, from the repository root:

```powershell
python -m venv ml_service/.venv
ml_service/.venv/Scripts/python -m pip install -r ml_service/requirements.txt
cd ml_service
.venv/Scripts/python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

The ML service loads
`ml_service/models/topic_mastery_v1.joblib` at startup. It exposes:

- `GET /health`
- `POST /predict` with `{"history":[true,false,...]}`

An empty history returns `status: "not_enough_data"` without a mastery
score. Express calls this service for quiz submission and progress reports;
prediction failures are non-fatal.

## ASSISTments Dataset and Model Training

The topic-mastery model is trained on the
**ASSISTments 2009-2010 Skill Builder** dataset.

1. Open the official ASSISTments download page:
   https://sites.google.com/site/assistmentsdata/home/2009-2010-assistment-data/skill-builder-data-2009-2010
2. Download the Skill Builder CSV.
3. Save it as:
   `ml_service/data/skill_builder_data.csv`

The training script expects that exact path.

Run a 50-student smoke test first:

```powershell
ml_service/.venv/Scripts/python ml_service/train_topic_mastery.py --sample-students 50
```

Train and save the full model:

```powershell
ml_service/.venv/Scripts/python ml_service/train_topic_mastery.py
```

The script builds leakage-free prior-answer features, performs a 60/20/20
student answer-order split, evaluates constant, logistic-regression, and
Bayesian Knowledge Tracing models, and saves the selected model bundle and
metrics JSON under `ml_service/models/`.

## ML Results

The current metrics file is
`ml_service/models/topic_mastery_v1_metrics.json`. It identifies
`topic-mastery-v1` as the model version and `logistic` as the selected model.
The selection rule is the lowest validation Brier score, with AUC as the
tie-breaker.

### Validation metrics

| Model | AUC | Accuracy | Brier score |
|---|---:|---:|---:|
| Constant baseline | 0.5000000000000000 | 0.6645961633750973 | 0.2229287384333257 |
| Logistic regression | 0.7075139342755970 | 0.7106604374601826 | 0.19389986563084197 |
| Bayesian Knowledge Tracing | 0.6917520242194528 | 0.7123593119558292 | 0.19638386861213633 |

### Test metrics

| Model | AUC | Accuracy | Brier score |
|---|---:|---:|---:|
| Constant baseline | 0.5000000000000000 | 0.6468428401510058 | 0.22861170287525528 |
| Logistic regression | 0.7198493941733166 | 0.7059178431676751 | 0.195366215310822 |
| Bayesian Knowledge Tracing | 0.7046600570844630 | 0.7071072727586147 | 0.1989038690057004 |

The full run used 168,100 training rows, 56,508 validation rows, and 58,011
test rows. Logistic regression was selected because it had the lowest
validation Brier score.

## Tests

Run all Node/Express and Python tests:

```powershell
npm test
```

Run only the Node/Express tests:

```powershell
node --test tests/node.test.js
```

Run only the FastAPI pytest tests:

```powershell
python -m pytest ml_service/tests
```

Build the frontend:

```powershell
npm --prefix client run build
```

The Node tests connect to the local `studypilot_test` MongoDB database and
mock Gemini responses. They do not use the configured production database.

## Screenshots

### Home

![StudyPilot AI Home screen](docs/screenshots/home.png)

The Home dashboard shows overall study progress, a weak-topic alert, today's
scheduled tasks, and quick actions.

### Study Plan

![StudyPilot AI Study Plan screen](docs/screenshots/study-plan.png)

The Study Plan screen supports syllabus upload or paste, manual topic entry,
and a synced active study roadmap.

### Quiz

![StudyPilot AI Quiz screen](docs/screenshots/quiz.png)

The Study screen presents a five-question quiz with answer choices and a live
score.

### Progress

![StudyPilot AI Progress screen](docs/screenshots/progress.png)

The Progress screen displays overall completion, personalized recommendations,
quiz score trends, subject progress, and topic mastery.

## Limitations

- The ASSISTments dataset and topic-mastery model are maths-only. The model
  should not be treated as evidence for other subjects.
- Gemini is required for AI-generated study plans, notes, quizzes, and tutor
  replies. Those features depend on Gemini availability, API configuration,
  and model/API limits.
- Email verification is not implemented.
- Browser speech recognition support varies by browser; the tutor interface
  recommends Chrome or Edge for speech recognition.
- Topic-mastery predictions are optional in Express workflows. If the FastAPI
  service is unavailable or times out, quiz submission and progress reporting
  continue without a prediction.
