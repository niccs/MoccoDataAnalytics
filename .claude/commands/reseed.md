Re-seed the Moco Analytics database. Follow these steps exactly:

1. Check Docker is running: `docker ps | grep moco_db_poc`
   - If the container is not running, start it: `docker-compose up -d` from the project root, then wait 5 seconds before continuing.
   - If Docker daemon itself is not running, tell the user to open Docker Desktop and try again.

2. Run migrate + seed from the server directory:
   ```
   cd /Users/880501/Documents/nix/MoccoDataAnalytics/server && npm run setup
   ```

3. Report the outcome:
   - On success: confirm how many clients were seeded (count the "Seeded client:" log lines).
   - On failure: show the error and suggest the likely fix (usually Docker not ready — add a longer sleep and retry once).
