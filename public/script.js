let ws = null;
const chatArea = document.getElementById('chatArea');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');
const setupArea = document.getElementById('setupArea');
const chatContainer = document.getElementById('chatContainer');
const startButton = document.getElementById('startButton');
const resetButton = document.getElementById('resetButton');
const targetUrlInput = document.getElementById('targetUrl');
const designDocInput = document.getElementById('designDoc');
const currentUrlSpan = document.getElementById('currentUrl');

let currentMessage = null;
let currentContent = '';
let sessionData = {
    targetUrl: '',
    designDoc: ''
};

// セッション開始
startButton.addEventListener('click', async () => {
    const url = targetUrlInput.value.trim();
    if (!url) {
        alert('URLを入力してください');
        return;
    }
    
    sessionData.targetUrl = url;
    
    // 詳細設計書を読み込み
    const file = designDocInput.files[0];
    if (file) {
        try {
            sessionData.designDoc = await readFileAsText(file);
        } catch (err) {
            alert('ファイルの読み込みに失敗しました');
            return;
        }
    }
    
    // WebSocket接続開始
    initWebSocket();
    
    // UI切り替え
    setupArea.style.display = 'none';
    chatContainer.style.display = 'flex';
    currentUrlSpan.textContent = `ターゲット: ${url}`;
});

// リセット
resetButton.addEventListener('click', () => {
    if (ws) {
        ws.close();
        ws = null;
    }
    
    // UIを初期状態に戻す
    setupArea.style.display = 'block';
    chatContainer.style.display = 'none';
    
    // チャットをクリア
    chatArea.innerHTML = `
        <div class="message assistant">
            <strong>🤖 エージェント:</strong><br>
            セッションを開始しました。ブラウザ操作をお手伝いします。
        </div>
    `;
    
    // フォームをクリア
    targetUrlInput.value = '';
    designDocInput.value = '';
    sessionData = { targetUrl: '', designDoc: '' };
});

// ファイル読み込み
function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = (e) => reject(e);
        reader.readAsText(file, 'UTF-8');
    });
}

// WebSocket初期化
function initWebSocket() {
    ws = new WebSocket('ws://localhost:3000');
    
    ws.onopen = () => {
        console.log('WebSocket接続成功');
    };
    
    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        
        if (data.type === 'chunk') {
            if (!currentMessage) {
                currentMessage = document.createElement('div');
                currentMessage.className = 'message assistant';
                currentMessage.innerHTML = '<strong>🤖 エージェント:</strong><br><div class="content"></div>';
                chatArea.appendChild(currentMessage);
                currentContent = '';
            }
            currentContent += data.data;
            
            // マークダウンをHTMLに変換
            const contentDiv = currentMessage.querySelector('.content');
            contentDiv.innerHTML = marked.parse(currentContent);
            
            chatArea.scrollTop = chatArea.scrollHeight;
        } else if (data.type === 'done') {
            currentMessage = null;
            currentContent = '';
            sendButton.disabled = false;
            sendButton.textContent = '送信';
        } else if (data.type === 'error') {
            if (currentMessage) {
                const contentDiv = currentMessage.querySelector('.content');
                contentDiv.innerHTML += `<br><span style="color: red;">エラー: ${data.data}</span>`;
            }
            currentMessage = null;
            currentContent = '';
            sendButton.disabled = false;
            sendButton.textContent = '送信';
        }
    };
    
    ws.onclose = () => {
        console.log('WebSocket接続終了');
    };
}

function sendMessage() {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
        alert('WebSocket接続が確立されていません');
        return;
    }
    
    const message = messageInput.value.trim();
    if (!message) return;

    // ユーザーメッセージを表示
    const userDiv = document.createElement('div');
    userDiv.className = 'message user';
    userDiv.innerHTML = `<strong>👤 あなた:</strong><br>${message}`;
    chatArea.appendChild(userDiv);

    // セッション情報を含めて送信
    const messageWithContext = {
        message: message,
        targetUrl: sessionData.targetUrl,
        designDoc: sessionData.designDoc
    };
    
    ws.send(JSON.stringify(messageWithContext));
    
    // 入力欄をクリア
    messageInput.value = '';
    
    // 送信ボタンを無効化
    sendButton.disabled = true;
    sendButton.textContent = '処理中...';
    
    chatArea.scrollTop = chatArea.scrollHeight;
}

sendButton.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendMessage();
    }
});