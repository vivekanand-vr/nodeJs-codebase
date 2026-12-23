/** What the HTML pane starts with; the frontend lessons render into `#app`. */
export const DEFAULT_HTML = '<div id="app"></div>\n';

/** The document of the preview iframe: the learner's HTML and CSS, then the harness script. */
export function frameDocument(html: string, css: string, scriptUrl: string): string {
  const safeCss = css.replace(/<\/(?=style)/gi, "<\\/");
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Preview</title>
<style>:root{color-scheme:light}body{margin:12px;font:15px/1.5 system-ui,sans-serif;background:#fff;color:#17170f}</style>
<style>${safeCss}</style>
</head>
<body>
${html}
<script src="${scriptUrl}"></script>
</body>
</html>`;
}
