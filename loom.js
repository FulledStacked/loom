(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.Loom = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function inlineMarkdown(text) {
    let s = escapeHtml(text);
    // inline code
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    // bold
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    // italic
    s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    // links
    s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');
    return s;
  }

  function markdownToHtml(md) {
    const lines = String(md || "").replace(/\r\n/g, "\n").split("\n");
    const out = [];
    let inCode = false;
    let inList = false;
    let paragraph = [];

    function flushParagraph() {
      if (paragraph.length) {
        out.push("<p>" + inlineMarkdown(paragraph.join(" ")) + "</p>");
        paragraph = [];
      }
    }
    function closeList() {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
    }

    for (const line of lines) {
      if (/^```/.test(line)) {
        flushParagraph();
        closeList();
        if (inCode) {
          out.push("</code></pre>");
          inCode = false;
        } else {
          out.push("<pre><code>");
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        out.push(escapeHtml(line));
        continue;
      }

      if (/^#{1,6}\s/.test(line)) {
        flushParagraph();
        closeList();
        const m = line.match(/^(#{1,6})\s+(.*)$/);
        const level = m[1].length;
        out.push(`<h${level}>${inlineMarkdown(m[2])}</h${level}>`);
        continue;
      }

      if (/^\s*[-*]\s+/.test(line)) {
        flushParagraph();
        if (!inList) {
          out.push("<ul>");
          inList = true;
        }
        out.push("<li>" + inlineMarkdown(line.replace(/^\s*[-*]\s+/, "")) + "</li>");
        continue;
      }

      if (line.trim() === "") {
        flushParagraph();
        closeList();
        continue;
      }

      paragraph.push(line.trim());
    }

    flushParagraph();
    closeList();
    if (inCode) out.push("</code></pre>");
    return out.join("\n");
  }

  function titleFromMarkdown(md, fallback) {
    const m = String(md || "").match(/^#\s+(.+)$/m);
    return m ? m[1].trim() : fallback;
  }

  function renderTemplate(template, vars) {
    let html = template;
    for (const key of Object.keys(vars)) {
      const re = new RegExp("{{\\s*" + key + "\\s*}}", "g");
      html = html.replace(re, vars[key]);
    }
    return html;
  }

  const DEFAULT_TEMPLATE = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{{title}}</title>
  <link rel="stylesheet" href="{{style}}" />
</head>
<body>
  <main class="loom-page">
    {{content}}
  </main>
</body>
</html>`;

  function buildPage(md, options) {
    const opts = options || {};
    const template = opts.template || DEFAULT_TEMPLATE;
    const title = opts.title || titleFromMarkdown(md, "Untitled");
    const style = opts.style || "/style.css";
    return renderTemplate(template, {
      title: escapeHtml(title),
      content: markdownToHtml(md),
      style: style,
    });
  }

  return {
    markdownToHtml,
    buildPage,
    DEFAULT_TEMPLATE,
  };
});
