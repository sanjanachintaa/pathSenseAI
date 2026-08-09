from flask import Flask, request, jsonify
from deepface import DeepFace
import numpy as np
import base64
import json
import os
import io
from PIL import Image

app = Flask(__name__)

EMBEDDINGS_FILE = "face_embeddings.json"
MATCH_THRESHOLD = 10.0  # Facenet L2 distance — lower means closer match. Tune after real testing.

def load_embeddings():
    if not os.path.exists(EMBEDDINGS_FILE):
        return {}
    with open(EMBEDDINGS_FILE, "r") as f:
        return json.load(f)

def save_embeddings(data):
    with open(EMBEDDINGS_FILE, "w") as f:
        json.dump(data, f)

def data_url_to_image_array(data_url):
    header, encoded = data_url.split(",", 1)
    img_bytes = base64.b64decode(encoded)
    img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    return np.array(img)

def get_embedding(image_array):
    result = DeepFace.represent(
        img_path=image_array,
        model_name="Facenet",
        enforce_detection=True
    )
    return result[0]["embedding"]

def l2_distance(a, b):
    a = np.array(a)
    b = np.array(b)
    return float(np.linalg.norm(a - b))


@app.route("/enroll", methods=["POST"])
def enroll():
    try:
        body = request.get_json()
        name = body["name"]
        data_url = body["dataUrl"]

        img_array = data_url_to_image_array(data_url)
        embedding = get_embedding(img_array)

        embeddings = load_embeddings()
        embeddings[name] = embedding
        save_embeddings(embeddings)

        return jsonify({"success": True, "name": name})

    except Exception as e:
        print("Enroll error:", e)
        return jsonify({"success": False, "error": str(e)}), 500


@app.route("/identify", methods=["POST"])
def identify():
    try:
        body = request.get_json()
        data_url = body["dataUrl"]

        embeddings = load_embeddings()
        if not embeddings:
            return jsonify({"match": None})

        img_array = data_url_to_image_array(data_url)
        live_embedding = get_embedding(img_array)

        best_name = None
        best_distance = float("inf")

        for name, stored_embedding in embeddings.items():
            distance = l2_distance(live_embedding, stored_embedding)
            if distance < best_distance:
                best_distance = distance
                best_name = name

        if best_distance <= MATCH_THRESHOLD:
            return jsonify({"match": best_name, "distance": best_distance})
        else:
            return jsonify({"match": None, "distance": best_distance})

    except Exception as e:
        print("Identify error:", e)
        return jsonify({"match": None, "error": str(e)}), 500


if __name__ == "__main__":
    print("Face service running at http://localhost:5001")
    app.run(port=5001)