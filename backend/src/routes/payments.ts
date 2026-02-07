import Express from "express";
import JWT from "jsonwebtoken";
import Stripe from "stripe";
import { Database } from "../server";

const Router = Express.Router();
const JWTSecret = process.env.JWT_SECRET || "dev-secret-change-in-production";
const StripeClient = new Stripe(process.env.STRIPE_SECRET_KEY || "", {
    apiVersion: "2023-08-16",
});

// <- Credit Packages ->
const CreditPackages: { [key: string]: { credits: number; price: number } } = {
    starter: { credits: 10, price: 10 },
    pro: { credits: 50, price: 45 },
    enterprise: { credits: 150, price: 120 },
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

// <- Create Payment Intent ->
Router.post("/create-intent", Authenticate, async (Request, Response) => {
    try {
        const UserId = (Request as any).userId;
        const { package: PackageName } = Request.body;

        if (!PackageName || !CreditPackages[PackageName]) {
            return Response.status(400).json({ error: "Invalid package" });
        }

        const Package = CreditPackages[PackageName];

        const PaymentIntent = await StripeClient.paymentIntents.create({
            amount: Package.price * 100,
            currency: "usd",
            metadata: {
                userId: UserId.toString(),
                credits: Package.credits.toString(),
                package: PackageName,
            },
        });

        await Database.query(
            "INSERT INTO payments (user_id, stripe_payment_id, amount_cents, credits_purchased, status) VALUES ($1, $2, $3, $4, $5)",
            [UserId, PaymentIntent.id, Package.price * 100, Package.credits, "pending"]
        );

        Response.json({
            clientSecret: PaymentIntent.client_secret,
            amount: Package.price,
            credits: Package.credits,
        });
    } catch (error) {
        console.error("Create payment intent error:", error);
        Response.status(500).json({ error: "Failed to create payment" });
    }
});

// <- Stripe Webhook ->
Router.post("/webhook", Express.raw({ type: "application/json" }), async (Request, Response) => {
    try {
        const Sig = Request.headers["stripe-signature"] as string;
        const WebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || "";

        const Event = StripeClient.webhooks.constructEvent(Request.body, Sig, WebhookSecret);

        if (Event.type === "payment_intent.succeeded") {
            const PaymentIntent = Event.data.object as Stripe.PaymentIntent;
            const UserId = parseInt(PaymentIntent.metadata.userId);
            const Credits = parseInt(PaymentIntent.metadata.credits);

            await Database.query(
                "UPDATE payments SET status = $1 WHERE stripe_payment_id = $2",
                ["completed", PaymentIntent.id]
            );

            await Database.query(
                "UPDATE users SET credits = credits + $1 WHERE id = $2",
                [Credits, UserId]
            );

            console.log(`Added ${Credits} credits to user ${UserId}`);
        }

        Response.json({ received: true });
    } catch (error) {
        console.error("Webhook error:", error);
        Response.status(400).json({ error: "Webhook failed" });
    }
});

// <- Get Credit Packages ->
Router.get("/packages", (Request, Response) => {
    Response.json({ packages: CreditPackages });
});

export default Router;
