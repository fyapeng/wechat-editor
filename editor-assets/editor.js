const byId = (id) => document.getElementById(id);
const source = byId("source");
const titleInput = byId("title");
const preview = byId("preview");
const fileInput = byId("file");
const storageKey = "wechat-article-editor-v1";
const titleComment = /^\s*<!--\s*公众号标题[：:]\s*(.*?)\s*-->\s*/;
const font = "font-family:-apple-system,BlinkMacSystemFont,'PingFang SC','Microsoft YaHei',sans-serif";
const paragraph = `${font};margin:0 0 17px;color:#252b2c;font-size:16px;line-height:1.9;text-align:justify;text-indent:0;overflow-wrap:break-word`;
const heading = `${font};margin:34px 0 15px;padding:0 0 0 11px;border-left:3px solid #2d5964;color:#214651;font-size:19px;line-height:1.45;font-weight:700`;
const quote = `${paragraph};margin:13px 0 19px;padding:9px 13px;border-left:2px solid #a2b6b7;background-color:#f4f7f6;font-size:15px`;
const roleStyles = {
  source: `${paragraph};margin:24px 0 0;color:#596365;font-size:13px;line-height:1.7`,
  intro: paragraph,
  note: `${paragraph};margin:-5px 0 17px;color:#586569;font-size:13px;line-height:1.7`,
};
const styles = {
  P: paragraph, H1: heading, H2: heading,
  H3: `${heading};margin-top:26px;border:0;padding:0;font-size:17px`,
  H4: `${heading};margin-top:22px;border:0;padding:0;font-size:16px`,
  H5: `${heading};margin-top:22px;border:0;padding:0;font-size:15px`,
  H6: `${heading};margin-top:22px;border:0;padding:0;font-size:14px`,
  STRONG: "font-weight:700", EM: "font-style:italic",
  A: "color:#245965;text-decoration:underline",
  UL: `${paragraph};padding-left:1.5em`,
  OL: `${paragraph};padding-left:1.5em`,
  LI: `${paragraph};margin-bottom:6px`,
  HR: "border:0;border-top:1px solid #c6d0d0;margin:24px 0",
  IMG: "display:block;max-width:100%;height:auto;margin:12px auto",
  PRE: "padding:10px 12px;background-color:#f2f5f5;white-space:pre-wrap;overflow-wrap:anywhere",
  CODE: "font-family:Consolas,monospace;font-size:.9em",
  TABLE: `${font};width:100%;margin:12px 0 20px;border-collapse:collapse;font-size:14px;line-height:1.6`,
  TH: "padding:5px 7px;border:1px solid #dae2e1;background-color:#eef3f1;text-align:left",
  TD: "padding:5px 7px;border:1px solid #dae2e1",
};
const allowedStyle = /^(?:font(?:-family|-size|-style|-weight)?|color|background-color|margin(?:-(?:top|right|bottom|left))?|padding(?:-(?:top|right|bottom|left))?|border(?:-(?:top|right|bottom|left))?(?:-(?:color|style|width))?|line-height|letter-spacing|text-align|text-decoration|vertical-align)$/;
const blockTags = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "UL", "OL", "HR", "PRE", "TABLE"]);
const sanitizer = {
  ALLOWED_TAGS: ["p", "h1", "h2", "h3", "h4", "h5", "h6", "br", "strong", "b", "em", "i", "del", "s", "sub", "sup", "span", "a", "img", "div", "section", "article", "blockquote", "ol", "ul", "li", "hr", "pre", "code", "table", "thead", "tbody", "tr", "td", "th"],
  ALLOWED_ATTR: ["href", "src", "alt", "title", "style", "data-role", "start", "colspan", "rowspan"],
  ALLOW_DATA_ATTR: false,
  RETURN_DOM_FRAGMENT: true,
};

