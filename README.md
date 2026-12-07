# Table Cell Markdown

Write headings, lists, quotes, horizontal rules and code blocks inside Markdown table cells, and see them rendered in Live Preview and Reading view.

![Demo](assets/demo.gif)

![Screenshot](assets/screenshot.png)

Obsidian renders table cells as inline-only Markdown, so a cell such as `* first<br>* second` shows the raw asterisks. This plugin re-renders those cells as full Markdown. The note source is never changed.

- **Block syntax in cells**: headings (`#`), bullet and numbered lists (including nested ones), blockquotes (`>`), horizontal rules (`---`), fenced code blocks and `$$` math blocks.
- **Line breaks**: use `<br>` inside a cell to start a new line; `\|` is a literal pipe, so links like `[[note\|alias]]` keep working.
- **Only when needed**: cells with plain inline text (bold, links, tags, `-5 kg`) are left to Obsidian's native renderer.
- Works in Live Preview and Reading view, on desktop and mobile.

## Usage

Enable the plugin; there are no commands or settings. Example:

```markdown
| Topic | Notes |
| --- | --- |
| ### Plan | * Draft<br>* Review<br>	* Second pass |
| Quote | > Keep it short |
```

Click a cell in Live Preview to edit its source as usual.

## Compatibility

Reading view uses only Obsidian's public API. Live Preview reads the table cell model from Obsidian's internal editor structures; if a future Obsidian version changes them, the plugin silently falls back to the native rendering rather than breaking the table.

## Data and privacy

The plugin stores no data and makes no network requests.

## Installation

From Obsidian: **Settings → Community plugins → Browse**, search for "Table Cell Markdown".

Manual: download `main.js`, `manifest.json` and `styles.css` from the latest release into `<vault>/.obsidian/plugins/table-cell-markdown/`, then enable the plugin.

## License

[MIT](LICENSE)
