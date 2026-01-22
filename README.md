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
- **スマート会話履歴**: トークン制限付きの適応的履歴管理で自然な対話を実現
- **リアルタイムストリーミング**: 操作結果をリアルタイムで表示
- **自動ブラウザ**: Playwright MCPが自動でブラウザを制御
- **テスト生成**: Playwrightテストコードの自動生成機能
- **WebSocket通信**: 高速でレスポンシブな通信

### 🧠 **状態管理システム**

#### **会話履歴の適応的管理**
本システムは独自の状態管理アーキテクチャを採用し、自然な対話体験とトークン効率を両立しています。

```typescript
type AgentState = {
  goal: string | null;              // ユーザーの目的
  phase: "idle" | "executing";     // 実行フェーズ
  currentUrl: string | null;       // 現在のURL
  completedActions: string[];      // 完了操作履歴
  targetUrl: string | null;        // ターゲットURL
  designDoc: string | null;        // 詳細設計書
  conversationContext: string;     // 会話コンテキスト（要約+直近）
};
```

#### **トークン制限付き履歴管理**
- **制限**: 800トークン（約3200文字）
- **保持戦略**: 直近1ターンは必ず保持
- **圧縮方式**: 古い履歴を要約化して容量削減
- **効果**: 長時間セッションでも安定動作

```typescript
// 自動要約の例
"[過去の会話要約: ブラウザ操作の指示と実行結果]"
+ "\nUser: そのページでログインボタンをクリックして"
+ "\nAssistant: ログインボタンをクリックしました。ログインページに移動しています。"
```

#### **自然な対話の実現**
- **代名詞対応**: 「それを」「さっきの」等が使用可能
- **文脈継続**: 複数ターンにわたる複雑な操作
- **エラー修正**: 「やり直して」「別の方法で」等の修正指示

**使用例:**
```
👤 https://example.com にアクセスして
🤖 example.comにアクセスしました

👤 そのページでログインボタンを探して
🤖 ログインボタンを見つけました

👤 それをクリックして
🤖 ログインボタンをクリックしました
```

### **状態管理の設計思想**
```typescript
// 従来の問題: 会話履歴の爆発
conversationLog: Array<{role, content}>  // ❌ 無制限に増大

// 本システムの解決策: 適応的圧縮
conversationContext: string  // ✅ 800トークン制限 + 自動要約
```

**メリット:**
- **メモリ効率**: 一定のメモリ使用量
- **レスポンス安定**: トークン数が予測可能
- **長期セッション**: 無制限の会話継続
- **文脈保持**: 重要な情報は要約で保護
- **重複排除**: 操作履歴は要約版のみで効率的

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

### 🛠️ Playwright MCP 利用可能ツール一覧

#### ブラウザ制御
- `playwright_browser_navigate` - 指定URLへのページ移動
- `playwright_browser_close` - ブラウザの終了
- `playwright_browser_tabs` - 新しいページ/タブの作成・管理

#### ページ操作
- `playwright_browser_click` - 要素のクリック操作
- `playwright_browser_type` - テキスト入力
- `playwright_browser_press_key` - 特定キーの押下（Enter、Tab等）
- `playwright_browser_hover` - 要素へのマウスホバー
- `playwright_browser_drag` - ドラッグ&ドロップ操作

#### フォーム操作
- `playwright_browser_select_option` - セレクトボックスの選択
- `playwright_browser_fill_form` - フォーム一括入力
- `playwright_browser_file_upload` - ファイルアップロード

#### 要素取得・検証
- `playwright_browser_evaluate` - JavaScript コードの実行
- `playwright_browser_console_messages` - コンソールメッセージ取得
- `playwright_browser_network_requests` - ネットワークリクエスト監視

#### 待機・同期
- `playwright_browser_wait_for` - 要素の出現待機・時間待機
- `playwright_browser_handle_dialog` - ダイアログ処理

#### ナビゲーション
- `playwright_browser_navigate_back` - ブラウザの戻るボタン

#### スクリーンショット・キャプチャ
- `playwright_browser_take_screenshot` - ページ全体のスクリーンショット
- `playwright_browser_snapshot` - ページスナップショット

#### 高度な操作
- `playwright_browser_run_code` - JavaScript コードの実行
- `playwright_browser_resize` - ブラウザサイズ変更
- `playwright_browser_install` - ブラウザインストール

### 現在の実装での制限

**使用中のツール（最小構成）:**
```typescript
const E2E_TOOLS = [
  "playwright_browser_navigate",      // ページ移動
  "playwright_browser_click",         // クリック操作
  "playwright_browser_type",          // テキスト入力
  "playwright_browser_wait_for",      // 要素待機
  "playwright_browser_take_screenshot", // スクリーンショット取得
  "playwright_browser_snapshot",      // ページスナップショット
];
```

**理由:** トークン制限対策とLLMの判断効率化のため、基本的なE2E操作に必要な最小限のツールのみを使用しています。必要に応じて `src/server.ts` の `E2E_TOOLS` 配列にツール名を追加することで機能を拡張できます。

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