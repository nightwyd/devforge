import { Database } from "../server";
import { LaunchBot, TerminateBot } from "./botManager";

// <- Types ->
type BotInstance = {
    botId: string;
    pid: number;
};

// <- Active Tests ->
const ActiveTests: { [key: number]: Array<BotInstance> } = {};

// <- Start Load Test ->
export async function StartLoadTest(TestId: number): Promise<void> {
    try {
        await Database.query(
            "UPDATE tests SET status = $1, started_at = $2 WHERE id = $3",
            ["running", new Date(), TestId]
        );

        const TestResult = await Database.query(
            "SELECT place_id, bot_count, duration_minutes, test_types FROM tests WHERE id = $1",
            [TestId]
        );

        if (TestResult.rows.length === 0) {
            throw new Error("Test not found");
        }

        const Test = TestResult.rows[0];
        const Bots: Array<BotInstance> = [];

        console.log(`Starting test ${TestId} with ${Test.bot_count} bots`);

        for (let i = 0; i < Test.bot_count; i++) {
            const Bot = await LaunchBot(
                TestId,
                Test.place_id,
                Test.test_types.includes("mobile")
            );

            Bots.push(Bot);

            await new Promise(resolve => setTimeout(resolve, 2000));
        }

        ActiveTests[TestId] = Bots;

        setTimeout(() => {
            StopLoadTest(TestId);
        }, Test.duration_minutes * 60 * 1000);

        StartMetricsCollection(TestId);
    } catch (error) {
        console.error(`Failed to start test ${TestId}:`, error);

        await Database.query(
            "UPDATE tests SET status = $1 WHERE id = $2",
            ["failed", TestId]
        );
    }
}

// <- Stop Load Test ->
async function StopLoadTest(TestId: number): Promise<void> {
    try {
        console.log(`Stopping test ${TestId}`);

        const Bots = ActiveTests[TestId];

        if (Bots) {
            for (const Bot of Bots) {
                await TerminateBot(Bot.botId, Bot.pid);
            }

            delete ActiveTests[TestId];
        }

        await Database.query(
            "UPDATE tests SET status = $1, completed_at = $2 WHERE id = $3",
            ["completed", new Date(), TestId]
        );

        await GenerateReport(TestId);
    } catch (error) {
        console.error(`Failed to stop test ${TestId}:`, error);
    }
}

// <- Start Metrics Collection ->
function StartMetricsCollection(TestId: number): void {
    const Interval = setInterval(async () => {
        const TestResult = await Database.query(
            "SELECT status FROM tests WHERE id = $1",
            [TestId]
        );

        if (TestResult.rows.length === 0 || TestResult.rows[0].status !== "running") {
            clearInterval(Interval);
            return;
        }

        const Metrics = await CollectMetrics(TestId);

        await Database.query(
            `INSERT INTO test_metrics (test_id, timestamp, fps_avg, fps_min, ping_avg, ping_max, memory_mb, player_count, crash_count)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
            [
                TestId,
                new Date(),
                Metrics.fpsAvg,
                Metrics.fpsMin,
                Metrics.pingAvg,
                Metrics.pingMax,
                Metrics.memoryMb,
                Metrics.playerCount,
                Metrics.crashCount,
            ]
        );
    }, 10000);
}

// <- Collect Metrics ->
async function CollectMetrics(TestId: number): Promise<{
    fpsAvg: number;
    fpsMin: number;
    pingAvg: number;
    pingMax: number;
    memoryMb: number;
    playerCount: number;
    crashCount: number;
}> {
    const Bots = ActiveTests[TestId];

    if (!Bots || Bots.length === 0) {
        return {
            fpsAvg: 0,
            fpsMin: 0,
            pingAvg: 0,
            pingMax: 0,
            memoryMb: 0,
            playerCount: 0,
            crashCount: 0,
        };
    }

    const FPSValues: Array<number> = [];
    const PingValues: Array<number> = [];
    let TotalMemory = 0;
    let CrashCount = 0;

    for (const Bot of Bots) {
        try {
            const BotMetrics = await GetBotMetrics(Bot.botId);
            FPSValues.push(BotMetrics.fps);
            PingValues.push(BotMetrics.ping);
            TotalMemory += BotMetrics.memory;

            if (BotMetrics.crashed) CrashCount++;
        } catch (error) {
            console.error(`Failed to get metrics for bot ${Bot.botId}:`, error);
        }
    }

    return {
        fpsAvg: FPSValues.reduce((a, b) => a + b, 0) / FPSValues.length || 0,
        fpsMin: Math.min(...FPSValues) || 0,
        pingAvg: PingValues.reduce((a, b) => a + b, 0) / PingValues.length || 0,
        pingMax: Math.max(...PingValues) || 0,
        memoryMb: TotalMemory / Bots.length || 0,
        playerCount: Bots.length,
        crashCount: CrashCount,
    };
}

// <- Get Bot Metrics (Mock) ->
async function GetBotMetrics(BotId: string): Promise<{
    fps: number;
    ping: number;
    memory: number;
    crashed: boolean;
}> {
    return {
        fps: Math.random() * 60,
        ping: Math.random() * 100,
        memory: Math.random() * 500 + 200,
        crashed: Math.random() < 0.01,
    };
}

// <- Generate Report ->
async function GenerateReport(TestId: number): Promise<void> {
    try {
        const MetricsResult = await Database.query(
            `SELECT AVG(fps_avg) as avg_fps, MIN(fps_min) as min_fps, 
                    AVG(ping_avg) as avg_ping, MAX(ping_max) as max_ping,
                    AVG(memory_mb) as avg_memory, SUM(crash_count) as total_crashes
             FROM test_metrics WHERE test_id = $1`,
            [TestId]
        );

        const Metrics = MetricsResult.rows[0];
        const Bottlenecks: Array<string> = [];
        const Recommendations: Array<string> = [];
        let Score = 100;

        if (Metrics.avg_fps < 30) {
            Bottlenecks.push("Low FPS detected (avg " + Math.round(Metrics.avg_fps) + ")");
            Recommendations.push("Optimize rendering loops and reduce part count");
            Score -= 20;
        }

        if (Metrics.max_ping > 200) {
            Bottlenecks.push("High ping spikes detected (max " + Math.round(Metrics.max_ping) + "ms)");
            Recommendations.push("Review RemoteEvent usage and reduce network traffic");
            Score -= 15;
        }

        if (Metrics.avg_memory > 1000) {
            Bottlenecks.push("High memory usage (avg " + Math.round(Metrics.avg_memory) + "MB)");
            Recommendations.push("Check for memory leaks in scripts");
            Score -= 15;
        }

        if (Metrics.total_crashes > 0) {
            Bottlenecks.push(Metrics.total_crashes + " client crashes detected");
            Recommendations.push("Review error logs and add error handling");
            Score -= 30;
        }

        const Summary = `Test completed with ${Bottlenecks.length} issues found. ` +
            `Average FPS: ${Math.round(Metrics.avg_fps)}, ` +
            `Average Ping: ${Math.round(Metrics.avg_ping)}ms, ` +
            `Total Crashes: ${Metrics.total_crashes}`;

        await Database.query(
            `INSERT INTO test_reports (test_id, summary, bottlenecks, recommendations, score)
             VALUES ($1, $2, $3, $4, $5)`,
            [TestId, Summary, Bottlenecks, Recommendations, Math.max(0, Score)]
        );

        console.log(`Report generated for test ${TestId}`);
    } catch (error) {
        console.error(`Failed to generate report for test ${TestId}:`, error);
    }
}
