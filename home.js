window.PathSense = window.PathSense || {};

PathSense.home = {

  currentMode: "idle",
  recognition: null,
  isListening: false,
  isSpeaking: false,
  awaitingNameFor: null,

  bindButtons() {
    const walkBtn = document.getElementById("walkBtn");
    const sceneBtn = document.getElementById("sceneBtn");
    const textBtn = document.getElementById("textBtn");
    const objectBtn = document.getElementById("objectBtn");
    const socialBtn = document.getElementById("socialBtn");
    const crossingBtn = document.getElementById("crossingBtn");
    const identifyBtn = document.getElementById("identifyBtn");

    if (walkBtn) walkBtn.onclick = () => this.switchMode("walking");
    if (sceneBtn) sceneBtn.onclick = () => { this.switchMode("scene"); PathSense.perception.run("scene"); };
    if (textBtn) textBtn.onclick = () => { this.switchMode("text"); PathSense.perception.run("text"); };
    if (objectBtn) objectBtn.onclick = () => { this.switchMode("object"); PathSense.perception.run("object"); };
    if (socialBtn) socialBtn.onclick = () => { this.switchMode("social"); PathSense.perception.run("social"); };
    if (crossingBtn) crossingBtn.onclick = () => { this.switchMode("crossing"); PathSense.perception.run("crossing"); };
    if (identifyBtn) identifyBtn.onclick = () => { this.switchMode("identify"); PathSense.perception.identifyFace(); };
  },

  startVoiceLoop() {
    const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      console.error("SpeechRecognition not supported in this browser. Use Chrome.");
      return;
    }

    this.recognition = new SpeechRecognitionAPI();
    this.recognition.continuous = false;
    this.recognition.interimResults = false;
    this.recognition.lang = localStorage.getItem("language") || "en-US";

    this.recognition.onresult = (event) => {
      const transcript = event.results[event.results.length - 1][0].transcript.trim();
      console.log("Heard:", transcript);
      this.handleTranscript(transcript);
    };

    this.recognition.onerror = (event) => {
      console.warn("Speech recognition error:", event.error);
      this._restartListening();
    };

    this.recognition.onend = () => {
      this.isListening = false;
      if (!this.isSpeaking) {
        this._restartListening();
      }
    };

    this._restartListening();
  },

  _restartListening() {
    if (this.isSpeaking) return;
    try {
      this.recognition.start();
      this.isListening = true;
      const status = document.getElementById("status");
      if (status && this.currentMode !== "walking") status.textContent = "🎤 Listening";
    } catch (e) {
      // already started, ignore
    }
  },

  async handleTranscript(transcript) {
    if (this.awaitingNameFor === true) {
      this.awaitingNameFor = null;
      const name = transcript.replace(/^(it's|its|his name is|her name is|name is)\s*/i, "").trim();
      PathSense.perception.memorizeFace(name || "someone");
      return;
    }

    try {
      const response = await fetch('/api/route-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript })
      });
      const data = await response.json();
      this.dispatchIntent(data.intent, transcript);
    } catch (err) {
      console.error("Intent routing failed:", err);
    }
  },

  dispatchIntent(intent, transcript) {
    if (intent === "WALKING_MODE") {
      this.switchMode("walking");

    } else if (intent === "ROOM_DESCRIBE") {
      this.switchMode("scene");
      PathSense.perception.run("scene");

    } else if (intent === "TEXT_READ") {
      this.switchMode("text");
      PathSense.perception.run("text");

    } else if (intent === "OBJECT_ID") {
      this.switchMode("object");
      PathSense.perception.run("object");

    } else if (intent === "SOCIAL_CUES") {
      this.switchMode("social");
      PathSense.perception.run("social");

    } else if (intent === "CROSSING_ASSISTANT") {
      this.switchMode("crossing");
      PathSense.perception.run("crossing");

    } else if (intent === "FACE_MEMORIZE") {
      const nameMatch = transcript.match(/(?:named|name is|call(?:ed)? him|call(?:ed)? her)\s+([a-zA-Z]+)/i);
      if (nameMatch) {
        PathSense.perception.memorizeFace(nameMatch[1]);
      } else {
        this.awaitingNameFor = true;
        this.speak("Sure. What's their name?");
      }

    } else if (intent === "FACE_IDENTIFY") {
      this.switchMode("identify");
      PathSense.perception.identifyFace();

    } else if (intent === "SOS") {
      if (window.triggerSOS) window.triggerSOS();

    } else {
      this.speak("Sorry, I didn't catch that. You can ask me to describe the room, read text, identify an object, check who's in front of you, or check the street.");
    }
  },

  switchMode(mode) {
    this.currentMode = mode;
    const status = document.getElementById("status");

    const labels = {
      walking: "🚶 Walking Mode",
      scene: "🌍 Scene Analysis",
      text: "📖 Reading Text",
      object: "🔍 Object Detection",
      social: "🙂 Social Cues",
      crossing: "🚦 Crossing Check",
      identify: "👤 Who Is This"
    };

    const buttonIds = {
      walking: "walkBtn",
      scene: "sceneBtn",
      text: "textBtn",
      object: "objectBtn",
      social: "socialBtn",
      crossing: "crossingBtn",
      identify: "identifyBtn"
    };

    if (status) status.textContent = labels[mode] || "";

    document.querySelectorAll("#homePanel button").forEach(btn => btn.classList.remove("active"));
    const activeBtn = document.getElementById(buttonIds[mode]);
    if (activeBtn) activeBtn.classList.add("active");
  },

  speak(message, callback) {
    if (!window.speechSynthesis) {
      if (callback) callback();
      return;
    }

    this.isSpeaking = true;
    if (this.recognition && this.isListening) {
      try { this.recognition.stop(); } catch (e) {}
    }

    speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(message);
    utterance.lang = localStorage.getItem("language") || "en-US";
    utterance.rate = 0.95;
    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onend = () => {
      this.isSpeaking = false;
      if (callback) callback();
      this._restartListening();
    };

    speechSynthesis.speak(utterance);
  }
};