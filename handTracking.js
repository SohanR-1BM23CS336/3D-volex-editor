/************** CONTINUOUS DELETE CONFIG **************/
let deleteInterval = null;
const DELETE_RATE_MS = 120;

/************** PINCH CONTACT CONFIG **************/
let prevPinchRatio = 1.0;
const PINCH_ENTER = 0.38;
const PINCH_EXIT = 0.48;

/************** DEBUG LABEL **************/
const gestureLabel = document.createElement("div");
gestureLabel.style.position = "fixed";
gestureLabel.style.top = "10px";
gestureLabel.style.left = "10px";
gestureLabel.style.color = "#00ffcc";
gestureLabel.style.fontSize = "14px";
gestureLabel.style.fontFamily = "monospace";
gestureLabel.style.zIndex = 100;
document.body.appendChild(gestureLabel);

/************** CURSOR **************/
let smoothedPosition = new THREE.Vector3();
const SMOOTHING = 0.25;

/************** GESTURE STATE **************/
let currentGesture = "OPEN";
let cooldown = false;
const COOLDOWN_MS = 300;

let fistFrames = 0;
const FIST_FRAMES_REQUIRED = 4;

/************** MEDIAPIPE **************/
const videoElement = document.getElementById("webcam");

const hands = new Hands({
  locateFile: (f) =>
    `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`,
});

hands.setOptions({
  maxNumHands: 1,
  modelComplexity: 1,
  minDetectionConfidence: 0.7,
  minTrackingConfidence: 0.7,
});

hands.onResults(onHandResults);

/************** CAMERA **************/
(async function startCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: { width: 640, height: 480 }
  });

  videoElement.srcObject = stream;
  await videoElement.play();

  async function loop() {
    await hands.send({ image: videoElement });
    requestAnimationFrame(loop);
  }
  loop();
})();

/************** GHOST CURSOR **************/
const cursorSize = 0.5;

const cursorGeometry = new THREE.BoxGeometry(
  cursorSize,
  cursorSize,
  cursorSize
);

const cursorMaterial = new THREE.MeshPhysicalMaterial({
  color: 0x00ffcc,
  transparent: true,
  opacity: 0.35,
  roughness: 0.1,
  metalness: 0,
  transmission: 0.9
});

const cursor = new THREE.Mesh(cursorGeometry, cursorMaterial);
scene.add(cursor);

// Outline for clarity
const edges = new THREE.EdgesGeometry(cursorGeometry);
cursor.add(
  new THREE.LineSegments(
    edges,
    new THREE.LineBasicMaterial({ color: 0x00ffff })
  )
);

/************** HAND PROCESSING **************/
function onHandResults(results) {
  if (!results.multiHandLandmarks?.length) return;
  const lm = results.multiHandLandmarks[0];

  const wrist = lm[0];
  const indexTip = lm[8];
  const indexPIP = lm[6];
  const middleTip = lm[12];
  const middlePIP = lm[10];
  const ringTip = lm[16];
  const ringPIP = lm[14];
  const pinkyTip = lm[20];
  const pinkyPIP = lm[18];
  const thumbTip = lm[4];

  const handScale = Math.max(
    utils.distance(wrist, lm[9]),
    0.06
  );

  /************** CURSOR MOVEMENT **************/
  const mirroredX = 1 - indexTip.x;
  const rawPos = new THREE.Vector3(
    (mirroredX - 0.5) * 10,
    (0.5 - indexTip.y) * 5 + 1,
    THREE.MathUtils.clamp(indexTip.z * 3, -2, 2)
  );

  smoothedPosition.lerp(rawPos, SMOOTHING);

  // Snap to voxel grid
  cursor.position.set(
    Math.round(smoothedPosition.x / cursorSize) * cursorSize,
    Math.round(smoothedPosition.y / cursorSize) * cursorSize,
    Math.round(smoothedPosition.z / cursorSize) * cursorSize
  );

  /************** FINGER STATES **************/
  const indexExtended = indexTip.y < indexPIP.y;
  const middleExtended = middleTip.y < middlePIP.y;
  const ringExtended = ringTip.y < ringPIP.y;
  const pinkyExtended = pinkyTip.y < pinkyPIP.y;

  const fingersExtended =
    indexExtended +
    middleExtended +
    ringExtended +
    pinkyExtended;

  const pinchRatio =
    utils.distance(thumbTip, indexTip) / handScale;

  /************** FIST FRAMES **************/
  fistFrames = fingersExtended === 0 ? fistFrames + 1 : 0;

  /************** DELETE PREVIEW **************/
  if (currentGesture === "FIST") {
    window.onFistPreview(cursor.position.clone());
  } else {
    window.clearDeletePreview();
  }

  /************** GESTURE FSM **************/
  if (!cooldown) {

    // 🤏 PINCH
    if (
      prevPinchRatio > PINCH_ENTER &&
      pinchRatio <= PINCH_ENTER &&
      fingersExtended >= 1 &&
      currentGesture !== "PINCH"
    ) {
      stopDelete();
      window.clearDeletePreview();

      currentGesture = "PINCH";
      cooldown = true;
      window.onPinch(cursor.position.clone());

      setTimeout(() => cooldown = false, COOLDOWN_MS);
    }

    // ✊ FIST (START DELETE)
    else if (
      fistFrames >= FIST_FRAMES_REQUIRED &&
      currentGesture !== "FIST"
    ) {
      currentGesture = "FIST";
      fistFrames = 0;
      startDelete();
    }

    // ✋ OPEN
    else if (fingersExtended >= 3) {
      currentGesture = "OPEN";
      stopDelete();
      window.clearDeletePreview();
    }
  }

  // Reset pinch state
  if (pinchRatio > PINCH_EXIT && currentGesture === "PINCH") {
    currentGesture = "OPEN";
  }

  prevPinchRatio = pinchRatio;

  /************** DEBUG **************/
  gestureLabel.innerText =
    `Gesture: ${currentGesture}\n` +
    `pinchRatio: ${pinchRatio.toFixed(2)}\n` +
    `extended: ${fingersExtended}`;
}

/************** DELETE HELPERS **************/
function startDelete() {
  if (deleteInterval) return;

  window.onFist(cursor.position.clone()); // immediate
  deleteInterval = setInterval(() => {
    window.onFist(cursor.position.clone());
  }, DELETE_RATE_MS);
}

function stopDelete() {
  if (deleteInterval) {
    clearInterval(deleteInterval);
    deleteInterval = null;
  }
}