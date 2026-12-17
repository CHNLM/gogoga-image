/**
 * Excalidraw 画板里添加图片（粘贴、拖入、「插入图片」）：和笔记里粘贴一样改名、转格式、缩小、放进保存文件夹。
 *
 * Excalidraw 存新图片时，画板是当前文件、用户没设 onImageFilePathHook 脚本，就调 Obsidian 的 app.saveAttachment，
 * 再把返回的文件写进画板的「Embedded Files」。我们接的就是这一次调用（paste.ts 的 hookAttachCommand），不碰 Excalidraw 自己的方法；
 * 设了脚本、画板不是当前文件时它自己存，不经过这里。导出图、裁剪和标注生成的图也不走这个方法。
 *
 * 只拖入一个文件、存成的是 webp 或 gif 时，Excalidraw 会弹它的「插入文件」框问插成图片还是嵌入（这两种可能是动图）。
 * PNG 转成 WebP 后也会弹；定的是照样转，接受多点一下（2026-12-17）。粘贴、一次拖入几张不弹。
 * 旧格式画板（.excalidraw）里这个框出不来按钮，图插不进去，所以旧格式只改名、缩小，不转格式（图的内容本来就存在画板文件里）。
 *
 * 模板里的 {输入} 这里不弹框，当没填：粘贴的图是在 Excalidraw 保存画板的过程中存的，弹框会把保存卡住，
 * 关画板时它最多等约 10 秒就放弃保存，没答完框会丢内容。
 */

import { type App, FileView, MarkdownView, Notice, type TFile } from "obsidian";
import { t } from "../i18n";
import { newShrunk, type PasteOpts, saveImage, shrunkNotice } from "./paste";

const VIEW_TYPE = "excalidraw";
/** 截图粘贴时 Excalidraw 起的名字，等于没有原名；笔记里粘贴截图的原名是 image，{原名} 跟它一致 */
const PASTED_NAME = /^pasted image \d{14}(?:[_ ]\d+)?$/i;
/** 一次加几张是一张张存的：隔这么久没有下一张了再提示，合成一条 */
const NOTICE_WAIT = 600;

/** 当前文件是开着的 Excalidraw 画板就返回它（同一个文件正以 Markdown 打开着编辑时不算） */
export function activeDrawing(app: App): TFile | null {
  const file = app.workspace.getActiveFile();
  if (!file || app.workspace.getActiveViewOfType(MarkdownView)?.file === file) return null;
  return app.workspace.getLeavesOfType(VIEW_TYPE).some((l) => l.view instanceof FileView && l.view.file === file) ? file : null;
}

export type DrawingSaver = (drawing: TFile, data: ArrayBuffer, ext: string, name: string, fallback: () => Promise<TFile>) => Promise<TFile>;

export function drawingSaver(o: PasteOpts): DrawingSaver {
  // 一次拖入几张时 Excalidraw 同时来存：排队一张张存，免得两张挑中同一个序号
  let last: Promise<unknown> = Promise.resolve();
  let shrunk = newShrunk();
  let timer = 0;
  const notify = (): void => {
    const s = shrunk;
    shrunk = newShrunk();
    shrunkNotice(o, s);
  };
  const save = async (drawing: TFile, data: ArrayBuffer, ext: string, name: string, fallback: () => Promise<TFile>): Promise<TFile> => {
    window.clearTimeout(timer);
    try {
      const po: PasteOpts = drawing.extension === "md" ? o : { ...o, convert: () => ({ ...o.convert(), target: "off" }) };
      return await saveImage(po, new Uint8Array(data), ext, PASTED_NAME.test(name) ? "image" : name, drawing, new Date(), shrunk);
    } catch (err) {
      // 图不能丢：照 Excalidraw 原来的存法存
      console.error("[gogoga-image] save into drawing failed", err);
      const saved = await fallback();
      new Notice(t.drawingFallback + String((err as Error)?.message ?? err));
      return saved;
    } finally {
      window.clearTimeout(timer);
      timer = window.setTimeout(notify, NOTICE_WAIT);
    }
  };
  return (...args) => {
    const job = last.then(() => save(...args));
    last = job.catch(() => undefined);
    return job;
  };
}
