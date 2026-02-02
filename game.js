// ===== Game Configuration =====
const CONFIG = {
    canvas: {
        width: 400,
        height: 600
    },
    baby: {
        width: 80,  // Increased size
        height: 72, // Increased size
        x: 80,
        gravity: 0.4,
        jumpForce: -10,
        maxVelocity: 10
    },
    diaper: {
        width: 100,
        height: 80,
        speed: 2.5,
        spawnInterval: 2000,
        minY: 150,
        maxY: 450
    },
    colors: {
        sky: ['#87CEEB', '#B8E6F0', '#E0F4F8'],
        ground: '#8B4513',
        grass: '#228B22'
    }
};

// ===== Game State =====
class GameState {
    constructor() {
        this.reset();
        this.highScore = parseInt(localStorage.getItem('flappyBabyHighScore')) || 0;
    }

    reset() {
        this.score = 0;
        this.isPlaying = false;
        this.isGameOver = false;
    }

    updateHighScore() {
        if (this.score > this.highScore) {
            this.highScore = this.score;
            localStorage.setItem('flappyBabyHighScore', this.highScore);
        }
    }
}

// ===== Baby Class =====
class Baby {
    constructor() {
        this.reset();
        this.image = new Image();
        this.image.src = 'baby.png';
        this.tearDrops = [];
    }

    reset() {
        this.x = CONFIG.baby.x;
        this.y = CONFIG.canvas.height / 2;
        this.velocity = 0;
        this.rotation = 0;
    }

    jump() {
        this.velocity = CONFIG.baby.jumpForce;
        // Add tear drops when jumping
        for (let i = 0; i < 3; i++) {
            this.tearDrops.push({
                x: this.x,
                y: this.y + 15,
                vx: -Math.random() * 3 - 2,
                vy: Math.random() * 2 - 1,
                life: 30 + Math.random() * 20
            });
        }
    }

    update() {
        // Apply gravity
        this.velocity += CONFIG.baby.gravity;
        this.velocity = Math.min(this.velocity, CONFIG.baby.maxVelocity);
        this.y += this.velocity;

        // Update rotation based on velocity
        this.rotation = Math.min(Math.max(this.velocity * 2.5, -25), 45);

        // Update tear drops
        this.tearDrops = this.tearDrops.filter(tear => {
            tear.x += tear.vx;
            tear.y += tear.vy;
            tear.vy += 0.2;
            tear.life--;
            return tear.life > 0;
        });

        // Keep baby within bounds
        if (this.y < 0) {
            this.y = 0;
            this.velocity = 0;
        }
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.x + CONFIG.baby.width / 2, this.y + CONFIG.baby.height / 2);
        ctx.rotate(this.rotation * Math.PI / 180);

        if (this.image.complete && this.image.naturalWidth > 0) {
            ctx.drawImage(
                this.image,
                -CONFIG.baby.width / 2,
                -CONFIG.baby.height / 2,
                CONFIG.baby.width,
                CONFIG.baby.height
            );
        } else {
            // Fallback: Draw baby emoji (larger)
            ctx.font = '60px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('👶', 0, 0);
        }

        ctx.restore();

