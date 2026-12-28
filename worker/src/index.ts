import { runScheduledPoll } from "./cron";
import type { AppEnv } from "./env";
import { applyCorsHeaders, applySecurityHeaders, errorResponse, HttpError, httpsRedirect } from "./http";
import { handleApi } from "./routes";

function finalize(request: Request, response: Response): Response {
  return applySecurityHeaders(applyCorsHeaders(response, request));
}

export default {
  async fetch(request: Request, env: AppEnv, ctx: ExecutionContext): Promise<Response> {
    const redirect = httpsRedirect(request);
    if (redirect) return finalize(request, redirect);

    try {
      return finalize(request, await handleApi(request, env));
    } catch (error) {
      if (error instanceof HttpError) {
        return finalize(request, errorResponse(error.status, error.message, error.extra));
      }
      console.error(
        JSON.stringify({
          message: "request failed",
          path: new URL(request.url).pathname,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      return finalize(request, errorResponse(502, "Upstream or internal error"));
    }
  },

  async scheduled(controller: ScheduledController, env: AppEnv, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      runScheduledPoll(env).catch((error) => {
        console.error(
          JSON.stringify({
            message: "cron failed",
            cron: controller.cron,
            error: error instanceof Error ? error.message : String(error),
          }),
        );
      }),
    );
  },
} satisfies ExportedHandler<AppEnv>;
