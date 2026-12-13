/**
 * 标注图 → 原图：标注图的元数据里记着原图路径。右键菜单要当场知道「这张是不是标注图、原图还在不在」，
 * 而读文件是异步的：弹菜单前先 warmAnnot 读一次（按修改时间记着，没改过不重读），菜单里用 annotOrigin 查。
 */

import { type App, Notice, TFile } from "obsidian";
import { readPngText } from "../core/png-meta";
import { META_KEY, parseAnnot } from "../core/shapes";
import { t } from "../i18n";
import { IMAGE_EXT } from "./cleanup";
import { ConfirmModal } from "./library";
import { mergeImage } from "./move";

const known = new WeakMap<TFile, { mtime: number; src: string | null }>();
/** 读得太慢（云盘上还没下载的大图）就不等了，菜单先出来 */
const WAIT = 300;

const isPng = (f: TFile): boolean => f.extension.toLowerCase() === "png";

/** 读一次这张图的标注数据，最多等一小会儿 */
export async function warmAnnot(app: App, f: TFile | null): Promise<void> {
  if (!f || !isPng(f) || known.get(f)?.mtime === f.stat.mtime) return;
  const mtime = f.stat.mtime;
  const read = app.vault.readBinary(f).then(
    (b) => void known.set(f, { mtime, src: parseAnnot(readPngText(new Uint8Array(b), META_KEY))?.src ?? null }),
    () => undefined,
  );
  await Promise.race([read, new Promise<void>((r) => window.setTimeout(r, WAIT))]);
}

/** 还没读过时先按名字认：「原图名-标注.png」「原图名-annotated-2.png」，同一个文件夹里有那张原图 */
function guess(f: TFile): TFile | null {
  const m = /^(.+)-(?:标注|annotated)(?:[- ]\d+)?$/.exec(f.basename);
  if (!m || !isPng(f)) return null;
  const o = f.parent?.children.find((x) => x instanceof TFile && x.basename === m[1] && IMAGE_EXT.has(x.extension.toLowerCase()));
  return o instanceof TFile ? o : null;
}

/** 这张标注图的原图；不是标注图、原图不在了返回 null。没读过时按名字认，真要换时（confirmRestoreOrigin）再核对 */
export function annotOrigin(app: App, f: TFile): TFile | null {
  const k = known.get(f);
  if (!k || k.mtime !== f.stat.mtime) return guess(f);
  if (!k.src) return null;
  const o = app.vault.getAbstractFileByPath(k.src);
  return o instanceof TFile && o !== f ? o : null;
}

/** 恢复成原图：问一句，用到标注图的链接都改回原图，标注图按 Obsidian 的删除设置删掉 */
export async function confirmRestoreOrigin(app: App, f: TFile, done: () => void): Promise<void> {
  await warmAnnot(app, f);
  const read = known.get(f);
  const orig = read?.mtime === f.stat.mtime ? annotOrigin(app, f) : null;
  if (!orig) {
    new Notice(t.toOriginMissing);
    return;
  }
  const permanent = (app.vault as unknown as { getConfig?: (k: string) => unknown }).getConfig?.("trashOption") === "none";
  new ConfirmModal(app, t.toOrigin, t.toOriginDesc(orig.name, f.name, permanent), t.toOriginOk, async () => {
    try {
      await mergeImage(app, f, orig);
      done();
      new Notice(t.toOriginDone(orig.name));
    } catch (err) {
      console.error("[gogoga-image] restore original failed", err);
      new Notice(t.saveFailed);
    }
  }).open();
}
