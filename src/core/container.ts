/**
 * 在引用、callout、列表里的代码块中插几行（粘贴、拖入、插入弹窗共用）：新加的每一行带上和当前行一样的前缀，
 * 不然「> 」断掉，图片掉到引用外面；代码块也会从那里断开。纯 TS，不碰 Obsidian。
 *
 * 只管这两样的前缀：
 * - 引用的「> 」（几层都行，列表项里的引用连同缩进）；
 * - 列表项里的代码块：缩进少于那一项的内容，代码块就断了。
 * 普通列表不补缩进：和顶层列表一直以来的规则一致（另起一行顶格写，Markdown 仍把它算进那一项）。
 * 顶层的代码块、文件头属性里的「>」只是文字，不算引用。
 */

import { expandInline, findBlocks, lastLine, parseImgLine, skipMask } from "./blocks";
import { joinPasted, listPasted, type PasteCaps, pastedLines } from "./insert";

export interface Pos {
  line: number;
  ch: number;
}

/** 把 from～to 换成 text */
export interface Insertion {
  from: Pos;
  to: Pos;
  text: string;
  /** 插进去的最后一行（图片或注释）在改完以后的第几行；接在列表记号后面的不算，是 null */
  last: number | null;
}

interface Level {
  kind: "quote" | "item";
  /** 列表项：内容从它外层算起缩进几列 */
  width: number;
}

interface LineInfo {
  /** 这一行最后一个「> 」到哪个字（连同它前面的缩进、列表记号）；不在引用里是 0 */
  quoteEnd: number;
  /** 几层引用 */
  depth: number;
  /** 最里面那层引用是从这一行开始的（callout 的标题只能在这种行上） */
  opened: boolean;
  /** 在代码块里（含开头、结尾那两行） */
  fence: Fence | null;
  edge: "open" | "close" | null;
  /** 开头、结尾那行的 ``` 从第几个字开始 */
  mark: number;
}

interface Fence {
  char: string;
  size: number;
  /** 代码块在列表项里时要补的缩进（从最里面的引用后面算起）；不在列表项里是空的 */
  indent: string;
  /** 开头的 ``` 和列表记号写在同一行（「- ```js」） */
  onMarker: boolean;
}

