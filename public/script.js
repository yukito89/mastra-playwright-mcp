const ws = new WebSocket('ws://localhost:3000');
const chatArea = document.getElementById('chatArea');
const messageInput = document.getElementById('messageInput');
const sendButton = document.getElementById('sendButton');

let currentMessage = null;
let currentContent = '';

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

function sendMessage() {
    const message = messageInput.value.trim();
    if (!message) return;

    // ユーザーメッセージを表示
    const userDiv = document.createElement('div');
    userDiv.className = 'message user';
    userDiv.innerHTML = `<strong>👤 あなた:</strong><br>${message}`;
    chatArea.appendChild(userDiv);

    // WebSocketで送信
    ws.send(message);
    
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