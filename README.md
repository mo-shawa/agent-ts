# Calculator agent

Run `bun install` and `bun test` to exercise the agent offline. The tests supply model replies and read real files.

To ask Gemini a question, set `GEMINI_API_KEY` and run:

```sh
bun src/index.ts "Which operators does the calculator support?"
```

Add `--verbose` to see tool names and token counts. Set `GEMINI_MODEL` to override `gemini-flash-latest`.

The agent can list and read files in `src/examples/calculator`. File contents can be sent to Gemini. The standalone write and execution exercises are unavailable to the model.
