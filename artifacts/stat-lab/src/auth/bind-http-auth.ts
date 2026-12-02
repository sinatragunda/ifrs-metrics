import { httpService } from '@/lib/http-service';

type GetToken = () => Promise<string | null | undefined>;

type BindHttpAuthOptions = {
  sessionId?: string | null;
};

/** Bind Clerk auth to httpService (getter + resolved token + session id). */
export async function bindHttpServiceAuth(
  getToken: GetToken,
  options?: BindHttpAuthOptions,
) {
  if (options?.sessionId) {
    httpService.setSessionId(options.sessionId);
  }

  httpService.setTokenGetter(async () => {
    const next = await getToken();
    if (next) httpService.setAuthToken(next);
    return next;
  });

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const token = await getToken();
    if (token) {
      httpService.setAuthToken(token);
      if (options?.sessionId) httpService.setSessionId(options.sessionId);
      return token;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 100 * (attempt + 1)));
  }

  return null;
}
