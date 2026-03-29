// ============================================
// DIGITAL LIFE SIMULATOR - PARTICLE SANDBOX
// ============================================

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

// Canvas setup
function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width * 0.98;
    canvas.height = window.innerHeight - 250;
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// ============================================
// AUDIO CONTEXT FOR COLLISION SOUNDS
// ============================================
let audioContext = null;

function initAudioContext() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioContext;
}

function playCollisionSound(velocity = 1) {
    try {
        const ctx = initAudioContext();
        const now = ctx.currentTime;
        
        // Random pitch based on velocity
        const minPitch = 200 + Math.random() * 400;
        const pitch = minPitch + (velocity * 200);
        
        // Create oscillator for collision sound
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        // Random waveform for variety
        osc.type = ['sine', 'triangle', 'square'][Math.floor(Math.random() * 3)];
        osc.frequency.setValueAtTime(pitch, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.1);
        
        // Quick decay envelope
        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        
        osc.start(now);
        osc.stop(now + 0.1);
    } catch (e) {
        // Audio context not available or user hasn't interacted
    }
}
const PARTICLE_TYPES = {
    organism: {
        color: '#00ff88',
        size: 3,
        mass: 1,
        friction: 0.95,
        gravity: 0.3,
        lifespan: 600,
        behavior: 'seek'
    },
    sand: {
        color: '#ffa800',
        size: 2.5,
        mass: 1.2,
        friction: 0.92,
        gravity: 0.8,
        lifespan: 600,
        behavior: 'fall'
    },
    water: {
        color: '#00a8ff',
        size: 2,
        mass: 0.8,
        friction: 0.85,
        gravity: 0.4,
        lifespan: 600,
        behavior: 'flow'
    },
    gas: {
        color: '#ffdd00',
        size: 2,
        mass: 0.3,
        friction: 0.75,
        gravity: -0.4,
        lifespan: 600,
        behavior: 'rise'
    },
    fire: {
        color: '#ff4500',
        size: 3.5,
        mass: 0.5,
        friction: 0.7,
        gravity: -0.3,
        lifespan: 300,
        behavior: 'rise'
    },
    acid: {
        color: '#ff00ff',
        size: 2.5,
        mass: 1.1,
        friction: 0.88,
        gravity: 0.6,
        lifespan: 400,
        behavior: 'spread'
    }
};

// ============================================
// GLOBAL STATE
// ============================================
const state = {
    particles: [],
    isRunning: false,
    selectedType: 'organism',
    brushMode: 'normal',
    gravity: 0.5,
    speed: 1,
    wind: 0,
    showHeatMap: false,
    isTimeFrozen: false,
    frameCount: 0,
    lastFpsUpdate: 0,
    fps: 60,
    isDrawing: false,
    lastMouseX: 0,
    lastMouseY: 0
};

// ============================================
// PARTICLE CLASS
// ============================================
class Particle {
    constructor(x, y, type = 'organism') {
        const props = PARTICLE_TYPES[type];
        this.x = x;
        this.y = y;
        this.vx = (Math.random() - 0.5) * 2 * state.speed;
        this.vy = (Math.random() - 0.5) * 2 * state.speed;
        this.type = type;
        this.color = props.color;
        this.baseColor = props.color; // Store original color for fusion
        this.size = props.size + (Math.random() - 0.5) * 1;
        this.mass = props.mass;
        this.friction = props.friction;
        this.gravity = props.gravity;
        this.lifespan = props.lifespan;
        this.age = 0;
        this.behavior = props.behavior;
        this.energy = 100;
        this.opacity = 1;
    }

