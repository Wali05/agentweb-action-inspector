# AgentWeb Action Map & Receipt Inspector

An interactive prototype of what a partner developer sees when their agents act on signed-in websites through [AgentWeb](https://www.agentweb.us): pick an action, run it as a user, and inspect the receipt.

**All data is fictional sample data**, frozen at 23 December 2026. Site names are real, but every account, order, person, price, latency and receipt is made up. The app makes no API calls. This is an unofficial prototype, not an AgentWeb product.

## Run it

```sh
npm install
npm run dev      # local dev server
npm run build    # type-check, then build to dist/
npm run preview  # serve the build
```

`dist/` uses relative paths, so it works from any subpath, including GitHub Pages. Serve it over HTTP; opening `index.html` straight from disk won't work.

## What to try

1. **Actions:** run the Amazon reorder as `usr_maya_01`. Then choose "Over the cap": it stops before checkout and costs $0.00.
2. Switch to `usr_alex_02` (expired session) or `usr_priya_03` (never connected). The run fails for free and returns a hosted link. Simulate the sign-in, then run it again.
3. Run the NetSuite statement for October. The call succeeds, but the invoices don't add up to the stated total, so it fails verification and isn't billed.
4. **Receipts:** compare steps, assertions, output, proof hash and billing for each run.
5. **Sessions and setup:** see usage per user, change a connection, and copy `server.ts`, MCP or curl code for any user and action.

## What is real and what is simulated

Taken from AgentWeb's public site and OpenAPI spec: `POST /api/execute`, the `/mcp` endpoint, both headers, the general response shape, error code names, `awr_` receipt IDs, and $0.10 per completed action with failures free.

Invented for this prototype: the action names and their inputs, assertion lists, the step trace, the proof hash, and `connect.agentweb.example` links. Get real action names from AgentWeb's `/api/discover`.

Runs are deterministic. The same action, user, input and position in the session always give the same receipt. Reloading resets everything.

## Code

- `src/data/catalog.ts`: sites, actions, sample records and the simulated site responses
- `src/lib/run.ts`: turns a response into steps, assertions, billing and a hashed receipt
- `src/lib/snippets.ts`: integration code generator
- `src/components/`: the three views
