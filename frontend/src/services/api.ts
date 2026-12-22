import type { AskResponse, HealthResponse, ModuleEntry, VoiceResponse } from "../types/module";

export async function fetchHealth(): Promise<HealthResponse> {
  const resp = await fetch("/api/health", { cache: "no-store" });
  if (!resp.ok) {
    throw new Error(`Health check failed: ${resp.status}`);
  }
  return (await resp.json()) as HealthResponse;
}

/** Try local backend first, falling back to static /modules/catalog.json so viewer works offline standalone. */
export async function fetchModules(): Promise<ModuleEntry[]> {
  try {
    const resp = await fetch("/api/modules", { cache: "no-store" });
    if (resp.ok) {
      return (await resp.json()) as ModuleEntry[];
    }
  } catch {
    // Fall through to static catalog asset.
  }
  const fallback = await fetch("/modules/catalog.json", { cache: "no-store" });
  if (!fallback.ok) {
    throw new Error(`Failed to load module catalog: ${fallback.status}`);
  }
  const data = (await fallback.json()) as { modules?: ModuleEntry[] } | ModuleEntry[];
  return Array.isArray(data) ? data : (data.modules ?? []);
}

export async function askQuestion(
  moduleId: string,
  question: string,
  synthesizeAudio = true,
): Promise<AskResponse> {
  const resp = await fetch("/api/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      module_id: moduleId,
      question,
      synthesize_audio: synthesizeAudio,
    }),
  });
  if (!resp.ok) {
    throw new Error(`Ask failed: ${resp.status}`);
  }
  return (await resp.json()) as AskResponse;
}

export async function sendVoiceClip(
  moduleId: string,
  wavBlob: Blob,
  synthesizeAudio = true,
): Promise<VoiceResponse> {
  const form = new FormData();
  form.append("module_id", moduleId);
  form.append("synthesize_audio", String(synthesizeAudio));
  form.append("audio", wavBlob, "recording.wav");

  const resp = await fetch("/api/voice", {
    method: "POST",
    body: form,
  });
  if (!resp.ok) {
    throw new Error(`Voice upload failed: ${resp.status}`);
  }
  return (await resp.json()) as VoiceResponse;
}