    update() {
        // Age and lifespan
        if (this.lifespan !== Infinity) {
            this.age++;
            if (this.age > this.lifespan) return false;
            
            // Fade out effect
            const fadeStart = this.lifespan * 0.8;
            if (this.age > fadeStart) {
                this.opacity = 1 - ((this.age - fadeStart) / (this.lifespan - fadeStart));
            }
        }

        // Apply gravity
        this.vy += (this.gravity * state.gravity) * state.speed;

        // Apply wind force
        this.vx += state.wind * state.speed;

        // Behavior-based physics
        this.applyBehavior();

        // Apply friction
        this.vx *= this.friction;
        this.vy *= this.friction;

        // Update position
        this.x += this.vx * state.speed;
        this.y += this.vy * state.speed;

        // Bounce off walls
        const margin = this.size;
        if (this.x - margin < 0) {
            this.x = margin;
            this.vx = Math.abs(this.vx) * 0.8;
        }
        if (this.x + margin > canvas.width) {
            this.x = canvas.width - margin;
            this.vx = -Math.abs(this.vx) * 0.8;
        }
        if (this.y - margin < 0) {
            this.y = margin;
            this.vy = Math.abs(this.vy) * 0.8;
        }
        if (this.y + margin > canvas.height) {
            this.y = canvas.height - margin;
            this.vy = -Math.abs(this.vy) * 0.5;
        }

        return true;
    }

    applyBehavior() {
        const speed = 2 * state.speed;
        
        switch (this.behavior) {
            case 'seek':
                // Organisms seek food (random wandering)
                if (Math.random() > 0.95) {
                    this.vx += (Math.random() - 0.5) * 0.5;
                    this.vy += (Math.random() - 0.5) * 0.5;
                }
                break;
                
            case 'flow':
                // Liquids flow to the sides
                this.vx += (Math.random() - 0.5) * 0.3;
                break;
                
            case 'rise':
                // Fire rises
                this.vy -= Math.random() * 0.2;
                this.vx += (Math.random() - 0.5) * 0.4;
                break;
                
            case 'spread':
                // Acid spreads aggressively
                if (Math.random() > 0.9) {
                    this.vx += (Math.random() - 0.5) * 0.8;
                    this.vy += (Math.random() - 0.5) * 0.8;
                }
                break;
        }
    }

    draw() {
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.opacity || 1;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
    }
}

// ============================================
// SIMULATION FUNCTIONS
// ============================================

function addParticles(count, type = state.selectedType) {
    for (let i = 0; i < count; i++) {
        const x = Math.random() * (canvas.width - 100) + 50;
        const y = Math.random() * (canvas.height - 100) + 50;
        state.particles.push(new Particle(x, y, type));
    }
}

// Color blending utility for Color Fusion
function blendColors(color1, color2) {
    const hex2rgb = (hex) => {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)] : [255, 255, 255];
    };
    const rgb2hex = (r, g, b) => {
        return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
    };
    
    const [r1, g1, b1] = hex2rgb(color1);
    const [r2, g2, b2] = hex2rgb(color2);
    
    // Average the RGB values
    const r = Math.round((r1 + r2) / 2);
    const g = Math.round((g1 + g2) / 2);
    const b = Math.round((b1 + b2) / 2);
    
    return rgb2hex(r, g, b);
}

// Self-Organization patterns
const PATTERNS = {
    circle: (count) => {
        const positions = [];
        const radius = 150;
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 2;
            positions.push({
                x: centerX + Math.cos(angle) * radius,
                y: centerY + Math.sin(angle) * radius
            });
        }
        return positions;
    },
    spiral: (count) => {
        const positions = [];
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        for (let i = 0; i < count; i++) {
            const angle = (i / count) * Math.PI * 8;
            const radius = (i / count) * 200;
            positions.push({
                x: centerX + Math.cos(angle) * radius,
                y: centerY + Math.sin(angle) * radius
            });
        }
        return positions;
    },
    grid: (count) => {
        const positions = [];
        const cols = Math.ceil(Math.sqrt(count));
        const spacing = Math.min(canvas.width, canvas.height) / (cols + 2);
        const startX = canvas.width / 2 - (cols * spacing) / 2;
        const startY = canvas.height / 2 - (cols * spacing) / 2;
        
        for (let i = 0; i < count; i++) {
            const row = Math.floor(i / cols);
            const col = i % cols;
            positions.push({
                x: startX + col * spacing + spacing / 2,
                y: startY + row * spacing + spacing / 2
            });
        }
        return positions;
    },
    heart: (count) => {
        const positions = [];
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const scale = 100;
        
        for (let i = 0; i < count; i++) {
            const t = i / count;
            const angle = t * Math.PI * 2;
            const x = Math.pow(Math.sin(angle), 3);
            const y = Math.cos(angle) - Math.pow(Math.cos(angle), 2) / 2;
            
            positions.push({
                x: centerX + x * scale,
                y: centerY - y * scale + 50
            });
        }
        return positions;
    },
    star: (count) => {
        const positions = [];
        const centerX = canvas.width / 2;
        const centerY = canvas.height / 2;
        const radius = 120;
        const points = 5;
        
        for (let i = 0; i < count; i++) {
            const pointIndex = Math.floor((i / count) * points);
            const angleInPoint = (i / count - pointIndex / points) * (Math.PI * 2 / points);
            const angle = (pointIndex / points) * Math.PI * 2 + angleInPoint;
            
            const r = (i % Math.floor(count / points) < Math.floor(count / points) / 2) ? radius : radius / 2;
            positions.push({
                x: centerX + Math.cos(angle) * r,
                y: centerY + Math.sin(angle) * r
            });
        }
        return positions;
    },
    wave: (count) => {
        const positions = [];
        const startY = canvas.height / 2;
        const amplitude = 100;
        const wavelength = canvas.width / 3;
        
        for (let i = 0; i < count; i++) {
            const x = (i / count) * canvas.width;
            const y = startY + Math.sin((x / wavelength) * Math.PI * 2) * amplitude;
            positions.push({ x, y });
        }
        return positions;
    }
};

