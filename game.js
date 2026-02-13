// Gomoku Game Class
class Game {
    constructor() {
        this.boardSize = 15;
        this.cellSize = 40;
        this.board = Array(this.boardSize).fill(null).map(() => Array(this.boardSize).fill(0));
        this.currentPlayer = 1; // 1 = black, 2 = white
        this.gameOver = false;
        this.canvas = null;
        this.ctx = null;
        this.myColor = null; // Player's stone color
        this.isMyTurn = false;
        this.onMoveCallback = null; // Network move callback

        this.initCanvas();
        this.setupEventListeners();
    }

    // Initialize Canvas
    initCanvas() {
        this.canvas = document.getElementById('gameBoard');
        if (this.canvas) {
            this.ctx = this.canvas.getContext('2d');
            this.drawBoard();
        }
    }

    // Setup event listeners
    setupEventListeners() {
        if (this.canvas) {
            this.canvas.addEventListener('click', (e) => this.handleClick(e));
        }

        // Restart button
        const restartBtn = document.getElementById('restartBtn');
        if (restartBtn) {
            restartBtn.addEventListener('click', () => this.requestRestart());
        }

        // Play again button
        const playAgainBtn = document.getElementById('playAgainBtn');
        if (playAgainBtn) {
            playAgainBtn.addEventListener('click', () => {
                this.hideWinnerModal();
                this.requestRestart();
            });
        }

        // Back to menu button
        const backToMenuBtn = document.getElementById('backToMenuBtn');
        if (backToMenuBtn) {
            backToMenuBtn.addEventListener('click', () => {
                if (confirm('確定要返回主選單嗎？當前遊戲將結束。')) {
                    location.reload();
                }
            });
        }
    }

    // Set move callback for network sync
    setOnMoveCallback(callback) {
        this.onMoveCallback = callback;
    }

    // Set player color
    setMyColor(color) {
        this.myColor = color;
        this.updatePlayerColorDisplay();
        this.checkTurn();
    }

    // Update player color display
    updatePlayerColorDisplay() {
        const playerColorEl = document.getElementById('playerColor');
        if (playerColorEl && this.myColor) {
            playerColorEl.textContent = this.myColor === 1 ? '黑子（先手）' : '白子（後手）';
        }
    }

    // Check if it's my turn
    checkTurn() {
        this.isMyTurn = (this.currentPlayer === this.myColor);
        this.updateTurnDisplay();
    }

    // Update turn display
    updateTurnDisplay() {
        const currentTurnEl = document.getElementById('currentTurn');
        if (currentTurnEl) {
            const turnText = this.currentPlayer === 1 ? '黑子' : '白子';
            currentTurnEl.textContent = turnText;

            if (this.isMyTurn && !this.gameOver) {
                currentTurnEl.style.color = '#00AA00';
                currentTurnEl.textContent = turnText + ' (你的回合)';
            } else if (!this.gameOver) {
                currentTurnEl.style.color = '#DC143C';
                currentTurnEl.textContent = turnText + ' (對手回合)';
            }
        }
    }

    // Draw board
    drawBoard() {
        if (!this.ctx) return;

        // Clear canvas
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw wooden background
        this.ctx.fillStyle = '#DEB887';
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

        // Draw grid
        this.ctx.strokeStyle = '#FFD700';
        this.ctx.lineWidth = 1.5;

        for (let i = 0; i < this.boardSize; i++) {
            // Horizontal lines
            this.ctx.beginPath();
            this.ctx.moveTo(this.cellSize, this.cellSize + i * this.cellSize);
            this.ctx.lineTo(this.canvas.width - this.cellSize, this.cellSize + i * this.cellSize);
            this.ctx.stroke();

            // Vertical lines
            this.ctx.beginPath();
            this.ctx.moveTo(this.cellSize + i * this.cellSize, this.cellSize);
            this.ctx.lineTo(this.cellSize + i * this.cellSize, this.canvas.height - this.cellSize);
            this.ctx.stroke();
        }

        // Draw star points (tengen and four corners)
        const starPoints = [
            [3, 3], [3, 11], [11, 3], [11, 11], [7, 7]
        ];
        this.ctx.fillStyle = '#FFD700';
        starPoints.forEach(([x, y]) => {
            this.ctx.beginPath();
            this.ctx.arc(
                this.cellSize + x * this.cellSize,
                this.cellSize + y * this.cellSize,
                4,
                0,
                Math.PI * 2
            );
            this.ctx.fill();
        });

        // Draw stones
        this.drawStones();
    }

    // Draw all stones
    drawStones() {
        for (let row = 0; row < this.boardSize; row++) {
            for (let col = 0; col < this.boardSize; col++) {
                if (this.board[row][col] !== 0) {
                    this.drawStone(row, col, this.board[row][col]);
                }
            }
        }
    }

