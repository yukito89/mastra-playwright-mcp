// runTestGen.ts
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

import { createOpenAI } from "@ai-sdk/openai";
import { Agent } from "@mastra/core/agent";
import { MCPClient } from "@mastra/mcp";
import readline from "readline";
import dotenv from "dotenv";
dotenv.config();

// 現在のスクリプトのディレクトリを取得
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function askUser(question: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(question, resolve);
  });
}

// MCPの設定
export const mcp = new MCPClient({
  servers: {
    //    playwright: {
    //      command: "npx",
    //      args: ["@playwright/mcp@latest"]
    //    },
    playwright: {
      url: new URL("http://localhost:8931/sse"),
    },
  },
});

const openai = createOpenAI({
  apiKey: process.env.OPENAI_API_KEY, // 環境変数からAPIキーを取得
});

const agent = new Agent({
  name: "TestGen Agent",
  tools: await mcp.getTools(),
  instructions: `あなたはPlaywrightの多くの経験のあるQAの自動化エンジニアです。
  これがあなたの仕事です。
  - プロンプトにあるURLを読んでブラウザでそこに行く
  - URLが無効の場合は文句を言う
  - テストのステップを理解する
  - Playwrightで実行可能なテストステップコードを作成する
  - Typescriptのコードだけ作ってください、余計なコメントはいりません。
`,
  model: openai("gpt-4o"),
});

async function main() {
  const prompt = await askUser("📥 プロンプトをどうぞ:");
  rl.close();

  try {
    const result = await agent.generate(prompt);

    const testCode = result.text;
    const outputPath = path.resolve(
      __dirname,
      "../tests",
      `generated-${Date.now()}.spec.ts`
    );
    fs.writeFileSync(outputPath, testCode);

    console.log(`✅ テスト保存場所: ${outputPath}`);
  } catch (error) {
    console.error("❌ エラーが発生しました:", error);
  } finally {
    1;
    // 接続を明示的に終了
    await mcp.disconnect();
  }
}

main();
