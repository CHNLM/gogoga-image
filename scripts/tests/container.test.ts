import { test } from "node:test";
import assert from "node:assert/strict";
import { insertionAt, joinPastedAt, pasteAt, quoteText } from "../../src/core/container";
import { listPasted, pastedLines } from "../../src/core/insert";

const A = "![[a.png]]";
const B = "![[b.png]]";
const ROW = '<!-- gogoga-image: {"row":2} -->';

/** 文中的 | 是光标；两个 | 是选中的一段。返回改完的全文 */
function paste(marked: string, links = [A], o: { width?: number; row?: boolean } = {}): string {
  const pos: { line: number; ch: number }[] = [];
  const lines = marked.split("\n").map((l, line) => {
    let s = l;
    for (let i = s.indexOf("|"); i >= 0; i = s.indexOf("|")) {
      pos.push({ line, ch: i });
      s = s.slice(0, i) + s.slice(i + 1);
    }
    return s;
  });
  const width = o.width ?? 0;
  const body = pastedLines(links, { width, row: o.row ?? true });
  const r = pasteAt(lines, pos[0], pos[pos.length - 1], body, links, width);
  const text = [...lines.slice(0, r.from.line), lines[r.from.line].slice(0, r.from.ch) + r.text + lines[r.to.line].slice(r.to.ch), ...lines.slice(r.to.line + 1)].join("\n");
  if (r.last !== null) assert.ok(text.split("\n")[r.last].includes(body[body.length - 1]), "last 指着插进去的最后一行");
  return text;
}
const eq = (marked: string, want: string, links?: string[], o?: { width?: number; row?: boolean }) => assert.equal(paste(marked, links, o), want, marked);

test("引用里：新的一行带「> 」，后半句也带", () => {
  eq("> 有字|\n> 下一行", `> 有字\n> ${A}\n> 下一行`);
  eq("> 前半|后半", `> 前半\n> ${A}\n> 后半`);
  eq("> |开头", `> ${A}\n> 开头`);
  eq(">没空格|接着", `>没空格\n>${A}\n>接着`);
  eq("> 选中|这段|后面", `> 选中\n> ${A}\n> 后面`);
  eq("> 一|二\n> 三|四", `> 一\n> ${A}\n> 四`);
  eq("> 一|二\n|> 三四", `> 一\n> ${A}\n> 三四`);
  eq("> 一|二\n外面|剩下", `> 一\n> ${A}\n剩下`);
});

test("只有「> 」的空行：直接放在这一行", () => {
  eq("> 上\n> |\n> 下", `> 上\n> ${A}\n> 下`);
  eq("> 上\n>|\n> 下", `> 上\n> ${A}\n> 下`);
  eq("> > |", `> > ${A}`);
  eq(">>|", `>> ${A}`);
});

test("光标在「> 」前缀里：算在引用里，不掉到上面", () => {
  eq("|> 文字", `> ${A}\n> 文字`);
  eq(">| 文字", `> ${A}\n> 文字`);
  eq("> |> 文字", `> > ${A}\n> > 文字`);
  eq("|> ", `> ${A}`);
});

test("两层引用、列表项里的引用", () => {
  eq("> 外\n> > 内|层", `> 外\n> > 内\n> > ${A}\n> > 层`);
  eq("- > 甲|乙", `- > 甲\n  > ${A}\n  > 乙`);
  eq("1. 项\n   > 甲|", `1. 项\n   > 甲\n   > ${A}`);
  eq("- 项\n\t> 甲|", `- 项\n\t> 甲\n\t> ${A}`);
  eq(">\t甲|乙", `>\t甲\n>\t${A}\n>\t乙`);
});

test("callout 标题行：标题整个留着，图片放到下一行", () => {
  for (const t of ["> [!note] 标题|", "> [!note] 标|题", "> [!no|te] 标题", "|> [!note] 标题", "> |[!note] 标题"]) eq(`${t}\n> 正文`, `> [!note] 标题\n> ${A}\n> 正文`);
  eq("> [!note]-|", `> [!note]-\n> ${A}`);
  eq("> [!note] 标|题|尾", `> [!note] 标尾\n> ${A}`);
  eq("> [!a] 外\n> > [!b] 内|层", `> [!a] 外\n> > [!b] 内层\n> > ${A}`);
  eq("> 正文\n> [!b] 不是|标题", `> 正文\n> [!b] 不是\n> ${A}\n> 标题`);
});

test("引用里的列表：规则和顶层一样，只多前缀", () => {
  eq("> - |", `> - ${A}`);
  eq("> 1. |", `> 1. ${A}\n> 2. ${B}`, [A, B]);
  eq("> - [x] |", `> - [x] ${A}\n> - [ ] ${B}`, [A, B]);
  eq("- > - |", `- > - ${A}\n  > - ${B}`, [A, B]);
  eq("> - 有字|\n> - 乙", `> - 有字\n> ${A}\n> - 乙`);
});

