const splash = document.getElementById("splash");
const app = document.getElementById("app");
const startBtn = document.getElementById("startBtn");

// Bind the 7 feature buttons right away — safe, no camera/mic needed yet
PathSense.home.bindButtons();

startBtn.onclick = async () => {
  try {
    startBtn.disabled = true;
    startBtn.textContent = "Starting...";

    try {
      const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStream.getTracks().forEach(t => t.stop());
    } catch (err) {
      console.error("Mic permission denied or unavailable:", err);
    }

    PathSense.home.speak("Welcome to PathSense AI", () => {
      setTimeout(() => {
        PathSense.home.speak("Your camera is active", async () => {

          splash.style.display = "none";
          app.style.display = "block";

          await PathSense.detector.init();

          const canvas = document.getElementById("overlay");
          canvas.width = PathSense.detector.frameWidth;
          canvas.height = PathSense.detector.frameHeight;
          const ctx = canvas.getContext("2d");

          PathSense.home.currentMode = "idle";

          PathSense.detector.onFrame((detections, frameInfo) => {
            if (PathSense.home.currentMode !== "walking") return;
            const decision = PathSense.corridor.evaluate(detections, frameInfo);
            PathSense.corridor.speak(decision);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            PathSense.corridor.drawCorridorZone(ctx, frameInfo);
          });

          PathSense.home.speak("What assistance do you need?", () => {
            PathSense.home.startVoiceLoop();
          });

        });
      }, 800);
    });

  } catch (err) {
    console.error("Startup failed:", err);
    alert("Something went wrong starting the app. Check the console (F12) for details.");
    startBtn.disabled = false;
    startBtn.textContent = "Tap to Begin";
  }
};