import { test } from "node:test";
import assert from "node:assert/strict";
import { findSame, type GotSeq, pickName, renderCaption } from "../../src/core/naming";
import { findBlocks, parseMeta } from "../../src/core/blocks";
import { joinPasted, pastedLines } from "../../src/core/insert";
import { planPaste } from "../../src/core/container";

// 题注模板：粘贴、拖入时按模板写题注（#17）
const D = new Date(2026, 11, 3, 9, 5, 7);
const A = "![[a.png]]";
const B = "![[b.png]]";
const C = "![[c.png]]";
const M = (o: object) => `<!-- gogoga-image: ${JSON.stringify(o)} -->`;
const cap = (tpl: string, input?: string, seq = 1) => renderCaption(tpl, { note: "n", date: D, orig: "a/b: c", input }, seq);

interface O {
  row?: boolean;
  join?: boolean;
  alt?: boolean;
  table?: boolean;
  width?: number;
  last?: number;
}
/** 文中的 ¦ 是光标（两个是选中一段）；caps 不给 = 没设题注模板。返回改完的全文 */
function paste(marked: string, links: string[], caps?: string[], o: O = {}): string {
  const pos: { line: number; ch: number }[] = [];
  const lines = marked.split("\n").map((l, line) => {
    let s = l;
    for (let i = s.indexOf("¦"); i >= 0; i = s.indexOf("¦")) {
      pos.push({ line, ch: i });
      s = s.slice(0, i) + s.slice(i + 1);
    }
    return s;
  });
  const p = planPaste(lines, pos[0], pos[pos.length - 1], links, { width: o.width ?? 0, row: o.row ?? true, join: o.join ?? true, last: o.last, table: o.table, caps: caps && { caps, alt: o.alt ?? false } });
  if ("join" in p) return [...lines.slice(0, p.join.from), ...p.join.lines, ...lines.slice(p.join.to + 1)].join("\n");
  const { from, to, text } = p.ins;
  return [...lines.slice(0, from.line), lines[from.line].slice(0, from.ch) + text + lines[to.line].slice(to.ch), ...lines.slice(to.line + 1)].join("\n");
}
const eq = (marked: string, want: string, links: string[], caps?: string[], o?: O) => assert.equal(paste(marked, links, caps, o), want, marked);

test("题注：变量同文件名，冒号、斜杠、引号原样；空的就是空的", () => {
  assert.equal(cap("{日期:YYYY-MM-DD HH:mm} {输入}", "海边/日落"), "2026-12-03 09:05 海边/日落");
  assert.equal(cap("图 {序号}：{原名}", undefined, 3), "图 03：a/b: c");
  assert.equal(cap("{note}. {prompt:3}", "一二三四"), "n. 一二三");
  assert.equal(cap('{prompt}', 'a "b" --> | [c]'), 'a "b" --> | [c]');
  assert.equal(cap(""), "");
  assert.equal(cap("{输入}", ""), "");
  assert.equal(cap("{不认识}"), "{不认识}");
  assert.equal(cap("{输入}", "{日期}"), "{日期}", "填的文字里的花括号不再当变量");
});

test("题注：没填 {输入} 时连同多余分隔符去掉，规则同文件名", () => {
  assert.equal(cap("{YYYY-MM-DD HH_mm }{prompt}", ""), "2026-12-03 09_05");
  assert.equal(cap("{日期}-{输入}-{序号}", "", 2), "20261203-02");
  assert.equal(cap("{输入} - {日期}", undefined), "20261203");
});

test("题注：整个是日期格式的花括号里能写冒号、斜杠", () => {
  assert.equal(cap("{YYYY-MM-DD HH:mm}"), "2026-12-03 09:05");
  assert.equal(cap("{YYYY/MM/DD}"), "2026/12/03");
  assert.equal(cap("{YYYYMMDDHHmmss}"), "20261203090507");
  assert.equal(cap("{笔记名:abc}"), "{笔记名:abc}");
});

test("{序号}：起名、找相同图片时记下用的是几；模板没有 {序号} 就不记", async () => {
  const v = { note: "n", date: D, orig: "" };
  const got: GotSeq = {};
  assert.equal(pickName("{笔记名}-{序号}", v, (b) => b === "n-01", got), "n-02");
  assert.equal(got.seq, 2);
  const same: GotSeq = {};
  const name = await findSame("{md5:4}-{序号}", v, (b) => b, (b) => Promise.resolve(b.endsWith("-03")), same);
  assert.ok(name?.endsWith("-03"));
  assert.equal(same.seq, 3);
  const none: GotSeq = {};
  pickName("{笔记名}", v, (b) => b === "n", none);
  assert.equal(none.seq, undefined);
});

