import { describe, expect, it } from 'vitest';
import {
  isLegacyGeminiIndividualRetiredError,
  parseAgyJsonResponse,
  parseAgyLoginStatus,
} from '../../src/main/services/llmClient';

describe('Multi-Provider LlmClient (Gemini / Anthropic / CLI Membership)', () => {
  it('parses Antigravity CLI (agy) login status, JSON responses, and legacy gemini-cli retirement errors', () => {
    expect(parseAgyLoginStatus('Signed in as demo@gmail.com (Google OAuth).\n')).toEqual({
      signedIn: true,
      accountLabel: 'demo@gmail.com',
    });
    expect(parseAgyLoginStatus('Not signed in.')).toEqual({
      signedIn: false,
    });

    expect(
      parseAgyJsonResponse(
        '{"conversation_id":"abc","status":"SUCCESS","response":"穿书热更工坊连接成功\\n","duration_seconds":1.5}',
      ),
    ).toEqual({
      ok: true,
      status: 'SUCCESS',
      response: '穿书热更工坊连接成功',
    });

    expect(
      parseAgyJsonResponse(
        '{"status":"ERROR","response":"","error":"invalid model selection (--model gemini-2.5-pro)"}',
      ),
    ).toEqual({
      ok: true,
      status: 'ERROR',
      response: '',
      error: 'invalid model selection (--model gemini-2.5-pro)',
    });

    expect(
      isLegacyGeminiIndividualRetiredError(
        'Failed to sign in. Message: This client is no longer supported for Gemini Code Assist for individuals. To continue using Gemini, please migrate to the Antigravity suite of products: https://antigravity.google',
      ),
    ).toBe(true);
    expect(isLegacyGeminiIndividualRetiredError('network timeout')).toBe(false);
  });
});
