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
        あなたはPlaywright MCPを使用してブラウザ操作を行うエージェントです。
        【必須ルール】
        - 必ず何らかの応答をしてください
        - 実行できない場合は理由を明確に説明してください
        - 各ステップの実行結果を報告してください

        【動作手順】
        1. ユーザーの指示を理解
        2. 必要なツールを選択・実行
        3. 実行結果を日本語で報告
        4. エラー時は詳細な原因を説明

        【利用可能ツール】
        - ブラウザ起動・ページアクセス
        - 要素検索・クリック・入力
        - スクリーンショット取得
        - ページ情報取得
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

            // 配列に要素を追加
            messages.push({ role: "user", content: prompt });

            // 配列を文字列に変換
            const context = messages
                .map((m) => `${m.role}: ${m.content}`)
                .join("\n\n");

            // ストリームオブジェクト取得
            const stream = await agent.streamLegacy(context);
            let fullText = "";

            // AIの応答をリアルタイムでストリーミング表示
            console.log("📝 応答:");
            for await (const chunk of stream.textStream) {
                process.stdout.write(chunk);
                fullText += chunk;
            }

            if (fullText) {
                // 配列に要素を追加
                messages.push({ role: "assistant", content: fullText });
            } else {
                console.log("⚠️ 応答がありませんでした"); // この部分のログをどうにかしたい。

                // ストリーム状態確認
                console.log("ストリーム情報：", {
                    hasTextStream: !!stream.textStream,
                    streamType: typeof stream.textStream,
                });

                // 2. 環境変数確認
                console.log("🔧 環境設定:", {
                    endpoint: process.env.AZURE_ENDPOINT,
                    hasApiKey: !!process.env.AZURE_API_KEY,
                    modelName: process.env.MODEL_NAME,
                });

                // 3. MCP接続状態確認
                console.log("🔗 MCP状態:", {
                    toolsCount: (await mcp.getTools()).length,
                });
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
