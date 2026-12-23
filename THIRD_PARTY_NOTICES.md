# Third-Party Notices

This project uses the following open-source runtime dependencies:

| Package | Declared version | Verified local resolution | License | Purpose |
| --- | --- | --- | --- | --- |
| `@modelcontextprotocol/sdk` | `^1.12.1` | `1.32.3` | MIT | Model Context Protocol server, client, and transport SDK |
| `zod` | `^4.6.7` | `4.6.7` | MIT | Schema validation for MCP tool inputs |

Zod was upgraded to the patched v4 line to address `GHSA-mrhx-c7xc-m3w5`. The MCP SDK version used by the tested lockfile declares support for both Zod 3 and Zod 4.

Original competition code in `src/`, `test/`, and `scripts/` is licensed under Apache-2.0. Original documentation in `*.md` is licensed under Apache-2.0 (and CC BY 4.0 where noted).