    // Draw a single stone
    drawStone(row, col, player) {
        if (!this.ctx) return;

        const x = this.cellSize + col * this.cellSize;
        const y = this.cellSize + row * this.cellSize;
        const radius = this.cellSize * 0.4;

        // Shadow
        this.ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
        this.ctx.shadowBlur = 10;
        this.ctx.shadowOffsetX = 3;
        this.ctx.shadowOffsetY = 3;

        // Draw stone
        this.ctx.beginPath();
        this.ctx.arc(x, y, radius, 0, Math.PI * 2);

        if (player === 1) {
            // Black stone
            const gradient = this.ctx.createRadialGradient(x - 5, y - 5, 0, x, y, radius);
            gradient.addColorStop(0, '#555');
            gradient.addColorStop(1, '#000');
            this.ctx.fillStyle = gradient;
        } else {
            // White stone
            const gradient = this.ctx.createRadialGradient(x - 5, y - 5, 0, x, y, radius);
            gradient.addColorStop(0, '#FFF');
            gradient.addColorStop(1, '#DDD');
            this.ctx.fillStyle = gradient;
        }

        this.ctx.fill();

        // Golden border
        this.ctx.strokeStyle = '#FFD700';
        this.ctx.lineWidth = 2;
        this.ctx.stroke();

        // Reset shadow
        this.ctx.shadowColor = 'transparent';
    }

    // Handle click event
    handleClick(e) {
        if (this.gameOver) return;
        if (!this.isMyTurn) {
            alert('還沒輪到你下棋！');
            return;
        }

        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // Calculate clicked cell
        const col = Math.round((x - this.cellSize) / this.cellSize);
        const row = Math.round((y - this.cellSize) / this.cellSize);

        // Check if within board range
        if (row >= 0 && row < this.boardSize && col >= 0 && col < this.boardSize) {
            this.makeMove(row, col);
        }
    }

    // Make a move
    makeMove(row, col) {
        // Check if position already has a stone
        if (this.board[row][col] !== 0) {
            alert('此位置已有棋子！');
            return false;
        }

        // Place stone
        this.board[row][col] = this.currentPlayer;
        this.drawBoard();

        // Check for win
        if (this.checkWin(row, col)) {
            this.gameOver = true;
            this.showWinner(this.currentPlayer);
            return true;
        }

        // Switch player
        this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
        this.checkTurn();

        // Notify network layer
        if (this.onMoveCallback) {
            this.onMoveCallback({ row, col });
        }

        return true;
    }

    // Receive opponent's move
    receiveMove(row, col) {
        if (this.board[row][col] !== 0) return;

        this.board[row][col] = this.currentPlayer;
        this.drawBoard();

        if (this.checkWin(row, col)) {
            this.gameOver = true;
            this.showWinner(this.currentPlayer);
            return;
        }

        this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
        this.checkTurn();
    }

    // Check for win
    checkWin(row, col) {
        const player = this.board[row][col];
        const directions = [
            [[0, 1], [0, -1]],   // Horizontal
            [[1, 0], [-1, 0]],   // Vertical
            [[1, 1], [-1, -1]],  // Diagonal \
            [[1, -1], [-1, 1]]   // Diagonal /
        ];

        for (const [dir1, dir2] of directions) {
            let count = 1;
            count += this.countDirection(row, col, dir1[0], dir1[1], player);
            count += this.countDirection(row, col, dir2[0], dir2[1], player);

            if (count >= 5) {
                return true;
            }
        }

        return false;
    }

    // Count consecutive stones in a direction
    countDirection(row, col, dRow, dCol, player) {
        let count = 0;
        let r = row + dRow;
        let c = col + dCol;

        while (r >= 0 && r < this.boardSize && c >= 0 && c < this.boardSize) {
            if (this.board[r][c] === player) {
                count++;
                r += dRow;
                c += dCol;
            } else {
                break;
            }
        }

        return count;
    }

    // Show winner message
    showWinner(player) {
        const modal = document.getElementById('winnerModal');
        const winnerText = document.getElementById('winnerText');

        if (modal && winnerText) {
            const isMyWin = (player === this.myColor);
            winnerText.textContent = isMyWin ? '🎉 恭喜你獲勝！🎉' : '對手獲勝！';
            modal.style.display = 'flex';
        }
    }

    // Hide winner modal
    hideWinnerModal() {
        const modal = document.getElementById('winnerModal');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    // Request restart
    requestRestart() {
        if (this.onMoveCallback) {
            this.onMoveCallback({ type: 'restart' });
        }
        this.restart();
    }

    // Restart game
    restart() {
        this.board = Array(this.boardSize).fill(null).map(() => Array(this.boardSize).fill(0));
        this.currentPlayer = 1;
        this.gameOver = false;
        this.checkTurn();
        this.drawBoard();
        this.hideWinnerModal();
    }

    // Get game state
    getState() {
        return {
            board: this.board,
            currentPlayer: this.currentPlayer,
            gameOver: this.gameOver
        };
    }

    // Set game state
    setState(state) {
        this.board = state.board;
        this.currentPlayer = state.currentPlayer;
        this.gameOver = state.gameOver;
        this.checkTurn();
        this.drawBoard();
    }
}
