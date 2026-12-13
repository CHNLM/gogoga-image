// 构建时由 scripts/gen-whatsnew.mjs 从 CHANGELOG 生成，别直接改
export const WHATS_NEW: { version: string; date: string; zh: string; en: string }[] = [
 {
  "version": "0.29.0",
  "date": "2026-12-13",
  "zh": "### 新增\n- 标注过的图右键多了「恢复成原图」（[#14](https://github.com/JackWeiGogoga/gogoga-image/issues/14)）：确认后，用到它的链接都改回标注前的原图，带标注的那张移进回收站。工具条「更多」和阅读视图的右键菜单里也有。原来要打开标注窗口把标注全删掉再保存。\n- 标注能多选了（[#14](https://github.com/JackWeiGogoga/gogoga-image/issues/14)）：用「选择」工具按住 Shift 点选几个，或按 ⌘A / Ctrl+A 全选，一起挪动、改颜色、改粗细、删除，撤销算一步。",
  "en": "### Added\n- Right-click an annotated image and choose \"Revert to original\" ([#14](https://github.com/JackWeiGogoga/gogoga-image/issues/14)): after you confirm, every link to it goes back to the image before annotation, and the annotated copy moves to the trash. It is also in the toolbar's More menu and in reading view. Before, you had to delete every annotation and save.\n- Select several annotations ([#14](https://github.com/JackWeiGogoga/gogoga-image/issues/14)): hold Shift and click with the Select tool, or press ⌘A / Ctrl+A for all, then move, recolor, resize or delete them together as one undo step."
 },
 {
  "version": "0.28.0",
  "date": "2026-12-13",
  "zh": "### 改进\n- 标注里的文字更好挪了（B 站用户反馈）：用「文字」工具按住写好的文字就能直接拖，点一下才是改字；正在写的文字框，按住虚线框外面一圈也能拖。原来只有「选择」工具能挪。\n- 标注时放大后，用「选择」工具拖空白处就能挪画面，不用再按住空格。\n- 设了「粘贴后的显示宽度」时，比它窄的图按原尺寸显示，不再放大变糊（[#14](https://github.com/JackWeiGogoga/gogoga-image/issues/14)）。\n\n### 修复\n- 标注时鼠标移到正在写的文字框上会变成一块白色，挡住下面的图（B 站用户反馈）。现在底色一直透明，虚线框也贴着文字，不再宽出一截。\n- 打开标注窗口时「选择」按钮上多一个圈，看着像选中了它，其实用的是矩形（[#14](https://github.com/JackWeiGogoga/gogoga-image/issues/14)）。",
  "en": "### Improved\n- Text annotations are easier to move (user feedback): with the Text tool, press and drag finished text to move it, or click it to edit. While typing, drag the area just outside the dashed box. Before, only the Select tool could move text.\n- When zoomed in while annotating, drag an empty area with the Select tool to move around, without holding Space.\n- With a display width set for pasted images, narrower images now keep their own size instead of being enlarged ([#14](https://github.com/JackWeiGogoga/gogoga-image/issues/14)).\n\n### Fixed\n- The text box turned solid white when the mouse was over it while annotating, hiding the image underneath (user feedback). It now stays transparent, and the dashed box fits the text.\n- Opening the annotation window drew a ring around the Select button, as if it were active, while the Rectangle tool was in use ([#14](https://github.com/JackWeiGogoga/gogoga-image/issues/14))."
 },
 {
  "version": "0.27.0",
  "date": "2026-12-13",
  "zh": "### 新增\n- 手机、平板上选中图片后，工具条最前面多了一个拖动手柄，手指按住它拖，和电脑上拖图片一样：拖到另一张图左边或右边就并排，拖到两段文字之间就挪过去（用户反馈）。原来手机上在图片上划动只会滚动页面，没法拖去并排。",
  "en": "### Added\n- On phones and tablets, a selected image's toolbar now starts with a drag grip. Press and drag it just like dragging an image on desktop: drop beside another image to put them side by side, or between paragraphs to move it (user feedback). Before, swiping over an image only scrolled the page, so images couldn't be arranged side by side."
 },
 {
  "version": "0.26.1",
  "date": "2026-12-13",
  "zh": "### 修复\n- 图片行紧跟在列表项下面（中间没空一行）时，编辑视图里并排的图片，在阅读视图里被拆开、上下错位（B 站用户反馈）。Markdown 会把这样的图片算进上面那个列表项，现在阅读视图也照样并排，排在那个列表项里。",
  "en": "### Fixed\n- Images placed side by side on the line right below a list item (with no empty line in between) were split apart in reading view (Bilibili feedback). Markdown counts such a line as part of the list item; reading view now lays them out side by side inside that item, as in Live Preview."
 },
 {
  "version": "0.26.0",
  "date": "2026-12-13",
  "zh": "### 新增\n- 设置「题注字号」（B 站用户反馈）：图片下面的题注可以比正文小一号（默认）、和正文一样，或大一号、大两号，实时预览、阅读视图、导出 PDF 都跟着变。",
  "en": "### Added\n- A \"Caption size\" setting (Bilibili feedback): captions under images can be a size smaller than body text (the default), the same size, or one or two sizes larger, in Live Preview, Reading view and PDF export."
 },
 {
  "version": "0.25.0",
  "date": "2026-12-13",
  "zh": "### 新增\n- 题注能换行（B 站用户反馈）：编辑题注时按 Shift+Enter 换行，回车保存，图片下面按行显示。并排里每张图自己的题注也一样。开着「把替代文字当题注」时，带换行的题注存在排版注释里（链接里放不下换行），不带换行的照旧写进链接。",
  "en": "### Added\n- Captions can have line breaks (Bilibili feedback): press Shift+Enter while editing a caption for a new line, Enter to save, and the caption shows line by line under the image. Each image's own caption in a row works the same. With \"Use alt text as caption\" on, a caption with line breaks is kept in the layout comment (a link can't hold a line break); one without stays in the link as before."
 },
 {
  "version": "0.24.0",
  "date": "2026-12-12",
  "zh": "### 新增\n- 笔记改名或挪到别的文件夹时，附件跟着走（B 站用户反馈，想用它替代 Attachment Management）：按命名模板起的图片名换成新笔记名，保存位置跟笔记有关的（`./assets/{笔记名}` 这类，或 Obsidian 的附件位置是「当前文件所在文件夹」下的）挪到新位置，笔记里的链接跟着改，挪空的旧文件夹删掉，改完提示一次。只动只被这篇笔记引用的附件：手动起的名字不改名，别的笔记、白板也在用的不动。关掉「粘贴、拖入图片时按模板命名」就不管，交给别的附件插件。",
  "en": "### Added\n- Attachments follow their note when it is renamed or moved to another folder (Bilibili feedback, to replace Attachment Management): images named from the naming template take the new note name, attachments whose save location depends on the note (such as `./assets/{note}`, or Obsidian's attachment location under the note's folder) move to the new place, links in the note follow, emptied old folders are removed, and a notice says how many changed. Only attachments used by that note alone are touched: names you chose yourself keep their name, and images also used by other notes or canvases stay put. With \"Name pasted and dropped images with a template\" off, nothing happens, so another attachment plugin can do it."
 },
 {
  "version": "0.23.0",
  "date": "2026-12-12",
  "zh": "### 新增\n- 图片右键菜单加「转灰度」（B 站用户反馈）：和「反色」一样直接改原图，改前留备份，右键「恢复编辑前的版本」能找回；透明的地方不动。实时预览、阅读视图、脑图的「编辑图片」菜单里都有。\n- 批量处理加「改颜色」：转灰度或反色，当前笔记、文件夹、全库、图片库里选中的图都能一起改。可以只改颜色，也可以同时转格式、缩小、改名；不换格式时按原格式存，原图进回收站。GIF、SVG、标注图不动。\n\n### 改进\n- 粘贴、拖入图片设了转格式却没转时，提示说明原因（微信群反馈「拖图转格式有时成功有时失败」）：JPG、WebP 默认不重新压缩（照片再压一遍会更糊，要转在设置里打开「JPG、WebP 也重新压缩」），转完反而更大的留原图。和「压缩后提示省了多少」用同一个开关，一次几张合成一条。\n- 图片库点选图片不再闪一下（#13）：格子原地换选中状态，不再整片重画；右边预览先显示缩略图，大图加载好再换上。\n- 图片库「移到文件夹」的文件夹候选改用 Obsidian 自己的建议列表（#13），样式跟着主题，能用方向键选；打一个新文件夹名直接按 Enter，还是按打的字挪，不会被换成已有的文件夹。",
  "en": "### Added\n- \"Grayscale\" in the image menu (Bilibili feedback): like \"Invert colors\", it edits the original and keeps a backup you can get back with \"Restore version before editing\"; transparent areas stay transparent. Available in Live Preview, Reading view and the mind map's Edit image menu.\n- \"Colors\" in Batch process: turn images to grayscale or invert them, for the current note, a folder, the whole vault or the images selected in the library. Use it on its own or together with converting, shrinking and renaming; without a format change the images keep their format, and the originals go to the trash. GIF, SVG and annotated images are left alone.\n\n### Improved\n- When a pasted or dropped image is not converted even though a format is set, a notice now says why (WeChat group feedback: \"converting dropped images sometimes works and sometimes doesn't\"). JPG and WebP are not recompressed by default (compressing photos again makes them blurrier; turn on \"Recompress JPG and WebP too\" to convert them), and a result that would be bigger keeps the original. It shares the \"Show how much was saved\" switch, and several images share one notice.\n- Selecting images in the image library no longer flickers (#13): tiles change their selected state in place instead of the whole grid redrawing, and the preview shows the thumbnail first, then the full image once it loads.\n- \"Move to folder\" in the image library now suggests folders with Obsidian's own suggestion list (#13), styled by your theme and navigable with the arrow keys. Typing a new folder name and pressing Enter still moves to what you typed instead of switching to an existing folder."
 },
 {
  "version": "0.22.1",
  "date": "2026-12-12",
  "zh": "### 修复\n- 批量处理、图片库改名、挪文件夹后，引用块里 `>` 后面直接跟 Tab 的那行图片链接没跟着改，笔记里显示「找不到」。这种写法实时预览照样显示成图片，Obsidian 的链接索引里却没有它；现在改链接时也按笔记原文找，代码块里的不动。批量处理「当前笔记」范围也会算上这类图片。",
  "en": "### Fixed\n- Batch processing, and renaming or moving in the image library, missed image links on callout lines where `>` is followed directly by a tab, leaving \"could not be found\" in the note. Live Preview shows such lines as images, but Obsidian's link index skips them; links are now also found in the note text (code blocks are left alone). Batch processing's \"Current note\" scope counts these images too."
 },
 {
  "version": "0.22.0",
  "date": "2026-12-12",
  "zh": "### 新增\n- 图片库可以管理其他附件：顶部下拉选「其他附件」，列出 PDF、音视频、Word / Excel / PPT、压缩包等，能筛出没被引用的、单个或批量改名、移到别的文件夹（笔记、白板里的链接跟着改）、移到回收站。格子里显示文件类型图标，双击打开。判断有没有被引用的规则和图片一样：白板里用到的、笔记原文里提到文件名的都算有用。\n- 图片右键菜单加「反色（黑底变白底）」：黑底变白底、白字变黑字，适合在墨水屏上看黑底截图。和旋转一样直接改原图，改前留备份，能用「恢复编辑前的版本」找回；透明的地方不动。实时预览、阅读视图和脑图里的「编辑图片」都有。",
  "en": "### Added\n- The image library can manage other attachments too: pick \"Other attachments\" in the top dropdown to list PDFs, audio and video, Word / Excel / PowerPoint files, archives and so on. Find the unused ones, rename one or many, move them to another folder (links in notes and canvases follow) or move them to the trash. Tiles show a file-type icon; double-click to open. A file counts as used by the same rules as images: canvases and notes that mention the file name keep it.\n- \"Invert colors (black background to white)\" in the image menu: black backgrounds turn white and white text turns black, handy for reading dark screenshots on e-ink screens. Like rotating, it edits the original file and keeps a backup you can get back with \"Restore version before editing\"; transparent areas stay transparent. Available in Live Preview, Reading view and the mind map's Edit image menu."
 }
];