        // Draw tear drops
        ctx.fillStyle = 'rgba(100, 180, 255, 0.8)';
        this.tearDrops.forEach(tear => {
            ctx.beginPath();
            ctx.arc(tear.x, tear.y, 5, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    getBounds() {
        // Slightly smaller hitbox for fair gameplay
        return {
            x: this.x + 10,
            y: this.y + 10,
            width: CONFIG.baby.width - 20,
            height: CONFIG.baby.height - 20
        };
    }

    getCenterX() {
        return this.x + CONFIG.baby.width / 2;
    }

    getCenterY() {
        return this.y + CONFIG.baby.height / 2;
    }
}

// ===== Floating Diaper (Collectible) =====
class FloatingDiaper {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = CONFIG.diaper.width;
        this.height = CONFIG.diaper.height;
        this.collected = false;
        this.bobOffset = Math.random() * Math.PI * 2;
        this.originalY = y;

        this.image = new Image();
        this.image.src = 'diaper.png';

        // Glow effect
        this.glowIntensity = 0;
        this.glowDirection = 1;
    }

    update() {
        this.x -= CONFIG.diaper.speed;

        // Gentle bobbing motion
        this.bobOffset += 0.05;
        this.y = this.originalY + Math.sin(this.bobOffset) * 8;

        // Pulsing glow
        this.glowIntensity += 0.03 * this.glowDirection;
        if (this.glowIntensity >= 1 || this.glowIntensity <= 0) {
            this.glowDirection *= -1;
        }
    }

    draw(ctx) {
        if (this.collected) return;

        ctx.save();

        // Draw glow effect behind diaper
        const glowSize = 15 + this.glowIntensity * 10;
        const gradient = ctx.createRadialGradient(
            this.x + this.width / 2, this.y + this.height / 2, 0,
            this.x + this.width / 2, this.y + this.height / 2, this.width / 2 + glowSize
        );
        gradient.addColorStop(0, `rgba(255, 230, 100, ${0.4 + this.glowIntensity * 0.3})`);
        gradient.addColorStop(0.5, `rgba(255, 200, 50, ${0.2 + this.glowIntensity * 0.2})`);
        gradient.addColorStop(1, 'rgba(255, 200, 50, 0)');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.x + this.width / 2, this.y + this.height / 2, this.width / 2 + glowSize, 0, Math.PI * 2);
        ctx.fill();

        // Draw diaper
        if (this.image.complete && this.image.naturalWidth > 0) {
            ctx.drawImage(this.image, this.x, this.y, this.width, this.height);
        } else {
            this.drawFallbackDiaper(ctx);
        }

        // Draw "catch me" indicator
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px Fredoka';
        ctx.textAlign = 'center';
        ctx.fillText('🎯', this.x + this.width / 2, this.y - 10);

        ctx.restore();
    }

    drawFallbackDiaper(ctx) {
        // Main diaper body with rounded look
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect(this.x, this.y, this.width, this.height, 15);
        ctx.fill();

        // Blue tabs
        ctx.fillStyle = '#5da3d9';
        const tabSize = 16;
        ctx.beginPath();
        ctx.roundRect(this.x + 8, this.y + 8, tabSize, tabSize, 4);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(this.x + this.width - tabSize - 8, this.y + 8, tabSize, tabSize, 4);
        ctx.fill();

        // Puffy center
        ctx.fillStyle = 'rgba(200, 220, 255, 0.5)';
        ctx.beginPath();
        ctx.ellipse(this.x + this.width / 2, this.y + this.height / 2, this.width / 3, this.height / 3, 0, 0, Math.PI * 2);
        ctx.fill();

        // Border
        ctx.strokeStyle = '#ddd';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(this.x, this.y, this.width, this.height, 15);
        ctx.stroke();
    }

    isOffScreen() {
        return this.x + this.width < 0;
    }

    getBounds() {
        return {
            x: this.x,
            y: this.y,
            width: this.width,
            height: this.height
        };
    }

    getCenterX() {
        return this.x + this.width / 2;
    }

    getCenterY() {
        return this.y + this.height / 2;
    }
}

// ===== Particle System for Effects =====
class ParticleSystem {
    constructor() {
        this.particles = [];
    }

    emit(x, y, count, color, type = 'normal') {
        for (let i = 0; i < count; i++) {
            const speed = type === 'celebration' ? 10 : 6;
            this.particles.push({
                x,
                y,
                vx: (Math.random() - 0.5) * speed,
                vy: (Math.random() - 0.5) * speed - (type === 'celebration' ? 3 : 0),
                life: 50 + Math.random() * 30,
                maxLife: 80,
                size: type === 'celebration' ? 8 + Math.random() * 6 : 5 + Math.random() * 5,
                color,
                type
            });
        }
    }

    update() {
        this.particles = this.particles.filter(p => {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += 0.15;
            p.vx *= 0.98;
            p.life--;
            return p.life > 0;
        });
    }

    draw(ctx) {
        this.particles.forEach(p => {
            const alpha = p.life / p.maxLife;
            ctx.fillStyle = p.color.replace(')', `, ${alpha})`).replace('rgb', 'rgba');
            ctx.beginPath();

            if (p.type === 'celebration') {
                // Star shape for celebrations
                ctx.save();
                ctx.translate(p.x, p.y);
                ctx.rotate(p.life * 0.1);
                const size = p.size * alpha;
                for (let i = 0; i < 5; i++) {
                    ctx.lineTo(Math.cos((i * 4 * Math.PI) / 5) * size, Math.sin((i * 4 * Math.PI) / 5) * size);
                }
                ctx.closePath();
                ctx.fill();
                ctx.restore();
            } else {
                ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
                ctx.fill();
            }
        });
    }
}

// ===== Cloud Background =====
class CloudBackground {
    constructor() {
        this.clouds = [];
        for (let i = 0; i < 6; i++) {
            this.clouds.push({
                x: Math.random() * CONFIG.canvas.width,
                y: 30 + Math.random() * 150,
                size: 25 + Math.random() * 35,
                speed: 0.2 + Math.random() * 0.4
            });
        }
    }

