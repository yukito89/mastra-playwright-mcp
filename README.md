# 🕸️ Playwright MCP + Azure AI Foundry Browser Agent

このプロジェクトは、[Mastra](https://github.com/mastra-ai/mastra) を使って Playwright MCP 経由でウェブページを操作・解析し、Azure AI Foundry の LLM（GPT-4o など）でページ内容を処理・要約するブラウザエージェントのサンプルです。

---

## 🛠️ 機能

- ✅ プロンプトから自然言語で web サイトを操作できる
- ✅ Azure AI Foundry の GPT-4o を使用
- ✅ ローカルの @playwright/mcp を自動起動し、ブラウザ操作を確認できる

---

## 🚀 セットアップ

### 1. インストール

```bash
npm install
```

### 2. 環境変数の設定

`.env` ファイルをプロジェクトルートに作成し、Azure AI Foundry の認証情報を設定:

```env
AZURE_API_KEY=your_api_key_here
AZURE_ENDPOINT=https://your-resource.cognitiveservices.azure.com/openai/v1
MODEL_NAME=gpt-4o
```

### 3. 起動

```bash
npm start
```

プロンプトが表示されたら、ウェブサイトの操作指示を入力してください。

**例:**
```
https://example.com にアクセスして、ページのタイトルを教えて
```

---

## 📝 コードの詳細説明

### アーキテクチャ概要

このプロジェクトは以下の3つの主要コンポーネントで構成されています:

1. **Mastra Agent**: Azure AI Foundry の LLM を使用した AI エージェント
2. **MCP Client**: Playwright MCP サーバーとの通信を管理
3. **Playwright MCP Server**: ブラウザ操作を実行する MCP サーバー

### 主要ファイル: `src/runPrompt.ts`

#### 1. 環境変数の読み込み

```typescript
import { config } from "dotenv";
config();
```

`.env` ファイルから Azure AI Foundry の認証情報を読み込みます。

#### 2. MCP クライアントの設定

```typescript
export const mcp = new MCPClient({
  servers: {
    playwright: {
      command: "npx",
      args: ["@playwright/mcp@latest"]
    },
  },
});
```

- `command: "npx"`: npx コマンドで Playwright MCP サーバーを自動起動
- `args: ["@playwright/mcp@latest"]`: 最新版の Playwright MCP を使用
- MCP サーバーは自動的にバックグラウンドで起動し、ブラウザ操作のツールを提供

#### 3. Azure AI Foundry クライアントの初期化

```typescript
const openai = createOpenAI({
  apiKey: process.env.AZURE_API_KEY,
  baseURL: process.env.AZURE_ENDPOINT,
});
```

- OpenAI SDK を使用して Azure AI Foundry に接続
- `baseURL` で Azure のエンドポイントを指定することで、OpenAI 互換 API として利用

#### 4. AI エージェントの作成

```typescript
const agent = new Agent({
  name: "Browser Agent",
  tools: await mcp.getTools(),
  instructions: "あなたはウェブサイトにPlaywrightを使って、アクセスして情報を取得するエージェントです。",
  model: openai(process.env.MODEL_NAME || "gpt-4o"),
});
```

- `tools: await mcp.getTools()`: MCP サーバーから利用可能なツール（ブラウザ操作）を取得
- `instructions`: エージェントの役割と動作を定義
- `model`: 使用する LLM モデルを指定（環境変数から取得）

#### 5. ストリーミング応答の処理

```typescript
const stream = await agent.streamLegacy(prompt);
for await (const chunk of stream.textStream) {
  process.stdout.write(chunk);
  fullText += chunk;
}
```

- `streamLegacy()`: AI SDK v4 互換のストリーミングメソッド
- `textStream`: テキストチャンクをリアルタイムで受信
- リアルタイムで応答を表示しながら、完全なテキストを蓄積

### 動作フロー

1. **ユーザー入力**: プロンプトでウェブサイトの操作指示を入力
2. **MCP サーバー起動**: Playwright MCP サーバーが自動起動
3. **ツール取得**: エージェントが利用可能なブラウザ操作ツールを取得
4. **LLM 処理**: Azure AI Foundry の GPT-4o がプロンプトを解析
5. **ツール実行**: 必要に応じて Playwright でブラウザを操作
6. **結果返却**: 操作結果をストリーミングで表示

### 利用可能なブラウザ操作

Playwright MCP が提供する主なツール:

- `playwright_navigate`: URL にアクセス
- `playwright_screenshot`: スクリーンショット取得
- `playwright_click`: 要素をクリック
- `playwright_fill`: フォームに入力
- `playwright_evaluate`: JavaScript を実行

エージェントは自然言語の指示から適切なツールを自動選択して実行します。
