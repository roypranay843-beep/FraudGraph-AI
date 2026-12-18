# FraudGraph AI

Explore simulated PaySim cash-outs, inspect how past account activity affects a fraud alert, and replay a transaction with different inputs. FastAPI serves the dashboard and prediction API together. The frontend uses HTML, CSS, JavaScript and SVG.

## Try a prediction without the dataset

From the extracted project directory in Windows PowerShell with Python 3.14 installed, run

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8018
```

Open [Analyze transaction](http://127.0.0.1:8018/#Analyze), select **Full balance**, and click **Analyze transaction**. The expected decision is **Manual review**, with a margin of approximately 26.1794. Change the amount and run again to compare the feature contributions. Try the [interactive API docs](http://127.0.0.1:8018/docs) for batch predictions.

## Enable the historical dashboard

The overview, investigation queue and account network require the PaySim data. Obtain the original PaySim mobile money CSV in a ZIP archive. Keep it outside the repository. Stop the server with Ctrl+C, then run the following with the path to your ZIP.

```powershell
.\.venv\Scripts\python.exe -m backend.build_data "$HOME\Downloads\PS_20174392719_1491204439457_log.csv.zip"
.\.venv\Scripts\python.exe -m unittest backend.test_api backend.test_dashboard -v
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8018
```

Open the [overview](http://127.0.0.1:8018/). Select a transaction ID to inspect its label and explanation, then choose **Load in analyzer** to replay it. The builder reads the archive twice and replaces the local historical database. The two historical tests skip if the database is absent.

## Model and results

The active logistic regression model combines transaction features with account activity from completed prior days. The 19 inputs include balance indicators, incoming and outgoing counts, and net flows. The API uses exported numerical parameters and compares the raw margin against 14.374191559946544. The calibrated score can round to 1 and should not be used to reconstruct the alert decision.

| PaySim period | Purpose |
| --- | --- |
| Days 2–14 | Training |
| Days 15–18 | Calibration |
| Days 19–21 | Threshold selection |
| Days 22–31 | Historical replay |

Across 96,019 replayed cash-outs, the model flagged 1,286 of 1,296 labeled frauds, missed 10 and produced zero false alerts. A separate simulation ranking the top 100 payments each day captured 1,000 frauds. The threshold and daily review budget answer different questions.

These days were explored during development and day 31 is partial. The synthetic data has strong full-balance patterns. The results do not estimate performance on real payments. This repository contains inference and replay code. Original training notebooks and raw records are excluded.

## Local use

Use synthetic identifiers only. Saved scans persist in a separate SQLite file. The app has no authentication. Keep it on localhost. See [API notes](backend/README.md) for details.
