/**
 * The WebLLM package ships a fixed catalog of prebuilt models — there is no API
 * to query, so the catalog is the package itself (`prebuiltAppConfig`). Loaded
 * dynamically so the ~model list and the engine code stay out of the main
 * bundle until someone actually picks WebLLM as their provider.
 */

export interface WebLlmModelOption {
  id: string;
  /** Model family with version, e.g. "Llama-3.2". */
  family: string;
  /** Parameter count as written in the id, e.g. "1B". Absent for embedding models. */
  params?: string;
  /** Quantization scheme, e.g. "q4f16_1". */
  quant?: string;
  vramMb?: number;
  lowResource?: boolean;
}

const PARAM_RE = /(\d+(?:\.\d+)?[BM])(?:-|$)/i;
const QUANT_RE = /(q\d+f\d+(?:_\d+)?)/i;

/** Splits a WebLLM model id into family/params/quant for display. */
function parseModelId(id: string): Pick<WebLlmModelOption, 'family' | 'params' | 'quant'> {
  const quantMatch = QUANT_RE.exec(id);
  const quant = quantMatch?.[1];
  const paramMatch = PARAM_RE.exec(id);
  const params = paramMatch?.[1];

  // Family is everything before "-Instruct"/"-Chat"/the param count/the quant tag,
  // and before a trailing "-MLC" style suffix.
  let family = id;
  const cutPoints = [
    quant ? id.indexOf(quant) : -1,
    params ? id.indexOf(params) : -1,
    id.search(/-Instruct\b/i),
    id.search(/-Chat\b/i),
  ].filter((i) => i > 0);
  if (cutPoints.length) family = id.slice(0, Math.min(...cutPoints));
  family = family.replace(/-$/, '');

  return { family, params, quant };
}

let cached: Promise<WebLlmModelOption[]> | null = null;

export function listWebLlmModels(): Promise<WebLlmModelOption[]> {
  if (!cached) {
    cached = import('@mlc-ai/web-llm').then(({ prebuiltAppConfig }) =>
      prebuiltAppConfig.model_list
        .map((m): WebLlmModelOption => {
          const { family, params, quant } = parseModelId(m.model_id);
          return {
            id: m.model_id,
            family,
            params,
            quant,
            vramMb: m.vram_required_MB,
            lowResource: m.low_resource_required,
          };
        })
        .sort((a, b) => {
          if (a.family !== b.family) return a.family.localeCompare(b.family);
          const pa = parseFloat(a.params ?? '0');
          const pb = parseFloat(b.params ?? '0');
          if (pa !== pb) return pa - pb;
          return (a.quant ?? '').localeCompare(b.quant ?? '');
        }),
    );
  }
  return cached;
}

/** One line of detail for a model option, e.g. "1B params · q4f16_1 · ~879 MB VRAM". */
export function describeWebLlmModel(m: WebLlmModelOption): string {
  const parts: string[] = [];
  if (m.params) parts.push(`${m.params} params`);
  if (m.quant) parts.push(m.quant);
  if (m.vramMb) parts.push(`~${Math.round(m.vramMb).toLocaleString()} MB VRAM`);
  if (m.lowResource) parts.push('low-resource OK');
  return parts.join(' · ');
}
