---
name: glide-browser-architecture
description: Enforces Tauri v2 + Rust DPAPI + Patchright sidecar standards, network API capture, and reusable React UI components for Glide.
---

# Glide Architecture & Coding Rules

## 1. Strict Component & Code Reusability
- NEVER duplicate UI layouts, modals, tables, or form inputs across pages.
- Place all shared UI primitives in `src/components/ui/` (`Button.tsx`, `Card.tsx`, `Modal.tsx`, `Badge.tsx`, `DataTable.tsx`) and import them everywhere.
- Centralize all Tauri `invoke()` and event listeners in `src/lib/tauri-bridge.ts`.

## 2. Security & Blind Autofill Rules
- All BYOK API keys and site credentials MUST pass through Rust `src-tauri/src/vault.rs` using Windows DPAPI (`CryptProtectData` / `CryptUnprotectData`).
- Blind Autofill: The LLM prompt and sidecar logs must NEVER receive raw passwords. When the LLM emits `// AUTOFILL:<domain>`, the sidecar requests decrypted credentials for that single turn via IPC, injects them into the DOM, and wipes the variable from memory.

## 3. Dual-Mode 0-Token Replay (DOM + XHR/GraphQL API Capture)
- Route both cloud BYOK (OpenAI/Gemini/Anthropic) and local Ollama (`http://localhost:11434/v1`) through a unified OpenAI-compatible client in `sidecar/src/llm_router.ts`.
- Attach a network listener (`page.on('response')`) during LLM exploration to capture successful XHR/GraphQL JSON endpoints alongside DOM locator actions, enabling 0-token replay via either fast DOM scripts or direct API replay.
