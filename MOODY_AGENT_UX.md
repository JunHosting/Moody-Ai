# Moody AI agent UX changes

## Request routing

Every chat turn receives a separate, bounded task-router call before user-facing generation. The router chooses:

- `direct`: answer ordinary questions, summaries, status requests, and straightforward tasks normally.
- `plan`: publish 2–5 action steps for substantial work; execute each as a separate worker model call; synthesize the final answer from factual checkpoints.
- `ask`: request one essential clarification with exactly two model-generated options. The UI supplies a third `Other` path with free text.

A status question such as “what is the status of this project?” is specifically routed as a normal answer rather than a workflow. Public workflow items are action summaries, not private chain-of-thought.

## Mid-task clarification

A worker may return an `ask` result if a material requirement blocks the current step. Moody persists the plan, current step index, and completed factual checkpoints. When the user answers, the server skips the planner call and resumes at the paused step with the original request, prior checkpoints, ask, and user answer in context.

## UI behavior

- Workflow card is collapsed by default; expand it to inspect steps and their current/complete states.
- Code blocks are collapsed by default. The `Buka kode` control reveals source; `Live Preview` remains available outside the collapsed source block.
- Live Preview is not forced open automatically.
- AI Ask You displays two generated choices and `Lainnya` for custom text.

## Attachments

The picker accepts arbitrary files. Content extraction is implemented for plain text/source formats, ZIP, DOCX/PPTX/XLSX, searchable PDF (requires `pdftotext`), and images for models marked Vision. Unsupported binary formats are still attachable but are represented only by metadata; no unsupported format is claimed to be decoded.

Limits: 10 files per turn, 8 MB each, 24 MB total. ZIP extraction has bounded entries and output size.

## Model catalog

The existing server catalog has 11 entries (3 Moody + 8 Xemzz). The UI only receives entries whose provider key is configured. The relay fallback pool contains 6 entries. No speculative model IDs were added.
