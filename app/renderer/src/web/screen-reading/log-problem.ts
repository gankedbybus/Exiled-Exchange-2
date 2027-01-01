import type { LogProblem } from "@ipc/screen-reading";
import { AppConfig, type Config } from "@/web/Config";
import { Host } from "@/web/background/IPC";

/** Returns what main found wrong with the game's log, or null while the config does not let it read the log. */
export function foundLogProblem(
  config: Pick<Config, "readClientLog">,
): LogProblem | null {
  // main looks for the file only once the setting is saved
  const isAllowed = config.readClientLog && AppConfig().readClientLog;
  return isAllowed ? Host.logProblem.value : null;
}
