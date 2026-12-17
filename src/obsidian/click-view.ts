/**
 * 单击看大图：
 * - #5 图片链接的悬停预览里的图片、Obsidian 单独打开的图片标签页里的图片，点一下用大图查看器打开（能缩放、拖动）。
 *   这两处原来点了没反应，所以用单击；手机上点一下就行。预览框里编辑模式的笔记（.cm-editor）不管，那里点击是放光标、选图
 * - #15 阅读视图正文里的图片：单击用看大图打开，带上这篇的图片组（和右键「看大图」一样），盖掉 Obsidian 1.14 自带的放大。
 *   跟设置「阅读视图」走，关掉时不管。嵌入的笔记里的图也接管（它们在这篇的阅读视图里，右键菜单也认）。
 *   不管：外面包着链接的图（外链、内链照常跳转）、白板嵌入（点击是白板自己的操作）、
 *   gogoga Table 表格和脑图里的图（有自己的点击和看大图）
 */

import { type App } from "obsidian";
import { openImageViewer } from "../shared/image-viewer";
import { t } from "../i18n";
import { galleryOf, hit } from "./reading-menu";

const IMAGE_TAB = '.workspace-leaf-content[data-type="image"]';
/** 阅读视图里这些地方的图片单击不接管：链接、编辑器、白板、表格插件、脑图、标注图标和我们的工具条 */
const READING_SKIP = "a, .cm-editor, .canvas, .canvas-node, .canvas-embed, .ggt, .mm-viewport, .gg-mm-node, .callout-icon, .ggi-toolbar";

export interface ClickViewHost {
  app: App;
  /** 设置「阅读视图」开着 */
  reading(): boolean;
}

export function clickViewHandler(host: ClickViewHost): (e: MouseEvent) => void {
  return (e) => {
    if (e.button !== 0 || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const el = e.target as HTMLElement | null;
    if (!el || el.tagName !== "IMG") return;
    const img = el as HTMLImageElement;
    if (!img.currentSrc && !img.src) return;
    const inPopover = !!img.closest(".hover-popover, .popover") && !img.closest(".cm-editor");
    const inTab = !!img.closest(IMAGE_TAB);
    if (inPopover || inTab) {
      e.preventDefault();
      e.stopPropagation();
      openImageViewer(img, "ggi-lightbox", { close: t.closeImage, rotate: t.rotateView });
      return;
    }
    if (!host.reading() || img.closest(READING_SKIP)) return;
    const h = hit(host.app, e);
    if (!h) return;
    e.preventDefault();
    e.stopPropagation();
    openImageViewer(img, "ggi-lightbox", { close: t.closeImage, rotate: t.rotateView }, undefined, galleryOf(h.view, img));
  };
}
