const sosBtn = document.getElementById("sosBtn");

function speakSOS(message) {
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.rate = 1;
  speechSynthesis.speak(utterance);
}

window.triggerSOS = function () {
  speakSOS("Emergency mode activated. Getting your location.");

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const latitude = position.coords.latitude;
        const longitude = position.coords.longitude;
        console.log("Location:", latitude, longitude);
        speakSOS("Your location has been detected.");
      },
      () => {
        speakSOS("Unable to access location.");
      }
    );
  }
};

sosBtn.onclick = window.triggerSOS;