"""English narration of the pendulum graph's equations. Display text stays intact."""

import re

# Accept ASCII, Unicode and common LaTeX spellings. Expand the full expression
# before individual operators so the scope of a radical is unambiguous.
_RULES = (
    (r"\bF\s*=\s*-\s*m\s*g\s*sin\s*\(?\s*theta\b(?:\s*\))?",
     "the restoring force equals minus the product of mass, gravitational acceleration, and the sine of the angle"),
    (r"\bT\s*=\s*2\s*pi\s*sqrt\s*\(\s*L\s*/\s*g\s*\)",
     "the period equals two times pi times the square root of the ratio of length to gravitational acceleration"),
    (r"\bT\s*(?:∝|is proportional to|proportional to)\s*1\s*/\s*sqrt\s*\(\s*g\s*\)",
     "the period is inversely proportional to the square root of gravitational acceleration"),
    (r"\bT\s*(?:∝|is proportional to|proportional to)\s*sqrt\s*\(\s*L\s*\)",
     "the period is proportional to the square root of length"),
    (r"\bf\s*=\s*1\s*/\s*T\b", "frequency equals one divided by the period"),
    (r"\bsqrt\s*\(([^()]+)\)", r"the square root of \1"),
    (r"\bsin\s*\(\s*theta\s*\)", "the sine of the angle"),
    (r"\btheta\b", "the angle"),
    (r"=\s*-\s*", " equals negative "),
    (r"(?<!\w)-(?=\d)", "negative "),
    (r"=", " equals "),
    (r"/", " divided by "),
)


def spoken_math(text: str) -> str:
    if not re.search(r"[=√πθ∝−\\]|\bsqrt\b|(?<!\w)-\d|proportional to", text, re.I):
        return text
    text = re.sub(r"\\[()\[\]]", "", text)
    text = text.replace("−", "-").replace("–", "-").replace("∝", " proportional to ")
    text = re.sub(r"\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}", r"\1 / \2", text)
    text = re.sub(r"\\(?:cdot|times)|[×·*]", " ", text)
    text = re.sub(r"\\(?=pi|theta|sqrt|sin)", "", text)
    text = text.translate(str.maketrans({"π": " pi ", "θ": "theta", "√": " sqrt ",
                                        "{": "(", "}": ")", "$": ""}))
    for pattern, narration in _RULES:
        text = re.sub(pattern, narration, text, flags=re.I)
    return re.sub(r"[ \t]+", " ", text).strip()