function flatten(container, isQuote) {
  const output = document.createDocumentFragment();
  let run = document.createElement("p");
  const flush = () => {
    if (run.textContent.trim() || run.querySelector("*")) {
      if (isQuote) run.dataset.role = "quote";
      output.append(run);
    }
    run = document.createElement("p");
  };
  for (const child of [...container.childNodes]) {
    if (blockTags.has(child.nodeName)) {
      flush();
      if (isQuote && child.nodeName === "P") child.dataset.role = "quote";
      output.append(child);
    } else {
      run.append(child);
    }
  }
  flush();
  container.replaceWith(output);
}

function styleElement(node) {
  const role = node.dataset.role;
  const defaults = role === "quote" ? quote : (Object.hasOwn(roleStyles, role) ? roleStyles[role] : styles[node.tagName]);
  const custom = Array.from(node.style)
    .filter((property) => allowedStyle.test(property) && !/url\s*\(/i.test(node.style.getPropertyValue(property)))
    .map((property) => [property, node.style.getPropertyValue(property)]);
  node.style.cssText = defaults || "";
  for (const [property, value] of custom) node.style.setProperty(property, value);
  node.removeAttribute("data-role");
  if (!node.style.length) node.removeAttribute("style");
}

function makeStarmapMark(position) {
  const separator = document.createElement("p");
  separator.setAttribute("aria-hidden", "true");
  separator.style.cssText = "text-align:center;font-size:1px;line-height:24px";
  const shape = (css, content = "\u00a0") => {
    const span = document.createElement("span");
    span.style.cssText = "display:inline-block;vertical-align:middle;font-size:1px;line-height:0;" + css;
    span.append(content);
    return span;
  };
  const orbitColors = ["#78869e", "#a2afc0", "#b4becd", "#c4cdd9"];
  const nodeColors = ["#9a6d1f", "#45526b", "#78869e", "#66768c"];
  const makeOrbitGroup = (width, height, angles) => {
    // Keep the rings in normal flow. Clipboard cleanup can discard positioned
    // descendants and the inset shorthand while keeping their visible borders.
    const makeRing = (index) => {
      const ringWidth = width - 14 * index;
      const ringHeight = height - 6 * index;
      const outer = index === 0;
      const ring = shape(
        `display:${outer ? "inline-block" : "block"};width:${ringWidth}px;height:${ringHeight}px;`
        + `margin:0 auto;box-sizing:border-box;border:1px solid ${orbitColors[index]};border-radius:50%`,
        "",
      );
      const radians = angles[index] * Math.PI / 180;
      const size = outer && angles.length === 4 ? 5 : 4;
      const pinOffset = (diameter, angleComponent) =>
        Math.round(Math.max(0, Math.min(diameter - size - 2, diameter * (1 + angleComponent) / 2 - size / 2 - 1)));
      const left = pinOffset(ringWidth, Math.cos(radians));
      const top = pinOffset(ringHeight, Math.sin(radians));
      const hasInnerRing = index + 1 < angles.length;
      const gap = shape(`display:block;height:${hasInnerRing ? 2 : 0}px`, "");
      const pinGuide = shape(`display:block;padding:${top}px 0 0 ${left}px`, "");
      pinGuide.append(shape(
        `display:block;width:${size}px;height:${size}px;border-radius:${index % 2 ? "1px" : "50%"};`
        + `background-color:${nodeColors[index]}`,
      ));
      gap.append(pinGuide);
      ring.append(gap);
      if (hasInnerRing) ring.append(makeRing(index + 1));
      return ring;
    };
    return makeRing(0);
  };
  const rule = (margin) => shape(`width:20%;max-width:72px;border-top:1px solid #c6ceda;margin:${margin}`);

  if (position === "opening") {
    separator.style.margin = "0 0 14px";
    separator.style.lineHeight = "20px";
    separator.style.textAlign = "left";
    separator.append(makeOrbitGroup(36, 16, [-35, 154]));
  } else if (position === "ending") {
    separator.style.margin = "32px 0 12px";
    separator.style.lineHeight = "42px";
    separator.append(makeOrbitGroup(70, 32, [-34, 147, -141, 49]));
  } else {
    separator.style.margin = "28px 0 24px";
    separator.append(
      rule("0 12px 0 0"),
      makeOrbitGroup(50, 22, [-37, 143, -132]),
      rule("0 0 0 12px"),
    );
  }
  return separator;
}

function splitParagraph(block) {
  const text = block.textContent;
  const breaks = [...text.matchAll(/[。！？；.!?][”’」』》）)]*\s*|[，、,]\s*/g)]
    .map((match) => match.index + match[0].length)
    .filter((offset) => offset > 0 && offset < text.trimEnd().length);
  const offset = breaks.sort((a, b) => Math.abs(a - text.length / 2) - Math.abs(b - text.length / 2))[0];
  if (!offset) return null;

  const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
  let remaining = offset;
  let node = walker.nextNode();
  while (node && remaining > node.length) {
    remaining -= node.length;
    node = walker.nextNode();
  }
  const range = document.createRange();
  range.selectNodeContents(block);
  range.setStart(node, remaining);
  const tail = block.cloneNode(false);
  tail.append(range.extractContents());
  block.after(tail);
  return tail;
}

