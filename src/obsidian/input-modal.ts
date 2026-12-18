/**
 * 文件名模板或题注模板里有 {输入}（{prompt}）时，粘贴、拖入后先弹这个框让人填一段文字（#9、#17），两边用同一段。
 * 一次几张只问一次；回车确定，Esc、点「跳过」或者留空 = 这段空着（模板里它连同多出来的分隔符一起去掉）
 */

import { type App, Modal, Setting } from "obsidian";
import { t } from "../i18n";

/** 按模板拼出来的文件名、题注；模板里没用到 {输入} 的那个不给 */
export interface InputPreview {
  name?: string;
  caption?: string;
}

class InputModal extends Modal {
  private value = "";
  private done = false;

  constructor(
    app: App,
    private readonly count: number,
    private readonly preview: (input: string) => InputPreview,
    private readonly resolve: (input: string) => void,
  ) {
    super(app);
  }

  onOpen(): void {
    this.modalEl.addClass("ggi-input-modal");
    const { name, caption } = this.preview("");
    const use = caption === undefined ? "name" : name === undefined ? "caption" : "both";
    const text = { name: [t.inputTitle, t.inputTitleMany, t.inputPlaceholder], caption: [t.inputCapTitle, t.inputCapTitleMany, t.inputCapPlaceholder], both: [t.inputBothTitle, t.inputBothTitleMany, t.inputBothPlaceholder] } as const;
    const [title, titleMany, placeholder] = text[use];
    this.titleEl.setText(this.count > 1 ? titleMany(this.count) : title);
    const c = this.contentEl;
    const input = c.createEl("input", { type: "text", cls: "ggi-input-field", attr: { placeholder } });
    const nameHint = use === "caption" ? null : c.createDiv({ cls: "ggi-input-preview" });
    const capHint = use === "name" ? null : c.createDiv({ cls: "ggi-input-preview is-caption" });
    const sync = (): void => {
      this.value = input.value;
      const p = this.preview(this.value);
      nameHint?.setText(t.inputPreview(p.name ?? ""));
      capHint?.setText(t.inputCapPreview(p.caption ?? ""));
    };
    input.addEventListener("input", sync);
    input.addEventListener("keydown", (ev) => {
      if (ev.isComposing || ev.key !== "Enter") return;
      ev.preventDefault();
      this.finish(this.value);
    });
    sync();
    new Setting(c)
      .addButton((b) => b.setButtonText(t.inputSkip).onClick(() => this.finish("")))
      .addButton((b) =>
        b
          .setButtonText(t.inputOk)
          .setCta()
          .onClick(() => this.finish(this.value)),
      );
    window.setTimeout(() => input.focus(), 0);
  }

  private finish(v: string): void {
    this.done = true;
    this.resolve(v.trim());
    this.close();
  }

  onClose(): void {
    this.contentEl.empty();
    // Esc、点遮罩关掉：当没填
    if (!this.done) this.resolve("");
  }
}

/** 问一段文字；preview(输入) 给出按模板会起成的文件名、写成的题注，框里跟着显示 */
export function askInput(app: App, count: number, preview: (input: string) => InputPreview): Promise<string> {
  return new Promise((resolve) => new InputModal(app, count, preview, resolve).open());
}
