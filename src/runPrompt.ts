import { createOpenAI } from "@ai-sdk/openai";
import { Agent } from "@mastra/core/agent";
import { config } from "dotenv";
import { MCPClient } from "@mastra/mcp";
import readline from "readline";
config();

// MCPの設定
export const mcp = new MCPClient({
  servers: {
    playwright: {
      command: "npx",
      args: ["@playwright/mcp@latest"]
    },
  },
});

const openai = createOpenAI({
  apiKey: process.env.AZURE_API_KEY,
  baseURL: process.env.AZURE_ENDPOINT,
});

const agent = new Agent({
  name: "Browser Agent",
  tools: await mcp.getTools(),
  instructions: `
あなたはウェブサイトにPlaywrightを使って、アクセスして情報を取得するエージェントです。

【重要な指示】
1. フォーム入力時は、各フィールドを正確に識別してください
2. ユーザー名フィールドとパスワードフィールドは別々に入力してください
3. ユーザー名は username, user-name, email などのフィールドに入力
4. パスワードは password, pass などのフィールドに入力
5. 入力後は必ずログインボタンをクリックしてください
6. ページ遷移後は、遷移先のURLと内容を確認してください
`,
  model: openai(process.env.MODEL_NAME || "gpt-4o"),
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
  const prompt = await readPrompt();

  try {
    console.log("🔄 処理中...");
    const stream = await agent.streamLegacy(prompt);
    let fullText = "";
    
    console.log("📝 応答:");
    for await (const chunk of stream.textStream) {
      process.stdout.write(chunk);
      fullText += chunk;
    }
    
    if (!fullText) {
      console.log("⚠️ 応答がありませんでした");
      console.log("エンドポイント:", process.env.AZURE_ENDPOINT);
      console.log("APIキー設定:", process.env.AZURE_API_KEY ? "✓" : "✗");
    }
    
    console.log("\n✅ 完了");
  } catch (error) {
    console.error("❌ エラーが発生しました:", error);
  } finally {
    // 接続を明示的に終了
    await mcp.disconnect();
  }
}

main();
