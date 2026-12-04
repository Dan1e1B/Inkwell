# Inkwell

A tiny markdown notebook app. Started this because I wanted something between a plain
text file and Notion for lecture notes and random blog drafts — local files, no account,
no sync nonsense.

Notes are stored as plain `.md` files in `Documents/Inkwell Notes`, so they're still
yours even if you stop using the app.

## Features

- split editor with live markdown preview
- notes saved as plain markdown files, nothing proprietary
- inline quick-calc: `{{ 2 + 2 }}` gets computed right in the preview
- export a note to HTML or PDF (PDF export needs [pandoc](https://pandoc.org) installed)
- dark mode
- a settings panel for the pandoc export flags, notes folder, etc.

## Running it

```
npm install
npm start
```

## Ideas / todo

- [ ] tags / notebooks instead of one flat list
- [ ] a proper search (current one is just a substring filter)
- [ ] syntax highlighting in the editor itself, not just the preview
- [ ] maybe rename the "quick-calc" thing, nobody will know what `{{ }}` means
- [ ] look into why the window doesn't remember its size between launches