    update() {
        this.clouds.forEach(cloud => {
            cloud.x -= cloud.speed;
            if (cloud.x + cloud.size * 2 < 0) {
                cloud.x = CONFIG.canvas.width + cloud.size;
                cloud.y = 30 + Math.random() * 150;
            }
        });
    }

    draw(ctx) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
        this.clouds.forEach(cloud => {
            ctx.beginPath();
            ctx.arc(cloud.x, cloud.y, cloud.size, 0, Math.PI * 2);
            ctx.arc(cloud.x + cloud.size * 0.6, cloud.y - cloud.size * 0.3, cloud.size * 0.7, 0, Math.PI * 2);
            ctx.arc(cloud.x + cloud.size * 1.2, cloud.y, cloud.size * 0.8, 0, Math.PI * 2);
            ctx.arc(cloud.x - cloud.size * 0.4, cloud.y + cloud.size * 0.1, cloud.size * 0.5, 0, Math.PI * 2);
            ctx.fill();
        });
    }
}

// ===== Main Game Class =====
class FlappyBabyGame {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');

        this.state = new GameState();
        this.baby = new Baby();
        this.diapers = [];
        this.particles = new ParticleSystem();
        this.clouds = new CloudBackground();

        this.lastDiaperSpawn = 0;
        this.missedDiapers = 0;
        this.maxMissed = 3; // Game over after missing 3 diapers

