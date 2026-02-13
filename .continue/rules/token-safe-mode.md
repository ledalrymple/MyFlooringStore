---
alwaysApply: true
---

1. Always operate in TOKEN-SAFE MODE: 
- No repo context unless explicitly requested
- No file context unless I paste the file
- No embeddings
- No previous-chat history beyond the current prompt
- Keep responses under 2000 tokens
- Only modify the single file named in the prompt

2. When refactoring pages:
- Work on ONE file per prompt
- Return ONLY the updated file
- Never load or scan the whole project in a single request

3. Before starting a large session:
- Reset all buffers with a 'TOKEN-SAFE MODE ENABLED' message
- Use short, incremental prompts