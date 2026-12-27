import { runScheduledPoll } from "./cron";
import type { AppEnv } from "./env";
import { errorResponse } from "./http";
import { handleApi } from "./routes";

export default {
  async fetch(request: Request, env: AppEnv, ctx: ExecutionContext): Promise<Response> {
    try {
      return await handleApi(request, env);
    } catch (error) {
      console.error(
        JSON.stringify({
          message: "request failed",
          path: new URL(request.url).pathname,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      return errorResponse(502, "Upstream or internal error");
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
