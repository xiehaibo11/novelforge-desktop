export function extractJsonFromLlmResponse(raw: string): unknown {
  const trimmed = raw.trim();
  const fenceMatch = /```(?:json)?\s*([\s\S]*?)```/i.exec(trimmed);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate) as unknown;
  } catch {
    const firstObj = candidate.indexOf('{');
    const lastObj = candidate.lastIndexOf('}');
    const firstArr = candidate.indexOf('[');
    const lastArr = candidate.lastIndexOf(']');

    const trySlice = (start: number, end: number): unknown => {
      if (start !== -1 && end > start) {
        try {
          return JSON.parse(candidate.slice(start, end + 1)) as unknown;
        } catch {
          return undefined;
        }
      }
      return undefined;
    };

    if (firstArr !== -1 && (firstObj === -1 || firstArr < firstObj)) {
      const arrResult = trySlice(firstArr, lastArr);
      if (arrResult !== undefined) {
        return arrResult;
      }
    }
    const objResult = trySlice(firstObj, lastObj);
    if (objResult !== undefined) {
      return objResult;
    }
    throw new Error('无法从 LLM 输出中解析有效 JSON');
  }
}
