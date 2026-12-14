---
name: issue
description: Work on exactly one GitHub issue of this repo, test-first, end with a PR, then stop. Use when the user types /issue <number> or asks to start/work on a specific issue.
argument-hint: <issue-number>
---

# /issue <number>

Work on **only** issue `$ARGUMENTS`, step by step. Follow the "Issue Workflow" rules in `CLAUDE.md`. If no number was given, ask for one and stop.

## Steps

1. **Read the issue:** `gh issue view <n>`. Note "Yapılacaklar", "Tamamlanma ölçütü", `parent` and `blocked-by`.
2. **Check order:** If it has a parent, run `gh issue view <parent>` and read the order written there. If any issue that should come before this one, or any `blocked-by` issue, is still open, **stop and ask the user** whether to continue.
3. **Check assignee:** Compare `gh api user --jq .login` with the issue's assignees. If the user isn't assigned, warn them and ask before continuing.
4. **Branch:** `git fetch origin && git switch -c <type>/<n>-<short-name> origin/main` (type: feat, fix, docs, chore…).
5. **Read context:** `docs/proje-desc.md` and the `docs/` files for the area you'll touch.
6. **Tests first (red):** Write tests for the issue's behavior (API endpoints via Fastify `inject`, including error cases; unit tests for data and algorithm rules; component tests for the frontend). Run them and confirm they fail for the right reason.
   - Docs-only issues need no tests.
   - #12 comes before the test setup: verify with curl instead, and leave the `/health` test to #13.
7. **Implement (green):** Write the least code that makes the tests pass and covers only this issue's checklist. If you spot other work, note it as a suggested new issue and don't code it.
8. **Verify:** Run the full test suite and lint, plus the issue's "Tamamlanma ölçütü" command. Everything must pass. Paste the output into your report. If something fails, fix it here and don't open the PR yet.
9. **Docs:** If the change affects a documented design or adds commands, update the matching `docs/` file or the Commands section of `CLAUDE.md` in the same branch.
10. **Commit & PR:** Write Conventional Commits, e.g. `feat(api): add GET /plan`. Then `git push -u origin HEAD` and `gh pr create`. The PR body includes: `Closes #<n>`, what was done, the tests added, and the test output.
11. **STOP.** Report the PR link, a short summary and the next issue in the parent's order. Don't start the next issue and don't merge. A human reviews and merges, then runs `/issue <next>` in a new session.
