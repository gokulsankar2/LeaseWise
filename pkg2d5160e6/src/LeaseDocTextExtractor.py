import base64
import io
import json


def extractFromBase64(cls, base64Content, mimeType):
    raw = base64.b64decode(base64Content)
    pages = []
    ocrNeeded = False

    if mimeType in ("application/pdf", "application/x-pdf"):
        from pypdf import PdfReader

        reader = PdfReader(io.BytesIO(raw))
        for i, page in enumerate(reader.pages):
            text = page.extract_text() or ""
            if len(text.strip()) < 20:
                ocrNeeded = True
            pages.append({"pageNumber": i + 1, "text": text})
    elif "wordprocessingml" in mimeType or mimeType == "application/msword":
        from docx import Document

        doc = Document(io.BytesIO(raw))
        fullText = "\n".join(p.text for p in doc.paragraphs)
        pages.append({"pageNumber": 1, "text": fullText})
        ocrNeeded = len(fullText.strip()) < 20
    else:
        raise Exception("Unsupported file type: " + str(mimeType))

    fullText = "\n\n".join("[PAGE {}]\n{}".format(p["pageNumber"], p["text"]) for p in pages)

    return c3.LeaseDocTextExtractor.ExtractResult.make(
        {
            "fullText": fullText,
            "pageCount": len(pages),
            "ocrNeeded": ocrNeeded,
            "pageTextsJson": json.dumps(pages),
        }
    )
