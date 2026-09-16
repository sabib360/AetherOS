# AETHEROS MODEL PROVIDER AUDIT

## Phase 0 - Complete Provider Audit

This document summarizes the current state of provider and model-related functionality in the Aetheros codebase as of the audit date.

## 1. Providers Currently Supported

From the codebase audit, I found the following provider adapters in `aetheros/agent/`:
- `anthropic_adapter.py` - Anthropic Claude models
- `azure_identity_adapter.py` - Azure AI services
- `bedrock_adapter.py` - AWS Bedrock
- `codex_responses_adapter.py` - OpenAI Codex
- `gemini_cloudcode_adapter.py` - Google Gemini (Cloud Code variant)
- `gemini_native_adapter.py` - Google Gemini (Native variant)

From the models.dev plugin directory (`aetheros/plugins/model-providers/`), I found support for many additional providers including:
- Anthropic, Azure Foundry, Bedrock, Cloudflare, Cohere, Copilot, DeepSeek, Fireworks, Gemini, GMI, Groq, HuggingFace, Kilocode, Kimi Coding, Minimax, Mistral, Novita, Nvidia, Ollama-cloud, OpenAI-codex, Openrouter, Perplexity, Qwen-oauth, Stepfun, Together, Xai, Xiaomi, Zai, and many others.

## 2. Models Currently Supported

The system uses multiple sources for model information:
1. **models.dev** - Primary source for model metadata via `aetheros/agent/models_dev.py`
2. **OpenRouter** - Secondary source via `aetheros/agent/model_metadata.py`
3. **Hardcoded defaults** - Fallback values in `model_metadata.py`
4. **Provider-specific lookups** - Direct API calls to providers like Anthropic, Nous, Copilot, etc.

The models.dev integration provides access to 4000+ models across 109+ providers.

## 3. Provider APIs

The system supports various API types through adapters:
- **OpenAI-compatible API** - Used by many providers (OpenAI, Azure OpenAI, Ollama, etc.)
- **Anthropic-style API** - Used by Anthropic adapter
- **Google-style API** - Used by Gemini adapters
- **Custom REST APIs** - Used by various providers
- **Local inference APIs** - Supported for Ollama, LM Studio, vLLM, llama.cpp

## 4. Authentication Methods

Authentication methods observed:
- **API Key** - Most common method (Bearer token)
- **OAuth** - Used for Codex, GitHub Copilot, etc.
- **Environment Variables** - API keys stored in `.env` file
- **Local credential store** - Not explicitly observed but implied through credential pool
- **Secure OS keychain** - Not observed in current implementation

## 5. Model Discovery

Model discovery mechanisms:
- **Dynamic discovery** - Via provider `/models` endpoints (OpenAI-compatible, Anthropic, etc.)
- **models.dev registry** - Community-maintained database of 4000+ models
- **OpenRouter API** - Alternative model catalog
- **Provider-specific endpoints** - Specialized endpoints for certain providers
- **Local server introspection** - For Ollama, LM Studio, etc.
- **Static fallbacks** - Hardcoded defaults for common models

## 6. Model Selection

Current model selection mechanisms:
- **Manual selection** - Through configuration (`config.yaml`) and CLI
- **Provider-based routing** - Implicit in adapter selection
- **Context length-based filtering** - Via `get_model_context_length()` function
- **Capability-based filtering** - Via models.dev metadata (reasoning, tools, vision, etc.)
- **Agent/worker/posture-based selection** - Via `agent/coding_context.py` and similar

## 7. Chat Execution

Chat execution flow:
1. User input processed through `run_agent.py` -> `conversation_loop.py`
2. Model tools retrieved via `model_tools.py` -> `get_tool_definitions()`
3. LLM call made through provider-specific adapters
4. Tool calls dispatched via `model_tools.py` -> `handle_function_call()` -> `registry.dispatch()`
5. Results returned to conversation loop

## 8. Streaming

Streaming support:
- Observed in agent adapters (anthropic_adapter.py, etc.)
- Handled through `_run_async()` bridging in `model_tools.py`
- Tool call streaming appears to be supported through adapter-specific implementations

## 9. Tool Calling

Tool calling implementation:
- Centralized in `model_tools.py` -> `handle_function_call()`
- Uses `tools.registry` for tool discovery and dispatch
- Includes argument type coercion, security checks, middleware, and hooks
- Supports both sync and async tool handlers

## 10. Structured Output

Structured output support:
- Not explicitly observed in current implementation
- Would need to be added through adapter-specific implementations
- models.dev includes `structured_output` capability flag

## 11. Vision

Vision support:
- Through `vision_analyze` tool in `tools/browser_tool.py` and related files
- models.dev includes `attachment` and `input_modalities` fields for vision detection
- Provider adapters would need to handle vision-specific API calls

## 12. Audio

Audio support:
- Limited observed support
- models.dev includes `audio` in `input_modalities` and `output_modalities`
- Would need adapter-specific implementations for audio processing

## 13. Image Generation

Image generation support:
- Through `image_generate` tool
- models.dev includes `image_generate` in provider-specific tool lists
- Adapter-specific implementations required

## 14. Embeddings

Embedding support:
- Not explicitly observed in current implementation
- models.dev includes `embedding` in modalities
- Would need dedicated embedding tools and adapter support