function organizeIntoPattern(patternName) {
    if (state.particles.length === 0) return;
    
    const pattern = PATTERNS[patternName] || PATTERNS.circle;
    const positions = pattern(state.particles.length);
    
    // Move particles to pattern positions smoothly
    state.particles.forEach((particle, index) => {
        if (index < positions.length) {
            const target = positions[index];
            const dx = target.x - particle.x;
            const dy = target.y - particle.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            
            // Create attraction to target position
            if (dist > 10) {
                particle.vx = (dx / dist) * 5;
                particle.vy = (dy / dist) * 5;
            }
        }
    });
}

function handleParticleCollisions() {
    // Simplified collision detection for nearby particles
    for (let i = 0; i < state.particles.length; i++) {
        for (let j = i + 1; j < state.particles.length; j++) {
            const p1 = state.particles[i];
            const p2 = state.particles[j];
            
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const minDist = p1.size + p2.size;
            
            if (dist < minDist) {
                // Collision sound effect
                const velocityMagnitude = Math.sqrt(
                    (p1.vx - p2.vx) ** 2 + (p1.vy - p2.vy) ** 2
                );
                if (velocityMagnitude > 0.5) {
                    playCollisionSound(velocityMagnitude);
                }
                
                // Color Fusion: particles of different colors blend
                if (p1.color !== p2.color) {
                    const blendedColor = blendColors(p1.color, p2.color);
                    p1.color = blendedColor;
                    p2.color = blendedColor;
                }
                
                // Particle interactions
                if (p1.type === 'acid' && p2.type !== 'acid') {
                    state.particles.splice(j, 1);
                    continue;
                }
                if (p2.type === 'acid' && p1.type !== 'acid') {
                    state.particles.splice(i, 1);
                    break;
                }
                if (p1.type === 'fire' && p2.type === 'fire') {
                    p1.energy += 5;
                    p2.energy += 5;
                }
                
                // Simple elastic collision
                const angle = Math.atan2(dy, dx);
                const sin = Math.sin(angle);
                const cos = Math.cos(angle);
                
                // Swap velocities
                const vx1 = p1.vx * cos + p1.vy * sin;
                const vy1 = p1.vy * cos - p1.vx * sin;
                const vx2 = p2.vx * cos + p2.vy * sin;
                const vy2 = p2.vy * cos - p2.vx * sin;
                
                p1.vx = vx2 * cos - vy1 * sin;
                p1.vy = vy1 * cos + vx2 * sin;
                p2.vx = vx1 * cos - vy2 * sin;
                p2.vy = vy2 * cos + vx1 * sin;
                
                // Separate particles
                const overlap = minDist - dist;
                const moveX = (overlap / 2) * cos;
                const moveY = (overlap / 2) * sin;
                p1.x -= moveX;
                p1.y -= moveY;
                p2.x += moveX;
                p2.y += moveY;
            }
        }
    }
}

