from pathlib import Path
import re
import unicodedata
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression

DATA_PATH = Path(__file__).resolve().parent / "data" / "comments_dataset.csv"

TOXIC_KEYWORDS = {
    "idiota", "imbecil", "estupido", "estupida", "patetico", "patetica",
    "inutil", "basura", "asco", "mierda", "ridiculo", "ridicula", "callate",
    "fracasado", "fracasada", "perdedor", "perdedora", "matate", "muere",
    "largate", "mediocre", "tonto", "tonta"
}


def clean_text(text: str) -> str:
    if not text:
        return ""
    text = text.lower().strip()
    text = unicodedata.normalize("NFD", text)
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    text = re.sub(r"[^a-z0-9\s]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


class CommentModerator:
    def __init__(self, csv_path: Path = DATA_PATH, threshold: float = 0.55):
        self.csv_path = csv_path
        self.threshold = threshold
        self.vectorizer = TfidfVectorizer(
            preprocessor=clean_text,
            ngram_range=(1, 2),
            max_features=3000,
        )
        self.hidden_clf = LogisticRegression(max_iter=1000)
        self.category_clf = LogisticRegression(max_iter=1000)
        self.train()

    def train(self, csv_path: Path | None = None):
        target_path = csv_path or self.csv_path
        df = pd.read_csv(target_path)

        texts = df["contenido"].astype(str).tolist()
        y_hidden = df["is_hidden"].astype(int).tolist()
        y_category = df["category"].astype(str).tolist()

        X = self.vectorizer.fit_transform(texts)
        self.hidden_clf.fit(X, y_hidden)
        self.category_clf.fit(X, y_category)

    def evaluate(self, text: str) -> dict:
        cleaned = clean_text(text)
        if not cleaned:
            return {
                "is_hidden": False,
                "toxicity_score": 0.0,
                "category": "neutro",
            }

        X = self.vectorizer.transform([cleaned])
        prob_toxic = float(self.hidden_clf.predict_proba(X)[0][1])
        category = str(self.category_clf.predict(X)[0])

        tokens = set(cleaned.split())
        if tokens & TOXIC_KEYWORDS:
            prob_toxic = max(prob_toxic, 0.88)
            if category in ("apoyo", "neutro"):
                category = "negativo"

        is_hidden = prob_toxic >= self.threshold
        return {
            "is_hidden": is_hidden,
            "toxicity_score": round(prob_toxic, 4),
            "category": category,
        }


moderator = CommentModerator()