# OBEY skills register

Bootstrap date: 2026-12-01. Baseline: `master` at
`c206290c4b8fc1368f594a05942509695c46841a`.

## Project-local skills

| Skill                      | Source                 | Status                         |
| -------------------------- | ---------------------- | ------------------------------ |
| `obey-repository-audit`    | OBEY V10 skills bundle | Installed in `.agents/skills/` |
| `obey-discord-engineering` | OBEY V10 skills bundle | Installed in `.agents/skills/` |
| `obey-nyxlink-integration` | OBEY V10 skills bundle | Installed in `.agents/skills/` |
| `obey-api-realtime`        | OBEY V10 skills bundle | Installed in `.agents/skills/` |
| `obey-wild-joker-ui`       | OBEY V10 skills bundle | Installed in `.agents/skills/` |
| `obey-distributed-runtime` | OBEY V10 skills bundle | Installed in `.agents/skills/` |
| `obey-release-gate`        | OBEY V10 skills bundle | Installed in `.agents/skills/` |

Bundle SHA-256: `4b8745b76fc1d8e0de3cf6490721a90950d6cc477e95aa796c699f79e13339c8`.

## External skills

The external skills proposed in V10 are not installed by this bootstrap.
Their repositories, exact skill names, licenses and revisions must be reviewed
before installation. Missing external skills do not block the repository audit.

## Verification

The seven local `SKILL.md` files were present in the supplied bundle and copied
without modification. Interactive Gemini `/skills reload` and `/skills list`
remain `NOT RUN` because this execution environment is not Gemini CLI.
