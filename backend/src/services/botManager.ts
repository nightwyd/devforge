import { spawn, ChildProcess } from "child_process";
import { randomBytes } from "crypto";

// <- Active Bots ->
const ActiveBots: { [key: string]: ChildProcess } = {};

// <- Launch Bot ->
export async function LaunchBot(
    TestId: number,
    PlaceId: number,
    MobileEmulation: boolean
): Promise<{ botId: string; pid: number }> {
    const BotId = randomBytes(8).toString("hex");

    console.log(`Launching bot ${BotId} for test ${TestId}`);

    const BotProcess = spawn("node", [
        "../../bots/roblox-bot.js",
        "--test-id", TestId.toString(),
        "--place-id", PlaceId.toString(),
        "--bot-id", BotId,
        MobileEmulation ? "--mobile" : "",
    ]);

    ActiveBots[BotId] = BotProcess;

    BotProcess.stdout?.on("data", (data) => {
        console.log(`[Bot ${BotId}] ${data.toString().trim()}`);
    });

    BotProcess.stderr?.on("data", (data) => {
        console.error(`[Bot ${BotId} ERROR] ${data.toString().trim()}`);
    });

    BotProcess.on("exit", (code) => {
        console.log(`Bot ${BotId} exited with code ${code}`);
        delete ActiveBots[BotId];
    });

    return {
        botId: BotId,
        pid: BotProcess.pid || 0,
    };
}

// <- Terminate Bot ->
export async function TerminateBot(BotId: string, Pid: number): Promise<void> {
    console.log(`Terminating bot ${BotId}`);

    const BotProcess = ActiveBots[BotId];

    if (BotProcess) {
        BotProcess.kill("SIGTERM");
        delete ActiveBots[BotId];
    }
}

// <- Get Active Bot Count ->
export function GetActiveBotCount(): number {
    return Object.keys(ActiveBots).length;
}