test("引用里的代码块不断开", () => {
  eq("> ```js\n> a|b\n> ```", `> \`\`\`js\n> a\n> ${A}\n> b\n> \`\`\``);
  eq("> ```js\n> |\n> ```", `> \`\`\`js\n> ${A}\n> \`\`\``);
  eq("> ```js|\n> ```", `> \`\`\`js\n> ${A}\n> \`\`\``);
  eq("> - 项\n>   ```js\n>   a|b\n>   ```", `> - 项\n>   \`\`\`js\n>   a\n>   ${A}\n>   b\n>   \`\`\``);
  eq("> - 项\n>   ```js\n>|\n>   ```", `> - 项\n>   \`\`\`js\n>   ${A}\n>   \`\`\``);
});

test("列表里的代码块：补上缩进，不断开", () => {
  eq("- 项\n  ```js\n  a|b\n  ```", `- 项\n  \`\`\`js\n  a\n  ${A}\n  b\n  \`\`\``);
  eq("- 项\n\t```js\n\t\ta|b\n\t```", `- 项\n\t\`\`\`js\n\t\ta\n\t${A}\n\tb\n\t\`\`\``);
  eq("- 项\n  ```\n|\n  ```", `- 项\n  \`\`\`\n  ${A}\n  \`\`\``);
  eq("- 项\n  ```\n|  a\n  ```", `- 项\n  \`\`\`\n  ${A}\n  a\n  \`\`\``);
  eq("- 项\n  ```\n  |```", `- 项\n  \`\`\`\n  ${A}\n  \`\`\``);
  eq("- ```js|\n  a\n  ```", `- \`\`\`js\n  ${A}\n  a\n  \`\`\``);
  // 结尾的 ``` 后面已经出了代码块：照旧
  eq("- 项\n  ```\n  a\n  ```|", `- 项\n  \`\`\`\n  a\n  \`\`\`\n${A}`);
});

test("并排、带宽度、空一行的几块：每行都带前缀", () => {
  eq("> 字|尾", `> 字\n> ${A}\n> ${B}\n> ${ROW}\n> 尾`, [A, B]);
  eq("> |", `> ![[a.png|300]]\n> ![[b.png|300]]\n> ${ROW}`, [A, B], { width: 300 });
  const r = insertionAt(["> 字"], { line: 0, ch: 3 }, { line: 0, ch: 3 }, [A, "", B]);
  assert.equal(r.text, `\n> ${A}\n>\n> ${B}`);
});

test("不在引用里：每个位置都和原来的写法逐字一致", () => {
  const doc = [
    "---", "desc: |", "  > 不是引用", "---", "# 标题", "", "文字 > 不是引用", "    > 缩进代码", "- 一", "  - 二", "- ", "1. ", "- [ ] ", "懒续行", "",
    "```md", "> 代码里的引用", "", "- 项", "```", "~~~", "> x", "``` ", "~~~", "| a | b |", "| - | - |", "* * *", "  缩进", "- 项", "  ```", "  a", "  ```", "尾",
  ];
  // 最后那个列表里的代码块是有意改的，不比
  const skip = new Set([30, 31]);
  const old = (line: number, ch: number, links: string[]): string => {
    const before = doc[line].slice(0, ch);
    const after = doc[line].slice(ch);
    return listPasted(before, after, links, 0) ?? (before.trim() ? "\n" : "") + pastedLines(links, { width: 0, row: true }).join("\n") + (after.trim() ? "\n" : "");
  };
  let n = 0;
  doc.forEach((l, line) => {
    if (skip.has(line)) return;
    for (let ch = 0; ch <= l.length; ch++) {
      if (line === 29 && ch > 0) continue;
      for (const links of [[A], [A, B]]) {
        const at = { line, ch };
        const r = pasteAt(doc, at, at, pastedLines(links, { width: 0, row: true }), links, 0);
        assert.deepEqual([r.from, r.to, r.text], [at, at, old(line, ch, links)], `${line}:${ch} ${l}`);
        n++;
      }
    }
  });
  assert.ok(n > 200);
});

test("引用里接着粘：并进上面那块，写回带前缀", () => {
  const L = (s: string) => s.split("\n");
  assert.deepEqual(joinPastedAt(L(`> [!note] 标题\n> ${A}\n> 尾`), 1, 12, [B]), { from: 1, to: 1, lines: [`> ${A}`, `> ${B}`, `> ${ROW}`] });
  assert.deepEqual(joinPastedAt(L(`> > ${A}\n> > `), 1, 4, [B])?.lines, [`> > ${A}`, `> > ${B}`, `> > ${ROW}`]);
  assert.equal(joinPastedAt(L(`> ${A}\n\n`), 1, 0, [B]), null, "引用外面的空行：不并进引用");
  assert.equal(joinPastedAt(L(`${A}\n> `), 1, 2, [B]), null, "引用里：不并进外面那张");
  assert.equal(joinPastedAt(L(`> ---\n> ${A}\n> ---`), 1, 12, [B])?.lines.length, 3, "引用里的 --- 不是文件头");
  assert.equal(joinPastedAt(L(`> \`\`\`\n> ${A}\n> \`\`\``), 1, 12, [B]), null, "代码块里的不是图片");
  assert.deepEqual(joinPastedAt(L(`${A}\n`), 1, 0, [B]), { from: 0, to: 0, lines: [A, B, ROW] });
});

test("引用里的表格行：去掉前缀能认出来", () => {
  assert.equal(quoteText(["> | a | b |"], 0), "| a | b |");
  assert.equal(quoteText(["```", "> | a |", "```"], 1), "> | a |");
  assert.equal(quoteText(["x"], 5), "");
});
