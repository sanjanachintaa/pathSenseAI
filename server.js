require('dotenv').config();
const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use(express.static('.'));

// ===================== PERCEPTION PROMPTS =====================
const prompts = {
  scene: "Describe this scene for a blind person in 2-3 short, practical sentences. Mention important objects and obstacles. Do not mention gender or identity.",

  text: "Act as an OCR system. Carefully check the entire image for letters, numbers, signs, labels, or printed words. If text exists, return exactly what is written. If there is no readable text, reply: No text detected.",

  object: "Identify the single main object in this image in 3-5 words maximum. Be direct and specific (e.g. 'a black cell phone', 'a water bottle'). Do not describe uncertainty or multiple possibilities. Do not mention people or gender.",

  social: "Look at the person in this image. In one short, warm sentence, describe their apparent body language and expression for a blind user (e.g. 'They are facing you and appear to be smiling.'). This is a best-effort visual estimate, not a certain fact, so avoid strong claims about their mood. Do not guess age, gender, or identity.",

  crossing: "You are helping a visually impaired person decide whether to cross a street. Look at the image and report ONLY what you observe: the pedestrian signal color if visible, whether a crosswalk is visible, and whether any vehicles are visibly moving or close. Respond in one short sentence of observations only. Do NOT tell the user whether it is safe to cross or instruct them to cross — only describe what you see, since the user must make the final judgment themselves."
};

function stripReasoning(raw) {
  if (!raw) return raw;
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<reasoning>[\s\S]*?<\/reasoning>/gi, '')
    .trim();
}

async function callGroqVision(promptText, imageDataUrl) {
  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.GROQ_API_KEY}`
    },
    body: JSON.stringify({
      model: 'qwen/qwen3.6-27b',
      messages: [{
        role: 'user',
        content: [
          { type: 'text', text: promptText },
          { type: 'image_url', image_url: { url: imageDataUrl } }
        ]
      }],
      temperature: 0.2,
      max_tokens: 200,
      reasoning_effort: "none"
    })
  });

  const data = await response.json();
  if (!response.ok) {
    console.error("Groq error:", data);
    throw new Error("Groq API error");
  }
  const raw = data.choices?.[0]?.message?.content?.trim() || "";
  return stripReasoning(raw) || "I couldn't understand the image.";
}

// ===================== PERCEPTION: scene / text / object / social / crossing =====================
app.post('/api/perceive', async (req, res) => {
  try {
    const { mode, imageDataUrl } = req.body;
    const promptText = prompts[mode];

    if (!promptText) {
      return res.status(400).json({ answer: "Unknown mode." });
    }

    const answer = await callGroqVision(promptText, imageDataUrl);
    console.log(`[${mode}] ->`, answer);
    res.json({ answer });

  } catch (err) {
    console.error("Perceive error:", err);
    res.status(500).json({ answer: "I'm having trouble seeing right now." });
  }
});

// ===================== FACE MEMORIZE (proxies to Python DeepFace service) =====================
app.post('/api/memorize-face', async (req, res) => {
  try {
    const { name, dataUrl } = req.body;

    const response = await fetch('http://localhost:5001/enroll', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, dataUrl })
    });

    const data = await response.json();

    if (!data.success) {
      console.error("Enroll failed:", data.error);
      return res.status(500).json({ answer: "I couldn't clearly see a face to remember. Try again with them facing the camera." });
    }

    res.json({ answer: `Got it. I'll remember ${name}.` });

  } catch (err) {
    console.error("Memorize face error:", err);
    res.status(500).json({ answer: "The face recognition service isn't responding. Make sure it's running." });
  }
});

// ===================== FACE IDENTIFY (proxies to Python DeepFace service) =====================
app.post('/api/identify-face', async (req, res) => {
  try {
    const { currentImage } = req.body;

    const response = await fetch('http://localhost:5001/identify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl: currentImage })
    });

    const data = await response.json();

    if (data.match) {
      res.json({ answer: `${data.match} is in front of you.`, matchedName: data.match });
    } else {
      res.json({ answer: "I don't recognize this person.", matchedName: null });
    }

  } catch (err) {
    console.error("Identify face error:", err);
    res.status(500).json({ answer: "The face recognition service isn't responding. Make sure it's running." });
  }
});

// ===================== VOICE INTENT ROUTER =====================
const FEATURES = {
  WALKING_MODE: "start or resume walking mode / obstacle detection while moving",
  SOCIAL_CUES: "describe the emotional state, expression, or body language of the person in front of the camera",
  ROOM_DESCRIBE: "describe the room or general surroundings",
  FACE_MEMORIZE: "memorize, save, or remember the face of the person currently in front of the camera",
  FACE_IDENTIFY: "identify or recall who the person in front of the camera is, using previously memorized faces",
  OBJECT_ID: "identify a specific object or currency note in front of the camera",
  TEXT_READ: "read printed text out loud from a label, sign, page, or document",
  CROSSING_ASSISTANT: "check crossing conditions at a street, such as traffic light status, crosswalk, or approaching vehicles",
  SOS: "trigger an emergency alert",
  UNKNOWN: "none of the above, or unclear what the user wants"
};

app.post('/api/route-intent', async (req, res) => {
  try {
    const { transcript } = req.body;

    const featureList = Object.entries(FEATURES)
      .map(([key, desc]) => `${key}: ${desc}`)
      .join('\n');

    const promptText = `You are an intent classifier for an assistive voice app for visually impaired users.
Given what the user said, respond with ONLY the single matching feature key from this list, nothing else:

${featureList}

User said: "${transcript}"

Respond with only the key (e.g. "WALKING_MODE").`;

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify({
        model: 'qwen/qwen3.6-27b',
        messages: [{ role: 'user', content: promptText }],
        temperature: 0,
        max_tokens: 20,
        reasoning_effort: "none"
      })
    });

    const data = await response.json();
    const raw = stripReasoning(data.choices?.[0]?.message?.content?.trim().toUpperCase()) || "UNKNOWN";
    const intent = FEATURES[raw] ? raw : "UNKNOWN";

    console.log("Transcript:", transcript, "-> Intent:", intent);
    res.json({ intent });

  } catch (err) {
    console.error("Intent routing error:", err);
    res.status(500).json({ intent: "UNKNOWN" });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`PathSense AI running at http://localhost:${PORT}`);
});