import express from "express";
import { WebSocketServer } from "ws";
import { createServer } from "http";
import path from "path";
import { fileURLToPath } from "url";
import { createOpenAI } from "@ai-sdk/openai";
import { Agent } from "@mastra/core/agent";
import { config } from "dotenv";
import { MCPClient } from "@mastra/mcp";

config();

/** ============================================================
 * 基本サーバー設定
 * ============================================================ */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.static(path.join(__dirname, "../public")));

/** ============================================================
 * MCP（Playwright）設定
 * ============================================================ */

const mcp = new MCPClient({
  servers: {
    playwright: {
      command: "npx",
      args: ["@playwright/mcp@latest"],
    },
  },
});

/** ============================================================
 * Azure OpenAI 設定
 * ============================================================ */

const openai = createOpenAI({
  apiKey: process.env.AZURE_API_KEY,
  baseURL: process.env.AZURE_ENDPOINT,
});

/** ============================================================
 * 状態定義（唯一の真実）
 * ============================================================ */

/**
 * 状態とは：
 * 「次の判断に必要な事実だけ」を集めた構造体
 * 会話履歴も状態の一部として管理
 */
type AgentState = {
  /** ユーザーが最初に与えた目的 */
  goal: string | null;

  /** 実行フェーズ */
  phase: "idle" | "executing";

  /** 現在のURL（分かる範囲で） */
  currentUrl: string | null;

  /** 完了した操作の履歴（抽象化済み） */
  completedActions: string[];

  /** ターゲットURL */
  targetUrl: string | null;

  /** 詳細設計書 */
  designDoc: string | null;

  /** 会話コンテキスト（要約 + 直近1ターン） */
  conversationContext: string;
};

/**
 * 初期状態
 * - 接続ごとに必ず新しく作る
 */
function createInitialState(): AgentState {
  return {
    goal: null,
    phase: "idle",
    currentUrl: null,
    completedActions: [],
    targetUrl: null,
    designDoc: null,
    conversationContext: "",
  };
}

/**
 * 会話コンテキストを更新（800トークン制限）
 */
function updateConversationContext(
  state: AgentState,
  userMessage: string,
  assistantMessage: string
): AgentState {
  const newTurn = `User: ${userMessage}\nAssistant: ${assistantMessage}`;
  const updatedContext = state.conversationContext + "\n" + newTurn;
  
  // 簡易トークン計算（文字数 / 4）
  const estimatedTokens = updatedContext.length / 4;
  
  if (estimatedTokens > 800) {
    // 古い履歴を要約化
    const lines = updatedContext.split("\n").filter(line => line.trim());
    const recentLines = lines.slice(-4); // 直近1ターン保持
    const summary = "[過去の会話要約: ブラウザ操作の指示と実行結果]";
    return {
      ...state,
      conversationContext: summary + "\n" + recentLines.join("\n")
    };
  }
  
  return {
    ...state,
    conversationContext: updatedContext.trim()
  };
}

/** ============================================================
 * ツールフィルタリング
 * ============================================================ */

/**
 * E2Eテスト用最小ツールセット
 */
const E2E_TOOLS = [
  "playwright_browser_navigate", // 指定URLへのページ移動
  "playwright_browser_click", // 要素のクリック操作
  "playwright_browser_type", // テキスト入力
  "playwright_browser_wait_for", // 要素の出現待機・時間待機
  "playwright_browser_take_screenshot", // ページ全体のスクリーンショット
  "playwright_browser_snapshot", // ページスナップショット
];

/**
 * 必要なツールのみをフィルタリング
 */
function filterTools(allTools: any) {
  console.log("🔄 利用可能ツール数:", Object.keys(allTools).length);
  console.log("🔍 ツール名一覧:", Object.keys(allTools));
  
  // allToolsが配列でない場合の対処
  if (!Array.isArray(allTools)) {
    // オブジェクトの値を配列として取得
    const toolsArray = Object.values(allTools);
    
    if (Array.isArray(toolsArray)) {
      const filtered = toolsArray.filter((tool: any) => 
        tool && typeof tool === 'object' && tool.id && E2E_TOOLS.includes(tool.id)
      );
      console.log("✅ フィルタ後ツール数:", filtered.length);
      return filtered;
    }
    
    return [];
  }
  
  const filtered = allTools.filter((tool: any) => tool && E2E_TOOLS.includes(tool.id || tool.name));
  console.log("✅ フィルタ後ツール数:", filtered.length);
  return filtered;
}

