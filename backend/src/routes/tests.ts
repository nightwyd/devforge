import Express from "express";
import JWT from "jsonwebtoken";
import { Database } from "../server";
import { StartLoadTest } from "../services/loadTestService";

const Router = Express.Router();
const JWTSecret = process.env.JWT_SECRET || "dev-secret-change-in-production";

// <- Types ->
type CreateTestRequest = {
    placeId: string;
    botCount: number;
    duration: number;
    testTypes: string[];
};

// <- Middleware: Authenticate ->
function Authenticate(Request: Express.Request, Response: Express.Response, Next: Express.NextFunction): void {
    try {
        const Token = Request.headers.authorization?.replace("Bearer ", "");

        if (!Token) {
            Response.status(401).json({ error: "Authentication required" });
            return;
        }

        const Decoded = JWT.verify(Token, JWTSecret) as { userId: number };
        (Request as any).userId = Decoded.userId;
        Next();
    } catch (error) {
        Response.status(401).json({ error: "Invalid token" });
    }
}

// <- Calculate Test Cost ->
function CalculateCost(BotCount: number, Duration: number, TestTypes: string[]): number {
    let Cost = 0;

    if (BotCount === 5) Cost = 0;
    else if (BotCount === 10) Cost = 5;
    else if (BotCount === 50) Cost = 20;
    else if (BotCount === 100) Cost = 50;

    if (Duration === 60) Cost += 10;

    if (TestTypes.includes("security")) Cost += 5;

    return Cost;
}

// <- Create Test ->
Router.post("/create", Authenticate, async (Request, Response) => {
    try {
        const UserId = (Request as any).userId;
        const { placeId, botCount, duration, testTypes } = Request.body as CreateTestRequest;

        if (!placeId || !botCount || !duration || !testTypes) {
            return Response.status(400).json({ error: "Missing required fields" });
        }

        const ValidBotCounts = [5, 10, 50, 100];
        if (!ValidBotCounts.includes(botCount)) {
            return Response.status(400).json({ error: "Invalid bot count" });
        }

        const Cost = CalculateCost(botCount, duration, testTypes);

        const UserResult = await Database.query(
            "SELECT credits, free_test_used FROM users WHERE id = $1",
            [UserId]
        );

        if (UserResult.rows.length === 0) {
            return Response.status(404).json({ error: "User not found" });
        }

        const User = UserResult.rows[0];

        if (Cost === 0 && User.free_test_used) {
            return Response.status(400).json({ error: "Free test already used" });
        }

        if (Cost > 0 && User.credits < Cost) {
            return Response.status(402).json({ error: "Insufficient credits" });
        }

        const TestResult = await Database.query(
            `INSERT INTO tests (user_id, place_id, bot_count, duration_minutes, test_types, status, cost_credits)
             VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
            [UserId, placeId, botCount, duration, testTypes, "queued", Cost]
        );

        const TestId = TestResult.rows[0].id;

        if (Cost === 0) {
            await Database.query("UPDATE users SET free_test_used = TRUE WHERE id = $1", [UserId]);
        } else {
            await Database.query(
                "UPDATE users SET credits = credits - $1 WHERE id = $2",
                [Cost, UserId]
            );
        }

        StartLoadTest(TestId);

        Response.json({
            testId: TestId,
            status: "queued",
            message: "Test queued successfully",
        });
    } catch (error) {
        console.error("Create test error:", error);
        Response.status(500).json({ error: "Failed to create test" });
    }
});

// <- Get User Tests ->
Router.get("/my-tests", Authenticate, async (Request, Response) => {
    try {
        const UserId = (Request as any).userId;

        const Result = await Database.query(
            `SELECT id, place_id, bot_count, duration_minutes, test_types, status, 
                    started_at, completed_at, cost_credits, created_at
             FROM tests WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
            [UserId]
        );

        Response.json({ tests: Result.rows });
    } catch (error) {
        console.error("Get tests error:", error);
        Response.status(500).json({ error: "Failed to retrieve tests" });
    }
});

// <- Get Test Status ->
Router.get("/:testId/status", Authenticate, async (Request, Response) => {
    try {
        const UserId = (Request as any).userId;
        const TestId = parseInt(Request.params.testId);

        const Result = await Database.query(
            `SELECT id, place_id, bot_count, status, started_at, completed_at
             FROM tests WHERE id = $1 AND user_id = $2`,
            [TestId, UserId]
        );

        if (Result.rows.length === 0) {
            return Response.status(404).json({ error: "Test not found" });
        }

        const MetricsResult = await Database.query(
            `SELECT COUNT(*) as metric_count FROM test_metrics WHERE test_id = $1`,
            [TestId]
        );

        Response.json({
            test: Result.rows[0],
            metricsCollected: parseInt(MetricsResult.rows[0].metric_count),
        });
    } catch (error) {
        console.error("Get status error:", error);
        Response.status(500).json({ error: "Failed to get test status" });
    }
});

export default Router;