function insertStarmapMarks(fragment) {
  const blocks = [...fragment.children];
  const manualBreaks = blocks.filter((block) => block.tagName === "HR");
  if (manualBreaks.length) {
    for (const rule of manualBreaks) rule.replaceWith(makeStarmapMark("middle"));
  } else {
    const headings = blocks.filter((block) => block.tagName === "H2");
    const isHeading = (block) => /^H[1-6]$/.test(block.tagName);
    const candidates = blocks.filter((block, index) =>
      index > 0 && !isHeading(blocks[index - 1]) && !/^原注 \d+：/.test(block.textContent.trim()),
    );
    let middle = headings.length >= 2
      ? headings[Math.floor(headings.length / 2)]
      : candidates[Math.floor(candidates.length / 2)];
    if (!middle && blocks.length === 1 && blocks[0].tagName === "P") middle = splitParagraph(blocks[0]);
    fragment.insertBefore(makeStarmapMark("middle"), middle || null);
  }
  fragment.prepend(makeStarmapMark("opening"));
  fragment.append(makeStarmapMark("ending"));
}

function render() {
  const rendered = marked.parse(source.value.replace(titleComment, ""), { async: false });
  const fragment = DOMPurify.sanitize(rendered, sanitizer);
  const first = fragment.firstElementChild;
  if (first?.tagName === "H1") {
    if (!titleInput.value.trim()) titleInput.value = first.textContent.trim();
    first.remove();
  }
  const opening = fragment.firstElementChild;
  [...fragment.querySelectorAll("div, section, article, blockquote")].reverse().forEach((container) => {
    const isOpeningQuote = container === opening && container.childElementCount === 1 && container.firstElementChild.tagName === "P";
    flatten(container, container.tagName === "BLOCKQUOTE" && !isOpeningQuote);
  });
  fragment.querySelectorAll("*").forEach(styleElement);
  const count = fragment.textContent.replace(/\s/g, "").length;
  if (count || fragment.querySelector("img")) insertStarmapMarks(fragment);
  preview.replaceChildren(fragment);
  byId("count").textContent = `${count.toLocaleString("zh-CN")} 字符`;
}

function status(message) {
  byId("status").textContent = message;
}

function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({
      markdown: source.value,
      title: titleInput.value,
    }));
  } catch {
    status("此浏览器无法自动保存，请用「导出 Markdown」保存。");
  }
}

async function copy(html, plain) {
  try {
    if (html && navigator.clipboard?.write && window.ClipboardItem) {
      await navigator.clipboard.write([new ClipboardItem({
        "text/html": new Blob([html], { type: "text/html" }),
        "text/plain": new Blob([plain], { type: "text/plain" }),
      })]);
      return true;
    }
    if (!html && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(plain);
      return true;
    }
  } catch {
    // Local files may use the browser's copy event instead.
  }
  let wroteClipboard = false;
  const onCopy = (event) => {
    if (!event.clipboardData) return;
    event.clipboardData.setData("text/plain", plain);
    if (html) event.clipboardData.setData("text/html", html);
    event.preventDefault();
    wroteClipboard = true;
  };
  document.addEventListener("copy", onCopy);
  try {
    document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.removeEventListener("copy", onCopy);
  }
  return wroteClipboard;
}

