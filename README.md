# StudyPilotAi

## Automated tests

Install Node and Python test dependencies:

```powershell
npm install
python -m pip install -r ml_service/requirements.txt
```

Run all Node and FastAPI tests:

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

The Node tests connect only to the local MongoDB database
`studypilot_test`; they never use the configured production database. Gemini
is mocked in the test process.

Authentication uses a normalized email address for registration and login.
Email addresses are trimmed and lowercased before storage and lookup.
