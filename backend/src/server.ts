import Express from "express";
import Cors from "cors";
import Helmet from "helmet";
import Dotenv from "dotenv";
import { Pool } from "pg";
import AuthRouter from "./routes/auth";
import TestRouter from "./routes/tests";
import ReportRouter from "./routes/reports";
import PaymentRouter from "./routes/payments";

Dotenv.config();

// <- Database ->
export const Database = new Pool({
    host: process.env.DB_HOST || "localhost",
    port: parseInt(process.env.DB_PORT || "5432"),
    database: process.env.DB_NAME || "devforge",
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD,
});

// <- Express App ->
const App = Express();
const Port = process.env.PORT || 3000;

// <- Middleware ->
App.use(Helmet());
App.use(Cors({
    origin: process.env.FRONTEND_URL || "http://localhost:8080",
    credentials: true,
}));
App.use(Express.json());
App.use(Express.urlencoded({ extended: true }));

// <- Static Files ->
App.use(Express.static("../frontend"));

// <- API Routes ->
App.use("/api/auth", AuthRouter);
App.use("/api/tests", TestRouter);
App.use("/api/reports", ReportRouter);
App.use("/api/payments", PaymentRouter);

// <- Health Check ->
App.get("/api/health", (Request, Response) => {
    Response.json({ status: "ok", timestamp: new Date().toISOString() });
});

// <- Start Server ->
App.listen(Port, () => {
    console.log(`DevForge API running on port ${Port}`);
    InitializeDatabase();
});

// <- Database Initialization ->
async function InitializeDatabase(): Promise<void> {
    try {
        await Database.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                credits INTEGER DEFAULT 0,
                free_test_used BOOLEAN DEFAULT FALSE,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS tests (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id),
                place_id BIGINT NOT NULL,
                bot_count INTEGER NOT NULL,
                duration_minutes INTEGER NOT NULL,
                test_types TEXT[] NOT NULL,
                status VARCHAR(50) DEFAULT 'pending',
                started_at TIMESTAMP,
                completed_at TIMESTAMP,
                cost_credits INTEGER NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS test_metrics (
                id SERIAL PRIMARY KEY,
                test_id INTEGER REFERENCES tests(id),
                timestamp TIMESTAMP NOT NULL,
                fps_avg REAL,
                fps_min REAL,
                ping_avg REAL,
                ping_max REAL,
                memory_mb REAL,
                player_count INTEGER,
                crash_count INTEGER DEFAULT 0,
                error_logs TEXT
            );

            CREATE TABLE IF NOT EXISTS test_reports (
                id SERIAL PRIMARY KEY,
                test_id INTEGER REFERENCES tests(id) UNIQUE,
                summary TEXT,
                bottlenecks TEXT[],
                recommendations TEXT[],
                score INTEGER,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS payments (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id),
                stripe_payment_id VARCHAR(255),
                amount_cents INTEGER NOT NULL,
                credits_purchased INTEGER NOT NULL,
                status VARCHAR(50) DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
        `);

        console.log("Database initialized successfully");
    } catch (error) {
        console.error("Database initialization error:", error);
        process.exit(1);
    }
}