## 15. Reasoning Support

Reasoning support:
- models.dev includes `reasoning` boolean field
- `_GROK_EFFORT_CAPABLE_PREFIXES` constant for Grok models
- Would need adapter-specific implementations for reasoning parameters

## 16. Context Limits

Context limit handling:
- Primary function: `get_model_context_length()` in `model_metadata.py`
- Multi-layer resolution approach:
  1. Config override
  2. Persistent cache
  3. AWS Bedrock static table
  4. Active endpoint metadata
  5. Local server query
  6. Provider-specific APIs (Anthropic, Copilot, etc.)
  7. Provider-aware lookups (Nous, Opus, etc.)
  8. models.dev registry
  9. OpenRouter live API
  10. Hardcoded defaults
  11. Local server query (last resort)
  12. Default fallback (256K tokens)
- Context overflow recovery through error parsing (`parse_context_limit_from_error`)

## 17. Existing Fallback Mechanisms

Fallback mechanisms observed:
- **Model fallback** - Through context length probing and error-based limit reduction
- **Provider fallback** - Implicit through multiple adapter options
- **Circuit breaker-like behavior** - Through health tracking in tool registry
- **Retry mechanisms** - Limited to specific contexts (not broadly observed)

## 18. Existing Retry Logic

Retry logic observed:
- Limited to specific tool implementations (not broadly implemented)
- No centralized retry policy observed
- Some adapters may have basic retry (not confirmed in audit)

## 19. Existing UI

UI components related to models/providers:
- `aetheros tools` command for configuring toolsets per platform
- Configuration through `config.yaml` (`model` section)
- No explicit model selector UI observed in current codebase
- Provider configuration appears to be through environment variables and config files

## 20. Existing Database/Configuration

Configuration storage:
- **`config.yaml`** - Main configuration file (includes `model` section)
- **`.env`** - Environment variables for API keys (secrets only)
- **Persistent caches**:
  - Model context lengths: `context_length_cache.yaml`
  - models.dev cache: `models_dev_cache.json`
  - OpenRouter metadata: In-memory cache
- **Session storage**: SQLite via `aetheros_state.py`

## 21. Existing Bugs/Risks

Potential issues identified:
- **Silent model switching** - Possible through context length probing without user awareness
- **Duplicate implementations** - Multiple ways to get model context information
- **Inconsistent error handling** - Varied approaches across adapters
- **Limited observability** - No centralized metrics for model/provider performance
- **Missing fallback safety** - No explicit prevention of duplicate tool execution during fallback

## 22. Missing Functionality

Missing components for a unified model intelligence layer:
- **Centralized provider registry** - No single source of truth for provider capabilities
- **Unified model registry** - No normalized model information across providers
- **Model router** - No intelligent routing based on task requirements, cost, latency, etc.
- **Provider health monitoring** - No systematic health tracking
- **Cost tracking** - No centralized cost monitoring
- **Latency tracking** - No centralized latency monitoring
- **Routing transparency** - No explanation of routing decisions
- **Fallback safety mechanisms** - No prevention of duplicate side effects
- **Circuit breaker pattern** - No bounded circuit breaking
- **Usage tracking** - No centralized usage analytics
- **Model aliases/favorites** - No user-friendly model naming
- **Project/agent model preferences** - No per-project or per-agent model selection

## 23. Duplicate Implementations

Duplicate implementations observed:
- Multiple context length resolution paths (model_metadata.py, models_dev.py, provider adapters)
- Various model information lookup methods scattered across files
- Different approaches to provider authentication and API calls

## 24. Files to Modify

Key files that would need modification for a unified model intelligence layer:
1. `aetheros/agent/model_metadata.py` - Core model metadata functions
2. `aetheros/agent/models_dev.py` - models.dev integration
3. `aetheros/model_tools.py` - Tool dispatching (would need to integrate with model router)
4. `aetheros/agent/agent_init.py` or similar - Agent initialization (would need model router setup)
5. `aetheros/cli.py` - CLI command handling (would need model selector commands)
6. `aetheros_cli/config.py` - Configuration handling (would need new model/router sections)
7. New files would need to be created for:
   - Provider registry
   - Model registry
   - Model router
   - Provider health monitor
   - Cost/latency tracker
   - Usage analytics

## 25. Files That Must Remain Untouched (or carefully modified)

Files that should maintain backward compatibility:
1. Provider adapter files (`*_adapter.py`) - Should continue to work as-is
2. Tool implementation files (`tools/*.py`) - Should maintain existing interfaces
3. Core agent loop (`run_agent.py`, `conversation_loop.py`) - Should maintain existing APIs
4. Configuration loading functions - Should maintain backward compatibility where possible
5. Public API functions in `model_tools.py` - `get_tool_definitions()`, `handle_function_call()` should maintain signatures

## Summary

The current Aetheros codebase has a solid foundation for model and provider integration with:
- Multiple provider adapters
- Comprehensive model metadata through models.dev
- Flexible tool system
- Configurable architecture

However, it lacks a unified model intelligence layer that would provide:
- Centralized provider and model management
- Intelligent routing based on multiple factors
- Transparent fallback mechanisms
- Comprehensive observability
- User-friendly model selection

The audit reveals that while the pieces exist, they are not coordinated through a central intelligence layer that would enable the advanced features requested in Master Prompt 6.