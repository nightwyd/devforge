const Https = require("https");
const { spawn } = require("child_process");

// <- Parse Args ->
const Args = process.argv.slice(2);
const Config = {
    testId: null,
    placeId: null,
    botId: null,
    mobile: false,
};

for (let i = 0; i < Args.length; i++) {
    if (Args[i] === "--test-id") Config.testId = Args[i + 1];
    if (Args[i] === "--place-id") Config.placeId = Args[i + 1];
    if (Args[i] === "--bot-id") Config.botId = Args[i + 1];
    if (Args[i] === "--mobile") Config.mobile = true;
}

if (!Config.testId || !Config.placeId || !Config.botId) {
    console.error("Missing required arguments");
    process.exit(1);
}

console.log(`Bot ${Config.botId} initializing for test ${Config.testId}`);

// <- Bot State ->
const State = {
    fps: 60,
    ping: 0,
    memory: 0,
    crashed: false,
    connected: false,
};

// <- Simulate Roblox Connection ->
async function ConnectToRoblox() {
    console.log(`Connecting to Place ID: ${Config.placeId}`);

    setTimeout(() => {
        State.connected = true;
        console.log("Connected to Roblox game");
        StartMetricsCollection();
    }, 5000);
}

// <- Metrics Collection ->
function StartMetricsCollection() {
    setInterval(() => {
        if (!State.connected) return;

        State.fps = Math.random() * 60;
        State.ping = Math.random() * 100 + 20;
        State.memory = Math.random() * 500 + 200;

        if (Math.random() < 0.001) {
            State.crashed = true;
            console.error("Bot crashed!");
            process.exit(1);
        }

        console.log(`FPS: ${State.fps.toFixed(1)} | Ping: ${State.ping.toFixed(0)}ms | Memory: ${State.memory.toFixed(0)}MB`);
    }, 10000);
}

// <- Graceful Shutdown ->
process.on("SIGTERM", () => {
    console.log("Bot shutting down gracefully");
    State.connected = false;
    process.exit(0);
});

process.on("SIGINT", () => {
    console.log("Bot interrupted");
    process.exit(0);
});

// <- Start Bot ->
ConnectToRoblox();
