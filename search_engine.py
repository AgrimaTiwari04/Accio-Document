from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


class DocumentSearchEngine:

    def __init__(self):
        self.documents = []
        self.vectorizer = None
        self.document_vectors = None

    def add_documents(self, new_documents):

        for document in new_documents:

            self.documents = [
                doc for doc in self.documents if doc["name"] != document["name"]
            ]

            self.documents.append(document)

        self.build_index()

    def build_index(self):

        if not self.documents:
            self.vectorizer = None
            self.document_vectors = None
            return

        document_texts = [doc["content"] for doc in self.documents]

        self.vectorizer = TfidfVectorizer(stop_words="english")

        self.document_vectors = self.vectorizer.fit_transform(document_texts)

    def search(self, query):

        if not self.documents or not query.strip():
            return []

        query_vector = self.vectorizer.transform([query])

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
