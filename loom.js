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
    s = s.replace(/`([^`]+)`/g, "<code>$1</code>");
    s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/\*([^*]+)\*/g, "<em>$1</em>");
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
        out.push("<h" + level + ">" + inlineMarkdown(m[2]) + "</h" + level + ">");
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

  const DEFAULT_TEMPLATE = [
    "<!DOCTYPE html>",
    '<html lang="en">',
    "<head>",
    '  <meta charset="UTF-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    "  <title>{{title}}</title>",
    '  <link rel="stylesheet" href="{{style}}" />',
    "</head>",
    "<body>",
    '  <main class="loom-page">',
    "    {{content}}",
    "  </main>",
    "</body>",
    "</html>"
  ].join("\n");

  function buildPage(md, options) {
    const opts = options || {};
    const template = opts.template || DEFAULT_TEMPLATE;
    const title = opts.title || titleFromMarkdown(md, "Untitled");
    const style = opts.style || "/style.css";
    return renderTemplate(template, {
      title: escapeHtml(title),
      content: markdownToHtml(md),
      style: style
    });
  }

  const api = {
    markdownToHtml: markdownToHtml,
    buildPage: buildPage,
    DEFAULT_TEMPLATE: DEFAULT_TEMPLATE
  };

  return api;
});

/* CLI mode: runs only if executed directly with Node */
if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
  const fs = require("fs");
  const path = require("path");
  const Loom = module.exports;

  const args = process.argv.slice(2);
  const cmd = args[0];

  if (cmd !== "build") {
    console.log("Usage: node loom.js build [--content ./content] [--out ./dist]");
    process.exit(0);
  }

  let contentDir = "./content";
  let outDir = "./dist";

  for (let i = 1; i < args.length; i++) {
    if (args[i] === "--content" && args[i + 1]) {
      contentDir = args[++i];
    } else if (args[i] === "--out" && args[i + 1]) {
      outDir = args[++i];
    }
  }

  if (!fs.existsSync(contentDir)) {
    console.error("Content directory not found: " + contentDir);
    process.exit(1);
  }

  fs.mkdirSync(outDir, { recursive: true });

  const files = fs.readdirSync(contentDir).filter(function (f) {
    return f.endsWith(".md");
  });

  files.forEach(function (file) {
    const full = path.join(contentDir, file);
    const md = fs.readFileSync(full, "utf8");
    const html = Loom.buildPage(md, { style: "/style.css" });
    const outName = file.replace(/\.md$/, ".html");
    fs.writeFileSync(path.join(outDir, outName), html, "utf8");
    console.log("  built " + outName);
  });

  const staticDir = path.join(path.dirname(contentDir), "static");
  if (fs.existsSync(staticDir)) {
    fs.readdirSync(staticDir).forEach(function (f) {
      fs.copyFileSync(path.join(staticDir, f), path.join(outDir, f));
    });
    console.log("  copied static/");
  }

  console.log("Done. " + files.length + " page(s) -> " + outDir);
}
