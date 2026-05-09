// --- SLOPE CONTROLS (Letters Only) ---
let horizonSpreadRatio = 0.06; 
let laneWidthRatio = 0.25;      

let carLane = 0; 
let targetLane = 0;
let score = 0;
let baseSpeed = 0.18; 
let currentSpeed = 0.18; 
let lastFrameTime = 0;
let gameState = "PLAY";
const WIN_SCORE = 5; // Updated to 5
let horizonY;
let vanishingPointX;

let shakeTimer = 0;
let penaltyTimer = 0;
let collectionTimer = 0; 

let imgCar, imgBack, imgTree, imgWin; // Added imgWin
let sndEngine, sndHorn, sndCorrect; 
let obstacles = [];
let trees = [];
let roadLines = []; 
let letterAssets = {};

function preload() {
  imgCar = loadImage('cars-19.png');
  imgBack = loadImage('carsback.png');
  imgTree = loadImage('tree.png');
  imgWin = loadImage('Win.png'); // Preloaded win asset

  sndEngine = loadSound('car sound.m4a');
  sndHorn = loadSound('carhorn.m4a');
  sndCorrect = loadSound('ra2e3.mp3');

  letterAssets = {
    'n': { normal: loadImage('carsletters-26.png'), hit: loadImage('carsletters-10.png'), correct: false },
    'correct': { normal: loadImage('carsletters-27.png'), hit: loadImage('carsletters-11.png'), correct: true },
    'j': { normal: loadImage('carsletters-25.png'), hit: loadImage('carsletters-09.png'), correct: false },
    't': { normal: loadImage('carsletters-24.png'), hit: loadImage('carsletters-08.png'), correct: false }
  };
}

function setup() {
  createCanvas(windowWidth, windowHeight); 
  updateDimensions();
  lastFrameTime = millis();

  if (sndEngine) {
    sndEngine.loop();
    sndEngine.setVolume(0.1);
  }
  if (sndHorn) {
    sndHorn.setVolume(0.3); 
  }
}

function updateDimensions() {
  horizonY = height * 0.35; 
  vanishingPointX = width / 2;
}

function windowResized() {
  resizeCanvas(windowWidth, windowHeight);
  updateDimensions();
}

function draw() {
  let gameNow = millis();
  let dt = (gameNow - lastFrameTime) / 1000; 
  lastFrameTime = gameNow;
  
  playGame(dt);
  
  if (gameState === "WIN") {
    if (sndEngine && sndEngine.isLooping()) sndEngine.stop(); 
    showOverlay();
  }
}

function touchStarted() {
  handleInteraction();
  return false; 
}

function mousePressed() {
  handleInteraction();
}

function handleInteraction() {
  if (gameState === "WIN") {
    score = 0; obstacles = []; trees = []; roadLines = [];
    if (sndEngine) sndEngine.loop(); 
    gameState = "PLAY";
    return;
  }
  
  if (mouseX < width / 2) targetLane = 0;
  else targetLane = 1;
}

