"""Remove the single import line from main.py."""
path = "aetheros_cli/main.py"
with open(path, "r", encoding="utf-8") as f:
    content = f.read()

target = "from aetheros_cli.sdk_commands import cmd_sdk, cmd_marketplace"
old = target + "\n\n\n\ndef _require_tty"
new = "\n\n\ndef _require_tty"
if old in content:
    content = content.replace(old, new, 1)
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)
    print("OK")
else:
    # Try with different spacing
    import re
    pattern = re.escape(target) + r"\n*\n"
    if re.search(pattern, content):
        content = re.sub(pattern, "\n", content, count=1)
        with open(path, "w", encoding="utf-8") as f:
            f.write(content)
        print("OK (regex)")
    else:
        print(f"NOTFOUND: {target!r} not in file")
        # Show context
        idx = content.find("from aetheros_cli.subcommands.marketplace")
        print(content[idx:idx+200])
