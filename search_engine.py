import hashlib
from difflib import get_close_matches

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


class DocumentSearchEngine:

    def __init__(self):
        self.documents = []
        self.vectorizer = None
        self.document_vectors = None
        self.vocabulary = set()
        self.fingerprints = {}

    def add_documents(self, new_documents):

        for document in new_documents:

            name = document["name"]
            content = document["content"]

            fingerprint = hashlib.md5(content.encode("utf-8")).hexdigest()

            # Remove an older version with the same filename
            self.documents = [doc for doc in self.documents if doc["name"] != name]

            # Rebuild fingerprints after replacing a file
            self.fingerprints = {
                hashlib.md5(doc["content"].encode("utf-8")).hexdigest(): doc["name"]
                for doc in self.documents
            }

            # Skip identical content under another filename
            if fingerprint in self.fingerprints:
                continue

            self.documents.append(document)
            self.fingerprints[fingerprint] = name

        self.build_index()

    def build_index(self):

        if not self.documents:
            self.vectorizer = None
            self.document_vectors = None
            self.vocabulary = set()
            return

        document_texts = [doc["content"] for doc in self.documents]

        self.vectorizer = TfidfVectorizer(stop_words="english")

        self.document_vectors = self.vectorizer.fit_transform(document_texts)

        self.vocabulary = set(self.vectorizer.get_feature_names_out())

    def search(self, query):

        if not self.documents or not query.strip() or self.vectorizer is None:
            return []

        try:
            query_vector = self.vectorizer.transform([query])
        except ValueError:
            return []

        scores = cosine_similarity(query_vector, self.document_vectors).flatten()

        results = []

        for index, score in enumerate(scores):

            if score > 0:

                document = self.documents[index]

                results.append(
                    {
                        "name": document["name"],
                        "score": round(float(score), 4),
                        "snippet": document["content"][:300],
                        "content": document["content"],
                    }
                )

        results.sort(key=lambda item: item["score"], reverse=True)

        return results

    def suggest_correction(self, query):

        if not self.vocabulary or not query.strip():
            return None

        words = query.lower().split()
        corrected_words = []
        changed = False

        for word in words:

            if word in self.vocabulary:
                corrected_words.append(word)
                continue

            matches = get_close_matches(word, self.vocabulary, n=1, cutoff=0.75)

            if matches:
                corrected_words.append(matches[0])
                changed = True
            else:
                corrected_words.append(word)

        suggestion = " ".join(corrected_words)

        if changed and suggestion != query.lower():
            return suggestion

        return None

    def get_autocomplete(self, prefix, limit=8):

        if not prefix.strip():
            return []

        prefix = prefix.lower()

        matches = [word for word in self.vocabulary if word.startswith(prefix)]

        return sorted(matches)[:limit]

    def get_top_keywords(self, document_name, limit=8):

        if not self.documents or self.vectorizer is None:
            return []

        for index, document in enumerate(self.documents):

            if document["name"] == document_name:

                scores = self.document_vectors[index].toarray()[0]

                feature_names = self.vectorizer.get_feature_names_out()

                ranked_indices = scores.argsort()[::-1]

                keywords = []

                for word_index in ranked_indices:

                    if scores[word_index] <= 0:
                        break

                    keywords.append(
                        {
                            "word": feature_names[word_index],
                            "score": round(float(scores[word_index]), 4),
                        }
                    )

                    if len(keywords) >= limit:
                        break

                return keywords

        return []

    def get_similar_documents(self, document_name, limit=5):

        if not self.documents or self.document_vectors is None:
            return []

        target_index = None

        for index, document in enumerate(self.documents):

            if document["name"] == document_name:
                target_index = index
                break

        if target_index is None:
            return []

        similarities = cosine_similarity(
            self.document_vectors[target_index], self.document_vectors
        ).flatten()

        results = []

        for index, score in enumerate(similarities):

            if index == target_index:
                continue

            if score > 0:

                results.append(
                    {
                        "name": self.documents[index]["name"],
                        "score": round(float(score), 4),
                    }
                )

        results.sort(key=lambda item: item["score"], reverse=True)

        return results[:limit]
