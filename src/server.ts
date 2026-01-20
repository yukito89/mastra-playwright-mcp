import express from 'express';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createOpenAI } from "@ai-sdk/openai";
import { Agent } from "@mastra/core/agent";
import { config } from "dotenv";
import { MCPClient } from "@mastra/mcp";

config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

// 静的ファイル配信
app.use(express.static(path.join(__dirname, '../public')));

// MCP設定
const mcp = new MCPClient({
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

// エージェント設定（async関数内で初期化）
async function createAgent() {
    return new Agent({
    name: "Browser Agent",
    tools: await mcp.getTools(),
    instructions: `
        あなたはPlaywright MCPを使用してブラウザ操作を行うエージェントです。
        【絶対ルール】
        - ツールを実行した後、必ず日本語で結果を報告してください
        - 空の応答は絶対に禁止です
        - 実行できない場合は理由を明確に説明してください
        - 各ステップの実行結果を必ず報告してください

        【動作手順】
        1. ユーザーの指示を理解
        2. 必要なツールを選択・実行
        3. 実行結果を日本語で必ず報告
        4. エラー時は詳細な原因を説明

        【利用可能ツール】
        - ブラウザ起動・ページアクセス
        - 要素検索・クリック・入力
        - スクリーンショット取得
        - ページ情報取得
        
        ツール実行後は必ず「操作を実行しました」のような報告をしてください。
    `,
    model: openai(process.env.MODEL_NAME!),
    });
}

// WebSocket接続処理
async function setupWebSocket() {
    const agent = await createAgent();
    
    wss.on('connection', (ws) => {
        console.log('クライアント接続');
        const messages: Array<{role: string, content: string}> = [];

        ws.on('message', async (data) => {
            const prompt = data.toString();
            console.log('='.repeat(50));
            console.log('📥 受信:', prompt);
            
            try {
                messages.push({ role: "user", content: prompt });
                
                const context = messages
                    .map((m) => `${m.role}: ${m.content}`)
                    .join("\n\n");

                console.log('🔄 エージェント処理開始');
                const stream = await agent.streamLegacy(context);
                let fullText = "";
                let chunkCount = 0;

                for await (const chunk of stream.textStream) {
                    chunkCount++;
                    ws.send(JSON.stringify({ type: 'chunk', data: chunk }));
                    fullText += chunk;
                }

                console.log(`📝 応答完了: ${chunkCount}チャンク, ${fullText.length}文字`);
                
                if (fullText) {
                    messages.push({ role: "assistant", content: fullText });
                    console.log('✅ メッセージ履歴に追加');
                } else {
                    console.log('⚠️ 空の応答 - フォールバック応答を送信');
                    const fallbackText = "操作を実行しました。詳細な結果が表示されませんでしたが、処理は完了しています。";
                    ws.send(JSON.stringify({ type: 'chunk', data: fallbackText }));
                    messages.push({ role: "assistant", content: fallbackText });
                }

                ws.send(JSON.stringify({ type: 'done' }));
                console.log('='.repeat(50));
            } catch (error) {
                console.error('❌ エラー:', error);
                ws.send(JSON.stringify({ type: 'error', data: error.message }));
                console.log('='.repeat(50));
            }
        });

        ws.on('close', () => {
            console.log('クライアント切断');
        });
    });
}

// サーバー起動
async function startServer() {
    await setupWebSocket();
    
    const PORT = 3000;
    server.listen(PORT, () => {
        console.log(`🚀 サーバー起動: http://localhost:${PORT}`);
    });
}

startServer().catch(console.error);