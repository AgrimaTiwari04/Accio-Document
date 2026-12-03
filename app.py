import os

from flask import Flask, render_template, request, jsonify
from werkzeug.utils import secure_filename

from search_engine import DocumentSearchEngine

app = Flask(__name__)

app.config["MAX_CONTENT_LENGTH"] = 10 * 1024 * 1024

UPLOAD_FOLDER = "documents"

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

search_engine = DocumentSearchEngine()


def load_existing_documents():

    saved_documents = []

    for filename in os.listdir(UPLOAD_FOLDER):

        if filename.lower().endswith(".txt"):

            path = os.path.join(UPLOAD_FOLDER, filename)

            try:
                with open(path, "r", encoding="utf-8") as file:
                    content = file.read()

                if content.strip():
                    saved_documents.append({"name": filename, "content": content})

            except (OSError, UnicodeDecodeError):
                print("Could not read:", filename)

    search_engine.add_documents(saved_documents)


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/api/upload", methods=["POST"])
def upload_documents():

    files = request.files.getlist("files")

    if not files:
        return jsonify({"error": "No files selected."}), 400

    uploaded = []
    errors = []

    for file in files:

        if not file.filename:
            continue

        filename = secure_filename(file.filename)

        if not filename.lower().endswith(".txt"):
            errors.append(filename + ": Only TXT files are supported.")
            continue

        try:
            content = file.read().decode("utf-8")

            if not content.strip():
                errors.append(filename + ": File is empty.")
                continue

            path = os.path.join(UPLOAD_FOLDER, filename)

            with open(path, "w", encoding="utf-8") as saved_file:
                saved_file.write(content)

            uploaded.append({"name": filename, "content": content})

        except UnicodeDecodeError:
            errors.append(filename + ": File must use UTF-8 encoding.")

        except OSError:
            errors.append(filename + ": Could not save the file.")

    if uploaded:
        search_engine.add_documents(uploaded)

    return jsonify(
        {
            "message": "Upload process completed.",
            "uploaded": [doc["name"] for doc in uploaded],
            "errors": errors,
            "total_documents": len(search_engine.documents),
        }
    )


@app.route("/api/search", methods=["POST"])
def search():

    data = request.get_json(silent=True) or {}

    query = data.get("query", "").strip()

    if not query:
        return jsonify({"error": "Please enter a search query."}), 400

    results = search_engine.search(query)

    return jsonify({"query": query, "total_results": len(results), "results": results})


@app.errorhandler(413)
def file_too_large(error):
    return (
        jsonify(
            {"error": "Upload limit exceeded. Maximum total request size is 10 MB."}
        ),
        413,
    )


load_existing_documents()


if __name__ == "__main__":
    app.run(debug=True)
