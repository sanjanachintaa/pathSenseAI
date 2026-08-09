window.PathSense = window.PathSense || {};

PathSense.perception = {

  video: document.getElementById('video'),

  _captureFrame() {
    const canvas = document.createElement('canvas');
    canvas.width = this.video.videoWidth;
    canvas.height = this.video.videoHeight;
    canvas.getContext('2d').drawImage(this.video, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.85);
  },

  async run(mode) {
    const caption = document.getElementById('caption');
    const status = document.getElementById('status');

    caption.textContent = "⏳ Analyzing image...";
    status.textContent = "🟡 AI Thinking";

    const imageDataUrl = this._captureFrame();

    try {
      const response = await fetch('/api/perceive', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode, imageDataUrl })
      });

      if (!response.ok) throw new Error(`Server error ${response.status}`);

      const data = await response.json();
      caption.textContent = data.answer;
      status.textContent = "🔊 Speaking";
      PathSense.home.speak(data.answer);

    } catch (err) {
      console.error("Perception error:", err);
      caption.textContent = "Sorry, I cannot understand the image.";
      status.textContent = "🔴 Error";
      PathSense.home.speak("Sorry, I cannot understand the image.");
    }
  },

  memorizeFace(name) {
    const dataUrl = this._captureFrame();

    fetch('/api/memorize-face', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, dataUrl })
    })
    .then(res => res.json())
    .then(data => {
      document.getElementById('caption').textContent = data.answer;
      PathSense.home.speak(data.answer);
    })
    .catch(err => {
      console.error("Memorize error:", err);
      PathSense.home.speak("Something went wrong remembering that person.");
    });
  },

  async identifyFace() {
    const caption = document.getElementById('caption');
    caption.textContent = "⏳ Checking who this is...";

    const currentImage = this._captureFrame();

    try {
      const response = await fetch('/api/identify-face', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentImage })
      });
      const data = await response.json();
      caption.textContent = data.answer;
      PathSense.home.speak(data.answer);
    } catch (err) {
      console.error("Identify error:", err);
      PathSense.home.speak("I couldn't check who that is.");
    }
  }

  // NOTE: _speak() removed entirely — all speech now goes through
  // PathSense.home.speak(), which correctly pauses the mic while talking.
};