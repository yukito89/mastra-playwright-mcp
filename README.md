# 🕸️ Playwright MCP + Azure AI Foundry Browser Agent

自然言語でウェブサイトを操作できるAIブラウザエージェントです。Mastraフレームワークを使用してPlaywright MCPと連携し、日本語での対話的なブラウザ操作を実現します。

## 🚀 クイックスタート

### 1. インストール
```bash
npm install
```

### 2. 環境変数設定
`.env` ファイルを作成:
```env
AZURE_API_KEY=your_api_key_here
AZURE_ENDPOINT=https://your-resource.cognitiveservices.azure.com/openai/v1
MODEL_NAME=gpt-5.2
```

### 3. 起動
```bash
npm start
```

## 💡 使用例

```
📥 https://example.com にアクセスして、ページのタイトルを教えて
📝 [AIがサイトにアクセスしてタイトルを取得]

📥 そのページでログインボタンをクリックして
📝 [前の操作を覚えていて、同じページでログイン操作を実行]

📥 exit
👋 終了します
```

## ✨ 特徴

- **自然言語操作**: 日本語でウェブサイト操作を指示
- **会話履歴**: 前の操作を覚えて連続した操作が可能
- **リアルタイム**: 操作結果をリアルタイムで表示
- **自動ブラウザ**: Playwright MCPが自動でブラウザを制御
- **テスト生成**: Playwrightテストコードの自動生成機能

## 📁 プロジェクト構造

```
mastra-playwright-mcp/
├── src/
│   ├── runPrompt.ts      # メインのブラウザエージェント
│   └── runTestGen.ts     # Playwrightテスト生成エージェント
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
  "dotenv": "^16.3.1"               // 環境変数管理
}
```

### アーキテクチャ
```
ユーザー入力 → Mastraエージェント → MCP Client → Playwright → ブラウザ操作 → 結果返却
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
MODEL_NAME=gpt-5.2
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

### 1. ブラウザエージェント（runPrompt.ts）
対話型のブラウザ操作エージェント：

```bash
npm start
```

**主な機能:**
- 自然言語でのブラウザ操作
- 会話履歴の保持
- リアルタイムストリーミング応答
- 継続的なセッション管理

**使用例:**
```
📥 Googleで「TypeScript」を検索して
📥 最初の検索結果をクリックして
📥 そのページのタイトルを教えて
```

### 2. テスト生成エージェント（runTestGen.ts）
Playwrightテストコードの自動生成：

```bash
npx tsx src/runTestGen.ts
```

**主な機能:**
- URLベースのテストシナリオ作成
- TypeScriptテストファイル自動生成
- `tests/`ディレクトリに保存

## 🔍 コード解説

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
  process.stdout.write(chunk);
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