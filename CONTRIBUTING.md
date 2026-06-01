# Contributing

Thanks for considering a contribution. This project is small on purpose; the bar for changes is "does it make the customs-house audit more honest or more useful?"

## Ways to help

- **Report a scoring false positive.** The most valuable contribution. Open an issue with the URL (or a minimal HTML repro), the dimension, and why the score is wrong. There is a dedicated issue template.
- **Add or refine a check.** Each check lives in `src/checks/` as an isolated ES module exporting `meta` and `run(ctx)`. Keep it dependency-free and deterministic.
- **Add coverage for new standards.** As MCP, ACP, Universal Cart, Web Bot Auth, and Content Signals evolve, the checks should evolve with them. PRs that track the live specs are welcome.
- **Improve docs.** Especially `docs/METHODOLOGY.md` — clarity there is the project's credibility.

## Development

```bash
git clone https://github.com/KirkeLabs/agent-readiness-scan
cd agent-readiness-scan
npm install
npm test          # runs the offline engine tests
npm run lint
node bin/cli.js https://example.com
```

## Rules of the road

1. **Tests must pass and new logic needs a test.** Tests are offline (HTML / robots.txt / `.well-known/*` fixtures) so CI never hits live sites.
2. **No new runtime dependencies** without discussion. `cheerio` is the only one; keep it that way if you can.
3. **Conventional Commits** for messages (`feat:`, `fix:`, `docs:`, `chore:`…).
4. **Be honest in scoring.** A check should never reward something that does not genuinely improve agent-readiness. If in doubt, weight it low and document why in `METHODOLOGY.md`.
5. **Keep it kind.** See the [Code of Conduct](./CODE_OF_CONDUCT.md).

## PR checklist

- [ ] `npm test` passes
- [ ] `npm run lint` clean
- [ ] New behaviour covered by a test fixture
- [ ] `METHODOLOGY.md` updated if scoring changed
- [ ] Commit messages follow Conventional Commits

By contributing you agree your work is released under the project's [MIT licence](./LICENSE).