        this.setupEventListeners();
        this.updateScoreDisplays();
        this.gameLoop();
    }

    setupEventListeners() {
        // Keyboard input
        document.addEventListener('keydown', (e) => {
            if (e.code === 'ArrowUp') {
                e.preventDefault();
                this.handleInput();
            }
        });

        // Touch input for mobile
        this.canvas.addEventListener('touchstart', (e) => {
            e.preventDefault();
            this.handleInput();
        });

        // Start button
        document.getElementById('startBtn').addEventListener('click', () => {
            this.startGame();
        });

        // Restart button
        document.getElementById('restartBtn').addEventListener('click', () => {
            this.restartGame();
        });
    }

    handleInput() {
        if (!this.state.isPlaying && !this.state.isGameOver) {
            this.startGame();
        } else if (this.state.isPlaying) {
            this.baby.jump();
        }
    }

    startGame() {
        this.state.reset();
        this.state.isPlaying = true;
        this.baby.reset();
        this.diapers = [];
        this.particles = new ParticleSystem();
        this.lastDiaperSpawn = Date.now();
        this.missedDiapers = 0;

        document.getElementById('startScreen').classList.add('hidden');
        document.getElementById('gameOverScreen').classList.add('hidden');
    }

    restartGame() {
        this.startGame();
    }

    gameOver() {
        this.state.isPlaying = false;
        this.state.isGameOver = true;
        this.state.updateHighScore();

        // Emit particles on game over
        this.particles.emit(
            this.baby.x + CONFIG.baby.width / 2,
            this.baby.y + CONFIG.baby.height / 2,
            25,
            'rgb(255, 100, 150)',
            'normal'
        );

        document.getElementById('finalScore').textContent = this.state.score;
        document.getElementById('bestScore').textContent = this.state.highScore;
        document.getElementById('gameOverScreen').classList.remove('hidden');

        this.updateScoreDisplays();
    }

    updateScoreDisplays() {
        document.getElementById('scoreDisplay').textContent = this.state.score;
        document.getElementById('highScoreDisplay').textContent = this.state.highScore;
    }

    checkDiaperCollisions() {
        const babyBounds = this.baby.getBounds();

        for (const diaper of this.diapers) {
            if (diaper.collected) continue;

            const diaperBounds = diaper.getBounds();

            if (this.isColliding(babyBounds, diaperBounds)) {
                // Baby landed in diaper! Score!
                diaper.collected = true;
                this.state.score++;
                this.updateScoreDisplays();

                // Big celebration particles
                this.particles.emit(
                    diaper.getCenterX(),
                    diaper.getCenterY(),
                    20,
                    'rgb(255, 215, 0)',
                    'celebration'
                );
                this.particles.emit(
                    diaper.getCenterX(),
                    diaper.getCenterY(),
                    15,
                    'rgb(255, 150, 200)',
                    'celebration'
                );
            }
        }
    }

    checkGroundCollision() {
        // Check if baby hits the ground
        if (this.baby.y + CONFIG.baby.height > CONFIG.canvas.height - 20) {
            return true;
        }
        return false;
    }

    isColliding(rect1, rect2) {
        return rect1.x < rect2.x + rect2.width &&
            rect1.x + rect1.width > rect2.x &&
            rect1.y < rect2.y + rect2.height &&
            rect1.y + rect1.height > rect2.y;
    }

    spawnDiaper() {
        if (Date.now() - this.lastDiaperSpawn > CONFIG.diaper.spawnInterval) {
            const y = CONFIG.diaper.minY + Math.random() * (CONFIG.diaper.maxY - CONFIG.diaper.minY);
            this.diapers.push(new FloatingDiaper(CONFIG.canvas.width, y));
            this.lastDiaperSpawn = Date.now();
        }
    }

    update() {
        this.clouds.update();
        this.particles.update();

        if (!this.state.isPlaying) return;

        this.baby.update();
        this.spawnDiaper();

        // Update diapers
        this.diapers.forEach(diaper => {
            diaper.update();
        });

        // Check for diaper collection
        this.checkDiaperCollisions();

        // Check for missed diapers
        this.diapers.forEach(diaper => {
            if (!diaper.collected && diaper.x + diaper.width < this.baby.x - 50 && !diaper.missed) {
                diaper.missed = true;
                this.missedDiapers++;

                // Sad particles for missed diaper
                this.particles.emit(
                    diaper.getCenterX(),
                    diaper.getCenterY(),
                    8,
                    'rgb(150, 150, 150)',
                    'normal'
                );
            }
        });

        // Remove off-screen diapers
        this.diapers = this.diapers.filter(d => !d.isOffScreen());

        // Check ground collision or too many missed
        if (this.checkGroundCollision() || this.missedDiapers >= this.maxMissed) {
            this.gameOver();
        }
    }

    drawBackground() {
        // Beautiful sky gradient
        const gradient = this.ctx.createLinearGradient(0, 0, 0, CONFIG.canvas.height);
        gradient.addColorStop(0, '#87CEEB');
        gradient.addColorStop(0.4, '#B8E6F0');
        gradient.addColorStop(0.7, '#E8F8FF');
        gradient.addColorStop(1, '#90EE90');
        this.ctx.fillStyle = gradient;
        this.ctx.fillRect(0, 0, CONFIG.canvas.width, CONFIG.canvas.height);

        // Draw clouds
        this.clouds.draw(this.ctx);

        // Ground with grass
        const groundHeight = 20;

        // Brown ground
        this.ctx.fillStyle = '#8B6914';
        this.ctx.fillRect(0, CONFIG.canvas.height - groundHeight, CONFIG.canvas.width, groundHeight);

        // Green grass
        this.ctx.fillStyle = '#4CAF50';
        this.ctx.fillRect(0, CONFIG.canvas.height - groundHeight, CONFIG.canvas.width, 6);

        // Grass details
        this.ctx.fillStyle = '#66BB6A';
        for (let i = 0; i < CONFIG.canvas.width; i += 15) {
            this.ctx.beginPath();
            this.ctx.moveTo(i, CONFIG.canvas.height - groundHeight);
            this.ctx.lineTo(i + 5, CONFIG.canvas.height - groundHeight - 8);
            this.ctx.lineTo(i + 10, CONFIG.canvas.height - groundHeight);
            this.ctx.fill();
        }
    }

    drawUI() {
        // Draw missed diaper indicator
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
        this.ctx.font = 'bold 16px Fredoka';
        this.ctx.textAlign = 'left';
        this.ctx.fillText(`Lives: ${'❤️'.repeat(this.maxMissed - this.missedDiapers)}${'🖤'.repeat(this.missedDiapers)}`, 12, 30);

        // Draw score in game
        this.ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
        this.ctx.font = 'bold 48px Fredoka';
        this.ctx.textAlign = 'center';
        this.ctx.fillText(this.state.score, CONFIG.canvas.width / 2 + 2, 82);

        this.ctx.fillStyle = '#ffffff';
        this.ctx.fillText(this.state.score, CONFIG.canvas.width / 2, 80);

        // Draw instruction reminder
        this.ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        this.ctx.font = '14px Fredoka';
        this.ctx.fillText('Hop into diapers! 🍼', CONFIG.canvas.width / 2, CONFIG.canvas.height - 35);
    }

    draw() {
        this.drawBackground();

        // Draw diapers
        this.diapers.forEach(diaper => diaper.draw(this.ctx));

        // Draw baby
        this.baby.draw(this.ctx);

        // Draw particles
        this.particles.draw(this.ctx);

        // Draw UI
        if (this.state.isPlaying) {
            this.drawUI();
        }
    }

    gameLoop() {
        this.update();
        this.draw();
        requestAnimationFrame(() => this.gameLoop());
    }
}

// ===== Initialize Game =====
window.addEventListener('load', () => {
    new FlappyBabyGame();
});
