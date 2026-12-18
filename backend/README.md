# API notes

Start the server using the [setup guide](../README.md). All predictions support simulated CASH_OUT inputs only. Use counts and totals from days strictly before the transaction day.

| Request | Purpose |
| --- | --- |
| GET /examples | Three sample inputs with expected outputs |
| POST /predict | Score one payment |
| POST /predict/batch | Score up to 1,000 payments |
| POST /explain | Show the intercept and feature contributions to the raw margin |
| GET /transactions | List saved scans |
| GET /network | Connect saved scans with both account IDs |
| GET /api/overview | Aggregate the historical replay by day |
| GET /api/payments | Filter historical payments by status or search query |
| GET /api/links | Explore historical account connections |

Predictions are transient by default. Append ?save=true to either prediction endpoint to save results in backend/reviews.sqlite3. The historical endpoints use backend/paysim.sqlite3 separately. The active threshold is in decision_config.json.
