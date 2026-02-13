// Network connection management class
class Network {
    constructor(game) {
        this.game = game;
        this.peer = null;
        this.conn = null;
        this.isHost = false;
        this.roomId = null;

        this.setupUI();
        this.checkURLParams();
    }

    // Setup UI events
    setupUI() {
        const createGameBtn = document.getElementById('createGameBtn');
        const copyLinkBtn = document.getElementById('copyLinkBtn');

        if (createGameBtn) {
            createGameBtn.addEventListener('click', () => this.createGame());
        }

        if (copyLinkBtn) {
            copyLinkBtn.addEventListener('click', () => this.copyShareLink());
        }
    }

    // Check URL parameters for room ID
    checkURLParams() {
        const urlParams = new URLSearchParams(window.location.search);
        const roomId = urlParams.get('room');

        if (roomId) {
            // Auto-join room
            this.joinGame(roomId);
        }
    }

    // Create game
    createGame() {
        this.isHost = true;

        // Create Peer connection
        this.peer = new Peer();

        this.peer.on('open', (id) => {
            this.roomId = id;
            console.log('房間 ID:', this.roomId);
            this.showWaitingScreen();
            this.updateConnectionStatus('等待對手連線...');
        });

        this.peer.on('connection', (conn) => {
            this.conn = conn;
            this.setupConnection();
            this.updateConnectionStatus('對手已連線！');

            // Host plays black (first player)
            this.game.setMyColor(1);

            // Switch to game screen
            setTimeout(() => {
                this.showGameScreen();
            }, 1000);
        });

        this.peer.on('error', (err) => {
            console.error('Peer 錯誤:', err);
            alert('連線錯誤：' + err.message);
        });

        // Setup game move callback
        this.game.setOnMoveCallback((data) => this.sendMove(data));
    }

    // Join game
    joinGame(roomId) {
        this.isHost = false;
        this.roomId = roomId;

        // Create Peer connection
        this.peer = new Peer();

        this.peer.on('open', (id) => {
            console.log('我的 Peer ID:', id);

            // Connect to host
            this.conn = this.peer.connect(roomId);

            this.conn.on('open', () => {
                this.setupConnection();
                this.updateConnectionStatus('已連線！');

                // Guest plays white (second player)
                this.game.setMyColor(2);

                // Switch to game screen
                this.showGameScreen();
            });

            this.conn.on('error', (err) => {
                console.error('連接錯誤:', err);
                alert('無法連接到房間，請檢查房間 ID 是否正確。');
            });
        });

        this.peer.on('error', (err) => {
            console.error('Peer 錯誤:', err);
            alert('連線錯誤：' + err.message);
        });

        // Setup game move callback
        this.game.setOnMoveCallback((data) => this.sendMove(data));

        // Show connecting status
        this.updateConnectionStatus('連線中...');
    }

    // Setup connection events
    setupConnection() {
        if (!this.conn) return;

        // Receive data
        this.conn.on('data', (data) => {
            console.log('收到數據:', data);

            if (data.type === 'move') {
                // Receive opponent's move
                this.game.receiveMove(data.row, data.col);
            } else if (data.type === 'restart') {
                // Opponent requests restart
                if (confirm('對手想要重新開始遊戲，是否同意？')) {
                    this.game.restart();
                    this.sendMove({ type: 'restart_confirm' });
                }
            } else if (data.type === 'restart_confirm') {
                // Opponent confirms restart
                this.game.restart();
            } else if (data.type === 'state_sync') {
                // Sync game state
                this.game.setState(data.state);
            }
        });

        // Connection closed
        this.conn.on('close', () => {
            console.log('連接已關閉');
            this.updateConnectionStatus('對手已斷線');
            alert('對手已離開遊戲');
        });

        // Connection error
        this.conn.on('error', (err) => {
            console.error('連接錯誤:', err);
            this.updateConnectionStatus('連線錯誤');
        });
    }

    // Send move
    sendMove(data) {
        if (!this.conn) return;

        if (data.type === 'restart') {
            // Send restart request
            this.conn.send({ type: 'restart' });
        } else {
            // Send move position
            this.conn.send({
                type: 'move',
                row: data.row,
                col: data.col
            });
        }
    }

    // Sync game state
    syncState() {
        if (!this.conn) return;

        this.conn.send({
            type: 'state_sync',
            state: this.game.getState()
        });
    }

    // Show waiting screen
    showWaitingScreen() {
        const waitingArea = document.getElementById('waitingArea');
        const roomIdEl = document.getElementById('roomId');
        const shareLinkEl = document.getElementById('shareLink');

        if (waitingArea && roomIdEl && shareLinkEl) {
            // Generate share link
            const shareUrl = window.location.origin + window.location.pathname + '?room=' + this.roomId;

            roomIdEl.textContent = this.roomId;
            shareLinkEl.value = shareUrl;
            waitingArea.style.display = 'block';
        }
    }

    // Show game screen
    showGameScreen() {
        const startScreen = document.getElementById('startScreen');
        const gameScreen = document.getElementById('gameScreen');

        if (startScreen && gameScreen) {
            startScreen.style.display = 'none';
            gameScreen.style.display = 'block';

            // Reinitialize canvas for proper rendering
            this.game.initCanvas();
        }
    }

    // Update connection status
    updateConnectionStatus(status) {
        const statusEl = document.getElementById('connectionStatus');
        if (statusEl) {
            statusEl.textContent = status;

            // Change color based on status
            if (status.includes('已連線') || status.includes('對手已連線')) {
                statusEl.style.color = '#00AA00';
            } else if (status.includes('錯誤') || status.includes('斷線')) {
                statusEl.style.color = '#FF0000';
            } else {
                statusEl.style.color = '#FFA500';
            }
        }
    }

    // Copy share link
    copyShareLink() {
        const shareLinkEl = document.getElementById('shareLink');
        if (shareLinkEl) {
            shareLinkEl.select();
            shareLinkEl.setSelectionRange(0, 99999); // Mobile device compatibility

            try {
                document.execCommand('copy');
                alert('連結已複製！可以分享給朋友了。');
            } catch (err) {
                console.error('複製失敗:', err);

                // Fallback: use Clipboard API
                if (navigator.clipboard) {
                    navigator.clipboard.writeText(shareLinkEl.value)
                        .then(() => {
                            alert('連結已複製！可以分享給朋友了。');
                        })
                        .catch((err) => {
                            console.error('Clipboard API 失敗:', err);
                            alert('請手動複製連結。');
                        });
                } else {
                    alert('請手動複製連結。');
                }
            }
        }
    }

    // Disconnect
    disconnect() {
        if (this.conn) {
            this.conn.close();
            this.conn = null;
        }

        if (this.peer) {
            this.peer.destroy();
            this.peer = null;
        }
    }
}
