"""Wire enterprise subcommand into main.py."""
path = "aetheros_cli/main.py"
with open(path, "r", encoding="utf-8") as f:
    content = f.read()

# 1. Add import after from aetheros_cli.subcommands.marketplace import build_marketplace_parser
import_old = "from aetheros_cli.subcommands.marketplace import build_marketplace_parser\n\n\n\ndef _require_tty"
import_new = "from aetheros_cli.subcommands.marketplace import build_marketplace_parser\nfrom aetheros_cli.subcommands.enterprise import build_enterprise_parser\n\n\n\ndef _require_tty"

if import_old in content:
    content = content.replace(import_old, import_new, 1)
    print("1. Import added.")
else:
    print("1. FAILED.")

# 2. Add cmd_enterprise function definition near other cmd_* functions
# Find a good insertion point - before cmd_claw or after cmd_marketplace wrapper
import re
# Find the wrapper functions we added in Phase 11
wrapper_marker = "def cmd_marketplace(args):\n    \"\"\"Marketplace management commands.\"\"\"\n    from aetheros_cli.sdk_commands import cmd_marketplace as _cmd_mkt\n    _cmd_mkt(args)\n\n\ndef cmd_claw"
new_wrapper = (
    "def cmd_marketplace(args):\n"
    "    \"\"\"Marketplace management commands.\"\"\"\n"
    "    from aetheros_cli.sdk_commands import cmd_marketplace as _cmd_mkt\n"
    "    _cmd_mkt(args)\n\n\n"
    "def cmd_enterprise(args):\n"
    "    \"\"\"Enterprise management commands.\"\"\"\n"
    "    from aetheros_cli.enterprise_commands import cmd_enterprise as _cmd_ent\n"
    "    _cmd_ent(args)\n\n\n"
    "def cmd_claw"
)
if wrapper_marker in content:
    content = content.replace(wrapper_marker, new_wrapper, 1)
    print("2. cmd_enterprise added.")
else:
    print("2. FAILED.")

# 3. Add parser call near build_claw_parser
parser_old = "    build_marketplace_parser(subparsers, cmd_marketplace=cmd_marketplace)\n    build_claw_parser(subparsers, cmd_claw=cmd_claw)"
parser_new = "    build_marketplace_parser(subparsers, cmd_marketplace=cmd_marketplace)\n    build_enterprise_parser(subparsers, cmd_enterprise=cmd_enterprise)\n    build_claw_parser(subparsers, cmd_claw=cmd_claw)"

if parser_old in content:
    content = content.replace(parser_old, parser_new, 1)
    print("3. Parser call added.")
else:
    print("3. FAILED.")

with open(path, "w", encoding="utf-8") as f:
    f.write(content)
print("\nDone.")
