# AustraliaCash Website

This repository publishes the AustraliaCash website through GitHub Pages.

## Deployment

In **Settings → Pages**, choose **Deploy from a branch**, select `master`, and select the `/ (root)` folder.

The site is static HTML, CSS, JavaScript, and assets. GitHub Pages does not run PHP, so legacy PHP endpoints and the old PHP homepage have been removed from the published branch. The current homepage is `index.html`.

## Explorer

The homepage's block explorer link points to [AustraliaCash Explorer](https://australiacash.github.io/explorer/), which uses the AustraliaCash Electrum service.

## Notes

- The original `australiacash.org` repository remains the archival source.
- Market information is provided by the embedded CoinPaprika widget.
- The SideShift swap widget is an external third-party service.
- GitHub Pages serves this repository as a static website; server-side functionality requires a separate backend.