function download(extension, contents, type) {
  const name = (titleInput.value.trim() || "公众号文章").replace(/[\\/:*?"<>|]/g, "_").replace(/[. ]+$/, "");
  const link = document.createElement("a");
  link.download = `${name || "公众号文章"}.${extension}`;
  link.href = URL.createObjectURL(new Blob([contents], { type }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function loadMarkdownFile(file) {
  if (!file) return;
  try {
    const content = await file.text();
    source.value = content;
    titleInput.value = content.match(titleComment)?.[1] || "";
    render();
    if (!titleInput.value) titleInput.value = file.name.replace(/\.[^.]+$/, "");
    preview.parentElement.scrollTop = 0;
    save();
    status(`已打开 ${file.name}`);
  } catch {
    status("读取文件失败，请重试。");
  }
}

byId("open").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", async () => {
  const file = fileInput.files[0];
  await loadMarkdownFile(file);
  fileInput.value = "";
});
byId("clear").addEventListener("click", () => {
  if (!source.value.trim() && !titleInput.value.trim()) return status("当前内容已为空。");
  if (!window.confirm("确定清空当前标题与正文吗？")) return;
  source.value = "";
  titleInput.value = "";
  render();
  save();
  status("已清空内容。");
});
let dragDepth = 0;
const hasFiles = (event) => Array.from(event.dataTransfer?.types || []).includes("Files");
document.addEventListener("dragenter", (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  dragDepth += 1;
  document.body.classList.add("is-dragover");
});
document.addEventListener("dragover", (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
});
document.addEventListener("dragleave", (event) => {
  if (!hasFiles(event)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) document.body.classList.remove("is-dragover");
});
document.addEventListener("drop", async (event) => {
  if (!hasFiles(event)) return;
  event.preventDefault();
  dragDepth = 0;
  document.body.classList.remove("is-dragover");
  const file = event.dataTransfer?.files?.[0];
  if (file) await loadMarkdownFile(file);
});
source.addEventListener("input", () => {
  render();
  save();
});
titleInput.addEventListener("input", save);
byId("copy").addEventListener("click", async () => {
  if (!preview.textContent.trim() && !preview.querySelector("img")) return status("请先打开或输入正文。");
  const copied = await copy(preview.innerHTML, preview.innerText);
  status(copied ? "已复制富文本正文，可粘贴到公众号后台。" : "剪贴板不可用，请导出 HTML，打开后选中正文复制。");
});
byId("copy-title").addEventListener("click", async () => {
  if (!titleInput.value.trim()) return status("请先填写标题。");
  status(await copy("", titleInput.value.trim()) ? "已复制标题。" : "请选中标题后手动复制。");
});
byId("save-md").addEventListener("click", () => {
  const title = titleInput.value.trim().replace(/-->/g, "—");
  const body = source.value.replace(titleComment, "");
  download("md", title ? `<!-- 公众号标题：${title} -->\n\n${body}` : body, "text/markdown;charset=utf-8");
});
byId("save-html").addEventListener("click", () => {
  const title = document.createElement("title");
  title.textContent = titleInput.value.trim() || "公众号文章";
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${title.outerHTML}</head><body style="margin:24px auto;padding:0 18px;max-width:650px">${preview.innerHTML}</body></html>`;
  download("html", html, "text/html;charset=utf-8");
});

try {
  const draft = JSON.parse(localStorage.getItem(storageKey) || "{}");
  source.value = draft.markdown || "";
  titleInput.value = draft.title || "";
} catch {
  // The editor still works when browser storage is unavailable.
}
render();