function playGame(dt) {
  let activeSpeed = (gameState === "WIN") ? 0 : currentSpeed;

  if (penaltyTimer > 0 && gameState === "PLAY") {
    currentSpeed = baseSpeed * 0.4; 
    penaltyTimer -= dt;
  } else {
    currentSpeed = baseSpeed;
  }

  push();
  if (shakeTimer > 0 && gameState === "PLAY") {
    let shakeAmount = 6; 
    translate(random(-shakeAmount, shakeAmount), random(-shakeAmount, shakeAmount));
    shakeTimer -= dt;
  }

  if (imgBack) {
    imageMode(CORNER);
    image(imgBack, 0, 0, width, height);
  }

  // --- 1. Road Lines ---
  if (frameCount % 20 === 0 && gameState === "PLAY") {
    roadLines.push({ progress: 0 });
  }

  push();
  fill(255, 255, 255, 180);
  noStroke();
  for (let i = roadLines.length - 1; i >= 0; i--) {
    let rl = roadLines[i];
    rl.progress += activeSpeed * dt * 2.5;
    let visP = Math.pow(rl.progress, 2);
    let visPNext = Math.pow(rl.progress + 0.1, 2);
    
    if (visP < 1.2) {
      let y1 = lerp(horizonY, height, visP);
      let y2 = lerp(horizonY, height, visPNext);
      let w1 = lerp(1, 15, visP);
      let w2 = lerp(1, 15, visPNext);
      beginShape();
      vertex(vanishingPointX - w1/2, y1);
      vertex(vanishingPointX + w1/2, y1);
      vertex(vanishingPointX + w2/2, y2);
      vertex(vanishingPointX - w2/2, y2);
      endShape(CLOSE);
    } else {
      roadLines.splice(i, 1);
    }
  }
  pop();

  // --- 2. Trees ---
  if (frameCount % 80 === 0 && gameState === "PLAY") spawnTree();
  for (let i = trees.length - 1; i >= 0; i--) {
    let t = trees[i];
    t.rawProgress += activeSpeed * dt; 
    let visP = Math.pow(t.rawProgress, 2.0); 
    let xPos = lerp(t.startX, vanishingPointX + (t.sideOffset * width), visP);
    let yPos = lerp(horizonY, height, visP);
    let currentScale = lerp(0.02, 0.7, visP); 
    if (imgTree && imgTree.width > 0) {
      imageMode(CENTER);
      image(imgTree, xPos, yPos - (imgTree.height * currentScale)/2 + t.depthOffset, imgTree.width * currentScale, imgTree.height * currentScale);
    }
    if (visP > 1.3) trees.splice(i, 1);
  }

  // --- 3. Obstacles ---
  if (frameCount % 110 === 0 && gameState === "PLAY") spawnObstacle();

  let playerScale = 0.24; 
  let carHeightRef = imgCar ? imgCar.height * playerScale : 50;

  for (let i = obstacles.length - 1; i >= 0; i--) {
    let o = obstacles[i];
    o.rawProgress += activeSpeed * dt; 
    let visP = Math.pow(o.rawProgress, 2.0); 

    let targetXOffset = (o.lane === 0) ? -laneWidthRatio : laneWidthRatio;
    let xPos = lerp(o.startX, vanishingPointX + (targetXOffset * width), visP);
    let yPos = lerp(horizonY, height, visP);
    
    let currentImg = o.hit ? o.imgHit : o.imgNormal;
    if (currentImg && currentImg.width > 0) {
      let currentScale = lerp(0.02, (carHeightRef * 1.35) / currentImg.height, visP);
      if (o.isCorrect) currentScale *= 1.3; 

      if (visP > 0.80 && visP < 0.95 && !o.hit && gameState === "PLAY") {
        if (targetLane === o.lane) { 
          o.hit = true;
          if (o.isCorrect) {
            score++;
            if (sndCorrect) sndCorrect.play(); 
            collectionTimer = 0.15;
            if (score >= WIN_SCORE) gameState = "WIN";
          } else {
            if (sndHorn) sndHorn.play(); 
            shakeTimer = 0.5;    
            penaltyTimer = 1.0;
          }
        }
      }
      push();
      translate(xPos, yPos);
      imageMode(CENTER);
      image(currentImg, 0, 0, currentImg.width * currentScale, currentImg.height * currentScale);
      pop();
    }
    if (visP > 1.3) obstacles.splice(i, 1);
  }

  // --- 4. Player Car ---
  let lerpFactor = 1 - Math.pow(0.001, dt); 
  carLane = lerp(carLane, targetLane, lerpFactor);
  let carVisualX = vanishingPointX + (lerp(-laneWidthRatio, laneWidthRatio, carLane) * width);
  
  if (imgCar) {
    push();
    translate(carVisualX, height - 160);
    if (gameState === "PLAY") {
      if (penaltyTimer > 0) translate(0, sin(frameCount * 0.8) * 10); 
      else if (collectionTimer > 0) { translate(0, -3); collectionTimer -= dt; }
      else translate(0, sin(frameCount * 0.15) * 1.5); 
    }
    imageMode(CENTER);
    image(imgCar, 0, 0, imgCar.width * playerScale, imgCar.height * playerScale);
    pop();
  }
  pop(); 
}

function spawnObstacle() {
  let keys = ['n', 'correct', 'j', 't'];
  let type = random(keys);
  let assetGroup = letterAssets[type];
  let lane = floor(random(2)); 
  let horizonStartX = (lane === 0) ? -horizonSpreadRatio : horizonSpreadRatio;
  obstacles.push({
    rawProgress: 0, lane: lane,
    startX: vanishingPointX + (horizonStartX * width),
    imgNormal: assetGroup.normal, imgHit: assetGroup.hit,
    isCorrect: assetGroup.correct, hit: false
  });
}

function spawnTree() {
  let side = random(['left', 'right']);
  let count = random(1) > 0.5 ? 2 : 1;
  let clumpProgress = 0; 
  let baseSideOffset = side === 'left' ? random(-2.8, -2.4) : random(2.4, 2.8);
  for (let i = 0; i < count; i++) {
    trees.push({ 
      rawProgress: clumpProgress, side: side,
      startX: vanishingPointX + (side === 'left' ? -105 : 105),
      sideOffset: baseSideOffset + (i * (side === 'left' ? -0.35 : 0.35)),
      depthOffset: random(-5, 5) 
    });
  }
}

function showOverlay() {
  // Only draw the win image, stretched to cover the screen
  if (imgWin) {
    imageMode(CORNER);
    image(imgWin, 0, 0, width, height);
  }
}