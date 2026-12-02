# Security Policy — CRM-Modular

<!-- ARCANUM security guidance v1.0 -->

## Baseline

Never commit credentials, private keys, tokens or sensitive personal/client data. Use synthetic fixtures; protect originals and enforce least privilege. Validate trust boundaries, untrusted inputs, exports and authorization; fail safely on errors. Preserve recovery and avoid destructive or external operations without applicable authorization. Do not expose raw sensitive evidence in findings.

## Reporting and severity

Report concrete, reachable vulnerabilities introduced or affected by the change: critical for realistic catastrophic exposure or compromise; high for meaningful unauthorized access, data loss or privileged misuse; medium for bounded but real security impact; low only when actionable. Include location, preconditions, impact, confidence and a safe remediation. Separate proven findings from hypotheses. Use the repository's existing private reporting channel or privately notify its owner; do not publish sensitive reports or invent a contact address. The policy does not by itself enable security scanning, branch protection or automated enforcement.

## Repository-specific security invariants

- RLS must deny unauthorized accounts on all affected operations; assess direct REST access and policy changes, not just the UI.
- Only publishable configuration may be exposed through VITE_*; service-role keys, passwords and private tokens must never be bundled or logged.
- Preserve disabled public registration, least-privilege permissions and synthetic fixtures; do not enable production mutations or modify live policies without authorization.
