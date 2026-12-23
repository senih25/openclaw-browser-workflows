# Test Report

Verified local execution results (Node.js v24.14.0):

| Check | Command | Result |
| --- | --- | --- |
| Syntax / Lint | `npm run lint` | PASS |
| Positive E2E Workflow | `npm test` | PASS |
| 10 Negative Security Cases | `npm test` | PASS |
| Demo Artifact Generation & Verification | `npm run demo` | PASS (`847` bytes, 31 lines) |
| Secret Scan | `npm run secret-scan` | PASS (0 findings) |

## Negative Cases Covered
1. No active browser sharing (`ERR_NO_SESSION`)
2. Disallowed domain target (`ERR_UNAUTHORIZED_TARGET`)
3. Expired session TTL (`ERR_SESSION_EXPIRED`)
4. Unauthorized tab (`ERR_UNAUTHORIZED_TAB`)
5. Missing write permission (`ERR_PERMISSION_DENIED`)
6. Invalid tool arguments (Zod / `ERR_INVALID_ARGUMENT`)
7. Browser disconnection & recovery (`ERR_BROWSER_DISCONNECTED`)
8. MCP server unavailable (closed transport rejection)
9. Missing report verification error
10. Path traversal / restricted file write (`ERR_RESTRICTED_PATH`)