test("单张、各占一行：每张后面一行注释；空题注不写", () => {
  const o = { width: 0, row: false };
  assert.deepEqual(pastedLines([A], { ...o, caps: { caps: ["甲"], alt: false } }), [A, M({ cap: "甲" })]);
  assert.deepEqual(pastedLines([A, B, C], { ...o, caps: { caps: ["甲", "", "丙"], alt: false } }), [A, M({ cap: "甲" }), B, C, M({ cap: "丙" })]);
  assert.deepEqual(pastedLines([A], { width: 300, row: true, caps: { caps: ["甲"], alt: false } }), ["![[a.png|300]]", M({ cap: "甲" })]);
});

test("并排：每张各自的题注写进 caps；超过 40 张分块不错位", () => {
  assert.deepEqual(pastedLines([A, B], { width: 0, row: true, caps: { caps: ["甲", "乙"], alt: true } }), [A, B, M({ row: 2, caps: ["甲", "乙"] })]);
  assert.deepEqual(pastedLines([A, B], { width: 0, row: true, caps: { caps: ["", ""], alt: false } }), [A, B, M({ row: 2 })]);
  const n = Array.from({ length: 41 }, (_v, i) => i);
  const bl = findBlocks(pastedLines(n.map((i) => `![[${i}.png]]`), { width: 0, row: true, caps: { caps: n.map((i) => `c${i}`), alt: false } }));
  assert.deepEqual(bl.map((b) => b.imgs.length), [40, 1]);
  assert.equal(bl[0].meta.caps?.[39], "c39");
  assert.equal(bl[1].meta.cap, "c40");
});

test("把替代文字当题注：单张写进替代文字，写不进的（像尺寸、有换行）写注释", () => {
  const one = (c: string, link = A, width = 0) => pastedLines([link], { width, row: true, caps: { caps: [c], alt: true } });
  assert.deepEqual(one("甲"), ["![[a.png|甲]]"]);
  assert.deepEqual(one("甲", A, 300), ["![[a.png|甲|300]]"]);
  assert.deepEqual(one("甲", "![](a%20b.png)", 300), ["![甲|300](a%20b.png)"]);
  assert.deepEqual(one("a|b [c]"), ["![[a.png|a/b c]]"]);
  assert.deepEqual(one("2024"), [A, M({ cap: "2024" })]);
  assert.deepEqual(one("一\n二"), [A, M({ cap: "一\n二" })]);
});

test("转义：引号、-->、竖线、方括号、换行都只占一行，读回来是原文", () => {
  const nasty = 'a "b" --> c --- | [[d]] \\ `e`\n第二行';
  for (const links of [[A], [A, B]]) {
    const lines = pastedLines(links, { width: 0, row: true, caps: { caps: links.map(() => nasty), alt: false } });
    assert.equal(lines.length, links.length + 1);
    const meta = lines[lines.length - 1];
    assert.equal(meta.indexOf("-->"), meta.length - 3);
    const m = parseMeta(meta);
    assert.equal(links.length === 1 ? m?.cap : m?.caps?.[1], nasty);
  }
});

test("接着粘贴：新图的题注归新图，原来的留在原位", () => {
  const join = (s: string, links: string[], caps: string[], alt = false) => {
    const real = s.split("\n");
    return joinPasted(real, real.length - 1, real[real.length - 1].length, links, undefined, { caps, alt })?.lines;
  };
  assert.deepEqual(join(`${A}\n${M({ cap: "甲" })}`, [B], ["乙"]), [A, B, M({ row: 2, caps: ["甲", "乙"] })]);
  assert.deepEqual(join(`${A}\n${M({ cap: "甲" })}`, [B], [""]), [A, B, M({ row: 2, caps: ["甲", ""] })]);
  assert.deepEqual(join(A, [B, C], ["乙", "丙"]), [A, B, C, M({ row: 3, caps: ["", "乙", "丙"] })]);
  assert.deepEqual(join(`${A}\n${B}\n${M({ row: 2, caps: ["甲", "乙"], cap: "整行" })}`, [C], ["丙"]), [A, B, C, M({ row: 3, caps: ["甲", "乙", "丙"], cap: "整行" })]);
  assert.deepEqual(join(`${A}\n${B}\n${M({ row: 2 })}`, [C], ["丙"]), [A, B, C, M({ row: 3, caps: ["", "", "丙"] })]);
  // 替代文字当题注：第一张写在链接里的题注，并排后也还在
  assert.deepEqual(join("![[a.png|甲|300]]", [B], ["乙"], true), ["![[a.png|甲|300]]", B, M({ row: 2, caps: ["甲", "乙"] })]);
  assert.deepEqual(join("![[a.png|甲]]", [B], ["乙"]), ["![[a.png|甲]]", B, M({ row: 2, caps: ["", "乙"] })], "开关关着：替代文字不是题注");
});

