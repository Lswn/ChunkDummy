# ChunkDummy Old_Version_1.2.0

> This is historical documentation, not the current release. See [README.en.md](../../README.en.md) for current3.x documentation.
> Final source archive for this major version: `legacy/ChunkDummy-1.x-source.zip`.

### 1.2.0 — Remove in-game admin interface; fixed 9×9

Deleted the commands/settings state machine/imports. Only source-level developer constant `const RADIUS_CHUNKS = 4;` remains, giving fixed **9×9**. Legacy `chunkdummy:settings_v1` is ignored. Final releases intentionally expose no player configuration commands. Lesson: "interface" can mean developer maintenance surface rather than player UI; clarify early.
