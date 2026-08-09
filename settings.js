const languageSelect =
document.getElementById("languageSelect");


languageSelect.onchange = () => {

  localStorage.setItem(
    "language",
    languageSelect.value
  );


  speakSettings(
    "Language changed"
  );

};



const settingsBtn =
document.getElementById("settingsBtn");


const settingsPanel =
document.getElementById("settingsPanel");


settingsBtn.onclick = () => {

  settingsPanel.style.display = "block";

};


document.getElementById("closeSettings")
.onclick = () => {

  settingsPanel.style.display = "none";

};



document.getElementById("contrastBtn")
.onclick = () => {

  document.body.classList.toggle(
    "highContrast"
  );

};



document.getElementById("textSizeBtn")
.onclick = () => {

  document.body.classList.toggle(
    "largeText"
  );

};