function update() {
    state.particles = state.particles.filter(p => p.update());
    handleParticleCollisions();
}

function draw() {
    // Clear canvas with fade effect
    ctx.fillStyle = 'rgba(10, 14, 39, 0.1)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    // Draw particles
    state.particles.forEach(p => p.draw());
}

function updateStats() {
    const counts = {
        organism: 0,
        sand: 0,
        water: 0,
        gas: 0,
        acid: 0
    };
    
    state.particles.forEach(p => counts[p.type]++);
    
    document.getElementById('totalParticles').textContent = state.particles.length;
    document.getElementById('countOrganism').textContent = counts.organism;
    document.getElementById('countSand').textContent = counts.sand;
    document.getElementById('countWater').textContent = counts.water;
    document.getElementById('countGas').textContent = counts.gas;
    document.getElementById('countAcid').textContent = counts.acid;
}

function updateFps() {
    const now = performance.now();
    if (now - state.lastFpsUpdate >= 1000) {
        state.fps = state.frameCount;
        state.frameCount = 0;
        state.lastFpsUpdate = now;
        document.getElementById('fps').textContent = state.fps;
    }
    state.frameCount++;
}

function animate() {
    if (state.isRunning) {
        update();
    }
    
    draw();
    updateStats();
    updateFps();
    requestAnimationFrame(animate);
}

// ============================================
// UI CONTROLS
// ============================================

// Play/Pause button
document.getElementById('toggleBtn').addEventListener('click', function() {
    state.isRunning = !state.isRunning;
    this.textContent = state.isRunning ? '⏸️ Pause' : '▶️ Play';
});

// Clear all particles
document.getElementById('clearBtn').addEventListener('click', function() {
    state.particles = [];
});

// Reset simulation
document.getElementById('resetBtn').addEventListener('click', function() {
    state.particles = [];
    state.isRunning = false;
    document.getElementById('toggleBtn').textContent = '▶️ Play';
});

// Particle type selection
document.querySelectorAll('.type-button:not(.brush-mode-btn)').forEach(btn => {
    btn.addEventListener('click', function() {
        document.querySelectorAll('.type-button:not(.brush-mode-btn)').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        state.selectedType = this.dataset.type;
    });
});

// Brush mode selection
document.querySelectorAll('.brush-mode-btn').forEach(btn => {
    btn.addEventListener('click', function() {
        document.querySelectorAll('.brush-mode-btn').forEach(b => b.classList.remove('active'));
        this.classList.add('active');
        state.brushMode = this.dataset.brushMode;
    });
});

// Add particles button
document.getElementById('addBtn').addEventListener('click', function() {
    const count = parseInt(document.getElementById('countSlider').value);
    addParticles(count);
});

// Count slider
document.getElementById('countSlider').addEventListener('input', function() {
    const value = this.value;
    document.getElementById('countValue').textContent = value;
    document.getElementById('countDisplay').textContent = value;
});

// Gravity slider
document.getElementById('gravitySlider').addEventListener('input', function() {
    state.gravity = parseFloat(this.value);
    document.getElementById('gravityValue').textContent = this.value;
});

// Speed slider
document.getElementById('speedSlider').addEventListener('input', function() {
    state.speed = parseFloat(this.value);
    document.getElementById('speedValue').textContent = this.value.toFixed(1);
});

// Wind slider
document.getElementById('windSlider').addEventListener('input', function() {
    state.wind = parseFloat(this.value);
    document.getElementById('windValue').textContent = this.value.toFixed(1);
});

// ============================================
// PRESET SCENARIOS
// ============================================

