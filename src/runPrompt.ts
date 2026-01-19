import { createOpenAI } from "@ai-sdk/openai";
import { Agent } from "@mastra/core/agent";
import { config } from "dotenv";
import { MCPClient } from "@mastra/mcp";
import readline from "readline";
config();

// MCPの設定 - Playwright MCPサーバーとの接続
export const mcp = new MCPClient({
    servers: {
        playwright: {
            command: "npx",
            args: ["@playwright/mcp@latest"],
        },
    },
});

// Azure OpenAI設定
const openai = createOpenAI({
    apiKey: process.env.AZURE_API_KEY,
    baseURL: process.env.AZURE_ENDPOINT,
});

// Maestraエージェント設定
const agent = new Agent({
    name: "Browser Agent",
    tools: await mcp.getTools(),
    instructions: `
		あなたはPlaywrightを使って、ウェブサイトにアクセスして情報を取得するエージェントです。
	`,
    model: openai(
        process.env.MODEL_NAME ||
            (() => {
                throw new Error("MODEL_NAME環境変数が設定されていません");
            })(),
    ),
});

// 1行入力でプロンプトを受け取る
async function readPrompt(): Promise<string> {
    return new Promise((resolve) => {
        const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
        });
        rl.question("📥 プロンプトを入力してください:> ", (input) => {
            rl.close();
            resolve(input);
        });
    });
}

async function main() {
    console.log(
        "🤖 ブラウザエージェントが起動しました。'exit'で終了します。\n",
    );

    const messages = [];

    while (true) {
        const prompt = await readPrompt();

        if (prompt.toLowerCase() === "exit") {
            console.log("👋 終了します");
            break;
        }

        try {
            console.log("🔄 処理中...");

            messages.push({ role: "user", content: prompt });
            const context = messages
                .map((m) => `${m.role}: ${m.content}`)
                .join("\n\n");

            const stream = await agent.streamLegacy(context);
            let fullText = "";

            console.log("📝 応答:");
            for await (const chunk of stream.textStream) {
                process.stdout.write(chunk);
                fullText += chunk;
            }

            if (fullText) {
                messages.push({ role: "assistant", content: fullText });
            } else {
                console.log("⚠️ 応答がありませんでした");
                console.log("エンドポイント:", process.env.AZURE_ENDPOINT);
                console.log(
                    "APIキー設定:",
                    process.env.AZURE_API_KEY ? "✓" : "✗",
                );
            }

            console.log("\n✅ 完了\n");
        } catch (error) {
            console.error("❌ エラーが発生しました:", error);
            console.log();
        }
    }

    // 接続を明示的に終了
    await mcp.disconnect();
}

main();
