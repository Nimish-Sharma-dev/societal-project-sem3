export type ControlAction =
  | "rotateLeft"
  | "rotateRight"
  | "zoomIn"
  | "zoomOut"
  | "stop"
  | "start"
  | "reset";

export type ViewerMode = "screen" | "hologram";

export interface ModuleEntry {
  id: string;
  titleKey: string;
  descriptionKey: string;
  model: string;
  graph: string;
  usesMechanics: boolean;
  defaultMode: ViewerMode;
  ready: boolean;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  ollama_reachable: boolean;
  ollama_model: string;
  ollama_model_installed: boolean;
  available_ollama_models: string[];
  whisper_model: string;
  whisper_ready: boolean;
  kokoro_voice: string;
  kokoro_ready: boolean;
  fastrtc_enabled: boolean;
  fastrtc_mounted: boolean;
  modules_count: number;
}

export interface AskResponse {
  type: "answer";
  module_id: string;
  question: string;
  answer: string;
  grounded: boolean;
  matched_concepts: string[];
  llm_called: boolean;
  audio_base64: string | null;
  audio_mime: string | null;
  tts_error: string | null;
  ollama_error: string | null;
  model: string | null;
}

export interface VoiceResponse {
  type: "command" | "answer" | "empty";
  module_id: string;
  transcript: string;
  action: ControlAction | null;
  answer: string | null;
  grounded: boolean | null;
  matched_concepts: string[];
  llm_called: boolean;
  audio_base64: string | null;
  audio_mime: string | null;
  tts_error: string | null;
  ollama_error: string | null;
  stt_error: string | null;
  model: string | null;
}
