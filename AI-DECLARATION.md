---
version: "0.1.2"
level: auto
processes:
  design: pair
  implementation: auto
  testing: auto
  documentation: auto
  review: assist
  deployment: assist
---

This format is based on [AI-DECLARATION.md](https://ai-declaration.md/en/0.1.2/).

## Notes

- Deck Detective was built with Claude, Anthropic's AI assistant.
- **Design:** the game concept, rules, hint order, modes and feature choices came from the human author, who directed every change. Claude proposed options, such as visual directions and layouts, and the author chose between them.
- **Implementation:** Claude wrote essentially all of the code from the author's prompts: `index.html`, `scripts/build-commanders.mjs`, the GitHub Actions workflow, and the site and app icons.
- **Testing:** Claude wrote and ran automated browser tests against mocked data for each change. The author playtested the live site and reported issues.
- **Documentation:** Claude wrote the README.
- **Review:** the author reviewed each change on the live site and asked for revisions.
- **Deployment:** the author set up the GitHub repository and Cloudflare Pages hosting, following Claude's instructions.
- **Data:** the High Lift card lists come from EDHREC, and card details and images come from Scryfall. None of the game's data is AI-generated, and the game itself makes no AI calls while you play.
