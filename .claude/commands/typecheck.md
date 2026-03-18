Run TypeScript type-checking across the Moco Analytics project (client + server) and summarise any errors.

1. Type-check the client:
   ```
   cd /Users/880501/Documents/nix/MoccoDataAnalytics/client && npx tsc --noEmit 2>&1
   ```

2. Type-check the server:
   ```
   cd /Users/880501/Documents/nix/MoccoDataAnalytics/server && npx tsc --noEmit 2>&1
   ```

3. Run both in parallel, then report results:
   - If both pass: "✓ Client clean. ✓ Server clean."
   - If there are errors: group them by file, show the line number and message, and suggest a fix for each. Common issues in this project:
     - Unused imports (TS6133) → remove the import
     - Recharts label prop types (optional number fields) → add `| undefined` to the type and guard with an early return
     - Missing `zod` import in router → add `import { z } from "zod"`
