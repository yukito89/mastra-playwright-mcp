# 🕸️ Playwright MCP + Azure AI Foundry Browser Agent

自然言語でウェブサイトを操作できるAIブラウザエージェントです。Mastraフレームワークを使用してPlaywright MCPと連携し、日本語での対話的なブラウザ操作を実現します。

## 📋 目次

- [🚀 クイックスタート](#-クイックスタート)
- [💡 使用例](#-使用例)
- [✨ 特徴](#-特徴)
- [📁 プロジェクト構造](#-プロジェクト構造)
- [🛠️ 技術構成](#️-技術構成)
- [🔧 詳細設定](#-詳細設定)
- [🎯 使用方法](#-使用方法)
- [🔍 コード解説](#-コード解説)
- [🌐 MCP（Model Context Protocol）について](#-mcpmodel-context-protocolについて)
- [📚 参考資料](#-参考資料)

## 🚀 クイックスタート

### 1. インストール
```bash
npm install
```

### 2. 環境変数設定
`.env.example`をコピーして`.env`ファイルを作成:
```bash
cp .env.example .env
```

`.env`ファイルを編集:
```env
AZURE_API_KEY=your_actual_api_key
AZURE_ENDPOINT=https://your-resource.cognitiveservices.azure.com/openai/v1
MODEL_NAME=gpt-4o
```

### 3. 起動方法

#### コマンドライン版
```bash
npm start
```

#### Web UI版（推奨）
```bash
npm run ui
```
ブラウザで http://localhost:3000 にアクセス

## 💡 使用例

### Web UI版（推奨）
ブラウザで直感的に操作：
```
🤖 こんにちは！ブラウザ操作をお手伝いします。

👤 https://example.com にアクセスして、ページのタイトルを教えて
🤖 [サイトにアクセスしてタイトルを取得・表示]

👤 そのページでログインボタンをクリックして
🤖 [前の操作を覚えていて、同じページでログイン操作を実行]
```

### コマンドライン版
```
📥 https://example.com にアクセスして、ページのタイトルを教えて
📝 [AIがサイトにアクセスしてタイトルを取得]

📥 exit
👋 終了します
```

## ✨ 特徴

- **Web UI**: ブラウザで使いやすいチャットインターフェース
- **自然言語操作**: 日本語でウェブサイト操作を指示
- **会話履歴**: 前の操作を覚えて連続した操作が可能
- **リアルタイムストリーミング**: 操作結果をリアルタイムで表示
- **自動ブラウザ**: Playwright MCPが自動でブラウザを制御
- **テスト生成**: Playwrightテストコードの自動生成機能
- **WebSocket通信**: 高速でレスポンシブな通信

## 📁 プロジェクト構造

```
mastra-playwright-mcp/
├── public/              # Web UIファイル
│   ├── index.html       # メインHTML
│   ├── script.js        # フロントエンドJS
│   └── style.css        # スタイルシート
├── src/
│   ├── runPrompt.ts     # コマンドライン版エージェント
│   ├── runTestGen.ts    # Playwrightテスト生成エージェント
│   └── server.ts        # Web UIサーバー（Express + WebSocket）
├── tests/               # 生成されたテストファイル
├── .env                 # 環境変数（非公開）
├── .env.example         # 環境変数テンプレート
├── package.json         # プロジェクト設定・依存関係
├── tsconfig.json        # TypeScript設定
└── README.md           # このファイル
```

## 🛠️ 技術構成

### コア技術
- **Mastra Core**: AIエージェントフレームワーク
- **Playwright MCP**: Model Context Protocol経由でのブラウザ操作
- **Azure AI Foundry**: GPT-4o LLMサービス
- **TypeScript**: 型安全な開発環境

### 依存関係
```json
{
  "@ai-sdk/openai": "^1.3.22",      // OpenAI互換APIクライアント
  "@mastra/core": "latest",          // Mastraエージェントフレームワーク
  "@mastra/mcp": "^0.4.3",          // MCP（Model Context Protocol）クライアント
  "@playwright/mcp": "^0.0.22",     // Playwright MCP サーバー
  "express": "^5.2.1",              // Webサーバーフレームワーク
  "ws": "^8.18.0",                  // WebSocket通信
  "dotenv": "^16.3.1",              // 環境変数管理
  "tsx": "^4.7.0",                  // TypeScript実行環境
  "typescript": "^5.8.3"            // TypeScriptコンパイラ
}
```

### アーキテクチャ

#### Web UI版
```
ブラウザUI → WebSocket → Express Server → Mastraエージェント → MCP Client → Playwright → ブラウザ操作
```

#### コマンドライン版
```
ターミナル入力 → Mastraエージェント → MCP Client → Playwright → ブラウザ操作 → 結果返却
```

## 🔧 詳細設定

### Azure AI Foundry設定
1. Azure ポータルでAI Foundryリソースを作成
2. APIキーとエンドポイントを取得
3. `.env`ファイルに設定

```env
# Azure AI Foundry設定
AZURE_API_KEY=your_actual_api_key
AZURE_ENDPOINT=https://your-resource.cognitiveservices.azure.com/openai/v1
MODEL_NAME=gpt-4o
```

### MCP設定
Playwright MCPサーバーは自動的に起動されます：
```typescript
const mcp = new MCPClient({
  servers: {
    playwright: {
      command: "npx",
      args: ["@playwright/mcp@latest"]
    },
  },
});
```

## 🎯 使用方法

### 1. Web UIエージェント（推奨）
ブラウザベースの直感的なインターフェース：

```bash
npm run ui
```

**主な機能:**
- チャット形式のUI
- リアルタイムストリーミング表示
- WebSocket通信による高速レスポンス
- 会話履歴の保持
- マークダウン対応

**使用例:**
- ブラウザで http://localhost:3000 にアクセス
- チャット欄に「Googleで『TypeScript』を検索して」と入力
- リアルタイムで操作結果を確認

### 2. コマンドラインエージェント（runPrompt.ts）
ターミナルベースの対話型エージェント：

```bash
npm start
```

**主な機能:**
- ターミナルでの対話
- ストリーミング応答
- 継続的なセッション管理

### 3. テスト生成エージェント（runTestGen.ts）
Playwrightテストコードの自動生成：

```bash
npx tsx src/runTestGen.ts
```

**主な機能:**
- URLベースのテストシナリオ作成
- TypeScriptテストファイル自動生成
- `tests/`ディレクトリに保存

## 🔍 コード解説

### Web UIサーバー（server.ts）
```typescript
// Express + WebSocketサーバー
const app = express();
const server = createServer(app);
const wss = new WebSocketServer({ server });

// 静的ファイル配信
app.use(express.static(path.join(__dirname, '../public')));

// WebSocket接続でリアルタイム通信
wss.on('connection', (ws) => {
  ws.on('message', async (data) => {
    const stream = await agent.streamLegacy(context);
    for await (const chunk of stream.textStream) {
      ws.send(JSON.stringify({ type: 'chunk', data: chunk }));
    }
  });
});
```

### エージェント作成
```typescript
const agent = new Agent({
  name: "Browser Agent",
  tools: await mcp.getTools(),           // MCPから利用可能なツールを取得
  instructions: `日本語でブラウザ操作を実行...`, // エージェントの動作指示
  model: openai(process.env.MODEL_NAME), // 使用するLLMモデル
});
```

### 会話履歴管理
```typescript
const messages = [];
messages.push({ role: 'user', content: prompt });
const context = messages.map(m => `${m.role}: ${m.content}`).join('\n\n');
```

### ストリーミング処理
```typescript
const stream = await agent.streamLegacy(context);
for await (const chunk of stream.textStream) {
  process.stdout.write(chunk); // コマンドライン版
  // または
  ws.send(JSON.stringify({ type: 'chunk', data: chunk })); // Web UI版
}
```

## 🌐 MCP（Model Context Protocol）について

### MCPの役割
- LLMとツール間の標準化されたプロトコル
- ツールの動的発見と実行
- 型安全なツール呼び出し

### Playwright MCPの機能
- ブラウザの起動・終了
- ページナビゲーション
- 要素の検索・操作
- スクリーンショット取得
- フォーム入力・送信

### MCP接続方式

#### コマンド実行方式（推奨）
```typescript
servers: {
  playwright: {
    command: "npx",
    args: ["@playwright/mcp@latest"]
  }
}
```

#### URL接続方式
```typescript
servers: {
  playwright: {
    url: new URL("http://localhost:8931/sse")
  }
}
```

## 📚 参考資料

- [Mastra Documentation](https://mastra.ai/docs)
- [Playwright MCP](https://github.com/microsoft/playwright-mcp)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [Azure AI Foundry](https://azure.microsoft.com/ja-jp/products/ai-foundry/)