/** ============================================================
 * エージェント生成
 * ============================================================ */

/** オーケストレーターエージェント */
async function createOrchestrator() {
  return new Agent({
    name: "Orchestrator",
    model: openai(process.env.MODEL_NAME!),
    instructions: `
指示を分析して適切な処理方法を決定してください。

【分類ルール】
- chat: 挨拶、感謝、既存情報への質問 → 直接返答
- action: URL, クリック, 入力等の操作 → 実行エージェントに移譲

【ルール】
- action または chat のいずれかを返してください
- 他の言葉は一切出力しないでください
`,
  });
}

/** チャットエージェント */
async function createChatAgent() {
  return new Agent({
    name: "Chat Agent",
    model: openai(process.env.MODEL_NAME!),
    instructions: `
あなたはチャット専用のエージェントです。
ユーザーの挨拶や感謝、既存情報への質問に応答してください。

【ルール】
- ツールは使用せず、直接返答のみ
- 日本語で簡潔に
- 会話の文脈を考慮
`,
  });
}

/** ブラウザ操作エージェント */
async function createTaskAgent() {
  const allTools = await mcp.getTools();
  const filteredTools = filterTools(allTools);
  
  return new Agent({
    name: "Browser Task Agent",
    tools: filteredTools,
    model: openai(process.env.MODEL_NAME!),
    instructions: `
あなたは Playwright MCP を使用するブラウザ操作エージェントです。

【役割】
- 与えられた「状態」と「指示」だけを信頼してください
- 過去の会話・記憶を前提にしてはいけません

【ルール】
- 必要なツールを選択して実行
- 実行結果は必ず日本語で簡潔に報告
- 実行できない場合は理由を明確に説明
- 空の応答は禁止

【利用可能ツール】
- playwright_browser_navigate: ページ移動
- playwright_browser_click: クリック操作
- playwright_browser_type: テキスト入力
- playwright_browser_wait_for: 要素待機
- playwright_browser_take_screenshot: スクリーンショット取得
- playwright_browser_snapshot: ページスナップショット
`,
  });
}

/** ============================================================
 * オーケストレーション型定義
 * ============================================================ */

/**
 * 指示の分類
 */
type InstructionType = 
  | "chat" // ツール不要（チャットエージェント）
  | "action"; // ツール必要（ブラウザ操作）

/**
 * 会話から抽出された不変の事実
 * 毎回LLMに渡す、更新頻度は極低
 */
const SUMMARY = `
- このエージェントは Playwright MCP を使用する
- ブラウザ操作の結果は日本語で報告する
- 状態は JSON として与えられる
`;

/** ============================================================
 * コンテキスト構築
 * ============================================================ */

/**
 * ブラウザ操作エージェント用コンテキストを構築
 * → トークン量を安定させる
 */
function buildActionContext(
  userInstruction: string,
  state: AgentState
): string {
  const designDocSection = state.designDoc 
    ? `\n[詳細設計書]\n${state.designDoc}\n` 
    : '';
    
  return `
${SUMMARY}${designDocSection}

[現在の状態]
${JSON.stringify({...state, conversationContext: undefined}, null, 2)}

[会話履歴]
${state.conversationContext}

[ユーザー指示]
${userInstruction}

[指示]
- 上記の状態と会話履歴を参考に行動してください
- 必要なツールを選択して実行してください
`;
}

/**
 * チャットエージェント用コンテキストを構築
 */
function buildChatContext(
  userInstruction: string,
  state: AgentState
): string {
  return `
[現在の状態]
${JSON.stringify({...state, conversationContext: undefined}, null, 2)}

[会話履歴]
${state.conversationContext}

[ユーザー指示]
${userInstruction}
`;
}

/** ============================================================
 * WebSocket 処理
 * ============================================================ */

