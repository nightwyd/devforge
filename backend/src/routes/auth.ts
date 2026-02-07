import Express from "express";
import Bcrypt from "bcrypt";
import JWT from "jsonwebtoken";
import { Database } from "../server";

const Router = Express.Router();
const JWTSecret = process.env.JWT_SECRET || "dev-secret-change-in-production";

// <- Types ->
type RegisterRequest = {
    email: string;
    password: string;
};

type LoginRequest = {
    email: string;
    password: string;
};

// <- Register ->
Router.post("/register", async (Request, Response) => {
    try {
        const { email, password } = Request.body as RegisterRequest;

        if (!email || !password) {
            return Response.status(400).json({ error: "Email and password required" });
        }

        if (password.length < 8) {
            return Response.status(400).json({ error: "Password must be at least 8 characters" });
        }

        const ExistingUser = await Database.query(
            "SELECT id FROM users WHERE email = $1",
            [email]
        );

        if (ExistingUser.rows.length > 0) {
            return Response.status(409).json({ error: "Email already registered" });
        }

        const PasswordHash = await Bcrypt.hash(password, 10);

        const Result = await Database.query(
            "INSERT INTO users (email, password_hash, credits, free_test_used) VALUES ($1, $2, $3, $4) RETURNING id, email, credits",
            [email, PasswordHash, 0, false]
        );

        const User = Result.rows[0];
        const Token = JWT.sign({ userId: User.id, email: User.email }, JWTSecret, {
            expiresIn: "7d",
        });

        Response.json({
            token: Token,
            user: {
                id: User.id,
                email: User.email,
                credits: User.credits,
            },
        });
    } catch (error) {
        console.error("Registration error:", error);
        Response.status(500).json({ error: "Registration failed" });
    }
});

// <- Login ->
Router.post("/login", async (Request, Response) => {
    try {
        const { email, password } = Request.body as LoginRequest;

        if (!email || !password) {
            return Response.status(400).json({ error: "Email and password required" });
        }

        const Result = await Database.query(
            "SELECT id, email, password_hash, credits FROM users WHERE email = $1",
            [email]
        );

        if (Result.rows.length === 0) {
            return Response.status(401).json({ error: "Invalid credentials" });
        }

        const User = Result.rows[0];
        const PasswordValid = await Bcrypt.compare(password, User.password_hash);

        if (!PasswordValid) {
            return Response.status(401).json({ error: "Invalid credentials" });
        }

        const Token = JWT.sign({ userId: User.id, email: User.email }, JWTSecret, {
            expiresIn: "7d",
        });

        Response.json({
            token: Token,
            user: {
                id: User.id,
                email: User.email,
                credits: User.credits,
            },
        });
    } catch (error) {
        console.error("Login error:", error);
        Response.status(500).json({ error: "Login failed" });
    }
});

// <- Verify Token ->
Router.get("/verify", async (Request, Response) => {
    try {
        const Token = Request.headers.authorization?.replace("Bearer ", "");

        if (!Token) {
            return Response.status(401).json({ error: "No token provided" });
        }

        const Decoded = JWT.verify(Token, JWTSecret) as { userId: number; email: string };

        const Result = await Database.query(
            "SELECT id, email, credits, free_test_used FROM users WHERE id = $1",
            [Decoded.userId]
        );

        if (Result.rows.length === 0) {
            return Response.status(401).json({ error: "User not found" });
        }

        Response.json({ user: Result.rows[0] });
    } catch (error) {
        Response.status(401).json({ error: "Invalid token" });
    }
});

export default Router;
