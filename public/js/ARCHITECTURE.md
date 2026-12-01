# Moody AI frontend architecture

`app.js` is the small ES-module entry point. It obtains a server build version and
asks `core/module-loader.js` to load the ordered feature chunks. `core/build-version.js`
uses `/api/build-version` with `cache: no-store`; if the endpoint is unavailable it
falls back to a unique per-page-load version so stale chunks are not reused.

## Module boundaries

| Module | Responsibility |
| --- | --- |
| `00-api-auth.js` | Session refresh, API wrapper, login redirection |
| `01-app-state.js` | Global state and DOM references |
| `02-shared-ui.js` | Shared formatting, toast, scrolling, Markdown rendering |
| `03-preview-panel.js` | Preview panel state, resizing, visibility controls |
| `04-preview-document.js` | Preview extraction and safe document generation |
| `05-preview-code-controls.js` | Code-block preview and highlighting controls |
| `06-chat-view.js` | Conversation URL/view and user-message rendering |
| `07-workflow-card.js` | Workflow card construction and command list |
| `08-workflow-events.js` | Workflow state updates, notes, timeline |
| `09-ask-you.js` | AI follow-up questions and response controls |
| `10-assistant-renderer.js` | Assistant messages and regenerate controls |
| `11-message-errors.js` | Error notices and stop-generation control |
| `12-chat-stream.js` | SSE transport and streaming rendering |
| `13-send-message.js` | Send lifecycle, retry, edit, and cancellation |
| `14-composer-model.js` | Composer, coding mode, model picker and menus |
| `15-attachments.js` | File selection and image/attachment processing |
| `16-conversation-history.js` | History, load/delete, and new-chat behavior |
| `17-navigation-sidebar.js` | Navigation and responsive sidebar |
| `18-workspace-init.js` | Identity/usage, suggestions and initial API bootstrap |

## Compatibility decision

The original frontend relied on top-level `var` and function declarations shared
between many sections. Turning every section into an isolated ES module in one pass
would make those references unavailable and risk breaking streaming, event handlers,
and UI state. Therefore, the first safe refactor keeps the extracted runtime chunks
as ordered classic scripts, while the entry point and loader are ES modules. This
makes each feature area independently editable now and leaves a controlled path to
convert each chunk to isolated ESM with explicit imports/exports in later steps.

The module order in `app.js` is intentional because the legacy runtime has shared
bindings. Do not reorder it until the dependencies are reviewed. When migrating a
chunk to ESM, expose its API explicitly and add focused regression tests before
removing its classic-script compatibility layer.
