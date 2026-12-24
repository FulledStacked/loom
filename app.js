const mdInput = document.getElementById("md-input");
const preview = document.getElementById("html-preview");

function render() {
  const md = mdInput.value;
  preview.innerHTML = Loom.markdownToHtml(md);
}

mdInput.addEventListener("input", render);
document.getElementById("year").textContent = new Date().getFullYear();
render();