const MARKER = /^([-*+]|\d{1,9}[.)])(?=[ \t]|$)/;
const RULE = /^(?:(?:\*[ \t]*){3,}|(?:-[ \t]*){3,}|(?:_[ \t]*){3,})$/;
const OPEN = /^(`{3,}|~{3,})(.*)$/;

/** 从第 col 列开始的一段空白占几列（Tab 对齐到 4 的倍数） */
function columns(ws: string, col: number): number {
  let c = col;
  for (const x of ws) c = x === "\t" ? c + 4 - (c % 4) : c + 1;
  return c - col;
}

/** 逐行读到第 upto 行，记下各行在什么里面 */
function scan(lines: string[], upto: number): LineInfo[] {
  const out: LineInfo[] = [];
  let stack: Level[] = [];
  let fence: Fence | null = null;
  /** 上一行是段落：下一行不带前缀也接着算（懒续行） */
  let para = false;
  let start = 0;
  if (lines[0]?.trimEnd() === "---") {
    const end = lines.findIndex((l, i) => i > 0 && /^(?:---|\.\.\.)\s*$/.test(l));
    if (end > 0) start = end + 1;
  }
  for (let i = 0; i <= upto && i < lines.length; i++) {
    const info: LineInfo = { quoteEnd: 0, depth: 0, opened: false, fence: null, edge: null, mark: 0 };
    out.push(info);
    if (i < start) continue;
    const s = lines[i];
    let at = 0;
    let col = 0;
    /** 已经用掉的列可能落在 Tab 中间：剩下的空白列数按 col 算，at 仍停在这个 Tab 上 */
    let used = 0;
    const blanks = (): { n: number; next: number } => {
      const ws = /^[ \t]*/.exec(s.slice(at))![0];
      return { n: columns(ws, col - used) - used, next: at + ws.length };
    };
    const eat = (n: number): void => {
      let left = n;
      while (left > 0 && at < s.length) {
        const w = (s[at] === "\t" ? 4 - ((col - used) % 4) : 1) - used;
        if (w > left) {
          used += left;
          col += left;
          return;
        }
        left -= w;
        col += w;
        used = 0;
        at++;
      }
    };
    const toText = (): void => eat(blanks().n);
    const quote = (): void => {
      toText();
      at++;
      col++;
      used = 0;
      if (s[at] === " " || s[at] === "\t") eat(1);
      // 「>」后面直接跟 Tab：整个 Tab 算前缀
      info.quoteEnd = used ? at + 1 : at;
      info.depth++;
    };
    // 1. 接着外层的引用、列表项
    let kept = 0;
    for (const lv of stack) {
      const b = blanks();
      const blank = b.next >= s.length;
      if (lv.kind === "quote") {
        if (blank || b.n > 3 || s[b.next] !== ">") break;
        quote();
      } else if (!blank) {
        if (b.n < lv.width) break;
        eat(lv.width);
      }
      kept++;
    }
    const lost = kept < stack.length;
    if (fence && !lost) {
      info.fence = fence;
      const b = blanks();
      const t = s.slice(b.next).trimEnd();
      if (b.n <= 3 && t.length >= fence.size && t === fence.char.repeat(t.length)) {
        info.edge = "close";
        info.mark = b.next;
        fence = null;
      }
      para = false;
      continue;
    }
    if (fence) {
      fence = null;
      para = false;
    }
    // 2. 这一行新开的引用、列表项
    const fresh: Level[] = [];
    /** 最里面的引用后面开的列表记号到哪个字 */
    let markerEnd = 0;
    for (;;) {
      const b = blanks();
      const rest = s.slice(b.next);
      if (!rest || b.n > 3) break;
      if (rest[0] === ">") {
        quote();
        info.opened = true;
        markerEnd = 0;
        fresh.push({ kind: "quote", width: 0 });
        continue;
      }
      const m = RULE.test(rest.trimEnd()) ? null : MARKER.exec(rest);
      if (!m) break;
      toText();
      at += m[1].length;
      col += m[1].length;
      const gap = blanks();
      const empty = gap.next >= s.length;
      const pad = empty || gap.n > 4 ? 1 : gap.n;
      eat(pad);
      info.opened = false;
      markerEnd = at;
      fresh.push({ kind: "item", width: b.n + m[1].length + pad });
    }
    const b = blanks();
    const rest = s.slice(b.next);
    const open = b.n <= 3 ? OPEN.exec(rest) : null;
    const fenced = open && !(open[1][0] === "`" && open[2].includes("`")) ? open : null;
    if (lost && para && rest && !fresh.length && !fenced && !/^#{1,6}(?:[ \t]|$)/.test(rest) && !RULE.test(rest.trimEnd())) continue;
    stack = [...stack.slice(0, kept), ...fresh];
    if (fenced) {
      const inItem = stack.length > 0 && stack[stack.length - 1].kind === "item";
      const lead = s.slice(info.quoteEnd, b.next);
      fence = {
        char: fenced[1][0],
        size: fenced[1].length,
        indent: inItem ? lead.replace(/[^\t]/g, " ") : "",
        onMarker: markerEnd > 0,
      };
      info.fence = fence;
      info.edge = "open";
      info.mark = b.next;
      para = false;
      continue;
    }
    para = !!rest && !/^#{1,6}(?:[ \t]|$)/.test(rest) && !RULE.test(rest.trimEnd());
  }
  return out;
}

/** 下一行接着写要用的引用前缀：这一行的照抄，列表记号换成一样宽的空格 */
function quotePrefix(line: string, info: LineInfo): string {
  return line.slice(0, info.quoteEnd).replace(/[^>\t]/g, " ");
}

interface Place {
  /** 光标不能落在前缀里：前缀到哪个字 */
  min: number;
  quote: string;
  /** 列表项里的代码块要补的缩进 */
  indent: string;
}

function placeOf(lines: string[], infos: LineInfo[], p: Pos): Place {
  const s = lines[p.line];
  const info = infos[p.line];
  const quote = quotePrefix(s, info);
  const f = info.fence;
  const inCode = f && f.indent && (info.edge === null || (info.edge === "open" ? p.ch >= (f.onMarker ? info.mark : 1) : p.ch <= info.mark));
  if (!inCode) return { min: info.quoteEnd, quote, indent: "" };
  // 这一行开头的缩进里，够代码块缩进的那一段算前缀
  let min = info.quoteEnd;
  const want = columns(f.indent, 0);
  while (min < s.length && /[ \t]/.test(s[min]) && columns(s.slice(info.quoteEnd, min), 0) < want) min++;
  return { min: info.edge === "open" && f.onMarker ? info.mark : min, quote, indent: f.indent };
}

const joinPrefix = (quote: string, indent: string, text: string): string => (text ? quote + indent + text : (quote + indent).trimEnd());

/**
 * 在 from～to（选中的那段，没选就是光标）插几行，自成一段：前后有字就各补换行，新加的行带前缀。
 * linesOf 给出要插的行；listOf 给出时，光标在只有列表记号的地方就接在记号后面（见 listPasted），返回 null 照常插
 */
export function insertionAt(lines: string[], from: Pos, to: Pos, body: string[], listOf?: (before: string, after: string) => string | null): Insertion {
  const infos = scan(lines, Math.max(from.line, to.line));
  const a = placeOf(lines, infos, from);
  // 选到下一行行首为止：那一行原样留着，前缀本来就在
  const whole = to.line > from.line && to.ch === 0;
  const b = whole ? { min: 0, quote: "", indent: "" } : placeOf(lines, infos, to);
  const head = lines[from.line];
  const info = infos[from.line];
  const start: Pos = { line: from.line, ch: Math.max(from.ch, a.min) };
  let end: Pos = { line: to.line, ch: Math.max(to.ch, b.min) };
  let before = head.slice(a.min, start.ch);
  let after = lines[end.line].slice(end.ch);
  let keep = "";
  // callout 的标题行：标题整个留在原地，图片放到下一行
  const title = info.opened && from.line === to.line ? /^[ \t]*\[![^\]]+\][+-]?/.exec(head.slice(info.quoteEnd)) : null;
  if (title && (start.ch === end.ch || start.ch >= info.quoteEnd + title[0].length)) {
    keep = after;
    before = head.slice(info.quoteEnd, start.ch) + after;
    after = "";
    end = { line: from.line, ch: head.length };
  }
  const list = listOf?.(before, after) ?? null;
  const own = list !== null ? list.split("\n") : body;
  const broke = list === null && before.trim() !== "";
  // 直接放在这一行：「>」后面没有空格的补一个，代码块的缩进不够的补齐
  let first = "";
  if (!broke && list === null) {
    if (before === "" && info.quoteEnd > 0 && start.ch === info.quoteEnd && head[info.quoteEnd - 1] === ">") first = " ";
    if (a.indent) {
      const have = head.slice(info.quoteEnd, start.ch);
      if (!have.trim() && columns(have, 0) < columns(a.indent, 0)) first += a.indent.startsWith(have) ? a.indent.slice(have.length) : a.indent;
    }
  }
  const rows = own.map((l, i) => (i === 0 && !broke ? first + l : joinPrefix(a.quote, a.indent, l)));
  let text = keep + (broke ? "\n" : "") + rows.join("\n");
  if (after.trim()) text += "\n" + b.quote + (to.line === from.line ? a.indent : b.indent);
  return { from: start, to: end, text, last: list !== null ? null : from.line + (broke ? 1 : 0) + own.length - 1 };
}

/** 粘贴、拖入用：同上，光标在只有列表记号的一行时接在记号后面 */
export function pasteAt(lines: string[], from: Pos, to: Pos, body: string[], links: string[], width: number | number[]): Insertion {
  return insertionAt(lines, from, to, body, (before, after) => listPasted(before, after, links, width));
}

/** 去掉引用前缀的一段：inner 的第 k 行是原文的第 k + off 行 */
interface Inner {
  inner: string[];
  off: number;
  info: LineInfo;
  strip: RegExp;
}

/** 第 line 行所在的那段引用，去掉前缀；不在引用里是整篇原文；行号超出、对不上返回 null */
function innerOf(lines: string[], line: number): Inner | null {
  const info = line >= 0 && line < lines.length ? scan(lines, line)[line] : undefined;
  if (!info) return null;
  const strip = new RegExp(`^(?:[ \\t]*>[ \\t]?){${info.depth}}`);
  if (!info.depth) return { inner: lines, off: 0, info, strip };
  const body = (i: number): string | null => {
    const m = strip.exec(lines[i]);
    return m ? lines[i].slice(m[0].length) : null;
  };
  if (body(line) === null) return null;
  let top = line;
  while (top > 0 && body(top - 1) !== null) top--;
  let end = line;
  while (end + 1 < lines.length && body(end + 1) !== null) end++;
  // 前面垫一个空行：引用第一行写的「---」不是文件头属性
  const inner = [""];
  for (let i = top; i <= end; i++) inner.push(body(i)!);
  return { inner, off: top - 1, info, strip };
}

/**
 * 接着粘贴的图并进上面那块（见 joinPasted）；在引用里时，把同一段引用的前缀去掉再看，写回时补上。
 * 返回的行已经带好前缀
 */
export function joinPastedAt(lines: string[], line: number, ch: number, links: string[], last?: number, caps?: PasteCaps): { from: number; to: number; lines: string[] } | null {
  const q = innerOf(lines, line);
  if (!q) return null;
  const { inner, off, info, strip } = q;
  const j = joinPasted(inner, line - off, Math.max(0, ch - info.quoteEnd), links, last === undefined ? undefined : last - off, caps);
  if (!j || !info.depth) return j;
  const quote = quotePrefix(lines[j.to + off], { ...info, quoteEnd: strip.exec(lines[j.to + off])![0].length });
  return { from: j.from + off, to: j.to + off, lines: j.lines.map((l) => joinPrefix(quote, "", l)) };
}

/**
 * 光标在一块图片中间（图片行末尾、它的注释还在下面；并排的两张之间）：挪到这块的末尾。
 * 不挪的话，新插的几行会把原来的注释和图片隔开，题注就归到新图上了
 */
function pastBlock(lines: string[], p: Pos): Pos {
  const q = innerOf(lines, p.line);
  if (!q) return p;
  const ex = expandInline(q.inner);
  const line = p.line - q.off;
  const b = findBlocks(ex.lines).find((x) => !x.list && ex.map[x.start] <= line && line <= ex.map[lastLine(x)]);
  if (!b) return p;
  const end = ex.map[lastLine(b)];
  if (end === ex.map[b.start] || (line === ex.map[b.start] && p.ch <= q.info.quoteEnd)) return p;
  return { line: end + q.off, ch: lines[end + q.off].length };
}

/**
 * 插进去的图片能不能写题注，和工具条上能不能填一样：代码块、公式、文件头属性里的不是图片；接在「- 」「# 」后面的是列表图，不行。
 * 有字的列表项下面另起的一行是普通图片，可以（Obsidian 里顶格的注释行不会把列表断开）
 */
function canCaption(lines: string[], ins: Insertion, n: number): boolean {
  if (ins.last === null) return false;
  const text = lines[ins.from.line].slice(0, ins.from.ch) + ins.text + lines[ins.to.line].slice(ins.to.ch);
  const all = [...lines.slice(0, ins.from.line), ...text.split("\n"), ...lines.slice(ins.to.line + 1)];
  const k = ins.last - n + 1;
  const info = scan(all, k)[k];
  if (info.fence || skipMask(all)[k]) return false;
  const img = parseImgLine(all[k].slice(info.quoteEnd));
  return !!img && !img.prefix;
}

export interface PastePlan {
  width: number | number[];
  row: boolean;
  /** 能并进上面那块图片（粘贴、没选中文字、并排开着） */
  join: boolean;
  /** 刚粘完、笔记和光标都没动过时，刚粘的那块最后一行（见 joinPasted） */
  last?: number;
  /** 题注模板拼出来的题注；没设模板不给 */
  caps?: PasteCaps;
  /** 图片会落在表格的两行之间：不写题注（注释行会把表格断开，替代文字的 | 会被当成分隔列） */
  table?: boolean;
}

/** 粘贴、拖入的图片写到哪、写成什么：能并进上面那块就并（join），否则自成一段（ins） */
export function planPaste(lines: string[], from: Pos, to: Pos, links: string[], o: PastePlan): { join: { from: number; to: number; lines: string[] } } | { ins: Insertion } {
  let a = from;
  let b = to;
  if (o.caps && from.line === to.line && from.ch === to.ch) a = b = pastBlock(lines, from);
  const join = o.join ? joinPastedAt(lines, a.line, a.ch, links, o.last, o.caps) : null;
  if (join) return { join };
  const body = pastedLines(links, { width: o.width, row: o.row });
  const ins = pasteAt(lines, a, b, body, links, o.width);
  if (o.table || !o.caps?.caps.some((c) => c.trim()) || !canCaption(lines, ins, body.length)) return { ins };
  return { ins: pasteAt(lines, a, b, pastedLines(links, { width: o.width, row: o.row, caps: o.caps }), links, o.width) };
}

/** 引用里这一行去掉引用前缀后的内容（看是不是表格行用）；不在引用里就是原文 */
export function quoteText(lines: string[], line: number): string {
  if (line < 0 || line >= lines.length) return "";
  return lines[line].slice(scan(lines, line)[line].quoteEnd);
}
