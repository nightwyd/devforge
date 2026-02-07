import Express from "express";
import JWT from "jsonwebtoken";
import { Database } from "../server";

const Router = Express.Router();
const JWTSecret = process.env.JWT_SECRET || "dev-secret-change-in-production";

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

// <- Get Report ->
Router.get("/:testId", Authenticate, async (Request, Response) => {
    try {
        const UserId = (Request as any).userId;
        const TestId = parseInt(Request.params.testId);

        const TestResult = await Database.query(
            "SELECT id FROM tests WHERE id = $1 AND user_id = $2",
            [TestId, UserId]
        );

        if (TestResult.rows.length === 0) {
            return Response.status(404).json({ error: "Test not found" });
        }

        const ReportResult = await Database.query(
            "SELECT * FROM test_reports WHERE test_id = $1",
            [TestId]
        );

        if (ReportResult.rows.length === 0) {
            return Response.status(404).json({ error: "Report not yet generated" });
        }

        const MetricsResult = await Database.query(
            `SELECT timestamp, fps_avg, fps_min, ping_avg, ping_max, memory_mb, player_count, crash_count
             FROM test_metrics WHERE test_id = $1 ORDER BY timestamp`,
            [TestId]
        );

        Response.json({
            report: ReportResult.rows[0],
            metrics: MetricsResult.rows,
        });
    } catch (error) {
        console.error("Get report error:", error);
        Response.status(500).json({ error: "Failed to retrieve report" });
    }
});

// <- Download Report PDF ->
Router.get("/:testId/download", Authenticate, async (Request, Response) => {
    try {
        const UserId = (Request as any).userId;
        const TestId = parseInt(Request.params.testId);

        const TestResult = await Database.query(
            "SELECT id FROM tests WHERE id = $1 AND user_id = $2",
            [TestId, UserId]
        );

        if (TestResult.rows.length === 0) {
            return Response.status(404).json({ error: "Test not found" });
        }

        Response.setHeader("Content-Type", "application/pdf");
        Response.setHeader("Content-Disposition", `attachment; filename=devforge-test-${TestId}.pdf`);

        Response.send("PDF generation not yet implemented");
    } catch (error) {
        console.error("Download report error:", error);
        Response.status(500).json({ error: "Failed to download report" });
    }
});

export default Router;
