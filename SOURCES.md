# SOURCES.md — Payload provenance

All templates in `src/catalog/` are original or adapted from publicly documented,
permissively-licensed security references. **No payload is fetched at runtime** — the
catalog is bundled at build time (anti-loop rule 3).

## Reverse shells (`src/catalog/templates/revshell/`)

Standard, widely-published reverse-shell one-liners, reproduced/adapted for
legitimate red-team / pentest / CTF use.

| Template | Source / reference | License |
|---|---|---|
| revshell.bash | PayloadsAllTheThings (swisskyrepo) — bash `/dev/tcp` one-liner | MIT |
| revshell.python | PayloadsAllTheThings; PentestMonkey reverse-shell cheat sheet | MIT |
| revshell.php | PayloadsAllTheThings — `fsockopen` technique | MIT |
| revshell.perl | PayloadsAllTheThings — `Socket` module technique | MIT |
| revshell.ruby | PayloadsAllTheThings — `TCPSocket` technique | MIT |
| revshell.powershell | PowerSploit / PowerCat-style `TCPClient` + `IEX` loop | BSD-3-Clause |
| revshell.java | Original single-file source (`ProcessBuilder` + `Socket`) | original |
| revshell.node | Original (`net.Socket` + `child_process.spawn`) | original |
| revshell.socat | Common socat target-side one-liner (pty) | common |

### References
- swisskyrepo/PayloadsAllTheThings — https://github.com/swisskyrepo/PayloadsAllTheThings (MIT)
- PentestMonkey Reverse Shell Cheat Sheet — https://pentestmonkey.net/cheat-sheet/shells/reverse-shell-cheat-sheet
- PowerSploit — https://github.com/PowerShellMafia/PowerSploit (BSD-3-Clause)
- kleiton0x00 reverse-shell references (MIT) — cross-checked, not bundled verbatim.

## SQL injection (`src/catalog/templates/sqli/`)

Union / error / blind injection templates per DBMS. These are standard, publicly
documented injection techniques (OWASP SQL Injection Prevention Cheat Sheet,
PayloadsAllTheThings SQLi section). Payloads are generated from user-supplied
blanks; `escapeContext: "none"` is intentional — the injector controls the exact
SQL, so values are inserted raw (use a per-field `escape: "sql"` if you need a
value auto-quoted instead).

| Template | Technique | DBMS note |
|---|---|---|
| sqli.mysql.union | UNION ALL SELECT | `-- -` comment, `information_schema` |
| sqli.mysql.error | `extractvalue` + `concat(0x7e,…)` | XPATH error leak |
| sqli.mysql.blind | boolean condition | `SUBSTRING(...)` |
| sqli.mssql.union | UNION ALL SELECT | `INFORMATION_SCHEMA`, `varchar(max)` cast |
| sqli.mssql.error | `CONVERT(int,…)` | conversion error leak |
| sqli.mssql.blind | boolean condition | `SUBSTRING(...)` |
| sqli.postgres.union | UNION ALL SELECT | `pg_catalog`, `string_agg`, `\|\|` concat |
| sqli.postgres.error | `CAST(… AS int)` | cast error leak |
| sqli.sqlite.union | UNION ALL SELECT | `sqlite_master` catalog |
| sqli.oracle.union | UNION ALL SELECT | `all_tables`, `\|\|` concat |

### References
- OWASP SQL Injection Prevention Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html
- swisskyrepo/PayloadsAllTheThings — SQL Injection section (MIT)

## Notes
- Verify each one-liner against the target environment; interpreter availability
  (python3, php, perl, ruby, node, socat) varies by host.
- The bash template uses the canonical `bash -i >& /dev/tcp/...` form. NUL-byte (`\0`)
  handling is proven at the **engine** level (fill/encoder golden tests), not embedded in
  the payload — a literal NUL would break shell syntax. See `src/engine/fill.test.ts`.
- Record any additional bundled source here with its license before shipping.