async function setupWebSocket() {
  const Orchestrator = await createOrchestrator();
  const chatAgent = await createChatAgent();
  const executor = await createTaskAgent();

  wss.on("connection", (ws) => {
    console.log("🟢 クライアント接続");

    /**
     * 状態（会話履歴も含む、これだけが意思決定に使われる）
     */
    const state = createInitialState();

    ws.on("message", async (data) => {
      let userInstruction: string;
      let messageData: any;
      
      try {
        messageData = JSON.parse(data.toString());
        userInstruction = messageData.message || data.toString();
      } catch {
        userInstruction = data.toString();
        messageData = { message: userInstruction };
      }
      
      console.log("=".repeat(60));
      console.log("📥 指示:", userInstruction);
      
      // セッション情報を状態に設定
      if (messageData.targetUrl && !state.targetUrl) {
        state.targetUrl = messageData.targetUrl;
        state.currentUrl = messageData.targetUrl;
        console.log("🎯 ターゲットURL:", state.targetUrl);
      }
      
      if (messageData.designDoc && !state.designDoc) {
        state.designDoc = messageData.designDoc;
        console.log("📄 詳細設計書:", state.designDoc.length, "文字");
      }

      // 会話履歴は後で状態更新時に追加

      try {
        /** Step 1: オーケストレーターで指示分類 */
        const classificationStream = await Orchestrator.streamLegacy(userInstruction);
        let classificationText = "";
        for await (const chunk of classificationStream.textStream) {
          classificationText += chunk;
        }
        const instructionType = classificationText.trim() as InstructionType;
        
        console.log("🎯 分類結果:", instructionType);

        /** Step 2: 分類に応じた処理 */
        if (instructionType === "chat") {
          /** チャットエージェントに委譲 */
          const chatContext = buildChatContext(userInstruction, state);
          
          const chatStream = await chatAgent.streamLegacy(chatContext);
          let chatResponse = "";
          for await (const chunk of chatStream.textStream) {
            ws.send(JSON.stringify({ type: "chunk", data: chunk }));
            chatResponse += chunk;
          }
          
          if (!chatResponse.trim()) {
            chatResponse = "申し訳ございません。応答を生成できませんでした。";
            ws.send(JSON.stringify({ type: "chunk", data: chatResponse }));
          }
          
          // 状態に会話履歴を追加
          Object.assign(state, updateConversationContext(state, userInstruction, chatResponse));
        } else {
          /** 実行エージェントに委譲 */
          if (!state.goal) {
            state.goal = userInstruction;
          }
          state.phase = "executing";

          const context = buildActionContext(userInstruction, state);
          const stream = await executor.streamLegacy(context);

          let responseText = "";
          for await (const chunk of stream.textStream) {
            ws.send(JSON.stringify({ type: "chunk", data: chunk }));
            responseText += chunk;
          }

          if (!responseText.trim()) {
            responseText = "操作を実行しましたが、結果を取得できませんでした。";
            ws.send(JSON.stringify({ type: "chunk", data: responseText }));
          }

          // 状態に会話履歴を追加
          Object.assign(state, updateConversationContext(state, userInstruction, responseText));
          
          /** 状態更新 */
          const actionSummary = `${userInstruction} → 実行完了`;
          state.completedActions.push(actionSummary);
          state.phase = "idle";
        }

        ws.send(JSON.stringify({ type: "done" }));
        console.log("✅ 応答完了");
        console.log("📌 現在の状態:", {
          ...state, 
          conversationContext: state.conversationContext,
          completedActions: state.completedActions
        });
        console.log("=".repeat(60));
      } catch (err: any) {
        console.error("❌ エラー:", err);
        ws.send(
          JSON.stringify({
            type: "error",
            data: err.message ?? "unknown error",
          })
        );
      }
    });

    ws.on("close", () => {
      console.log("🔴 クライアント切断");
    });
  });
}

/** ============================================================
 * サーバー起動
 * ============================================================ */

async function startServer() {
  await setupWebSocket();

  const PORT = process.env.PORT || 3000;
  server.listen(PORT, () => {
    console.log(`🚀 サーバー起動: http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);