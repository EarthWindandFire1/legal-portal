# GitHub Pages

Site: https://earthwindandfire1.github.io/legal-portal/

Push to `main` to build and deploy through GitHub Actions. Pages uses the
`/legal-portal/` base path and hash routing so refreshing either view works
without server-side rewrites. Local development retains its existing routes
and `/api` proxy.

The production API URL is set by the repository Actions variable
`VITE_API_PREFIX`, with the current cloud backend URL as a fallback in the
workflow. After changing this variable, rerun the deployment workflow.
This is a public API address, not a secret; never put credentials in Vite
environment variables.

## Backend requirement

GitHub Pages cannot run the Vite development proxy. The deployed frontend
connects directly to the HTTPS backend. That backend must allow the origin
`https://earthwindandfire1.github.io`, support `OPTIONS` preflight requests,
allow `GET, POST, OPTIONS` and the `Content-Type` header, and include the
appropriate CORS headers on actual responses (including error responses).

The current backend returned HTTP 501 to an OPTIONS request when deployment
was prepared. Until the cloud backend enables CORS, the website can display
the interface but browser-based assessment requests will fail. No model or
backend deployment is performed by this workflow.
