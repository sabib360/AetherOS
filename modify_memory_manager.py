import re
with open('agent/memory_manager.py', 'r') as f:
    content = f.read()

# Find the _run function and insert the extraction code
old_text = '        def _run() -> None:\n            for provider in providers:'
new_text = '        def _run() -> None:\n            # Extract and save useful information from the conversation to built-in memory\n            try:\n                self.extract_and_save_memories(\n                    user_content,\n                    assistant_content,\n                    session_id=session_id,\n                    messages=messages,\n                )\n            except Exception as e:\n                logger.debug(\n                    \"Memory extraction in sync_all failed: %s\",\n                    e,\n                )\n            \n            for provider in providers:'

content = content.replace(old_text, new_text)

with open('agent/memory_manager.py', 'w') as f:
    f.write(content)

print('Modified memory_manager.py')