test("普通的地方：前后有字各补换行", () => {
  eq("前¦后", `前\n${A}\n${M({ cap: "甲" })}\n后`, [A], ["甲"]);
  eq("前¦", `前\n${A}\n${M({ cap: "甲" })}\n${B}\n${M({ cap: "乙" })}`, [A, B], ["甲", "乙"], { row: false });
});

test("没设模板、题注是空的：和原来写的一样", () => {
  for (const s of ["前¦后", "> 字¦", "- ¦", "- 字¦", `${A}\n¦`]) {
    for (const links of [[B], [B, C]]) assert.equal(paste(s, links, links.map(() => "")), paste(s, links), s);
  }
});

test("引用、callout：注释行也带前缀，后半句不掉出去", () => {
  eq("> 前半¦后半\n\n尾", `> 前半\n> ${A}\n> ${M({ cap: "甲" })}\n> 后半\n\n尾`, [A], ["甲"]);
  eq("> [!note] 标题¦\n> 正文", `> [!note] 标题\n> ${A}\n> ${B}\n> ${M({ row: 2, caps: ["甲", "乙"] })}\n> 正文`, [A, B], ["甲", "乙"]);
  eq("> > ¦", `> > ${A}\n> > ${M({ cap: "甲" })}`, [A], ["甲"]);
  eq("- > 甲¦", `- > 甲\n  > ${A}\n  > ${M({ cap: "x" })}`, [A], ["x"]);
  eq(`> ${A}\n> ${M({ cap: "甲" })}\n> ¦`, `> ${A}\n> ${B}\n> ${M({ row: 2, caps: ["甲", "乙"] })}\n> `, [B], ["乙"]);
});

test("列表图（接在记号后面）不写题注；有字的列表项下面另起一行的照写，和工具条一样", () => {
  eq("- ¦", `- ${A}`, [A], ["甲"]);
  eq("- ¦", `- ${A}`, [A], ["甲"], { alt: true });
  eq("1. ¦", `1. ${A}\n2. ${B}`, [A, B], ["甲", "乙"]);
  eq("## ¦", `## ${A}`, [A], ["甲"]);
  eq("- 甲\n  - 乙¦\n  - 丙", `- 甲\n  - 乙\n${A}\n${M({ cap: "x" })}\n  - 丙`, [A], ["x"]);
  eq("> - 甲¦\n> - 乙", `> - 甲\n> ${A}\n> ${M({ cap: "x" })}\n> - 乙`, [A], ["x"]);
  eq("- 甲\n  ¦", `- 甲\n  ${A}`, [A], ["x"]);
  eq("- 甲¦\n- 乙", `- 甲\n![[a.png|x]]\n- 乙`, [A], ["x"], { alt: true });
  eq("- 甲\n\n¦", `- 甲\n\n${A}\n${M({ cap: "x" })}`, [A], ["x"]);
  eq("- 甲¦", `- 甲\n${A}\n${B}\n${M({ row: 2, caps: ["x", "y"] })}`, [A, B], ["x", "y"]);
});

test("表格行之间、代码块、文件头、公式里，行首有空白：不写题注", () => {
  eq("| a |\n| - |¦\n| b |", `| a |\n| - |\n${A}\n| b |`, [A], ["甲"], { table: true, join: false });
  eq("| a |\n| - |¦\n| b |", `| a |\n| - |\n${A}\n| b |`, [A], ["甲"], { table: true, join: false, alt: true });
  for (const s of ["```\na¦\n```", "> ```\n> a¦\n> ```", "- 项\n  ```\n  a¦\n  ```", "---\nk: v¦\n---", "$$\nx¦\n$$", "字\n  ¦"]) assert.equal(paste(s, [A], ["甲"]), paste(s, [A]), s);
});

test("光标在一块图片中间：新图排到这块后面，原来的题注不换主人", () => {
  const one = `${A}¦\n${M({ cap: "甲" })}\n尾`;
  eq(one, `${A}\n${B}\n${M({ row: 2, caps: ["甲", "乙"] })}\n尾`, [B], ["乙"]);
  eq(one, `${A}\n${M({ cap: "甲" })}\n${B}\n${M({ cap: "乙" })}\n尾`, [B], ["乙"], { row: false, join: false });
  eq(`${A}¦\n${B}\n${M({ row: 2, caps: ["甲", "乙"] })}`, `${A}\n${B}\n${M({ row: 2, caps: ["甲", "乙"] })}\n${C}\n${M({ cap: "丙" })}`, [C], ["丙"], { join: false });
  eq(`> ${A}¦\n> ${M({ cap: "甲" })}`, `> ${A}\n> ${M({ cap: "甲" })}\n> ${B}\n> ${M({ cap: "乙" })}`, [B], ["乙"], { row: false, join: false });
  eq(`¦${A}\n${M({ cap: "甲" })}`, `${B}\n${M({ cap: "乙" })}\n${A}\n${M({ cap: "甲" })}`, [B], ["乙"], { join: false });
});
