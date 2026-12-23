# Fill pull request titles and descriptions from the branch

Pull requests in this repository now receive the title and description prepared in their branch. Until now they stayed empty: #2 and #3 were merged without any text.

## Why

- **No automation here.** Our other repositories copy a prepared file into the pull request; this one had neither the file nor the copy step.
- **Under `.github`.** GitHub Pages publishes the rest of the repository as the website, and skips folders that start with a dot. The texts and the script therefore stay off the site.

## What changes in the code

- **`.github/workflows/pr-description-sync.yml`** runs when a pull request is opened, reopened or receives a push. It uses GitHub's own machines, can only write pull requests, and skips forks.
- **`.github/scripts/pr-description.mjs`** reads `.github/pull-requests/<branch>.md`: the `# Title` line becomes the title and the rest goes between `PR_SUMMARY` markers. Text outside the markers is kept. A branch without a file is left alone.
- **`.github/pull-requests/README.md`** explains where to write the text.

Questionnaires, their versions and the website are unchanged.

## Checks

- `node --test .github/scripts/pr-description.test.mjs`: title and body parsing, kept hand-written text, missing file, unchanged pull request, refusal from GitHub.
- The first real run is on this pull request.
