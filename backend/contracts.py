"""Prospective extraction output. Never accept client approvals or issue project IDs here."""
import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator


class StrictRecord(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, hide_input_in_errors=True)


class Quote(StrictRecord):
    id: Literal["request"]
    start: int = Field(ge=0, lt=6000)
    quote: str = Field(min_length=1, max_length=6000)


class Suggestion(StrictRecord):
    kind: Literal["deliverable", "feature", "constraint", "exclusion", "owner",
                  "date", "quantity", "acceptance", "scope"]
    label: str = Field(min_length=1, max_length=120)
    value: str = Field(max_length=6000)
    links: list[Quote] = Field(max_length=100)
    question: str = Field(default="", max_length=1000)
    flagged: bool = False
    priority: int = Field(default=0, ge=0, le=100)

    @model_validator(mode="after")
    def check_content(self):
        if not self.label.strip() or any(not q.quote.strip() for q in self.links):
            raise ValueError("Empty evidence or label")
        keys = {(q.start, q.quote) for q in self.links}
        if len(keys) != len(self.links):
            raise ValueError("Duplicate evidence")
        if not self.links and self.value.strip():
            raise ValueError("A missing decision cannot assert a value")
        return self


def verify_suggestion(data: dict, approved_text: str) -> Suggestion:
    """Match the approved outgoing text using DOM offsets. This does not verify meaning."""
    item = Suggestion.model_validate(data)
    original = approved_text.encode("utf-16-le")
    if not approved_text.strip() or len(original) > 12000:
        raise ValueError("Invalid request")
    for link in item.links:
        if not original.startswith(link.quote.encode("utf-16-le"), link.start * 2):
            raise ValueError("Evidence mismatch")
    return item


class Proposals(StrictRecord):
    suggestions: list[Suggestion] = Field(max_length=60)


def verify_output(data: dict, approved_text: str) -> Proposals:
    """Fail the entire response if any field, source or quote is invalid."""
    if not isinstance(approved_text, str) or not approved_text.strip() or len(approved_text.encode("utf-16-le")) > 12000:
        raise ValueError("Invalid request")
    batch = Proposals.model_validate(data)
    if len(batch.model_dump_json().encode()) > 65536:
        raise ValueError("Response too large")
    markers = list(re.finditer(
        r"\[(?:CREDENTIAL|INSTRUCTION|UNSAFE LINK|MARKUP|HIDDEN CHARACTER|LINK|EMAIL|IDENTIFIER|PHONE)\]",
        approved_text))
    # A valid model quote may not overlap even part of a masked placeholder.
    ranges = [(len(approved_text[:m.start()].encode("utf-16-le")) // 2,
               len(approved_text[:m.end()].encode("utf-16-le")) // 2) for m in markers]
    for item in batch.suggestions:
        verify_suggestion(item.model_dump(), approved_text)
        for link in item.links:
            end = link.start + len(link.quote.encode("utf-16-le")) // 2
            if any(link.start < right and end > left for left, right in ranges):
                raise ValueError("Masked evidence")
    return batch