document.getElementById('presetOrganism').addEventListener('click', function() {
    state.particles = [];
    addParticles(500, 'organism');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

document.getElementById('presetSand').addEventListener('click', function() {
    state.particles = [];
    addParticles(800, 'sand');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

document.getElementById('presetWater').addEventListener('click', function() {
    state.particles = [];
    addParticles(600, 'water');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

document.getElementById('presetGas').addEventListener('click', function() {
    state.particles = [];
    addParticles(400, 'gas');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

document.getElementById('presetMix').addEventListener('click', function() {
    state.particles = [];
    addParticles(200, 'organism');
    addParticles(200, 'sand');
    addParticles(200, 'water');
    addParticles(100, 'gas');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

document.getElementById('presetCascade').addEventListener('click', function() {
    state.particles = [];
    addParticles(1000, 'sand');
    addParticles(300, 'water');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

// ============================================
// SELF-ORGANIZATION PATTERNS
// ============================================

document.getElementById('organizeCircle').addEventListener('click', function() {
    organizeIntoPattern('circle');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

document.getElementById('organizeSpiral').addEventListener('click', function() {
    organizeIntoPattern('spiral');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

document.getElementById('organizeGrid').addEventListener('click', function() {
    organizeIntoPattern('grid');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

document.getElementById('organizeHeart').addEventListener('click', function() {
    organizeIntoPattern('heart');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

document.getElementById('organizeStar').addEventListener('click', function() {
    organizeIntoPattern('star');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

document.getElementById('organizeWave').addEventListener('click', function() {
    organizeIntoPattern('wave');
    state.isRunning = true;
    document.getElementById('toggleBtn').textContent = '⏸️ Pause';
});

// ============================================
// CANVAS MOUSE INTERACTIONS - BRUSH PHYSICS
// ============================================

canvas.addEventListener('mousedown', function(e) {
    // Initialize audio context on first interaction
    initAudioContext();
    
    state.isDrawing = true;
    const rect = canvas.getBoundingClientRect();
    state.lastMouseX = e.clientX - rect.left;
    state.lastMouseY = e.clientY - rect.top;
});

canvas.addEventListener('mousemove', function(e) {
    if (!state.isDrawing) return;
    
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Brush sprinkles particles that fall with gravity
    // Create a stream of particles with varying velocities
    const dx = x - state.lastMouseX;
    const dy = y - state.lastMouseY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (state.brushMode === 'normal') {
        // Normal mode: sprinkle particles
        if (dist > 0) {
            const particleCount = Math.max(3, Math.ceil(dist / 3));
            
            for (let i = 0; i < particleCount; i++) {
                const t = i / particleCount;
                const px = state.lastMouseX + dx * t;
                const py = state.lastMouseY + dy * t;
                
                const particle = new Particle(
                    px + (Math.random() - 0.5) * 20,
                    py + (Math.random() - 0.5) * 12,
                    state.selectedType
                );
                
                particle.vx = (Math.random() - 0.5) * 3;
                particle.vy = Math.random() * 1.5;
                
                state.particles.push(particle);
            }
        }
    } else if (state.brushMode === 'attract' || state.brushMode === 'repel') {
        // Attract/Repel mode: apply force to nearby particles
        const forceRadius = 150;
        const forceMagnitude = state.brushMode === 'attract' ? 0.8 : -0.8;
        
        for (let particle of state.particles) {
            const px = particle.x - x;
            const py = particle.y - y;
            const distToMouse = Math.sqrt(px * px + py * py);
            
            if (distToMouse < forceRadius && distToMouse > 0) {
                // Apply force proportional to distance
                const force = forceMagnitude * (1 - distToMouse / forceRadius);
                const angle = Math.atan2(py, px);
                particle.vx += Math.cos(angle) * force;
                particle.vy += Math.sin(angle) * force;
            }
        }
    }
    
    state.lastMouseX = x;
    state.lastMouseY = y;
});

canvas.addEventListener('mouseup', function(e) {
    // Life & Death: Birth new particles at click location
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Spawn a small burst of new particles (rebirth effect)
    const burstCount = 15;
    for (let i = 0; i < burstCount; i++) {
        const particle = new Particle(
            x + (Math.random() - 0.5) * 30,
            y + (Math.random() - 0.5) * 30,
            state.selectedType
        );
        // Give them outward velocity for explosion effect
        const angle = (i / burstCount) * Math.PI * 2;
        particle.vx = Math.cos(angle) * 3;
        particle.vy = Math.sin(angle) * 3;
        state.particles.push(particle);
    }
    
    state.isDrawing = false;
});

canvas.addEventListener('mouseleave', function() {
    state.isDrawing = false;
});

// ============================================
// START ANIMATION
// ============================================
animate();

// Start with some initial particles
addParticles(100, 'organism');
state.isRunning = false;
