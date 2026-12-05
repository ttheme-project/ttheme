# tests

The harnesses that hold the shell layer and the terminals to a spec. `HACKING.md` ("Checking the terminals") describes them.

- Add a case to `tests/compat/cases.zsh` before claiming a terminal supports a feature, with its expectation in both `expect.tsv` and `expect-linux.tsv`. A model assumption becomes a case before the model leans on it.
- A harness keeps every process off the user's real terminals: shims stand in for `ps`, `pkill`, `defaults` and `dbus-send`.
- Never measure shell latency with `time zsh -lic exit`: `mise run bench` measures it through a pty.
- A harness step waits for what the shell or the screen shows, a prompt, a marker it printed or a frame, never for a pause that usually suffices.
